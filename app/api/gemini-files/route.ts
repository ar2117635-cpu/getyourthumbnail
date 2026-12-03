import { NextRequest, NextResponse } from "next/server";
import { readJsonBody } from "@/lib/apiHelpers";
import { verifyFileToken } from "@/lib/geminiFileAuth";
import { deleteGeminiFileIdempotent } from "@/lib/geminiFiles";

export const runtime = "nodejs";
export const maxDuration = 20;

async function handleCleanup(request: NextRequest) {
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

    const verified = verifyFileToken(body.fileToken, fileName);
    if (!verified.ok) {
      return NextResponse.json(
        { success: false, error: verified.error },
        { status: verified.status }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { success: false, error: "GEMINI_API_KEY is missing in environment." },
        { status: 500 }
      );
    }

    const result = await deleteGeminiFileIdempotent(fileName, apiKey);
    if (!result.success) {
      return NextResponse.json(
        {
          success: false,
          error: result.error || "Could not delete Gemini file.",
        },
        { status: result.status >= 400 ? result.status : 502 }
      );
    }

    return NextResponse.json({
      success: true,
      alreadyDeleted: result.alreadyDeleted,
    });
  } catch (error) {
    console.error("Gemini file cleanup error:", error);
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Could not delete Gemini file.",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  return handleCleanup(request);
}

// POST supported for navigator.sendBeacon best-effort unload cleanup
export async function POST(request: NextRequest) {
  return handleCleanup(request);
}
