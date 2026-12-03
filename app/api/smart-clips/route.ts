import { NextRequest, NextResponse } from "next/server";
import {
  parseUpstreamJson,
  readJsonBody,
  stripJsonCodeFences,
} from "@/lib/apiHelpers";
import { verifyFileToken } from "@/lib/geminiFileAuth";
import {
  ensureGeminiFileActive,
  GEMINI_BASE_URL,
  GEMINI_VIDEO_MODEL,
  generateGeminiVideoJson,
  isQuotaExhaustedError,
  sanitizeGeminiError,
} from "@/lib/geminiFiles";

export const runtime = "nodejs";
export const maxDuration = 60;

const GEMINI_FRAME_MODEL = (
  process.env.GEMINI_FRAMES_MODEL || "gemini-3.5-flash-lite"
).trim();

export type SmartClipItem = {
  id: string;
  title: string;
  description: string;
  hook: string;
  reason: string;
  score: number;
  start: number;
  end: number;
  duration: number;
  analysisSource?: "full-video-ai" | "frame-vision-ai";
};

type RawSmartClipsPayload = {
  clips?: Array<{
    title?: unknown;
    description?: unknown;
    hook?: unknown;
    reason?: unknown;
    score?: unknown;
    start?: unknown;
    end?: unknown;
  }>;
};

type FrameInputItem = {
  timeSec: number;
  dataUrl: string;
  motionScore?: number;
  detailScore?: number;
  audioScore?: number;
  isSceneCut?: boolean;
};

function overlapRatio(
  a: { start: number; end: number },
  b: { start: number; end: number }
): number {
  const overlapStart = Math.max(a.start, b.start);
  const overlapEnd = Math.min(a.end, b.end);
  const overlap = overlapEnd - overlapStart;
  if (overlap <= 0) return 0;

  const shorter = Math.min(a.end - a.start, b.end - b.start);
  return shorter > 0 ? overlap / shorter : 0;
}

function validateAndFilterClips(
  rawClips: RawSmartClipsPayload["clips"],
  videoDuration: number,
  targetCount: number,
  analysisSource: "full-video-ai" | "frame-vision-ai"
): { clips: SmartClipItem[]; filteredOverlapCount: number } {
  const list = Array.isArray(rawClips) ? rawClips : [];
  const validCandidates: SmartClipItem[] = [];

  for (let i = 0; i < list.length; i++) {
    const item = list[i];
    if (!item || typeof item !== "object") continue;

    const start = Number(item.start);
    const end = Number(item.end);
    const rawScore = Number(item.score);
    const title = String(item.title || "").trim().slice(0, 120);
    const description = String(item.description || "").trim().slice(0, 220);
    const hook = String(item.hook || "").trim().slice(0, 200);
    const reason = String(item.reason || "").trim().slice(0, 300);

    if (
      !Number.isFinite(start) ||
      !Number.isFinite(end) ||
      start < 0 ||
      end > videoDuration ||
      end <= start
    ) {
      continue;
    }

    const clipDur = end - start;
    if (clipDur < 3 || clipDur > 90) {
      continue;
    }

    if (!Number.isFinite(rawScore) || !title || !reason) {
      continue;
    }

    const score = Math.min(100, Math.max(1, Math.round(rawScore)));
    const fixedStart = Number(start.toFixed(2));
    const fixedEnd = Number(end.toFixed(2));

    validCandidates.push({
      id: `clip-${i + 1}`,
      title,
      description: description || hook || reason,
      hook: hook || description || title,
      reason,
      score,
      start: fixedStart,
      end: fixedEnd,
      duration: Number(Math.max(0.1, fixedEnd - fixedStart).toFixed(2)),
      analysisSource,
    });
  }

  const ranked = [...validCandidates].sort((a, b) => b.score - a.score);
  const nonOverlapping: SmartClipItem[] = [];
  let filteredOverlapCount = 0;

  for (const candidate of ranked) {
    const overlaps = nonOverlapping.some(
      (kept) => overlapRatio(candidate, kept) > 0.5
    );
    if (overlaps) {
      filteredOverlapCount++;
      continue;
    }
    nonOverlapping.push(candidate);
    if (nonOverlapping.length >= targetCount) break;
  }

  const clips = nonOverlapping
    .sort((a, b) => a.start - b.start)
    .map((clip, index) => ({
      ...clip,
      id: `clip-${index + 1}`,
    }));

  return { clips, filteredOverlapCount };
}

