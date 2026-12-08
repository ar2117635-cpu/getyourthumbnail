import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
  randomUUID,
  timingSafeEqual,
} from "node:crypto";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import type { LogoPackageId } from "@/lib/logoPackages";

export const LOGO_SESSION_COOKIE = "gyt_logo_session";
export const LOGO_WALLET_COOKIE = "gyt_logo_free_wallet";
const TEMP_ASSET_DIR = path.join(os.tmpdir(), "gyt-logo-assets");
const TEMP_ASSET_TTL_MS = 60 * 60 * 1000; // 60 minutes

const rateBucket = new Map<string, { count: number; resetAt: number }>();

function getLogoSecret(): Buffer {
  const dedicated =
    process.env.LOGO_TOKEN_SECRET?.trim() ||
    process.env.GEMINI_FILE_TOKEN_SECRET?.trim();
  if (dedicated) {
    return createHmac("sha256", "gyt-logo-maker-v1").update(dedicated).digest();
  }

  const fallback = process.env.GEMINI_API_KEY?.trim();
  if (fallback) {
    return createHmac("sha256", "gyt-logo-derived-secret-v1")
      .update(fallback)
      .digest();
  }

  throw new Error(
    "Missing LOGO_TOKEN_SECRET, GEMINI_FILE_TOKEN_SECRET, or GEMINI_API_KEY."
  );
}

export function extractClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim().slice(0, 64) || "unknown";
  }
  return request.headers.get("x-real-ip")?.trim().slice(0, 64) || "local";
}

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: true } | { allowed: false; retryAfterSec: number } {
  const now = Date.now();
  const current = rateBucket.get(key);
  if (!current || current.resetAt <= now) {
    rateBucket.set(key, { count: 1, resetAt: now + windowMs });
    if (rateBucket.size > 500) {
      for (const [k, v] of rateBucket.entries()) {
        if (v.resetAt <= now) rateBucket.delete(k);
      }
    }
    return { allowed: true };
  }

  if (current.count >= maxRequests) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
    };
  }

  current.count += 1;
  return { allowed: true };
}

export function signToken<T extends Record<string, unknown>>(payload: T): string {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = createHmac("sha256", getLogoSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifyToken<T extends Record<string, unknown>>(
  token: string | undefined | null
): { ok: true; payload: T } | { ok: false; error: string } {
  if (!token || !token.includes(".")) {
    return { ok: false, error: "Missing or malformed security token." };
  }
  const [encoded, provided] = token.split(".");
  if (!encoded || !provided) {
    return { ok: false, error: "Malformed security token." };
  }

  let expected: string;
  try {
    expected = createHmac("sha256", getLogoSecret())
      .update(encoded)
      .digest("base64url");
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Server signing unavailable.",
    };
  }

  const bufProvided = Buffer.from(provided, "utf8");
  const bufExpected = Buffer.from(expected, "utf8");
  if (
    bufProvided.length !== bufExpected.length ||
    !timingSafeEqual(bufProvided, bufExpected)
  ) {
    return { ok: false, error: "Invalid security token signature." };
  }

  try {
    const payload = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as T;
    if (typeof payload.exp === "number" && Math.floor(Date.now() / 1000) > payload.exp) {
      return { ok: false, error: "Security token has expired." };
    }
    return { ok: true, payload };
  } catch {
    return { ok: false, error: "Corrupted token payload." };
  }
}

export function parseCookieHeader(
  cookieHeader: string | null,
  name: string
): string | undefined {
  if (!cookieHeader) return undefined;
  for (const part of cookieHeader.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) {
      return decodeURIComponent(rest.join("="));
    }
  }
  return undefined;
}

export type FreeWalletToken = {
  typ: "free_wallet";
  sid: string;
  remaining: number;
  iat: number;
  exp: number;
};

export type AssetAccessToken = {
  typ: "logo_asset";
  aid: string;
  uid: string;
  tier: LogoPackageId;
  downloadable: boolean;
  iat: number;
  exp: number;
};

