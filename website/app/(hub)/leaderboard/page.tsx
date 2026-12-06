import type { Metadata } from "next";
import Link from "next/link";
import { dbReady, leaderboard } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { Avatar, EmptyState, PageHero, UserLink } from "../../components/hub";

export const metadata: Metadata = { title: "Global leaderboard · Study Gate" };
export const dynamic = "force-dynamic";

export default async function LeaderboardPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string }>;
}) {
  await dbReady();
  const { range: r } = await searchParams;
  const range = r === "week" ? ("week" as const) : ("all" as const);
  const rows = leaderboard(range, 100);
  const me = await currentUser();

  return (
    <div>
      <PageHero
        label="The global board"
        title={
          <>
            Every question answered,
            <br />
            <span className="italic text-accent">counted.</span>
          </>
        }
        sub="Ranked by review questions answered through the gate. Study more, climb higher. Your rank updates every time the extension syncs."
      />

      {/* range toggle */}
      <div className="mb-8 inline-flex rounded-full border border-line bg-surface p-1">
        {(
          [
            ["all", "All-time"],
            ["week", "This week"],
          ] as const
        ).map(([key, label]) => (
          <Link
            key={key}
            href={key === "all" ? "/leaderboard" : "/leaderboard?range=week"}
            className={`rounded-full px-5 py-2 text-sm font-medium transition-colors ${
              range === key ? "bg-accent text-ink" : "text-muted hover:text-fg"
            }`}
          >
            {label}
          </Link>
        ))}
      </div>

      {rows.length === 0 ? (
        <EmptyState>
          <p className="font-display text-2xl text-fg">The board is empty.</p>
          <p className="mx-auto mt-3 max-w-md">
            Be the first name on it.{" "}
            <Link href="/signup" className="text-accent underline underline-offset-4">
              create an account
            </Link>
            , sign in inside the extension, and answer your first gate.
          </p>
        </EmptyState>
      ) : (
        <div className="overflow-hidden rounded-xl border border-line">
          <div className="grid grid-cols-[3.5rem_1fr_auto] items-center gap-4 border-b border-line bg-surface px-6 py-3 font-mono text-[10px] uppercase tracking-widest text-faint md:grid-cols-[3.5rem_1fr_6rem_6rem_8rem]">
            <span>Rank</span>
            <span>Student</span>
            <span className="hidden text-right md:block">Streak</span>
            <span className="hidden text-right md:block">Mastered</span>
            <span className="text-right">{range === "week" ? "This week" : "Answered"}</span>
          </div>
          <ol>
            {rows.map(({ user, score, rank }) => {
              const isMe = me?.id === user.id;
              const top3 = rank <= 3;
              return (
                <li
                  key={user.id}
                  className={`grid grid-cols-[3.5rem_1fr_auto] items-center gap-4 border-b border-line px-6 py-4 last:border-b-0 md:grid-cols-[3.5rem_1fr_6rem_6rem_8rem] ${
                    isMe ? "bg-accent/[0.06]" : "bg-ink"
                  }`}
                >
                  <span
                    className={`font-display text-2xl font-semibold tabular-nums ${
                      top3 ? "italic text-accent" : "text-faint"
                    }`}
                  >
                    {rank}
                  </span>
                  <div className="flex min-w-0 items-center gap-3.5">
                    <Avatar name={user.displayName} size="sm" />
                    <div className="min-w-0 truncate">
                      <UserLink username={user.username} displayName={user.displayName} />
                      {isMe && (
                        <span className="ml-2 rounded-full border border-accent/40 px-2 py-0.5 font-mono text-[9px] uppercase tracking-widest text-accent">
                          You
                        </span>
                      )}
                    </div>
                  </div>
                  <span className="hidden text-right font-mono text-sm text-muted tabular-nums md:block">
                    {user.stats.streak}d
                  </span>
                  <span className="hidden text-right font-mono text-sm text-muted tabular-nums md:block">
                    {user.stats.cardsMastered}
                  </span>
                  <span className="font-display text-right text-xl font-semibold tabular-nums">
                    {score.toLocaleString()}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      )}

      {!me && rows.length > 0 && (
        <p className="mt-8 text-center text-muted">
          Want your name here?{" "}
          <Link href="/signup" className="text-accent underline underline-offset-4">
            Create an account
          </Link>{" "}
          and sign in from the extension.
        </p>
      )}
    </div>
  );
}
