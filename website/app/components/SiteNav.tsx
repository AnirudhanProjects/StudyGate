import Link from "next/link";
import { currentUser } from "@/lib/auth";
import Logo from "./Logo";

/** Shared top bar for the community hub. Server component, knows who you are. */
export default async function SiteNav() {
  const user = await currentUser();

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-ink/80 backdrop-blur-md">
      <nav className="mx-auto flex w-full max-w-6xl items-center gap-3 px-4 py-4 sm:gap-6 sm:px-6 md:px-10">
        <Link
          href="/"
          className="font-display flex shrink-0 items-center gap-2.5 text-lg font-semibold tracking-tight sm:text-xl"
        >
          <Logo className="h-[0.92em] w-auto" />
          <span>
            Study Gate<span className="text-accent">.</span>
          </span>
        </Link>
        <div className="ml-auto flex items-center gap-4 font-mono text-[11px] uppercase tracking-widest text-muted sm:text-[12px] md:gap-8">
          <Link href="/leaderboard" className="hidden transition-colors hover:text-fg sm:inline">
            Leaderboard
          </Link>
          <Link href="/decks" className="transition-colors hover:text-fg">
            Decks
          </Link>
          <Link href="/clubs" className="transition-colors hover:text-fg">
            Clubs
          </Link>
        </div>
        {user ? (
          <Link
            href="/account"
            className="flex items-center gap-2.5 rounded-full border border-line py-1.5 pr-4 pl-1.5 transition-colors hover:border-accent"
          >
            <span className="font-display flex h-7 w-7 items-center justify-center rounded-full bg-accent text-sm font-semibold text-ink">
              {user.displayName.charAt(0).toUpperCase()}
            </span>
            <span className="max-w-28 truncate font-mono text-[12px] uppercase tracking-widest text-fg">
              {user.username}
            </span>
          </Link>
        ) : (
          <Link
            href="/login"
            className="rounded-full border border-line px-4 py-2 font-mono text-[12px] uppercase tracking-widest text-fg transition-colors hover:border-accent hover:text-accent"
          >
            Sign in
          </Link>
        )}
      </nav>
    </header>
  );
}
