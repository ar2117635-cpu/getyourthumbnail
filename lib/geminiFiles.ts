import { parseUpstreamJson, stripJsonCodeFences } from "@/lib/apiHelpers";

export const GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta";
export const GEMINI_VIDEO_MODEL = (
  process.env.GEMINI_VIDEO_MODEL || "gemini-3.8-flash"
).trim();

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export type GeminiFileMetadata = {
  name: string;
  uri?: string;
  mimeType?: string;
  sizeBytes?: string;
  displayName?: string;
  state?: string;
  createTime?: string;
  error?: {
    code?: number;
    message?: string;
  };
};

export type GeminiMetadataResult =
  | { ok: true; file: GeminiFileMetadata }
  | {
      ok: false;
      status: number;
      state?: string;
      error: string;
      retryAfterSeconds?: number;
    };

export async function getGeminiFileMetadata(
  fileName: string,
  apiKey: string
): Promise<GeminiMetadataResult> {
  if (!/^files\/[a-z0-9-]+$/i.test(fileName)) {
    return { ok: false, status: 400, error: "Invalid Gemini file name." };
  }

  const response = await fetch(`${GEMINI_BASE_URL}/${fileName}`, {
    headers: {
      "x-goog-api-key": apiKey,
    },
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });

  const rawText = await response.text();
  if (!response.ok) {
    console.warn("[GeminiFiles] metadata HTTP error:", {
      fileName,
      status: response.status,
    });
    return {
      ok: false,
      status: response.status,
      error: `Gemini file check failed: ${rawText.slice(0, 500)}`,
    };
  }

  const parsedRaw = parseUpstreamJson<
    GeminiFileMetadata & { file?: GeminiFileMetadata }
  >(rawText);

  const file =
    parsedRaw && typeof parsedRaw.name === "string"
      ? parsedRaw
      : parsedRaw?.file && typeof parsedRaw.file.name === "string"
        ? parsedRaw.file
        : null;

  if (!file) {
    return {
      ok: false,
      status: 502,
      state: "INVALID_METADATA",
      error: "Gemini returned invalid or missing file metadata.",
    };
  }

  console.info("[GeminiFiles] metadata:", {
    fileName: file.name,
    state: file.state || "MISSING",
    mimeType: file.mimeType || "MISSING",
    hasUri: Boolean(file.uri),
  });

  return { ok: true, file };
}

export async function ensureGeminiFileActive(
  fileName: string,
  apiKey: string
): Promise<
  | { ok: true; file: GeminiFileMetadata & { uri: string; mimeType: string } }
  | {
      ok: false;
      status: number;
      state?: string;
      error: string;
      retryAfterSeconds?: number;
    }
> {
  const meta = await getGeminiFileMetadata(fileName, apiKey);
  if (!meta.ok) return meta;

  const file = meta.file;

  if (file.state === "FAILED") {
    const detail = file.error?.message ? ` (${file.error.message})` : "";
    return {
      ok: false,
      status: 422,
      state: "FAILED",
      error: `Gemini could not process this video${detail}. Please upload again or try a different video.`,
    };
  }

  if (file.state === "PROCESSING") {
    return {
      ok: false,
      status: 202,
      state: "PROCESSING",
      retryAfterSeconds: 3,
      error: "Video is still processing. Please wait.",
    };
  }

  if (file.state !== "ACTIVE") {
    const observedState = file.state || "MISSING";
    return {
      ok: false,
      status: 502,
      state: observedState,
      error: `Gemini returned missing or unsupported file state (${observedState}) for ${file.name}.`,
    };
  }

  if (!file.uri || !file.mimeType) {
    return {
      ok: false,
      status: 502,
      state: "ACTIVE",
      error: "Gemini video file URI or MIME type is missing.",
    };
  }

  return {
    ok: true,
    file: file as GeminiFileMetadata & { uri: string; mimeType: string },
  };
}

export function sanitizeGeminiError(
  status: number,
  rawMessage: string,
  modelName: string = GEMINI_VIDEO_MODEL
): string {
  const clean = rawMessage.replace(/https?:\/\/\S+/gi, "").replace(/\s+/g, " ").trim();
  const isDailyQuota =
    status === 429 &&
    /free_tier|perday|daily|generate_content_free_tier/i.test(rawMessage);
  const retryMatch = rawMessage.match(/Please retry in\s+([0-9hms.]+)/i);
  const retryHint = retryMatch ? ` Retry after ${retryMatch[1]}.` : "";

  if (status === 429) {
    return isDailyQuota
      ? `Gemini free-tier daily quota exceeded for ${modelName}.${retryHint} Retry after quota resets or enable billing on the configured Gemini API project.`
      : `Gemini rate limit reached (HTTP 429).${retryHint || " Please wait a moment and try again."}`;
  }
  if (status === 503) {
    return `Gemini model (${modelName}) is temporarily busy (HTTP 503). Please try again shortly.`;
  }
  if (status === 504) {
    return `Gemini video processing timed out (HTTP 504). Try a shorter video or retry shortly.`;
  }
  if (status === 401 || status === 403) {
    return `Gemini API authentication or permission error (HTTP ${status}). Verify server API key configuration.`;
  }
  if (status === 413) {
    return "Uploaded video exceeds Gemini's model input size limit (HTTP 413). Try a smaller video.";
  }
  if (status === 400) {
    return clean
      ? `Invalid Gemini request (HTTP 400): ${clean.slice(0, 240)}`
      : "Invalid video analysis request (HTTP 400).";
  }
  return clean
    ? `Gemini request failed (HTTP ${status}): ${clean.slice(0, 240)}`
    : `Gemini request failed with status ${status}.`;
}

