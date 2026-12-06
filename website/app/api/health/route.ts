import { json, preflight } from "@/lib/api";
import { dbReady, hasWritableStorage, storageDiagnostics } from "@/lib/db";

export const dynamic = "force-dynamic";

/**
 * Deployment self-diagnosis. Reports the storage mode, which storage env var
 * NAMES the server can see (never values), and whether the store actually
 * hydrates, so a misconfigured integration is debuggable from the URL alone.
 */
export async function GET() {
  const diag = storageDiagnostics();
  let storage = hasWritableStorage() ? "writable" : "read-only";
  let error: string | undefined;
  try {
    await dbReady();
  } catch (err) {
    storage = "error";
    error = String(err instanceof Error ? err.message : err).slice(0, 200);
  }
  return json({ ok: storage !== "error", storage, ...diag, ...(error ? { error } : {}) });
}

export function OPTIONS() {
  return preflight();
}
