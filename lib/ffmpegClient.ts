import type { FFmpeg } from "@ffmpeg/ffmpeg";

export const FFMPEG_CORE_VERSION = "0.12.9";

export type FFmpegCdnPair = {
  label: string;
  coreJsUrl: string;
  coreWasmUrl: string;
};

export const FFMPEG_CDN_SOURCES: FFmpegCdnPair[] = [
  {
    label: "unpkg (primary)",
    coreJsUrl: `https://unpkg.com/@ffmpeg/core@${FFMPEG_CORE_VERSION}/dist/umd/ffmpeg-core.js`,
    coreWasmUrl: `https://unpkg.com/@ffmpeg/core@${FFMPEG_CORE_VERSION}/dist/umd/ffmpeg-core.wasm`,
  },
  {
    label: "jsdelivr (fallback)",
    coreJsUrl: `https://cdn.jsdelivr.net/npm/@ffmpeg/core@${FFMPEG_CORE_VERSION}/dist/umd/ffmpeg-core.js`,
    coreWasmUrl: `https://cdn.jsdelivr.net/npm/@ffmpeg/core@${FFMPEG_CORE_VERSION}/dist/umd/ffmpeg-core.wasm`,
  },
];

export type FFmpegLoadStatus = "idle" | "loading" | "ready" | "error";

export type OutputPreset = "480p" | "720p" | "1080p";

export const OUTPUT_PRESETS: Record<
  OutputPreset,
  { width: number; height: number; label: string }
> = {
  "480p": { width: 480, height: 854, label: "480×854 (Low-RAM Fast)" },
  "720p": { width: 720, height: 1280, label: "720×1280 (Recommended HD)" },
  "1080p": { width: 1080, height: 1920, label: "1080×1920 (Full HD)" },
};

export type DeviceSafetyAssessment = {
  isMobileHint: boolean;
  deviceMemoryDetected: boolean;
  deviceMemoryGb: number | null;
  deviceMemoryNote: string;
  recommendedPreset: OutputPreset;
  warnings: string[];
  blockedReason: string | null;
};

export type FFmpegProgressInfo = {
  stage: "loading" | "preparing" | "encoding" | "verifying";
  percent: number | null;
  elapsedMs: number;
  message: string;
};

export type OutputVerificationReport = {
  verificationLevel: "full-ffprobe" | "partial-fallback-required";
  ffprobeSupported: boolean;
  ffprobePassed: boolean;
  durationSec: number | null;
  width: number | null;
  height: number | null;
  hasAudio: boolean | null;
  note: string;
};

export type VideoConversionMode = "center-crop" | "blurred-bg" | "trim-only";

export type VideoConversionOptions = {
  file: File;
  startSec: number;
  endSec: number;
  mode: VideoConversionMode;
  preset: OutputPreset;
  sourceWidth?: number;
  sourceHeight?: number;
  signal?: AbortSignal;
  onProgress?: (info: FFmpegProgressInfo) => void;
};

let ffmpegInstance: FFmpeg | null = null;
let loadStatus: FFmpegLoadStatus = "idle";
let activeBlobUrls: string[] = [];
let activeJobId: number | null = null;
let activeJobAbortController: AbortController | null = null;
let activeJobPhase: "idle" | "loading" | "io" | "exec" = "idle";
let jobCounter = 0;

function revokeActiveBlobUrls() {
  for (const url of activeBlobUrls) {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // Ignore cleanup errors
    }
  }
  activeBlobUrls = [];
}

function discardWorkerInstance(terminateExisting: boolean) {
  if (terminateExisting && ffmpegInstance) {
    try {
      ffmpegInstance.terminate();
    } catch {
      // Ignore worker terminate error
    }
  }
  ffmpegInstance = null;
  loadStatus = "idle";
  revokeActiveBlobUrls();
}

export function getFFmpegLoadStatus(): FFmpegLoadStatus {
  return loadStatus;
}

