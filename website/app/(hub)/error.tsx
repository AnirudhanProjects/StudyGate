"use client";

import { useEffect } from "react";
import Link from "next/link";

/**
 * Shown when a community page can't load, most often because the database is
 * unreachable. The nav and footer (from the hub layout) still render.
 */
export default function HubError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto max-w-xl py-28 text-center">
      <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-faint">Temporarily unavailable</p>
      <h1 className="font-display mt-6 text-4xl font-semibold tracking-tight md:text-5xl">
        The community hub is <span className="italic text-accent">taking a break.</span>
      </h1>
      <p className="mt-6 text-lg leading-relaxed text-muted">
        We couldn&apos;t reach the leaderboard database just now. Your decks and study history are
        safe in your browser, and the extension keeps gating as normal.
      </p>
      <div className="mt-10 flex items-center justify-center gap-4">
        <button
          type="button"
          onClick={() => retry()}
          className="rounded-full bg-accent px-7 py-3.5 font-medium text-ink transition-transform hover:-translate-y-0.5"
        >
          Try again
        </button>
        <Link href="/" className="rounded-full border border-line px-7 py-3.5 font-medium text-fg hover:bg-surface">
          Home
        </Link>
      </div>
    </div>
  );
}
