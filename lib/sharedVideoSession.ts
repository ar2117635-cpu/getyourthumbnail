export type SharedVideoSession = {
  fileName: string;
  fileToken: string;
  localFileSignature: string;
  uploadedAt: number;
  expiresAt: number;
};

const STORAGE_KEY = "gyt_shared_gemini_video_v1";

/**
 * Current-tab active consumer tracking.
 * NOTE: This client-side lock is single-tab only and is NOT authoritative across
 * multiple browser tabs, devices, or serverless function instances.
 */
const activeConsumers = new Set<string>();

export function acquireConsumerLock(consumerId: string): void {
  activeConsumers.add(consumerId);
}

export function releaseConsumerLock(consumerId: string): void {
  activeConsumers.delete(consumerId);
}

export function hasActiveConsumers(): boolean {
  return activeConsumers.size > 0;
}

export function buildLocalFileSignature(file: File): string {
  return `${file.name}:${file.size}:${file.lastModified}:${file.type}`;
}

export function getStoredSharedVideoSession(
  expectedSignature?: string
): SharedVideoSession | null {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as Partial<SharedVideoSession>;
    if (
      !parsed ||
      typeof parsed.fileName !== "string" ||
      typeof parsed.fileToken !== "string" ||
      typeof parsed.localFileSignature !== "string" ||
      typeof parsed.expiresAt !== "number"
    ) {
      return null;
    }

    if (Date.now() >= parsed.expiresAt - 60_000) {
      window.sessionStorage.removeItem(STORAGE_KEY);
      return null;
    }

    if (expectedSignature && parsed.localFileSignature !== expectedSignature) {
      return null;
    }

    return parsed as SharedVideoSession;
  } catch {
    return null;
  }
}

export function saveSharedVideoSession(session: SharedVideoSession): void {
  if (typeof window === "undefined") return;

  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearStoredSharedVideoSession(): void {
  if (typeof window === "undefined") return;

  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

async function parseJsonSafe(response: Response): Promise<Record<string, any>> {
  const text = await response.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(text.slice(0, 250) || "Server returned an invalid response.");
  }
}

function extractSafeErrorMessage(
  data: Record<string, any> | null,
  rawText: string,
  fallback: string
): string {
  const errObj =
    data?.error && typeof data.error === "object"
      ? (data.error as { message?: unknown })
      : null;
  const nestedMsg =
    typeof errObj?.message === "string" ? errObj.message.trim() : "";
  if (nestedMsg) {
    return nestedMsg.replace(/\s+/g, " ").slice(0, 300);
  }

  const baseErr =
    typeof data?.error === "string" ? data.error.trim() : "";
  const details =
    typeof data?.details === "string" ? data.details.trim() : "";

  if (baseErr && details && !baseErr.includes(details)) {
    return `${baseErr} (${details.replace(/\s+/g, " ").slice(0, 240)})`;
  }
  if (baseErr) {
    return baseErr.slice(0, 300);
  }

  const trimmed = rawText.trim();
  if (trimmed && !trimmed.startsWith("<")) {
    return trimmed.replace(/\s+/g, " ").slice(0, 300);
  }
  return fallback;
}

class UpstreamHttpError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

const DIRECT_CHUNK_SIZE_BYTES = 8 * 1024 * 1024; // 8 MiB (Gemini Files API chunk granularity)
const PROXY_SINGLE_CHUNK_MAX_BYTES = 3_670_016; // 3.5 MiB (single-chunk fallback under Vercel 4.5 MB cap)

/**
 * Infer a valid video/* MIME type when browser leaves file.type empty (e.g. .mkv).
 */
export function resolveVideoMimeType(file: File): string {
  const baseType = file.type ? file.type.split(";")[0].trim().toLowerCase() : "";
  if (baseType.startsWith("video/")) {
    return baseType;
  }
  const lower = file.name.toLowerCase();
  if (lower.endsWith(".mp4") || lower.endsWith(".m4v")) return "video/mp4";
  if (lower.endsWith(".mov")) return "video/quicktime";
  if (lower.endsWith(".webm")) return "video/webm";
  if (lower.endsWith(".mkv")) return "video/x-matroska";
  if (lower.endsWith(".avi")) return "video/x-msvideo";
  return "";
}

async function renewSessionIfNeeded(params: {
  sessionToken: string;
  sessionExpiresAt: number;
  signal?: AbortSignal;
}): Promise<{ sessionToken: string; sessionExpiresAt: number }> {
  let { sessionToken, sessionExpiresAt } = params;
  if (Date.now() < sessionExpiresAt - 10 * 60 * 1000) {
    return { sessionToken, sessionExpiresAt };
  }

  const renewRes = await fetch("/api/gemini-files/renew-session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: params.signal,
    body: JSON.stringify({ sessionToken }),
  });
  if (renewRes.ok) {
    const renewData = await parseJsonSafe(renewRes);
    if (renewData.sessionToken) {
      sessionToken = String(renewData.sessionToken);
      sessionExpiresAt = Number(renewData.expiresAt) || sessionExpiresAt;
    }
  }
  return { sessionToken, sessionExpiresAt };
}

