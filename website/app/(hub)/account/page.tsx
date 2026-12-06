import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { db, rankOf, weeklyCount } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import AccountForm from "../../components/AccountForm";
import CopyButton from "../../components/CopyButton";
import { Label, PageHero, StatCell, StatGrid, minutesOf } from "../../components/hub";

export const metadata: Metadata = { title: "Your account · Study Gate" };
export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const user = await currentUser();
  if (!user) redirect("/login");

  const club = user.clubId ? db().clubs[user.clubId] : null;
  const decks = Object.values(db().decks).filter((d) => d.ownerId === user.id);
  const synced = user.lastSyncAt !== null;

  return (
    <div>
      <PageHero
        label={`Signed in as @${user.username}`}
        title={
          <>
            Hey, {user.displayName.split(" ")[0]}
            <span className="text-accent">.</span>
          </>
        }
        sub={
          synced ? (
            <>
              Last synced from the extension{" "}
              {new Date(user.lastSyncAt as number).toLocaleString()} · global rank{" "}
              <b className="text-fg">#{rankOf(user.id)}</b>
            </>
          ) : (
            "Your account is live. Connect the extension below and your stats will start counting."
          )
        }
      />

      <StatGrid cols={4}>
        <StatCell
          value={user.stats.questionsAnswered.toLocaleString()}
          label="Questions answered"
          accent
        />
        <StatCell value={weeklyCount(user).toLocaleString()} label="This week" />
        <StatCell value={`${user.stats.streak}d`} label="Streak" />
        <StatCell value={minutesOf(user.stats.studySeconds)} label="Minutes reclaimed" />
      </StatGrid>

      <div className="mt-14 grid grid-cols-1 gap-10 lg:grid-cols-2">
        {/* profile settings */}
        <section>
          <Label>Profile</Label>
          <p className="mt-3 mb-6 text-sm leading-relaxed text-muted">
            Public at{" "}
            <Link href={`/u/${user.username}`} className="text-accent underline underline-offset-4">
              /u/{user.username}
            </Link>
            , ready to share anywhere.
          </p>
          <AccountForm
            username={user.username}
            initialDisplayName={user.displayName}
            initialBio={user.bio}
          />
        </section>

        {/* connections */}
        <section className="space-y-6">
          <div className="rounded-xl border border-line bg-surface p-7">
            <Label>Connect the extension</Label>
            <ol className="mt-4 space-y-2.5 text-[15px] leading-relaxed text-muted">
              <li>
                <span className="font-mono text-[11px] text-faint">01 · </span>
                Open Study Gate → <b className="font-medium text-fg">Manage decks &amp; analytics</b>.
              </li>
              <li>
                <span className="font-mono text-[11px] text-faint">02 · </span>
                In <b className="font-medium text-fg">Community</b>, sign in as{" "}
                <span className="font-mono text-sm text-accent">@{user.username}</span>.
              </li>
              <li>
                <span className="font-mono text-[11px] text-faint">03 · </span>
                Done. Every gated review now counts toward your rank
                {club ? " and your club" : ""}.
              </li>
            </ol>
          </div>

          <div className="rounded-xl border border-line bg-surface p-7">
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <Label>Your club</Label>
                {club ? (
                  <p className="mt-3">
                    <Link
                      href={`/clubs/${club.id}`}
                      className="font-display break-words text-xl font-semibold hover:text-accent"
                    >
                      {club.name}
                    </Link>
                    <span className="ml-3 font-mono text-[11px] uppercase tracking-widest text-faint">
                      code {club.id}
                    </span>
                  </p>
                ) : (
                  <p className="mt-3 text-muted">
                    None yet.{" "}
                    <Link href="/clubs" className="text-accent underline underline-offset-4">
                      start or join one
                    </Link>
                    .
                  </p>
                )}
              </div>
              {club && <CopyButton text={club.id} label="Copy code" />}
            </div>
          </div>

          <div className="rounded-xl border border-line bg-surface p-7">
            <Label>Your published decks</Label>
            {decks.length === 0 ? (
              <p className="mt-3 text-muted">
                None yet. Hit <b className="font-medium text-fg">Share</b> next to any deck in the
                extension.
              </p>
            ) : (
              <ul className="mt-4 space-y-2">
                {decks.map((d) => (
                  <li key={d.id} className="flex items-baseline justify-between gap-4">
                    <Link href={`/decks/${d.id}`} className="min-w-0 break-words font-medium hover:text-accent">
                      {d.name}
                    </Link>
                    <span className="shrink-0 font-mono text-[11px] uppercase tracking-widest text-faint">
                      {d.cards.length} cards · {d.downloads} imports
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
