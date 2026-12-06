import type { Metadata } from "next";
import Link from "next/link";
import { db, dbReady, clubTotal, clubWeekly } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import ClubActions from "../../components/ClubActions";
import { EmptyState, PageHero } from "../../components/hub";

export const metadata: Metadata = { title: "Study clubs · Study Gate" };
export const dynamic = "force-dynamic";

export default async function ClubsPage() {
  await dbReady();
  const me = await currentUser();
  const clubs = Object.values(db().clubs)
    .map((c) => ({
      code: c.id,
      name: c.name,
      description: c.description,
      members: c.memberIds.length,
      total: clubTotal(c),
      weekly: clubWeekly(c),
    }))
    .sort((a, b) => b.total - a.total || b.members - a.members)
    .slice(0, 60);

  return (
    <div>
      <PageHero
        label="Study clubs"
        title={
          <>
            Peer pressure,
            <br />
            <span className="italic text-accent">pointed at studying.</span>
          </>
        }
        sub="A club is a shared scoreboard: every member's answered questions roll up into one total. Start one for your class, share the code, and let the competition do the rest."
      />

      {me ? (
        <div className="mb-12">
          <ClubActions />
        </div>
      ) : (
        <p className="mb-12 rounded-xl border border-line bg-surface px-6 py-5 text-muted">
          <Link href="/signup" className="text-accent underline underline-offset-4">
            Create an account
          </Link>{" "}
          to start or join a club.
        </p>
      )}

      {clubs.length === 0 ? (
        <EmptyState>
          <p className="font-display text-2xl text-fg">No clubs yet.</p>
          <p className="mx-auto mt-3 max-w-md">
            Be the founder of the first one. Your join code will be ready to share in seconds.
          </p>
        </EmptyState>
      ) : (
        <div className="overflow-hidden rounded-xl border border-line">
          <div className="grid grid-cols-[3rem_1fr_auto] items-center gap-4 border-b border-line bg-surface px-6 py-3 font-mono text-[10px] uppercase tracking-widest text-faint md:grid-cols-[3rem_1fr_6rem_7rem_8rem]">
            <span>#</span>
            <span>Club</span>
            <span className="hidden text-right md:block">Members</span>
            <span className="hidden text-right md:block">This week</span>
            <span className="text-right">Total answered</span>
          </div>
          <ol>
            {clubs.map((c, i) => (
              <li key={c.code} className="border-b border-line last:border-b-0">
                <Link
                  href={`/clubs/${c.code}`}
                  className="grid grid-cols-[3rem_1fr_auto] items-center gap-4 px-6 py-4 transition-colors hover:bg-surface md:grid-cols-[3rem_1fr_6rem_7rem_8rem]"
                >
                  <span
                    className={`font-display text-2xl font-semibold tabular-nums ${
                      i < 3 ? "italic text-accent" : "text-faint"
                    }`}
                  >
                    {i + 1}
                  </span>
                  <div className="min-w-0">
                    <span className="font-display block truncate text-lg font-semibold">{c.name}</span>
                    {c.description && (
                      <p className="mt-0.5 truncate text-sm text-muted">{c.description}</p>
                    )}
                  </div>
                  <span className="hidden text-right font-mono text-sm text-muted tabular-nums md:block">
                    {c.members}
                  </span>
                  <span className="hidden text-right font-mono text-sm text-muted tabular-nums md:block">
                    {c.weekly.toLocaleString()}
                  </span>
                  <span className="font-display text-right text-xl font-semibold tabular-nums">
                    {c.total.toLocaleString()}
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}