/**
 * Upload a video to Gemini Files API directly in 8 MiB resumable chunks
 * (matching Gemini's 8,388,608-byte chunk granularity while avoiding Vercel's
 * 4.5 MB function body limit). Falls back to /api/captions/upload-chunk only
 * when direct upload encounters a network/CORS failure on files <= 3.5 MiB.
 */
export async function uploadFileInChunksThroughProxy(params: {
  file: File;
  uploadUrl: string;
  sessionToken: string;
  sessionExpiresAt: number;
  signal?: AbortSignal;
  onProgress?: (percent: number, stage: string) => void;
}): Promise<{
  fileName: string;
  sessionToken: string;
  sessionExpiresAt: number;
}> {
  const { file, uploadUrl, signal, onProgress } = params;
  let activeSessionToken = params.sessionToken;
  let sessionExpiresAt = params.sessionExpiresAt;

  const totalSize = file.size;
  if (totalSize <= 0) {
    throw new Error("Video file size must be greater than 0 bytes.");
  }
  let offset = 0;
  let uploadedFileName = "";

  try {
    while (offset < totalSize) {
      if (signal?.aborted) {
        throw new DOMException("Upload cancelled.", "AbortError");
      }

      const renewed = await renewSessionIfNeeded({
        sessionToken: activeSessionToken,
        sessionExpiresAt,
        signal,
      });
      activeSessionToken = renewed.sessionToken;
      sessionExpiresAt = renewed.sessionExpiresAt;

      const end = Math.min(offset + DIRECT_CHUNK_SIZE_BYTES, totalSize);
      const isFinal = end >= totalSize;
      const chunkBlob = file.slice(offset, end);

      const chunkRes = await fetch(uploadUrl, {
        method: "POST",
        headers: {
          "X-Goog-Upload-Offset": String(offset),
          "X-Goog-Upload-Command": isFinal ? "upload, finalize" : "upload",
        },
        signal,
        body: chunkBlob,
      });

      const rawText = await chunkRes.text();
      let parsed: Record<string, any> | null = null;
      try {
        parsed = rawText ? (JSON.parse(rawText) as Record<string, any>) : null;
      } catch {
        parsed = null;
      }

      if (!chunkRes.ok) {
        const msg = extractSafeErrorMessage(
          parsed,
          rawText,
          `Gemini chunk upload failed with status ${chunkRes.status}.`
        );
        throw new UpstreamHttpError(msg, chunkRes.status);
      }

      offset = end;
      const pct = Math.min(90, Math.max(1, Math.round((offset / totalSize) * 90)));
      onProgress?.(pct, `Uploading video... ${pct}%`);

      if (isFinal) {
        const fileName = parsed?.file?.name || parsed?.name;
        if (!fileName || typeof fileName !== "string") {
          throw new UpstreamHttpError(
            "Upload finished, but Gemini file ID was missing.",
            502
          );
        }
        uploadedFileName = fileName;
      }
    }
  } catch (error) {
    const isAbort =
      error instanceof DOMException && error.name === "AbortError";
    const isHttpError = error instanceof UpstreamHttpError;
    const canProxyFallback =
      !isAbort &&
      !isHttpError &&
      offset === 0 &&
      totalSize > 0 &&
      totalSize <= PROXY_SINGLE_CHUNK_MAX_BYTES;

    if (!canProxyFallback) {
      if (!isAbort && !isHttpError) {
        const reason =
          error instanceof Error && error.message ? ` (${error.message})` : "";
        throw new Error(
          `Direct video upload to Gemini was interrupted${reason}. Please check your connection and try again.`
        );
      }
      throw error;
    }

    // Fallback for small single-chunk videos if direct browser CORS/network upload fails
    const proxyRes = await fetch("/api/captions/upload-chunk", {
      method: "POST",
      headers: {
        "Content-Type": "application/octet-stream",
        "x-upload-session": activeSessionToken,
        "x-upload-url": uploadUrl,
        "x-upload-offset": "0",
        "x-upload-final": "1",
      },
      signal,
      body: file,
    });

    const proxyData = await parseJsonSafe(proxyRes);
    if (!proxyRes.ok || !proxyData.success) {
      throw new Error(
        extractSafeErrorMessage(
          proxyData,
          "",
          `Video upload failed with status ${proxyRes.status}.`
        )
      );
    }

    if (!proxyData.fileName || typeof proxyData.fileName !== "string") {
      throw new Error("Upload finished, but Gemini file ID was missing.");
    }

    onProgress?.(90, "Uploading video... 90%");
    uploadedFileName = proxyData.fileName;
  }

  return {
    fileName: uploadedFileName,
    sessionToken: activeSessionToken,
    sessionExpiresAt,
  };
}

