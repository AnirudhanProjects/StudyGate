import { db, dbReady, clubTotal, clubWeekly, weeklyCount } from "@/lib/db";
import { json, apiError, preflight, CODE_RE, normalizeCode } from "@/lib/api";

export async function OPTIONS() {
  return preflight();
}

/** Club detail: member leaderboard, totals. */
export async function GET(_req: Request, { params }: { params: Promise<{ code: string }> }) {
  await dbReady();
  const code = normalizeCode((await params).code);
  if (!CODE_RE.test(code)) return apiError("Club not found.", 404);
  const club = db().clubs[code];
  if (!club) return apiError("Club not found.", 404);

  const users = db().users;
  const members = club.memberIds
    .map((id) => users[id])
    .filter(Boolean)
    .map((u) => ({
      username: u.username,
      displayName: u.displayName,
      questionsAnswered: u.stats.questionsAnswered,
      weekly: weeklyCount(u),
      streak: u.stats.streak,
      isOwner: u.id === club.ownerId,
    }))
    .sort((a, b) => b.questionsAnswered - a.questionsAnswered);

  return json({
    ok: true,
    club: {
      code: club.id,
      name: club.name,
      description: club.description,
      createdAt: club.createdAt,
      total: clubTotal(club),
      weekly: clubWeekly(club),
      members,
    },
  });
}
