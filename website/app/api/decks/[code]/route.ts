import { db, dbReady, mutate, publicDeck } from "@/lib/db";
import { getAuth } from "@/lib/auth";
import { json, apiError, preflight, CODE_RE, normalizeCode } from "@/lib/api";

export async function OPTIONS() {
  return preflight();
}

export async function GET(_req: Request, { params }: { params: Promise<{ code: string }> }) {
  await dbReady();
  const code = normalizeCode((await params).code);
  if (!CODE_RE.test(code)) return apiError("Deck not found.", 404);
  const deck = db().decks[code];
  if (!deck) return apiError("Deck not found.", 404);
  return json({ ok: true, deck: publicDeck(deck, true) });
}

/** Owner can unpublish their deck. */
export async function DELETE(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const code = normalizeCode((await params).code);
  const auth = await getAuth(req);
  if (!auth) return apiError("Not signed in.", 401);
  if (!CODE_RE.test(code)) return apiError("Deck not found.", 404);
  const outcome = await mutate((store) => {
    const deck = store.decks[code];
    if (!deck) return 404;
    if (deck.ownerId !== auth.user.id) return 403;
    delete store.decks[deck.id];
    return 200;
  });
  if (outcome === 404) return apiError("Deck not found.", 404);
  if (outcome === 403) return apiError("Only the owner can remove a deck.", 403);
  return json({ ok: true });
}