/**
 * Upload a video to Gemini Files API once and bind a server-signed fileToken.
 * Automatically reuses an active valid session for the exact same local file,
 * and renews sessionToken before expiry on slow uploads.
 */
export async function uploadAndBindSharedVideo(
  file: File,
  options?: {
    signal?: AbortSignal;
    onProgress?: (percent: number, stage: string) => void;
    forceReupload?: boolean;
  }
): Promise<SharedVideoSession> {
  const signature = buildLocalFileSignature(file);

  if (!options?.forceReupload) {
    const existing = getStoredSharedVideoSession(signature);
    if (existing) {
      options?.onProgress?.(100, "Reusing uploaded video session...");
      return existing;
    }
  }

  if (options?.signal?.aborted) {
    throw new DOMException("Upload cancelled.", "AbortError");
  }

  const mimeType = resolveVideoMimeType(file);
  if (!mimeType) {
    throw new Error("Please select a valid video file.");
  }

  options?.onProgress?.(0, "Creating upload session...");

  const sessionRes = await fetch("/api/captions/upload-session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: options?.signal,
    body: JSON.stringify({
      fileName: file.name,
      mimeType,
      fileSize: file.size,
    }),
  });

  const sessionData = await parseJsonSafe(sessionRes);
  if (
    !sessionRes.ok ||
    !sessionData.uploadUrl ||
    !sessionData.sessionToken
  ) {
    throw new Error(
      extractSafeErrorMessage(
        sessionData,
        "",
        "Could not create video upload session."
      )
    );
  }

  let activeSessionToken = String(sessionData.sessionToken);
  let sessionExpiresAt = Number(sessionData.expiresAt) || Date.now() + 7200_000;

  options?.onProgress?.(2, "Uploading video...");

  const uploadResult = await uploadFileInChunksThroughProxy({
    file,
    uploadUrl: String(sessionData.uploadUrl),
    sessionToken: activeSessionToken,
    sessionExpiresAt,
    signal: options?.signal,
    onProgress: options?.onProgress,
  });

  const uploadedFileName = uploadResult.fileName;
  activeSessionToken = uploadResult.sessionToken;
  sessionExpiresAt = uploadResult.sessionExpiresAt;

  options?.onProgress?.(94, "Verifying & securing uploaded file...");

  let bindData: Record<string, any> = {};
  let bindOk = false;
  const backoffStepsMs = [2000, 3000, 5000, 8000, 10000, 12000, 15000];
  const pollStartedAt = Date.now();
  const maxPollWaitMs = 240_000; // 4 minutes max bounded wait

  for (let attempt = 0; ; attempt++) {
    if (options?.signal?.aborted) {
      throw new DOMException("Upload cancelled.", "AbortError");
    }

    // Renew sessionToken if approaching expiry during Gemini PROCESSING wait
    const renewedBindSession = await renewSessionIfNeeded({
      sessionToken: activeSessionToken,
      sessionExpiresAt,
      signal: options?.signal,
    });
    activeSessionToken = renewedBindSession.sessionToken;
    sessionExpiresAt = renewedBindSession.sessionExpiresAt;

    const bindRes = await fetch("/api/gemini-files/bind", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: options?.signal,
      body: JSON.stringify({
        sessionToken: activeSessionToken,
        fileName: uploadedFileName,
      }),
    });

    bindData = await parseJsonSafe(bindRes);

    if (bindRes.ok && bindData.fileToken && bindData.fileName) {
      bindOk = true;
      break;
    }

    const isProcessing =
      bindData.state === "PROCESSING" ||
      bindData.status === "PROCESSING" ||
      (bindRes.status === 202 && Number.isFinite(Number(bindData.retryAfterSeconds))) ||
      (bindRes.status === 503 && Number.isFinite(Number(bindData.retryAfterSeconds)));

    if (isProcessing) {
      const elapsedMs = Date.now() - pollStartedAt;
      if (elapsedMs >= maxPollWaitMs) {
        throw new Error(
          `Video stayed in Gemini PROCESSING beyond ${Math.round(maxPollWaitMs / 1000)}s. Please try again shortly.`
        );
      }

      const stepMs =
        backoffStepsMs[Math.min(attempt, backoffStepsMs.length - 1)];
      const waitMs = Math.min(stepMs, Math.max(1000, maxPollWaitMs - elapsedMs));

      options?.onProgress?.(
        96,
        `Gemini is processing video (${Math.round(elapsedMs / 1000)}s / ${Math.round(maxPollWaitMs / 1000)}s)... retrying in ${Math.round(waitMs / 1000)}s`
      );

      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(resolve, waitMs);
        options?.signal?.addEventListener(
          "abort",
          () => {
            clearTimeout(timer);
            reject(new DOMException("Upload cancelled.", "AbortError"));
          },
          { once: true }
        );
      });
      continue;
    }

    throw new Error(
      extractSafeErrorMessage(
        bindData,
        "",
        "Could not bind uploaded video session."
      )
    );
  }

  if (!bindOk || !bindData.fileToken || !bindData.fileName) {
    throw new Error(
      extractSafeErrorMessage(
        bindData,
        "",
        "Could not bind uploaded video session."
      )
    );
  }

  const boundSession: SharedVideoSession = {
    fileName: String(bindData.fileName),
    fileToken: String(bindData.fileToken),
    localFileSignature: signature,
    uploadedAt: Date.now(),
    expiresAt: Number(bindData.expiresAt) || Date.now() + 24 * 60 * 60 * 1000,
  };

  saveSharedVideoSession(boundSession);
  options?.onProgress?.(100, "Video ready for analysis.");

  return boundSession;
}