export function isFFmpegJobRunning(): boolean {
  return activeJobId !== null;
}

/**
 * Cancel any currently active FFmpeg job.
 * Uses AbortSignal for recoverable I/O or loading, and terminates the worker
 * only when an active WASM exec/ffprobe must be destroyed.
 */
export function cancelActiveFFmpegJob(): void {
  const shouldDestroyWorker = activeJobPhase === "exec";
  activeJobAbortController?.abort();

  if (shouldDestroyWorker) {
    // Worker must be discarded cleanly after terminate(); never run MEMFS cleanup on it.
    discardWorkerInstance(true);
  }
}

function isAbortError(error: unknown): boolean {
  return (
    (error instanceof DOMException && error.name === "AbortError") ||
    (typeof error === "object" &&
      error !== null &&
      "name" in error &&
      (error as { name?: unknown }).name === "AbortError")
  );
}

/**
 * Parse HH:MM:SS.xx timestamp from FFmpeg stderr log lines.
 */
export function parseFFmpegLogTimeSeconds(logMessage: string): number | null {
  const match = logMessage.match(/time=(\d{2}):(\d{2}):(\d{2}(?:\.\d+)?)/);
  if (!match) return null;

  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  const seconds = Number(match[3]);

  if (
    !Number.isFinite(hours) ||
    !Number.isFinite(minutes) ||
    !Number.isFinite(seconds)
  ) {
    return null;
  }

  return hours * 3600 + minutes * 60 + seconds;
}

/**
 * Load single-thread FFmpeg core pinned to FFMPEG_CORE_VERSION (0.12.9).
 * Never marks status ready until BOTH core JS and WASM load cleanly.
 */
export async function loadFFmpegCore(options?: {
  signal?: AbortSignal;
  sources?: FFmpegCdnPair[];
  onProgress?: (info: FFmpegProgressInfo) => void;
}): Promise<FFmpeg> {
  if (ffmpegInstance && loadStatus === "ready") {
    return ffmpegInstance;
  }

  if (options?.signal?.aborted) {
    throw new DOMException("FFmpeg load cancelled.", "AbortError");
  }

  loadStatus = "loading";
  const startTime = Date.now();
  const sources = options?.sources ?? FFMPEG_CDN_SOURCES;

  const [{ FFmpeg: FFmpegClass }, { toBlobURL }] = await Promise.all([
    import("@ffmpeg/ffmpeg"),
    import("@ffmpeg/util"),
  ]);

  let lastError: unknown = null;

  for (const source of sources) {
    if (options?.signal?.aborted) {
      discardWorkerInstance(true);
      throw new DOMException("FFmpeg load cancelled.", "AbortError");
    }

    const attemptUrls: string[] = [];
    let attemptWorker: FFmpeg | null = null;

    try {
      options?.onProgress?.({
        stage: "loading",
        percent: null,
        elapsedMs: Date.now() - startTime,
        message: `Loading video engine (${source.label}, v${FFMPEG_CORE_VERSION})...`,
      });

      const [coreURL, wasmURL] = await Promise.all([
        toBlobURL(source.coreJsUrl, "text/javascript"),
        toBlobURL(source.coreWasmUrl, "application/wasm"),
      ]);

      attemptUrls.push(coreURL, wasmURL);

      if (options?.signal?.aborted) {
        for (const u of attemptUrls) URL.revokeObjectURL(u);
        throw new DOMException("FFmpeg load cancelled.", "AbortError");
      }

      attemptWorker = new FFmpegClass();
      await attemptWorker.load(
        { coreURL, wasmURL },
        { signal: options?.signal }
      );

      if (options?.signal?.aborted) {
        attemptWorker.terminate();
        for (const u of attemptUrls) URL.revokeObjectURL(u);
        throw new DOMException("FFmpeg load cancelled.", "AbortError");
      }

      revokeActiveBlobUrls();
      activeBlobUrls = attemptUrls;
      ffmpegInstance = attemptWorker;
      loadStatus = "ready";
      return attemptWorker;
    } catch (error) {
      for (const u of attemptUrls) {
        try {
          URL.revokeObjectURL(u);
        } catch {
          // Ignore revoke failure
        }
      }

      if (attemptWorker) {
        try {
          attemptWorker.terminate();
        } catch {
          // Ignore terminate failure
        }
      }

      if (isAbortError(error) || options?.signal?.aborted) {
        discardWorkerInstance(false);
        throw new DOMException("FFmpeg load cancelled.", "AbortError");
      }

      lastError = error;
    }
  }

  discardWorkerInstance(false);
  loadStatus = "error";
  throw new Error(
    lastError instanceof Error
      ? `Video engine failed to load from pinned v${FFMPEG_CORE_VERSION} CDNs: ${lastError.message}`
      : `Video engine failed to load from pinned v${FFMPEG_CORE_VERSION} CDNs.`
  );
}

