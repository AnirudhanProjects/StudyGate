import { cookies } from "next/headers";
import { mutate } from "@/lib/db";
import { getAuth, destroySession, SESSION_COOKIE } from "@/lib/auth";
import { json, preflight } from "@/lib/api";

export async function OPTIONS() {
  return preflight();
}

export async function POST(req: Request) {
  const auth = await getAuth(req);
  if (auth) await mutate((store) => destroySession(store, auth.token));
  const store = await cookies();
  store.delete(SESSION_COOKIE);
  return json({ ok: true });
}
