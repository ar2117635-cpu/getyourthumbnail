import { NextResponse } from "next/server";
import { readJsonBody } from "@/lib/apiHelpers";
import { checkRateLimit, extractClientIp } from "@/lib/logoAuth";
import { LOGO_PACKAGES, type LogoPackageId } from "@/lib/logoPackages";
import {
  createAdminSupabaseClient,
  getEntitlementSnapshot,
  isSupabaseDbConfigured,
} from "@/lib/logoStore";
import { createStripeUsdCheckoutSession, isStripeConfigured } from "@/lib/stripePayments";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const parsed = await readJsonBody(request);
  if (!parsed.ok) {
    return parsed.response;
  }

  const packageId =
    typeof parsed.data.packageId === "string" ? parsed.data.packageId.trim() : "";

  if (!["starter", "creator", "business_pro"].includes(packageId)) {
    return NextResponse.json(
      {
        success: false,
        error: "Valid paid packageId is required (starter, creator, or business_pro).",
      },
      { status: 400 }
    );
  }

  if (!isSupabaseDbConfigured() || !isStripeConfigured()) {
    return NextResponse.json(
      {
        success: false,
        checkoutDisabled: true,
        error:
          "USD checkout is currently disabled until Stripe merchant credentials and Supabase account persistence are configured.",
      },
      { status: 503 }
    );
  }

  const rl = checkRateLimit(`logo-checkout:${extractClientIp(request)}`, 6, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { success: false, error: "Too many checkout attempts. Please wait." },
      { status: 429 }
    );
  }

  const { snapshot } = await getEntitlementSnapshot(request);
  if (!snapshot.authenticated || !snapshot.userId) {
    return NextResponse.json(
      { success: false, error: "Please sign in before purchasing a paid USD package." },
      { status: 401 }
    );
  }

  const pkg = LOGO_PACKAGES[packageId as Exclude<LogoPackageId, "free">];
  const origin = new URL(request.url).origin;

  const session = await createStripeUsdCheckoutSession({
    packageId: pkg.id as Exclude<LogoPackageId, "free">,
    userId: snapshot.userId,
    userEmail: snapshot.userEmail || undefined,
    successUrl: `${origin}/logo-maker?checkout=pending&session_id={CHECKOUT_SESSION_ID}`,
    cancelUrl: `${origin}/logo-maker?checkout=cancelled`,
  });

  if (!session.ok) {
    return NextResponse.json(
      { success: false, error: session.error },
      { status: session.status }
    );
  }

  const admin = createAdminSupabaseClient();
  if (admin) {
    await admin.from("logo_transactions").insert({
      user_id: snapshot.userId,
      package_id: pkg.id,
      amount_cents: pkg.priceCents,
      currency: "USD",
      credits_granted: pkg.credits,
      provider: "stripe",
      provider_checkout_session_id: session.sessionId,
      status: "pending",
    });
  }

  return NextResponse.json({
    success: true,
    status: "pending",
    sessionId: session.sessionId,
    checkoutUrl: session.checkoutUrl,
    amountUsd: pkg.priceUsdLabel,
    currency: "USD",
  });
}
