import type { Metadata } from "next";
import Link from "next/link";
import { db, dbReady, publicDeck } from "@/lib/db";
import { EmptyState, PageHero } from "../../components/hub";

export const metadata: Metadata = { title: "Shared decks · Study Gate" };
export const dynamic = "force-dynamic";

export default async function DecksPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  await dbReady();
  const { q: rawQ = "" } = await searchParams;
  const q = (Array.isArray(rawQ) ? rawQ[0] || "" : rawQ).slice(0, 80);
  const query = q.trim().toLowerCase();

  let decks = Object.values(db().decks);
  if (query) {
    decks = decks.filter(
      (d) =>
        d.name.toLowerCase().includes(query) ||
        d.subject.toLowerCase().includes(query) ||
        d.description.toLowerCase().includes(query)
    );
  }
  const rows = decks
    .sort((a, b) => b.downloads - a.downloads || b.createdAt - a.createdAt)
    .slice(0, 60)
    .map((d) => publicDeck(d));

  return (
    <div>
      <PageHero
        label="The deck library"
        title={
          <>
            Study what others
            <br />
            <span className="italic text-accent">already distilled.</span>
          </>
        }
        sub="Decks published straight from the extension. Import any of them with its code, in Study Gate options → Community → Import a shared deck."
      />

      <form action="/decks" className="mb-10 flex max-w-lg gap-3">
        <input
          type="search"
          name="q"
          aria-label="Search shared decks"
          defaultValue={q}
          maxLength={80}
          placeholder="Search by name or subject, try “biology”"
          className="w-full rounded-full border border-line bg-raise px-5 py-3 text-[15px] text-fg placeholder:text-faint focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
        />
        <button
          type="submit"
          className="rounded-full border border-line px-6 py-3 font-medium text-fg transition-colors hover:border-accent hover:text-accent"
        >
          Search
        </button>
      </form>

      {rows.length === 0 ? (
        <EmptyState>
          <p className="font-display text-2xl text-fg">
            {query ? `Nothing matches “${q}”.` : "No decks published yet."}
          </p>
          <p className="mx-auto mt-3 max-w-md">
            Generate a deck in the extension, then hit <b className="text-fg">Share</b> next to it,
            and it&apos;ll show up here with an import code.
          </p>
        </EmptyState>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {rows.map((d) => (
            <Link
              key={d.code}
              href={`/decks/${d.code}`}
              className="group flex flex-col rounded-xl border border-line bg-surface p-6 transition-colors hover:border-accent/60"
            >
              <div className="flex items-start justify-between gap-3">
                <h2 className="font-display min-w-0 break-words text-2xl leading-snug font-semibold transition-colors group-hover:text-accent">
                  {d.name}
                </h2>
                <span className="mt-1 shrink-0 rounded border border-line px-2 py-1 font-mono text-[10px] tracking-widest text-faint">
                  {d.code}
                </span>
              </div>
              {d.description && (
                <p className="mt-3 line-clamp-2 break-words text-sm leading-relaxed text-muted">
                  {d.description}
                </p>
              )}
              <div className="mt-auto pt-5 font-mono text-[11px] uppercase tracking-widest text-faint">
                {d.cardCount} cards · {d.downloads} imports
                {d.owner ? (
                  <>
                    {" · by "}
                    <span className="text-muted">@{d.owner.username}</span>
                  </>
                ) : null}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
