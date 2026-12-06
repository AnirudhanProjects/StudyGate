"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          mode === "signup" ? { username, password, displayName } : { username, password }
        ),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Something went wrong. Try again.");
        setBusy(false);
        return;
      }
      router.push("/account");
      router.refresh();
    } catch {
      setError("Couldn't reach the server. Try again.");
      setBusy(false);
    }
  }

  const field =
    "w-full rounded-lg border border-line bg-raise px-4 py-3 text-[15px] text-fg placeholder:text-faint focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25";

  return (
    <form onSubmit={submit} className="mt-8 space-y-4">
      <div>
        <label htmlFor="auth-username" className="mb-2 block font-mono text-[10px] uppercase tracking-[0.2em] text-faint">
          Username
        </label>
        <input
          id="auth-username"
          name="username"
          className={field}
          value={username}
          onChange={(e) => setUsername(e.target.value.replace(/^@+/, "").toLowerCase())}
          placeholder="e.g. orgo_grinder"
          autoComplete="username"
          maxLength={20}
          autoFocus
          required
        />
      </div>
      {mode === "signup" && (
        <div>
          <label htmlFor="auth-display-name" className="mb-2 block font-mono text-[10px] uppercase tracking-[0.2em] text-faint">
            Display name <span className="normal-case tracking-normal">(shown on the leaderboard)</span>
          </label>
          <input
            id="auth-display-name"
            name="displayName"
            className={field}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="e.g. Alex Chen"
            autoComplete="name"
            maxLength={40}
          />
        </div>
      )}
      <div>
        <label htmlFor="auth-password" className="mb-2 block font-mono text-[10px] uppercase tracking-[0.2em] text-faint">
          Password
        </label>
        <input
          id="auth-password"
          name="password"
          className={field}
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder={mode === "signup" ? "At least 8 characters" : "Your password"}
          autoComplete={mode === "signup" ? "new-password" : "current-password"}
          minLength={mode === "signup" ? 8 : undefined}
          maxLength={128}
          required
        />
      </div>

      {error && (
        <p role="alert" className="rounded-lg border border-accent/35 bg-accent/10 px-4 py-3 text-sm text-accent">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={busy}
        aria-busy={busy}
        className="w-full rounded-full bg-accent px-6 py-3.5 font-medium text-ink transition-transform hover:-translate-y-0.5 disabled:translate-y-0 disabled:opacity-50"
      >
        {busy ? "One sec…" : mode === "signup" ? "Create account →" : "Sign in →"}
      </button>

      <p className="pt-2 text-center text-sm text-muted">
        {mode === "signup" ? (
          <>
            Already have an account?{" "}
            <Link href="/login" className="text-fg underline underline-offset-4 hover:text-accent">
              Sign in
            </Link>
          </>
        ) : (
          <>
            New here?{" "}
            <Link href="/signup" className="text-fg underline underline-offset-4 hover:text-accent">
              Create an account
            </Link>
          </>
        )}
      </p>
    </form>
  );
}
