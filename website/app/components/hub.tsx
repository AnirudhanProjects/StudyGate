import Link from "next/link";

/* Small server-safe UI primitives shared across the community hub. */

export function Label({ children }: { children: React.ReactNode }) {
  return (
    <span className="font-mono text-[11px] uppercase tracking-[0.25em] text-faint">
      {children}
    </span>
  );
}

export function PageHero({
  label,
  title,
  sub,
}: {
  label: string;
  title: React.ReactNode;
  sub?: React.ReactNode;
}) {
  return (
    <div className="pt-16 pb-10 md:pt-20">
      <Label>{label}</Label>
      <h1 className="font-display mt-5 break-words text-4xl leading-[1.02] font-semibold tracking-tight md:text-6xl">
        {title}
      </h1>
      {sub ? <p className="mt-5 max-w-2xl break-words text-lg leading-relaxed text-muted">{sub}</p> : null}
    </div>
  );
}

export function StatCell({
  value,
  label,
  accent = false,
}: {
  value: React.ReactNode;
  label: string;
  accent?: boolean;
}) {
  return (
    <div className="bg-surface p-6">
      <div
        className={`font-display text-3xl font-semibold tracking-tight tabular-nums md:text-4xl ${
          accent ? "text-accent" : ""
        }`}
      >
        {value}
      </div>
      <div className="mt-2 font-mono text-[10px] uppercase tracking-widest text-faint">{label}</div>
    </div>
  );
}

/** Hairline-grid wrapper for StatCells. */
export function StatGrid({
  children,
  cols = 4,
}: {
  children: React.ReactNode;
  cols?: 2 | 3 | 4 | 5;
}) {
  const colClass = { 2: "md:grid-cols-2", 3: "md:grid-cols-3", 4: "md:grid-cols-4", 5: "md:grid-cols-5" }[cols];
  return (
    <div className={`grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line ${colClass}`}>
      {children}
    </div>
  );
}

export function Avatar({ name, size = "md" }: { name: string; size?: "sm" | "md" | "lg" }) {
  const cls = { sm: "h-8 w-8 text-sm", md: "h-10 w-10 text-base", lg: "h-16 w-16 text-2xl" }[size];
  return (
    <span
      className={`font-display flex ${cls} shrink-0 items-center justify-center rounded-full border border-line bg-raise font-semibold text-fg`}
    >
      {name.charAt(0).toUpperCase()}
    </span>
  );
}

export function EmptyState({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-line bg-surface px-8 py-14 text-center text-muted">
      {children}
    </div>
  );
}

export function minutesOf(seconds: number): string {
  return Math.round(seconds / 60).toLocaleString();
}

export function accuracyOf(correct: number, wrong: number): string {
  const total = correct + wrong;
  return total ? Math.round((correct / total) * 100) + "%" : "n/a";
}

export function joinedDate(ts: number): string {
  return new Date(ts).toLocaleDateString("en", { month: "long", year: "numeric" });
}

export function UserLink({
  username,
  displayName,
  className = "",
}: {
  username: string;
  displayName: string;
  className?: string;
}) {
  return (
    <Link href={`/u/${username}`} className={`group ${className}`}>
      <span className="font-medium text-fg transition-colors group-hover:text-accent">
        {displayName}
      </span>
      <span className="ml-2 font-mono text-[11px] text-faint">@{username}</span>
    </Link>
  );
}
