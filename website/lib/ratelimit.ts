/*
 * lib/ratelimit.ts: fixed-window rate limiting.
 *
 * With Upstash Redis configured (Vercel) the counters live in Redis, so every
 * serverless instance shares them. Otherwise (local dev, single server) they
 * live in memory, survive HMR via globalThis, and prune themselves. Keys are "<route>:<who>" where <who> is an IP
 * and/or a user id, so password guessing, signup flooding, and sync spam all
 * hit a wall without slowing normal use.
 */

import { kvCommand, kvMode } from "./db";

type Bucket = { count: number; resetAt: number };

const g = globalThis as unknown as { __sgRL?: Map<string, Bucket> };

function store(): Map<string, Bucket> {
  if (!g.__sgRL) g.__sgRL = new Map();
  return g.__sgRL;
}

/*
 * `x-forwarded-for` is client-controlled and easy to spoof. Trusting it
 * blindly lets an attacker rotate fake IPs to dodge per-IP limits. So we only
 * trust it when we KNOW a proxy sets it:
 *   - production          → require TRUST_PROXY=1 (set this on Vercel/behind nginx)
 *   - development         → trusted, so local testing can simulate many clients
 * When untrusted, every request shares one "shared" bucket, turning per-IP
 * limits into conservative global caps that spoofing can't slip past.
 */
const TRUST_PROXY =
  process.env.TRUST_PROXY === "1" ||
  process.env.TRUST_PROXY === "true" ||
  process.env.NODE_ENV !== "production";

/** Rate-limit identity for the caller (a real IP only when trustworthy). */
export function clientIp(req: Request): string {
  if (TRUST_PROXY) {
    const fwd = req.headers.get("x-forwarded-for");
    if (fwd) {
      const ip = fwd.split(",")[0].trim().slice(0, 64);
      if (ip) return ip;
    }
    const real = req.headers.get("x-real-ip");
    if (real) {
      const ip = real.trim().slice(0, 64);
      if (ip) return ip;
    }
  }
  return "shared";
}

function memoryLimit(key: string, max: number, windowMs: number): number {
  const s = store();
  const now = Date.now();

  // Opportunistic pruning so the map can't grow without bound.
  if (s.size > 10_000) {
    for (const [k, b] of s) if (b.resetAt <= now) s.delete(k);
  }

  const bucket = s.get(key);
  if (!bucket || bucket.resetAt <= now) {
    s.set(key, { count: 1, resetAt: now + windowMs });
    return 0;
  }
  bucket.count += 1;
  if (bucket.count > max) return Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
  return 0;
}

const INCR_WINDOW = `-- sg:rate-limit
local c = redis.call('INCR', KEYS[1])
if c == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[1]) end
return {c, redis.call('PTTL', KEYS[1])}`;

/**
 * Count a hit against `key`. Resolves to 0 when allowed, or the number of
 * seconds until the window resets when the caller should back off.
 */
export async function rateLimit(key: string, max: number, windowMs: number): Promise<number> {
  if (!kvMode) return memoryLimit(key, max, windowMs);
  try {
    const [count, pttl] = await kvCommand<[number, number]>([
      "EVAL", INCR_WINDOW, 1, "studygate:rl:" + key, windowMs,
    ]);
    if (Number(count) > max) return Math.max(1, Math.ceil(Number(pttl) / 1000));
    return 0;
  } catch (err) {
    // Redis hiccup: fall back to this instance's own counters rather than
    // letting every request through or locking everyone out.
    console.warn("StudyGate: shared rate limit unavailable, using local counters.", err);
    return memoryLimit(key, max, windowMs);
  }
}
