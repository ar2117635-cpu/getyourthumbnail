import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";

export const SESSION_TOKEN_TTL_SECONDS = 2 * 60 * 60; // 2 hours for slow 300 MB uploads
export const SESSION_MAX_RENEW_WINDOW_SECONDS = 12 * 60 * 60; // 12 hours hard cap from initial session
export const FILE_TOKEN_TTL_SECONDS = 24 * 60 * 60; // 24 hours (< Gemini 48h retention TTL)

export type SessionTokenPayload = {
  typ: "session";
  sid: string;
  mimeType: string;
  fileSize: number;
  displayName: string;
  originIat: number;
  iat: number;
  exp: number;
};

export type FileTokenPayload = {
  typ: "file";
  fid: string;
  sid: string;
  iat: number;
  exp: number;
};

export type TokenVerifyResult<T> =
  | { ok: true; payload: T }
  | { ok: false; status: 400 | 401 | 403 | 500; error: string };

/**
 * Resolve the server-side HMAC signing key.
 * Prefers GEMINI_FILE_TOKEN_SECRET; if omitted, derives a server-only key from
 * GEMINI_API_KEY (note: rotating GEMINI_API_KEY will invalidate active tokens).
 */
function getSigningKey(): Buffer {
  const dedicatedSecret = process.env.GEMINI_FILE_TOKEN_SECRET?.trim();
  if (dedicatedSecret) {
    return createHmac("sha256", "getyourthumbnail-token-key-v1")
      .update(dedicatedSecret)
      .digest();
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      "Missing GEMINI_FILE_TOKEN_SECRET or GEMINI_API_KEY for token signing."
    );
  }

  return createHmac("sha256", "getyourthumbnail-derived-file-token-v1")
    .update(apiKey)
    .digest();
}

function encodeBase64Url(input: Buffer | string): string {
  return Buffer.from(input).toString("base64url");
}

function decodeBase64Url(input: string): string {
  return Buffer.from(input, "base64url").toString("utf8");
}

function signPayload(payload: SessionTokenPayload | FileTokenPayload): string {
  const encodedPayload = encodeBase64Url(JSON.stringify(payload));
  const signature = createHmac("sha256", getSigningKey())
    .update(encodedPayload)
    .digest("base64url");

  return `${encodedPayload}.${signature}`;
}

function verifySignedRaw(
  token: unknown
): TokenVerifyResult<Record<string, unknown>> {
  if (typeof token !== "string" || !token.trim()) {
    return { ok: false, status: 401, error: "Authentication token is required." };
  }

  const parts = token.trim().split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return { ok: false, status: 401, error: "Malformed security token." };
  }

  const [encodedPayload, providedSig] = parts;

  let expectedSig: string;
  try {
    expectedSig = createHmac("sha256", getSigningKey())
      .update(encodedPayload)
      .digest("base64url");
  } catch (error) {
    return {
      ok: false,
      status: 500,
      error:
        error instanceof Error
          ? error.message
          : "Token verification is unavailable.",
    };
  }

  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");

  if (
    providedBuf.length !== expectedBuf.length ||
    !timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return { ok: false, status: 401, error: "Invalid security token signature." };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(decodeBase64Url(encodedPayload));
  } catch {
    return { ok: false, status: 401, error: "Corrupted security token payload." };
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false, status: 401, error: "Invalid security token payload." };
  }

  const record = parsed as Record<string, unknown>;
  const nowSec = Math.floor(Date.now() / 1000);
  const exp = Number(record.exp);
  const iat = Number(record.iat);

  if (!Number.isFinite(exp) || !Number.isFinite(iat)) {
    return { ok: false, status: 401, error: "Invalid security token timestamps." };
  }

  if (iat > nowSec + 60) {
    return { ok: false, status: 401, error: "Security token issued in the future." };
  }

  if (nowSec >= exp) {
    return { ok: false, status: 401, error: "Security token has expired." };
  }

  return { ok: true, payload: record };
}

/**
 * Issue a signed bearer session token for an upload session.
 * Note: Stateless signed tokens can be replayed until expiry; use a durable
 * store if strict single-use atomic consumption is required.
 */
