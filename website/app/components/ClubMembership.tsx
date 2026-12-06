"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

/** Join / leave button on a club page. `member` = viewer already belongs. */
export default function ClubMembership({
  code,
  member,
  signedIn,
}: {
  code: string;
  member: boolean;
  signedIn: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function act() {
    if (!signedIn) {
      router.push("/signup");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await fetch(member ? "/api/clubs/leave" : "/api/clubs/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(member ? {} : { code }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error || "Something went wrong.");
      else if (member) router.push("/clubs");
      else router.refresh();
    } catch {
      setError("Couldn't reach the server.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-2 md:items-end">
      <button
        onClick={act}
        disabled={busy}
        className={
          member
            ? "rounded-full border border-line px-6 py-2.5 text-sm font-medium text-muted transition-colors hover:border-accent hover:text-accent disabled:opacity-50"
            : "rounded-full bg-accent px-6 py-2.5 font-medium text-ink transition-transform hover:-translate-y-0.5 disabled:translate-y-0 disabled:opacity-50"
        }
      >
        {busy ? "…" : member ? "Leave club" : signedIn ? "Join this club →" : "Sign up to join →"}
      </button>
      {error && <p className="text-sm text-accent">{error}</p>}
    </div>
  );
}
