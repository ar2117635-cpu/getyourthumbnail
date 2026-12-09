import { randomUUID } from "node:crypto";
import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  createFreeWalletToken,
  LOGO_WALLET_COOKIE,
  parseCookieHeader,
  readPrivateTempAsset,
  savePrivateTempAsset,
  verifyFreeWalletToken,
} from "@/lib/logoAuth";
import { LOGO_PACKAGES, type LogoPackageId } from "@/lib/logoPackages";
import { getStripeMissingKeys, isStripeConfigured } from "@/lib/stripePayments";

export type PurchaseRecord = {
  id: string;
  packageId: Exclude<LogoPackageId, "free">;
  packageName: string;
  amountCents: number;
  currency: "USD" | "INR";
  creditsGranted: number;
  status: "pending" | "paid" | "failed";
  providerTransactionId: string | null;
  createdAt: string;
  confirmedAt: string | null;
};

export type EntitlementSnapshot = {
  persistenceMode: "supabase" | "cookie-preview";
  databaseConfigured: boolean;
  paymentConfigured: boolean;
  paidCheckoutEnabled: boolean;
  missingConfiguration: string[];
  authenticated: boolean;
  userId: string;
  userEmail: string | null;
  activePackage: LogoPackageId;
  freePreviewCreditsRemaining: number;
  paidCreditsRemaining: number;
  totalCreditsRemaining: number;
  purchases: PurchaseRecord[];
};

export function isSupabaseDbConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() &&
      process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  );
}

export function getSupabaseMissingKeys(): string[] {
  const missing: string[] = [];
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()) {
    missing.push("NEXT_PUBLIC_SUPABASE_URL");
  }
  if (!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()) {
    missing.push("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  }
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    missing.push("SUPABASE_SERVICE_ROLE_KEY");
  }
  return missing;
}

export function createAdminSupabaseClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !serviceKey) return null;
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function resolveSupabaseUserFromRequest(
  request: Request
): Promise<{ userId: string; email: string | null } | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) return null;

  const cookieHeader = request.headers.get("cookie") || "";
  const cookiePairs = cookieHeader
    .split(";")
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => {
      const idx = p.indexOf("=");
      return {
        name: idx > -1 ? p.slice(0, idx) : p,
        value: idx > -1 ? decodeURIComponent(p.slice(idx + 1)) : "",
      };
    });

  const client = createServerClient(url, anonKey, {
    cookies: {
      getAll: () => cookiePairs,
      setAll: () => {},
    },
  });

  const { data } = await client.auth.getUser().catch(() => ({ data: { user: null } }));
  if (!data?.user?.id) return null;
  return { userId: data.user.id, email: data.user.email || null };
}

