import { type NextRequest } from "next/server";
import { db, dbReady, mutate, uniqueCode, publicDeck, type Card, type Deck } from "@/lib/db";
import { getAuth } from "@/lib/auth";
import { json, apiError, tooMany, preflight, readJson, cleanText } from "@/lib/api";
import { rateLimit } from "@/lib/ratelimit";

export async function OPTIONS() {
  return preflight();
}

/** Browse published decks (optionally filtered by ?q=). */
export async function GET(req: NextRequest) {
  await dbReady();
  const q = (req.nextUrl.searchParams.get("q") || "").trim().toLowerCase();
  let decks = Object.values(db().decks);
  if (q) {
    decks = decks.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.subject.toLowerCase().includes(q) ||
        d.description.toLowerCase().includes(q)
    );
  }
  decks.sort((a, b) => b.downloads - a.downloads || b.createdAt - a.createdAt);
  return json({ ok: true, decks: decks.slice(0, 60).map((d) => publicDeck(d)) });
}

/** Publish a deck. Body: { name, description?, subject?, cards: [{q,a,o}] } */
export async function POST(req: Request) {
  const auth = await getAuth(req);
  if (!auth) return apiError("Sign in to share decks.", 401);

  const wait = await rateLimit(`deckpub:${auth.user.id}`, 10, 10 * 60 * 1000);
  if (wait) return tooMany(wait);

  // Decks are the largest legit payload (300 cards), so allow 1 MB, no more.
  const body = await readJson<{
    name?: string;
    description?: string;
    subject?: string;
    cards?: unknown;
  }>(req, 1024 * 1024);
  if (!body) return apiError("Invalid request body");

  const name = cleanText(body.name, 60);
  if (!name) return apiError("The deck needs a name.");
  if (!Array.isArray(body.cards) || body.cards.length === 0)
    return apiError("The deck has no cards.");

  const cards: Card[] = (body.cards as Record<string, unknown>[])
    .filter((c) => c && c.q && c.a)
    .slice(0, 300)
    .map((c) => ({
      q: cleanText(c.q, 500),
      a: cleanText(c.a, 500),
      o: Array.isArray(c.o) ? c.o.slice(0, 3).map((x) => cleanText(x, 500)).filter(Boolean) : [],
    }));
  if (!cards.length) return apiError("No usable cards in that deck.");

  const description = cleanText(body.description, 240);
  const subject = cleanText(body.subject, 40);

  const published = await mutate((store) => {
    if (!store.users[auth.user.id]) return null;
    const deck: Deck = {
      id: uniqueCode(store.decks),
      name,
      description,
      subject,
      cards,
      ownerId: auth.user.id,
      downloads: 0,
      createdAt: Date.now(),
    };
    store.decks[deck.id] = deck;
    return publicDeck(deck, false, store);
  });
  if (!published) return apiError("Not signed in.", 401);

  return json({ ok: true, deck: published }, { status: 201 });
}
