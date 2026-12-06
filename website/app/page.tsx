import Link from "next/link";
import Reveal from "./components/Reveal";
import Logo from "./components/Logo";
import { currentUser } from "@/lib/auth";

/* deterministic pseudo-random (SSR-safe, identical on server and client) */
function rand(n: number) {
  const x = Math.sin(n * 99.137) * 43758.5453;
  return x - Math.floor(x);
}

const HEAT_LEVELS = ["#1c1c20", "#34343a", "#55555d", "#84848c", "#c8c8cc"];

function Heatmap() {
  const weeks = 20,
    cell = 12,
    gap = 3,
    step = cell + gap;
  const w = weeks * step - gap,
    h = 7 * step - gap;
  const rects = [];
  for (let c = 0; c < weeks; c++) {
    for (let r = 0; r < 7; r++) {
      const bias = c / weeks; // denser toward "now"
      const v = rand(c * 7 + r);
      const lvl = v < 0.32 + bias * 0.4 ? 1 + Math.floor(rand(c * 13 + r) * 4) : 0;
      rects.push(
        <rect
          key={`${c}-${r}`}
          x={c * step}
          y={r * step}
          width={cell}
          height={cell}
          rx={2.5}
          fill={HEAT_LEVELS[Math.min(4, lvl)]}
        />
      );
    }
  }
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      width="100%"
      style={{ maxWidth: w }}
      role="img"
      aria-label="Study activity heatmap"
    >
      {rects}
    </svg>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return (
    <span className="font-mono text-[11px] uppercase tracking-[0.25em] text-faint">
      {children}
    </span>
  );
}

