import { NextResponse } from "next/server";
import { LOGO_PACKAGES, type LogoPackageId } from "@/lib/logoPackages";
import {
  createAdminSupabaseClient,
  grantVerifiedCreditsIdempotently,
  isSupabaseDbConfigured,
} from "@/lib/logoStore";
import { isStripeConfigured, verifyStripeWebhookSignature } from "@/lib/stripePayments";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!isSupabaseDbConfigured() || !isStripeConfigured()) {
    return NextResponse.json(
      { success: false, error: "Payment webhook inactive until credentials are configured." },
      { status: 503 }
    );
  }

  const rawBody = await request.text();
  const signature = request.headers.get("stripe-signature");
  const sigResult = verifyStripeWebhookSignature(rawBody, signature);
  if (!sigResult.valid) {
    return NextResponse.json(
      { success: false, error: sigResult.error },
      { status: 400 }
    );
  }

  let event: {
    type?: string;
    data?: {
      object?: {
        id?: string;
        payment_status?: string;
        payment_intent?: string;
        amount_total?: number;
        currency?: string;
        client_reference_id?: string;
        metadata?: Record<string, string>;
      };
    };
  };

  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ success: false, error: "Invalid webhook JSON." }, { status: 400 });
  }

  const obj = event.data?.object;
  if (!obj?.id) {
    return NextResponse.json({ received: true });
  }

  const userId = obj.metadata?.user_id || obj.client_reference_id || "";
  const packageId = obj.metadata?.package_id as Exclude<LogoPackageId, "free"> | undefined;
  const pkg = packageId ? LOGO_PACKAGES[packageId] : undefined;

  if (
    event.type === "checkout.session.completed" ||
    event.type === "checkout.session.async_payment_succeeded"
  ) {
    if (
      pkg &&
      !pkg.isFree &&
      userId &&
      obj.payment_status === "paid" &&
      (obj.currency || "").toLowerCase() === "usd" &&
      obj.amount_total === pkg.priceCents
    ) {
      await grantVerifiedCreditsIdempotently({
        userId,
        packageId: pkg.id as Exclude<LogoPackageId, "free">,
        checkoutSessionId: obj.id,
        providerTransactionId: obj.payment_intent || obj.id,
      });
    }
  } else if (
    event.type === "checkout.session.async_payment_failed" ||
    event.type === "checkout.session.expired"
  ) {
    const admin = createAdminSupabaseClient();
    if (admin) {
      await admin
        .from("logo_transactions")
        .update({ status: "failed" })
        .eq("provider_checkout_session_id", obj.id)
        .eq("status", "pending");
    }
  }

  return NextResponse.json({ received: true });
}
