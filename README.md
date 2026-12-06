<div align="center">

# 🚪 Study Gate

### The website blocker that makes you *smarter* the more you procrastinate.

**Most blockers punish the urge to scroll. Study Gate spends it.**
When you reach for YouTube, Study Gate intercepts the tab and turns that impulse into a
60-second, AI-graded review of the material you're actually trying to learn, scheduled by
spaced repetition so it resurfaces what you're about to forget, on the day you'd forget it.

`Manifest V3` · `Gemini-powered` · `Notes stay local` · `Global leaderboard · clubs · shared decks`

</div>

---

## The problem

Conventional blockers treat distraction as a wall: *"No. Come back at 5pm."* So you disable
the extension, or solve a "math problem to unlock" that teaches you nothing. The friction is
pure waste, which is why nobody keeps them on.

The moment you're about to procrastinate is a high-leverage moment: you're already reaching
for the distraction. Study Gate makes that reflex pay a small tax, in the subject you have an
exam on this week.

## How it works

```
You open youtube.com  ─►  Gate intercepts the tab
                          ▼
              "Explain why mitosis produces
               two identical daughter cells."   ← from YOUR notes
                          ▼
        You type your answer  ─►  Gemini grades it 0–5 with feedback
                          ▼
        Pass the session  ─►  Site unlocks for 15 min
                          ▼
        Spaced-repetition engine reschedules each card
        for the best day to see it again (SM-2)
```

1. **Feed it your material**: paste notes, or drop in PDFs, slides, and photos of
   handwritten pages. Gemini reads them and writes a deck.
2. **Block your time-sinks**: YouTube, Instagram, Reddit, TikTok, anything.
3. **Get gated**: when you open one, you review a few due cards first.
4. **Watch it compound**: the dashboard turns "minutes I'd have lost" into a learning curve.
5. **Compete and share**: make an account to join the global leaderboard, share your
   profile, publish decks by code, and race your friends in a study club.

## What's different

| Other blockers | Study Gate |
|---|---|
| Friction is wasted (typing, waiting, math) | Friction is **your own coursework** |
| Same nag every time | A real **spaced-repetition scheduler** (SM-2), overdue cards first |
| Multiple choice you can guess | **Free recall, AI-graded**: type the answer, Gemini scores it 0–5 |
| "You wasted 4h today" guilt metrics | "You **reclaimed 222 minutes** into studying" |

### Spaced-repetition engine
Every question is a scheduled card. Answer well and its interval expands
(`1 → 6 → 16 → 45 → 131 days…`); miss it and it resets and comes back tomorrow. The gate
always serves your most overdue and brand-new cards first.

### Free recall with AI grading
Recognition is easy; *recall* is what survives an exam. Once a card is familiar, the gate
hides the options and makes you type the answer from memory. Gemini grades it and gives one
line of feedback, and the score drives the schedule. If grading isn't available (no key,
quota used up, or Google is unreachable), that card switches to multiple choice, so you are
never locked out and never waved through for typing nonsense.

### Dashboard
- **Minutes reclaimed**: distraction attempts converted into focused study.
- **Mastery by deck** and **cards mastered** out of total.
- **Activity heatmap**, **7-day review forecast**, **day streak** and **recall accuracy**.
- **Card editor**: fix or delete individual cards, not just whole decks.

### Cards from anything you're studying
Paste notes, or **drag in PDFs, lecture slides, and photos of handwritten pages**. Gemini
reads the documents directly and writes the deck (up to 5 files / 12 MB per batch). If your
free Gemini quota runs out, the gate falls back to multiple choice until it resets.

### Leaderboard, profiles, shared decks and clubs
With a free account, every question you answer through the gate counts:
- **Global leaderboard**, ranked by questions answered, all-time and this week.
- **Shareable profile** at `/u/your-name`: streak, rank, minutes reclaimed, published decks.
- **Shared decks**: publish any deck to a six-letter code; anyone imports it in one paste.
- **Study clubs**: one join code, one shared scoreboard.

Your **notes and API key never leave your browser**. Only aggregate counters (questions
answered, streak, minutes) sync to the leaderboard, and only once you sign in.

## Tech

- **Manifest V3** Chrome extension. The gate's content script is registered **only on the
  sites you block**, after Chrome asks you to allow each one. No blanket access to your browsing.
- **`sr.js`**: a dependency-free SM-2 spaced-repetition core shared by the service worker and
  extension pages, plus the Gemini client.
