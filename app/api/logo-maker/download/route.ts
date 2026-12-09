import { NextResponse } from "next/server";
import {
  checkRateLimit,
  extractClientIp,
  verifyAssetAccessToken,
} from "@/lib/logoAuth";
import { detectGeneratedImageFormat } from "@/lib/logoPackages";
import { getEntitlementSnapshot, loadAuthorizedLogoAsset } from "@/lib/logoStore";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const assetId = url.searchParams.get("assetId")?.trim() || "";
  const token = url.searchParams.get("token")?.trim() || "";

  if (!assetId || !token) {
    return NextResponse.json(
      { success: false, error: "Authentication token and assetId are required." },
      { status: 401 }
    );
  }

  const rl = checkRateLimit(`logo-dl:${extractClientIp(request)}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { success: false, error: "Rate limit exceeded for downloads." },
      { status: 429 }
    );
  }

  const verified = verifyAssetAccessToken(token);
  if (!verified.ok) {
    return NextResponse.json(
      { success: false, error: verified.error },
      { status: 401 }
    );
  }

  if (verified.payload.aid !== assetId) {
    return NextResponse.json(
      { success: false, error: "Asset token does not match requested file." },
      { status: 403 }
    );
  }

  if (!verified.payload.downloadable || verified.payload.tier === "free") {
    return NextResponse.json(
      {
        success: false,
        error:
          "Clean PNG downloads require a verified paid package ($2.99 Starter, $6.99 Creator, or $14.99 Business Pro). Free Preview is view-only.",
      },
      { status: 403 }
    );
  }

  const { snapshot } = await getEntitlementSnapshot(request);
  if (snapshot.userId !== verified.payload.uid) {
    return NextResponse.json(
      { success: false, error: "Unauthorized asset access." },
      { status: 403 }
    );
  }

  const loaded = await loadAuthorizedLogoAsset({ snapshot, assetId });
  if (!loaded.ok) {
    return NextResponse.json(
      { success: false, error: loaded.error },
      { status: loaded.status }
    );
  }

  const detectedFormat = detectGeneratedImageFormat(loaded.pngBuffer);
  const contentType = detectedFormat?.mimeType || "image/png";
  const ext = detectedFormat?.extension || "png";

  return new NextResponse(new Uint8Array(loaded.pngBuffer), {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": `attachment; filename="getyourthumbnail-logo-${assetId.slice(0, 8)}.${ext}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
