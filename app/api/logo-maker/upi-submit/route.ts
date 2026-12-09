import { NextResponse } from "next/server";
import { readJsonBody } from "@/lib/apiHelpers";
import { checkRateLimit, extractClientIp } from "@/lib/logoAuth";
import {
  FAMPAY_INR_PACKAGES,
  FAMPAY_UPI_CONFIG,
} from "@/lib/logoPackages";
import {
  createAdminSupabaseClient,
  getEntitlementSnapshot,
  isSupabaseDbConfigured,
} from "@/lib/logoStore";

export const runtime = "nodejs";

/**
 * Records a user-submitted personal FamPay UPI reference strictly as Pending.
 * Kept completely separate from Stripe USD orders.
 * NEVER grants logo credits or marks an order paid from a screenshot, order ID, or user-entered UTR.
 */
export async function POST(request: Request) {
  const parsed = await readJsonBody(request);
  if (!parsed.ok) {
    return parsed.response;
  }

  const packageId =
    typeof parsed.data.packageId === "string" ? parsed.data.packageId.trim() : "";
  const orderId =
    typeof parsed.data.orderId === "string"
      ? parsed.data.orderId.trim().toUpperCase()
      : "";
  const utr =
    typeof parsed.data.utr === "string"
      ? parsed.data.utr.trim().toUpperCase()
      : "";

  const inrPkg = FAMPAY_INR_PACKAGES.find((p) => p.id === packageId);
  if (!inrPkg) {
    return NextResponse.json(
      {
        success: false,
        error: "Valid FamPay INR packageId is required (starter, creator, or business_pro).",
      },
      { status: 400 }
    );
  }

  if (!/^[A-Z0-9-]{6,40}$/.test(orderId)) {
    return NextResponse.json(
      {
        success: false,
        error: "Order ID must be 6-40 alphanumeric/hyphen characters.",
      },
      { status: 400 }
    );
  }

  if (!/^[A-Z0-9]{8,35}$/.test(utr)) {
    return NextResponse.json(
      {
        success: false,
        error: "Payment reference / UTR must be 8-35 alphanumeric characters.",
      },
      { status: 400 }
    );
  }

  const rl = checkRateLimit(`logo-upi:${extractClientIp(request)}`, 6, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { success: false, error: "Too many payment reference submissions. Please wait." },
      { status: 429 }
    );
  }

  const { snapshot } = await getEntitlementSnapshot(request);

  let persistedInDatabase = false;
  if (isSupabaseDbConfigured()) {
    if (!snapshot.authenticated || !snapshot.userId) {
      return NextResponse.json(
        {
          success: false,
          error: "Please sign in before submitting a FamPay UPI payment reference.",
        },
        { status: 401 }
      );
    }

    const admin = createAdminSupabaseClient();
    if (admin) {
      const { data: existing } = await admin
        .from("logo_transactions")
        .select("id, status")
        .or(`provider_transaction_id.eq.${utr},provider_checkout_session_id.eq.${orderId}`)
        .limit(1);

      if (existing && existing.length > 0) {
        return NextResponse.json(
          {
            success: false,
            error: "This Order ID or UPI UTR reference has already been submitted.",
          },
          { status: 409 }
        );
      }

      const { error: insertErr } = await admin.from("logo_transactions").insert({
        user_id: snapshot.userId,
        package_id: inrPkg.id,
        amount_cents: inrPkg.priceInr * 100,
        currency: "INR",
        credits_granted: inrPkg.intendedCredits,
        provider: "fampay_upi",
        provider_checkout_session_id: orderId,
        provider_transaction_id: utr,
        status: "pending",
      });

      if (insertErr) {
        return NextResponse.json(
          {
            success: false,
            error: "Unable to record pending FamPay UPI transaction cleanly.",
          },
          { status: 500 }
        );
      }
      persistedInDatabase = true;
    }
  }

  return NextResponse.json(
    {
      success: true,
      status: "pending",
      provider: "fampay_upi",
      automaticVerificationAvailable: FAMPAY_UPI_CONFIG.automaticVerificationAvailable,
      paidPackageActivated: false,
      creditsGranted: 0,
      persistedInDatabase,
      orderId,
      utr,
      packageId: inrPkg.id,
      packageName: inrPkg.name,
      exactAmountInr: inrPkg.priceInrLabel,
      message: persistedInDatabase
        ? `FamPay UPI payment verification is Pending (${inrPkg.name} · ${inrPkg.priceInrLabel}). 0 credits added—automatic verification is unavailable on personal FamPay accounts.`
        : `FamPay UPI verification is Pending (${inrPkg.name} · ${inrPkg.priceInrLabel}). 0 credits added and order is NOT permanently stored because Supabase database credentials are missing.`,
    },
    { status: 202 }
  );
}
