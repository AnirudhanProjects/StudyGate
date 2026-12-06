import { cookies } from "next/headers";
import { db, mutate, publicUser, rankOf } from "@/lib/db";
import { getAuth, SESSION_COOKIE } from "@/lib/auth";
import { json, apiError, tooMany, preflight, readJson, cleanText } from "@/lib/api";
import { rateLimit } from "@/lib/ratelimit";

export async function OPTIONS() {
  return preflight();
}

export async function GET(req: Request) {
  const auth = await getAuth(req);
  if (!auth) return apiError("Not signed in.", 401);
  const { user } = auth;
  const club = user.clubId ? db().clubs[user.clubId] : null;
  return json({
    ok: true,
    user: publicUser(user),
    rank: rankOf(user.id),
    club: club ? { code: club.id, name: club.name } : null,
  });
}

/** Update own profile (display name / bio). */
export async function POST(req: Request) {
  const auth = await getAuth(req);
  if (!auth) return apiError("Not signed in.", 401);

  const wait = await rateLimit(`profile:${auth.user.id}`, 30, 10 * 60 * 1000);
  if (wait) return tooMany(wait);

  const body = await readJson<{ displayName?: string; bio?: string }>(req);
  if (!body) return apiError("Invalid request body");

  const name = body.displayName !== undefined ? cleanText(body.displayName, 40) : "";
  const bio = body.bio !== undefined ? cleanText(body.bio, 200) : undefined;

  const updated = await mutate((store) => {
    const user = store.users[auth.user.id];
    if (!user) return null;
    if (name) user.displayName = name;
    if (bio !== undefined) user.bio = bio;
    return publicUser(user);
  });
  if (!updated) return apiError("Not signed in.", 401);
  return json({ ok: true, user: updated });
}

/**
 * Delete the account and everything server-side that belongs to it: published
 * decks, club membership (ownership passes on / empty clubs dissolve), every
 * session, and the user record itself. Self-serve, the privacy policy
 * promises this. The caller must confirm with their own username.
 */
export async function DELETE(req: Request) {
  const auth = await getAuth(req);
  if (!auth) return apiError("Not signed in.", 401);

  const wait = await rateLimit(`acctdel:${auth.user.id}`, 3, 60 * 60 * 1000);
  if (wait) return tooMany(wait);

  const body = await readJson<{ confirm?: string }>(req);
  if (!body || cleanText(body.confirm, 40).toLowerCase() !== auth.user.username)
    return apiError("Type your username to confirm deletion.");

  await mutate((store) => {
    const user = store.users[auth.user.id];
    if (!user) return;

    // Published decks go with the account.
    for (const deck of Object.values(store.decks)) {
      if (deck.ownerId === user.id) delete store.decks[deck.id];
    }

    // Leave the club; hand off ownership or dissolve an emptied club.
    if (user.clubId) {
      const club = store.clubs[user.clubId];
      if (club) {
        club.memberIds = club.memberIds.filter((id) => id !== user.id);
        if (club.memberIds.length === 0) delete store.clubs[club.id];
        else if (club.ownerId === user.id) club.ownerId = club.memberIds[0];
      }
    }

    // Revoke every session (web + extension), then the record itself.
    for (const [key, sess] of Object.entries(store.sessions)) {
      if (sess.userId === user.id) delete store.sessions[key];
    }
    delete store.users[user.id];
  });

  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
  return json({ ok: true });
}
