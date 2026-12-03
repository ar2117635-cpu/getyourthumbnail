import { NextRequest, NextResponse } from "next/server";
import { readJsonBody } from "@/lib/apiHelpers";
import { renewSessionToken } from "@/lib/geminiFileAuth";

export const runtime = "nodejs";
export const maxDuration = 15;

export async function POST(request: NextRequest) {
  try {
    const parsedBody = await readJsonBody(request);
    if (!parsedBody.ok) {
      return parsedBody.response;
    }

    const renewed = renewSessionToken(parsedBody.data.sessionToken);
    if (!renewed.ok) {
      return NextResponse.json(
        { success: false, error: renewed.error },
        { status: renewed.status }
      );
    }

    return NextResponse.json({
      success: true,
      sessionToken: renewed.payload.token,
      expiresAt: renewed.payload.expiresAt,
    });
  } catch (error) {
    console.error("Session renewal error:", error);
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Could not renew upload session.",
      },
      { status: 500 }
    );
  }
}
