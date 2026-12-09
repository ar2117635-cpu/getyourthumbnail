import { NextResponse } from "next/server";
import { parseUpstreamJson, readJsonBody } from "@/lib/apiHelpers";
import {
  checkRateLimit,
  createAssetAccessToken,
  extractClientIp,
  LOGO_WALLET_COOKIE,
} from "@/lib/logoAuth";
import {
  buildProfessionalLogoPrompt,
  detectGeneratedImageFormat,
  LOGO_PACKAGES,
  TRANSPARENT_PNG_SUPPORTED,
  validateLogoInput,
} from "@/lib/logoPackages";
import {
  getEntitlementSnapshot,
  refundCreditAfterFailure,
  reserveCreditForGeneration,
  storePrivateLogoAsset,
} from "@/lib/logoStore";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  const parsed = await readJsonBody(request);
  if (!parsed.ok) {
    return parsed.response;
  }

  const validated = validateLogoInput(parsed.data);
  if (!validated.ok) {
    return NextResponse.json(
      { success: false, error: validated.error },
      { status: 400 }
    );
  }

  const ip = extractClientIp(request);
  const { snapshot, cookieToSet } = await getEntitlementSnapshot(request);

  const rl = checkRateLimit(`logo-gen:${ip}:${snapshot.userId || "anon"}`, 8, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      {
        success: false,
        error: `Too many requests. Please wait ${rl.retryAfterSec}s before trying again.`,
      },
      { status: 429 }
    );
  }

  // Enforce entitlement for variations strictly server-side before deducting credit
  const prospectiveTier =
    snapshot.paidCreditsRemaining > 0 ? snapshot.activePackage : "free";
  const prospectivePkg = LOGO_PACKAGES[prospectiveTier] || LOGO_PACKAGES.free;
  if (
    validated.value.mode === "variation" &&
    prospectivePkg.maxVariationsPerConcept <= 0
  ) {
    return NextResponse.json(
      {
        success: false,
        error:
          "Additional logo variations require the Creator ($6.99) or Business Pro ($14.99) package.",
      },
      { status: 403 }
    );
  }

  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const apiToken = process.env.CLOUDFLARE_API_TOKEN?.trim();
  if (!accountId || !apiToken) {
    return NextResponse.json(
      {
        success: false,
        error: "Image generation service credentials are missing on the server.",
      },
      { status: 500 }
    );
  }

  const priorFree = snapshot.freePreviewCreditsRemaining;
  const reservation = await reserveCreditForGeneration(snapshot);
  if (!reservation.ok) {
    const errRes = NextResponse.json(
      { success: false, error: reservation.error },
      { status: reservation.status }
    );
    if (cookieToSet) {
      errRes.cookies.set(cookieToSet.name, cookieToSet.value, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 30 * 24 * 60 * 60,
      });
    }
    return errRes;
  }

  const tierPkg = LOGO_PACKAGES[reservation.tierUsed] || LOGO_PACKAGES.free;
  const logoPrompt = buildProfessionalLogoPrompt(validated.value);

  try {
    const formData = new FormData();
    formData.append("prompt", logoPrompt);
    formData.append("width", String(tierPkg.resolutionWidth));
    formData.append("height", String(tierPkg.resolutionHeight));

    const apiUrl = `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/@cf/black-forest-labs/flux-2-klein-4b`;
    const upstream = await fetch(apiUrl, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiToken}` },
      body: formData,
      cache: "no-store",
      signal: AbortSignal.timeout(50000),
    });

    const rawText = await upstream.text();
    const upstreamData = parseUpstreamJson<{
      success?: boolean;
      errors?: unknown;
      result?: { image?: unknown };
    }>(rawText);

    const imageBase64 = upstreamData?.result?.image;
    if (!upstream.ok || !upstreamData?.success || typeof imageBase64 !== "string" || !imageBase64) {
      throw new Error(
        `Upstream image generation failed with status ${upstream.status}. Credit automatically refunded.`
      );
    }

    const imageBuffer = Buffer.from(imageBase64, "base64");
    const detectedFormat = detectGeneratedImageFormat(imageBuffer);
    if (!detectedFormat) {
      throw new Error(
        "Generated image payload was not a recognized PNG, JPEG, or WebP image. Credit automatically refunded."
      );
    }

    const { assetId } = await storePrivateLogoAsset({
      snapshot,
      pngBuffer: imageBuffer,
      tier: reservation.tierUsed,
      brandName: validated.value.brandName,
      industry: validated.value.industry,
      style: validated.value.style,
      background: validated.value.background,
      width: tierPkg.resolutionWidth,
      height: tierPkg.resolutionHeight,
    });

    const accessToken = createAssetAccessToken({
      assetId,
      userId: snapshot.userId,
      tier: reservation.tierUsed,
      downloadable: tierPkg.allowsCleanDownload,
    });

    const response = NextResponse.json({
      success: true,
      assetId,
      brandName: validated.value.brandName,
      industry: validated.value.industry,
      style: validated.value.style,
      background: validated.value.background,
      mimeType: detectedFormat.mimeType,
      transparentPngSupported: TRANSPARENT_PNG_SUPPORTED,
      packageTier: reservation.tierUsed,
      previewOnly: !tierPkg.allowsCleanDownload,
      downloadable: tierPkg.allowsCleanDownload,
      commercialUse: tierPkg.allowsCommercialUse,
      commercialTerms: tierPkg.commercialTerms,
      width: tierPkg.resolutionWidth,
      height: tierPkg.resolutionHeight,
      previewDataUrl: `data:${detectedFormat.mimeType};base64,${imageBase64}`,
      downloadUrl: tierPkg.allowsCleanDownload
        ? `/api/logo-maker/download?assetId=${encodeURIComponent(assetId)}&token=${encodeURIComponent(accessToken)}`
        : null,
      credits: {
        freePreviewCreditsRemaining: reservation.newFreeRemaining,
        paidCreditsRemaining: reservation.newPaidRemaining,
        totalCreditsRemaining:
          reservation.newFreeRemaining + reservation.newPaidRemaining,
      },
      backgroundNotice:
        validated.value.background === "transparent" && !TRANSPARENT_PNG_SUPPORTED
          ? "FLUX.2 outputs an opaque PNG on a uniform cutout-ready studio backdrop; true alpha transparency is not natively produced by this model."
          : null,
    });

    if (reservation.updatedCookieValue) {
      response.cookies.set(LOGO_WALLET_COOKIE, reservation.updatedCookieValue, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 30 * 24 * 60 * 60,
      });
    }

    return response;
  } catch (err) {
    const refund = await refundCreditAfterFailure({
      snapshot,
      usedPaidCredit: reservation.usedPaidCredit,
      priorFreeRemaining: priorFree,
    });

    const failRes = NextResponse.json(
      {
        success: false,
        creditRefunded: true,
        error:
          err instanceof Error
            ? err.message
            : "Logo generation failed. Any deducted credit has been refunded.",
      },
      { status: 502 }
    );

    if (refund.updatedCookieValue) {
      failRes.cookies.set(LOGO_WALLET_COOKIE, refund.updatedCookieValue, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 30 * 24 * 60 * 60,
      });
    }

    return failRes;
  }
}
