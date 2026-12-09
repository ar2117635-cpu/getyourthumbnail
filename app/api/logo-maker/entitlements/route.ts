import { NextResponse } from "next/server";
import { LOGO_WALLET_COOKIE } from "@/lib/logoAuth";
import {
  FAMPAY_INR_PACKAGES,
  FAMPAY_UPI_CONFIG,
  LOGO_PACKAGE_LIST,
  TRANSPARENT_PNG_SUPPORTED,
} from "@/lib/logoPackages";
import { getEntitlementSnapshot } from "@/lib/logoStore";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const { snapshot, cookieToSet } = await getEntitlementSnapshot(request);
    const response = NextResponse.json({
      success: true,
      packages: LOGO_PACKAGE_LIST,
      fampayInrPackages: FAMPAY_INR_PACKAGES,
      fampayUpi: FAMPAY_UPI_CONFIG,
      transparentPngSupported: TRANSPARENT_PNG_SUPPORTED,
      ...snapshot,
    });

    if (cookieToSet) {
      response.cookies.set(cookieToSet.name || LOGO_WALLET_COOKIE, cookieToSet.value, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 30 * 24 * 60 * 60,
      });
    }

    return response;
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Failed to load entitlements.",
      },
      { status: 500 }
    );
  }
}
