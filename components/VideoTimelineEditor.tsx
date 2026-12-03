"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  OUTPUT_PRESETS,
  type OutputPreset,
  type OutputVerificationReport,
  type VideoConversionMode,
} from "@/lib/ffmpegClient";

export type PlaybackCheckStatus = {
  tested: boolean;
  passed: boolean;
  checkedPoints: Array<"start" | "middle" | "end">;
  durationSec: number;
  width: number;
  height: number;
  note: string;
};

type VideoTimelineEditorProps = {
  sourceFile: File | null;
  sourceUrl: string;
  duration: number;
  startSec: number;
  endSec: number;
  onRangeChange: (startSec: number, endSec: number) => void;
  minClipSec?: number;
  maxClipSec?: number;
  mode?: VideoConversionMode;
  onModeChange?: (mode: VideoConversionMode) => void;
  showCropMode?: boolean;
  allowTrimOnly?: boolean;
  preset?: OutputPreset;
  onPresetChange?: (preset: OutputPreset) => void;
  showPreset?: boolean;
  disabled?: boolean;
  outputUrl?: string;
  outputVerification?: OutputVerificationReport | null;
  onPlaybackVerified?: (report: PlaybackCheckStatus) => void;
};

export default function VideoTimelineEditor({
  sourceFile,
  sourceUrl,
  duration,
  startSec,
  endSec,
  onRangeChange,
  minClipSec = 1,
  maxClipSec = 60,
  mode = "center-crop",
  onModeChange,
  showCropMode = true,
  allowTrimOnly = false,
  preset = "720p",
  onPresetChange,
  showPreset = true,
  disabled = false,
  outputUrl = "",
  outputVerification = null,
  onPlaybackVerified,
}: VideoTimelineEditorProps) {
  const sourceVideoRef = useRef<HTMLVideoElement | null>(null);
  const outputVideoRef = useRef<HTMLVideoElement | null>(null);
  const [previewPlayingSegment, setPreviewPlayingSegment] = useState(false);
  const [playbackCheck, setPlaybackCheck] =
    useState<PlaybackCheckStatus | null>(null);
  const [checkingPlayback, setCheckingPlayback] = useState(false);

  const clipDuration = Math.max(0, endSec - startSec);
  const isRangeValid =
    Number.isFinite(startSec) &&
    Number.isFinite(endSec) &&
    duration > 0 &&
    startSec >= 0 &&
    endSec <= duration &&
    clipDuration >= minClipSec &&
    clipDuration <= maxClipSec;

  // Reset playback check whenever outputUrl changes
  useEffect(() => {
    setPlaybackCheck(null);
  }, [outputUrl]);

  // Auto-pause source preview when reaching endSec
  useEffect(() => {
    const video = sourceVideoRef.current;
    if (!video || !previewPlayingSegment) return;

    const onTimeUpdate = () => {
      if (video.currentTime >= endSec) {
        video.pause();
        setPreviewPlayingSegment(false);
      }
    };

    video.addEventListener("timeupdate", onTimeUpdate);
    return () => video.removeEventListener("timeupdate", onTimeUpdate);
  }, [endSec, previewPlayingSegment]);

  function previewSegment() {
    const video = sourceVideoRef.current;
    if (!video || !isRangeValid) return;

    video.currentTime = startSec;
    setPreviewPlayingSegment(true);
    void video.play().catch(() => {
      setPreviewPlayingSegment(false);
    });
  }

  async function verifyOutputPlayback() {
    const video = outputVideoRef.current;
    if (!video || !outputUrl || checkingPlayback) return;

    setCheckingPlayback(true);
    const checkedPoints: Array<"start" | "middle" | "end"> = [];

    try {
      if (!Number.isFinite(video.duration) || video.duration <= 0) {
        await new Promise<void>((resolve, reject) => {
          const timer = setTimeout(
            () => reject(new Error("Timed out loading output video metadata.")),
            10000
          );
          video.onloadedmetadata = () => {
            clearTimeout(timer);
            resolve();
          };
          video.onerror = () => {
            clearTimeout(timer);
            reject(new Error("Exported MP4 could not be decoded by browser."));
          };
        });
      }

      const outDuration = video.duration;
      const targets: Array<{ label: "start" | "middle" | "end"; time: number }> =
        [
          { label: "start", time: Math.min(0.05, outDuration * 0.05) },
          { label: "middle", time: outDuration * 0.5 },
          { label: "end", time: Math.max(0, outDuration - 0.25) },
        ];

      for (const target of targets) {
        await new Promise<void>((resolve, reject) => {
          const timer = setTimeout(
            () =>
              reject(
                new Error(`Seek timed out at ${target.label} (${target.time.toFixed(2)}s).`)
              ),
            8000
          );
          video.onseeked = () => {
            clearTimeout(timer);
            resolve();
          };
          video.onerror = () => {
            clearTimeout(timer);
            reject(new Error(`Playback error at ${target.label}.`));
          };
          video.currentTime = target.time;
        });

        checkedPoints.push(target.label);
      }

      video.currentTime = 0;

      const report: PlaybackCheckStatus = {
        tested: true,
        passed:
          checkedPoints.length === 3 &&
          video.videoWidth > 0 &&
          video.videoHeight > 0 &&
          outDuration > 0,
        checkedPoints,
        durationSec: outDuration,
        width: video.videoWidth,
        height: video.videoHeight,
        note: `Seek verified at start, middle, and end (${video.videoWidth}×${video.videoHeight}, ${outDuration.toFixed(2)}s). Listen via player to confirm audio sync.`,
      };

      setPlaybackCheck(report);
      onPlaybackVerified?.(report);
    } catch (error) {
      const failReport: PlaybackCheckStatus = {
        tested: true,
        passed: false,
        checkedPoints,
        durationSec: video.duration || 0,
        width: video.videoWidth || 0,
        height: video.videoHeight || 0,
        note:
          error instanceof Error
            ? error.message
            : "Output playback check failed.",
      };
      setPlaybackCheck(failReport);
      onPlaybackVerified?.(failReport);
    } finally {
      setCheckingPlayback(false);
    }
  }

  return (
    <div style={{ display: "grid", gap: 16 }}>
      {sourceFile && sourceUrl && (
        <div
          style={{
            background: "#110f1d",
            border: "1px solid #2d2542",
            borderRadius: 14,
            padding: 14,
          }}
        >
          <video
            ref={sourceVideoRef}
            src={sourceUrl}
            controls
            preload="metadata"
            style={{
              width: "100%",
              maxHeight: 340,
              borderRadius: 10,
              background: "#000",
              display: "block",
            }}
          />

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
              gap: 12,
              marginTop: 14,
            }}
          >
            <div>
              <label
                htmlFor="clip-start-sec"
                style={{ display: "block", fontSize: 12, color: "#b7afc9", marginBottom: 4 }}
              >
                Start (seconds)
              </label>
              <input
                id="clip-start-sec"
                type="number"
                min={0}
                max={Math.max(0, duration - minClipSec)}
                step={0.5}
                disabled={disabled || duration <= 0}
                value={Number.isFinite(startSec) ? startSec : 0}
                onChange={(e) => onRangeChange(Number(e.target.value), endSec)}
                style={inputStyle}
              />
            </div>

            <div>
              <label
                htmlFor="clip-end-sec"
                style={{ display: "block", fontSize: 12, color: "#b7afc9", marginBottom: 4 }}
              >
                End (seconds, max {duration.toFixed(1)}s)
              </label>
              <input
                id="clip-end-sec"
                type="number"
                min={minClipSec}
                max={duration || maxClipSec}
                step={0.5}
                disabled={disabled || duration <= 0}
                value={Number.isFinite(endSec) ? endSec : 0}
                onChange={(e) => onRangeChange(startSec, Number(e.target.value))}
                style={inputStyle}
              />
            </div>

            {showCropMode && onModeChange && (
              <div>
                <label
                  htmlFor="short-crop-mode"
                  style={{ display: "block", fontSize: 12, color: "#b7afc9", marginBottom: 4 }}
                >
                  9:16 Reframing Mode
                </label>
                <select
                  id="short-crop-mode"
                  disabled={disabled}
                  value={mode}
                  onChange={(e) =>
                    onModeChange(e.target.value as VideoConversionMode)
                  }
                  style={inputStyle}
                >
                  <option value="center-crop">Center Crop (9:16 Fill)</option>
                  <option value="blurred-bg">Blurred Background (9:16)</option>
                  {allowTrimOnly && (
                    <option value="trim-only">Keep Original Aspect (Trim Only)</option>
                  )}
                </select>
              </div>
            )}

            {showPreset && onPresetChange && (
              <div>
                <label
                  htmlFor="short-output-preset"
                  style={{ display: "block", fontSize: 12, color: "#b7afc9", marginBottom: 4 }}
                >
                  Output Resolution
                </label>
                <select
                  id="short-output-preset"
                  disabled={disabled}
                  value={preset}
                  onChange={(e) =>
                    onPresetChange(e.target.value as OutputPreset)
                  }
                  style={inputStyle}
                >
                  {(Object.keys(OUTPUT_PRESETS) as OutputPreset[]).map((key) => (
                    <option key={key} value={key}>
                      {OUTPUT_PRESETS[key].label}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
              marginTop: 12,
              fontSize: 12,
            }}
          >
            <span style={{ color: isRangeValid ? "#9fe6b8" : "#fda4af" }}>
              Selected Clip: {clipDuration.toFixed(1)}s{" "}
              {!isRangeValid &&
                `(Must be between ${minClipSec}s and ${maxClipSec}s within 0–${duration.toFixed(1)}s)`}
            </span>

            <button
              type="button"
              disabled={!isRangeValid || disabled}
              onClick={previewSegment}
              style={{
                padding: "8px 14px",
                borderRadius: 8,
                border: "1px solid #4d3f72",
                background: "#201a34",
                color: "#f5f1ff",
                fontWeight: 600,
                cursor: !isRangeValid || disabled ? "not-allowed" : "pointer",
              }}
            >
              ▶ Preview Selected Segment
            </button>
          </div>
        </div>
      )}

      {outputUrl && (
        <div
          style={{
            background: "#110f1d",
            border: "1px solid #352b4f",
            borderRadius: 14,
            padding: 14,
          }}
        >
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 8,
              marginBottom: 10,
            }}
          >
            <strong style={{ fontSize: 14 }}>Exported MP4 Preview</strong>
            {outputVerification && (
              <span
                style={{
                  fontSize: 11,
                  padding: "4px 9px",
                  borderRadius: 999,
                  background:
                    outputVerification.verificationLevel === "full-ffprobe" &&
                    outputVerification.ffprobePassed
                      ? "rgba(34, 197, 94, 0.14)"
                      : "rgba(245, 158, 11, 0.16)",
                  color:
                    outputVerification.verificationLevel === "full-ffprobe" &&
                    outputVerification.ffprobePassed
                      ? "#86efac"
                      : "#fcd34d",
                  border: "1px solid rgba(255,255,255,0.12)",
                }}
              >
                {outputVerification.verificationLevel === "full-ffprobe" &&
                outputVerification.ffprobePassed
                  ? "Full ffprobe stream check passed"
                  : "Partial verification only (ffprobe unavailable — use playback check)"}
              </span>
            )}
          </div>

          <video
            ref={outputVideoRef}
            src={outputUrl}
            controls
            preload="metadata"
            style={{
              width: "100%",
              maxHeight: 380,
              borderRadius: 10,
              background: "#000",
              display: "block",
            }}
          />

          {outputVerification && (
            <p style={{ fontSize: 12, color: "#b7afc9", marginTop: 10, marginBottom: 8 }}>
              {outputVerification.note}
            </p>
          )}

          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
            <button
              type="button"
              disabled={checkingPlayback}
              onClick={verifyOutputPlayback}
              style={{
                padding: "8px 14px",
                borderRadius: 8,
                border: "1px solid #4d3f72",
                background: "#201a34",
                color: "#f5f1ff",
                fontWeight: 600,
                cursor: checkingPlayback ? "wait" : "pointer",
              }}
            >
              {checkingPlayback
                ? "Checking Start / Middle / End..."
                : "Verify Start / Middle / End Playback"}
            </button>

            {playbackCheck && (
              <span
                style={{
                  fontSize: 12,
                  color: playbackCheck.passed ? "#86efac" : "#fda4af",
                }}
              >
                {playbackCheck.note}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  width: "100%",
  padding: "9px 11px",
  borderRadius: 8,
  border: "1px solid #352b4f",
  background: "#1a1529",
  color: "#f5f1ff",
  fontSize: 13,
};
