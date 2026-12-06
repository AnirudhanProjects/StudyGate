import Link from "next/link";
import SiteNav from "../components/SiteNav";
import Logo from "../components/Logo";

/** Every community page shares the nav + footer; the landing stays standalone. */
export default function HubLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-ink text-fg">
      <SiteNav />
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 pb-24 md:px-10">{children}</main>
      <footer className="border-t border-line">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-start justify-between gap-6 px-6 py-10 md:flex-row md:items-center md:px-10">
          <span className="font-display flex items-center gap-2.5 text-lg">
            <Logo className="h-[0.92em] w-auto" />
            <span>
              Study Gate<span className="text-accent">.</span>
            </span>
          </span>
          <div className="flex flex-wrap items-center gap-6 font-mono text-[11px] uppercase tracking-widest text-faint">
            <a
              href="mailto:studygateapp@gmail.com"
              className="normal-case tracking-normal transition-colors hover:text-fg"
            >
              Contact us at studygateapp@gmail.com
            </a>
            <Link href="/privacy" className="transition-colors hover:text-fg">Privacy</Link>
            <Link href="/terms" className="transition-colors hover:text-fg">Terms</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