export async function getEntitlementSnapshot(request: Request): Promise<{
  snapshot: EntitlementSnapshot;
  cookieToSet?: { name: string; value: string };
}> {
  const databaseConfigured = isSupabaseDbConfigured();
  const paymentConfigured = isStripeConfigured();
  const missingConfiguration = [
    ...getSupabaseMissingKeys(),
    ...getStripeMissingKeys(),
  ];

  if (databaseConfigured) {
    const user = await resolveSupabaseUserFromRequest(request);
    if (!user) {
      return {
        snapshot: {
          persistenceMode: "supabase",
          databaseConfigured: true,
          paymentConfigured,
          paidCheckoutEnabled: false,
          missingConfiguration,
          authenticated: false,
          userId: "",
          userEmail: null,
          activePackage: "free",
          freePreviewCreditsRemaining: 0,
          paidCreditsRemaining: 0,
          totalCreditsRemaining: 0,
          purchases: [],
        },
      };
    }

    const admin = createAdminSupabaseClient()!;
    await admin
      .from("logo_wallets")
      .upsert({ user_id: user.userId }, { onConflict: "user_id", ignoreDuplicates: true });

    const { data: wallet } = await admin
      .from("logo_wallets")
      .select("free_preview_credits, paid_credits, active_package")
      .eq("user_id", user.userId)
      .single();

    const { data: txRows } = await admin
      .from("logo_transactions")
      .select(
        "id, package_id, amount_cents, currency, credits_granted, status, provider_transaction_id, created_at, confirmed_at"
      )
      .eq("user_id", user.userId)
      .order("created_at", { ascending: false })
      .limit(20);

    const freeCredits = wallet?.free_preview_credits ?? 1;
    const paidCredits = wallet?.paid_credits ?? 0;
    const activePackage = (wallet?.active_package || "free") as LogoPackageId;
    const purchases: PurchaseRecord[] = (txRows || []).map((row) => ({
      id: row.id,
      packageId: row.package_id as Exclude<LogoPackageId, "free">,
      packageName:
        LOGO_PACKAGES[row.package_id as LogoPackageId]?.name || row.package_id,
      amountCents: row.amount_cents,
      currency: row.currency === "INR" ? "INR" : "USD",
      creditsGranted: row.credits_granted,
      status: row.status as "pending" | "paid" | "failed",
      providerTransactionId: row.provider_transaction_id,
      createdAt: row.created_at,
      confirmedAt: row.confirmed_at,
    }));

    return {
      snapshot: {
        persistenceMode: "supabase",
        databaseConfigured: true,
        paymentConfigured,
        paidCheckoutEnabled: paymentConfigured,
        missingConfiguration,
        authenticated: true,
        userId: user.userId,
        userEmail: user.email,
        activePackage,
        freePreviewCreditsRemaining: freeCredits,
        paidCreditsRemaining: paidCredits,
        totalCreditsRemaining: freeCredits + paidCredits,
        purchases,
      },
    };
  }

  // Fallback when Supabase is not yet configured: Free preview session ledger ONLY (paid always 0 / disabled)
  const rawWallet = parseCookieHeader(
    request.headers.get("cookie"),
    LOGO_WALLET_COOKIE
  );
  const parsed = verifyFreeWalletToken(rawWallet);
  const sid = parsed?.sid || `guest_${randomUUID()}`;
  const remaining = parsed ? parsed.remaining : 1;
  const cookieToSet = parsed
    ? undefined
    : { name: LOGO_WALLET_COOKIE, value: createFreeWalletToken(sid, 1) };

  return {
    snapshot: {
      persistenceMode: "cookie-preview",
      databaseConfigured: false,
      paymentConfigured,
      paidCheckoutEnabled: false,
      missingConfiguration,
      authenticated: false,
      userId: sid,
      userEmail: null,
      activePackage: "free",
      freePreviewCreditsRemaining: remaining,
      paidCreditsRemaining: 0,
      totalCreditsRemaining: remaining,
      purchases: [],
    },
    cookieToSet,
  };
}

export async function reserveCreditForGeneration(
  snapshot: EntitlementSnapshot
): Promise<
  | {
      ok: true;
      tierUsed: LogoPackageId;
      usedPaidCredit: boolean;
      newFreeRemaining: number;
      newPaidRemaining: number;
      updatedCookieValue?: string;
    }
  | { ok: false; status: number; error: string }
