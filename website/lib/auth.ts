/*
 * lib/auth.ts: password hashing (scrypt, no dependencies) and sessions.
 *
 * Sessions are opaque random tokens stored server-side. Browsers carry them in
 * an httpOnly cookie; the extension carries the same token as a Bearer header.
 *
 * Hardening notes:
 *  - scrypt runs ASYNC (libuv pool), so a burst of logins can't stall the
 *    event loop the way scryptSync would.
 *  - The store keeps only a SHA-256 of each session token: a leaked/backed-up
 *    db file yields no replayable credentials.
 *  - Cookie-authenticated mutations must be same-origin (CSRF backstop on top
 *    of SameSite=Lax). Bearer requests are exempt because headers can't be forged
 *    cross-site by a browser.
 */

import {
  createHash,
  randomBytes,
  scrypt as scryptCb,
  timingSafeEqual,
  type BinaryLike,
} from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { unstable_rethrow } from "next/navigation";
import { db, dbReady, type DB, type User } from "./db";

const scrypt = promisify(scryptCb) as (
  password: BinaryLike,
  salt: BinaryLike,
  keylen: number
) => Promise<Buffer>;

export const SESSION_COOKIE = "sg_session";
export const SESSION_DAYS = 180;
const SESSION_MS = SESSION_DAYS * 24 * 60 * 60 * 1000;
const MAX_SESSIONS_PER_USER = 20; // oldest devices get logged out first

// Tokens are exactly 64 hex chars. Anything else is rejected before it ever
// touches the session store.
const TOKEN_RE = /^[a-f0-9]{64}$/;

/** Sessions are stored under a hash of the token, never the token itself. */
function tokenKey(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Cookie flags in one place: httpOnly always, Secure once we're on https. */
export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  };
}

/* ------------------------------------------------------------- passwords */

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const hash = (await scrypt(password, salt, 64)).toString("hex");
  return `${salt}:${hash}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const candidate = await scrypt(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  return candidate.length === expected.length && timingSafeEqual(candidate, expected);
}

/** Well-formed but unsatisfiable hash used on unknown-username logins so
 *  "no such user" costs the same time as "wrong password". */
export const DUMMY_HASH = "f".repeat(32) + ":" + "0".repeat(128);

/* --------------------------------------------------------------- sessions */

/**
 * Create a session inside a mutate() transaction. Also drops expired sessions
 * globally and caps live sessions per account (oldest devices go first).
 */
export function createSession(store: DB, userId: string): string {
  const sessions = store.sessions;
  const now = Date.now();

  const mine: { key: string; createdAt: number }[] = [];
  for (const [k, s] of Object.entries(sessions)) {
    if (now - s.createdAt > SESSION_MS) {
      delete sessions[k];
      continue;
    }
    if (s.userId === userId) mine.push({ key: k, createdAt: s.createdAt });
  }
  mine.sort((a, b) => a.createdAt - b.createdAt);
  while (mine.length >= MAX_SESSIONS_PER_USER) {
    const oldest = mine.shift();
    if (oldest) delete sessions[oldest.key];
  }

  const token = randomBytes(32).toString("hex");
  sessions[tokenKey(token)] = { userId, createdAt: now };
  return token;
}

/** Remove one session inside a mutate() transaction. */
export function destroySession(store: DB, token: string): void {
  if (!TOKEN_RE.test(token)) return;
  delete store.sessions[tokenKey(token)];
}

/** Read-only lookup. Expired sessions count as signed out (they are pruned on the next login). */
function userForToken(token: string | undefined | null): User | null {
  if (!token || !TOKEN_RE.test(token)) return null;
  const sess = db().sessions[tokenKey(token)];
  if (!sess) return null;
  if (Date.now() - sess.createdAt > SESSION_MS) return null;
  return db().users[sess.userId] ?? null;
}

/** CSRF backstop: a cookie may only authorize a mutation when the request
 *  provably came from our own origin. (Bearer requests skip this because a browser
 *  can't attach that header cross-site.) */
function cookieOriginAllowed(req: Request): boolean {
  const method = (req.method || "GET").toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return true;
  const source = req.headers.get("origin") || req.headers.get("referer");
  if (!source) return false;
  const host = req.headers.get("host");
  try {
    return !!host && new URL(source).host === host;
  } catch {
    return false;
  }
}

/** Resolve the requesting user from a Bearer header (extension) or cookie (browser). */
export async function getAuth(req?: Request): Promise<{ user: User; token: string } | null> {
  if (req) {
    await dbReady(); // route handlers are never prerendered; hydrate eagerly
    const header = req.headers.get("authorization") || "";
    const m = header.match(/^Bearer\s+([a-f0-9]{64})$/i);
    if (m) {
      const token = m[1].toLowerCase();
      const user = userForToken(token);
      if (user) return { user, token };
    }
    if (!cookieOriginAllowed(req)) return null;
  }
  // Order matters for pages: cookies() must come first so static prerenders
  // bail out to dynamic rendering before we ever touch the store.
  const store = await cookies();
  await dbReady();
  const token = store.get(SESSION_COOKIE)?.value;
  const user = userForToken(token);
  return user && token ? { user, token } : null;
}

/**
 * For server components/pages: current user or null. A storage outage counts
 * as signed out here, so the landing page and nav keep rendering even when
 * the database is unreachable.
 */
export async function currentUser(): Promise<User | null> {
  try {
    const auth = await getAuth();
    return auth?.user ?? null;
  } catch (err) {
    // Next.js control-flow signals (dynamic rendering, redirects) must pass through.
    unstable_rethrow(err);
    console.error("StudyGate: couldn't load the signed-in user.", err);
    return null;
  }
}
