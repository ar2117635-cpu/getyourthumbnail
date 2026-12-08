import { createHmac, timingSafeEqual } from "node:crypto";
import { LOGO_PACKAGES, type LogoPackageId } from "@/lib/logoPackages";

export function isStripeConfigured(): boolean {
  return Boolean(
    process.env.STRIPE_SECRET_KEY?.trim() &&
      process.env.STRIPE_WEBHOOK_SECRET?.trim()
  );
}

export function getStripeMissingKeys(): string[] {
  const missing: string[] = [];
  if (!process.env.STRIPE_SECRET_KEY?.trim()) missing.push("STRIPE_SECRET_KEY");
  if (!process.env.STRIPE_WEBHOOK_SECRET?.trim()) {
    missing.push("STRIPE_WEBHOOK_SECRET");
  }
  return missing;
}

/**
 * Constant-time verification of Stripe-Signature header (`t=<ts>,v1=<hex>`).
 */
export function verifyStripeWebhookSignature(
  rawBody: string,
  signatureHeader: string | null,
  webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim() || "",
  toleranceSeconds = 300,
  nowSeconds = Math.floor(Date.now() / 1000)
): { valid: true } | { valid: false; error: string } {
  if (!webhookSecret) {
    return { valid: false, error: "STRIPE_WEBHOOK_SECRET is not configured." };
  }
  if (!signatureHeader) {
    return { valid: false, error: "Missing Stripe-Signature header." };
  }

  let timestamp = "";
  const signatures: string[] = [];
  for (const part of signatureHeader.split(",")) {
    const [k, v] = part.trim().split("=");
    if (k === "t" && v) timestamp = v;
    if (k === "v1" && v) signatures.push(v);
  }

  const parsedTs = Number(timestamp);
  if (!timestamp || !Number.isFinite(parsedTs) || signatures.length === 0) {
    return { valid: false, error: "Malformed Stripe-Signature header." };
  }

  if (Math.abs(nowSeconds - parsedTs) > toleranceSeconds) {
    return { valid: false, error: "Stripe webhook signature timestamp expired." };
  }

  const signedPayload = `${timestamp}.${rawBody}`;
  const expectedSig = createHmac("sha256", webhookSecret)
    .update(signedPayload, "utf8")
    .digest("hex");
  const expectedBuf = Buffer.from(expectedSig, "utf8");

  const matched = signatures.some((sig) => {
    const sigBuf = Buffer.from(sig, "utf8");
    return sigBuf.length === expectedBuf.length && timingSafeEqual(sigBuf, expectedBuf);
  });

  if (!matched) {
    return { valid: false, error: "Invalid Stripe webhook signature." };
  }

  return { valid: true };
}

export async function createStripeUsdCheckoutSession(params: {
  packageId: Exclude<LogoPackageId, "free">;
  userId: string;
  userEmail?: string;
  successUrl: string;
  cancelUrl: string;
}): Promise<
  | { ok: true; sessionId: string; checkoutUrl: string }
  | { ok: false; status: number; error: string }
> {
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
  if (!secretKey) {
    return {
      ok: false,
      status: 503,
      error: "Stripe payment provider credentials are not configured.",
    };
  }

  const pkg = LOGO_PACKAGES[params.packageId];
  if (!pkg || pkg.isFree || pkg.priceCents <= 0) {
    return { ok: false, status: 400, error: "Invalid paid logo package." };
  }

  const body = new URLSearchParams();
  body.set("mode", "payment");
  body.set("success_url", params.successUrl);
  body.set("cancel_url", params.cancelUrl);
  body.set("client_reference_id", params.userId);
  if (params.userEmail) body.set("customer_email", params.userEmail);
  body.set("line_items[0][quantity]", "1");
  body.set("line_items[0][price_data][currency]", "usd");
  body.set("line_items[0][price_data][unit_amount]", String(pkg.priceCents));
  body.set(
    "line_items[0][price_data][product_data][name]",
    `GetYourThumbnail AI Logo Maker — ${pkg.name}`
  );
  body.set(
    "line_items[0][price_data][product_data][description]",
    `${pkg.credits} logo concepts (${pkg.resolutionLabel})`
  );
  body.set("metadata[user_id]", params.userId);
  body.set("metadata[package_id]", pkg.id);
  body.set("metadata[credits]", String(pkg.credits));
  body.set("metadata[expected_cents]", String(pkg.priceCents));

  const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secretKey}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: body.toString(),
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });

  const data = (await response.json().catch(() => null)) as {
    id?: string;
    url?: string;
    error?: { message?: string };
  } | null;

  if (!response.ok || !data?.id || !data?.url) {
    return {
      ok: false,
      status: 502,
      error: data?.error?.message || "Failed to initialize USD checkout session.",
    };
  }

  return { ok: true, sessionId: data.id, checkoutUrl: data.url };
}

export async function retrieveVerifiedStripeCheckoutSession(sessionId: string): Promise<
  | {
      ok: true;
      paid: boolean;
      status: string;
      paymentStatus: string;
      sessionId: string;
      paymentIntentId: string;
      amountTotal: number;
      currency: string;
      userId: string;
      packageId: Exclude<LogoPackageId, "free">;
    }
  | { ok: false; status: number; error: string }
> {
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
  if (!secretKey) {
    return {
      ok: false,
      status: 503,
      error: "Stripe secret key is not configured.",
    };
  }

  if (!/^cs_[a-zA-Z0-9_]+$/.test(sessionId)) {
    return { ok: false, status: 400, error: "Invalid Stripe checkout session ID." };
  }

  const response = await fetch(
    `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${secretKey}`,
      },
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    }
  );

  const session = (await response.json().catch(() => null)) as {
    id?: string;
    status?: string;
    payment_status?: string;
    payment_intent?: string;
    amount_total?: number;
    currency?: string;
    client_reference_id?: string;
    metadata?: Record<string, string>;
    error?: { message?: string };
  } | null;

  if (!response.ok || !session?.id) {
    return {
      ok: false,
      status: 404,
      error: session?.error?.message || "Checkout session not found.",
    };
  }

  const pkgId = session.metadata?.package_id as Exclude<LogoPackageId, "free"> | undefined;
  const userId = session.metadata?.user_id || session.client_reference_id || "";
  const pkg = pkgId ? LOGO_PACKAGES[pkgId] : undefined;

  if (!pkg || pkg.isFree || !userId) {
    return { ok: false, status: 400, error: "Session metadata missing valid package or user ID." };
  }

  const currency = (session.currency || "").toLowerCase();
  const amountTotal = typeof session.amount_total === "number" ? session.amount_total : -1;
  if (currency !== "usd" || amountTotal !== pkg.priceCents) {
    return {
      ok: false,
      status: 400,
      error: "Payment currency or amount does not match USD package price.",
    };
  }

  return {
    ok: true,
    paid: session.payment_status === "paid",
    status: session.status || "open",
    paymentStatus: session.payment_status || "unpaid",
    sessionId: session.id,
    paymentIntentId: session.payment_intent || session.id,
    amountTotal,
    currency: "USD",
    userId,
    packageId: pkg.id as Exclude<LogoPackageId, "free">,
  };
}
