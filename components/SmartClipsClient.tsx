"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import VideoTimelineEditor from "@/components/VideoTimelineEditor";
import { ToolRelatedFooter } from "@/components/ToolRelatedFooter";
import {
  assessDeviceSafety,
  cancelActiveFFmpegJob,
  FFMPEG_CORE_VERSION,
  getFFmpegLoadStatus,
  OUTPUT_PRESETS,
  runVideoConversionJob,
  type FFmpegLoadStatus,
  type FFmpegProgressInfo,
  type OutputPreset,
  type OutputVerificationReport,
  type VideoConversionMode,
} from "@/lib/ffmpegClient";
import {
  acquireConsumerLock,
  buildLocalFileSignature,
  getStoredSharedVideoSession,
  releaseConsumerLock,
  releaseSharedGeminiFile,
  resolveVideoMimeType,
  sendBestEffortReleaseBeacon,
  uploadAndBindSharedVideo,
  type SharedVideoSession,
} from "@/lib/sharedVideoSession";
import {
  analyzeVideoLocally,
  type LocalVideoEvidenceSummary,
} from "@/lib/localSmartClips";

type SmartClipAnalysisSource =
  | "full-video-ai"
  | "frame-vision-ai"
  | "local-heuristic";

type AnalysisModeOption = "hybrid-auto" | "full-video" | "local-offline";

type SmartClip = {
  id: string;
  title: string;
  description?: string;
  hook: string;
  reason: string;
  score: number;
  start: number;
  end: number;
  duration?: number;
  analysisSource?: SmartClipAnalysisSource;
  thumbnailDataUrl?: string;
};

type ExtractedClipAsset = {
  url: string;
  sizeBytes: number;
  verification: OutputVerificationReport;
  mode: VideoConversionMode;
  preset: OutputPreset;
};

type ClassifiedError = {
  code: number | "TIMEOUT" | "NETWORK";
  title: string;
  message: string;
  guidance: string;
  canRetry: boolean;
};

function sanitizeUiErrorText(raw: string): string {
  return raw
    .replace(/https?:\/\/\S+/gi, "")
    .replace(/AIza[0-9A-Za-z_-]{10,}/g, "[redacted]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 320);
}

function classifyApiError(status: number | null, rawMessage: string): ClassifiedError {
  const safeMsg = sanitizeUiErrorText(rawMessage);
  const lower = safeMsg.toLowerCase();

  if (status === 429 || /quota|rate limit|free_tier/i.test(lower)) {
    const retryMatch = safeMsg.match(/Retry after\s+([^.\s]+)/i);
    return {
      code: 429,
      title: "HTTP 429 — Gemini API Quota Exceeded",
      message:
        safeMsg ||
        "The configured Gemini API key has exceeded its current request quota.",
      guidance: retryMatch
        ? `Wait until the quota window resets (${retryMatch[1]}) or enable billing on the Gemini API project before retrying. Automatic retries are disabled to avoid wasting quota.`
        : "Retry after the Gemini free-tier quota window resets or after enabling billing on the Gemini API project.",
      canRetry: true,
    };
  }

  if (status === 504 || /timed out|timeout|aborted due to timeout/i.test(lower)) {
    return {
      code: "TIMEOUT",
      title: "Timeout — AI Video Analysis Took Too Long",
      message:
        safeMsg ||
        "Video analysis exceeded the server request timeout before Gemini returned a result.",
      guidance:
        "Retry shortly or test a shorter video / smaller clip count so Gemini responds faster.",
      canRetry: true,
    };
  }

  if (status === 503 || /temporarily busy|high demand|unavailable/i.test(lower)) {
    return {
      code: 503,
      title: "HTTP 503 — Gemini Model Temporarily Unavailable",
      message:
        safeMsg ||
        "The configured Gemini video model is temporarily experiencing high demand.",
      guidance: "Wait 15–30 seconds and click Retry AI Analysis.",
      canRetry: true,
    };
  }

  if (status === 413 || /too large|exceeds.*size|300 mb/i.test(lower)) {
    return {
      code: 413,
      title: "HTTP 413 — Video File Too Large",
      message:
        safeMsg ||
        "The selected video exceeds upload or model input limits.",
      guidance: "Trim or compress the video first, or choose a file under 300 MB.",
      canRetry: false,
    };
  }

  if (status === 401 || status === 403 || /authentication|permission|token/i.test(lower)) {
    return {
      code: status === 403 ? 403 : 401,
      title: `HTTP ${status === 403 ? 403 : 401} — Authentication or Permission Error`,
      message:
        safeMsg ||
        "Your upload session expired or Gemini API credentials lack permission.",
      guidance: "Click Clear Video or Retry AI Analysis to start a fresh signed upload session.",
      canRetry: true,
    };
  }

  if (status === 400 || /invalid/i.test(lower)) {
    return {
      code: 400,
      title: "HTTP 400 — Invalid Request",
      message: safeMsg || "The request parameters or uploaded video format could not be validated.",
      guidance: "Verify you selected a valid MP4/MOV/WEBM video (>= 5s) and retry.",
      canRetry: true,
    };
  }

  if (status && status >= 500) {
    return {
      code: 500,
      title: `HTTP ${status} — Internal Processing Failure`,
      message: safeMsg || "An internal server error occurred while processing the video.",
      guidance: "Please retry in a moment. If the error persists, verify server configuration.",
      canRetry: true,
    };
  }

  return {
    code: status || "NETWORK",
    title: "Smart Clips Error",
    message: safeMsg || "Could not complete Smart Clips analysis.",
    guidance: "Check your internet connection and click Retry AI Analysis.",
    canRetry: true,
  };
}

function formatClock(sec: number): string {
  const safe = Math.max(0, Number.isFinite(sec) ? sec : 0);
  const mins = Math.floor(safe / 60);
  const rem = safe - mins * 60;
  return `${String(mins).padStart(2, "0")}:${rem < 10 ? "0" : ""}${rem.toFixed(1)}`;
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

async function readVideoMetadata(file: File): Promise<{
  duration: number;
  width: number;
  height: number;
}> {
  const video = document.createElement("video");
  const url = URL.createObjectURL(file);
  video.preload = "metadata";
  video.muted = true;
  video.src = url;

  try {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error("Timed out reading video metadata.")),
        15000
      );
      video.onloadedmetadata = () => {
        clearTimeout(timer);
        resolve();
      };
      video.onerror = () => {
        clearTimeout(timer);
        reject(new Error("Could not read this video file."));
      };
    });

    if (!Number.isFinite(video.duration) || video.duration <= 0) {
      throw new Error("Video duration could not be detected.");
    }
    if (!video.videoWidth || !video.videoHeight) {
      throw new Error("Video dimensions could not be detected.");
    }

    return {
      duration: video.duration,
      width: video.videoWidth,
      height: video.videoHeight,
    };
  } finally {
    URL.revokeObjectURL(url);
    video.removeAttribute("src");
    video.load();
  }
}

