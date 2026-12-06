import { db, dbReady, mutate, publicDeck } from "@/lib/db";
import { json, apiError, tooMany, preflight, CODE_RE, normalizeCode } from "@/lib/api";
import { rateLimit, clientIp } from "@/lib/ratelimit";

export async function OPTIONS() {
  return preflight();
}

/** The extension pulls a shared deck's cards; counts as a download. */
export async function POST(req: Request, { params }: { params: Promise<{ code: string }> }) {
  // Also throttles download-count inflation for whoever tops the library.
  const wait = await rateLimit(`import:${clientIp(req)}`, 30, 60 * 1000);
  if (wait) return tooMany(wait);
  await dbReady();

  const code = normalizeCode((await params).code);
  if (!CODE_RE.test(code)) return apiError("No deck with that code.", 404);
  if (!db().decks[code]) return apiError("No deck with that code.", 404);
  const deck = await mutate((store) => {
    const found = store.decks[code];
    if (!found) return null;
    found.downloads += 1;
    return publicDeck(found, true, store);
  });
  if (!deck) return apiError("No deck with that code.", 404);
  return json({ ok: true, deck });
}
