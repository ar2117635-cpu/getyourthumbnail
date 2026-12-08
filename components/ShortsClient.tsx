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
  loadFFmpegCore,
  OUTPUT_PRESETS,
  runVideoConversionJob,
  type FFmpegLoadStatus,
  type FFmpegProgressInfo,
  type OutputPreset,
  type OutputVerificationReport,
  type VideoConversionMode,
} from "@/lib/ffmpegClient";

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

export default function ShortsPage() {
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [sourceUrl, setSourceUrl] = useState("");
  const [duration, setDuration] = useState(0);
  const [videoWidth, setVideoWidth] = useState(0);
  const [videoHeight, setVideoHeight] = useState(0);

  const [startSec, setStartSec] = useState(0);
  const [endSec, setEndSec] = useState(30);
  const [mode, setMode] = useState<VideoConversionMode>("center-crop");
  const [preset, setPreset] = useState<OutputPreset>("720p");

  const [engineStatus, setEngineStatus] = useState<FFmpegLoadStatus>(() =>
    getFFmpegLoadStatus()
  );
  const [processing, setProcessing] = useState(false);
  const [progressInfo, setProgressInfo] = useState<FFmpegProgressInfo | null>(
    null
  );
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const [outputUrl, setOutputUrl] = useState("");
  const [outputVerification, setOutputVerification] =
    useState<OutputVerificationReport | null>(null);

  const jobRunRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  // Revoke sourceUrl & outputUrl cleanly on change/unmount
  useEffect(() => {
    return () => {
      if (sourceUrl) URL.revokeObjectURL(sourceUrl);
    };
  }, [sourceUrl]);

  useEffect(() => {
    return () => {
      if (outputUrl) URL.revokeObjectURL(outputUrl);
    };
  }, [outputUrl]);

  // Cancel any active job if user navigates away
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      cancelActiveFFmpegJob();
    };
  }, []);

  const safety = useMemo(() => {
    if (!sourceFile || duration <= 0 || videoWidth <= 0 || videoHeight <= 0) {
      return null;
    }

    return assessDeviceSafety({
      fileSizeBytes: sourceFile.size,
      videoWidth,
      videoHeight,
      durationSec: duration,
      clipDurationSec: Math.max(0, endSec - startSec),
      outputPreset: preset,
    });
  }, [sourceFile, duration, videoWidth, videoHeight, startSec, endSec, preset]);

  const clipDuration = Math.max(0, endSec - startSec);
  const isRangeValid =
    duration > 0 &&
    Number.isFinite(startSec) &&
    Number.isFinite(endSec) &&
    startSec >= 0 &&
    endSec <= duration &&
    clipDuration >= 1 &&
    clipDuration <= 60;

  async function preloadEngine() {
    if (processing) return;

    const myRun = ++jobRunRef.current;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setProcessing(true);
    setErrorMessage("");
    setEngineStatus("loading");
    setStatusMessage(`Loading FFmpeg core v${FFMPEG_CORE_VERSION}...`);

    try {
      await loadFFmpegCore({
        signal: controller.signal,
        onProgress: (info) => {
          if (jobRunRef.current === myRun) {
            setProgressInfo(info);
            setStatusMessage(info.message);
          }
        },
      });
      if (jobRunRef.current === myRun) {
        setEngineStatus("ready");
        setStatusMessage(
          `Video engine ready (pinned single-thread v${FFMPEG_CORE_VERSION}).`
        );
      }
    } catch (error) {
      if (isAbortError(error)) {
        if (jobRunRef.current === myRun) {
          setEngineStatus(getFFmpegLoadStatus());
          setStatusMessage("Engine loading cancelled.");
        }
        return;
      }
      if (jobRunRef.current === myRun) {
        setEngineStatus("error");
        setErrorMessage(
          error instanceof Error ? error.message : "Could not load video engine."
        );
        setStatusMessage("");
      }
    } finally {
      if (jobRunRef.current === myRun) {
        setProcessing(false);
        setProgressInfo(null);
      }
    }
  }

  async function handleFileSelect(file?: File) {
    if (!file || processing) return;

    if (!file.type.startsWith("video/")) {
      setErrorMessage("Please select a valid video file (MP4, MOV, WEBM).");
      return;
    }

    setErrorMessage("");
    setStatusMessage("Reading video metadata...");
    setOutputUrl("");
    setOutputVerification(null);

    try {
      const meta = await readVideoMetadata(file);
      const nextUrl = URL.createObjectURL(file);

      setSourceFile(file);
      setSourceUrl(nextUrl);
      setDuration(meta.duration);
      setVideoWidth(meta.width);
      setVideoHeight(meta.height);
      setStartSec(0);
      setEndSec(Math.min(30, Number(meta.duration.toFixed(1))));

      const initialAssessment = assessDeviceSafety({
        fileSizeBytes: file.size,
        videoWidth: meta.width,
        videoHeight: meta.height,
        durationSec: meta.duration,
        clipDurationSec: Math.min(30, meta.duration),
        outputPreset: preset,
      });

      if (initialAssessment.recommendedPreset !== preset) {
        setPreset(initialAssessment.recommendedPreset);
      }

      setStatusMessage(
        `Loaded ${file.name} (${meta.width}×${meta.height}, ${meta.duration.toFixed(1)}s). Original file stays read-only.`
      );
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Failed to load selected video."
      );
      setStatusMessage("");
    }
  }

  function handleRangeChange(nextStart: number, nextEnd: number) {
    const safeStart = Number.isFinite(nextStart)
      ? Math.max(0, Math.min(nextStart, duration))
      : 0;
    const safeEnd = Number.isFinite(nextEnd)
      ? Math.max(0, Math.min(nextEnd, duration))
      : 0;
    setStartSec(safeStart);
    setEndSec(safeEnd);
  }

  function clearVideo() {
    if (processing) return;
    setSourceFile(null);
    setSourceUrl("");
    setDuration(0);
    setVideoWidth(0);
    setVideoHeight(0);
    setOutputUrl("");
    setOutputVerification(null);
    setErrorMessage("");
    setStatusMessage("");
  }

  function handleCancel() {
    abortRef.current?.abort();
    cancelActiveFFmpegJob();
    setEngineStatus(getFFmpegLoadStatus());
    setStatusMessage("Export cancelled. Video engine reset cleanly.");
    setProgressInfo(null);
  }

  async function convertToShort() {
    if (!sourceFile || !isRangeValid || processing) return;
    if (safety?.blockedReason) {
      setErrorMessage(safety.blockedReason);
      return;
    }

    const myRun = ++jobRunRef.current;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setProcessing(true);
    setErrorMessage("");
    setOutputUrl("");
    setOutputVerification(null);
    setStatusMessage("Starting browser video conversion...");

    try {
      const result = await runVideoConversionJob({
        file: sourceFile,
        startSec,
        endSec,
        mode,
        preset,
        sourceWidth: videoWidth,
        sourceHeight: videoHeight,
        signal: controller.signal,
        onProgress: (info) => {
          if (jobRunRef.current === myRun) {
            setProgressInfo(info);
            setStatusMessage(info.message);
            setEngineStatus(getFFmpegLoadStatus());
          }
        },
      });

      if (jobRunRef.current !== myRun) return;

      const nextOutUrl = URL.createObjectURL(result.blob);
      setOutputUrl(nextOutUrl);
      setOutputVerification(result.verification);
      setEngineStatus(getFFmpegLoadStatus());
      setStatusMessage(
        result.verification.ffprobePassed
          ? `Short MP4 ready (${OUTPUT_PRESETS[preset].width}×${OUTPUT_PRESETS[preset].height}). Verify playback below before downloading.`
          : "Short MP4 generated (partial verification only — run playback check below)."
      );
    } catch (error) {
      if (isAbortError(error)) {
        if (jobRunRef.current === myRun) {
          setEngineStatus(getFFmpegLoadStatus());
          setStatusMessage("Conversion cancelled.");
        }
        return;
      }

      if (jobRunRef.current === myRun) {
        setEngineStatus(getFFmpegLoadStatus());
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "Video conversion failed in browser."
        );
        setStatusMessage("");
      }
    } finally {
      if (jobRunRef.current === myRun) {
        setProcessing(false);
        setProgressInfo(null);
      }
    }
  }

  function downloadShort() {
    if (!outputUrl) return;
    const link = document.createElement("a");
    link.href = outputUrl;
    link.download = `getyourthumbnail-short-9x16-${preset}.mp4`;
    link.click();
  }

  return (
    <main style={styles.page}>
      <div style={styles.container}>
        <Link href="/" style={styles.back}>
          ← Back to GetYourThumbnail
        </Link>

        <header style={styles.header}>
          <span style={styles.eyebrow}>BROWSER VIDEO WORKSPACE · 9:16</span>
          <h1 style={styles.title}>Video to Shorts</h1>
          <p style={styles.muted}>
            Trim 1–60s clips and convert to 9:16 vertical MP4 directly in your
            browser using single-thread FFmpeg.wasm (v{FFMPEG_CORE_VERSION}).
            Your original video is never overwritten or uploaded to a server.
          </p>
        </header>

        <section style={styles.panel}>
          <div style={styles.rowBetween}>
            <div>
              <strong style={{ fontSize: 14 }}>
                Browser Video Engine Status:{" "}
                <span style={{ color: statusColor(engineStatus) }}>
                  {engineStatus.toUpperCase()}
                </span>
              </strong>
              <p style={{ ...styles.muted, margin: "4px 0 0" }}>
                Loads pinned v{FFMPEG_CORE_VERSION} single-thread JS & WASM
                (primary unpkg + jsDelivr fallback).
              </p>
            </div>

            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              {engineStatus !== "ready" && (
                <button
                  type="button"
                  disabled={processing}
                  onClick={preloadEngine}
                  style={styles.secondaryBtn}
                >
                  {engineStatus === "error"
                    ? "↻ Retry Engine Load"
                    : "Load Video Engine"}
                </button>
              )}
              {sourceFile && (
                <button
                  type="button"
                  disabled={processing}
                  onClick={clearVideo}
                  style={styles.secondaryBtn}
                >
                  Clear Video
                </button>
              )}
            </div>
          </div>
        </section>

        <section style={styles.panel}>
          <h2 style={styles.h2}>1. Choose Source Video</h2>
          <label
            style={{
              ...styles.dropzone,
              opacity: processing ? 0.6 : 1,
              cursor: processing ? "not-allowed" : "pointer",
            }}
          >
            <input
              type="file"
              accept="video/*"
              disabled={processing}
              style={{ display: "none" }}
              onChange={(e) => {
                void handleFileSelect(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <strong>
              {sourceFile
                ? `${sourceFile.name} (${(sourceFile.size / (1024 * 1024)).toFixed(1)} MB)`
                : "Click to select a video file (MP4, MOV, WEBM)"}
            </strong>
            <span style={styles.muted}>
              Processed locally in browser RAM. No file size is guaranteed safe
              across all devices.
            </span>
          </label>

          {safety && (
            <div style={styles.safetyBox}>
              <div style={{ fontSize: 12, color: "#cbd5e1" }}>
                <strong>Device Hint:</strong> {safety.deviceMemoryNote}
              </div>

              {safety.warnings.map((w, i) => (
                <div
                  key={i}
                  style={{ fontSize: 12, color: "#fcd34d", marginTop: 6 }}
                >
                  ⚠ {w}
                </div>
              ))}

              {safety.blockedReason && (
                <div
                  style={{ fontSize: 12, color: "#fda4af", marginTop: 6 }}
                >
                  ✕ {safety.blockedReason}
                </div>
              )}

              {safety.recommendedPreset !== preset && (
                <button
                  type="button"
                  disabled={processing}
                  onClick={() => setPreset(safety.recommendedPreset)}
                  style={{ ...styles.secondaryBtn, marginTop: 8 }}
                >
                  Switch to Recommended{" "}
                  {OUTPUT_PRESETS[safety.recommendedPreset].label}
                </button>
              )}
            </div>
          )}
        </section>

        {sourceFile && sourceUrl && (
          <section style={styles.panel}>
            <h2 style={styles.h2}>2. Trim, Reframe & Verify Output</h2>

            <VideoTimelineEditor
              sourceFile={sourceFile}
              sourceUrl={sourceUrl}
              duration={duration}
              startSec={startSec}
              endSec={endSec}
              onRangeChange={handleRangeChange}
              minClipSec={1}
              maxClipSec={60}
              mode={mode}
              onModeChange={setMode}
              preset={preset}
              onPresetChange={setPreset}
              disabled={processing}
              outputUrl={outputUrl}
              outputVerification={outputVerification}
            />

            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 12,
                marginTop: 16,
              }}
            >
              <button
                type="button"
                disabled={
                  !sourceFile ||
                  !isRangeValid ||
                  Boolean(safety?.blockedReason) ||
                  processing
                }
                onClick={convertToShort}
                style={{
                  ...styles.primaryBtn,
                  opacity:
                    !sourceFile ||
                    !isRangeValid ||
                    Boolean(safety?.blockedReason) ||
                    processing
                      ? 0.55
                      : 1,
                }}
              >
                {processing
                  ? "Processing MP4..."
                  : `✦ Convert to 9:16 Short (${OUTPUT_PRESETS[preset].width}×${OUTPUT_PRESETS[preset].height})`}
              </button>

              {processing && (
                <button
                  type="button"
                  onClick={handleCancel}
                  style={styles.cancelBtn}
                >
                  ✕ Cancel Export
                </button>
              )}

              {outputUrl && !processing && (
                <button
                  type="button"
                  onClick={downloadShort}
                  style={styles.downloadBtn}
                >
                  ↓ Download 9:16 Short (.mp4)
                </button>
              )}
            </div>

            {processing && progressInfo && (
              <div style={styles.progressWrap}>
                <div
                  style={{
                    ...styles.progressFill,
                    width:
                      progressInfo.percent !== null
                        ? `${progressInfo.percent}%`
                        : "45%",
                  }}
                />
              </div>
            )}

            {statusMessage && (
              <p style={{ fontSize: 13, color: "#c4b5fd", marginTop: 12 }}>
                {statusMessage}
              </p>
            )}

            {errorMessage && (
              <p style={{ fontSize: 13, color: "#fda4af", marginTop: 12 }}>
                {errorMessage}
              </p>
            )}
          </section>
        )}

        {!sourceFile && (statusMessage || errorMessage) && (
          <section style={styles.panel}>
            {statusMessage && (
              <p style={{ fontSize: 13, color: "#c4b5fd", margin: 0 }}>
                {statusMessage}
              </p>
            )}
            {errorMessage && (
              <p style={{ fontSize: 13, color: "#fda4af", margin: 0 }}>
                {errorMessage}
              </p>
            )}
          </section>
        )}

        <ToolRelatedFooter currentPath="/shorts" />
      </div>
    </main>
  );
}

