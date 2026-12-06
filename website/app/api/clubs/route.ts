import { db, dbReady, mutate, uniqueCode, clubTotal, clubWeekly, type Club } from "@/lib/db";
import { getAuth } from "@/lib/auth";
import { json, apiError, tooMany, preflight, readJson, cleanText } from "@/lib/api";
import { rateLimit } from "@/lib/ratelimit";

export async function OPTIONS() {
  return preflight();
}

/** Club directory, ranked by total questions answered. */
export async function GET() {
  await dbReady();
  const clubs = Object.values(db().clubs)
    .map((c) => ({
      code: c.id,
      name: c.name,
      description: c.description,
      members: c.memberIds.length,
      total: clubTotal(c),
      weekly: clubWeekly(c),
      createdAt: c.createdAt,
    }))
    .sort((a, b) => b.total - a.total || b.members - a.members);
  return json({ ok: true, clubs: clubs.slice(0, 60) });
}

/** Create a club. The creator joins it automatically. */
export async function POST(req: Request) {
  const auth = await getAuth(req);
  if (!auth) return apiError("Sign in to create a club.", 401);

  const wait = await rateLimit(`clubmake:${auth.user.id}`, 5, 60 * 60 * 1000);
  if (wait) return tooMany(wait);

  const body = await readJson<{ name?: string; description?: string }>(req);
  if (!body) return apiError("Invalid request body");
  const name = cleanText(body.name, 48);
  if (name.length < 3) return apiError("Club name must be at least 3 characters.");

  const description = cleanText(body.description, 200);

  const club = await mutate((store) => {
    const user = store.users[auth.user.id];
    if (!user || (user.clubId && store.clubs[user.clubId])) return null;
    const created: Club = {
      id: uniqueCode(store.clubs),
      name,
      description,
      ownerId: user.id,
      memberIds: [user.id],
      createdAt: Date.now(),
    };
    store.clubs[created.id] = created;
    user.clubId = created.id;
    return created;
  });
  if (!club) return apiError("Leave your current club before creating a new one.", 409);

  return json({ ok: true, club: { code: club.id, name: club.name } }, { status: 201 });
}
