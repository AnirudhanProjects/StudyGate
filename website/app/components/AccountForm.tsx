"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const field =
  "w-full rounded-lg border border-line bg-raise px-4 py-3 text-[15px] text-fg placeholder:text-faint focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25";

export default function AccountForm({
  username,
  initialDisplayName,
  initialBio,
}: {
  username: string;
  initialDisplayName: string;
  initialBio: string;
}) {
  const router = useRouter();
  const [displayName, setDisplayName] = useState(initialDisplayName);
  const [bio, setBio] = useState(initialBio);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  // account deletion
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [delErr, setDelErr] = useState<string | null>(null);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/me", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName, bio }),
      });
      const data = await res.json();
      if (!res.ok) setMsg({ kind: "err", text: data.error || "Couldn't save." });
      else {
        setMsg({ kind: "ok", text: "Profile saved." });
        router.refresh();
      }
    } catch {
      setMsg({ kind: "err", text: "Couldn't reach the server. Try again." });
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  async function deleteAccount() {
    setDeleting(true);
    setDelErr(null);
    try {
      const res = await fetch("/api/me", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: confirmText }),
      });
      const data = await res.json();
      if (!res.ok) {
        setDelErr(data.error || "Couldn't delete the account.");
        setDeleting(false);
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setDelErr("Couldn't reach the server. Try again.");
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-10">
      <form onSubmit={saveProfile} className="space-y-4">
        <div>
          <label htmlFor="account-display-name" className="mb-2 block font-mono text-[10px] uppercase tracking-[0.2em] text-faint">
            Display name
          </label>
          <input
            id="account-display-name"
            name="displayName"
            className={field}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            maxLength={40}
            required
          />
        </div>
        <div>
          <label htmlFor="account-bio" className="mb-2 block font-mono text-[10px] uppercase tracking-[0.2em] text-faint">
            Bio, one line on your profile
          </label>
          <input
            id="account-bio"
            name="bio"
            className={field}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            maxLength={200}
            placeholder="e.g. Pre-med drowning in flashcards, one gate at a time."
          />
        </div>

        {msg && (
          <p
            role="status"
            className={`rounded-lg border px-4 py-3 text-sm ${
              msg.kind === "ok"
                ? "border-line bg-raise text-fg"
                : "border-accent/35 bg-accent/10 text-accent"
            }`}
          >
            {msg.text}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="submit"
            disabled={busy}
            className="rounded-full bg-accent px-6 py-2.5 font-medium text-ink transition-transform hover:-translate-y-0.5 disabled:translate-y-0 disabled:opacity-50"
          >
            Save profile
          </button>
          <button
            type="button"
            onClick={logout}
            className="rounded-full border border-line px-6 py-2.5 font-medium text-muted transition-colors hover:border-accent hover:text-accent"
          >
            Sign out
          </button>
        </div>
      </form>

      {/* danger zone */}
      <div className="rounded-xl border border-bad/30 bg-bad/5 p-6">
        <label className="block font-mono text-[10px] uppercase tracking-[0.2em] text-bad">
          Delete account
        </label>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          This removes your account, sessions, published decks, and club membership right away.
          It cannot be undone. Your local extension data stays on your device.
        </p>

        {!confirmOpen ? (
          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            className="mt-4 rounded-full border border-bad/40 px-5 py-2.5 text-sm font-medium text-bad transition-colors hover:border-bad"
          >
            Delete my account
          </button>
        ) : (
          <div className="mt-4 space-y-3">
            <p className="text-sm text-muted">
              Type your username{" "}
              <b className="font-medium text-fg">@{username}</b> to confirm.
            </p>
            <input
              id="delete-confirmation"
              name="deleteConfirmation"
              className={field}
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder={username}
              autoComplete="off"
              aria-label="Type your username to confirm deletion"
            />
            {delErr && <p className="text-sm text-bad">{delErr}</p>}
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={deleteAccount}
                disabled={deleting || confirmText.trim().toLowerCase() !== username.toLowerCase()}
                className="rounded-full bg-bad px-5 py-2.5 text-sm font-medium text-ink transition-transform hover:-translate-y-0.5 disabled:translate-y-0 disabled:opacity-40"
              >
                {deleting ? "Deleting…" : "Permanently delete"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmOpen(false);
                  setConfirmText("");
                  setDelErr(null);
                }}
                className="rounded-full border border-line px-5 py-2.5 text-sm font-medium text-muted transition-colors hover:border-fg hover:text-fg"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