> {
  if (snapshot.persistenceMode === "supabase") {
    if (!snapshot.authenticated || !snapshot.userId) {
      return {
        ok: false,
        status: 401,
        error: "Please sign in to generate AI logos and manage credits.",
      };
    }

    const usePaid = snapshot.paidCreditsRemaining > 0;
    if (!usePaid && snapshot.freePreviewCreditsRemaining <= 0) {
      return {
        ok: false,
        status: 402,
        error: "You have used your 1 Free Preview credit. Choose a paid USD package when checkout is enabled.",
      };
    }

    const admin = createAdminSupabaseClient();
    if (!admin) {
      return { ok: false, status: 500, error: "Database client unavailable." };
    }

    const { data, error } = await admin.rpc("deduct_logo_credit", {
      p_user_id: snapshot.userId,
      p_use_paid: usePaid,
    });

    if (error || !data || !Array.isArray(data) || !data[0]) {
      return {
        ok: false,
        status: 402,
        error: "Insufficient logo credits.",
      };
    }

    const row = data[0] as {
      remaining_free: number;
      remaining_paid: number;
      active_pkg: string;
    };

    const tierUsed: LogoPackageId = usePaid
      ? ((row.active_pkg === "free" ? "starter" : row.active_pkg) as LogoPackageId)
      : "free";

    return {
      ok: true,
      tierUsed,
      usedPaidCredit: usePaid,
      newFreeRemaining: row.remaining_free,
      newPaidRemaining: row.remaining_paid,
    };
  }

  // Cookie-ledger Free Preview mode
  if (snapshot.freePreviewCreditsRemaining < 1) {
    return {
      ok: false,
      status: 402,
      error:
        "Your 1 Free Preview credit has been used. Paid packages unlock additional logo concepts once checkout configuration is complete.",
    };
  }

  const nextRemaining = snapshot.freePreviewCreditsRemaining - 1;
  return {
    ok: true,
    tierUsed: "free",
    usedPaidCredit: false,
    newFreeRemaining: nextRemaining,
    newPaidRemaining: 0,
    updatedCookieValue: createFreeWalletToken(snapshot.userId, nextRemaining),
  };
}

export async function refundCreditAfterFailure(params: {
  snapshot: EntitlementSnapshot;
  usedPaidCredit: boolean;
  priorFreeRemaining: number;
}): Promise<{ updatedCookieValue?: string }> {
  if (params.snapshot.persistenceMode === "supabase" && params.snapshot.userId) {
    const admin = createAdminSupabaseClient();
    if (admin) {
      await admin.rpc("refund_logo_credit", {
        p_user_id: params.snapshot.userId,
        p_refund_paid: params.usedPaidCredit,
      });
    }
    return {};
  }

  return {
    updatedCookieValue: createFreeWalletToken(
      params.snapshot.userId,
      Math.min(1, Math.max(0, params.priorFreeRemaining))
    ),
  };
}

export async function storePrivateLogoAsset(params: {
  snapshot: EntitlementSnapshot;
  pngBuffer: Buffer;
  tier: LogoPackageId;
  brandName: string;
  industry: string;
  style: string;
  background: string;
  width: number;
  height: number;
}): Promise<{ assetId: string }> {
  const pkg = LOGO_PACKAGES[params.tier];

  if (params.snapshot.persistenceMode === "supabase" && params.snapshot.userId) {
    const admin = createAdminSupabaseClient()!;
    const assetId = randomUUID();
    const storagePath = `${params.snapshot.userId}/${assetId}.png`;

    await admin.storage.from("logo-assets").upload(storagePath, params.pngBuffer, {
      contentType: "image/png",
      upsert: false,
    });

    await admin.from("logo_assets").insert({
      id: assetId,
      user_id: params.snapshot.userId,
      package_id: params.tier,
      brand_name: params.brandName,
      industry: params.industry,
      style: params.style,
      background: params.background,
      storage_path: storagePath,
      width: params.width,
      height: params.height,
      downloadable: pkg.allowsCleanDownload,
      commercial_use: pkg.allowsCommercialUse,
    });

    return { assetId };
  }

  const assetId = await savePrivateTempAsset(params.pngBuffer);
  return { assetId };
}