/**
 * Evaluate device hints, file size, source resolution, duration, and target
 * output resolution together. Hints are never treated as safety guarantees.
 */
export function assessDeviceSafety(params: {
  fileSizeBytes: number;
  videoWidth: number;
  videoHeight: number;
  durationSec: number;
  clipDurationSec: number;
  outputPreset: OutputPreset;
}): DeviceSafetyAssessment {
  const isMobileHint =
    typeof navigator !== "undefined" &&
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);

  const rawMem =
    typeof navigator !== "undefined"
      ? (navigator as { deviceMemory?: number }).deviceMemory
      : undefined;

  const deviceMemoryDetected =
    typeof rawMem === "number" && Number.isFinite(rawMem) && rawMem > 0;
  const deviceMemoryGb = deviceMemoryDetected ? rawMem : null;

  const deviceMemoryNote = deviceMemoryDetected
    ? `Browser reports ~${deviceMemoryGb} GB RAM (heuristic hint only, not guaranteed).`
    : "Device memory could not be detected by this browser; conservative presets are recommended.";

  const warnings: string[] = [];
  let blockedReason: string | null = null;
  let recommendedPreset: OutputPreset = isMobileHint ? "720p" : "720p";

  const sizeMb = params.fileSizeBytes / (1024 * 1024);
  const maxDim = Math.max(params.videoWidth, params.videoHeight);
  const minDim = Math.min(params.videoWidth, params.videoHeight);
  const out = OUTPUT_PRESETS[params.outputPreset];

  if (!deviceMemoryDetected || (deviceMemoryGb !== null && deviceMemoryGb <= 4)) {
    recommendedPreset = isMobileHint ? "480p" : "720p";
  }

  if (params.clipDurationSec > 90) {
    blockedReason =
      "Clip duration exceeds 90 seconds, which risks browser memory exhaustion.";
  } else if (isMobileHint && sizeMb > 80) {
    blockedReason = `File is ${sizeMb.toFixed(1)} MB. Mobile browser limits prevent reliably encoding files over 80 MB in WASM.`;
  } else if (!isMobileHint && sizeMb > 200) {
    blockedReason = `File is ${sizeMb.toFixed(1)} MB. Browser WASM cannot safely hold files above 200 MB in memory.`;
  } else if (maxDim > 3840 || minDim > 2160) {
    blockedReason =
      "Source resolution exceeds 4K (3840×2160), which exceeds safe browser WASM memory bounds.";
  }

  if (isMobileHint && params.outputPreset === "1080p") {
    warnings.push(
      "1080×1920 on mobile devices may run slowly or hit browser memory limits; 720×1280 or 480×854 is recommended."
    );
  }

  if (
    (!deviceMemoryDetected || (deviceMemoryGb !== null && deviceMemoryGb <= 4)) &&
    (sizeMb > 50 || out.width >= 1080)
  ) {
    warnings.push(
      "Limited or unknown browser RAM detected. Consider 480×854 or 720×1280 output if encoding fails."
    );
  }

  if (maxDim > 1920) {
    warnings.push(
      "High-resolution (>1080p) source video increases browser memory usage and encode time."
    );
  }

  if (params.durationSec > 600) {
    warnings.push(
      "Long source video (>10 min): seeking and decoding in browser RAM may take extra time."
    );
  }

  if (params.clipDurationSec > 45 && out.width >= 1080) {
    warnings.push(
      "Long clip (>45s) at 1080p may be slow in single-thread WASM; 720p is faster."
    );
  }

  return {
    isMobileHint,
    deviceMemoryDetected,
    deviceMemoryGb,
    deviceMemoryNote,
    recommendedPreset,
    warnings,
    blockedReason,
  };
}

