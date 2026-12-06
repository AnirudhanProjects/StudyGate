import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-ink px-6 text-center text-fg">
      <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-faint">404</p>
      <h1 className="font-display mt-6 text-5xl font-semibold tracking-tight md:text-6xl">
        This page skipped
        <br />
        <span className="italic text-accent">its review.</span>
      </h1>
      <p className="mt-6 max-w-md text-lg leading-relaxed text-muted">
        Whatever was here is not due today. Check the address, or head back to the start.
      </p>
      <Link
        href="/"
        className="mt-10 rounded-full bg-accent px-7 py-3.5 font-medium text-ink transition-transform hover:-translate-y-0.5"
      >
        Back to Study Gate →
      </Link>
    </div>
  );
}