export function isQuotaExhaustedError(status: number, rawMessage: string): boolean {
  return (
    status === 429 &&
    /quota|free_tier|perday|limit:\s*0|billing/i.test(rawMessage)
  );
}

export async function generateGeminiVideoJson<T>(params: {
  apiKey: string;
  prompt: string;
  fileUri: string;
  mimeType: string;
  temperature?: number;
  maxOutputTokens?: number;
}): Promise<{
  data: T;
  finishReason: string;
  incomplete: boolean;
}> {
  const maxAttempts = 2;
  const deadlineMs = Date.now() + 52_000; // Stay within Vercel 60s maxDuration
  const url = `${GEMINI_BASE_URL}/models/${GEMINI_VIDEO_MODEL}:generateContent`;

  const payload = {
    contents: [
      {
        parts: [
          { text: params.prompt },
          {
            file_data: {
              mime_type: params.mimeType,
              file_uri: params.fileUri,
            },
          },
        ],
      },
    ],
    generationConfig: {
      responseMimeType: "application/json",
      temperature: params.temperature ?? 0.2,
      maxOutputTokens: params.maxOutputTokens ?? 8192,
    },
  };

  let rawResult: Record<string, any> | null = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const remainingMs = deadlineMs - Date.now();
    if (remainingMs <= 3000) {
      const timeoutErr: Error & { status?: number } = new Error(
        sanitizeGeminiError(504, "")
      );
      timeoutErr.status = 504;
      throw timeoutErr;
    }

    let response: Response;
    let responseText = "";
    try {
      response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": params.apiKey,
        },
        body: JSON.stringify(payload),
        cache: "no-store",
        signal: AbortSignal.timeout(Math.min(42_000, remainingMs)),
      });
      responseText = await response.text();
    } catch (error) {
      const isTimeout =
        error instanceof DOMException
          ? error.name === "TimeoutError" || error.name === "AbortError"
          : typeof error === "object" &&
            error !== null &&
            "name" in error &&
            ((error as { name?: unknown }).name === "TimeoutError" ||
              (error as { name?: unknown }).name === "AbortError");

      const status = isTimeout ? 504 : 502;
      const err: Error & { status?: number } = new Error(
        isTimeout
          ? sanitizeGeminiError(504, "")
          : `Could not reach Gemini API: ${error instanceof Error ? error.message : "Network error"}`
      );
      err.status = status;
      throw err;
    }

    const parsed = parseUpstreamJson<Record<string, any>>(responseText) ?? {};

    if (response.ok) {
      rawResult = parsed;
      break;
    }

    const rawErrMsg = String(parsed.error?.message || responseText || "");
    if (isQuotaExhaustedError(response.status, rawErrMsg)) {
      const err: Error & { status?: number } = new Error(
        sanitizeGeminiError(429, rawErrMsg)
      );
      err.status = 429;
      throw err;
    }

    const retryable = [429, 500, 502, 503, 504].includes(response.status);
    const timeAfterAttempt = deadlineMs - Date.now();
    if (!retryable || attempt === maxAttempts || timeAfterAttempt < 12_000) {
      const err: Error & { status?: number } = new Error(
        sanitizeGeminiError(response.status, rawErrMsg)
      );
      err.status = response.status;
      throw err;
    }

    const retryAfter = Number(response.headers.get("retry-after"));
    const delay =
      Number.isFinite(retryAfter) && retryAfter > 0
        ? Math.min(retryAfter * 1000, 3500)
        : 2000;

    await sleep(delay);
  }

  if (!rawResult) {
    throw new Error("Gemini request failed after retries.");
  }

  const candidate = rawResult.candidates?.[0];
  const finishReason = String(candidate?.finishReason || "");
  const output = candidate?.content?.parts
    ?.map((part: { text?: string }) => part.text || "")
    .join("")
    .trim();

  if (!output) {
    throw new Error(
      rawResult.promptFeedback?.blockReason
        ? `Gemini blocked the request: ${rawResult.promptFeedback.blockReason}`
        : "Gemini returned an empty response."
    );
  }

  const cleaned = stripJsonCodeFences(output);
  const parsedJson = parseUpstreamJson<T>(cleaned);

  if (!parsedJson) {
    if (finishReason === "MAX_TOKENS") {
      throw new Error(
        "Output exceeded the token limit and could not be parsed cleanly. Try a shorter video."
      );
    }
    throw new Error("Gemini returned invalid JSON output.");
  }

  const incomplete =
    finishReason === "MAX_TOKENS" ||
    finishReason === "RECITATION" ||
    finishReason === "SAFETY";

  return {
    data: parsedJson,
    finishReason,
    incomplete,
  };
}

/**
 * Idempotent cleanup for a Gemini Files API resource.
 * Treats HTTP 404 (already deleted or 48h expired) as clean success.
 */
export async function deleteGeminiFileIdempotent(
  fileName: string,
  apiKey: string
): Promise<{
  success: boolean;
  alreadyDeleted: boolean;
  status: number;
  error?: string;
}> {
  if (!/^files\/[a-z0-9-]+$/i.test(fileName)) {
    return {
      success: false,
      alreadyDeleted: false,
      status: 400,
      error: "Invalid Gemini file name.",
    };
  }

  const response = await fetch(`${GEMINI_BASE_URL}/${fileName}`, {
    method: "DELETE",
    headers: {
      "x-goog-api-key": apiKey,
    },
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });

  if (response.ok || response.status === 404) {
    return {
      success: true,
      alreadyDeleted: response.status === 404,
      status: response.status,
    };
  }

  const text = await response.text();
  return {
    success: false,
    alreadyDeleted: false,
    status: response.status,
    error: `Gemini file deletion failed (${response.status}): ${text.slice(0, 300)}`,
  };
}