async function safeDeleteMemfs(ffmpeg: FFmpeg, paths: string[]): Promise<void> {
  for (const p of paths) {
    try {
      await ffmpeg.deleteFile(p);
    } catch {
      // Ignore if file never existed or already removed
    }
  }
}

async function verifyWithFFprobe(
  ffmpeg: FFmpeg,
  outName: string,
  probeName: string,
  expectedDurationSec: number,
  expectedWidth: number | null,
  expectedHeight: number | null,
  signal?: AbortSignal
): Promise<OutputVerificationReport> {
  try {
    const exitCode = await ffmpeg.ffprobe(
      [
        "-v",
        "error",
        "-show_entries",
        "format=duration:stream=codec_type,width,height",
        "-of",
        "json",
        outName,
        "-o",
        probeName,
      ],
      15000,
      { signal }
    );

    if (exitCode !== 0) {
      return {
        verificationLevel: "partial-fallback-required",
        ffprobeSupported: false,
        ffprobePassed: false,
        durationSec: null,
        width: null,
        height: null,
        hasAudio: null,
        note: `ffprobe exited with code ${exitCode}; falling back to HTML5 metadata/playback check.`,
      };
    }

    const raw = await ffmpeg.readFile(probeName, "utf8", { signal });
    const parsed = JSON.parse(typeof raw === "string" ? raw : String(raw)) as {
      format?: { duration?: string | number };
      streams?: Array<{ codec_type?: string; width?: number; height?: number }>;
    };

    const streams = Array.isArray(parsed.streams) ? parsed.streams : [];
    const videoStream = streams.find((s) => s.codec_type === "video");
    const hasAudio = streams.some((s) => s.codec_type === "audio");
    const durationSec = Number(parsed.format?.duration);

    if (!videoStream || !videoStream.width || !videoStream.height) {
      throw new Error("Output MP4 is missing a valid video stream.");
    }

    if (!Number.isFinite(durationSec) || durationSec <= 0) {
      throw new Error("Output MP4 duration could not be verified.");
    }

    const tolerance = Math.max(1.5, expectedDurationSec * 0.2);
    if (Math.abs(durationSec - expectedDurationSec) > tolerance) {
      throw new Error(
        `Output duration (${durationSec.toFixed(2)}s) deviated beyond tolerance from expected (${expectedDurationSec.toFixed(2)}s).`
      );
    }

    if (
      expectedWidth &&
      expectedHeight &&
      (videoStream.width !== expectedWidth || videoStream.height !== expectedHeight)
    ) {
      throw new Error(
        `Output dimensions (${videoStream.width}×${videoStream.height}) do not match expected (${expectedWidth}×${expectedHeight}).`
      );
    }

    return {
      verificationLevel: "full-ffprobe",
      ffprobeSupported: true,
      ffprobePassed: true,
      durationSec,
      width: videoStream.width,
      height: videoStream.height,
      hasAudio,
      note: hasAudio
        ? "ffprobe verified video stream, dimensions, duration, and audio stream presence (verify lip/audio sync via preview player)."
        : "ffprobe verified video stream, dimensions, and duration (no audio stream present).",
    };
  } catch (error) {
    if (isAbortError(error)) throw error;

    // Distinguish structural validation failures vs ffprobe unavailability
    const msg = error instanceof Error ? error.message : "ffprobe unavailable";
    if (
      msg.startsWith("Output MP4") ||
      msg.startsWith("Output duration") ||
      msg.startsWith("Output dimensions")
    ) {
      throw error;
    }

    return {
      verificationLevel: "partial-fallback-required",
      ffprobeSupported: false,
      ffprobePassed: false,
      durationSec: null,
      width: null,
      height: null,
      hasAudio: null,
      note: `ffprobe unavailable or failed (${msg}); HTML5 partial verification required.`,
    };
  }
}

