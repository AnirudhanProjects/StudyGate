/*
 * lib/api.ts: tiny helpers shared by every route handler.
 * CORS is permissive because the extension authenticates with Bearer tokens,
 * never ambient cookies, so cross-origin reads leak nothing user-specific.
 */

const BASE_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  // API responses carry per-user state, so never let a proxy cache them.
  "Cache-Control": "no-store",
};

export function json(data: unknown, init: ResponseInit = {}): Response {
  return Response.json(data, {
    ...init,
    headers: { ...BASE_HEADERS, ...(init.headers || {}) },
  });
}

export function apiError(message: string, status = 400): Response {
  return json({ error: message }, { status });
}

/** 429 with a Retry-After the extension/browser can respect. */
export function tooMany(retryAfterSec: number): Response {
  return json(
    { error: `Too many attempts. Try again in about ${retryAfterSec}s.` },
    { status: 429, headers: { "Retry-After": String(retryAfterSec) } }
  );
}

export function preflight(): Response {
  return new Response(null, { status: 204, headers: BASE_HEADERS });
}

/**
 * Parse a JSON body, returning null on garbage instead of throwing.
 * Enforces a byte cap so an oversized body can't balloon server memory.
 */
export async function readJson<T = Record<string, unknown>>(
  req: Request,
  maxBytes = 256 * 1024
): Promise<T | null> {
  try {
    const declared = Number(req.headers.get("content-length"));
    if (Number.isFinite(declared) && declared > maxBytes) return null;
    const text = await req.text();
    if (text.length > maxBytes) return null;
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

export const USERNAME_RE = /^[a-z0-9_]{3,20}$/;

/** Deck/club share codes are server-generated, so anything outside this shape
 *  is garbage input, not a lookup miss worth doing. */
export const CODE_RE = /^[A-Z0-9]{4,12}$/;

export function normalizeCode(v: unknown): string {
  return String(v ?? "").trim().toUpperCase();
}

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128; // cap: unbounded input would feed scrypt forever

export function cleanText(v: unknown, max: number): string {
  return String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
}

export function clampInt(v: unknown, min: number, max: number): number {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, n));
}
