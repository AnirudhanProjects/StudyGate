import { cookies } from "next/headers";
import {
  dbReady,
  findUserByUsername,
  hasWritableStorage,
  mutate,
  normalizeUsername,
  publicUser,
} from "@/lib/db";
import { verifyPassword, createSession, DUMMY_HASH, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth";
import { json, apiError, tooMany, preflight, readJson } from "@/lib/api";
import { rateLimit, clientIp } from "@/lib/ratelimit";

export async function OPTIONS() {
  return preflight();
}

export async function POST(req: Request) {
  if (!hasWritableStorage()) {
    return apiError("Community accounts are not connected on this deployment yet.", 503);
  }
  await dbReady();

  const body = await readJson<{ username?: string; password?: string }>(req);
  if (!body) return apiError("Invalid request body");

  const username = normalizeUsername(body.username);
  if (!username) return apiError("Enter your username.", 400);

  // Two brakes on password guessing: a tight one per target account, and a
  // wider one per source address so rotating usernames doesn't help either.
  const ip = clientIp(req);
  const wait =
    (await rateLimit(`login:u:${username}`, 10, 5 * 60 * 1000)) ||
    (await rateLimit(`login:ip:${ip}`, 30, 15 * 60 * 1000));
  if (wait) return tooMany(wait);

  // Distinct errors on purpose: for a study app, telling people *which* half
  // is wrong beats stonewalling them with a generic "wrong credentials".
  // (Usernames are public on the leaderboard, so this reveals nothing new,
  // but we still burn a scrypt on unknown users to keep timing level.)
  const password = String(body.password ?? "").slice(0, 256);
  const user = findUserByUsername(username);
  if (!user) {
    await verifyPassword(password, DUMMY_HASH);
    return apiError(
      `No account named @${username} here yet. Check the spelling, or create the account first.`,
      401
    );
  }
  if (!(await verifyPassword(password, user.passHash)))
    return apiError(`Wrong password for @${username}. Give it another try.`, 401);

  const token = await mutate((store) =>
    store.users[user.id] ? createSession(store, user.id) : null
  );
  if (!token) return apiError("That account no longer exists.", 401);

  const store = await cookies();
  store.set(SESSION_COOKIE, token, sessionCookieOptions());

  return json({ ok: true, token, user: publicUser(user) });
}
