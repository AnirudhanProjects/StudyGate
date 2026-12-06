import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db, dbReady } from "@/lib/db";
import { CODE_RE, normalizeCode } from "@/lib/api";
import CopyButton from "../../../components/CopyButton";
import { Label, joinedDate } from "../../../components/hub";

export const dynamic = "force-dynamic";

function deckFor(rawCode: string) {
  const code = normalizeCode(rawCode);
  return CODE_RE.test(code) ? db().decks[code] : undefined;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  await dbReady();
  const deck = deckFor((await params).code);
  return { title: deck ? `${deck.name} · Study Gate deck` : "Deck · Study Gate" };
}

const PREVIEW_COUNT = 8;

export default async function DeckPage({ params }: { params: Promise<{ code: string }> }) {
  await dbReady();
  const deck = deckFor((await params).code);
  if (!deck) notFound();

  const owner = db().users[deck.ownerId];
  const preview = deck.cards.slice(0, PREVIEW_COUNT);

  return (
    <div>
      <div className="pt-16 pb-10 md:pt-20">
        <Label>
          Shared deck · {joinedDate(deck.createdAt)}
          {deck.subject ? ` · ${deck.subject}` : ""}
        </Label>
        <h1 className="font-display mt-5 max-w-3xl break-words text-4xl leading-[1.05] font-semibold tracking-tight md:text-6xl">
          {deck.name}
        </h1>
        {deck.description && (
          <p className="mt-5 max-w-2xl break-words text-lg leading-relaxed text-muted">{deck.description}</p>
        )}
        <p className="mt-4 font-mono text-[11px] uppercase tracking-widest text-faint">
          {deck.cards.length} cards · {deck.downloads} imports
          {owner ? (
            <>
              {" · by "}
              <Link href={`/u/${owner.username}`} className="text-muted hover:text-accent">
                @{owner.username}
              </Link>
            </>
          ) : null}
        </p>
      </div>

      {/* import panel */}
      <div className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-line bg-line md:grid-cols-[auto_1fr]">
        <div className="flex flex-col items-start justify-center gap-3 bg-surface p-8">
          <Label>Import code</Label>
          <div className="font-display text-5xl font-semibold tracking-[0.12em] text-accent">
            {deck.id}
          </div>
          <CopyButton text={deck.id} label="Copy code" />
        </div>
        <div className="bg-surface p-8">
          <Label>How to import</Label>
          <ol className="mt-4 space-y-2.5 leading-relaxed text-muted">
            <li>
              <span className="font-mono text-[11px] text-faint">01 · </span>
              Open the Study Gate extension →{" "}
              <b className="font-medium text-fg">Manage decks &amp; analytics</b>.
            </li>
            <li>
              <span className="font-mono text-[11px] text-faint">02 · </span>
              Scroll to <b className="font-medium text-fg">Community</b> → “Import a shared deck”.
            </li>
            <li>
              <span className="font-mono text-[11px] text-faint">03 · </span>
              Paste the code. The cards join your rotation, scheduled from day one.
            </li>
          </ol>
        </div>
      </div>

      {/* card preview */}
      <section className="mt-14">
        <Label>Card preview</Label>
        <div className="mt-6 space-y-3">
          {preview.map((c, i) => (
            <details
              key={i}
              className="group rounded-xl border border-line bg-surface transition-colors open:border-accent/40"
            >
              <summary className="flex cursor-pointer list-none items-baseline gap-4 px-6 py-4 [&::-webkit-details-marker]:hidden">
                <span className="font-mono text-[11px] text-faint">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="min-w-0 break-words font-medium leading-relaxed">{c.q}</span>
                <span className="ml-auto shrink-0 font-mono text-[10px] uppercase tracking-widest text-faint group-open:hidden">
                  Reveal
                </span>
              </summary>
              <p className="break-words border-t border-line px-6 py-4 pl-[3.4rem] leading-relaxed text-accent-2">
                {c.a}
              </p>
            </details>
          ))}
        </div>
        {deck.cards.length > PREVIEW_COUNT && (
          <p className="mt-5 font-mono text-[11px] uppercase tracking-widest text-faint">
            + {deck.cards.length - PREVIEW_COUNT} more after import
          </p>
        )}
      </section>
    </div>
  );
}