export default function SmartClipsPage() {
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [sourceUrl, setSourceUrl] = useState("");
  const [duration, setDuration] = useState(0);
  const [videoWidth, setVideoWidth] = useState(0);
  const [videoHeight, setVideoHeight] = useState(0);

  const [durationPref, setDurationPref] = useState<"15-30" | "30-60">("15-30");
  const [targetCount, setTargetCount] = useState<number>(4);
  const [language, setLanguage] = useState("Auto");
  const [analysisMode, setAnalysisMode] =
    useState<AnalysisModeOption>("hybrid-auto");
  const [activeSource, setActiveSource] =
    useState<SmartClipAnalysisSource | null>(null);
  const [activeModelLabel, setActiveModelLabel] = useState("");
  const [fallbackNotice, setFallbackNotice] = useState("");
  const [localEvidence, setLocalEvidence] =
    useState<LocalVideoEvidenceSummary | null>(null);
  const [batchExtracting, setBatchExtracting] = useState(false);

  const [sharedSession, setSharedSession] = useState<SharedVideoSession | null>(
    null
  );
  const [analyzing, setAnalyzing] = useState(false);
  const [hasAnalyzed, setHasAnalyzed] = useState(false);
  const [analysisElapsedSec, setAnalysisElapsedSec] = useState(0);
  const [analysisProgress, setAnalysisProgress] = useState<number | null>(null);
  const [analysisStatus, setStatusAnalysis] = useState("");
  const setAnalysisStatus = setStatusAnalysis;
  const [analysisError, setAnalysisError] = useState("");
  const [analysisErrorInfo, setAnalysisErrorInfo] =
    useState<ClassifiedError | null>(null);

  const [clips, setClips] = useState<SmartClip[]>([]);
  const [selectedClipId, setSelectedClipId] = useState<string>("");

  const [mode, setMode] = useState<VideoConversionMode>("center-crop");
  const [preset, setPreset] = useState<OutputPreset>("720p");
  const [engineStatus, setEngineStatus] = useState<FFmpegLoadStatus>(() =>
    getFFmpegLoadStatus()
  );
  const [exporting, setExporting] = useState(false);
  const [exportingClipId, setExportingClipId] = useState<string | null>(null);
  const [exportProgress, setExportProgress] =
    useState<FFmpegProgressInfo | null>(null);
  const [exportStatus, setExportStatus] = useState("");
  const [exportError, setExportError] = useState("");
  const [outputUrl, setOutputUrl] = useState("");
  const [outputVerification, setOutputVerification] =
    useState<OutputVerificationReport | null>(null);
  const [extractedClips, setExtractedClips] = useState<
    Record<string, ExtractedClipAsset>
  >({});

  const aiAbortRef = useRef<AbortController | null>(null);
  const ffmpegAbortRef = useRef<AbortController | null>(null);
  const exportRunRef = useRef(0);
  const sharedSessionRef = useRef<SharedVideoSession | null>(null);
  const extractedUrlsRef = useRef<string[]>([]);

  useEffect(() => {
    sharedSessionRef.current = sharedSession;
  }, [sharedSession]);

  useEffect(() => {
    if (!analyzing) {
      setAnalysisElapsedSec(0);
      return;
    }
    const started = Date.now();
    const timer = setInterval(() => {
      setAnalysisElapsedSec(Math.floor((Date.now() - started) / 1000));
    }, 1000);
    return () => clearInterval(timer);
  }, [analyzing]);

  useEffect(() => {
    return () => {
      if (sourceUrl) URL.revokeObjectURL(sourceUrl);
    };
  }, [sourceUrl]);

  useEffect(() => {
    return () => {
      for (const u of extractedUrlsRef.current) {
        try {
          URL.revokeObjectURL(u);
        } catch {
          // Ignore revoke errors
        }
      }
      extractedUrlsRef.current = [];
    };
  }, []);

  useEffect(() => {
    const onUnload = () => {
      sendBestEffortReleaseBeacon(sharedSessionRef.current);
    };
    window.addEventListener("beforeunload", onUnload);
    return () => {
      window.removeEventListener("beforeunload", onUnload);
      aiAbortRef.current?.abort();
      ffmpegAbortRef.current?.abort();
      cancelActiveFFmpegJob();
      releaseConsumerLock("smart-clips");
    };
  }, []);

  const selectedClip = useMemo(
    () => clips.find((c) => c.id === selectedClipId) || null,
    [clips, selectedClipId]
  );

  const safety = useMemo(() => {
    if (
      !sourceFile ||
      !selectedClip ||
      duration <= 0 ||
      videoWidth <= 0 ||
      videoHeight <= 0
    ) {
      return null;
    }

    return assessDeviceSafety({
      fileSizeBytes: sourceFile.size,
      videoWidth,
      videoHeight,
      durationSec: duration,
      clipDurationSec: Math.max(0, selectedClip.end - selectedClip.start),
      outputPreset: preset,
    });
  }, [sourceFile, selectedClip, duration, videoWidth, videoHeight, preset]);

  const selectedClipValid = useMemo(() => {
    if (!selectedClip || duration <= 0) return false;
    const len = selectedClip.end - selectedClip.start;
    return (
      Number.isFinite(selectedClip.start) &&
      Number.isFinite(selectedClip.end) &&
      selectedClip.start >= 0 &&
      selectedClip.end <= duration &&
      len >= 3 &&
      len <= 90
    );
  }, [selectedClip, duration]);

  function revokeAllExtractedClips() {
    for (const u of extractedUrlsRef.current) {
      try {
        URL.revokeObjectURL(u);
      } catch {
        // Ignore revoke errors
      }
    }
    extractedUrlsRef.current = [];
    setExtractedClips({});
  }

  async function handleSelectVideo(file?: File) {
    if (!file || analyzing || exporting) return;

    if (!resolveVideoMimeType(file)) {
      const errInfo = classifyApiError(
        400,
        "Please select a valid video file (MP4, MOV, WEBM)."
      );
      setAnalysisError(errInfo.message);
      setAnalysisErrorInfo(errInfo);
      return;
    }

    if (file.size > 300 * 1024 * 1024) {
      const errInfo = classifyApiError(
        413,
        "Video file exceeds the 300 MB app upload ceiling."
      );
      setAnalysisError(errInfo.message);
      setAnalysisErrorInfo(errInfo);
      return;
    }

    setAnalysisError("");
    setAnalysisErrorInfo(null);
    setFallbackNotice("");
    setActiveSource(null);
    setActiveModelLabel("");
    setLocalEvidence(null);
    setHasAnalyzed(false);
    setExportError("");
    setAnalysisStatus("Reading local video metadata...");
    setClips([]);
    setSelectedClipId("");
    setOutputUrl("");
    setOutputVerification(null);
    revokeAllExtractedClips();

    try {
      const meta = await readVideoMetadata(file);
      const nextUrl = URL.createObjectURL(file);
      const sig = buildLocalFileSignature(file);
      const existingSession = getStoredSharedVideoSession(sig);

      setSourceFile(file);
      setSourceUrl(nextUrl);
      setDuration(meta.duration);
      setVideoWidth(meta.width);
      setVideoHeight(meta.height);
      setSharedSession(existingSession);

      setAnalysisStatus(
        existingSession
          ? `Loaded ${file.name} (${meta.duration.toFixed(1)}s). Existing cloud upload session found and ready to reuse.`
          : `Loaded ${file.name} (${meta.width}×${meta.height}, ${meta.duration.toFixed(1)}s). Click "Find Smart Clips" to begin.`
      );
    } catch (error) {
      const errInfo = classifyApiError(
        400,
        error instanceof Error ? error.message : "Could not read video file."
      );
      setAnalysisError(errInfo.message);
      setAnalysisErrorInfo(errInfo);
      setAnalysisStatus("");
    }
  }

  function attachKeyframesToClips(
    rawClips: SmartClip[],
    evidence: LocalVideoEvidenceSummary,
    sourceTag: SmartClipAnalysisSource
  ): SmartClip[] {
    return rawClips.map((c) => {
      const mid = (c.start + c.end) / 2;
      const thumb = evidence.keyframes.reduce<string | undefined>(
        (best, kf, idx, arr) => {
          if (!best) return kf.dataUrl;
          const prevKf = arr.find((item) => item.dataUrl === best);
          if (!prevKf) return kf.dataUrl;
          return Math.abs(kf.timeSec - mid) < Math.abs(prevKf.timeSec - mid)
            ? kf.dataUrl
            : best;
        },
        undefined
      );
      return {
        ...c,
        analysisSource: c.analysisSource || sourceTag,
        thumbnailDataUrl: c.thumbnailDataUrl || thumb,
      };
    });
  }

  async function findSmartClips(overrideMode?: AnalysisModeOption) {
    const activeMode = overrideMode || analysisMode;
    if (!sourceFile || analyzing || duration < 5) {
      if (sourceFile && duration < 5) {
        const errInfo = classifyApiError(
          400,
          "Video must be at least 5 seconds long for Smart Clips."
        );
        setAnalysisError(errInfo.message);
        setAnalysisErrorInfo(errInfo);
      }
      return;
    }

    aiAbortRef.current?.abort();
    const controller = new AbortController();
    aiAbortRef.current = controller;

    acquireConsumerLock("smart-clips");
    setAnalyzing(true);
    setHasAnalyzed(false);
    setAnalysisError("");
    setAnalysisErrorInfo(null);
    setFallbackNotice("");
    setActiveSource(null);
    setActiveModelLabel("");
    setAnalysisProgress(0);
    setClips([]);
    setSelectedClipId("");
    setOutputUrl("");
    setOutputVerification(null);
    revokeAllExtractedClips();

    let lastHttpStatus: number | null = null;
    const [minDurationSec, maxDurationSec] =
      duration < 25
        ? [3, Math.max(5, Math.min(20, Math.floor(duration)))]
        : durationPref === "15-30"
          ? [15, 30]
          : [30, 60];

    try {
      if (activeMode === "local-offline" || activeMode === "hybrid-auto") {
        const evidence = await analyzeVideoLocally({
          file: sourceFile,
          durationSec: duration,
          durationPref,
          targetCount,
          signal: controller.signal,
          onProgress: (pct, stage) => {
            setAnalysisProgress(pct);
            setAnalysisStatus(stage);
          },
        });
        setLocalEvidence(evidence);

        if (activeMode === "local-offline") {
          const finalClips = evidence.heuristicClips;
          setHasAnalyzed(true);
          setActiveSource("local-heuristic");
          setActiveModelLabel("Local Browser Scene + Web Audio Analyzer");
          setClips(finalClips);
          if (finalClips.length > 0) {
            setSelectedClipId(finalClips[0].id);
          }
          setAnalysisStatus(
            `Detected ${finalClips.length} evidence-backed candidate segment${finalClips.length === 1 ? "" : "s"} offline (${evidence.sceneCutTimestamps.length} scene shift(s); ${evidence.audioNote}).`
          );
          return;
        }

        // hybrid-auto: Try fast free Frame Vision AI (gemini-3.5-flash-lite) with sampled frames + telemetry
        setAnalysisProgress(94);
        setAnalysisStatus(
          "Analyzing sampled frames & timeline signals with Vision AI..."
        );

        try {
          const res = await fetch("/api/smart-clips", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: controller.signal,
            body: JSON.stringify({
              analysisMode: "frames",
              videoDuration: duration,
              targetCount,
              minDurationSec,
              maxDurationSec,
              language,
              audioAvailable: evidence.audioAvailable,
              frames: evidence.keyframes.slice(0, 8),
            }),
          });

          lastHttpStatus = res.status;
          const raw = await res.text();
          const data = JSON.parse(raw) as Record<string, any>;

          if (res.ok && data.success && Array.isArray(data.clips) && data.clips.length > 0) {
            const hydrated = attachKeyframesToClips(
              data.clips as SmartClip[],
              evidence,
              "frame-vision-ai"
            );
            setHasAnalyzed(true);
            setActiveSource("frame-vision-ai");
            setActiveModelLabel(
              String(data.model || "gemini-3.5-flash-lite (sampled frames)")
            );
            setClips(hydrated);
            setSelectedClipId(hydrated[0].id);
            setAnalysisStatus(
              `Found ${hydrated.length} visual clip suggestion${hydrated.length === 1 ? "" : "s"} via ${data.model || "gemini-3.5-flash-lite"} (${evidence.keyframes.length} frames, ${evidence.sceneCutTimestamps.length} scene cuts).`
            );
            return;
          }

          const reason =
            typeof data.error === "string" && data.error
              ? data.error
              : `HTTP ${res.status} / empty frame AI result`;
          throw new Error(reason);
        } catch (frameAiErr) {
          if (isAbortError(frameAiErr)) throw frameAiErr;
          const reasonMsg =
            frameAiErr instanceof Error
              ? sanitizeUiErrorText(frameAiErr.message)
              : "Cloud Vision AI unavailable";
          const fallbackClips = evidence.heuristicClips;
          setHasAnalyzed(true);
          setActiveSource("local-heuristic");
          setActiveModelLabel("Local Scene & Audio Fallback (Zero Cloud Cost)");
          setFallbackNotice(
            `Cloud Vision AI could not run (${reasonMsg}). Automatically switched to free Local Scene & Audio Heuristic Detection — timestamps and scores reflect measured visual frame motion, scene shifts, and audio energy (not AI semantic understanding).`
          );
          setClips(fallbackClips);
          if (fallbackClips.length > 0) {
            setSelectedClipId(fallbackClips[0].id);
          }
          setAnalysisStatus(
            `Fallback complete: ${fallbackClips.length} local scene/audio segment${fallbackClips.length === 1 ? "" : "s"} ready for MP4 extraction.`
          );
          return;
        }
      }

      // Full Video Cloud AI mode (resumable Gemini upload + gemini-3.8-flash)
      const session = await uploadAndBindSharedVideo(sourceFile, {
        signal: controller.signal,
        onProgress: (pct, stage) => {
          setAnalysisProgress(pct);
          setAnalysisStatus(stage);
        },
      });

      setSharedSession(session);
      setAnalysisProgress(null);
      setAnalysisStatus("Full Video AI is analyzing video + audio...");

      let data: Record<string, any> = {};
      let ok = false;

      for (let attempt = 0; attempt < 20; attempt++) {
        if (controller.signal.aborted) {
          throw new DOMException("Analysis cancelled.", "AbortError");
        }

        const res = await fetch("/api/smart-clips", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            analysisMode: "video",
            fileName: session.fileName,
            fileToken: session.fileToken,
            videoDuration: duration,
            targetCount,
            minDurationSec,
            maxDurationSec,
            language,
          }),
        });

        lastHttpStatus = res.status;
        const raw = await res.text();
        try {
          data = JSON.parse(raw);
        } catch {
          throw classifyApiError(
            res.status,
            raw.slice(0, 250) || "Server returned invalid JSON."
          );
        }

        if (res.ok && data.success) {
          ok = true;
          break;
        }

        const isStillProcessing =
          (res.status === 202 || res.status === 503) &&
          Number.isFinite(Number(data.retryAfterSeconds));

        if (isStillProcessing && attempt < 19) {
          setAnalysisStatus(
            `Gemini is finalizing video processing (${attempt + 1}/20)...`
          );
          await new Promise<void>((resolve, reject) => {
            const timer = setTimeout(resolve, 3000);
            controller.signal.addEventListener(
              "abort",
              () => {
                clearTimeout(timer);
                reject(new DOMException("Analysis cancelled.", "AbortError"));
              },
              { once: true }
            );
          });
          continue;
        }

        throw classifyApiError(
          res.status,
          String(data.error || "Smart clip analysis failed.")
        );
      }

      if (!ok || !Array.isArray(data.clips)) {
        throw classifyApiError(
          lastHttpStatus,
          String(data.error || "Could not analyze smart clips.")
        );
      }

      const returnedClips = (data.clips as SmartClip[]).map((c) => ({
        ...c,
        analysisSource: "full-video-ai" as const,
      }));
      setHasAnalyzed(true);
      setActiveSource("full-video-ai");
      setActiveModelLabel(String(data.model || "gemini-3.8-flash (full video)"));
      setClips(returnedClips);
      if (returnedClips.length > 0) {
        setSelectedClipId(returnedClips[0].id);
        setAnalysisStatus(
          `Found ${returnedClips.length} validated clip suggestion${returnedClips.length === 1 ? "" : "s"}.${data.filteredOverlapCount ? ` (${data.filteredOverlapCount} overlapping suggestion(s) filtered.)` : ""}`
        );
      } else {
        setAnalysisStatus(
          "AI completed analysis but returned 0 non-overlapping clip suggestions matching your duration settings."
        );
      }
    } catch (error) {
      if (isAbortError(error)) return;
      const errInfo: ClassifiedError =
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        "title" in error &&
        "guidance" in error
          ? (error as ClassifiedError)
          : classifyApiError(
              lastHttpStatus,
              error instanceof Error ? error.message : "Smart clip analysis failed."
            );
      setAnalysisError(errInfo.message);
      setAnalysisErrorInfo(errInfo);
      setAnalysisStatus("");
    } finally {
      releaseConsumerLock("smart-clips");
      setAnalyzing(false);
      setAnalysisProgress(null);
    }
  }

  function updateClipRange(clipId: string, nextStart: number, nextEnd: number) {
    const safeStart = Number.isFinite(nextStart)
      ? Math.max(0, Math.min(nextStart, duration))
      : 0;
    const safeEnd = Number.isFinite(nextEnd)
      ? Math.max(0, Math.min(nextEnd, duration))
      : 0;

    setClips((prev) =>
      prev.map((c) =>
        c.id === clipId
          ? {
              ...c,
              start: safeStart,
              end: safeEnd,
              duration: Number(Math.max(0, safeEnd - safeStart).toFixed(2)),
            }
          : c
      )
    );
  }

  async function runSingleExtraction(targetClip: SmartClip): Promise<boolean> {
    if (!sourceFile) return false;
    const clipLen = targetClip.end - targetClip.start;
    const clipValid =
      Number.isFinite(targetClip.start) &&
      Number.isFinite(targetClip.end) &&
      targetClip.start >= 0 &&
      targetClip.end <= duration &&
      clipLen >= 3 &&
      clipLen <= 90;
    if (!clipValid) {
      setExportError(
        `Clip "${targetClip.title}" duration must be between 3s and 90s within 0–${duration.toFixed(1)}s.`
      );
      return false;
    }

    const clipSafety = assessDeviceSafety({
      fileSizeBytes: sourceFile.size,
      videoWidth,
      videoHeight,
      durationSec: duration,
      clipDurationSec: Math.max(0, clipLen),
      outputPreset: preset,
    });
    if (clipSafety.blockedReason) {
      setExportError(clipSafety.blockedReason);
      return false;
    }

    setSelectedClipId(targetClip.id);
    const myRun = ++exportRunRef.current;
    ffmpegAbortRef.current?.abort();
    const controller = new AbortController();
    ffmpegAbortRef.current = controller;

    setExporting(true);
    setExportingClipId(targetClip.id);
    setExportError("");
    setOutputUrl("");
    setOutputVerification(null);
    setExportStatus(`Starting browser MP4 extraction for "${targetClip.title}"...`);

    try {
      const result = await runVideoConversionJob({
        file: sourceFile,
        startSec: targetClip.start,
        endSec: targetClip.end,
        mode,
        preset,
        sourceWidth: videoWidth,
        sourceHeight: videoHeight,
        signal: controller.signal,
        onProgress: (info) => {
          if (exportRunRef.current === myRun) {
            setExportProgress(info);
            setExportStatus(info.message);
            setEngineStatus(getFFmpegLoadStatus());
          }
        },
      });

      if (exportRunRef.current !== myRun) return false;

      const clipUrl = URL.createObjectURL(result.blob);
      extractedUrlsRef.current.push(clipUrl);

      setExtractedClips((prev) => ({
        ...prev,
        [targetClip.id]: {
          url: clipUrl,
          sizeBytes: result.blob.size,
          verification: result.verification,
          mode,
          preset,
        },
      }));
      setOutputUrl(clipUrl);
      setOutputVerification(result.verification);
      setEngineStatus(getFFmpegLoadStatus());
      setExportStatus(
        result.verification.ffprobePassed
          ? `Clip MP4 ready (${targetClip.title}). Preview and download below.`
          : `Clip MP4 generated (${targetClip.title}) — run playback verification below.`
      );
      return true;
    } catch (error) {
      if (isAbortError(error)) {
        if (exportRunRef.current === myRun) {
          setEngineStatus(getFFmpegLoadStatus());
          setExportStatus("Clip export cancelled.");
        }
        return false;
      }
      if (exportRunRef.current === myRun) {
        setEngineStatus(getFFmpegLoadStatus());
        setExportError(
          error instanceof Error ? error.message : "Clip export failed."
        );
        setExportStatus("");
      }
      return false;
    } finally {
      if (exportRunRef.current === myRun) {
        setExporting(false);
        setExportingClipId(null);
        setExportProgress(null);
      }
    }
  }

  async function exportClip(targetClip: SmartClip) {
    if (exporting || batchExtracting) return;
    await runSingleExtraction(targetClip);
  }

  async function exportAllClipsSequentially() {
    if (!sourceFile || clips.length === 0 || exporting || batchExtracting) return;
    setBatchExtracting(true);
    try {
      for (let i = 0; i < clips.length; i++) {
        const clip = clips[i];
        if (extractedClips[clip.id]) continue;
        setExportStatus(`Batch extracting clip ${i + 1} of ${clips.length}: "${clip.title}"...`);
        const ok = await runSingleExtraction(clip);
        if (!ok) break;
      }
    } finally {
      setBatchExtracting(false);
    }
  }

  async function exportSelectedClip() {
    if (!selectedClip) return;
    await exportClip(selectedClip);
  }

  function handleCancelExport() {
    ffmpegAbortRef.current?.abort();
    cancelActiveFFmpegJob();
    setEngineStatus(getFFmpegLoadStatus());
    setExportingClipId(null);
    setExportStatus("Clip export cancelled. Worker reset cleanly.");
    setExportProgress(null);
  }

  async function handleClearVideo() {
    if (analyzing || exporting) return;
    if (sharedSession) {
      try {
        await releaseSharedGeminiFile(sharedSession);
      } catch (err) {
        const errInfo = classifyApiError(
          null,
          err instanceof Error ? err.message : "Could not clear cloud video."
        );
        setAnalysisError(errInfo.message);
        setAnalysisErrorInfo(errInfo);
        return;
      }
    }
    setSharedSession(null);
    setSourceFile(null);
    setSourceUrl("");
    setDuration(0);
    setVideoWidth(0);
    setVideoHeight(0);
    setHasAnalyzed(false);
    setFallbackNotice("");
    setActiveSource(null);
    setActiveModelLabel("");
    setLocalEvidence(null);
    setClips([]);
    setSelectedClipId("");
    setOutputUrl("");
    setOutputVerification(null);
    revokeAllExtractedClips();
    setAnalysisStatus("");
    setAnalysisError("");
    setAnalysisErrorInfo(null);
    setExportStatus("");
    setExportError("");
  }

  function downloadClipFile(url: string, clip: SmartClip) {
    if (!url) return;
    const slug = clip.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 40);
    const link = document.createElement("a");
    link.href = url;
    link.download = `getyourthumbnail-${slug || clip.id}.mp4`;
    link.click();
  }

  function downloadClip() {
    if (!outputUrl || !selectedClip) return;
    downloadClipFile(outputUrl, selectedClip);
  }

  return (
    <main style={styles.page}>
      <div style={styles.container}>
        <Link href="/" style={styles.back}>
          ← Back to GetYourThumbnail
        </Link>

        <header>
          <span style={styles.eyebrow}>AI HIGHLIGHT DETECTION + MP4 EXPORT</span>
          <h1 style={styles.title}>AI Smart Clips</h1>
          <p style={styles.muted}>
            Upload a video once (shared token-bound session up to 300 MB upload
            cap; upload does not guarantee AI completion), review AI engagement
            estimates, edit clip timestamps, and cut real MP4s in your browser
            (FFmpeg v{FFMPEG_CORE_VERSION}, engine status: {engineStatus}).
          </p>
        </header>

        <section style={styles.panel}>
          <div style={styles.rowBetween}>
            <h2 style={styles.h2}>1. Upload & Analyze Video</h2>
            {sourceFile && (
              <button
                type="button"
                disabled={analyzing || exporting}
                onClick={handleClearVideo}
                style={styles.secondaryBtn}
              >
                Clear Video & Release Cloud File
              </button>
            )}
          </div>

          <label
            style={{
              ...styles.dropzone,
              opacity: analyzing || exporting ? 0.6 : 1,
              cursor: analyzing || exporting ? "not-allowed" : "pointer",
            }}
          >
            <input
              type="file"
              accept="video/*"
              disabled={analyzing || exporting}
              style={{ display: "none" }}
              onChange={(e) => {
                void handleSelectVideo(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <strong>
              {sourceFile
                ? `${sourceFile.name} (${(sourceFile.size / (1024 * 1024)).toFixed(1)} MB)`
                : "Click to select a video (MP4, MOV, WEBM)"}
            </strong>
            <span style={styles.muted}>
              Original file stays untouched. Uploaded cloud file is shared
              across Smart Clips & Transcript until you click Clear Video (48h
              auto-expiry fallback).
            </span>
          </label>

          {sourceFile && sourceUrl && (
            <div style={styles.selectedCard}>
              <div style={styles.rowBetween}>
                <div>
                  <strong style={{ fontSize: 14 }}>{sourceFile.name}</strong>
                  <div style={{ fontSize: 12, color: "#cbd5e1", marginTop: 4 }}>
                    Size: {(sourceFile.size / (1024 * 1024)).toFixed(2)} MB ·
                    Resolution: {videoWidth}×{videoHeight} · Duration:{" "}
                    {duration.toFixed(1)}s
                  </div>
                </div>
                <span style={styles.scoreBadge}>
                  {sharedSession ? "Cloud File Ready" : "Selected Locally"}
                </span>
              </div>
              <video
                src={sourceUrl}
                controls
                preload="metadata"
                style={{
                  width: "100%",
                  maxHeight: 240,
                  marginTop: 10,
                  borderRadius: 10,
                  background: "#000",
                  display: "block",
                }}
              />
            </div>
          )}

          <div style={styles.grid3}>
            <div>
              <label htmlFor="clip-duration-pref" style={styles.label}>
                Clip Duration Preference
              </label>
              <select
                id="clip-duration-pref"
                disabled={analyzing}
                value={durationPref}
                onChange={(e) =>
                  setDurationPref(e.target.value as "15-30" | "30-60")
                }
                style={styles.input}
              >
                <option value="15-30">15–30 seconds</option>
                <option value="30-60">30–60 seconds</option>
              </select>
            </div>

            <div>
              <label htmlFor="clip-target-count" style={styles.label}>
                Max Clips (3–6)
              </label>
              <select
                id="clip-target-count"
                disabled={analyzing}
                value={targetCount}
                onChange={(e) => setTargetCount(Number(e.target.value))}
                style={styles.input}
              >
                {[3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>
                    Up to {n} clips
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="clip-analysis-mode" style={styles.label}>
                Analysis Method
              </label>
              <select
                id="clip-analysis-mode"
                disabled={analyzing || exporting}
                value={analysisMode}
                onChange={(e) =>
                  setAnalysisMode(e.target.value as AnalysisModeOption)
                }
                style={styles.input}
              >
                <option value="hybrid-auto">
                  Hybrid Free (Frame AI + Local Fallback)
                </option>
                <option value="local-offline">
                  Local Scene & Audio (100% Free Offline)
                </option>
                <option value="full-video">
                  Full Video Cloud AI (Upload Video)
                </option>
              </select>
            </div>

            <div>
              <label htmlFor="clip-language" style={styles.label}>
                Spoken Language
              </label>
              <select
                id="clip-language"
                disabled={analyzing}
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                style={styles.input}
              >
                <option>Auto</option>
                <option>Hindi</option>
                <option>English</option>
                <option>Hinglish</option>
                <option>Spanish</option>
                <option>French</option>
                <option>German</option>
              </select>
            </div>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 14 }}>
            <button
              type="button"
              disabled={!sourceFile || analyzing || exporting}
              onClick={() => void findSmartClips()}
              style={{
                ...styles.primaryBtn,
                opacity: !sourceFile || analyzing || exporting ? 0.55 : 1,
              }}
            >
              {analyzing
                ? "Analyzing Video..."
                : analysisMode === "local-offline"
                  ? "✦ Detect Local Scene Clips"
                  : "✦ Find AI Smart Clips"}
            </button>

            {analyzing && (
              <button
                type="button"
                onClick={() => aiAbortRef.current?.abort()}
                style={styles.cancelBtn}
              >
                ✕ Cancel Analysis
              </button>
            )}
          </div>

          {analyzing && (
            <div style={{ marginTop: 12 }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  fontSize: 12,
                  color: "#c4b5fd",
                  marginBottom: 6,
                }}
              >
                <span>
                  {analysisProgress !== null
                    ? analysisMode === "full-video"
                      ? "Uploading & binding video to Gemini..."
                      : "Sampling frames & analyzing scene/audio signals..."
                    : "AI highlight analysis in progress..."}
                </span>
                <span>
                  {analysisProgress !== null
                    ? `${analysisProgress}%`
                    : `${analysisElapsedSec}s elapsed`}
                </span>
              </div>
              <div style={styles.progressWrap}>
                <div
                  style={{
                    ...styles.progressFill,
                    width:
                      analysisProgress !== null
                        ? `${analysisProgress}%`
                        : "65%",
                  }}
                />
              </div>
            </div>
          )}

          {analysisStatus && (
            <p style={{ fontSize: 13, color: "#c4b5fd", marginTop: 10 }}>
              {analysisStatus}
            </p>
          )}

          {(analysisErrorInfo || analysisError) && (
            <div style={styles.errorBox} role="alert">
              <strong style={{ display: "block", fontSize: 14, color: "#fecdd3" }}>
                {analysisErrorInfo?.title || "Smart Clips Error"}
              </strong>
              <p style={{ fontSize: 13, color: "#ffe4e6", margin: "6px 0" }}>
                {analysisErrorInfo?.message || analysisError}
              </p>
              {analysisErrorInfo?.guidance && (
                <p style={{ fontSize: 12, color: "#fda4af", margin: "4px 0 10px" }}>
                  {analysisErrorInfo.guidance}
                </p>
              )}
              {sourceFile && !analyzing && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  {analysisErrorInfo?.canRetry !== false && (
                    <button
                      type="button"
                      disabled={exporting}
                      onClick={() => void findSmartClips()}
                      style={styles.retryBtn}
                    >
                      ↻ Retry Current Mode
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={exporting}
                    onClick={() => {
                      setAnalysisMode("hybrid-auto");
                      void findSmartClips("hybrid-auto");
                    }}
                    style={styles.secondaryBtn}
                  >
                    ✦ Try Free Hybrid Frame AI + Local Scene Fallback
                  </button>
                </div>
              )}
            </div>
          )}
        </section>

        {(clips.length > 0 || (hasAnalyzed && !analyzing && !analysisErrorInfo)) && (
          <section style={styles.panel}>
            <div style={styles.rowBetween}>
              <h2 style={styles.h2}>
                2.{" "}
                {activeSource === "local-heuristic"
                  ? "Detected Scene & Audio Segments (Free Local Fallback)"
                  : activeSource === "frame-vision-ai"
                    ? "AI Visual Frame Clip Suggestions"
                    : "AI Clip Suggestions"}
              </h2>
              {clips.length > 1 && (
                <button
                  type="button"
                  disabled={exporting || batchExtracting}
                  onClick={() => void exportAllClipsSequentially()}
                  style={styles.primaryBtnSm}
                >
                  {batchExtracting
                    ? "Batch Extracting MP4s..."
                    : `✦ Extract All ${clips.length} Clips (.mp4)`}
                </button>
              )}
            </div>

            {fallbackNotice && (
              <div style={styles.noticeBox} role="status">
                <strong style={{ display: "block", fontSize: 13, color: "#fde68a" }}>
                  Cloud AI Unavailable — Local Heuristic Detection Active
                </strong>
                <p style={{ fontSize: 12, color: "#fef3c7", margin: "4px 0 0" }}>
                  {fallbackNotice}
                </p>
              </div>
            )}

            {localEvidence && (
              <p style={{ fontSize: 12, color: "#a39bb7", margin: "4px 0 10px" }}>
                Method: {activeModelLabel || "Detected Signals"} · Frames sampled:{" "}
                {localEvidence.sampleCount} · Scene cuts:{" "}
                {localEvidence.sceneCutTimestamps.length} ·{" "}
                {localEvidence.audioNote}
              </p>
            )}

            {clips.length === 0 ? (
              <div style={styles.emptyBox}>
                <p style={{ margin: "0 0 10px", fontSize: 13, color: "#cbd5e1" }}>
                  Analysis completed cleanly but did not find valid
                  non-overlapping highlights for the selected duration range (
                  {durationPref}s). Try switching duration/mode or click Retry.
                </p>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  <button
                    type="button"
                    disabled={!sourceFile || analyzing || exporting}
                    onClick={() => void findSmartClips()}
                    style={styles.secondaryBtn}
                  >
                    ↻ Retry Analysis
                  </button>
                  <button
                    type="button"
                    disabled={!sourceFile || analyzing || exporting}
                    onClick={() => {
                      setAnalysisMode("local-offline");
                      void findSmartClips("local-offline");
                    }}
                    style={styles.secondaryBtn}
                  >
                    Run Local Scene & Audio Detection
                  </button>
                </div>
              </div>
            ) : (
              <>
                <p style={{ ...styles.muted, marginTop: 0 }}>
                  {activeSource === "local-heuristic"
                    ? "Signal Index (1–100) reflects measured frame motion, scene cuts, and audio energy (not AI engagement predictions)."
                    : activeSource === "frame-vision-ai"
                      ? `Analyzed from sampled video frames using ${activeModelLabel || "Gemini Vision AI"}. Extract real MP4 clips below.`
                      : "Scores are AI engagement estimates (1–100), not predicted views. Extract real MP4 clips directly or edit timestamps below."}
                </p>

                <div style={{ display: "grid", gap: 12 }}>
                  {clips.map((clip, idx) => {
                    const isSelected = clip.id === selectedClipId;
                    const len = Math.max(0, clip.end - clip.start);
                    const extracted = extractedClips[clip.id];
                    const isExtractingThis =
                      exporting && exportingClipId === clip.id;
                    const isHeuristic =
                      clip.analysisSource === "local-heuristic";
                    return (
                      <div
                        key={clip.id}
                        style={{
                          padding: 14,
                          borderRadius: 12,
                          background: isSelected ? "#221a38" : "#110f1d",
                          border: isSelected
                            ? "1px solid #a855f7"
                            : "1px solid #2d2542",
                        }}
                      >
                        <div style={styles.rowBetween}>
                          <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                            {clip.thumbnailDataUrl && (
                              <img
                                src={clip.thumbnailDataUrl}
                                alt={`Frame preview for ${clip.title}`}
                                style={{
                                  width: 88,
                                  height: 50,
                                  objectFit: "cover",
                                  borderRadius: 6,
                                  border: "1px solid #352b4f",
                                  flexShrink: 0,
                                }}
                              />
                            )}
                            <div>
                              <strong style={{ fontSize: 15 }}>
                                0{idx + 1}. {clip.title}
                              </strong>
                              <div
                                style={{
                                  fontSize: 12,
                                  color: "#e9d5ff",
                                  marginTop: 4,
                                }}
                              >
                                Timestamps: {formatClock(clip.start)} –{" "}
                                {formatClock(clip.end)} ({len.toFixed(1)}s) ·{" "}
                                {isHeuristic
                                  ? "Heuristic Signal"
                                  : clip.analysisSource === "frame-vision-ai"
                                    ? "Frame Vision AI"
                                    : "Full Video AI"}
                              </div>
                            </div>
                          </div>
                          <span style={styles.scoreBadge}>
                            {isHeuristic ? "Signal Index" : "AI Score"}:{" "}
                            {clip.score}/100 · {len.toFixed(1)}s
                          </span>
                        </div>

                        <p
                          style={{
                            fontSize: 13,
                            color: "#f3e8ff",
                            margin: "8px 0 4px",
                          }}
                        >
                          {clip.description || clip.hook}
                        </p>

                        <p
                          style={{
                            fontSize: 12,
                            color: "#a39bb7",
                            margin: "0 0 10px",
                          }}
                        >
                          <strong>Why selected:</strong> {clip.reason}
                        </p>

                        <div
                          style={{
                            display: "flex",
                            flexWrap: "wrap",
                            gap: 8,
                            alignItems: "center",
                          }}
                        >
                          <button
                            type="button"
                            disabled={exporting}
                            onClick={() => void exportClip(clip)}
                            style={styles.primaryBtnSm}
                          >
                            {isExtractingThis
                              ? "Extracting MP4..."
                              : extracted
                                ? "↻ Re-extract MP4"
                                : "✦ Extract Clip MP4"}
                          </button>

                          <button
                            type="button"
                            disabled={exporting}
                            onClick={() => {
                              setSelectedClipId(clip.id);
                              setOutputUrl(extracted?.url || "");
                              setOutputVerification(
                                extracted?.verification || null
                              );
                            }}
                            style={styles.secondaryBtn}
                          >
                            {isSelected
                              ? "✓ Selected in Timeline Editor"
                              : "Edit Timestamps"}
                          </button>

                          {extracted && (
                            <button
                              type="button"
                              onClick={() => downloadClipFile(extracted.url, clip)}
                              style={styles.downloadBtnSm}
                            >
                              ↓ Download MP4 (
                              {(extracted.sizeBytes / (1024 * 1024)).toFixed(2)}{" "}
                              MB)
                            </button>
                          )}
                        </div>

                        {extracted && (
                          <div style={{ marginTop: 12 }}>
                            <video
                              src={extracted.url}
                              controls
                              preload="metadata"
                              style={{
                                width: "100%",
                                maxHeight: 280,
                                borderRadius: 10,
                                background: "#000",
                                display: "block",
                              }}
                            />
                            <div
                              style={{
                                fontSize: 11,
                                color: "#86efac",
                                marginTop: 6,
                              }}
                            >
                              Extracted MP4 ({extracted.mode},{" "}
                              {extracted.preset}): {extracted.verification.note}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </section>
        )}

        {sourceFile && sourceUrl && selectedClip && (
          <section style={styles.panel}>
            <h2 style={styles.h2}>
              3. Edit Timestamps & Export MP4 ({selectedClip.title})
            </h2>

            {safety && (
              <div style={styles.safetyBox}>
                <div style={{ fontSize: 12, color: "#cbd5e1" }}>
                  <strong>Device Hint:</strong> {safety.deviceMemoryNote}
                </div>
                {safety.warnings.map((w, i) => (
                  <div key={i} style={{ fontSize: 12, color: "#fcd34d", marginTop: 4 }}>
                    ⚠ {w}
                  </div>
                ))}
                {safety.blockedReason && (
                  <div style={{ fontSize: 12, color: "#fda4af", marginTop: 4 }}>
                    ✕ {safety.blockedReason}
                  </div>
                )}
              </div>
            )}

            <div style={{ marginTop: 14 }}>
              <VideoTimelineEditor
                sourceFile={sourceFile}
                sourceUrl={sourceUrl}
                duration={duration}
                startSec={selectedClip.start}
                endSec={selectedClip.end}
                onRangeChange={(s, e) => updateClipRange(selectedClip.id, s, e)}
                minClipSec={3}
                maxClipSec={90}
                mode={mode}
                onModeChange={setMode}
                allowTrimOnly={true}
                preset={preset}
                onPresetChange={setPreset}
                disabled={exporting}
                outputUrl={outputUrl}
                outputVerification={outputVerification}
              />
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 16 }}>
              <button
                type="button"
                disabled={
                  !selectedClipValid ||
                  Boolean(safety?.blockedReason) ||
                  exporting
                }
                onClick={exportSelectedClip}
                style={{
                  ...styles.primaryBtn,
                  opacity:
                    !selectedClipValid ||
                    Boolean(safety?.blockedReason) ||
                    exporting
                      ? 0.55
                      : 1,
                }}
              >
                {exporting
                  ? "Exporting MP4 Clip..."
                  : `✦ Export Clip MP4 (${mode === "trim-only" ? "Original Aspect" : OUTPUT_PRESETS[preset].label})`}
              </button>

              {exporting && (
                <button
                  type="button"
                  onClick={handleCancelExport}
                  style={styles.cancelBtn}
                >
                  ✕ Cancel Export
                </button>
              )}

              {outputUrl && !exporting && (
                <button
                  type="button"
                  onClick={downloadClip}
                  style={styles.downloadBtn}
                >
                  ↓ Download Clip (.mp4)
                </button>
              )}
            </div>

            {exporting && exportProgress && (
              <div style={styles.progressWrap}>
                <div
                  style={{
                    ...styles.progressFill,
                    width:
                      exportProgress.percent !== null
                        ? `${exportProgress.percent}%`
                        : "45%",
                  }}
                />
              </div>
            )}

            {exportStatus && (
              <p style={{ fontSize: 13, color: "#c4b5fd", marginTop: 10 }}>
                {exportStatus}
              </p>
            )}

            {exportError && (
              <p style={{ fontSize: 13, color: "#fda4af", marginTop: 10 }}>
                {exportError}
              </p>
            )}
          </section>
        )}

        <ToolRelatedFooter currentPath="/smart-clips" />
      </div>
    </main>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: "100vh",
    background: "#0b0914",
    color: "#f5f1ff",
    padding: "28px 18px 64px",
    fontFamily: "Arial, Helvetica, sans-serif",
  },
  container: { maxWidth: 980, margin: "0 auto", display: "grid", gap: 18 },
  back: { color: "#b89bff", textDecoration: "none", fontSize: 13, fontWeight: 600 },
  eyebrow: {
    display: "inline-block",
    padding: "5px 10px",
    borderRadius: 999,
    background: "rgba(166, 107, 255, 0.14)",
    color: "#d8b4fe",
    fontSize: 11,
    fontWeight: 700,
    letterSpacing: 1,
  },
  title: { fontSize: 34, margin: "12px 0 8px" },
  h2: { fontSize: 18, margin: "0 0 12px" },
  muted: { color: "#a39bb7", fontSize: 13, lineHeight: 1.6 },
  panel: {
    background: "#151122",
    border: "1px solid #302741",
    borderRadius: 16,
    padding: 20,
  },
  rowBetween: {
    display: "flex",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
  },
  dropzone: {
    display: "grid",
    gap: 6,
    placeItems: "center",
    textAlign: "center",
    padding: "26px 16px",
    borderRadius: 12,
    border: "2px dashed #5d498d",
    background: "#1b162c",
  },
  grid3: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
    gap: 12,
    marginTop: 14,
  },
  label: { display: "block", fontSize: 12, color: "#b7afc9", marginBottom: 4 },
  input: {
    width: "100%",
    padding: "10px 12px",
    borderRadius: 8,
    border: "1px solid #352b4f",
    background: "#1a1529",
    color: "#f5f1ff",
    fontSize: 13,
  },
  scoreBadge: {
    fontSize: 12,
    padding: "4px 10px",
    borderRadius: 999,
    background: "rgba(166, 107, 255, 0.16)",
    color: "#e9d5ff",
    fontWeight: 700,
  },
  safetyBox: {
    padding: 12,
    borderRadius: 10,
    background: "#110f1d",
    border: "1px solid #2d2542",
  },
  primaryBtn: {
    padding: "12px 20px",
    borderRadius: 10,
    border: 0,
    background: "linear-gradient(110deg, #7c3aed, #c026d3)",
    color: "#fff",
    fontWeight: 700,
    cursor: "pointer",
  },
  secondaryBtn: {
    padding: "9px 14px",
    borderRadius: 9,
    border: "1px solid #443865",
    background: "#201a34",
    color: "#f5f1ff",
    fontWeight: 600,
    cursor: "pointer",
    fontSize: 12,
  },
  cancelBtn: {
    padding: "12px 18px",
    borderRadius: 10,
    border: "1px solid #7f1d1d",
    background: "#450a0a",
    color: "#fecaca",
    fontWeight: 700,
    cursor: "pointer",
  },
  downloadBtn: {
    padding: "12px 20px",
    borderRadius: 10,
    border: 0,
    background: "#16a34a",
    color: "#fff",
    fontWeight: 700,
    cursor: "pointer",
  },
  primaryBtnSm: {
    padding: "9px 14px",
    borderRadius: 9,
    border: 0,
    background: "linear-gradient(110deg, #7c3aed, #c026d3)",
    color: "#fff",
    fontWeight: 700,
    fontSize: 12,
    cursor: "pointer",
  },
  downloadBtnSm: {
    padding: "9px 14px",
    borderRadius: 9,
    border: 0,
    background: "#16a34a",
    color: "#fff",
    fontWeight: 700,
    fontSize: 12,
    cursor: "pointer",
  },
  retryBtn: {
    padding: "8px 14px",
    borderRadius: 8,
    border: "1px solid #fb7185",
    background: "#881337",
    color: "#fff",
    fontWeight: 700,
    fontSize: 12,
    cursor: "pointer",
  },
  selectedCard: {
    marginTop: 14,
    padding: 14,
    borderRadius: 12,
    background: "#110f1d",
    border: "1px solid #352b4f",
  },
  errorBox: {
    marginTop: 14,
    padding: 14,
    borderRadius: 12,
    background: "rgba(127, 29, 29, 0.28)",
    border: "1px solid rgba(251, 113, 133, 0.55)",
  },
  emptyBox: {
    padding: 14,
    borderRadius: 12,
    background: "#110f1d",
    border: "1px solid #2d2542",
  },
  noticeBox: {
    marginBottom: 12,
    padding: 12,
    borderRadius: 10,
    background: "rgba(180, 83, 9, 0.22)",
    border: "1px solid rgba(251, 191, 36, 0.45)",
  },
  progressWrap: {
    height: 8,
    marginTop: 14,
    borderRadius: 999,
    background: "#261f3b",
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    background: "linear-gradient(90deg, #8b5cf6, #ec4899)",
    transition: "width 0.25s ease",
  },
};
