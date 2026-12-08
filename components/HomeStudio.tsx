"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { HOME_FAQS } from "@/lib/homeFaqs";
import {
  buildLocalFileSignature,
  resolveVideoMimeType,
  uploadFileInChunksThroughProxy,
} from "@/lib/sharedVideoSession";

type Caption = {
  start: number;
  end: number;
  text: string;
};

type Concept = {
  title: string;
  description: string;
  prompt: string;
  emotion?: string;
  color_style?: string;
};

async function readApiResponse(response: Response) {
  const text = await response.text();

  try {
    return JSON.parse(text);
  } catch {
    throw new Error(
      text.slice(0, 250) || "Server returned an invalid response."
    );
  }
}

function downloadText(filename: string, content: string) {
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;
  link.click();

  URL.revokeObjectURL(url);
}

function formatSrtTime(seconds: number) {
  const safe = Math.max(0, seconds);
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const milliseconds = Math.floor((safe % 1) * 1000);

  return (
    String(hours).padStart(2, "0") +
    ":" +
    String(minutes).padStart(2, "0") +
    ":" +
    String(secs).padStart(2, "0") +
    "," +
    String(milliseconds).padStart(3, "0")
  );
}

export default function Home() {
  const [active, setActive] = useState("Dashboard");
  const [dark, setDark] = useState(true);

  const [thumbFile, setThumbFile] = useState<File | null>(null);
  const [thumbDescription, setThumbDescription] = useState("");
  const [thumbAspectRatio, setThumbAspectRatio] = useState("16:9");
  const [thumbLoading, setThumbLoading] = useState(false);
  const [thumbStatus, setThumbStatus] = useState("");
  const [concepts, setConcepts] = useState<Concept[]>([]);
  const [selectedConcept, setSelectedConcept] = useState<number>(0);
  const [generatedImage, setGeneratedImage] = useState("");

  const [captionFile, setCaptionFile] = useState<File | null>(null);
  const [captionLanguage, setCaptionLanguage] = useState("Hindi");
  const [captionLoading, setCaptionLoading] = useState(false);
  const [captionStatus, setCaptionStatus] = useState("");
  const [captionProgress, setCaptionProgress] = useState(0);
  const [captions, setCaptions] = useState<Caption[]>([]);
  const [captionRetryMode, setCaptionRetryMode] = useState<
    "none" | "poll" | "reupload"
  >("none");

  const thumbAbortRef = useRef<AbortController | null>(null);
  const captionAbortRef = useRef<AbortController | null>(null);
  const captionXhrRef = useRef<XMLHttpRequest | null>(null);
  const captionInFlightRef = useRef(false);
  const captionUploadRef = useRef<{
    fileName: string;
    sessionToken: string;
    sessionExpiresAt: number;
    fileToken?: string;
    fileSig: string;
  } | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const tool = new URLSearchParams(window.location.search).get("tool");
    if (tool === "thumbnail") {
      setActive("Thumbnail Studio");
    } else if (tool === "captions") {
      setActive("AI Caption Studio");
    }
  }, []);

  useEffect(() => {
    return () => {
      thumbAbortRef.current?.abort();
      captionAbortRef.current?.abort();
      captionXhrRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    return () => {
      if (generatedImage.startsWith("blob:")) {
        URL.revokeObjectURL(generatedImage);
      }
    };
  }, [generatedImage]);

  function isAbortError(error: unknown) {
    return (
      (error instanceof DOMException && error.name === "AbortError") ||
      (typeof error === "object" &&
        error !== null &&
        "name" in error &&
        (error as { name?: unknown }).name === "AbortError")
    );
  }

  function chooseThumbVideo(file?: File) {
    if (!file || thumbLoading) return;

    if (!file.type.startsWith("video/")) {
      setThumbStatus("Please select a valid video file.");
      return;
    }

    setThumbFile(file);
    setConcepts([]);
    setGeneratedImage("");
    setThumbStatus("Video selected. Ready for analysis.");
  }

  function chooseCaptionVideo(file?: File) {
    if (!file || captionLoading) return;

    if (!resolveVideoMimeType(file)) {
      setCaptionStatus("Please select a valid video file.");
      return;
    }

    if (file.size > 300 * 1024 * 1024) {
      setCaptionStatus("Video must be smaller than 300 MB.");
      return;
    }

    setCaptionFile(file);
    setCaptions([]);
    setCaptionProgress(0);
    setCaptionRetryMode("none");
    captionUploadRef.current = null;
    setCaptionStatus("Video selected. Ready for captions.");
  }

  async function extractFrames(
    file: File,
    signal?: AbortSignal
  ): Promise<string[]> {
    const video = document.createElement("video");
    const objectUrl = URL.createObjectURL(file);

    video.preload = "metadata";
    video.muted = true;
    video.src = objectUrl;

    const assertNotAborted = () => {
      if (signal?.aborted) {
        throw new DOMException("Frame extraction cancelled.", "AbortError");
      }
    };

    try {
      assertNotAborted();

      await new Promise<void>((resolve, reject) => {
        const onAbort = () => {
          clearTimeout(timer);
          reject(new DOMException("Frame extraction cancelled.", "AbortError"));
        };
        const timer = setTimeout(() => {
          signal?.removeEventListener("abort", onAbort);
          reject(new Error("Timed out reading video metadata."));
        }, 15000);

        signal?.addEventListener("abort", onAbort, { once: true });

        video.onloadedmetadata = () => {
          clearTimeout(timer);
          signal?.removeEventListener("abort", onAbort);
          resolve();
        };
        video.onerror = () => {
          clearTimeout(timer);
          signal?.removeEventListener("abort", onAbort);
          reject(new Error("Could not read this video."));
        };
      });

      assertNotAborted();

      const duration = video.duration;

      if (!Number.isFinite(duration) || duration <= 0) {
        throw new Error("Video duration could not be detected.");
      }

      if (!video.videoWidth || !video.videoHeight) {
        throw new Error("Video dimensions could not be detected.");
      }

      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d");

      if (!context) {
        throw new Error("Your browser could not prepare video frames.");
      }

      const count = Math.min(6, Math.max(2, Math.ceil(duration / 10)));
      const frames: string[] = [];

      for (let i = 0; i < count; i++) {
        assertNotAborted();

        const time = Math.min(
          Math.max(0, duration * ((i + 1) / (count + 1))),
          Math.max(0, duration - 0.1)
        );

        await new Promise<void>((resolve, reject) => {
          const onAbort = () => {
            clearTimeout(timer);
            reject(
              new DOMException("Frame extraction cancelled.", "AbortError")
            );
          };
          const timer = setTimeout(() => {
            signal?.removeEventListener("abort", onAbort);
            reject(new Error("Timed out reading video frame."));
          }, 15000);

          signal?.addEventListener("abort", onAbort, { once: true });

          video.onseeked = () => {
            clearTimeout(timer);
            signal?.removeEventListener("abort", onAbort);
            resolve();
          };
          video.onerror = () => {
            clearTimeout(timer);
            signal?.removeEventListener("abort", onAbort);
            reject(new Error("Could not read video frame."));
          };
          video.currentTime = time;
        });

        assertNotAborted();

        const scale = Math.min(1, 640 / video.videoWidth);
        canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
        canvas.height = Math.max(1, Math.round(video.videoHeight * scale));

        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        frames.push(canvas.toDataURL("image/jpeg", 0.65));
      }

      const totalSize = frames.reduce(
        (total, frame) => total + frame.length,
        0
      );

      if (totalSize > 3500000) {
        throw new Error("Video frames are too large. Try a shorter video.");
      }

      return frames;
    } finally {
      URL.revokeObjectURL(objectUrl);
      video.removeAttribute("src");
      video.load();
    }
  }

  async function analyzeVideo() {
    if (!thumbFile || thumbLoading) return;

    thumbAbortRef.current?.abort();
    const controller = new AbortController();
    thumbAbortRef.current = controller;

    setThumbLoading(true);
    setThumbStatus("Preparing video frames...");
    setConcepts([]);
    setGeneratedImage("");

    try {
      const frames = await extractFrames(thumbFile, controller.signal);

      setThumbStatus("AI is analyzing your video...");

      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          description: thumbDescription,
          frames,
        }),
      });

      const data = await readApiResponse(response);

      if (!response.ok || !data.success) {
        throw new Error(data.error || data.message || "Video analysis failed.");
      }

      if (!Array.isArray(data.concepts) || data.concepts.length === 0) {
        throw new Error("AI did not return any thumbnail concepts.");
      }

      setConcepts(data.concepts);
      setSelectedConcept(0);
      setThumbStatus("Analysis complete. Choose a thumbnail concept below.");
    } catch (error) {
      if (isAbortError(error)) {
        return;
      }
      setThumbStatus(
        error instanceof Error ? error.message : "Something went wrong."
      );
    } finally {
      if (thumbAbortRef.current === controller) {
        setThumbLoading(false);
      }
    }
  }

  async function generateThumbnail() {
    const concept = concepts[selectedConcept];

    if (!concept || thumbLoading) return;

    thumbAbortRef.current?.abort();
    const controller = new AbortController();
    thumbAbortRef.current = controller;

    setThumbLoading(true);
    setThumbStatus("Generating your thumbnail...");

    try {
      const response = await fetch("/api/generate-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          prompt: concept.prompt,
          description: thumbDescription,
          aspectRatio: thumbAspectRatio,
        }),
      });

      const data = await readApiResponse(response);

      if (!response.ok || !data.success) {
        throw new Error(data.error || data.message || "Image generation failed.");
      }

      const image = data.imageUrl || data.image;

      if (!image) {
        throw new Error("The server did not return an image.");
      }

      setGeneratedImage(image);
      setThumbStatus("Your thumbnail is ready!");
    } catch (error) {
      if (isAbortError(error)) {
        return;
      }
      setThumbStatus(
        error instanceof Error ? error.message : "Something went wrong."
      );
    } finally {
      if (thumbAbortRef.current === controller) {
        setThumbLoading(false);
      }
    }
  }

  async function generateCaptions(forceReupload = false) {
    if (!captionFile || captionLoading || captionInFlightRef.current) return;

    captionInFlightRef.current = true;
    captionAbortRef.current?.abort();
    captionXhrRef.current?.abort();
    const controller = new AbortController();
    captionAbortRef.current = controller;

    setCaptionLoading(true);
    setCaptionRetryMode("none");
    setCaptions([]);

    const currentSig = buildLocalFileSignature(captionFile);

    try {
      const resolvedMime = resolveVideoMimeType(captionFile);
      if (!resolvedMime) {
        throw new Error("Please select a valid video file.");
      }

      if (forceReupload || captionUploadRef.current?.fileSig !== currentSig) {
        captionUploadRef.current = null;
      }

      if (!captionUploadRef.current) {
        setCaptionProgress(0);
        setCaptionStatus("Creating upload session...");

        const sessionResponse = await fetch("/api/captions/upload-session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            fileName: captionFile.name,
            mimeType: resolvedMime,
            fileSize: captionFile.size,
          }),
        });

        const sessionData = await readApiResponse(sessionResponse);

        if (
          !sessionResponse.ok ||
          !sessionData.uploadUrl ||
          !sessionData.sessionToken
        ) {
          throw new Error(
            sessionData.error || "Could not create video upload session."
          );
        }

        setCaptionStatus("Uploading video for transcription...");

        const uploadResult = await uploadFileInChunksThroughProxy({
          file: captionFile,
          uploadUrl: String(sessionData.uploadUrl),
          sessionToken: String(sessionData.sessionToken),
          sessionExpiresAt:
            Number(sessionData.expiresAt) || Date.now() + 7200_000,
          signal: controller.signal,
          onProgress: (pct, stage) => {
            setCaptionProgress(pct);
            setCaptionStatus(stage);
          },
        });

        captionUploadRef.current = {
          fileName: uploadResult.fileName,
          sessionToken: uploadResult.sessionToken,
          sessionExpiresAt: uploadResult.sessionExpiresAt,
          fileSig: currentSig,
        };
      }

      const uploaded = captionUploadRef.current;
      const backoffStepsMs = [2000, 3000, 5000, 8000, 10000, 12000, 15000];
      const maxWaitMs = 240_000; // 4 minutes max bounded wait
      const waitStart = Date.now();

      // Step A: Poll /api/gemini-files/bind with bounded exponential backoff until ACTIVE -> fileToken
      if (!uploaded.fileToken) {
        setCaptionProgress(92);
        setCaptionStatus("Checking Gemini video processing status...");

        for (let attempt = 0; ; attempt++) {
          if (controller.signal.aborted) {
            throw new DOMException("Caption polling cancelled.", "AbortError");
          }

          if (Date.now() >= uploaded.sessionExpiresAt - 10 * 60 * 1000) {
            const renewRes = await fetch("/api/gemini-files/renew-session", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              signal: controller.signal,
              body: JSON.stringify({ sessionToken: uploaded.sessionToken }),
            });
            if (renewRes.ok) {
              const renewData = await readApiResponse(renewRes);
              if (renewData.sessionToken) {
                uploaded.sessionToken = String(renewData.sessionToken);
                uploaded.sessionExpiresAt =
                  Number(renewData.expiresAt) || uploaded.sessionExpiresAt;
              }
            }
          }

          const bindRes = await fetch("/api/gemini-files/bind", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: controller.signal,
            body: JSON.stringify({
              sessionToken: uploaded.sessionToken,
              fileName: uploaded.fileName,
            }),
          });

          const bindData = await readApiResponse(bindRes);

          if (bindRes.ok && bindData.fileToken) {
            uploaded.fileToken = String(bindData.fileToken);
            break;
          }

          const isProcessing =
            bindData.state === "PROCESSING" ||
            bindData.status === "PROCESSING" ||
            ((bindRes.status === 202 || bindRes.status === 503) &&
              Number.isFinite(Number(bindData.retryAfterSeconds)));

          if (isProcessing) {
            const elapsedMs = Date.now() - waitStart;
            if (elapsedMs >= maxWaitMs) {
              setCaptionRetryMode("poll");
              throw new Error(
                `Gemini is still processing after ${Math.round(maxWaitMs / 1000)}s. Click "Retry Status Check" to continue without re-uploading.`
              );
            }

            const stepMs =
              backoffStepsMs[Math.min(attempt, backoffStepsMs.length - 1)];
            const delayMs = Math.min(
              stepMs,
              Math.max(1000, maxWaitMs - elapsedMs)
            );
            setCaptionStatus(
              `Video is processing in Gemini (${Math.round(elapsedMs / 1000)}s / ${Math.round(maxWaitMs / 1000)}s). Checking again in ${Math.round(delayMs / 1000)}s...`
            );

            await new Promise<void>((resolve, reject) => {
              const timer = setTimeout(resolve, delayMs);
              controller.signal.addEventListener(
                "abort",
                () => {
                  clearTimeout(timer);
                  reject(
                    new DOMException("Caption polling cancelled.", "AbortError")
                  );
                },
                { once: true }
              );
            });
            continue;
          }

          // FAILED, invalid metadata, or expired session -> require re-upload
          captionUploadRef.current = null;
          setCaptionRetryMode("reupload");
          throw new Error(
            bindData.error || "Gemini failed to process this video."
          );
        }
      }

      setCaptionProgress(96);
      setCaptionStatus("Video active. Generating AI captions...");

      let data: any;
      let captionResponse: Response | undefined;

      for (let attempt = 0; ; attempt++) {
        if (controller.signal.aborted) {
          throw new DOMException("Caption generation cancelled.", "AbortError");
        }

        captionResponse = await fetch("/api/captions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          signal: controller.signal,
          body: JSON.stringify({
            fileName: uploaded.fileName,
            fileToken: uploaded.fileToken,
            language: captionLanguage,
          }),
        });

        data = await readApiResponse(captionResponse);

        if (captionResponse.ok) {
          break;
        }

        const isStillProcessing =
          data.state === "PROCESSING" ||
          data.status === "PROCESSING" ||
          ((captionResponse.status === 202 || captionResponse.status === 503) &&
            Number.isFinite(Number(data.retryAfterSeconds)));

        if (isStillProcessing) {
          const elapsedMs = Date.now() - waitStart;
          if (elapsedMs >= maxWaitMs) {
            setCaptionRetryMode("poll");
            throw new Error(
              `Video is taking longer than ${Math.round(maxWaitMs / 1000)}s to process. Click "Retry Status Check" to try again.`
            );
          }

          const delayMs =
            backoffStepsMs[Math.min(attempt, backoffStepsMs.length - 1)];
          setCaptionStatus(
            `Video is still processing (${Math.round(elapsedMs / 1000)}s). Retrying in ${Math.round(delayMs / 1000)}s...`
          );

          await new Promise<void>((resolve, reject) => {
            const timer = setTimeout(resolve, delayMs);
            controller.signal.addEventListener(
              "abort",
              () => {
                clearTimeout(timer);
                reject(
                  new DOMException("Caption polling cancelled.", "AbortError")
                );
              },
              { once: true }
            );
          });
          continue;
        }

        if (captionResponse.status === 422 || captionResponse.status === 401 || captionResponse.status === 403) {
          captionUploadRef.current = null;
          setCaptionRetryMode("reupload");
        } else {
          setCaptionRetryMode("poll");
        }

        throw new Error(data.error || "Caption generation failed.");
      }

      if (!captionResponse?.ok) {
        throw new Error(data?.error || "Caption generation failed.");
      }

      if (!Array.isArray(data.captions)) {
        throw new Error("The server returned an invalid captions format.");
      }

      // /api/captions cleaned up the one-off Gemini file on success
      captionUploadRef.current = null;
      setCaptionRetryMode("none");
      setCaptionProgress(100);
      setCaptions(data.captions);
      if (data.captions.length === 0) {
        setCaptionStatus("No spoken dialogue was detected in this video.");
      } else if (data.incomplete) {
        setCaptionStatus(
          "Captions generated, but output may be incomplete due to AI length/safety limits."
        );
      } else {
        setCaptionStatus("Captions generated successfully.");
      }
    } catch (error) {
      if (isAbortError(error)) {
        return;
      }
      setCaptionStatus(
        error instanceof Error
          ? error.message
          : "Something went wrong."
      );
    } finally {
      captionInFlightRef.current = false;
      if (captionAbortRef.current === controller) {
        setCaptionLoading(false);
      }
    }
  }

  function getExportableCaptions() {
    return captions
      .map((caption) => ({
        start: Number(caption.start),
        end: Number(caption.end),
        text: String(caption.text || "").trim(),
      }))
      .filter(
        (caption) =>
          Number.isFinite(caption.start) &&
          Number.isFinite(caption.end) &&
          caption.start >= 0 &&
          caption.end > caption.start &&
          caption.text.length > 0
      );
  }

  function exportSrt() {
    const validCaptions = getExportableCaptions();

    if (validCaptions.length === 0) {
      setCaptionStatus("No valid captions available to export.");
      return;
    }

    const content = validCaptions
      .map(
        (caption, index) =>
          `${index + 1}\n${formatSrtTime(caption.start)} --> ${formatSrtTime(
            caption.end
          )}\n${caption.text}\n`
      )
      .join("\n");

    downloadText("getyourthumbnail-captions.srt", content);
  }

  function exportVtt() {
    const validCaptions = getExportableCaptions();

    if (validCaptions.length === 0) {
      setCaptionStatus("No valid captions available to export.");
      return;
    }

    const content =
      "WEBVTT\n\n" +
      validCaptions
        .map(
          (caption) =>
            `${formatSrtTime(caption.start).replace(",", ".")} --> ${formatSrtTime(
              caption.end
            ).replace(",", ".")}\n${caption.text}\n`
        )
        .join("\n");

    downloadText("getyourthumbnail-captions.vtt", content);
  }

  function downloadThumbnail() {
    if (!generatedImage) return;

    const link = document.createElement("a");
    link.href = generatedImage;
    link.download = `getyourthumbnail-${thumbAspectRatio.replace(":", "x")}.png`;
    link.click();
  }
    return (
    <main className={dark ? "app dark" : "app light"}>
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-icon">✦</span>
          <span>GetYour<span className="brand-highlight">Thumbnail</span></span>
        </div>

        <p className="nav-label">WORKSPACE</p>

        {["Dashboard", "Thumbnail Studio", "AI Caption Studio"].map((item) => (
          <button
            key={item}
            className={`nav-item ${active === item ? "selected" : ""}`}
            onClick={() => setActive(item)}
          >
            <span>
              {item === "Dashboard"
                ? "⌂"
                : item === "Thumbnail Studio"
                  ? "✦"
                  : "CC"}
            </span>
            {item}
          </button>
        ))}

        <Link className="nav-item" href="/logo-maker">
          <span>◆</span>
          AI Logo Maker
        </Link>

        <Link className="nav-item" href="/shorts">
          <span>▶</span>
          Video to Shorts
        </Link>

        <Link className="nav-item" href="/smart-clips">
          <span>✂</span>
          AI Smart Clips
        </Link>

        <Link className="nav-item" href="/transcript">
          <span>≡</span>
          Video to Transcript
        </Link>

        <Link className="nav-item" href="/learn">
          <span>☰</span>
          Creator Guides
        </Link>

        <p className="nav-label">YOUR LIBRARY</p>

        {["My Projects", "Download History", "Favorites"].map((item) => (
          <button
            key={item}
            className={`nav-item ${active === item ? "selected" : ""}`}
            onClick={() => setActive(item)}
          >
            <span>◈</span>
            {item}
          </button>
        ))}

        <div className="sidebar-bottom">
          <button
            className={`nav-item ${active === "Settings" ? "selected" : ""}`}
            onClick={() => setActive("Settings")}
          >
            <span>⚙</span>
            Settings
          </button>

          <div className="sidebar-note">
            <span className="online-dot" /> Creator workspace
            <small>Make something extraordinary.</small>
          </div>
        </div>
      </aside>

      <section className="main-area">
        <header className="topbar">
          <div className="breadcrumb">
            Workspace <span>/</span> {active}
          </div>

          <div className="top-actions">
            <span className="online-label">● All systems ready</span>
            <button className="theme-button" onClick={() => setDark(!dark)}>
              {dark ? "☀ Light" : "☾ Dark"}
            </button>
          </div>
        </header>

        {active === "Dashboard" && (
          <div className="page">
            <section className="hero">
              <div>
                <span className="eyebrow">FREE AI THUMBNAIL GENERATOR</span>
                <h1>
                  Free AI Thumbnail
                  <br />
                  <em>Generator.</em>
                </h1>
                <p>
                  Sample frames from your MP4, MOV, or WEBM video right in your
                  browser, generate 4 tailored AI thumbnail concepts, customize
                  16:9, 9:16, or 1:1 artwork, and download PNGs free—no signup
                  required.
                </p>

                <div className="hero-actions">
                  <button
                    className="primary hero-button"
                    onClick={() => setActive("Thumbnail Studio")}
                  >
                    ✦ Open AI Thumbnail Generator →
                  </button>
                  <Link className="secondary hero-link" href="/learn">
                    Thumbnail Guides →
                  </Link>
                </div>
              </div>

              <div className="hero-art">
                <div className="orbit orbit-a" />
                <div className="orbit orbit-b" />
                <div className="hero-gem">✦</div>
                <i>✧</i>
              </div>
            </section>

            <div className="stats">
              <div className="stat">
                <span>✦</span>
                <small>CREATOR SUITE</small>
                <strong>07</strong>
                <p>Free AI &amp; video tools</p>
              </div>

              <div className="stat">
                <span>CC</span>
                <small>THUMBNAIL FORMATS</small>
                <strong>16:9 · 9:16</strong>
                <p>PNG output &amp; 1:1 square</p>
              </div>

              <div className="stat">
                <span>◈</span>
                <small>IMAGE ENHANCER</small>
                <strong>2x · 4x</strong>
                <p>Browser Real-ESRGAN upscaler</p>
              </div>

              <div className="stat">
                <span>◉</span>
                <small>WORKSPACE</small>
                <strong className="active-text">Active</strong>
                <p>Zero paid subscription</p>
              </div>
            </div>

            <div className="section-title">
              <div>
                <h2>Creative workspace</h2>
                <p>Choose a tool to start creating.</p>
              </div>
            </div>

            <div className="tools">
              <button
                className="tool"
                onClick={() => setActive("Thumbnail Studio")}
              >
                <span className="tool-icon purple">✦</span>
                <h3>Thumbnail Studio</h3>
                <p>
                  Analyze your video and generate thumbnail concepts with AI.
                </p>
                <b>Open studio →</b>
              </button>

              <Link className="tool" href="/enhancer">
                <span className="tool-icon blue">◈</span>
                <h3>Image Enhancer</h3>
                <p>
                  Improve image quality and resolution in your browser.
                </p>
                <b>Open enhancer →</b>
              </Link>

              <button
                className="tool"
                onClick={() => setActive("AI Caption Studio")}
              >
                <span className="tool-icon pink">CC</span>
                <h3>AI Caption Studio</h3>
                <p>
                  Transcribe speech and export editable subtitle files.
                </p>
                <b>Open caption studio →</b>
              </button>

              <Link className="tool" href="/shorts">
                <span className="tool-icon purple">▶</span>
                <h3>Video to Shorts</h3>
                <p>
                  Trim 1–60s clips and convert to 9:16 vertical MP4 in your
                  browser.
                </p>
                <b>Open shorts studio →</b>
              </Link>

              <Link className="tool" href="/smart-clips">
                <span className="tool-icon blue">✂</span>
                <h3>AI Smart Clips</h3>
                <p>
                  Detect highlight moments with Gemini AI, edit timestamps, and
                  export MP4 clips.
                </p>
                <b>Open smart clips →</b>
              </Link>

              <Link className="tool" href="/transcript">
                <span className="tool-icon pink">≡</span>
                <h3>Video to Transcript</h3>
                <p>
                  Generate searchable AI transcripts and export TXT, JSON, SRT,
                  or VTT files.
                </p>
                <b>Open transcript studio →</b>
              </Link>

              <Link className="tool" href="/logo-maker">
                <span className="tool-icon purple">◆</span>
                <h3>AI Logo Maker</h3>
                <p>
                  Create custom AI logos for channels &amp; brands with 1 Free Preview ($0) and USD packages.
                </p>
                <b>Open logo maker →</b>
              </Link>
            </div>

            <section className="seo-section">
              <span className="eyebrow">HOW IT WORKS &amp; SUPPORTED FORMATS</span>
              <h2>Free AI Thumbnail Generator for YouTube, Gaming &amp; Short-Form Creators</h2>
              <p>
                GetYourThumbnail combines privacy-first browser video frame
                sampling with AI concept generation, PNG thumbnail rendering,
                image upscaling, subtitles, 9:16 vertical clipping, and video
                transcription inside one free creative suite.
              </p>

              <div className="seo-grid">
                <article>
                  <h3>1. Sample Video or Describe</h3>
                  <p>
                    Drop an MP4, MOV, or WEBM file to sample key frames locally
                    in your browser, or type a video topic description directly
                    with zero full-video upload required for thumbnails.
                  </p>
                </article>

                <article>
                  <h3>2. Get 4 AI Thumbnail Concepts</h3>
                  <p>
                    Receive four distinct visual directions—Action, Emotional
                    Close-Up, Mystery, and Cinematic Poster—complete with short
                    headlines, mood cues, and color styling.
                  </p>
                </article>

                <article>
                  <h3>3. Generate &amp; Download PNGs</h3>
                  <p>
                    Select your favorite concept or edit the visual prompt, pick
                    16:9 (YouTube), 9:16 (Shorts), or 1:1 aspect ratio, generate
                    custom artwork, and download PNGs free.
                  </p>
                </article>
              </div>

              <h2 style={{ marginTop: 28 }}>Dedicated Thumbnail Workflows &amp; Guides</h2>
              <div className="seo-links-grid">
                <Link href="/free-ai-thumbnail-generator" className="seo-link-card">
                  <strong>Free AI Thumbnail Generator</strong>
                  <span>No signup or watermark PNG thumbnail creation online</span>
                </Link>
                <Link href="/ai-youtube-thumbnail-maker" className="seo-link-card">
                  <strong>AI YouTube Thumbnail Maker</strong>
                  <span>16:9 widescreen concepts for browse &amp; search feeds</span>
                </Link>
                <Link href="/gaming-thumbnail-maker" className="seo-link-card">
                  <strong>Gaming Thumbnail Maker</strong>
                  <span>Extract clutch frames &amp; craft high-contrast scenes</span>
                </Link>
                <Link href="/video-to-thumbnail-generator" className="seo-link-card">
                  <strong>Video to Thumbnail Generator</strong>
                  <span>Local browser MP4/MOV/WEBM frame sampler + AI</span>
                </Link>
                <Link href="/free-youtube-thumbnail-maker" className="seo-link-card">
                  <strong>Free YouTube Thumbnail Maker</strong>
                  <span>Complete creator toolkit with 2x/4x enhancer &amp; captions</span>
                </Link>
                <Link href="/learn" className="seo-link-card">
                  <strong>Creator Guides &amp; Playbooks</strong>
                  <span>Thumbnail sizing, AI workflows, gaming &amp; CTR tips</span>
                </Link>
              </div>

              <h2 style={{ marginTop: 28 }}>Popular Creator Articles</h2>
              <div className="seo-links-grid">
                <Link href="/learn/how-to-create-a-youtube-thumbnail-using-ai" className="seo-link-card">
                  <strong>Make YouTube Thumbnails Free with AI</strong>
                  <span>Step-by-step workflow from prompt or footage to PNG</span>
                </Link>
                <Link href="/learn/best-youtube-thumbnail-size-and-format" className="seo-link-card">
                  <strong>Best YouTube Thumbnail Size &amp; Format</strong>
                  <span>1280×720 16:9 resolution, 2 MB limit &amp; safe zones</span>
                </Link>
                <Link href="/learn/how-to-choose-the-best-youtube-thumbnail" className="seo-link-card">
                  <strong>How to Choose the Best Thumbnail</strong>
                  <span>4-point pre-publish visual packaging rubric</span>
                </Link>
                <Link href="/learn/youtube-thumbnail-design-mistakes-to-avoid" className="seo-link-card">
                  <strong>Thumbnail Design Mistakes to Avoid</strong>
                  <span>Fixes for clutter, dark-mode blend &amp; corner text</span>
                </Link>
                <Link href="/learn/how-to-make-gaming-thumbnails" className="seo-link-card">
                  <strong>How to Create Gaming Thumbnails</strong>
                  <span>OBS frame sampling, HUD cleanup &amp; rim lighting</span>
                </Link>
                <Link href="/learn/ai-thumbnail-generator-vs-manual-design" className="seo-link-card">
                  <strong>AI vs Manual Thumbnail Design</strong>
                  <span>Honest speed, control &amp; hybrid workflow breakdown</span>
                </Link>
              </div>

              <h2 style={{ marginTop: 28 }}>Frequently Asked Questions</h2>
              <div className="faq-list">
                {HOME_FAQS.map((faq) => (
                  <article key={faq.question} className="faq-item">
                    <h3>{faq.question}</h3>
                    <p>{faq.answer}</p>
                  </article>
                ))}
              </div>
            </section>
          </div>
        )}

        {active === "Thumbnail Studio" && (
          <div className="page">
            <div className="heading">
              <div>
                <span className="eyebrow">AI CREATIVE WORKSPACE</span>
                <h1>
                  Thumbnail Studio <em>✦</em>
                </h1>
                <p>
                  Analyze your video, choose a creative direction and generate
                  a thumbnail.
                </p>
              </div>

              <span className="ready">● AI WORKFLOW</span>
            </div>

            <div className="studio-grid">
              <section className="panel">
                <div className="panel-heading">
                  <b>01</b>
                  <div>
                    <h3>Upload your video</h3>
                    <p>
                      We sample a few frames in your browser for analysis.
                    </p>
                  </div>
                </div>

                <label className="dropzone">
                  <input
                    type="file"
                    accept="video/*"
                    disabled={thumbLoading}
                    onChange={(e) => chooseThumbVideo(e.target.files?.[0])}
                  />
                  <span className="upload-symbol">↑</span>
                  <strong>
                    {thumbFile ? thumbFile.name : "Choose a video"}
                  </strong>
                  <small>MP4 · MOV · WEBM</small>
                  <small>Frame analysis happens in your browser.</small>
                </label>

                <label className="field-label" htmlFor="thumbnail-format">
                  Thumbnail format
                </label>

                <select
                  id="thumbnail-format"
                  className="text-field"
                  value={thumbAspectRatio}
                  onChange={(e) => setThumbAspectRatio(e.target.value)}
                >
                  <option value="16:9">
                    16:9 — YouTube Thumbnail (1536 × 864)
                  </option>
                  <option value="9:16">
                    9:16 — Shorts / Reels (864 × 1536)
                  </option>
                  <option value="1:1">
                    1:1 — Square Post (1024 × 1024)
                  </option>
                  <option value="4:5">
                    4:5 — Instagram Portrait (1024 × 1280)
                  </option>
                  <option value="4:3">
                    4:3 — Classic Thumbnail (1280 × 960)
                  </option>
                </select>

                <label className="field-label">
                  Video context (optional)
                </label>

                <textarea
                  className="text-field"
                  rows={4}
                  value={thumbDescription}
                  onChange={(e) => setThumbDescription(e.target.value)}
                  placeholder="Describe the video topic, main subject, game, mood or important moment..."
                />

                <button
                  className="primary full"
                  disabled={!thumbFile || thumbLoading}
                  onClick={analyzeVideo}
                >
                  {thumbLoading
                    ? "✦ Working..."
                    : "✦ Analyze video & create concepts"}
                </button>

                {thumbStatus && (
                  <div className="status">{thumbStatus}</div>
                )}
              </section>

              <section className="panel">
                <div className="panel-heading">
                  <b>02</b>
                  <div>
                    <h3>Choose your concept</h3>
                    <p>Select the creative direction you like.</p>
                  </div>
                </div>

                {concepts.length === 0 ? (
                  <div className="empty-state">
                    <span>✧</span>
                    <h3>Your concepts will appear here</h3>
                    <p>Upload a video and start the AI analysis.</p>
                  </div>
                ) : (
                  <div className="concept-list">
                    {concepts.map((concept, index) => (
                      <button
                        key={index}
                        className={`concept ${
                          selectedConcept === index ? "concept-active" : ""
                        }`}
                        onClick={() => setSelectedConcept(index)}
                      >
                        <span className="concept-number">
                          0{index + 1}
                        </span>

                        <span className="concept-copy">
                          <strong>{concept.title}</strong>
                          <small>{concept.description}</small>
                        </span>

                        <span className="concept-check">
                          {selectedConcept === index ? "✓" : "○"}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                <button
                  className="primary full"
                  disabled={concepts.length === 0 || thumbLoading}
                  onClick={generateThumbnail}
                >
                  ✦ Generate thumbnail
                </button>
              </section>
            </div>

            {generatedImage && (
              <section className="panel result-panel">
                <div className="panel-heading">
                  <b>03</b>
                  <div>
                    <h3>Your generated thumbnail</h3>
                    <p>Review and download your result.</p>
                  </div>
                </div>

                <img
                  className="generated-image"
                  src={generatedImage}
                  alt={`Generated ${thumbAspectRatio} thumbnail`}
                  style={{
                    aspectRatio: thumbAspectRatio.replace(":", " / "),
                  }}
                />

                <button className="primary" onClick={downloadThumbnail}>
                  ↓ Download thumbnail
                </button>
              </section>
            )}
          </div>
        )}

        {active === "AI Caption Studio" && (
          <div className="page">
            <div className="heading">
              <div>
                <span className="eyebrow">VIDEO SUBTITLE WORKSPACE</span>
                <h1>
                  AI Caption Studio <em>CC</em>
                </h1>
                <p>
                  Transcribe your video and export editable subtitle files.
                </p>
              </div>

              <span className="ready">● CAPTION WORKFLOW</span>
            </div>

            <section className="panel caption-panel">
              <div className="panel-heading">
                <b>01</b>
                <div>
                  <h3>Upload your video</h3>
                  <p>Choose a video up to 300 MB for transcription.</p>
                </div>
              </div>

              <label className="dropzone">
                <input
                  type="file"
                  accept="video/*"
                  disabled={captionLoading}
                  onChange={(e) => chooseCaptionVideo(e.target.files?.[0])}
                />

                <span className="upload-symbol">↑</span>
                <strong>
                  {captionFile ? captionFile.name : "Choose a video"}
                </strong>
                <small>Maximum file size: 300 MB</small>
              </label>

              <label className="field-label" htmlFor="caption-language">
                Caption language
              </label>

              <select
                id="caption-language"
                className="text-field"
                value={captionLanguage}
                onChange={(e) => setCaptionLanguage(e.target.value)}
              >
                <option>Hindi</option>
                <option>English</option>
                <option>Hinglish</option>
                <option>Spanish</option>
                <option>French</option>
                <option>German</option>
              </select>

              <button
                className="primary full"
                disabled={!captionFile || captionLoading}
                onClick={() => void generateCaptions(false)}
              >
                {captionLoading
                  ? `✦ Processing... ${captionProgress}%`
                  : "✦ Generate captions"}
              </button>

              {!captionLoading && captionRetryMode !== "none" && captionFile && (
                <div className="export-actions" style={{ marginTop: 10 }}>
                  {captionRetryMode === "poll" && (
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => void generateCaptions(false)}
                    >
                      ↻ Retry Status Check
                    </button>
                  )}
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => void generateCaptions(true)}
                  >
                    ↑ Re-upload & Retry
                  </button>
                </div>
              )}

              {captionLoading && (
                <div className="progress-track">
                  <div
                    className="progress-fill"
                    style={{ width: `${captionProgress}%` }}
                  />
                </div>
              )}

              {captionStatus && (
                <div className="status">{captionStatus}</div>
              )}
            </section>

            {captions.length > 0 && (
              <section className="panel caption-results">
                <div className="section-title">
                  <div>
                    <h2>Your captions</h2>
                    <p>Edit the text before exporting.</p>
                  </div>
                </div>

                {captions.map((caption, index) => (
                  <div className="caption-row" key={index}>
                    <div className="caption-time">
                      {caption.start.toFixed(2)}s –{" "}
                      {caption.end.toFixed(2)}s
                    </div>

                    <textarea
                      className="text-field caption-edit"
                      value={caption.text}
                      onChange={(e) => {
                        setCaptions((previous) =>
                          previous.map((item, i) =>
                            i === index
                              ? { ...item, text: e.target.value }
                              : item
                          )
                        );
                      }}
                    />
                  </div>
                ))}

                <div className="export-actions">
                  <button className="primary" onClick={exportSrt}>
                    ↓ Export SRT
                  </button>

                  <button className="secondary" onClick={exportVtt}>
                    ↓ Export VTT
                  </button>
                </div>

                <p className="small-note">
                  These files contain subtitles. This version does not burn
                  captions directly into the MP4 video.
                </p>
              </section>
            )}
          </div>
        )}

        {["My Projects", "Download History", "Favorites", "Settings"].includes(
          active
        ) && (
          <div className="page">
            <div className="heading">
              <div>
                <span className="eyebrow">YOUR WORKSPACE</span>
                <h1>{active}</h1>
                <p>Manage your creative workspace.</p>
              </div>
            </div>

            <section className="panel empty-state">
              <span>◈</span>
              <h2>{active}</h2>
              <p>
                Cloud storage and saved project history are not connected in
                this version.
              </p>
              <p>
                Your generated files can be downloaded directly to your device.
              </p>

              <button
                className="primary"
                onClick={() => setActive("Dashboard")}
              >
                Back to Dashboard
              </button>
            </section>
          </div>
        )}

        <footer className="footer">
          <span>© 2026 GetYourThumbnail</span>
          <nav className="footer-links" aria-label="Footer navigation">
            <Link href="/free-ai-thumbnail-generator">Free AI Thumbnail</Link>
            <Link href="/ai-youtube-thumbnail-maker">YouTube Maker</Link>
            <Link href="/gaming-thumbnail-maker">Gaming Maker</Link>
            <Link href="/video-to-thumbnail-generator">Video to Thumbnail</Link>
            <Link href="/free-youtube-thumbnail-maker">Free YouTube Maker</Link>
            <Link href="/enhancer">Enhancer</Link>
            <Link href="/logo-maker">AI Logo Maker</Link>
            <Link href="/shorts">Shorts</Link>
            <Link href="/smart-clips">Smart Clips</Link>
            <Link href="/transcript">Transcript</Link>
            <Link href="/learn">Guides</Link>
            <Link href="/about">About</Link>
            <Link href="/contact">Contact</Link>
            <Link href="/privacy-policy">Privacy Policy</Link>
            <Link href="/terms">Terms</Link>
          </nav>
          <span>Built for creators ✦</span>
        </footer>
      </section>

      <style jsx global>{`
        * {
          box-sizing: border-box;
        }

        body {
          margin: 0;
        }

        button,
        input,
        textarea,
        select {
          font: inherit;
        }

        button {
          cursor: pointer;
        }

        .app {
          --bg: #0b0914;
          --panel: #151122;
          --panel2: #1c172c;
          --text: #f5f1ff;
          --muted: #a39bb7;
          --line: #302741;
          --purple: #a66bff;
          --blue: #62a9ff;
          min-height: 100vh;
          display: flex;
          background: var(--bg);
          color: var(--text);
          font-family: Arial, Helvetica, sans-serif;
        }

        .app.light {
          --bg: #f5f2fa;
          --panel: #ffffff;
          --panel2: #eee8f7;
          --text: #211832;
          --muted: #70677f;
          --line: #ded5e9;
        }

        .sidebar {
          width: 250px;
          min-width: 250px;
          min-height: 100vh;
          padding: 25px 16px;
          background: var(--panel);
          border-right: 1px solid var(--line);
          display: flex;
          flex-direction: column;
        }

        .brand {
          display: flex;
          align-items: center;
          gap: 10px;
          font-size: 17px;
          font-weight: 800;
          margin: 4px 8px 48px;
        }

        .brand-icon {
          width: 34px;
          height: 34px;
          display: grid;
          place-items: center;
          border-radius: 10px;
          background: linear-gradient(135deg, #a66bff, #6337d9);
          color: white;
          font-size: 20px;
        }

        .brand-highlight {
          color: var(--purple);
        }

        .nav-label {
          color: var(--muted);
          font-size: 10px;
          letter-spacing: 1.5px;
          margin: 20px 10px 10px;
        }

        .nav-item {
          border: 0;
          width: 100%;
          display: flex;
          align-items: center;
          gap: 13px;
          text-align: left;
          text-decoration: none;
          padding: 12px;
          margin: 3px 0;
          border-radius: 9px;
          background: transparent;
          color: var(--muted);
          font-size: 13px;
        }

        .nav-item span {
          width: 20px;
          text-align: center;
        }

        .nav-item:hover,
        .nav-item.selected {
          background: #33234d;
          color: white;
        }

        .sidebar-bottom {
          margin-top: auto;
        }

        .sidebar-note {
          margin: 20px 4px 0;
          padding: 14px;
          border: 1px solid var(--line);
          border-radius: 12px;
          color: var(--muted);
          font-size: 11px;
        }

        .sidebar-note small {
          display: block;
          margin-top: 8px;
        }

        .online-dot {
          display: inline-block;
          width: 7px;
          height: 7px;
          background: #49d99b;
          border-radius: 50%;
          margin-right: 6px;
        }

        .main-area {
          flex: 1;
          min-width: 0;
        }

        .topbar {
          height: 68px;
          padding: 0 35px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          border-bottom: 1px solid var(--line);
          background: var(--panel);
        }

        .breadcrumb {
          color: var(--muted);
          font-size: 12px;
        }

        .breadcrumb span {
          margin: 0 10px;
        }

        .top-actions {
          display: flex;
          align-items: center;
          gap: 18px;
        }

        .online-label {
          color: #54d9a0;
          font-size: 11px;
        }

        .theme-button,
        .secondary {
          background: var(--panel2);
          color: var(--text);
          border: 1px solid var(--line);
          padding: 9px 13px;
          border-radius: 8px;
          font-size: 12px;
        }

        .page {
          max-width: 1400px;
          margin: auto;
          padding: 38px 40px 50px;
        }

        .hero {
          min-height: 270px;
          padding: 38px 45px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          overflow: hidden;
          border: 1px solid #493467;
          border-radius: 18px;
          background: radial-gradient(
            ellipse at 80% 50%,
            #46266f 0%,
            #211534 42%,
            #171123 100%
          );
        }

        .eyebrow {
          color: #bd8aff;
          font-size: 10px;
          letter-spacing: 2px;
          font-weight: 700;
        }

        .hero h1,
        .heading h1 {
          font-size: clamp(30px, 4vw, 46px);
          line-height: 1.12;
          margin: 15px 0 10px;
          letter-spacing: -1.5px;
        }

        .hero h1 em,
        .heading h1 em {
          color: #b98aff;
          font-style: normal;
        }

        .hero p,
        .heading p {
          color: #b7adc9;
          font-size: 13px;
          line-height: 1.7;
        }

        .primary {
          border: 0;
          border-radius: 9px;
          padding: 13px 19px;
          color: white;
          font-size: 12px;
          font-weight: 700;
          background: linear-gradient(110deg, #a15cf4, #6842df);
          box-shadow: 0 7px 22px #713bc833;
        }

        .primary:hover {
          filter: brightness(1.12);
        }

        .primary:disabled {
          opacity: 0.45;
          cursor: not-allowed;
        }

        .hero-actions {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 10px;
          margin-top: 14px;
        }

        .hero-button {
          margin-top: 0;
        }

        .hero-link {
          text-decoration: none;
          display: inline-flex;
          align-items: center;
          font-weight: 600;
        }

        .hero-art {
          width: 240px;
          height: 190px;
          position: relative;
          display: grid;
          place-items: center;
        }

        .orbit {
          position: absolute;
          border: 1px solid #b98aff55;
          border-radius: 50%;
          transform: rotate(-25deg);
        }

        .orbit-a {
          width: 210px;
          height: 90px;
        }

        .orbit-b {
          width: 150px;
          height: 180px;
          transform: rotate(45deg);
        }

        .hero-gem {
          width: 85px;
          height: 85px;
          display: grid;
          place-items: center;
          border-radius: 25px;
          transform: rotate(45deg);
          background: linear-gradient(135deg, #d6aaff, #7135d6);
          box-shadow: 0 0 65px #a66bff88;
          color: white;
          font-size: 42px;
        }

        .hero-art i {
          position: absolute;
          right: 20px;
          top: 10px;
          color: #e1c4ff;
          font-size: 30px;
        }

        .stats {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 14px;
          margin: 24px 0 35px;
        }

        .stat,
        .panel,
        .tool {
          background: var(--panel);
          border: 1px solid var(--line);
          border-radius: 13px;
        }

        .stat {
          padding: 18px;
        }

        .stat span {
          color: #b98aff;
          font-size: 17px;
        }

        .stat small {
          display: block;
          color: var(--muted);
          font-size: 9px;
          letter-spacing: 1px;
          margin-top: 12px;
        }

        .stat strong {
          display: block;
          font-size: 22px;
          margin-top: 5px;
        }

        .stat p {
          color: var(--muted);
          font-size: 11px;
          margin-bottom: 0;
        }

        .active-text {
          color: #54d9a0;
        }

        .section-title {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin: 28px 0 16px;
        }

        .section-title h2 {
          font-size: 19px;
          margin: 0 0 6px;
        }

        .section-title p {
          color: var(--muted);
          font-size: 12px;
          margin: 0;
        }

        .tools {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 15px;
        }

        .tool {
          display: block;
          text-align: left;
          text-decoration: none;
          color: var(--text);
          padding: 22px;
          min-height: 195px;
          transition: 0.2s;
        }

        .tool:hover {
          border-color: #9a65e8;
          transform: translateY(-3px);
        }

        .tool-icon {
          width: 39px;
          height: 39px;
          display: grid;
          place-items: center;
          border-radius: 11px;
          font-weight: 800;
        }

        .purple {
          background: #633b8d;
          color: #e5c7ff;
        }

        .blue {
          background: #244d78;
          color: #a7d5ff;
        }

        .pink {
          background: #713b70;
          color: #ffc4ed;
        }

        .tool h3 {
          font-size: 15px;
          margin: 16px 0 8px;
        }

        .tool p {
          color: var(--muted);
          font-size: 11px;
          line-height: 1.6;
          min-height: 35px;
        }

        .tool b {
          display: block;
          color: #bd8aff;
          font-size: 11px;
          margin-top: 14px;
        }

        .seo-section {
          margin-top: 40px;
          padding: 27px;
          border: 1px solid var(--line);
          border-radius: 14px;
          background: var(--panel);
        }

        .seo-section h2 {
          font-size: 21px;
          margin: 12px 0;
        }

        .seo-section > p,
        .seo-grid p {
          color: var(--muted);
          font-size: 12px;
          line-height: 1.8;
        }

        .seo-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 20px;
          margin-top: 22px;
        }

        .seo-grid h3 {
          font-size: 13px;
        }

        .seo-links-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 12px;
          margin-top: 12px;
        }

        .seo-link-card {
          display: block;
          padding: 14px;
          border: 1px solid var(--line);
          border-radius: 10px;
          background: var(--panel2);
          text-decoration: none;
          color: var(--text);
          transition: 0.2s;
        }

        .seo-link-card:hover {
          border-color: #9a65e8;
        }

        .seo-link-card strong {
          display: block;
          font-size: 13px;
          margin-bottom: 4px;
        }

        .seo-link-card span {
          display: block;
          font-size: 11px;
          color: var(--muted);
          line-height: 1.5;
        }

        .faq-list {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 14px;
          margin-top: 12px;
        }

        .faq-item {
          padding: 14px;
          border: 1px solid var(--line);
          border-radius: 10px;
          background: var(--panel2);
        }

        .faq-item h3 {
          font-size: 13px;
          margin: 0 0 6px;
        }

        .faq-item p {
          margin: 0;
          color: var(--muted);
          font-size: 12px;
          line-height: 1.6;
        }

        .heading {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 20px;
          margin-bottom: 28px;
        }

        .heading h1 {
          font-size: 34px;
        }

        .ready {
          color: #55dba0;
          font-size: 10px;
          white-space: nowrap;
        }

        .studio-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 18px;
        }

        .panel {
          padding: 24px;
          min-width: 0;
        }

        .panel-heading {
          display: flex;
          gap: 13px;
          align-items: flex-start;
          margin-bottom: 20px;
        }

        .panel-heading > b {
          color: #bd8aff;
          font-size: 13px;
        }

        .panel-heading h3 {
          margin: 0 0 6px;
          font-size: 15px;
        }

        .panel-heading p {
          color: var(--muted);
          margin: 0;
          font-size: 11px;
          line-height: 1.5;
        }

        .dropzone {
          min-height: 155px;
          border: 1px dashed #725493;
          border-radius: 12px;
          background: var(--panel2);
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 9px;
          text-align: center;
          cursor: pointer;
          padding: 18px;
          overflow-wrap: anywhere;
        }

        .dropzone input {
          display: none;
        }

        .upload-symbol {
          width: 36px;
          height: 36px;
          border-radius: 50%;
          display: grid;
          place-items: center;
          background: #593783;
          color: white;
          font-size: 22px;
        }

        .dropzone strong {
          font-size: 12px;
        }

        .dropzone small {
          color: var(--muted);
          font-size: 10px;
        }

        .field-label {
          display: block;
          margin: 19px 0 8px;
          color: var(--muted);
          font-size: 11px;
        }

        .text-field {
          display: block;
          width: 100%;
          padding: 12px;
          color: var(--text);
          background: var(--panel2);
          border: 1px solid var(--line);
          border-radius: 8px;
          outline: none;
          font-size: 12px;
          resize: vertical;
        }

        .text-field:focus {
          border-color: #a66bff;
        }

        .full {
          width: 100%;
          margin-top: 15px;
        }

        .status {
          margin-top: 14px;
          padding: 11px;
          border-radius: 8px;
          background: var(--panel2);
          color: #c8a6ff;
          font-size: 11px;
          line-height: 1.6;
          overflow-wrap: anywhere;
        }

        .progress-track {
          width: 100%;
          height: 8px;
          background: var(--panel2);
          border-radius: 20px;
          overflow: hidden;
          margin-top: 12px;
        }

        .progress-fill {
          height: 100%;
          background: #8b5cf6;
          transition: width 0.3s ease;
        }

        .empty-state {
          min-height: 230px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          text-align: center;
        }

        .empty-state > span {
          color: #bd8aff;
          font-size: 35px;
        }

        .empty-state h3,
        .empty-state h2 {
          font-size: 16px;
        }

        .empty-state p {
          color: var(--muted);
          font-size: 12px;
          line-height: 1.7;
        }

        .concept-list {
          display: grid;
          gap: 9px;
          margin-bottom: 15px;
        }

        .concept {
          display: flex;
          gap: 12px;
          align-items: center;
          width: 100%;
          text-align: left;
          padding: 13px;
          border-radius: 9px;
          border: 1px solid var(--line);
          background: var(--panel2);
          color: var(--text);
        }

        .concept-active {
          border-color: #a66bff;
          background: #38244f;
        }

        .concept-number {
          color: #bd8aff;
          font-size: 12px;
        }

        .concept-copy {
          flex: 1;
          min-width: 0;
        }

        .concept-copy strong,
        .concept-copy small {
          display: block;
        }

        .concept-copy strong {
          font-size: 12px;
        }

        .concept-copy small {
          color: var(--muted);
          font-size: 10px;
          line-height: 1.5;
          margin-top: 5px;
        }

        .concept-check {
          color: #bd8aff;
        }

        .result-panel {
          margin-top: 20px;
        }

        .generated-image {
          display: block;
          width: 100%;
          max-width: 850px;
          aspect-ratio: 16 / 9;
          object-fit: contain;
          background: #08070d;
          border-radius: 10px;
          margin-bottom: 18px;
        }

        .caption-panel {
          max-width: 760px;
        }

        .caption-results {
          margin-top: 20px;
        }

        .caption-row {
          display: grid;
          grid-template-columns: 130px 1fr;
          gap: 12px;
          align-items: start;
          margin: 12px 0;
        }

        .caption-time {
          color: #bd8aff;
          font-size: 10px;
          padding-top: 12px;
        }

        .caption-edit {
          min-height: 50px;
        }

        .export-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
          margin-top: 20px;
        }

        .small-note {
          color: var(--muted);
          font-size: 10px;
          line-height: 1.6;
          margin-top: 16px;
        }

        .footer {
          padding: 20px 40px;
          display: flex;
          flex-wrap: wrap;
          gap: 12px;
          justify-content: space-between;
          align-items: center;
          color: var(--muted);
          border-top: 1px solid var(--line);
          font-size: 10px;
        }

        .footer-links {
          display: flex;
          flex-wrap: wrap;
          gap: 14px;
        }

        .footer-links a {
          color: var(--muted);
          text-decoration: none;
        }

        .footer-links a:hover {
          color: var(--text);
          text-decoration: underline;
        }

        @media (max-width: 950px) {
          .sidebar {
            width: 210px;
            min-width: 210px;
          }

          .page {
            padding: 28px 22px;
          }

          .stats {
            grid-template-columns: repeat(2, 1fr);
          }

          .tools {
            grid-template-columns: 1fr 1fr;
          }

          .studio-grid {
            grid-template-columns: 1fr;
          }
        }

        @media (max-width: 650px) {
          .app {
            display: block;
          }

          .sidebar {
            width: 100%;
            min-width: 0;
            min-height: auto;
            padding: 12px;
            border-right: 0;
            border-bottom: 1px solid var(--line);
          }

          .brand {
            margin: 3px 6px 12px;
          }

          .nav-label,
          .sidebar-bottom,
          .sidebar-note {
            display: none;
          }

          .sidebar > .nav-item {
            display: inline-flex;
            width: auto;
            margin: 2px;
            padding: 9px;
            font-size: 10px;
          }

          .topbar {
            height: auto;
            min-height: 55px;
            padding: 10px 14px;
            gap: 10px;
          }

          .online-label {
            display: none;
          }

          .page {
            padding: 20px 14px 30px;
          }

          .hero {
            padding: 25px 20px;
            min-height: 230px;
          }

          .hero-art {
            width: 100px;
            transform: scale(0.7);
            margin-right: -20px;
          }

          .hero h1 {
            font-size: 30px;
          }

          .stats {
            gap: 9px;
            margin: 15px 0 25px;
          }

          .stat {
            padding: 13px;
          }

          .tools,
          .seo-grid,
          .seo-links-grid,
          .faq-list {
            grid-template-columns: 1fr;
          }

          .heading {
            align-items: flex-start;
            flex-direction: column;
          }

          .heading h1 {
            font-size: 29px;
          }

          .panel {
            padding: 17px;
          }

          .caption-row {
            grid-template-columns: 1fr;
            gap: 5px;
          }

          .footer {
            padding: 16px;
          }
        }
      `}</style>
    </main>
  );
}
