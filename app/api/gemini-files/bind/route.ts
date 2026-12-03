import { NextRequest, NextResponse } from "next/server";
import { readJsonBody } from "@/lib/apiHelpers";
import { signFileToken, verifySessionToken } from "@/lib/geminiFileAuth";
import { getGeminiFileMetadata } from "@/lib/geminiFiles";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(request: NextRequest) {
  try {
    const parsedBody = await readJsonBody(request);
    if (!parsedBody.ok) {
      return parsedBody.response;
    }

    const body = parsedBody.data;
    const sessionToken = body.sessionToken;
    const fileName =
      typeof body.fileName === "string" ? body.fileName.trim() : "";

    if (!/^files\/[a-z0-9-]+$/i.test(fileName)) {
      return NextResponse.json(
        { success: false, error: "Invalid Gemini file name." },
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

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { success: false, error: "GEMINI_API_KEY is missing in environment." },
        { status: 500 }
      );
    }

    const meta = await getGeminiFileMetadata(fileName, apiKey);
    if (!meta.ok) {
      return NextResponse.json(
        { success: false, error: meta.error },
        { status: meta.status }
      );
    }

    const file = meta.file;
    const session = verifiedSession.payload;

    if (file.state === "FAILED") {
      return NextResponse.json(
        {
          success: false,
          state: "FAILED",
          error: "Gemini rejected the uploaded video file.",
        },
        { status: 422 }
      );
    }

    if (file.state === "PROCESSING") {
      return NextResponse.json(
        {
          success: false,
          status: "PROCESSING",
          state: "PROCESSING",
          retryAfterSeconds: 3,
          error:
            "Uploaded video is still processing in Gemini. Please wait before binding.",
        },
        { status: 202 }
      );
    }

    if (file.state !== "ACTIVE") {
      return NextResponse.json(
        {
          success: false,
          state: file.state || "UNKNOWN",
          error:
            "Uploaded video is not in ACTIVE state and cannot be bound yet.",
        },
        { status: 422 }
      );
    }

    // Verify Gemini file metadata matches the originating upload session
    if (
      file.displayName &&
      session.displayName &&
      file.displayName !== session.displayName
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "Uploaded file display name does not match this upload session.",
        },
        { status: 403 }
      );
    }

    if (file.sizeBytes !== undefined) {
      const actualBytes = Number(file.sizeBytes);
      if (
        !Number.isFinite(actualBytes) ||
        actualBytes !== session.fileSize
      ) {
        return NextResponse.json(
          {
            success: false,
            error: "Uploaded file size does not match this upload session.",
          },
          { status: 403 }
        );
      }
    }

    if (file.mimeType) {
      const expectedBase = session.mimeType.split(";")[0].trim().toLowerCase();
      const actualBase = file.mimeType.split(";")[0].trim().toLowerCase();
      if (expectedBase !== actualBase) {
        return NextResponse.json(
          {
            success: false,
            error: "Uploaded file MIME type does not match this upload session.",
          },
          { status: 403 }
        );
      }
    }

    const bound = signFileToken(fileName, session.sid);

    return NextResponse.json({
      success: true,
      fileName,
      fileToken: bound.token,
      expiresAt: bound.expiresAt,
      state: "ACTIVE",
    });
  } catch (error) {
    console.error("Gemini file bind error:", error);
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Could not bind uploaded Gemini file.",
      },
      { status: 500 }
    );
  }
}
