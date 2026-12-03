export type SampledVideoFrame = {
  timeSec: number;
  dataUrl: string;
  motionScore: number;
  detailScore: number;
  audioScore: number;
  isSceneCut: boolean;
};

export type LocalSignalClip = {
  id: string;
  title: string;
  description: string;
  hook: string;
  reason: string;
  score: number;
  start: number;
  end: number;
  duration: number;
  analysisSource: "local-heuristic";
  thumbnailDataUrl?: string;
  evidence: {
    sceneCuts: number;
    avgMotionPct: number;
    avgDetailPct: number;
    audioEnergyPct: number | null;
    audioAvailable: boolean;
  };
};

export type LocalVideoEvidenceSummary = {
  durationSec: number;
  sampleCount: number;
  sceneCutTimestamps: number[];
  audioAvailable: boolean;
  audioNote: string;
  keyframes: SampledVideoFrame[];
  heuristicClips: LocalSignalClip[];
};

type TimelineSample = {
  timeSec: number;
  motionMad: number; // 0..1 visual difference vs previous frame
  lumaMean: number; // 0..1 brightness
  contrastStd: number; // 0..1 luminance spread
  edgeDetail: number; // 0..1 local gradient energy
  isSceneCut: boolean;
  audioRms: number | null; // 0..1 normalized within file
  audioPeak: number | null; // 0..1 normalized within file
};

const SCAN_W = 96;
const SCAN_H = 54;
const KEYFRAME_W = 384;
const KEYFRAME_H = 216;
const MAX_AUDIO_DECODE_BYTES = 120 * 1024 * 1024; // Avoid blowing mobile RAM on >120 MB buffers

/**
 * Decode audio envelope per 0.5s window using browser Web Audio API.
 * Gracefully degrades for silent videos or oversized buffers.
 */
async function analyzeAudioEnvelope(
  file: File,
  durationSec: number,
  signal?: AbortSignal
): Promise<{
  available: boolean;
  note: string;
  windowSec: number;
  energies: number[];
}> {
  if (file.size > MAX_AUDIO_DECODE_BYTES) {
    return {
      available: false,
      note: "Audio buffer skipped (>120 MB safety guard); using visual scene/motion analysis.",
      windowSec: 0.5,
      energies: [],
    };
  }

  const AudioCtx =
    typeof window !== "undefined"
      ? window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext
      : undefined;

  if (!AudioCtx) {
    return {
      available: false,
      note: "Web Audio API unavailable; using visual scene/motion analysis.",
      windowSec: 0.5,
      energies: [],
    };
  }

  let audioCtx: AudioContext | null = null;
  try {
    if (signal?.aborted) {
      throw new DOMException("Analysis cancelled.", "AbortError");
    }
    const arrayBuffer = await file.arrayBuffer();
    if (signal?.aborted) {
      throw new DOMException("Analysis cancelled.", "AbortError");
    }

    audioCtx = new AudioCtx();
    const decoded = await audioCtx.decodeAudioData(arrayBuffer);
    const channelData = decoded.getChannelData(0);
    const sampleRate = decoded.sampleRate || 44100;
    const windowSec = 0.5;
    const samplesPerWin = Math.max(1, Math.floor(sampleRate * windowSec));
    const winCount = Math.max(1, Math.ceil(durationSec / windowSec));
    const rawRms: number[] = [];

    for (let w = 0; w < winCount; w++) {
      const startIdx = w * samplesPerWin;
      const endIdx = Math.min(channelData.length, startIdx + samplesPerWin);
      if (startIdx >= channelData.length) {
        rawRms.push(0);
        continue;
      }
      let sumSq = 0;
      const step = Math.max(1, Math.floor((endIdx - startIdx) / 2000));
      let count = 0;
      for (let i = startIdx; i < endIdx; i += step) {
        const v = channelData[i];
        sumSq += v * v;
        count++;
      }
      rawRms.push(count > 0 ? Math.sqrt(sumSq / count) : 0);
    }

    const maxRms = Math.max(...rawRms, 0);
    if (maxRms < 0.0005) {
      return {
        available: false,
        note: "Audio track appears silent; using visual scene/motion analysis.",
        windowSec,
        energies: [],
      };
    }

    const normalized = rawRms.map((v) => Math.min(1, v / maxRms));
    return {
      available: true,
      note: `Audio RMS envelope analyzed (${decoded.numberOfChannels}ch, ${decoded.sampleRate} Hz).`,
      windowSec,
      energies: normalized,
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw err;
    }
    return {
      available: false,
      note: "No decodable audio stream detected; using visual scene/motion analysis.",
      windowSec: 0.5,
      energies: [],
    };
  } finally {
    if (audioCtx) {
      try {
        await audioCtx.close();
      } catch {
        // Ignore close failure
      }
    }
  }
}