async function generateFrameVisionClips(params: {
  apiKey: string;
  frames: FrameInputItem[];
  videoDuration: number;
  targetCount: number;
  effectiveMin: number;
  effectiveMax: number;
  language: string;
  audioAvailable: boolean;
}): Promise<{
  clips: SmartClipItem[];
  filteredOverlapCount: number;
  incomplete: boolean;
  finishReason: string;
}> {
  const { apiKey, frames, videoDuration, targetCount, effectiveMin, effectiveMax, language, audioAvailable } =
    params;

  const timelineSummary = frames
    .map(
      (f, idx) =>
        `Frame ${idx + 1} @ ${f.timeSec.toFixed(1)}s: visualMotion=${Math.round((f.motionScore ?? 0) * 100)}%, detail=${Math.round((f.detailScore ?? 0) * 100)}%, sceneCut=${Boolean(f.isSceneCut)}${audioAvailable ? `, audioEnergy=${Math.round((f.audioScore ?? 0) * 100)}%` : ""}`
    )
    .join("\n");

  const prompt = `
You are an expert short-form video editor inspecting ${frames.length} timestamped frames extracted chronologically from a ${videoDuration.toFixed(1)}-second video.

Measured timeline telemetry:
${timelineSummary}
${audioAvailable ? "Audio RMS energy values were measured from the real audio track." : "No decodable audio stream or silent video; analyze ONLY visible frames and motion telemetry."}

Identify ${targetCount} distinct, non-overlapping highlight clip windows across different parts of the 0 to ${videoDuration.toFixed(2)} second timeline (or fewer only if the video is too short to fit ${targetCount} non-overlapping ${effectiveMin.toFixed(0)}s segments).
Preferred clip duration: ${effectiveMin.toFixed(0)} to ${effectiveMax.toFixed(0)} seconds each.
Preferred language for labels: ${language}.

Strict Rules:
- Describe ONLY visual scenes visible in the provided timestamped frames and measured telemetry.
- Never invent spoken dialogue, names, or off-frame events.
- Each clip must satisfy: 0 <= start < end <= ${videoDuration.toFixed(2)} and (end - start) >= 3.
- Anchor start/end timestamps near the observed high-activity frame timestamps.
- "score" must be an integer 1-100 reflecting visual/scene strength from the sampled evidence (not predicted views).

Return ONLY valid JSON:
{
  "clips": [
    {
      "title": "Descriptive visual title (max 80 chars)",
      "description": "Concise visual description of what appears in this segment (max 160 chars)",
      "hook": "Opening visual moment (max 160 chars)",
      "reason": "Evidence-backed reason using visible frames and scene/audio spikes (max 240 chars)",
      "score": 82,
      "start": 0.0,
      "end": 18.0
    }
  ]
}
`;

  const imageParts = frames.map((f) => ({
    inline_data: {
      mime_type: "image/jpeg",
      data: f.dataUrl.split(",")[1] || "",
    },
  }));

  const url = `${GEMINI_BASE_URL}/models/${GEMINI_FRAME_MODEL}:generateContent`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify({
      contents: [
        {
          role: "user",
          parts: [{ text: prompt }, ...imageParts],
        },
      ],
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.25,
        maxOutputTokens: 3000,
      },
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(22000),
  });

  const rawText = await res.text();
  const parsed = parseUpstreamJson<Record<string, any>>(rawText) ?? {};

  if (!res.ok) {
    const rawMsg = String(parsed.error?.message || rawText || "");
    if (isQuotaExhaustedError(res.status, rawMsg)) {
      const err: Error & { status?: number } = new Error(
        sanitizeGeminiError(429, rawMsg, GEMINI_FRAME_MODEL)
      );
      err.status = 429;
      throw err;
    }
    const err: Error & { status?: number } = new Error(
      sanitizeGeminiError(res.status, rawMsg, GEMINI_FRAME_MODEL)
    );
    err.status = res.status;
    throw err;
  }

  const candidate = parsed.candidates?.[0];
  const finishReason = String(candidate?.finishReason || "");
  const output = candidate?.content?.parts
    ?.map((p: { text?: string }) => p.text || "")
    .join("")
    .trim();

  if (!output) {
    throw new Error("Gemini visual frame model returned an empty response.");
  }

  const jsonPayload = parseUpstreamJson<RawSmartClipsPayload>(
    stripJsonCodeFences(output)
  );
  if (!jsonPayload) {
    throw new Error("Gemini visual frame model returned invalid JSON.");
  }

  const { clips, filteredOverlapCount } = validateAndFilterClips(
    jsonPayload.clips,
    videoDuration,
    targetCount,
    "frame-vision-ai"
  );

  return {
    clips,
    filteredOverlapCount,
    incomplete:
      finishReason === "MAX_TOKENS" ||
      finishReason === "RECITATION" ||
      finishReason === "SAFETY",
    finishReason,
  };
}

