import { NextResponse } from "next/server";

export type JsonParseResult<T = Record<string, unknown>> =
  | { ok: true; data: T }
  | { ok: false; response: NextResponse };

/**
 * Safely parse a JSON object request body, returning HTTP 400 on malformed or non-object input.
 */
export async function readJsonBody<T = Record<string, unknown>>(
  request: Request
): Promise<JsonParseResult<T>> {
  try {
    const raw = await request.text();
    if (!raw.trim()) {
      return {
        ok: false,
        response: NextResponse.json(
          { success: false, error: "Request body cannot be empty." },
          { status: 400 }
        ),
      };
    }

    const parsed: unknown = JSON.parse(raw);

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {
        ok: false,
        response: NextResponse.json(
          { success: false, error: "Request body must be a JSON object." },
          { status: 400 }
        ),
      };
    }

    return { ok: true, data: parsed as T };
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, error: "Invalid JSON request body." },
        { status: 400 }
      ),
    };
  }
}

/**
 * Safely parse an upstream response text as JSON, returning null if invalid.
 */
export function parseUpstreamJson<T = Record<string, unknown>>(
  rawText: string
): T | null {
  if (!rawText) return null;

  try {
    return JSON.parse(rawText) as T;
  } catch {
    return null;
  }
}

/**
 * Strip optional markdown ```json ... ``` fences from LLM output.
 */
export function stripJsonCodeFences(text: string): string {
  return text
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();
}

/**
 * Best-effort cleanup of a temporary Gemini Files API upload after processing.
 */
export async function deleteGeminiFile(
  fileName: string,
  apiKey: string
): Promise<void> {
  if (!/^files\/[a-z0-9-]+$/i.test(fileName) || !apiKey) return;

  try {
    await fetch(`https://generativelanguage.googleapis.com/v1beta/${fileName}`, {
      method: "DELETE",
      headers: {
        "x-goog-api-key": apiKey,
      },
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
  } catch (error) {
    console.warn("Best-effort Gemini file cleanup failed:", error);
  }
}
