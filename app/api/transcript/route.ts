import { NextRequest, NextResponse } from "next/server";
import { readJsonBody } from "@/lib/apiHelpers";
import { verifyFileToken } from "@/lib/geminiFileAuth";
import {
  ensureGeminiFileActive,
  generateGeminiVideoJson,
} from "@/lib/geminiFiles";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_TRANSCRIPT_DURATION_SECONDS = 1200; // 20-minute MVP hard limit

const ALLOWED_LANGUAGES = new Set([
  "Auto",
  "Hindi",
  "English",
  "Hinglish",
  "Spanish",
  "French",
  "German",
]);

type RawTranscriptPayload = {
  summary?: unknown;
  topics?: unknown;
  segments?: Array<{
    start?: unknown;
    end?: unknown;
    speaker?: unknown;
    text?: unknown;
  }>;
};

function sanitizeGenericSpeaker(
  raw: unknown,
  speakerMap: Map<string, string>
): string {
  const key = String(raw || "")
    .trim()
    .slice(0, 40);
  if (!key) return "Speaker 1";

  const genericMatch = key.match(/^Speaker\s+(\d+)$/i);
  if (genericMatch) {
    return `Speaker ${genericMatch[1]}`;
  }

  const existing = speakerMap.get(key.toLowerCase());
  if (existing) return existing;

  const assigned = `Speaker ${speakerMap.size + 1}`;
  speakerMap.set(key.toLowerCase(), assigned);
  return assigned;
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

    if (!/^files\/[a-z0-9-]+$/i.test(fileName)) {
      return NextResponse.json(
        { success: false, error: "Invalid Gemini file name." },
        { status: 400 }
      );
    }

    const verifiedToken = verifyFileToken(body.fileToken, fileName);
    if (!verifiedToken.ok) {
      return NextResponse.json(
        { success: false, error: verifiedToken.error },
        { status: verifiedToken.status }
      );
    }

    // MVP Limitation: Relies on client-declared local video duration (not tamper-proof server media probing).
    const videoDuration = Number(body.videoDuration);
    if (!Number.isFinite(videoDuration) || videoDuration <= 0) {
      return NextResponse.json(
        { success: false, error: "Valid videoDuration in seconds is required." },
        { status: 400 }
      );
    }

    if (videoDuration > MAX_TRANSCRIPT_DURATION_SECONDS) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Video exceeds the 20-minute (1200s) transcript MVP limit. Please trim or use a shorter video.",
        },
        { status: 400 }
      );
    }

    const rawLang =
      typeof body.language === "string" && body.language.trim()
        ? body.language.trim()
        : "Auto";

    if (!ALLOWED_LANGUAGES.has(rawLang)) {
      return NextResponse.json(
        { success: false, error: "Unsupported transcript language selected." },
        { status: 400 }
      );
    }

    const speakerLabels = body.speakerLabels === true;
    const includeSummary = body.includeSummary !== false;

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { success: false, error: "GEMINI_API_KEY is missing in environment." },
        { status: 500 }
      );
    }

    const activeFile = await ensureGeminiFileActive(fileName, apiKey);
    if (!activeFile.ok) {
      return NextResponse.json(
        {
          success: false,
          error: activeFile.error,
          retryAfterSeconds: activeFile.retryAfterSeconds,
        },
        { status: activeFile.status }
      );
    }

    const languageInstruction =
      rawLang === "Auto"
        ? "Transcribe speech in its original spoken language(s)."
        : `Transcribe speech accurately in ${rawLang}.`;

    const prompt = `
You are an AI video transcription assistant.
Watch and listen to the uploaded video (${videoDuration.toFixed(1)}s).

${languageInstruction}
${speakerLabels ? 'Identify distinct speakers ONLY using generic labels such as "Speaker 1", "Speaker 2", etc. Never guess or invent real names.' : 'Omit speaker labels or leave "speaker" empty.'}
${includeSummary ? "Provide a concise 2-4 sentence summary and up to 6 key topic phrases." : 'Return empty strings/arrays for "summary" and "topics".'}

Rules:
- Preserve spoken content faithfully without inventing dialogue.
- If no speech exists, return an empty segments array.
- All start/end values must be numbers in seconds within 0 to ${videoDuration.toFixed(2)}.
- Keep segments chronological with end > start.

Return ONLY valid JSON:
{
  "summary": "Short summary",
  "topics": ["Topic 1", "Topic 2"],
  "segments": [
    {
      "start": 0.0,
      "end": 4.2,
      ${speakerLabels ? '"speaker": "Speaker 1",' : ""}
      "text": "Spoken segment text"
    }
  ]
}
`;

    const aiResult = await generateGeminiVideoJson<RawTranscriptPayload>({
      apiKey,
      prompt,
      fileUri: activeFile.file.uri,
      mimeType: activeFile.file.mimeType,
      temperature: 0.15,
      maxOutputTokens: 8192,
    });

    const rawSegments = Array.isArray(aiResult.data?.segments)
      ? aiResult.data.segments
      : [];

    const speakerMap = new Map<string, string>();
    const segments = rawSegments
      .filter((item) => {
        if (!item || typeof item !== "object") return false;
        const start = Number(item.start);
        const end = Number(item.end);
        const text = typeof item.text === "string" ? item.text.trim() : "";
        return (
          Number.isFinite(start) &&
          Number.isFinite(end) &&
          start >= 0 &&
          end > start &&
          start < videoDuration &&
          text.length > 0
        );
      })
      .map((item) => {
        const start = Number(item.start);
        const end = Math.min(videoDuration, Number(item.end));
        return {
          start: Number(start.toFixed(2)),
          end: Number(Math.max(start + 0.1, end).toFixed(2)),
          ...(speakerLabels
            ? { speaker: sanitizeGenericSpeaker(item.speaker, speakerMap) }
            : {}),
          text: String(item.text).trim(),
        };
      })
      .filter((item) => item.end > item.start);

    const summary = includeSummary
      ? String(aiResult.data?.summary || "").trim().slice(0, 1200)
      : "";

    const topics =
      includeSummary && Array.isArray(aiResult.data?.topics)
        ? aiResult.data.topics
            .map((t) => String(t || "").trim().slice(0, 80))
            .filter(Boolean)
            .slice(0, 8)
        : [];

    let warning: string | undefined;
    if (aiResult.incomplete) {
      warning =
        aiResult.finishReason === "MAX_TOKENS"
          ? "AI output reached the 8,192-token limit (finishReason: MAX_TOKENS). Transcript may be incomplete."
          : `AI output stopped early (${aiResult.finishReason}). Please review the transcript carefully.`;
    }

    // Token-bound shared files are NEVER auto-deleted after 200 response
    return NextResponse.json({
      success: true,
      summary,
      topics,
      segments,
      incomplete: aiResult.incomplete,
      finishReason: aiResult.finishReason || undefined,
      warning,
    });
  } catch (error) {
    console.error("Transcript API error:", error);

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
            : "Transcript generation failed.",
      },
      { status }
    );
  }
}
