import { cookies } from "next/headers";
import {
  dbReady,
  findUserByUsername,
  hasWritableStorage,
  mutate,
  newUser,
  normalizeUsername,
  publicUser,
} from "@/lib/db";
import { hashPassword, createSession, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth";
import {
  json, apiError, tooMany, preflight, readJson, cleanText,
  USERNAME_RE, PASSWORD_MIN, PASSWORD_MAX,
} from "@/lib/api";
import { rateLimit, clientIp } from "@/lib/ratelimit";

export async function OPTIONS() {
  return preflight();
}

export async function POST(req: Request) {
  if (!hasWritableStorage()) {
    return apiError("Community accounts are not connected on this deployment yet.", 503);
  }
  await dbReady();

  // Signup flooding → junk accounts on the leaderboard. Keep it human-paced.
  const wait = await rateLimit(`signup:${clientIp(req)}`, 5, 15 * 60 * 1000);
  if (wait) return tooMany(wait);

  const body = await readJson<{ username?: string; password?: string; displayName?: string }>(req);
  if (!body) return apiError("Invalid request body");

  const username = normalizeUsername(body.username);
  const password = String(body.password ?? "");
  const displayName = cleanText(body.displayName, 40) || username;

  if (!USERNAME_RE.test(username))
    return apiError("Username must be 3–20 characters: letters, numbers, underscores.");
  if (password.length < PASSWORD_MIN)
    return apiError(`Password must be at least ${PASSWORD_MIN} characters.`);
  if (password.length > PASSWORD_MAX)
    return apiError("That password is too long.");
  if (password.toLowerCase() === username)
    return apiError("Your password can't be your username.");
  // Fast path; the authoritative check happens inside the write transaction.
  if (findUserByUsername(username)) return apiError("That username is taken.", 409);

  // Hash before taking the write lock: scrypt is deliberately slow.
  const passHash = await hashPassword(password);

  const created = await mutate((store) => {
    if (findUserByUsername(username, store)) return null;
    const user = newUser(username, displayName, passHash);
    store.users[user.id] = user;
    return { user, token: createSession(store, user.id) };
  });
  if (!created) return apiError("That username is taken.", 409);

  const store = await cookies();
  store.set(SESSION_COOKIE, created.token, sessionCookieOptions());

  return json({ ok: true, token: created.token, user: publicUser(created.user) }, { status: 201 });
}
