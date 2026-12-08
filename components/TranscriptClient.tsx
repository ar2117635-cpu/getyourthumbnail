"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ToolRelatedFooter } from "@/components/ToolRelatedFooter";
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
  buildSrtContent,
  buildTranscriptTextContent,
  buildVttContent,
  downloadExportFile,
  formatReadableTimestamp,
  sanitizeExportSegments,
  type ExportableSegment,
} from "@/lib/subtitleExport";

const MAX_TRANSCRIPT_DURATION_SEC = 1200; // 20 minutes MVP cap

function isAbortError(error: unknown): boolean {
  return (
    (error instanceof DOMException && error.name === "AbortError") ||
    (typeof error === "object" &&
      error !== null &&
      "name" in error &&
      (error as { name?: unknown }).name === "AbortError")
  );
}

async function readVideoDuration(file: File): Promise<number> {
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

    return video.duration;
  } finally {
    URL.revokeObjectURL(url);
    video.removeAttribute("src");
    video.load();
  }
}

export default function TranscriptPage() {
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [sourceUrl, setSourceUrl] = useState("");
  const [duration, setDuration] = useState(0);

  const [language, setLanguage] = useState("Auto");
  const [includeTimestamps, setIncludeTimestamps] = useState(true);
  const [speakerLabels, setSpeakerLabels] = useState(true);
  const [includeSummary, setIncludeSummary] = useState(true);

  const [sharedSession, setSharedSession] = useState<SharedVideoSession | null>(
    null
  );
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [warningMessage, setWarningMessage] = useState("");

  const [summary, setSummary] = useState("");
  const [topics, setTopics] = useState<string[]>([]);
  const [segments, setSegments] = useState<ExportableSegment[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [copiedNotice, setCopiedNotice] = useState("");

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const sharedSessionRef = useRef<SharedVideoSession | null>(null);

  useEffect(() => {
    sharedSessionRef.current = sharedSession;
  }, [sharedSession]);

  useEffect(() => {
    return () => {
      if (sourceUrl) URL.revokeObjectURL(sourceUrl);
    };
  }, [sourceUrl]);

  useEffect(() => {
    const onUnload = () => {
      sendBestEffortReleaseBeacon(sharedSessionRef.current);
    };
    window.addEventListener("beforeunload", onUnload);
    return () => {
      window.removeEventListener("beforeunload", onUnload);
      abortRef.current?.abort();
      releaseConsumerLock("transcript");
    };
  }, []);

  const filteredSegments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return segments;
    return segments.filter(
      (s) =>
        s.text.toLowerCase().includes(q) ||
        (s.speaker && s.speaker.toLowerCase().includes(q))
    );
  }, [segments, searchQuery]);

  async function handleSelectVideo(file?: File) {
    if (!file || loading) return;

    if (!resolveVideoMimeType(file)) {
      setErrorMessage("Please select a valid video file (MP4, MOV, WEBM).");
      return;
    }

    if (file.size > 300 * 1024 * 1024) {
      setErrorMessage("Video exceeds the 300 MB app upload ceiling.");
      return;
    }

    setErrorMessage("");
    setWarningMessage("");
    setStatusMessage("Reading local video duration...");
    setSegments([]);
    setSummary("");
    setTopics([]);

    try {
      const videoDuration = await readVideoDuration(file);

      if (videoDuration > MAX_TRANSCRIPT_DURATION_SEC) {
        setSourceFile(null);
        setSourceUrl("");
        setDuration(0);
        setErrorMessage(
          `Video is ${(videoDuration / 60).toFixed(1)} minutes long. The Transcript MVP enforces a 20-minute (1200s) maximum duration limit.`
        );
        setStatusMessage("");
        return;
      }

      const nextUrl = URL.createObjectURL(file);
      const sig = buildLocalFileSignature(file);
      const existing = getStoredSharedVideoSession(sig);

      setSourceFile(file);
      setSourceUrl(nextUrl);
      setDuration(videoDuration);
      setSharedSession(existing);

      setStatusMessage(
        existing
          ? `Loaded ${file.name} (${videoDuration.toFixed(1)}s). Existing cloud upload session ready to reuse.`
          : `Loaded ${file.name} (${videoDuration.toFixed(1)}s). Ready for transcription.`
      );
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Could not read video file."
      );
      setStatusMessage("");
    }
  }

  async function generateTranscript() {
    if (!sourceFile || loading || duration <= 0) return;

    if (duration > MAX_TRANSCRIPT_DURATION_SEC) {
      setErrorMessage("Video exceeds the 20-minute transcript MVP limit.");
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    acquireConsumerLock("transcript");
    setLoading(true);
    setProgress(0);
    setErrorMessage("");
    setWarningMessage("");
    setSummary("");
    setTopics([]);
    setSegments([]);

    try {
      const session = await uploadAndBindSharedVideo(sourceFile, {
        signal: controller.signal,
        onProgress: (pct, stage) => {
          setProgress(pct);
          setStatusMessage(stage);
        },
      });

      setSharedSession(session);
      setProgress(null);
      setStatusMessage("AI is transcribing your video...");

      let data: Record<string, any> = {};
      let ok = false;

      for (let attempt = 0; attempt < 20; attempt++) {
        if (controller.signal.aborted) {
          throw new DOMException("Transcription cancelled.", "AbortError");
        }

        const res = await fetch("/api/transcript", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            fileName: session.fileName,
            fileToken: session.fileToken,
            videoDuration: duration,
            language,
            speakerLabels,
            includeSummary,
          }),
        });

        const raw = await res.text();
        try {
          data = JSON.parse(raw);
        } catch {
          throw new Error(raw.slice(0, 250) || "Server returned invalid JSON.");
        }

        if (res.ok && data.success) {
          ok = true;
          break;
        }

        if (res.status === 503 && data.retryAfterSeconds === 3 && attempt < 19) {
          setStatusMessage(
            `Gemini is finalizing video processing (${attempt + 1}/20)...`
          );
          await new Promise<void>((resolve, reject) => {
            const timer = setTimeout(resolve, 3000);
            controller.signal.addEventListener(
              "abort",
              () => {
                clearTimeout(timer);
                reject(new DOMException("Transcription cancelled.", "AbortError"));
              },
              { once: true }
            );
          });
          continue;
        }

        throw new Error(data.error || "Transcription failed.");
      }

      if (!ok || !Array.isArray(data.segments)) {
        throw new Error(data.error || "Invalid transcript response.");
      }

      const validSegments = sanitizeExportSegments(
        data.segments as ExportableSegment[]
      );

      setSegments(validSegments);
      setSummary(typeof data.summary === "string" ? data.summary : "");
      setTopics(Array.isArray(data.topics) ? data.topics : []);

      if (data.incomplete || data.warning) {
        setWarningMessage(
          String(
            data.warning ||
              "AI output may be incomplete due to output-token or safety limits."
          )
        );
      }

      setStatusMessage(
        validSegments.length > 0
          ? `Generated ${validSegments.length} AI transcript segments.`
          : "No spoken dialogue was detected in this video."
      );
    } catch (error) {
      if (isAbortError(error)) return;
      setErrorMessage(
        error instanceof Error ? error.message : "Transcription failed."
      );
      setStatusMessage("");
    } finally {
      releaseConsumerLock("transcript");
      setLoading(false);
      setProgress(null);
    }
  }

  async function handleClearVideo() {
    if (loading) return;
    if (sharedSession) {
      try {
        await releaseSharedGeminiFile(sharedSession);
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : "Could not release cloud file."
        );
        return;
      }
    }
    setSharedSession(null);
    setSourceFile(null);
    setSourceUrl("");
    setDuration(0);
    setSegments([]);
    setSummary("");
    setTopics([]);
    setStatusMessage("");
    setErrorMessage("");
    setWarningMessage("");
  }

  function seekToTimestamp(sec: number) {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = Math.max(0, sec);
    void video.play().catch(() => {});
  }

  async function copyFullTranscript() {
    const text = buildTranscriptTextContent(segments, {
      includeTimestamps,
      includeSpeakers: speakerLabels,
      summary: includeSummary ? summary : "",
    });
    if (!text.trim()) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedNotice("Copied!");
      setTimeout(() => setCopiedNotice(""), 2000);
    } catch {
      setErrorMessage("Clipboard copy failed. Use TXT download instead.");
    }
  }

  function exportTxt() {
    const txt = buildTranscriptTextContent(segments, {
      includeTimestamps,
      includeSpeakers: speakerLabels,
      summary: includeSummary ? summary : "",
    });
    if (!txt.trim()) {
      setErrorMessage("No valid transcript segments to export.");
      return;
    }
    downloadExportFile("getyourthumbnail-transcript.txt", txt);
  }

  function exportJson() {
    const valid = sanitizeExportSegments(segments);
    if (valid.length === 0 && !summary) {
      setErrorMessage("No valid transcript data to export.");
      return;
    }
    const content = JSON.stringify(
      {
        notice: "AI-generated transcription; review for accuracy.",
        language,
        summary,
        topics,
        segments: valid,
      },
      null,
      2
    );
    downloadExportFile(
      "getyourthumbnail-transcript.json",
      content,
      "application/json;charset=utf-8"
    );
  }

  function exportSrt() {
    const srt = buildSrtContent(segments);
    if (!srt.trim()) {
      setErrorMessage("No valid transcript segments to export.");
      return;
    }
    downloadExportFile("getyourthumbnail-transcript.srt", srt);
  }

  function exportVtt() {
    const valid = sanitizeExportSegments(segments);
    if (valid.length === 0) {
      setErrorMessage("No valid transcript segments to export.");
      return;
    }
    downloadExportFile("getyourthumbnail-transcript.vtt", buildVttContent(valid));
  }

  return (
    <main style={styles.page}>
      <div style={styles.container}>
        <Link href="/" style={styles.back}>
          ← Back to GetYourThumbnail
        </Link>

        <header>
          <span style={styles.eyebrow}>AI TRANSCRIPTION WORKSPACE · 20 MIN MVP</span>
          <h1 style={styles.title}>Video to Transcript</h1>
          <p style={styles.muted}>
            AI-generated transcription (review for accuracy; not guaranteed
            perfect verbatim). Enforces a 20-minute (1,200s) MVP duration limit
            and shares uploaded Gemini files with Smart Clips via signed session
            tokens.
          </p>
        </header>

        <section style={styles.panel}>
          <div style={styles.rowBetween}>
            <h2 style={styles.h2}>1. Upload Video & Options</h2>
            {sourceFile && (
              <button
                type="button"
                disabled={loading}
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
              opacity: loading ? 0.6 : 1,
              cursor: loading ? "not-allowed" : "pointer",
            }}
          >
            <input
              type="file"
              accept="video/*"
              disabled={loading}
              style={{ display: "none" }}
              onChange={(e) => {
                void handleSelectVideo(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <strong>
              {sourceFile
                ? `${sourceFile.name} (${duration.toFixed(1)}s · ${(sourceFile.size / (1024 * 1024)).toFixed(1)} MB)`
                : "Click to select a video (up to 20 min / 300 MB upload cap)"}
            </strong>
            <span style={styles.muted}>
              Successful upload does not guarantee AI completion if free-tier
              quotas or 8,192 output tokens are exceeded.
            </span>
          </label>

          {sourceUrl && (
            <video
              ref={videoRef}
              src={sourceUrl}
              controls
              preload="metadata"
              style={{
                width: "100%",
                maxHeight: 280,
                borderRadius: 10,
                background: "#000",
                marginTop: 14,
              }}
            />
          )}

          <div style={styles.optionsGrid}>
            <div>
              <label htmlFor="transcript-lang" style={styles.label}>
                Transcript Language
              </label>
              <select
                id="transcript-lang"
                disabled={loading}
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

            <label style={styles.checkboxRow}>
              <input
                type="checkbox"
                checked={includeTimestamps}
                onChange={(e) => setIncludeTimestamps(e.target.checked)}
              />
              <span>Include timestamps</span>
            </label>

            <label style={styles.checkboxRow}>
              <input
                type="checkbox"
                checked={speakerLabels}
                disabled={loading}
                onChange={(e) => setSpeakerLabels(e.target.checked)}
              />
              <span>Generic speaker labels (Speaker 1, 2…)</span>
            </label>

            <label style={styles.checkboxRow}>
              <input
                type="checkbox"
                checked={includeSummary}
                disabled={loading}
                onChange={(e) => setIncludeSummary(e.target.checked)}
              />
              <span>Generate summary & topics</span>
            </label>
          </div>

          <button
            type="button"
            disabled={!sourceFile || loading}
            onClick={generateTranscript}
            style={{
              ...styles.primaryBtn,
              marginTop: 14,
              opacity: !sourceFile || loading ? 0.55 : 1,
            }}
          >
            {loading ? "Generating Transcript..." : "✦ Generate AI Transcript"}
          </button>

          {loading && progress !== null && (
            <div style={styles.progressWrap}>
              <div style={{ ...styles.progressFill, width: `${progress}%` }} />
            </div>
          )}

          {statusMessage && (
            <p style={{ fontSize: 13, color: "#c4b5fd", marginTop: 10 }}>
              {statusMessage}
            </p>
          )}

          {warningMessage && (
            <div style={styles.warningBanner}>⚠ {warningMessage}</div>
          )}

          {errorMessage && (
            <p style={{ fontSize: 13, color: "#fda4af", marginTop: 10 }}>
              {errorMessage}
            </p>
          )}
        </section>

        {(summary || topics.length > 0) && (
          <section style={styles.panel}>
            <h2 style={styles.h2}>AI Summary & Key Topics</h2>
            {summary && (
              <p style={{ fontSize: 13, color: "#e2ddf5", lineHeight: 1.7 }}>
                {summary}
              </p>
            )}
            {topics.length > 0 && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
                {topics.map((t, i) => (
                  <span key={i} style={styles.topicChip}>
                    {t}
                  </span>
                ))}
              </div>
            )}
          </section>
        )}

        {segments.length > 0 && (
          <section style={styles.panel}>
            <div style={styles.rowBetween}>
              <div>
                <h2 style={styles.h2}>2. Search & Export AI Transcript</h2>
                <p style={{ ...styles.muted, margin: 0 }}>
                  AI-generated output — click a timestamp to seek in preview.
                </p>
              </div>

              <button
                type="button"
                onClick={copyFullTranscript}
                style={styles.secondaryBtn}
              >
                {copiedNotice || "Copy Full Text"}
              </button>
            </div>

            <input
              type="search"
              placeholder="Search transcript text or speaker..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ ...styles.input, marginTop: 12 }}
            />

            <div style={styles.segmentList}>
              {filteredSegments.map((seg, i) => (
                <div key={i} style={styles.segmentRow}>
                  <button
                    type="button"
                    onClick={() => seekToTimestamp(seg.start)}
                    style={styles.timeBtn}
                  >
                    {includeTimestamps
                      ? formatReadableTimestamp(seg.start)
                      : `#${i + 1}`}
                  </button>
                  <div style={{ fontSize: 13, lineHeight: 1.6 }}>
                    {speakerLabels && seg.speaker && (
                      <strong style={{ color: "#d8b4fe", marginRight: 6 }}>
                        {seg.speaker}:
                      </strong>
                    )}
                    <span>{seg.text}</span>
                  </div>
                </div>
              ))}
              {filteredSegments.length === 0 && (
                <p style={styles.muted}>No transcript lines match your search.</p>
              )}
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 14 }}>
              <button type="button" onClick={exportTxt} style={styles.primaryBtn}>
                ↓ Export TXT
              </button>
              <button type="button" onClick={exportJson} style={styles.secondaryBtn}>
                ↓ Export JSON
              </button>
              <button type="button" onClick={exportSrt} style={styles.secondaryBtn}>
                ↓ Export SRT
              </button>
              <button type="button" onClick={exportVtt} style={styles.secondaryBtn}>
                ↓ Export VTT
              </button>
            </div>
          </section>
        )}

        <ToolRelatedFooter currentPath="/transcript" />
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
  optionsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
    gap: 12,
    marginTop: 14,
    alignItems: "end",
  },
  checkboxRow: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    fontSize: 13,
    color: "#e2ddf5",
    padding: "9px 10px",
    borderRadius: 8,
    background: "#110f1d",
    border: "1px solid #2d2542",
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
  topicChip: {
    fontSize: 12,
    padding: "5px 10px",
    borderRadius: 999,
    background: "#201a34",
    border: "1px solid #443865",
    color: "#d8b4fe",
  },
  warningBanner: {
    marginTop: 12,
    padding: "10px 12px",
    borderRadius: 10,
    background: "rgba(245, 158, 11, 0.14)",
    border: "1px solid rgba(245, 158, 11, 0.4)",
    color: "#fcd34d",
    fontSize: 13,
  },
  segmentList: {
    display: "grid",
    gap: 8,
    marginTop: 12,
    maxHeight: 420,
    overflowY: "auto",
  },
  segmentRow: {
    display: "grid",
    gridTemplateColumns: "auto 1fr",
    gap: 12,
    alignItems: "start",
    padding: 10,
    borderRadius: 10,
    background: "#110f1d",
    border: "1px solid #2d2542",
  },
  timeBtn: {
    padding: "4px 9px",
    borderRadius: 6,
    border: "1px solid #443865",
    background: "#201a34",
    color: "#c4b5fd",
    fontSize: 12,
    fontWeight: 700,
    cursor: "pointer",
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
    borderRadius: 9,
    border: "1px solid #443865",
    background: "#201a34",
    color: "#f5f1ff",
    fontWeight: 600,
    cursor: "pointer",
    fontSize: 12,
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
