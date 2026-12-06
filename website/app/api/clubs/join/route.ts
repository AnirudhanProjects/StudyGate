import { mutate } from "@/lib/db";
import { getAuth } from "@/lib/auth";
import { json, apiError, tooMany, preflight, readJson, CODE_RE, normalizeCode } from "@/lib/api";
import { rateLimit } from "@/lib/ratelimit";

export async function OPTIONS() {
  return preflight();
}

/** Join a club by its code. Leaves the previous club if any. */
export async function POST(req: Request) {
  const auth = await getAuth(req);
  if (!auth) return apiError("Sign in to join a club.", 401);

  const wait = await rateLimit(`clubjoin:${auth.user.id}`, 20, 10 * 60 * 1000);
  if (wait) return tooMany(wait);

  const body = await readJson<{ code?: string }>(req);
  if (!body) return apiError("Invalid request body");

  const code = normalizeCode(body.code);
  if (!CODE_RE.test(code)) return apiError("No club with that code.", 404);

  const joined = await mutate((store) => {
    const club = store.clubs[code];
    const user = store.users[auth.user.id];
    if (!club || !user) return null;
    if (user.clubId && user.clubId !== club.id) {
      const old = store.clubs[user.clubId];
      if (old) {
        old.memberIds = old.memberIds.filter((id) => id !== user.id);
        if (old.memberIds.length === 0) delete store.clubs[old.id];
        else if (old.ownerId === user.id) old.ownerId = old.memberIds[0];
      }
    }
    if (!club.memberIds.includes(user.id)) club.memberIds.push(user.id);
    user.clubId = club.id;
    return { code: club.id, name: club.name };
  });
  if (!joined) return apiError("No club with that code.", 404);

  return json({ ok: true, club: joined });
}
