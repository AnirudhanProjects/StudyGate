import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db, dbReady, clubTotal, clubWeekly, weeklyCount } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { CODE_RE, normalizeCode } from "@/lib/api";
import CopyButton from "../../../components/CopyButton";
import ClubMembership from "../../../components/ClubMembership";
import {
  Avatar,
  Label,
  StatCell,
  StatGrid,
  UserLink,
  joinedDate,
} from "../../../components/hub";

export const dynamic = "force-dynamic";

function clubFor(rawCode: string) {
  const code = normalizeCode(rawCode);
  return CODE_RE.test(code) ? db().clubs[code] : undefined;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  await dbReady();
  const club = clubFor((await params).code);
  return { title: club ? `${club.name} · Study Gate club` : "Club · Study Gate" };
}

export default async function ClubPage({ params }: { params: Promise<{ code: string }> }) {
  await dbReady();
  const club = clubFor((await params).code);
  if (!club) notFound();

  const me = await currentUser();
  const users = db().users;
  const members = club.memberIds
    .map((id) => users[id])
    .filter((u) => !!u)
    .sort((a, b) => b.stats.questionsAnswered - a.stats.questionsAnswered);

  return (
    <div>
      <div className="flex flex-col gap-8 pt-16 pb-10 md:flex-row md:items-end md:justify-between md:pt-20">
        <div>
          <Label>Study club · founded {joinedDate(club.createdAt)}</Label>
          <h1 className="font-display mt-5 break-words text-4xl leading-[1.02] font-semibold tracking-tight md:text-6xl">
            {club.name}
          </h1>
          {club.description && (
            <p className="mt-4 max-w-2xl break-words text-lg leading-relaxed text-muted">{club.description}</p>
          )}
        </div>
        <ClubMembership
          code={club.id}
          member={!!me && me.clubId === club.id}
          signedIn={!!me}
        />
      </div>

      <StatGrid cols={4}>
        <StatCell value={clubTotal(club).toLocaleString()} label="Questions answered" accent />
        <StatCell value={clubWeekly(club).toLocaleString()} label="This week" />
        <StatCell value={members.length} label="Members" />
        <div className="flex flex-col justify-between bg-surface p-6">
          <div className="font-display text-3xl font-semibold tracking-[0.1em] md:text-4xl">
            {club.id}
          </div>
          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-widest text-faint">
              Join code
            </span>
            <CopyButton
              text={club.id}
              label="Copy"
              copiedLabel="✓"
              className="rounded-full border border-line px-3 py-1 font-mono text-[10px] uppercase tracking-widest text-muted hover:border-accent hover:text-accent"
            />
          </div>
        </div>
      </StatGrid>

      {/* member board */}
      <section className="mt-14">
        <Label>Member standings</Label>
        <div className="mt-6 overflow-hidden rounded-xl border border-line">
          <div className="grid grid-cols-[3rem_1fr_auto] items-center gap-4 border-b border-line bg-surface px-6 py-3 font-mono text-[10px] uppercase tracking-widest text-faint md:grid-cols-[3rem_1fr_6rem_7rem_8rem]">
            <span>#</span>
            <span>Member</span>
            <span className="hidden text-right md:block">Streak</span>
            <span className="hidden text-right md:block">This week</span>
            <span className="text-right">Answered</span>
          </div>
          <ol>
            {members.map((u, i) => (
              <li
                key={u.id}
                className={`grid grid-cols-[3rem_1fr_auto] items-center gap-4 border-b border-line px-6 py-4 last:border-b-0 md:grid-cols-[3rem_1fr_6rem_7rem_8rem] ${
                  me?.id === u.id ? "bg-accent/[0.06]" : ""
                }`}
              >
                <span
                  className={`font-display text-2xl font-semibold tabular-nums ${
                    i === 0 ? "italic text-accent" : "text-faint"
                  }`}
                >
                  {i + 1}
                </span>
                <div className="flex min-w-0 items-center gap-3.5">
                  <Avatar name={u.displayName} size="sm" />
                  <div className="min-w-0 truncate">
                    <UserLink username={u.username} displayName={u.displayName} />
                    {u.id === club.ownerId && (
                      <span className="ml-2 rounded-full border border-line px-2 py-0.5 font-mono text-[9px] uppercase tracking-widest text-faint">
                        Founder
                      </span>
                    )}
                  </div>
                </div>
                <span className="hidden text-right font-mono text-sm text-muted tabular-nums md:block">
                  {u.stats.streak}d
                </span>
                <span className="hidden text-right font-mono text-sm text-muted tabular-nums md:block">
                  {weeklyCount(u).toLocaleString()}
                </span>
                <span className="font-display text-right text-xl font-semibold tabular-nums">
                  {u.stats.questionsAnswered.toLocaleString()}
                </span>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </div>
  );
}