/**
 * Run a single isolated video trim / 9:16 conversion job in browser FFmpeg.wasm.
 * Original file is never modified. Progress is parsed from FFmpeg time logs when
 * reliable, never hitting 100% before output verification finishes.
 */
export async function runVideoConversionJob(
  options: VideoConversionOptions
): Promise<{
  blob: Blob;
  verification: OutputVerificationReport;
}> {
  if (activeJobId !== null) {
    throw new Error(
      "Another video processing job is already running. Cancel or wait for it to finish."
    );
  }

  const clipDuration = options.endSec - options.startSec;
  if (
    !Number.isFinite(options.startSec) ||
    !Number.isFinite(options.endSec) ||
    options.startSec < 0 ||
    clipDuration <= 0.5
  ) {
    throw new Error("Clip duration must be greater than 0.5 seconds.");
  }

  const myJobId = ++jobCounter;
  activeJobId = myJobId;

  const jobController = new AbortController();
  activeJobAbortController = jobController;

  const onExternalAbort = () => {
    cancelActiveFFmpegJob();
  };
  options.signal?.addEventListener("abort", onExternalAbort, { once: true });

  const startTimeMs = Date.now();
  const inName = `in_${myJobId}.mp4`;
  const outName = `out_${myJobId}.mp4`;
  const probeName = `probe_${myJobId}.json`;

  let workerRef: FFmpeg | null = null;
  let lastPercent: number | null = null;
  let logListener: ((event: { message: string }) => void) | null = null;

  const presetDims = OUTPUT_PRESETS[options.preset];
  const expectedWidth =
    options.mode === "trim-only" ? null : presetDims.width;
  const expectedHeight =
    options.mode === "trim-only" ? null : presetDims.height;

  try {
    activeJobPhase = "loading";
    workerRef = await loadFFmpegCore({
      signal: jobController.signal,
      onProgress: options.onProgress,
    });

    if (jobController.signal.aborted) {
      throw new DOMException("Video processing cancelled.", "AbortError");
    }

    activeJobPhase = "io";
    options.onProgress?.({
      stage: "preparing",
      percent: null,
      elapsedMs: Date.now() - startTimeMs,
      message: "Preparing video buffer in memory...",
    });

    const { fetchFile } = await import("@ffmpeg/util");
    const fileBytes = await fetchFile(options.file);

    if (jobController.signal.aborted) {
      throw new DOMException("Video processing cancelled.", "AbortError");
    }

    await workerRef.writeFile(inName, fileBytes, {
      signal: jobController.signal,
    });

    activeJobPhase = "exec";
    logListener = ({ message }) => {
      if (activeJobId !== myJobId) return;
      const parsedSec = parseFFmpegLogTimeSeconds(message);
      let nextPercent: number | null = lastPercent;

      if (parsedSec !== null && clipDuration > 0) {
        const ratio = parsedSec / clipDuration;
        if (Number.isFinite(ratio) && ratio >= 0 && ratio <= 1.05) {
          const bounded = Math.min(97, Math.max(1, Math.round(ratio * 97)));
          if (lastPercent === null || bounded >= lastPercent) {
            nextPercent = bounded;
            lastPercent = bounded;
          }
        }
      }

      options.onProgress?.({
        stage: "encoding",
        percent: nextPercent,
        elapsedMs: Date.now() - startTimeMs,
        message:
          nextPercent !== null
            ? `Encoding MP4 clip... ${nextPercent}%`
            : `Encoding MP4 clip... (${Math.floor((Date.now() - startTimeMs) / 1000)}s elapsed)`,
      });
    };

    workerRef.on("log", logListener);

    options.onProgress?.({
      stage: "encoding",
      percent: null,
      elapsedMs: Date.now() - startTimeMs,
      message: "Encoding MP4 clip...",
    });

    const args: string[] = [
      "-ss",
      options.startSec.toFixed(3),
      "-i",
      inName,
      "-t",
      clipDuration.toFixed(3),
      "-map",
      "0:v:0",
      "-map",
      "0:a?",
    ];

    if (options.mode === "center-crop") {
      args.push(
        "-vf",
        `scale=${presetDims.width}:${presetDims.height}:force_original_aspect_ratio=increase,crop=${presetDims.width}:${presetDims.height},setsar=1`
      );
    } else if (options.mode === "blurred-bg") {
      args.push(
        "-filter_complex",
        `[0:v]split=2[fg][bg];[bg]scale=${presetDims.width}:${presetDims.height}:force_original_aspect_ratio=increase,crop=${presetDims.width}:${presetDims.height},boxblur=20:5[b];[fg]scale=${presetDims.width}:${presetDims.height}:force_original_aspect_ratio=decrease[f];[b][f]overlay=(W-w)/2:(H-h)/2,setsar=1`
      );
    } else {
      // Ensure even dimensions for yuv420p compatibility
      args.push("-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2");
    }

    args.push(
      "-c:v",
      "libx264",
      "-preset",
      "veryfast",
      "-crf",
      "23",
      "-pix_fmt",
      "yuv420p",
      "-c:a",
      "aac",
      "-b:a",
      "128k",
      "-ar",
      "44100",
      "-af",
      "aresample=async=1:first_pts=0",
      "-shortest",
      "-movflags",
      "+faststart",
      outName
    );

    const exitCode = await workerRef.exec(args, -1, {
      signal: jobController.signal,
    });

    if (jobController.signal.aborted) {
      throw new DOMException("Video processing cancelled.", "AbortError");
    }

    if (exitCode !== 0) {
      throw new Error(`Video encoding failed with exit code ${exitCode}.`);
    }

    options.onProgress?.({
      stage: "verifying",
      percent: 98,
      elapsedMs: Date.now() - startTimeMs,
      message: "Verifying exported MP4 output...",
    });

    const verification = await verifyWithFFprobe(
      workerRef,
      outName,
      probeName,
      clipDuration,
      expectedWidth,
      expectedHeight,
      jobController.signal
    );

    activeJobPhase = "io";
    const outData = await workerRef.readFile(outName, "binary", {
      signal: jobController.signal,
    });

    const bytes =
      outData instanceof Uint8Array
        ? outData
        : new TextEncoder().encode(String(outData));

    if (bytes.byteLength <= 1024) {
      throw new Error("Exported MP4 file was empty or corrupted.");
    }

    const blob = new Blob([Uint8Array.from(bytes)], { type: "video/mp4" });

    return {
      blob,
      verification,
    };
  } finally {
    options.signal?.removeEventListener("abort", onExternalAbort);

    if (workerRef && logListener) {
      try {
        workerRef.off("log", logListener);
      } catch {
        // Ignore if worker terminated
      }
    }

    // Only attempt MEMFS cleanup when the worker is STILL alive (never on a terminated worker)
    if (workerRef && ffmpegInstance === workerRef && loadStatus === "ready") {
      await safeDeleteMemfs(workerRef, [inName, outName, probeName]);
    }

    if (activeJobId === myJobId) {
      activeJobId = null;
      activeJobAbortController = null;
      activeJobPhase = "idle";
    }
  }
}