function seekVideo(
  video: HTMLVideoElement,
  timeSec: number,
  signal?: AbortSignal
): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Analysis cancelled.", "AbortError"));
      return;
    }

    const onAbort = () => {
      cleanup();
      reject(new DOMException("Analysis cancelled.", "AbortError"));
    };

    const timer = setTimeout(() => {
      cleanup();
      resolve(); // Resolve cleanly on slow single-frame seek instead of crashing entire scan
    }, 3500);

    const onSeeked = () => {
      cleanup();
      resolve();
    };

    const onError = () => {
      cleanup();
      reject(new Error("Could not decode video frames in this browser."));
    };

    const cleanup = () => {
      clearTimeout(timer);
      video.removeEventListener("seeked", onSeeked);
      video.removeEventListener("error", onError);
      signal?.removeEventListener("abort", onAbort);
    };

    signal?.addEventListener("abort", onAbort, { once: true });
    video.addEventListener("seeked", onSeeked, { once: true });
    video.addEventListener("error", onError, { once: true });
    video.currentTime = Math.max(0, timeSec);
  });
}

function computeFrameMetrics(
  pixels: Uint8ClampedArray,
  prevPixels: Uint8ClampedArray | null,
  width: number,
  height: number
): {
  motionMad: number;
  lumaMean: number;
  contrastStd: number;
  edgeDetail: number;
} {
  const pixelCount = width * height;
  let lumaSum = 0;
  let lumaSqSum = 0;
  let diffSum = 0;
  let edgeSum = 0;
  const lumas = new Float32Array(pixelCount);

  for (let i = 0; i < pixelCount; i++) {
    const idx = i * 4;
    const r = pixels[idx];
    const g = pixels[idx + 1];
    const b = pixels[idx + 2];
    const y = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    lumas[i] = y;
    lumaSum += y;
    lumaSqSum += y * y;

    if (prevPixels) {
      const dr = Math.abs(r - prevPixels[idx]);
      const dg = Math.abs(g - prevPixels[idx + 1]);
      const db = Math.abs(b - prevPixels[idx + 2]);
      diffSum += (dr + dg + db) / (3 * 255);
    }
  }

  for (let row = 0; row < height - 1; row++) {
    for (let col = 0; col < width - 1; col++) {
      const pos = row * width + col;
      const gx = Math.abs(lumas[pos + 1] - lumas[pos]);
      const gy = Math.abs(lumas[pos + width] - lumas[pos]);
      edgeSum += gx + gy;
    }
  }

  const lumaMean = lumaSum / pixelCount;
  const variance = Math.max(0, lumaSqSum / pixelCount - lumaMean * lumaMean);
  const contrastStd = Math.sqrt(variance);
  const motionMad = prevPixels ? diffSum / pixelCount : 0;
  const edgeDetail = Math.min(1, (edgeSum / ((width - 1) * (height - 1))) * 3.5);

  return { motionMad, lumaMean, contrastStd, edgeDetail };
}

function resolveSegmentBounds(
  durationSec: number,
  durationPref: "15-30" | "30-60",
  targetCount: number
): { segMin: number; segMax: number } {
  const [prefMin, prefMax] = durationPref === "15-30" ? [15, 30] : [30, 60];

  if (durationSec <= 7) {
    return {
      segMin: Math.max(3, Math.min(durationSec, 3)),
      segMax: Math.max(3, Math.min(durationSec, 6)),
    };
  }

  if (durationSec <= 25) {
    const perClip = Math.max(3, Math.floor(durationSec / Math.min(targetCount, 3)));
    return {
      segMin: Math.min(perClip, 5),
      segMax: Math.min(12, Math.max(5, Math.floor(durationSec * 0.6))),
    };
  }

  if (durationSec < prefMin * 1.4) {
    return {
      segMin: Math.max(5, Math.floor(durationSec / Math.min(targetCount, 4))),
      segMax: Math.min(prefMax, Math.max(10, Math.floor(durationSec * 0.65))),
    };
  }

  const effectiveMax = Math.min(prefMax, Math.floor(durationSec * 0.7));
  const maxSafeMin = Math.max(6, Math.floor(durationSec / Math.max(2, targetCount - 1)));
  return {
    segMin: Math.min(prefMin, maxSafeMin, effectiveMax - 1),
    segMax: effectiveMax,
  };
}

