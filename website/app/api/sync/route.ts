/*
 * POST /api/sync. The extension reports study progress after each session.
 *
 * Current extensions (4.1+) send a batch of NEW activity since their last
 * successful sync:
 *   { syncId, delta: { questionsAnswered, ... }, stats: { streak, cardsMastered }, tzOffset }
 * Each batch has a random id; a retried batch with an id we've already seen
 * is acknowledged but not counted again. Because only new activity is sent,
 * resetting local stats, reinstalling, or using a second browser all keep
 * counting normally.
 *
 * Older extensions send lifetime totals ({ stats: {...} }); those are still
 * applied as positive deltas against the last reported totals.
 *
 * Leaderboard integrity: client-reported numbers can never be fully trusted,
 * so each sync's growth is capped at what a genuinely heavy study session
 * could produce, and syncs are rate limited.
 */

import { mutate, localDayKey, rankOf, publicUser, type CounterStats } from "@/lib/db";
import { getAuth } from "@/lib/auth";
import { json, apiError, tooMany, preflight, readJson, clampInt } from "@/lib/api";
import { rateLimit } from "@/lib/ratelimit";

export async function OPTIONS() {
  return preflight();
}

const COUNTER_KEYS: (keyof CounterStats)[] = [
  "questionsAnswered",
  "correctAnswers",
  "wrongAnswers",
  "studySeconds",
  "sessions",
];

// Most a single sync may add. The extension syncs a few seconds after every
// session, so legitimate deltas are tiny; these bounds only stop absurd jumps.
const DELTA_CAPS: Record<keyof CounterStats, number> = {
  questionsAnswered: 500,
  correctAnswers: 500,
  wrongAnswers: 500,
  studySeconds: 6 * 60 * 60, // six focused hours between syncs, tops
  sessions: 60,
};

const SYNC_ID_RE = /^[A-Za-z0-9_-]{8,64}$/;
const KEEP_SYNC_IDS = 50;

type Body = {
  stats?: Record<string, unknown>;
  delta?: Record<string, unknown>;
  syncId?: unknown;
  tzOffset?: unknown;
};

export async function POST(req: Request) {
  const auth = await getAuth(req);
  if (!auth) return apiError("Not signed in.", 401);

  const wait = await rateLimit(`sync:${auth.user.id}`, 12, 60 * 1000);
  if (wait) return tooMany(wait);

  const body = await readJson<Body>(req);
  if (!body) return apiError("Missing stats payload.");
  const hasDelta = typeof body.delta === "object" && body.delta !== null;
  const hasStats = typeof body.stats === "object" && body.stats !== null;
  if (!hasDelta && !hasStats) return apiError("Missing stats payload.");

  const syncId = String(body.syncId ?? "");
  if (hasDelta && !SYNC_ID_RE.test(syncId)) return apiError("Missing or invalid sync id.");
  const gauges = (hasStats ? body.stats : {}) as Record<string, unknown>;

  const out = await mutate((store) => {
    const user = store.users[auth.user.id];
    if (!user) return null;

    if (body.tzOffset !== undefined) user.tzOffset = clampInt(body.tzOffset, -840, 840);

    let questionDelta = 0;
    if (hasDelta) {
      const seen = user.syncIds ?? [];
      if (!seen.includes(syncId)) {
        const delta = body.delta as Record<string, unknown>;
        for (const key of COUNTER_KEYS) {
          const add = Math.min(clampInt(delta[key], 0, 1e9), DELTA_CAPS[key]);
          user.stats[key] += add;
          if (key === "questionsAnswered") questionDelta = add;
        }
        user.syncIds = [...seen, syncId].slice(-KEEP_SYNC_IDS);
      }
    } else {
      // Legacy lifetime-totals protocol (extension 4.0 and earlier).
      const incoming = body.stats as Record<string, unknown>;
      for (const key of COUNTER_KEYS) {
        const reported = clampInt(incoming[key], 0, 1e9);
        const last = user.extTotals[key] || 0;
        const delta = Math.min(Math.max(0, reported - last), DELTA_CAPS[key]);
        user.stats[key] += delta;
        user.extTotals[key] = Math.max(last, reported);
        if (key === "questionsAnswered") questionDelta = delta;
      }
    }

    if (gauges.streak !== undefined) user.stats.streak = clampInt(gauges.streak, 0, 3650);
    if (gauges.cardsMastered !== undefined)
      user.stats.cardsMastered = clampInt(gauges.cardsMastered, 0, 1e6);

    if (questionDelta > 0) {
      const today = localDayKey(user.tzOffset ?? 0);
      user.daily[today] = (user.daily[today] || 0) + questionDelta;
      // keep the daily map from growing forever
      const keys = Object.keys(user.daily).sort();
      while (keys.length > 60) delete user.daily[keys.shift() as string];
    }

    user.lastSyncAt = Date.now();
    const club = user.clubId ? store.clubs[user.clubId] : null;
    return {
      ok: true,
      user: publicUser(user),
      rank: rankOf(user.id, store),
      club: club ? { code: club.id, name: club.name } : null,
    };
  });
  if (!out) return apiError("Not signed in.", 401);
  return json(out);
}
