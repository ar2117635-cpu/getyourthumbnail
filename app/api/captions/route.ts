
import { NextRequest, NextResponse } from "next/server";
import {
  deleteGeminiFile,
  parseUpstreamJson,
  readJsonBody,
  stripJsonCodeFences,
} from "@/lib/apiHelpers";
import { verifyFileToken } from "@/lib/geminiFileAuth";
import { ensureGeminiFileActive } from "@/lib/geminiFiles";

export const runtime = "nodejs";
export const maxDuration = 60;

const MODEL = "gemini-3.8-flash";
const BASE_URL = "https://generativelanguage.googleapis.com/v1beta";

const sleep = (ms: number) =>
  new Promise((resolve) => setTimeout(resolve, ms));

async function generateWithRetry(
  url: string,
  apiKey: string,
  payload: object
) {
  const maxAttempts = 3;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    let response: Response;
    let responseText = "";

    try {
      response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify(payload),
        cache: "no-store",
        signal: AbortSignal.timeout(50000),
      });

      responseText = await response.text();
    } catch (error) {
      if (attempt === maxAttempts) {
        throw new Error(
          error instanceof Error
            ? `Gemini connection timed out or failed: ${error.message}`
            : "Gemini connection failed."
        );
      }
      await sleep(attempt * 1500);
      continue;
    }

    const result: any = parseUpstreamJson(responseText) ?? {};

    if (response.ok) {
      return result;
    }

    const retryable = [429, 500, 502, 503, 504].includes(
      response.status
    );

    if (!retryable || attempt === maxAttempts) {
      const error: any = new Error(
        result.error?.message ||
          `Gemini request failed with status ${response.status}.`
      );

      error.status = response.status;
      throw error;
    }

    const retryAfter = Number(response.headers.get("retry-after"));

    const delay =
      Number.isFinite(retryAfter) && retryAfter > 0
        ? Math.min(retryAfter * 1000, 4000)
        : attempt * 1500;

    await sleep(delay);
  }

  throw new Error("Gemini request failed after retries.");
}

export async function POST(request: NextRequest) {
  try {
    const parsedBody = await readJsonBody(request);
    if (!parsedBody.ok) {
      return parsedBody.response;
    }

    const body = parsedBody.data;

    const fileName =
      typeof body.fileName === "string" ? body.fileName.trim() : "";

    const language =
      typeof body.language === "string" && body.language.trim()
        ? body.language.trim()
        : "Hindi";

    if (!/^files\/[a-z0-9-]+$/i.test(fileName)) {
      return NextResponse.json(
        { success: false, error: "Invalid Gemini file name." },
        { status: 400 }
      );
    }

    const retainFile = body.retainFile === true;
    const hasFileToken = body.fileToken !== undefined;

    if (hasFileToken) {
      const verifiedToken = verifyFileToken(body.fileToken, fileName);
      if (!verifiedToken.ok) {
        return NextResponse.json(
          { success: false, error: verifiedToken.error },
          { status: verifiedToken.status }
        );
      }
    }

    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return NextResponse.json(
        { success: false, error: "GEMINI_API_KEY is missing." },
        { status: 500 }
      );
    }

    // Verify Gemini file state cleanly without guessing or treating missing/unknown as ACTIVE
    const activeCheck = await ensureGeminiFileActive(fileName, apiKey);
    if (!activeCheck.ok) {
      return NextResponse.json(
        {
          success: false,
          fileName,
          status: activeCheck.state || "ERROR",
          state: activeCheck.state || "ERROR",
          retryAfterSeconds: activeCheck.retryAfterSeconds,
          error: activeCheck.error,
        },
        { status: activeCheck.status }
      );
    }

    const fileData = activeCheck.file;

    const prompt = `
You are an expert video transcription and subtitle generator.

Watch and listen to the complete uploaded video.

Generate accurate subtitles in ${language}.
Preserve the spoken words as closely as possible.
Do not invent dialogue.
If there is no speech, return an empty captions array.

Return ONLY valid JSON in this exact format:

{
  "captions": [
    {
      "start": 0,
      "end": 3.5,
      "text": "Spoken words here"
    }
  ]
}

Rules:
- start and end must be seconds as numbers.
- Each caption should be short and readable.
- Keep timestamps in chronological order.
- Do not include Markdown or explanations.
`;

    const result = await generateWithRetry(
      `${BASE_URL}/models/${MODEL}:generateContent`,
      apiKey,
      {
        contents: [
          {
            parts: [
              { text: prompt },
              {
                file_data: {
                  mime_type: fileData.mimeType,
                  file_uri: fileData.uri,
                },
              },
            ],
          },
        ],
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.2,
          maxOutputTokens: 8192,
        },
      }
    );

    const candidate = result.candidates?.[0];
    const finishReason = String(candidate?.finishReason || "");
    const output = candidate?.content?.parts
      ?.map((part: any) => part.text || "")
      .join("")
      .trim();

    if (!output) {
      throw new Error(
        result.promptFeedback?.blockReason
          ? `Gemini blocked the request: ${result.promptFeedback.blockReason}`
          : "Gemini returned an empty response."
      );
    }

    const parsed = parseUpstreamJson<{ captions?: unknown }>(
      stripJsonCodeFences(output)
    );

    if (!parsed || !Array.isArray(parsed.captions)) {
      throw new Error(
        finishReason === "MAX_TOKENS"
          ? "Caption output exceeded token limits and was truncated. Try a shorter video."
          : "Invalid captions format returned by Gemini."
      );
    }

    const captions = parsed.captions
      .filter(
        (item: any) =>
          item &&
          typeof item.start === "number" &&
          typeof item.end === "number" &&
          Number.isFinite(item.start) &&
          Number.isFinite(item.end) &&
          item.start >= 0 &&
          typeof item.text === "string" &&
          item.text.trim().length > 0 &&
          item.end > item.start
      )
      .map((item: any) => ({
        start: item.start,
        end: item.end,
        text: item.text.trim(),
      }));

    // Never auto-delete token-bound shared files when retainFile is true
    if (!(retainFile && hasFileToken)) {
      await deleteGeminiFile(fileName, apiKey);
    }

    return NextResponse.json({
      success: true,
      captions,
      incomplete:
        finishReason === "MAX_TOKENS" ||
        finishReason === "RECITATION" ||
        finishReason === "SAFETY",
      finishReason: finishReason || undefined,
    });
  } catch (error) {
    console.error("Caption generation error:", error);

    const status =
      typeof error === "object" &&
      error !== null &&
      "status" in error &&
      typeof error.status === "number"
        ? error.status
        : 500;

    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Something went wrong.",
      },
      { status }
    );
  }
}
