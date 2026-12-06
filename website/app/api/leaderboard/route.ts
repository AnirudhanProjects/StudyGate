import { type NextRequest } from "next/server";
import { dbReady, leaderboard } from "@/lib/db";
import { json, preflight } from "@/lib/api";

export async function OPTIONS() {
  return preflight();
}

export async function GET(req: NextRequest) {
  await dbReady();
  const range = req.nextUrl.searchParams.get("range") === "week" ? "week" : "all";
  const rows = leaderboard(range, 100).map(({ user, score, rank }) => ({
    rank,
    username: user.username,
    displayName: user.displayName,
    score,
    streak: user.stats.streak,
    cardsMastered: user.stats.cardsMastered,
  }));
  return json({ ok: true, range, rows });
}