export function signSessionToken(params: {
  mimeType: string;
  fileSize: number;
  displayName: string;
  sid?: string;
  originIat?: number;
}): { token: string; sid: string; expiresAt: number } {
  const nowSec = Math.floor(Date.now() / 1000);
  const sid = params.sid || randomUUID();
  const originIat = params.originIat ?? nowSec;
  const exp = nowSec + SESSION_TOKEN_TTL_SECONDS;

  const payload: SessionTokenPayload = {
    typ: "session",
    sid,
    mimeType: params.mimeType,
    fileSize: params.fileSize,
    displayName: params.displayName,
    originIat,
    iat: nowSec,
    exp,
  };

  return {
    token: signPayload(payload),
    sid,
    expiresAt: exp * 1000,
  };
}

export function verifySessionToken(
  token: unknown
): TokenVerifyResult<SessionTokenPayload> {
  const raw = verifySignedRaw(token);
  if (!raw.ok) return raw;

  const p = raw.payload;
  if (p.typ !== "session") {
    return { ok: false, status: 403, error: "Invalid token type for session." };
  }

  if (
    typeof p.sid !== "string" ||
    !p.sid ||
    typeof p.mimeType !== "string" ||
    !p.mimeType.startsWith("video/") ||
    typeof p.fileSize !== "number" ||
    !Number.isFinite(p.fileSize) ||
    p.fileSize <= 0 ||
    typeof p.displayName !== "string" ||
    typeof p.originIat !== "number" ||
    !Number.isFinite(p.originIat)
  ) {
    return { ok: false, status: 401, error: "Incomplete session token claims." };
  }

  return {
    ok: true,
    payload: p as unknown as SessionTokenPayload,
  };
}

export function renewSessionToken(
  token: unknown
): TokenVerifyResult<{ token: string; sid: string; expiresAt: number }> {
  const verified = verifySessionToken(token);
  if (!verified.ok) return verified;

  const nowSec = Math.floor(Date.now() / 1000);
  const payload = verified.payload;

  if (nowSec - payload.originIat >= SESSION_MAX_RENEW_WINDOW_SECONDS) {
    return {
      ok: false,
      status: 403,
      error: "Upload session exceeded maximum renewal window.",
    };
  }

  const renewed = signSessionToken({
    sid: payload.sid,
    mimeType: payload.mimeType,
    fileSize: payload.fileSize,
    displayName: payload.displayName,
    originIat: payload.originIat,
  });

  return { ok: true, payload: renewed };
}

/**
 * Issue a signed bearer token bound to a verified Gemini fileName (files/...).
 */
export function signFileToken(
  fileName: string,
  sid: string
): { token: string; expiresAt: number } {
  if (!/^files\/[a-z0-9-]+$/i.test(fileName)) {
    throw new Error("Cannot bind token to an invalid Gemini file name.");
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const exp = nowSec + FILE_TOKEN_TTL_SECONDS;

  const payload: FileTokenPayload = {
    typ: "file",
    fid: fileName,
    sid,
    iat: nowSec,
    exp,
  };

  return {
    token: signPayload(payload),
    expiresAt: exp * 1000,
  };
}

export function verifyFileToken(
  token: unknown,
  expectedFileName: unknown
): TokenVerifyResult<FileTokenPayload> {
  if (
    typeof expectedFileName !== "string" ||
    !/^files\/[a-z0-9-]+$/i.test(expectedFileName.trim())
  ) {
    return { ok: false, status: 400 as never, error: "Invalid Gemini file name." };
  }

  const raw = verifySignedRaw(token);
  if (!raw.ok) return raw;

  const p = raw.payload;
  if (p.typ !== "file") {
    return { ok: false, status: 403, error: "Invalid token type for file access." };
  }

  if (
    typeof p.fid !== "string" ||
    !/^files\/[a-z0-9-]+$/i.test(p.fid) ||
    typeof p.sid !== "string" ||
    !p.sid
  ) {
    return { ok: false, status: 401, error: "Incomplete file token claims." };
  }

  if (p.fid !== expectedFileName.trim()) {
    return {
      ok: false,
      status: 403,
      error: "File token does not match the requested Gemini file.",
    };
  }

  return {
    ok: true,
    payload: p as unknown as FileTokenPayload,
  };
}