- **Gemini** for card generation and free-recall grading, using Google's
  `gemini-flash-latest` alias with an automatic fallback chain, so a retired model never breaks
  the extension. Requests use structured output (a JSON schema), and files are sent as
  `inline_data` so PDFs and images are read directly.
- **Gate overlay** in a closed shadow root: page CSS can't restyle it and page scripts can't reach in.
- **Charts are hand-rolled inline SVG**: zero dependencies, works offline.
- **Website**: Next.js 16 (App Router) + React 19 + Tailwind 4, with a dependency-free store
  (JSON file locally, Upstash Redis on Vercel) using locked write transactions, scrypt
  password hashing, and server-side token sessions.

```
Extension
  sr.js           spaced-repetition engine, site matching, Gemini client with model fallback
  content.js      the gate: card selection, MCQ + free recall, timing (registered per blocked site)
  gate-styles.js  the gate's styles, applied inside its shadow root
  background.js   service worker: gate registration, single-writer stats, grading, sync batches
  options.js      dashboard, deck/card/site manager, file upload, community
  api.js          account client (signup/login/sync/publish/import)
  popup.js        at-a-glance status, due count, reclaimed minutes, account chip

Website (website/)
  lib/db.ts       store: users, sessions, decks, clubs; mutate() write transactions
  lib/auth.ts     scrypt hashing + token/cookie sessions
  lib/ratelimit.ts  shared (Redis) or in-memory rate limits
  proxy.ts        per-request Content-Security-Policy with a script nonce
  app/api/*       auth, sync, leaderboard, decks, clubs route handlers
  app/(hub)/*     leaderboard, profiles, deck library, clubs, account pages

tests/            extension unit tests (node --test tests/)
website/tests/    release audit, Redis + concurrency test, Vercel smoke test
```

## Install

### The extension (load unpacked)
1. Get a free [Gemini API key](https://aistudio.google.com/app/apikey).
2. `chrome://extensions` → enable **Developer mode** → **Load unpacked** → select this folder.
3. Open **Study Gate → Manage decks & analytics**, paste your key, then paste notes or drop in
   a PDF and generate a deck.
4. Block a site you lose hours to and click **Allow** when Chrome asks. Then try to open it.

### The website (leaderboard, clubs, shared decks)
```bash
cd website
npm install
npm run dev        # http://localhost:3000
```
For local development, set **Community > Advanced > Server URL** to `http://localhost:3000`.
Published builds default to `https://www.studygate.site`.

## Tests

```bash
node --test tests/                 # extension engine
cd website
npm run build
npm run test:redis                 # Redis storage, restarts, two-instance concurrency
npm start & npm run test:release   # 65-check release audit against a running server
```
GitHub Actions runs all of these on every push (`.github/workflows/ci.yml`).

## Security model

- **Your study material never leaves your machine.** Notes, files, and your Gemini key live in
  `chrome.storage.local`; the only party that sees content is Google's Gemini API, called
  directly with *your* key, sent in a header, never in a URL.
- **Least privilege**: the extension holds `storage` and `scripting`, plus access to the Gemini
  API. Access to a website is requested only when you block it, and released when you unblock it.
- **Accounts**: scrypt-hashed passwords (8+ chars, never your username), opaque 64-hex session
  tokens stored server-side as hashes, httpOnly `SameSite=Lax` cookies (`Secure` in production),
  sessions expire after 180 days and are capped per account.
- **Abuse resistance**: per-IP and per-account rate limits on login, signup, sync, publishing,
  and imports, shared across server instances; request-body size caps; strict share-code and
  token validation. `x-forwarded-for` is only trusted behind a known proxy (`TRUST_PROXY=1`).
- **Leaderboard integrity**: syncs send batches of new activity with unique ids (never counted
  twice), capped at plausible study volume per sync.
- **Hardened rendering**: React auto-escaping, a nonce-based Content-Security-Policy on every
  page, `nosniff` / frame-deny / referrer / HSTS headers. The extension escapes all AI- and
  community-sourced text, sanitizes imported backups field by field, and fences deck content
  against prompt injection in the grader.

See [SECURITY.md](SECURITY.md), and the [Privacy Policy](https://www.studygate.site/privacy) and
[Terms of Use](https://www.studygate.site/terms) on the site. Have both legal pages reviewed
before a public launch; they describe how the app behaves but are a template, not legal advice.

## Roadmap

- **Mobile** (Android content blocker + companion app).
- **Class and cohort mode**: a teacher seeds decks; students' gates fill from them.
- **Shareable streak cards.**
- Local on-device grading model (no key required).

---

<div align="center">
<i>Study Gate: the procrastination tax, paid in the subject you actually need to learn.</i>
</div>
