import { NextRequest, NextResponse } from "next/server";
import { parseUpstreamJson } from "@/lib/apiHelpers";
import { verifySessionToken } from "@/lib/geminiFileAuth";

export const runtime = "nodejs";
export const maxDuration = 60;

const GEMINI_CHUNK_GRANULARITY = 8 * 1024 * 1024; // 8 MiB Google Gemini Files API chunk granularity
const MAX_PROXY_CHUNK_BYTES = 3_670_016; // 3.5 MiB (safely under Vercel 4.5 MB cap)
const GEMINI_UPLOAD_PREFIX = "https://generativelanguage.googleapis.com/upload/";

function extractSafeGeminiError(rawText: string): string {
  const parsed = parseUpstreamJson<{ error?: { message?: string } }>(rawText);
  const message = parsed?.error?.message?.trim() || rawText.trim();
  if (!message || message.startsWith("<")) {
    return "";
  }
  return message.replace(/\s+/g, " ").slice(0, 300);
}

export async function POST(request: NextRequest) {
  try {
    const sessionToken = request.headers.get("x-upload-session") || "";
    const uploadUrl = (request.headers.get("x-upload-url") || "").trim();
    const offsetRaw = request.headers.get("x-upload-offset");
    const isFinal = request.headers.get("x-upload-final") === "1";

    if (!uploadUrl.startsWith(GEMINI_UPLOAD_PREFIX)) {
      return NextResponse.json(
        { success: false, error: "Invalid Gemini upload URL." },
        { status: 400 }
      );
    }

    const offset = Number(offsetRaw);
    if (!Number.isInteger(offset) || offset < 0) {
      return NextResponse.json(
        { success: false, error: "Invalid upload chunk offset." },
        { status: 400 }
      );
    }

    const verifiedSession = verifySessionToken(sessionToken);
    if (!verifiedSession.ok) {
      return NextResponse.json(
        { success: false, error: verifiedSession.error },
        { status: verifiedSession.status }
      );
    }

    const chunkBuffer = await request.arrayBuffer();
    const byteLength = chunkBuffer.byteLength;

    if (byteLength <= 0) {
      return NextResponse.json(
        { success: false, error: "Upload chunk cannot be empty." },
        { status: 400 }
      );
    }

    if (byteLength > MAX_PROXY_CHUNK_BYTES) {
      return NextResponse.json(
        {
          success: false,
          error: "Upload chunk exceeds server proxy limit (3.5 MiB).",
        },
        { status: 413 }
      );
    }

    if (!isFinal && byteLength % GEMINI_CHUNK_GRANULARITY !== 0) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Intermediate chunks must be multiples of 8 MiB (8,388,608 bytes), which exceeds the 3.5 MiB server proxy limit. Upload directly to the resumable Gemini URL in 8 MiB chunks instead.",
        },
        { status: 400 }
      );
    }

    if (offset !== 0) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Server proxy fallback only supports single-chunk uploads from offset 0.",
        },
        { status: 400 }
      );
    }

    if (offset + byteLength > verifiedSession.payload.fileSize) {
      return NextResponse.json(
        {
          success: false,
          error: "Upload bytes exceed declared session file size.",
        },
        { status: 400 }
      );
    }

    const upstreamRes = await fetch(uploadUrl, {
      method: "POST",
      headers: {
        "X-Goog-Upload-Offset": String(offset),
        "X-Goog-Upload-Command": isFinal ? "upload, finalize" : "upload",
      },
      body: chunkBuffer,
      cache: "no-store",
      signal: AbortSignal.timeout(45000),
    });

    const rawText = await upstreamRes.text();

    if (!upstreamRes.ok) {
      const safeDetail = extractSafeGeminiError(rawText);
      console.error("[UploadChunk] Gemini upload failed:", {
        status: upstreamRes.status,
        byteLength,
        isFinal,
        detail: safeDetail || "no details",
      });
      return NextResponse.json(
        {
          success: false,
          error: safeDetail
            ? `Gemini chunk upload failed (${upstreamRes.status}): ${safeDetail}`
            : `Gemini chunk upload failed with status ${upstreamRes.status}.`,
          details: safeDetail || undefined,
        },
        { status: upstreamRes.status }
      );
    }

    if (!isFinal) {
      return NextResponse.json({
        success: true,
        status: upstreamRes.headers.get("x-goog-upload-status") || "active",
        nextOffset: offset + byteLength,
      });
    }

    const parsed = parseUpstreamJson<{
      file?: { name?: string };
      name?: string;
    }>(rawText);

    const fileName = parsed?.file?.name || parsed?.name;
    if (!fileName || typeof fileName !== "string") {
      return NextResponse.json(
        {
          success: false,
          error: "Upload finished, but Gemini file ID was missing.",
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      success: true,
      status: "final",
      fileName,
    });
  } catch (error) {
    console.error("Upload chunk proxy error:", error);
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Chunk upload failed.",
      },
      { status: 500 }
    );
  }
}
