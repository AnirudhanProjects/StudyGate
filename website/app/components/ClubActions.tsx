"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const field =
  "w-full rounded-lg border border-line bg-raise px-4 py-3 text-[15px] text-fg placeholder:text-faint focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25";

/** Create-a-club and join-by-code panels (signed-in users only). */
export default function ClubActions() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function post(url: string, body: unknown): Promise<{ code: string } | null> {
    setError("");
    setBusy(true);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Something went wrong.");
        return null;
      }
      return data.club;
    } catch {
      setError("Couldn't reach the server.");
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const club = await post("/api/clubs", { name, description });
    if (club) {
      router.push(`/clubs/${club.code}`);
      router.refresh();
    }
  }

  async function join(e: React.FormEvent) {
    e.preventDefault();
    const club = await post("/api/clubs/join", { code });
    if (club) {
      router.push(`/clubs/${club.code}`);
      router.refresh();
    }
  }

  return (
    <div>
      <div className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-line bg-line md:grid-cols-2">
        <form onSubmit={create} className="bg-surface p-7">
          <h3 className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted">
            Start a club
          </h3>
          <p className="mt-2 mb-5 text-sm leading-relaxed text-faint">
            Get a join code, rally your class, and race the total upward.
          </p>
          <label htmlFor="club-name" className="mb-2 block font-mono text-[10px] uppercase tracking-[0.2em] text-faint">
            Club name
          </label>
          <input
            id="club-name"
            name="clubName"
            className={field}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Club name, e.g. Orgo Warriors"
            required
            minLength={3}
            maxLength={48}
          />
          <label htmlFor="club-description" className="mt-4 mb-2 block font-mono text-[10px] uppercase tracking-[0.2em] text-faint">
            Short description
          </label>
          <input
            id="club-description"
            name="clubDescription"
            className={field}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="One line about who this is for (optional)"
            maxLength={200}
          />
          <button
            disabled={busy}
            className="mt-4 rounded-full bg-accent px-6 py-2.5 font-medium text-ink transition-transform hover:-translate-y-0.5 disabled:translate-y-0 disabled:opacity-50"
          >
            Create club →
          </button>
        </form>

        <form onSubmit={join} className="bg-surface p-7">
          <h3 className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted">
            Join with a code
          </h3>
          <p className="mt-2 mb-5 text-sm leading-relaxed text-faint">
            Got a code from a friend? You can be in one club at a time.
          </p>
          <label htmlFor="club-code" className="mb-2 block font-mono text-[10px] uppercase tracking-[0.2em] text-faint">
            Club code
          </label>
          <input
            id="club-code"
            name="clubCode"
            className={`${field} font-mono uppercase tracking-[0.2em]`}
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="e.g. K7QX2M"
            required
            minLength={4}
            maxLength={12}
          />
          <button
            disabled={busy}
            className="mt-4 rounded-full border border-line px-6 py-2.5 font-medium text-fg transition-colors hover:border-accent hover:text-accent disabled:opacity-50"
          >
            Join club →
          </button>
        </form>
      </div>
      {error && (
        <p role="alert" className="mt-4 rounded-lg border border-accent/35 bg-accent/10 px-4 py-3 text-sm text-accent">
          {error}
        </p>
      )}
    </div>
  );
}
