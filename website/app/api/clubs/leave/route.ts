import { mutate } from "@/lib/db";
import { getAuth } from "@/lib/auth";
import { json, apiError, preflight } from "@/lib/api";

export async function OPTIONS() {
  return preflight();
}

/** Leave the current club. Empty clubs are cleaned up. */
export async function POST(req: Request) {
  const auth = await getAuth(req);
  if (!auth) return apiError("Not signed in.", 401);
  if (!auth.user.clubId) return json({ ok: true });

  await mutate((store) => {
    const user = store.users[auth.user.id];
    if (!user || !user.clubId) return;
    const club = store.clubs[user.clubId];
    if (club) {
      club.memberIds = club.memberIds.filter((id) => id !== user.id);
      if (club.memberIds.length === 0) delete store.clubs[club.id];
      else if (club.ownerId === user.id) club.ownerId = club.memberIds[0];
    }
    user.clubId = null;
  });
  return json({ ok: true });
}