/**
 * Explicit user cleanup for a shared Gemini file.
 * Blocked when an active analysis lock is held in the current app tab.
 */
export async function releaseSharedGeminiFile(
  session: Pick<SharedVideoSession, "fileName" | "fileToken">
): Promise<{ success: boolean; alreadyDeleted?: boolean }> {
  if (hasActiveConsumers()) {
    throw new Error(
      "Cannot clear video while an AI analysis is still running in this tab."
    );
  }

  const response = await fetch("/api/gemini-files", {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      fileName: session.fileName,
      fileToken: session.fileToken,
    }),
  });

  const data = await parseJsonSafe(response);
  if (!response.ok || !data.success) {
    throw new Error(data.error || "Could not release cloud video file.");
  }

  clearStoredSharedVideoSession();
  return {
    success: true,
    alreadyDeleted: Boolean(data.alreadyDeleted),
  };
}

/**
 * Best-effort unload cleanup only (not guaranteed across browsers/network).
 */
export function sendBestEffortReleaseBeacon(
  session: Pick<SharedVideoSession, "fileName" | "fileToken"> | null
): void {
  if (!session || typeof navigator === "undefined" || !navigator.sendBeacon) {
    return;
  }
  if (hasActiveConsumers()) return;

  try {
    const blob = new Blob(
      [
        JSON.stringify({
          fileName: session.fileName,
          fileToken: session.fileToken,
        }),
      ],
      { type: "application/json" }
    );
    navigator.sendBeacon("/api/gemini-files", blob);
  } catch {
    // Best-effort only
  }
}