export async function loadAuthorizedLogoAsset(params: {
  snapshot: EntitlementSnapshot;
  assetId: string;
}): Promise<{ ok: true; pngBuffer: Buffer } | { ok: false; status: number; error: string }> {
  if (params.snapshot.persistenceMode === "supabase") {
    if (!params.snapshot.authenticated || !params.snapshot.userId) {
      return { ok: false, status: 401, error: "Authentication required for downloads." };
    }
    const admin = createAdminSupabaseClient()!;
    const { data: asset } = await admin
      .from("logo_assets")
      .select("user_id, downloadable, storage_path")
      .eq("id", params.assetId)
      .single();

    if (!asset) {
      return { ok: false, status: 404, error: "Logo asset not found." };
    }
    if (asset.user_id !== params.snapshot.userId) {
      return { ok: false, status: 403, error: "You do not own this logo asset." };
    }
    if (!asset.downloadable) {
      return {
        ok: false,
        status: 403,
        error: "Free preview logos cannot be downloaded cleanly. Purchase Starter, Creator, or Business Pro.",
      };
    }

    const { data: blob, error } = await admin.storage
      .from("logo-assets")
      .download(asset.storage_path);
    if (error || !blob) {
      return { ok: false, status: 404, error: "Stored logo file missing." };
    }
    return { ok: true, pngBuffer: Buffer.from(await blob.arrayBuffer()) };
  }

  const bytes = await readPrivateTempAsset(params.assetId);
  if (!bytes) {
    return { ok: false, status: 404, error: "Temporary logo asset expired or not found." };
  }
  return { ok: true, pngBuffer: bytes };
}

export async function grantVerifiedCreditsIdempotently(params: {
  userId: string;
  packageId: Exclude<LogoPackageId, "free">;
  checkoutSessionId: string;
  providerTransactionId: string;
}): Promise<
  | { ok: true; granted: boolean; duplicate: boolean; newPaidCredits: number }
  | { ok: false; status: number; error: string }
> {
  const pkg = LOGO_PACKAGES[params.packageId];
  if (!pkg || pkg.isFree) {
    return { ok: false, status: 400, error: "Cannot grant credits for free package." };
  }
  const admin = createAdminSupabaseClient();
  if (!admin) {
    return {
      ok: false,
      status: 503,
      error: "Database persistence must be configured to confirm paid orders.",
    };
  }

  const { data, error } = await admin.rpc("grant_logo_credits_for_payment", {
    p_user_id: params.userId,
    p_package_id: params.packageId,
    p_amount_cents: pkg.priceCents,
    p_credits: pkg.credits,
    p_checkout_session_id: params.checkoutSessionId,
    p_provider_tx_id: params.providerTransactionId,
  });

  if (error || !data || !Array.isArray(data) || !data[0]) {
    return { ok: false, status: 500, error: "Failed to persist verified payment credits." };
  }

  const row = data[0] as {
    granted: boolean;
    duplicate: boolean;
    new_paid_credits: number;
  };

  return {
    ok: true,
    granted: row.granted,
    duplicate: row.duplicate,
    newPaidCredits: row.new_paid_credits,
  };
}

/**
 * Pure helper for deterministic credit allocation & duplicate-transaction protection verification.
 */
export class InMemoryIdempotentCreditLedger {
  private wallets = new Map<string, { free: number; paid: number; activePackage: LogoPackageId }>();
  private processedTxIds = new Set<string>();

  initUser(userId: string) {
    if (!this.wallets.has(userId)) {
      this.wallets.set(userId, { free: 1, paid: 0, activePackage: "free" });
    }
    return this.wallets.get(userId)!;
  }

  confirmPayment(userId: string, packageId: Exclude<LogoPackageId, "free">, transactionId: string) {
    if (this.processedTxIds.has(transactionId)) {
      return { granted: false, duplicate: true, wallet: this.initUser(userId) };
    }
    const pkg = LOGO_PACKAGES[packageId];
    const w = this.initUser(userId);
    w.paid += pkg.credits;
    w.activePackage = packageId;
    this.processedTxIds.add(transactionId);
    return { granted: true, duplicate: false, wallet: { ...w } };
  }

  deductCredit(userId: string) {
    const w = this.initUser(userId);
    if (w.paid > 0) {
      w.paid -= 1;
      return { ok: true as const, usedPaid: true, wallet: { ...w } };
    }
    if (w.free > 0) {
      w.free -= 1;
      return { ok: true as const, usedPaid: false, wallet: { ...w } };
    }
    return { ok: false as const, error: "INSUFFICIENT_CREDITS" };
  }

  refundCredit(userId: string, usedPaid: boolean) {
    const w = this.initUser(userId);
    if (usedPaid) w.paid += 1;
    else w.free += 1;
    return { ...w };
  }
}
