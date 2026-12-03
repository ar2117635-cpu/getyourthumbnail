
import { NextRequest, NextResponse } from "next/server";
import { parseUpstreamJson, readJsonBody } from "@/lib/apiHelpers";
import { signSessionToken } from "@/lib/geminiFileAuth";

export const runtime = "nodejs";
export const maxDuration = 30;

const MAX_FILE_SIZE = 300 * 1024 * 1024;

export async function POST(request: NextRequest) {
  try {
    const parsedBody = await readJsonBody(request);
    if (!parsedBody.ok) {
      return parsedBody.response;
    }

    const body = parsedBody.data;

    const fileName =
      typeof body.fileName === "string" ? body.fileName : "video";

    const rawMimeType =
      typeof body.mimeType === "string" ? body.mimeType.trim() : "";
    const mimeType = rawMimeType.split(";")[0].trim().toLowerCase();

    const fileSize = Number(body.fileSize);

    if (!mimeType.startsWith("video/")) {
      return NextResponse.json(
        { success: false, error: "Please select a valid video file." },
        { status: 400 }
      );
    }

    if (!Number.isFinite(fileSize) || fileSize <= 0) {
      return NextResponse.json(
        { success: false, error: "Video file size must be greater than 0 bytes." },
        { status: 400 }
      );
    }

    if (fileSize > MAX_FILE_SIZE) {
      return NextResponse.json(
        {
          success: false,
          error: "Video size must be between 1 byte and 300 MB.",
        },
        { status: 413 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return NextResponse.json(
        {
          success: false,
          error: "GEMINI_API_KEY is missing in environment variables.",
        },
        { status: 500 }
      );
    }

    const safeName = fileName
      .replace(/[^a-zA-Z0-9._-]/g, "_")
      .slice(0, 100);

    const headers: Record<string, string> = {
      "x-goog-api-key": apiKey,
      "X-Goog-Upload-Protocol": "resumable",
      "X-Goog-Upload-Command": "start",
      "X-Goog-Upload-Header-Content-Length": String(fileSize),
      "X-Goog-Upload-Header-Content-Type": mimeType,
      "Content-Type": "application/json",
    };

    const origin = request.headers.get("origin");

    if (origin) {
      headers.Origin = origin;
    }

    const response = await fetch(
      "https://generativelanguage.googleapis.com/upload/v1beta/files",
      {
        method: "POST",
        headers,
        body: JSON.stringify({
          file: {
            display_name: safeName,
          },
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(15000),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      const parsedError =
        parseUpstreamJson<{ error?: { message?: string } }>(errorText);
      const safeDetail = (
        parsedError?.error?.message?.trim() || errorText.trim()
      )
        .replace(/\s+/g, " ")
        .slice(0, 300);

      console.error("[UploadSession] Gemini session start failed:", {
        status: response.status,
        detail: safeDetail || "no details",
      });

      return NextResponse.json(
        {
          success: false,
          error: safeDetail
            ? `Gemini upload session failed (${response.status}): ${safeDetail}`
            : "Gemini upload session could not be created.",
          details: safeDetail || undefined,
        },
        { status: response.status }
      );
    }

    const uploadUrl = response.headers.get("x-goog-upload-url");

    if (!uploadUrl) {
      return NextResponse.json(
        { success: false, error: "Gemini did not return an upload URL." },
        { status: 502 }
      );
    }

    const session = signSessionToken({
      mimeType,
      fileSize,
      displayName: safeName,
    });

    return NextResponse.json({
      success: true,
      uploadUrl,
      sessionToken: session.token,
      expiresAt: session.expiresAt,
    });
  } catch (error) {
    console.error("Upload session error:", error);

    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Could not create upload session.",
      },
      { status: 500 }
    );
  }
}