function overlapRatio(
  a: { start: number; end: number },
  b: { start: number; end: number }
): number {
  const s = Math.max(a.start, b.start);
  const e = Math.min(a.end, b.end);
  if (e <= s) return 0;
  const shorter = Math.min(a.end - a.start, b.end - b.start);
  return shorter > 0 ? (e - s) / shorter : 0;
}

function formatSecClock(sec: number): string {
  const s = Math.max(0, sec);
  const m = Math.floor(s / 60);
  const rem = s - m * 60;
  return `${String(m).padStart(2, "0")}:${rem < 10 ? "0" : ""}${rem.toFixed(1)}`;
}

/**
 * Sample frames & audio locally inside browser to detect scene cuts, motion peaks,
 * and build strictly evidence-based heuristic highlight candidates.
 */
export async function analyzeVideoLocally(params: {
  file: File;
  durationSec: number;
  durationPref: "15-30" | "30-60";
  targetCount: number;
  signal?: AbortSignal;
  onProgress?: (percent: number, stage: string) => void;
}): Promise<LocalVideoEvidenceSummary> {
  const { file, durationSec, durationPref, targetCount, signal, onProgress } =
    params;

  onProgress?.(10, "Scanning audio waveform & scene transitions locally...");

  const audio = await analyzeAudioEnvelope(file, durationSec, signal);
  if (signal?.aborted) {
    throw new DOMException("Analysis cancelled.", "AbortError");
  }

  // Build evenly spaced sample timeline (capped safely for mobile/desktop speed)
  const sampleInterval =
    durationSec <= 15
      ? 0.5
      : durationSec <= 45
        ? 1.0
        : Math.max(1.5, durationSec / 45);
  const sampleTimes: number[] = [];
  for (let t = 0.2; t < durationSec - 0.15; t += sampleInterval) {
    sampleTimes.push(Number(t.toFixed(2)));
  }
  if (sampleTimes.length < 3) {
    sampleTimes.length = 0;
    const count = Math.min(8, Math.max(3, Math.floor(durationSec * 2)));
    for (let i = 0; i < count; i++) {
      const t = (durationSec * (i + 0.5)) / count;
      sampleTimes.push(Number(t.toFixed(2)));
    }
  }

  const video = document.createElement("video");
  const blobUrl = URL.createObjectURL(file);
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.src = blobUrl;

  const scanCanvas = document.createElement("canvas");
  scanCanvas.width = SCAN_W;
  scanCanvas.height = SCAN_H;
  const scanCtx = scanCanvas.getContext("2d", { willReadFrequently: true });

  const keyCanvas = document.createElement("canvas");
  keyCanvas.width = KEYFRAME_W;
  keyCanvas.height = KEYFRAME_H;
  const keyCtx = keyCanvas.getContext("2d");

  const samples: TimelineSample[] = [];
  const capturedByIndex: Array<{ index: number; dataUrl: string }> = [];

  try {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error("Timed out loading local video frames.")),
        15000
      );
      video.onloadedmetadata = () => {
        clearTimeout(timer);
        resolve();
      };
      video.onerror = () => {
        clearTimeout(timer);
        reject(new Error("Browser could not decode this video format."));
      };
    });

    let prevPixels: Uint8ClampedArray | null = null;

    for (let i = 0; i < sampleTimes.length; i++) {
      if (signal?.aborted) {
        throw new DOMException("Analysis cancelled.", "AbortError");
      }

      const t = sampleTimes[i];
      await seekVideo(video, t, signal);

      let motionMad = 0;
      let lumaMean = 0.5;
      let contrastStd = 0.15;
      let edgeDetail = 0.25;

      if (scanCtx && video.videoWidth > 0 && video.videoHeight > 0) {
        scanCtx.drawImage(video, 0, 0, SCAN_W, SCAN_H);
        const frameData = scanCtx.getImageData(0, 0, SCAN_W, SCAN_H).data;
        const metrics = computeFrameMetrics(frameData, prevPixels, SCAN_W, SCAN_H);
        motionMad = metrics.motionMad;
        lumaMean = metrics.lumaMean;
        contrastStd = metrics.contrastStd;
        edgeDetail = metrics.edgeDetail;
        prevPixels = new Uint8ClampedArray(frameData);
      }

      const winIdx = Math.min(
        Math.max(0, audio.energies.length - 1),
        Math.floor(t / audio.windowSec)
      );
      const audioVal = audio.available ? audio.energies[winIdx] ?? 0 : null;
      const isSceneCut = i > 0 && motionMad >= 0.12;

      samples.push({
        timeSec: t,
        motionMad,
        lumaMean,
        contrastStd,
        edgeDetail,
        isSceneCut,
        audioRms: audioVal,
        audioPeak: audioVal,
      });

      // Keep crisp keyframes for up to 8 evenly spaced anchor slots, replacing with higher-detail frames
      if (keyCtx && video.videoWidth > 0 && video.videoHeight > 0) {
        const shouldCapture =
          capturedByIndex.length < 8 &&
          (i === 0 ||
            i === sampleTimes.length - 1 ||
            isSceneCut ||
            i % Math.max(1, Math.floor(sampleTimes.length / 6)) === 0);

        if (shouldCapture) {
          keyCtx.drawImage(video, 0, 0, KEYFRAME_W, KEYFRAME_H);
          capturedByIndex.push({
            index: i,
            dataUrl: keyCanvas.toDataURL("image/jpeg", 0.68),
          });
        }
      }

      const pct = Math.min(85, 15 + Math.round(((i + 1) / sampleTimes.length) * 70));
      onProgress?.(
        pct,
        `Sampling frames & measuring scene/audio signals (${i + 1}/${sampleTimes.length})...`
      );
    }

    // Ensure at least 4 keyframes if video was very uniform
    if (keyCtx && capturedByIndex.length < Math.min(6, samples.length)) {
      const targetFrames = Math.min(6, samples.length);
      for (let slot = 0; slot < targetFrames; slot++) {
        const idx = Math.floor((slot * samples.length) / targetFrames);
        if (!capturedByIndex.some((c) => c.index === idx)) {
          await seekVideo(video, samples[idx].timeSec, signal);
          keyCtx.drawImage(video, 0, 0, KEYFRAME_W, KEYFRAME_H);
          capturedByIndex.push({
            index: idx,
            dataUrl: keyCanvas.toDataURL("image/jpeg", 0.68),
          });
        }
      }
    }
  } finally {
    URL.revokeObjectURL(blobUrl);
    video.removeAttribute("src");
    video.load();
  }

  capturedByIndex.sort((a, b) => a.index - b.index);
  const keyframes: SampledVideoFrame[] = capturedByIndex.slice(0, 8).map((c) => {
    const s = samples[c.index];
    return {
      timeSec: s.timeSec,
      dataUrl: c.dataUrl,
      motionScore: Number(Math.min(1, s.motionMad * 3).toFixed(2)),
      detailScore: Number(s.edgeDetail.toFixed(2)),
      audioScore: Number((s.audioRms ?? 0).toFixed(2)),
      isSceneCut: s.isSceneCut,
    };
  });

  const sceneCutTimestamps = samples
    .filter((s) => s.isSceneCut)
    .map((s) => s.timeSec);

  // Build candidate windows bounded strictly inside [0, durationSec]
  const { segMin, segMax } = resolveSegmentBounds(
    durationSec,
    durationPref,
    targetCount
  );

  type CandidateWindow = {
    start: number;
    end: number;
    rawScore: number;
    sceneCuts: number;
    avgMotion: number;
    avgDetail: number;
    avgAudio: number | null;
    thumbDataUrl?: string;
  };

  const candidates: CandidateWindow[] = [];
  const stepSec =
    durationSec <= 15 ? 0.5 : durationSec <= 45 ? 1.5 : Math.max(2, durationSec / 24);
  const lengths =
    segMax - segMin >= 4
      ? [segMin, Math.round((segMin + segMax) / 2), segMax]
      : [segMin];

  for (const winLen of lengths) {
    for (let s = 0; s + winLen <= durationSec + 0.05; s += stepSec) {
      const start = Number(Math.max(0, s).toFixed(2));
      const end = Number(Math.min(durationSec, start + winLen).toFixed(2));
      if (end - start < 3) continue;

      // Snap start softly to nearby scene cut within +-1.0s when helpful
      const inWindow = samples.filter(
        (smp) => smp.timeSec >= start && smp.timeSec <= end
      );
      if (inWindow.length === 0) continue;

      const sceneCuts = inWindow.filter((x) => x.isSceneCut).length;
      const avgMotion =
        inWindow.reduce((acc, x) => acc + Math.min(1, x.motionMad * 3.5), 0) /
        inWindow.length;
      const avgDetail =
        inWindow.reduce((acc, x) => acc + x.edgeDetail, 0) / inWindow.length;
      const avgContrast =
        inWindow.reduce((acc, x) => acc + Math.min(1, x.contrastStd * 3.5), 0) /
        inWindow.length;
      const nonDarkRatio =
        inWindow.filter((x) => x.lumaMean >= 0.07 && x.contrastStd >= 0.04).length /
        inWindow.length;

      let avgAudio: number | null = null;
      if (audio.available) {
        const audioVals = inWindow
          .map((x) => x.audioRms)
          .filter((v): v is number => v !== null);
        avgAudio =
          audioVals.length > 0
            ? audioVals.reduce((a, b) => a + b, 0) / audioVals.length
            : 0;
      }

      const cutDensity = Math.min(1, sceneCuts / Math.max(1, inWindow.length * 0.35));
      const visualComponent =
        avgMotion * 0.42 + cutDensity * 0.25 + avgDetail * 0.2 + avgContrast * 0.13;

      const rawScore =
        audio.available && avgAudio !== null
          ? (visualComponent * 0.58 + avgAudio * 0.42) * nonDarkRatio
          : visualComponent * nonDarkRatio;

      // Closest captured keyframe thumbnail inside or nearest window
      const mid = (start + end) / 2;
      const nearestThumb = keyframes.reduce<SampledVideoFrame | null>(
        (best, kf) =>
          !best || Math.abs(kf.timeSec - mid) < Math.abs(best.timeSec - mid)
            ? kf
            : best,
        null
      );

      candidates.push({
        start,
        end,
        rawScore,
        sceneCuts,
        avgMotion,
        avgDetail,
        avgAudio,
        thumbDataUrl: nearestThumb?.dataUrl,
      });
    }
  }

  candidates.sort((a, b) => b.rawScore - a.rawScore);

  const selected: CandidateWindow[] = [];
  const maxOverlapAllowed = durationSec <= 15 ? 0.35 : 0.25;
  for (const cand of candidates) {
    if (selected.some((kept) => overlapRatio(cand, kept) > maxOverlapAllowed)) {
      continue;
    }
    selected.push(cand);
    if (selected.length >= targetCount) break;
  }

  // Chronological display
  selected.sort((a, b) => a.start - b.start);

  const maxRaw = Math.max(...selected.map((c) => c.rawScore), 0.01);
  const heuristicClips: LocalSignalClip[] = selected.map((c, idx) => {
    const dur = Number(Math.max(0.1, c.end - c.start).toFixed(2));
    const motionPct = Math.round(c.avgMotion * 100);
    const detailPct = Math.round(c.avgDetail * 100);
    const audioPct = c.avgAudio !== null ? Math.round(c.avgAudio * 100) : null;
    // Honest normalized signal score strictly derived from measured activity
    const normalizedScore = Math.min(
      100,
      Math.max(15, Math.round((c.rawScore / maxRaw) * 85 + 10))
    );

    const audioText =
      audioPct !== null ? `audio energy ${audioPct}%` : "silent/no audio track";

    return {
      id: `clip-${idx + 1}`,
      title: `Segment ${idx + 1} · Visual${audioPct !== null ? " & Audio" : ""} Activity (${formatSecClock(c.start)}–${formatSecClock(c.end)})`,
      description: `Measured ${dur.toFixed(1)}s segment (${formatSecClock(c.start)} to ${formatSecClock(c.end)}): ${c.sceneCuts} scene shift(s), ${motionPct}% frame motion, ${audioText}.`,
      hook: `Sampled segment ${formatSecClock(c.start)}–${formatSecClock(c.end)} (${c.sceneCuts} scene shift${c.sceneCuts === 1 ? "" : "s"})`,
      reason: `Heuristic signal evidence only (non-AI): scene cuts=${c.sceneCuts}, avg visual motion=${motionPct}%, edge detail=${detailPct}%, ${audioText}.`,
      score: normalizedScore,
      start: c.start,
      end: c.end,
      duration: dur,
      analysisSource: "local-heuristic",
      thumbnailDataUrl: c.thumbDataUrl,
      evidence: {
        sceneCuts: c.sceneCuts,
        avgMotionPct: motionPct,
        avgDetailPct: detailPct,
        audioEnergyPct: audioPct,
        audioAvailable: audio.available,
      },
    };
  });

  onProgress?.(90, "Local audio & visual frame scan complete.");

  return {
    durationSec,
    sampleCount: samples.length,
    sceneCutTimestamps,
    audioAvailable: audio.available,
    audioNote: audio.note,
    keyframes,
    heuristicClips,
  };
}
