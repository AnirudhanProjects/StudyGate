import { Label } from "./hub";

/* Shared layout + typographic primitives for the legal pages. */

export function LegalPage({
  kicker,
  title,
  updated,
  intro,
  children,
}: {
  kicker: string;
  title: string;
  updated: string;
  intro: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto max-w-3xl pt-16 pb-10 md:pt-20">
      <Label>{kicker}</Label>
      <h1 className="font-display mt-5 text-4xl font-semibold tracking-tight md:text-6xl">
        {title}
      </h1>
      <p className="mt-4 font-mono text-[11px] uppercase tracking-widest text-faint">
        Last updated {updated}
      </p>
      <p className="mt-8 text-lg leading-relaxed text-muted">{intro}</p>
      <div className="mt-4">{children}</div>
    </div>
  );
}

export function Section({ n, title, children }: { n: string; title: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-line pt-8 mt-12">
      <h2 className="font-display text-2xl font-semibold tracking-tight">
        <span className="mr-3 text-faint">{n}</span>
        {title}
      </h2>
      <div className="mt-4 space-y-4 leading-relaxed text-muted">{children}</div>
    </section>
  );
}

export function Bullets({ items }: { items: React.ReactNode[] }) {
  return (
    <ul className="space-y-2.5">
      {items.map((it, i) => (
        <li key={i} className="flex gap-3 leading-relaxed">
          <span className="mt-[0.55rem] h-1 w-1 shrink-0 rounded-full bg-accent" />
          <span>{it}</span>
        </li>
      ))}
    </ul>
  );
}