function statusColor(status: FFmpegLoadStatus): string {
  if (status === "ready") return "#86efac";
  if (status === "loading") return "#fcd34d";
  if (status === "error") return "#fda4af";
  return "#cbd5e1";
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: "100vh",
    background: "#0b0914",
    color: "#f5f1ff",
    padding: "28px 18px 64px",
    fontFamily: "Arial, Helvetica, sans-serif",
  },
  container: {
    maxWidth: 980,
    margin: "0 auto",
    display: "grid",
    gap: 18,
  },
  back: {
    color: "#b89bff",
    textDecoration: "none",
    fontSize: 13,
    fontWeight: 600,
  },
  header: {
    padding: "8px 0 4px",
  },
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
  title: {
    fontSize: 34,
    margin: "12px 0 8px",
  },
  h2: {
    fontSize: 18,
    margin: "0 0 12px",
  },
  muted: {
    color: "#a39bb7",
    fontSize: 13,
    lineHeight: 1.6,
  },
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
    gap: 12,
  },
  dropzone: {
    display: "grid",
    gap: 6,
    placeItems: "center",
    textAlign: "center",
    padding: "28px 16px",
    borderRadius: 12,
    border: "2px dashed #5d498d",
    background: "#1b162c",
  },
  safetyBox: {
    marginTop: 14,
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
    padding: "10px 14px",
    borderRadius: 10,
    border: "1px solid #443865",
    background: "#201a34",
    color: "#f5f1ff",
    fontWeight: 600,
    cursor: "pointer",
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