export async function POST(request: NextRequest) {
  try {
    const parsedBody = await readJsonBody(request);
    if (!parsedBody.ok) {
      return parsedBody.response;
    }

    const body = parsedBody.data;
    const analysisMode =
      body.analysisMode === "frames" || Array.isArray(body.frames)
        ? "frames"
        : "video";

    const videoDuration = Number(body.videoDuration);
    if (
      !Number.isFinite(videoDuration) ||
      videoDuration < 3 ||
      videoDuration > 7200
    ) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Valid videoDuration between 3 and 7200 seconds is required.",
        },
        { status: 400 }
      );
    }

    const targetCount = Math.round(Number(body.targetCount ?? 4));
    if (!Number.isFinite(targetCount) || targetCount < 2 || targetCount > 6) {
      return NextResponse.json(
        { success: false, error: "targetCount must be between 2 and 6." },
        { status: 400 }
      );
    }

    const minDurationSec = Number(body.minDurationSec ?? 15);
    const maxDurationSec = Number(body.maxDurationSec ?? 30);

    if (
      !Number.isFinite(minDurationSec) ||
      !Number.isFinite(maxDurationSec) ||
      minDurationSec < 3 ||
      maxDurationSec > 90 ||
      minDurationSec >= maxDurationSec
    ) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Clip duration range must satisfy 3 <= minDurationSec < maxDurationSec <= 90.",
        },
        { status: 400 }
      );
    }

    const language =
      typeof body.language === "string" && body.language.trim()
        ? body.language.trim().slice(0, 40)
        : "Auto";

    const effectiveMax = Math.min(maxDurationSec, videoDuration);
    const adaptiveMin =
      videoDuration < 25
        ? Math.min(minDurationSec, Math.max(3, Math.floor(videoDuration / 2)))
        : minDurationSec;
    const effectiveMin = Math.min(adaptiveMin, Math.max(3, effectiveMax - 1));

    if (analysisMode === "frames") {
      const rawFrames = Array.isArray(body.frames) ? body.frames : [];
      if (rawFrames.length < 2 || rawFrames.length > 8) {
        return NextResponse.json(
          {
            success: false,
            error: "Please provide between 2 and 8 sampled frames.",
          },
          { status: 400 }
        );
      }

      let totalBase64Bytes = 0;
      const frames: FrameInputItem[] = [];
      for (const f of rawFrames) {
        if (
          !f ||
          typeof f !== "object" ||
          typeof (f as FrameInputItem).dataUrl !== "string" ||
          !(f as FrameInputItem).dataUrl.startsWith("data:image/jpeg;base64,")
        ) {
          return NextResponse.json(
            { success: false, error: "Invalid JPEG frame payload." },
            { status: 400 }
          );
        }
        const item = f as FrameInputItem;
        const timeSec = Number(item.timeSec);
        if (
          !Number.isFinite(timeSec) ||
          timeSec < 0 ||
          timeSec > videoDuration
        ) {
          return NextResponse.json(
            { success: false, error: "Frame timestamp out of video bounds." },
            { status: 400 }
          );
        }
        totalBase64Bytes += (item.dataUrl.split(",")[1] || "").length;
        frames.push({
          timeSec,
          dataUrl: item.dataUrl,
          motionScore: Number(item.motionScore ?? 0),
          detailScore: Number(item.detailScore ?? 0),
          audioScore: Number(item.audioScore ?? 0),
          isSceneCut: Boolean(item.isSceneCut),
        });
      }

      if (totalBase64Bytes > 3_500_000) {
        return NextResponse.json(
          {
            success: false,
            error: "Sampled frame payload exceeds size limit.",
          },
          { status: 413 }
        );
      }

      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return NextResponse.json(
          { success: false, error: "GEMINI_API_KEY is missing in environment." },
          { status: 500 }
        );
      }

      const frameResult = await generateFrameVisionClips({
        apiKey,
        frames,
        videoDuration,
        targetCount,
        effectiveMin,
        effectiveMax,
        language,
        audioAvailable: body.audioAvailable === true,
      });

      return NextResponse.json({
        success: true,
        analysisSource: "frame-vision-ai",
        model: GEMINI_FRAME_MODEL,
        clips: frameResult.clips,
        filteredOverlapCount: frameResult.filteredOverlapCount,
        incomplete: frameResult.incomplete,
        finishReason: frameResult.finishReason || undefined,
      });
    }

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

    const prompt = `
You are an expert short-form video editor analyzing a ${videoDuration.toFixed(1)}-second video.

Find up to ${targetCount} distinct, self-contained highlight moments suitable for short-form clips.
Preferred clip duration: ${effectiveMin.toFixed(0)} to ${effectiveMax.toFixed(0)} seconds each.
Language focus: ${language}.

Strict Rules:
- Only select moments that actually exist inside 0 to ${videoDuration.toFixed(2)} seconds.
- Never invent dialogue, events, or timestamps beyond ${videoDuration.toFixed(2)}s.
- Each clip must satisfy: 0 <= start < end <= ${videoDuration.toFixed(2)} and (end - start) >= 3.
- Avoid overlapping clips.
- If fewer than ${targetCount} strong moments exist, return fewer clips (do NOT pad weak or duplicate clips).
- "score" must be an integer 1-100 representing your engagement estimate (NOT predicted views).

Return ONLY valid JSON:
{
  "clips": [
    {
      "title": "Short title (max 80 chars)",
      "description": "1-sentence description of what happens in this segment (max 160 chars)",
      "hook": "Opening hook line or visual moment (max 160 chars)",
      "reason": "Why this moment works as a short clip (max 240 chars)",
      "score": 85,
      "start": 12.5,
      "end": 38.0
    }
  ]
}
`;

    const aiResult = await generateGeminiVideoJson<RawSmartClipsPayload>({
      apiKey,
      prompt,
      fileUri: activeFile.file.uri,
      mimeType: activeFile.file.mimeType,
      temperature: 0.25,
      maxOutputTokens: 4096,
    });

    const { clips, filteredOverlapCount } = validateAndFilterClips(
      aiResult.data?.clips,
      videoDuration,
      targetCount,
      "full-video-ai"
    );

    // Token-bound shared files are NEVER auto-deleted after 200 response
    return NextResponse.json({
      success: true,
      analysisSource: "full-video-ai",
      model: GEMINI_VIDEO_MODEL,
      clips,
      filteredOverlapCount,
      incomplete: aiResult.incomplete,
      finishReason: aiResult.finishReason || undefined,
    });
  } catch (error) {
    console.error("Smart clips error:", error);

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
            : "Smart clip analysis failed.",
      },
      { status }
    );
  }
}
