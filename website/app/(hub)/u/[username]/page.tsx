import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db, dbReady, findUserByUsername, weeklyCount, rankOf, publicDeck } from "@/lib/db";
import CopyButton from "../../../components/CopyButton";
import {
  Avatar,
  Label,
  StatCell,
  StatGrid,
  accuracyOf,
  joinedDate,
  minutesOf,
} from "../../../components/hub";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ username: string }>;
}): Promise<Metadata> {
  await dbReady();
  const { username } = await params;
  const user = findUserByUsername(username);
  if (!user) return { title: "Profile · Study Gate" };
  return {
    title: `${user.displayName} · Study Gate`,
    description: `${user.stats.questionsAnswered.toLocaleString()} questions answered · ${user.stats.streak}-day streak on Study Gate.`,
  };
}

export default async function ProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  await dbReady();
  const { username } = await params;
  const user = findUserByUsername(username);
  if (!user) notFound();

  const club = user.clubId ? db().clubs[user.clubId] : null;
  const decks = Object.values(db().decks)
    .filter((d) => d.ownerId === user.id)
    .sort((a, b) => b.downloads - a.downloads)
    .map((d) => publicDeck(d));
  const rank = rankOf(user.id);

  return (
    <div>
      {/* hero */}
      <div className="flex flex-col gap-8 pt-16 pb-12 md:flex-row md:items-end md:justify-between md:pt-20">
        <div className="flex min-w-0 items-center gap-6">
          <Avatar name={user.displayName} size="lg" />
          <div className="min-w-0">
            <Label>
              Joined {joinedDate(user.createdAt)}
              {club ? (
                <>
                  {" · "}
                  <Link href={`/clubs/${club.id}`} className="break-all text-accent hover:underline">
                    {club.name}
                  </Link>
                </>
              ) : null}
            </Label>
            <h1 className="font-display mt-3 break-words text-4xl font-semibold tracking-tight md:text-6xl">
              {user.displayName}
            </h1>
            <p className="mt-2 font-mono text-sm text-muted">@{user.username}</p>
          </div>
        </div>
        <CopyButton label="Share profile" copiedLabel="Link copied ✓" />
      </div>

      {user.bio && <p className="mb-10 max-w-2xl break-words text-lg leading-relaxed text-muted">{user.bio}</p>}

      {/* stats */}
      <StatGrid cols={3}>
        <StatCell
          value={user.stats.questionsAnswered.toLocaleString()}
          label="Questions answered"
          accent
        />
        <StatCell value={`#${rank}`} label="Global rank" />
        <StatCell value={`${user.stats.streak}d`} label="Current streak" />
        <StatCell value={minutesOf(user.stats.studySeconds)} label="Minutes reclaimed" />
        <StatCell value={user.stats.cardsMastered.toLocaleString()} label="Cards mastered" />
        <StatCell
          value={accuracyOf(user.stats.correctAnswers, user.stats.wrongAnswers)}
          label="Recall accuracy"
        />
      </StatGrid>

      <p className="mt-4 font-mono text-[11px] uppercase tracking-widest text-faint">
        {weeklyCount(user).toLocaleString()} answered in the last 7 days
      </p>

      {/* published decks */}
      <section className="mt-16 border-t border-line pt-10">
        <Label>Published decks</Label>
        {decks.length === 0 ? (
          <p className="mt-5 text-muted">Nothing shared yet.</p>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
            {decks.map((d) => (
              <Link
                key={d.code}
                href={`/decks/${d.code}`}
                className="group rounded-xl border border-line bg-surface p-6 transition-colors hover:border-accent/60"
              >
                <div className="flex items-baseline justify-between gap-4">
                  <h3 className="font-display min-w-0 break-words text-xl font-semibold transition-colors group-hover:text-accent">
                    {d.name}
                  </h3>
                  <span className="font-mono text-[10px] uppercase tracking-widest text-faint">
                    {d.code}
                  </span>
                </div>
                <p className="mt-3 font-mono text-[11px] uppercase tracking-widest text-faint">
                  {d.cardCount} cards · {d.downloads} imports
                  {d.subject ? ` · ${d.subject}` : ""}
                </p>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