export function createFreeWalletToken(sid: string, remaining: number): string {
  const now = Math.floor(Date.now() / 1000);
  return signToken<FreeWalletToken>({
    typ: "free_wallet",
    sid,
    remaining: Math.max(0, Math.min(1, remaining)),
    iat: now,
    exp: now + 30 * 24 * 60 * 60,
  });
}

export function verifyFreeWalletToken(
  token: string | undefined
): FreeWalletToken | null {
  const res = verifyToken<FreeWalletToken>(token);
  if (!res.ok || res.payload.typ !== "free_wallet") return null;
  if (
    typeof res.payload.sid !== "string" ||
    typeof res.payload.remaining !== "number"
  ) {
    return null;
  }
  return res.payload;
}

export function createAssetAccessToken(params: {
  assetId: string;
  userId: string;
  tier: LogoPackageId;
  downloadable: boolean;
}): string {
  const now = Math.floor(Date.now() / 1000);
  return signToken<AssetAccessToken>({
    typ: "logo_asset",
    aid: params.assetId,
    uid: params.userId,
    tier: params.tier,
    downloadable: params.downloadable,
    iat: now,
    exp: now + 24 * 60 * 60,
  });
}

export function verifyAssetAccessToken(
  token: string | undefined | null
): { ok: true; payload: AssetAccessToken } | { ok: false; error: string } {
  const res = verifyToken<AssetAccessToken>(token);
  if (!res.ok) return res;
  if (res.payload.typ !== "logo_asset" || !res.payload.aid || !res.payload.uid) {
    return { ok: false, error: "Invalid logo asset token." };
  }
  return { ok: true, payload: res.payload };
}

/**
 * Encrypt and persist temporary PNG bytes in os.tmpdir()/gyt-logo-assets with auto-cleanup.
 */
export async function savePrivateTempAsset(
  pngBuffer: Buffer,
  assetId = randomUUID()
): Promise<string> {
  await fs.mkdir(TEMP_ASSET_DIR, { recursive: true });
  void sweepExpiredTempAssets();

  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", getLogoSecret(), iv);
  const encrypted = Buffer.concat([cipher.update(pngBuffer), cipher.final()]);
  const tag = cipher.getAuthTag();

  const packed = Buffer.concat([iv, tag, encrypted]);
  const filePath = path.join(TEMP_ASSET_DIR, `${assetId}.enc`);
  await fs.writeFile(filePath, packed);
  return assetId;
}

export async function readPrivateTempAsset(assetId: string): Promise<Buffer | null> {
  if (!/^[a-z0-9-]+$/i.test(assetId)) return null;
  const filePath = path.join(TEMP_ASSET_DIR, `${assetId}.enc`);

  try {
    const stat = await fs.stat(filePath);
    if (Date.now() - stat.mtimeMs > TEMP_ASSET_TTL_MS) {
      await fs.unlink(filePath).catch(() => {});
      return null;
    }
    const packed = await fs.readFile(filePath);
    if (packed.length < 29) return null;
    const iv = packed.subarray(0, 12);
    const tag = packed.subarray(12, 28);
    const ciphertext = packed.subarray(28);
    const decipher = createDecipheriv("aes-256-gcm", getLogoSecret(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  } catch {
    return null;
  }
}

export async function sweepExpiredTempAssets(): Promise<void> {
  try {
    const entries = await fs.readdir(TEMP_ASSET_DIR);
    const now = Date.now();
    await Promise.all(
      entries.map(async (name) => {
        const target = path.join(TEMP_ASSET_DIR, name);
        const st = await fs.stat(target).catch(() => null);
        if (st && now - st.mtimeMs > TEMP_ASSET_TTL_MS) {
          await fs.unlink(target).catch(() => {});
        }
      })
    );
  } catch {
    // Ignore missing directory
  }
}
