import { NextResponse } from "next/server";
import { readJsonBody } from "@/lib/apiHelpers";
import {
  createAdminSupabaseClient,
  getEntitlementSnapshot,
  grantVerifiedCreditsIdempotently,
  isSupabaseDbConfigured,
} from "@/lib/logoStore";
import {
  isStripeConfigured,
  retrieveVerifiedStripeCheckoutSession,
} from "@/lib/stripePayments";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const parsed = await readJsonBody(request);
  if (!parsed.ok) {
    return parsed.response;
  }

  const sessionId =
    typeof parsed.data.sessionId === "string" ? parsed.data.sessionId.trim() : "";

  if (!sessionId) {
    return NextResponse.json(
      { success: false, error: "Checkout sessionId is required." },
      { status: 400 }
    );
  }

  if (!isSupabaseDbConfigured() || !isStripeConfigured()) {
    return NextResponse.json(
      {
        success: false,
        error: "Payment verification is inactive until Stripe and Supabase are configured.",
      },
      { status: 503 }
    );
  }

  const { snapshot } = await getEntitlementSnapshot(request);
  if (!snapshot.authenticated || !snapshot.userId) {
    return NextResponse.json(
      { success: false, error: "Sign in required to verify payment." },
      { status: 401 }
    );
  }

  const verified = await retrieveVerifiedStripeCheckoutSession(sessionId);
  if (!verified.ok) {
    return NextResponse.json(
      { success: false, status: "failed", error: verified.error },
      { status: verified.status }
    );
  }

  if (verified.userId !== snapshot.userId) {
    return NextResponse.json(
      { success: false, status: "failed", error: "Session belongs to another account." },
      { status: 403 }
    );
  }

  if (!verified.paid) {
    if (verified.status === "expired") {
      const admin = createAdminSupabaseClient();
      if (admin) {
        await admin
          .from("logo_transactions")
          .update({ status: "failed" })
          .eq("provider_checkout_session_id", verified.sessionId)
          .eq("status", "pending");
      }
      return NextResponse.json({
        success: false,
        status: "failed",
        error: "Payment session expired without charge.",
      });
    }

    return NextResponse.json({
      success: false,
      status: "pending",
      message: "Payment has not been confirmed by Stripe yet.",
    });
  }

  const granted = await grantVerifiedCreditsIdempotently({
    userId: snapshot.userId,
    packageId: verified.packageId,
    checkoutSessionId: verified.sessionId,
    providerTransactionId: verified.paymentIntentId,
  });

  if (!granted.ok) {
    return NextResponse.json(
      { success: false, status: "failed", error: granted.error },
      { status: granted.status }
    );
  }

  return NextResponse.json({
    success: true,
    status: "paid",
    duplicate: granted.duplicate,
    creditsGranted: granted.granted,
    paidCreditsRemaining: granted.newPaidCredits,
  });
}