export default async function Home() {
  const user = await currentUser();
  return (
    <div className="bg-ink text-fg">
      {/* ---------------------------------------------------------------- NAV */}
      <header className="sticky top-0 z-40 border-b border-line bg-ink/80 backdrop-blur-md">
        <nav className="mx-auto flex w-full max-w-6xl items-center gap-6 px-6 py-4 md:px-10">
          <a
            href="#top"
            className="font-display flex items-center gap-2.5 text-xl font-semibold tracking-tight"
          >
            <Logo className="h-[0.92em] w-auto" />
            <span>
              Study Gate<span className="text-accent">.</span>
            </span>
          </a>
          <div className="ml-auto hidden items-center gap-8 font-mono text-[12px] uppercase tracking-widest text-muted md:flex">
            <a href="#how" className="transition-colors hover:text-fg">How</a>
            <a href="#community" className="transition-colors hover:text-fg">Community</a>
            <Link href="/leaderboard" className="transition-colors hover:text-fg">Leaderboard</Link>
            <Link href="/decks" className="transition-colors hover:text-fg">Decks</Link>
            <Link href="/clubs" className="transition-colors hover:text-fg">Clubs</Link>
          </div>
          {user ? (
            <Link
              href="/account"
              className="rounded-full border border-line px-4 py-2 font-mono text-[12px] uppercase tracking-widest text-fg transition-colors hover:border-accent hover:text-accent"
            >
              @{user.username}
            </Link>
          ) : (
            <Link
              href="/signup"
              className="rounded-full border border-line px-4 py-2 font-mono text-[12px] uppercase tracking-widest text-fg transition-colors hover:border-accent hover:text-accent"
            >
              Join
            </Link>
          )}
        </nav>
      </header>

      <main id="top" className="mx-auto w-full max-w-6xl px-6 md:px-10">
        {/* ------------------------------------------------------------- HERO */}
        <section className="grid grid-cols-1 gap-16 pt-20 pb-24 md:pt-28 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <Reveal>
              <Label>Turn distraction into study time</Label>
            </Reveal>
            <Reveal delay={80}>
              <h1 className="font-display mt-6 text-5xl leading-[0.95] font-semibold tracking-tight sm:text-6xl md:text-7xl">
                Make
                <br />
                procrastination
                <br />
                <span className="italic text-accent">pay rent.</span>
              </h1>
            </Reveal>
            <Reveal delay={160}>
              <p className="mt-8 max-w-xl text-lg leading-relaxed text-muted">
                Study Gate intercepts the sites you lose hours to and won&apos;t open them
                until you&apos;ve reviewed what you&apos;re trying to learn. The block isn&apos;t
                a punishment. It uses your own coursework and spaced repetition to bring
                back what you might forget.
              </p>
            </Reveal>
            <Reveal delay={240}>
              <div className="mt-10 flex flex-wrap items-center gap-3">
                <a
                  href="#get"
                  className="rounded-full bg-accent px-6 py-3 font-medium text-ink transition-transform hover:-translate-y-0.5"
                >
                  Chrome Web Store · Coming soon
                </a>
                <a
                  href="#how"
                  className="rounded-full border border-line px-6 py-3 font-medium text-fg transition-colors hover:border-fg"
                >
                  See how it works
                </a>
              </div>
              <p className="mt-5 font-mono text-[11px] uppercase tracking-widest text-faint">
                Manifest V3 · bring your own Gemini key · your notes stay local
              </p>
            </Reveal>
          </div>

          {/* gate figure */}
          <Reveal delay={200} className="lg:col-span-5">
            <figure>
              <div className="rounded-xl border border-line bg-surface p-6">
                <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.2em] text-faint">
                  <span>Study Gate</span>
                  <span>2 / 3</span>
                </div>
                <div className="mt-3 h-px w-full bg-line">
                  <div className="h-px w-2/3 bg-accent" />
                </div>
                <div className="mt-5 flex items-center gap-3 font-mono text-[10px] uppercase tracking-widest">
                  <span className="rounded bg-accent/15 px-2 py-0.5 text-accent">Recall</span>
                  <span className="text-muted">Biology · Cell Division</span>
                </div>
                <p className="font-display mt-5 text-2xl leading-snug">
                  Why does mitosis produce two genetically identical daughter cells?
                </p>
                <div className="mt-4 rounded-lg border border-line bg-raise p-4 text-[15px] leading-relaxed text-muted">
                  Because DNA is replicated in S-phase and the sister chromatids are split
                  evenly, so each new cell gets one full, identical copy…
                </div>
                <div className="mt-5 flex items-center gap-3">
                  <div className="flex gap-1" aria-hidden>
                    {[0, 1, 2, 3, 4].map((i) => (
                      <span
                        key={i}
                        className={`h-2.5 w-2.5 rounded-sm ${i < 5 ? "bg-accent" : "bg-line"}`}
                      />
                    ))}
                  </div>
                  <span className="font-mono text-[11px] uppercase tracking-widest text-accent">
                    Passed · 5/5
                  </span>
                </div>
                <p className="mt-2 text-sm text-muted">
                  Spot on. You nailed the link between replication and equal segregation.
                </p>
              </div>
              <figcaption className="mt-3 font-mono text-[10px] uppercase tracking-[0.2em] text-faint">
                Fig. 01 · the gate, mid-review
              </figcaption>
            </figure>
          </Reveal>
        </section>

        {/* ---------------------------------------------------------- REFRAME */}
        <section id="reframe" className="border-t border-line py-24">
          <Reveal>
            <Label>01 · The reframe</Label>
          </Reveal>
          <Reveal delay={100}>
            <p className="font-display mt-8 max-w-4xl text-3xl leading-snug font-medium md:text-[42px] md:leading-[1.15]">
              Every blocker turns the urge to scroll into a roadblock. But that urge can be
              a teachable moment because your hand is already moving.{" "}
              <span className="text-accent">We use that moment instead of wasting it.</span>
            </p>
          </Reveal>
          <div className="mt-12 max-w-3xl text-muted">
            <Reveal delay={150}>
              <p className="leading-relaxed">
                Study Gate turns procrastination into a 60-second review of <em>your</em>{" "}
                material. Spaced repetition chooses what you review. Turning it off does not
                buy freedom. It costs you what you were trying to learn. Unlike typing and math
                unlockers, this review is useful.
              </p>
            </Reveal>
          </div>
        </section>

        {/* -------------------------------------------------------------- HOW */}
        <section id="how" className="border-t border-line py-24">
          <Reveal>
            <Label>02 · How it works</Label>
          </Reveal>
          <h2 className="font-display mt-6 text-4xl font-semibold tracking-tight md:text-5xl">
            Just four simple steps.
          </h2>
          <ol className="mt-14 divide-y divide-line border-y border-line">
            {[
              ["01", "Add your material", "Paste notes or add PDFs, lecture slides, or photos of handwritten pages. Gemini turns them into questions."],
              ["02", "Block your time-sinks", "YouTube, Instagram, Reddit, TikTok, whatever quietly eats your hours."],
              ["03", "Review before you enter", "Open a blocked site and first review the cards that are due."],
              ["04", "Learn", "Spaced repetition chooses the best day to show each card again."],
            ].map(([n, title, body], i) => (
              <li key={n}>
                <Reveal delay={i * 70}>
                  <div className="grid grid-cols-1 items-baseline gap-4 py-7 md:grid-cols-12">
                    <span className="font-display text-3xl text-faint md:col-span-1">{n}</span>
                    <h3 className="font-display text-2xl md:col-span-4">{title}</h3>
                    <p className="leading-relaxed text-muted md:col-span-7">{body}</p>
                  </div>
                </Reveal>
              </li>
            ))}
          </ol>

          <Reveal delay={120}>
            <div id="gemini-key" className="mt-16 grid scroll-mt-24 grid-cols-1 gap-12 border-t border-line pt-12 lg:grid-cols-12 lg:gap-16">
              <div className="lg:col-span-5">
                <Label>Gemini key setup</Label>
                <h3 className="font-display mt-5 text-3xl font-semibold tracking-tight md:text-4xl">
                  Get your API key from Google.
                </h3>
                <p className="mt-5 max-w-md leading-relaxed text-muted">
                  Study Gate uses your own Gemini API key to create cards and grade answers. The
                  key stays in your browser and is sent only to Google&apos;s Gemini API.
                </p>
                <div className="mt-8 flex flex-wrap items-center gap-4">
                  <a
                    href="https://aistudio.google.com/app/apikey"
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-full bg-accent px-6 py-3 font-medium text-ink transition-transform hover:-translate-y-0.5"
                  >
                    Open Google AI Studio
                  </a>
                  <a
                    href="https://ai.google.dev/gemini-api/docs/api-key"
                    target="_blank"
                    rel="noreferrer"
                    className="text-sm text-muted underline decoration-line underline-offset-4 transition-colors hover:text-fg"
                  >
                    Google&apos;s API key guide
                  </a>
                </div>
              </div>

              <ol className="divide-y divide-line border-y border-line lg:col-span-7">
                {[
                  [
                    "01",
                    "Sign in",
                    "Open Google AI Studio, sign in with your Google account, and accept the terms if prompted.",
                  ],
                  [
                    "02",
                    "Create or choose a key",
                    "On the API Keys page, copy the default key or select Create API key. Choose a Google Cloud project if Google asks for one.",
                  ],
                  [
                    "03",
                    "Paste it into Study Gate",
                    "Open Study Gate, select Manage decks & analytics, then paste the key into the Gemini API key field under Build your decks.",
                  ],
                ].map(([n, title, body]) => (
                  <li key={n} className="grid grid-cols-[2.5rem_1fr] gap-4 py-6">
                    <span className="font-display text-2xl text-faint">{n}</span>
                    <div className="min-w-0">
                      <h4 className="font-display text-xl font-semibold">{title}</h4>
                      <p className="mt-2 break-words leading-relaxed text-muted">{body}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </Reveal>
        </section>

        {/* -------------------------------------------------------- FEATURES */}
        <section className="border-t border-line py-24">
          <Reveal>
            <Label>03 · How it helps you learn</Label>
          </Reveal>
          <h2 className="font-display mt-6 max-w-3xl text-4xl font-semibold tracking-tight md:text-5xl">
            The learning system that lives in the moment of temptation.
          </h2>
          <div className="mt-14 grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-line bg-line md:grid-cols-3">
            <div className="bg-ink p-8">
              <Label>Spaced repetition · SM-2</Label>
              <p className="mt-5 leading-relaxed text-muted">
                Every question is scheduled. Get it right and you wait longer before seeing it
                again. Miss it and it returns tomorrow. Overdue cards come first.
              </p>
              <p className="font-display mt-6 text-2xl text-fg">
                1 <span className="text-faint">·</span> 6 <span className="text-faint">·</span> 16{" "}
                <span className="text-faint">·</span> 45 <span className="text-faint">·</span> 131
                <span className="ml-2 font-sans text-sm text-faint">days between reviews</span>
              </p>
            </div>
            <div className="bg-ink p-8">
              <Label>Free recall · AI-graded</Label>
              <p className="mt-5 leading-relaxed text-muted">
                Multiple choice can be guessed. Typing the answer shows what you remember.
                Gemini scores it from 0 to 5 and gives brief feedback.
              </p>
              <div className="mt-6 flex items-center gap-2">
                <div className="flex gap-1">
                  {[0, 1, 2, 3].map((i) => (
                    <span key={i} className="h-3 w-3 rounded-sm bg-accent" />
                  ))}
                  <span className="h-3 w-3 rounded-sm bg-line" />
                </div>
                <span className="font-mono text-xs uppercase tracking-widest text-muted">
                  4 / 5 · minor gap
                </span>
              </div>
            </div>
            <div className="bg-ink p-8">
              <Label>Clear progress</Label>
              <p className="mt-5 leading-relaxed text-muted">
                See the minutes you <em>reclaimed</em> from distraction, your progress by topic,
                your streak, and the cards coming up next.
              </p>
              <p className="font-display mt-6 text-2xl text-fg">
                3,140<span className="ml-2 font-sans text-sm text-faint">min reclaimed</span>
              </p>
            </div>
          </div>
        </section>

        {/* ------------------------------------------------------- DASHBOARD */}
        <section id="dashboard" className="border-t border-line py-24">
          <Reveal>
            <Label>04 · The dashboard</Label>
          </Reveal>
          <h2 className="font-display mt-6 max-w-3xl text-4xl font-semibold tracking-tight md:text-5xl">
            Track the distractions that you rerouted.
          </h2>

          <Reveal delay={120}>
            <figure className="mt-14">
              <div className="rounded-xl border border-line bg-surface p-8">
                <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line md:grid-cols-4">
                  {[
                    ["3,140", "Minutes reclaimed"],
                    ["208", "Cards mastered"],
                    ["31", "Day streak"],
                    ["87%", "Recall accuracy"],
                  ].map(([v, l]) => (
                    <div key={l} className="bg-surface p-6">
                      <div className="font-display text-4xl font-semibold tracking-tight">{v}</div>
                      <div className="mt-2 font-mono text-[10px] uppercase tracking-widest text-faint">
                        {l}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="mt-8">
                  <div className="font-mono text-[10px] uppercase tracking-widest text-faint">
                    Study activity · focused minutes / day
                  </div>
                  <div className="mt-4">
                    <Heatmap />
                  </div>
                </div>
              </div>
              <figcaption className="mt-3 font-mono text-[10px] uppercase tracking-[0.2em] text-faint">
                Fig. 02 · a semester of rerouted impulses
              </figcaption>
            </figure>
          </Reveal>
        </section>

        {/* ------------------------------------------------------- COMMUNITY */}
        <section id="community" className="border-t border-line py-24">
          <Reveal>
            <Label>05 · The community</Label>
          </Reveal>
          <h2 className="font-display mt-6 max-w-3xl text-4xl font-semibold tracking-tight md:text-5xl">
            Study with friends.
          </h2>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted">
            Make an account and every question you answer through the gate counts toward a
            global rank, a shareable profile, and a club total alongside your friends.
          </p>
          <div className="mt-14 grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-line bg-line md:grid-cols-3">
            <Link href="/leaderboard" className="group bg-ink p-8 transition-colors hover:bg-surface">
              <Label>Global leaderboard</Label>
              <p className="mt-5 leading-relaxed text-muted">
                See who answered the most questions this week and overall. Your rank updates
                after each study session.
              </p>
              <p className="font-display mt-6 text-2xl text-fg transition-colors group-hover:text-accent">
                Climb the board →
              </p>
            </Link>
            <Link href="/clubs" className="group bg-ink p-8 transition-colors hover:bg-surface">
              <Label>Study clubs</Label>
              <p className="mt-5 leading-relaxed text-muted">
                Create a club for your class with one join code and one shared scoreboard.
              </p>
              <p className="font-display mt-6 text-2xl text-fg transition-colors group-hover:text-accent">
                Rally your class →
              </p>
            </Link>
            <Link href="/decks" className="group bg-ink p-8 transition-colors hover:bg-surface">
              <Label>Shared decks</Label>
              <p className="mt-5 leading-relaxed text-muted">
                Share a deck with a six-letter code. Anyone can add it to their study list.
              </p>
              <p className="font-display mt-6 text-2xl text-fg transition-colors group-hover:text-accent">
                Browse the library →
              </p>
            </Link>
          </div>
        </section>

        {/* ------------------------------------------------------ DIFFERENCE */}
        <section className="border-t border-line py-24">
          <Reveal>
            <Label>The difference</Label>
          </Reveal>
          <h2 className="font-display mt-6 text-4xl font-semibold tracking-tight md:text-5xl">
            A wall vs. a gate.
          </h2>
          <div className="mt-12 divide-y divide-line border-y border-line">
            {[
              ["Friction that is pure waste: busywork, waiting, math", "Friction is your actual coursework"],
              ["A dull hurdle that never adapts", "An SM-2 scheduler serves what you're about to forget"],
              ["Multiple choice you can guess through", "Free recall, graded 0 to 5 by AI"],
              ["“You wasted 4 hours today” guilt", "“You reclaimed 3,140 minutes into studying”"],
              ["So you turn it off", "Turning it off means not learning the thing you need"],
            ].map(([a, b], i) => (
              <Reveal key={i} delay={i * 60}>
                <div className="grid grid-cols-1 gap-3 py-6 md:grid-cols-2 md:gap-12">
                  <p className="text-muted">
                    <span className="mr-3 text-faint">✕</span>
                    {a}
                  </p>
                  <p className="font-medium text-fg">
                    <span className="mr-3 text-accent">→</span>
                    {b}
                  </p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        {/* -------------------------------------------------------------- CTA */}
        <section id="get" className="border-t border-line py-28 text-center">
          <Reveal>
            <h2 className="font-display text-5xl font-semibold tracking-tight md:text-6xl">
              The procrastination <span className="italic text-accent">tax.</span>
            </h2>
          </Reveal>
          <Reveal delay={100}>
            <p className="mx-auto mt-6 max-w-xl text-lg text-muted">
              Study Gate is coming soon to the Chrome Web Store. Once it launches, you can
              install it in one click and start turning distractions into study time.
            </p>
          </Reveal>
          <Reveal delay={180}>
            <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
              <a
                href="https://chromewebstore.google.com/"
                target="_blank"
                rel="noreferrer"
                className="rounded-full bg-accent px-7 py-3.5 font-medium text-ink transition-transform hover:-translate-y-0.5"
                aria-label="Study Gate is coming soon to the Chrome Web Store"
              >
                Chrome Web Store · Coming soon
              </a>
              <Link
                href="/signup"
                className="rounded-full border border-line px-7 py-3.5 font-medium text-fg transition-colors hover:border-fg"
              >
                Create your account
              </Link>
            </div>
            <p className="mt-6 font-mono text-[11px] uppercase tracking-widest text-faint">
              Public release coming soon
            </p>
          </Reveal>
        </section>

      </main>

      {/* ----------------------------------------------------------- FOOTER */}
      <footer className="border-t border-line">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-start justify-between gap-6 px-6 py-10 md:flex-row md:items-center md:px-10">
          <span className="font-display flex items-center gap-2.5 text-lg">
            <Logo className="h-[0.92em] w-auto" />
            <span>
              Study Gate<span className="text-accent">.</span>
            </span>
          </span>
          <p className="max-w-md font-mono text-[11px] uppercase tracking-widest text-faint">
            The procrastination tax, paid in the subject you actually need to learn.
          </p>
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
