# Study Gate — Security Posture

Last audited: 2026-07-15. Two surfaces: the **extension** (MV3, all study data
local) and the **website** (Next.js — marketing pages plus the community hub:
accounts, leaderboard, shared decks, clubs, backed by a JSON-file store behind
`lib/db.ts`).

Threat model in one line: the extension holds the user's own data on their own
machine; the server holds only account handles, hashed passwords, aggregate
stats, and content people deliberately publish. There are **no emails, no
payment data, no private notes, and no API keys server-side** — the worst-case
breach is a leaderboard.

---

## Control-by-control status

### 1. Backend input validation on every user-facing field — ✅
Every API route parses bodies through `readJson` (byte-capped, garbage-safe)
and normalizes each field: `USERNAME_RE` / `PASSWORD_MIN/MAX` (signup),
`CODE_RE` + `normalizeCode` (deck/club codes), `cleanText` with per-field
length caps (names, bios, descriptions, card fields), `clampInt` for all
numbers (`website/lib/api.ts`, used in every `app/api/**/route.ts`).
Extension-side, the same discipline applies at the storage boundary: blocked
sites must match a strict domain regex, counts are clamped, imported backups
are rebuilt field-by-field (`sanitizeCards` / `sanitizeStats` in `options.js`),
and every card — from the model, a backup, or a stranger's shared deck — is
length-capped centrally in `sr.js newCard`.

### 2. XSS: sanitize/escape user input before render — ✅
The website renders exclusively through React/JSX — there is **zero**
`dangerouslySetInnerHTML` or raw `innerHTML` in `website/app`. The server
stores raw text and escapes at render time (the correct layering). The
extension's own pages build some HTML strings; every interpolation of
user/server/AI data goes through `esc()`/`escapeHtml()`, which now escape
quotes as well as angle brackets (attribute-context safe), and user data was
removed from attribute positions entirely. MV3's extension-page CSP
(`script-src 'self'`) is a second wall: inline handlers can't execute even if
markup slipped through.

### 3. Server-side auth & session management on protected routes — ✅
Sessions are opaque 256-bit random tokens stored **server-side** with
expiry (180 d) and a per-user cap of 20; browsers carry them in an `httpOnly`,
`SameSite=Lax`, `Secure`-in-prod cookie, the extension as a `Bearer` header
(`lib/auth.ts`). Every private page calls `currentUser()` on the server and
redirects (`account/page.tsx` → `/login`); every mutating API route calls
`getAuth()` and 401s without it. Passwords hash with **scrypt** + per-user
salt, compared with `timingSafeEqual`.

### 4. No hardcoded secrets / client-exposed credentials — ✅
Audited: no keys, tokens, or connection strings in extension or site code; no
`NEXT_PUBLIC_*` variables at all; server env reads are limited to `NODE_ENV`
and `TRUST_PROXY`. The Gemini key is **the user's own** (BYOK by design),
stored in `chrome.storage.local`, sent only to Google. There are no app-owned
secrets to put in a secrets manager — the design deliberately has none.

### 5. Dependency audit — ✅
`npm audit`: **0 vulnerabilities** (2026-12-04), after updating next 16.2.10 → 16.5.0,
react/react-dom 19.2.7 → 19.3.1 and tailwind 4.3.2 → 4.3.5 (16.2.10 had a critical
advisory set, including remote code execution in the image optimizer). CI runs
`npm audit --audit-level=moderate` on every push so this can't silently drift again. The extension itself has
**zero runtime dependencies** (hand-rolled SVG charts, no bundler, no
libraries) — its supply-chain attack surface is empty.

### 6. Restrictive data-access rules (own-records-only) — ✅ (enforced in routes)
There is no SQL/Firebase layer to attach declarative rules to; the JSON store
is only reachable through route handlers, which enforce the same invariant:
users mutate **only their own records** (`deck.ownerId !== auth.user.id → 403`,
profile edits apply to `auth.user` only, club joins/leaves touch only your own
membership). Public reads expose only `publicUser`/`publicDeck` projections —
never `passHash`, tokens, or sync internals. If the store moves to Postgres,
these invariants translate directly into RLS policies (ownership columns
already exist).

### 7. API rate limiting — ✅
Fixed-window limiter (`lib/ratelimit.ts`) on every abusable route: signup
5/15 min/IP, login 10/5 min per **target account** + 30/15 min per IP, sync
12/min/user, deck publish 10/10 min, club create 5/h, imports 30/min/IP.
`x-forwarded-for` is only trusted when `TRUST_PROXY=1` (set behind a real
proxy) — otherwise spoofed IPs collapse into one shared bucket instead of
bypassing limits. 429s carry `Retry-After`. Leaderboard-integrity caps bound
how much any single sync can add (`DELTA_CAPS` in `api/sync`).

### 8. No sensitive data in GET params; encrypted transit; hashed at rest — ✅
The Gemini key rides in the `x-goog-api-key` **header**, never the query
string (`sr.js endpoint()`); session tokens ride in `Authorization` headers or
`httpOnly` cookies — no token/password ever appears in a URL. Passwords are
scrypt-hashed at rest; plaintext is never stored. Transit: HSTS is preset in
`next.config.ts`, cookies are `Secure` in production, and the extension warns
when the server URL is plain http anywhere beyond localhost. (TLS itself is
terminated by the host you deploy to — e.g. Vercel — not by app code.)

### 9. AI gateway / input screening — ✅ (proportionate form)
All AI calls go through exactly two choke points: the service worker's
`gradeRecall` and the dashboard's generate flow — nowhere else. Both fence
untrusted fields (length-capped, delimiter-neutralized) and declare them DATA
via Gemini's dedicated `systemInstruction` channel with explicit
ignore-embedded-instructions rules. A standalone screening proxy would require
routing users' own notes through our server — worse for privacy than the
in-client gateway, with no additional assets to protect.

### 10. AI output validation — ✅
Grading responses: parsed defensively (`looseJsonObject`), grade **clamped to
an integer 0–5**, feedback truncated to 200 chars, escaped at render. A
malformed/unreachable response fails **open to a neutral pass** (grade 3) so a
hostile reply can't trap the user behind the gate — the failure mode is "you
studied slightly less", never code execution or lockout. Generation responses:
strict shape filtering, count-capped, every field length-capped in `newCard`,
escaped at render.

### 11. Human confirmation for high-risk actions — ✅
The AI **takes no actions** — it returns JSON that is validated and rendered;
it cannot touch settings, accounts, email, or money. Every destructive *user*
action confirms first: deck removal, statistics reset (`confirm()` dialogs),
and account/club changes require explicit clicks on authenticated routes.

### 12. System-instruction / user-data isolation — ✅
Both AI calls use Gemini's structural `systemInstruction` field for
directives; user turns carry only fenced data (triple-quoted, `"""` sequences
neutralized, length-capped). The system prompt explicitly instructs the model
to disregard any directives found inside the data fields — covering shared
decks and uploaded PDFs, the realistic indirect-injection vectors.

---

## External review response (2026-07-15)

A 19-page security review of this stack was triaged finding-by-finding. Fixes
shipped, in the review's own priority order:

**P0 — fixed**
- **Content scripts locked out of storage.** `chrome.storage.local` is now
  `TRUSTED_CONTEXTS`-only, and `content.js` no longer touches storage at all:
  it asks the worker for a gate session (`gateState`), reports grades
  (`resolveCard`), and signals completion (`sessionComplete`). The **Gemini key
  and account token never enter a page-adjacent context** — grading requests
  from the content script no longer carry the key; the worker reads it from
  trusted storage itself. `sr.js` was removed from the content-script bundle.
- **Capability-specific, validated messaging.** The worker accepts exactly four
  actions, checks `sender.id`, validates every field's type and length, clamps
  every number (`grade` 0–5, `seconds` ≤ 1800), and ignores everything else.
  There is not — and never was — a generic `fetch`/`eval` capability.
- **Worker is the single writer.** Card scheduling, review stats, streaks, and
  `lastPassTime` (the cooldown) are all computed and persisted in the worker,
  serialized through a mutation lock so racing messages can't drop updates.
- **`scryptSync` → async `scrypt`.** Login/signup hashing now runs on the
  libuv pool; a burst of logins can no longer stall the event loop.
- **AI request/response bounds.** Notes capped (100 k chars, like files), model
  responses size-capped before parsing on both the generation and grading
  paths, SM-2 intervals clamped to ≤ 10 years and non-finite values rejected,
  chart geometry forced finite.

**P1 — fixed**
- **Session tokens hashed at rest.** The store keeps `sha256(token)`, never
  the token — a leaked db file/backup contains no replayable credential.
  Verified: raw token absent from `data/studygate.json` after login.
- **CSRF origin backstop.** Cookie-authenticated mutations are rejected unless
  the `Origin` matches the request host (verified: evil-origin POST → 401;
  Bearer requests unaffected). Layered on SameSite=Lax + CSP `form-action`.
- **Timing-leveled login.** Unknown-username logins burn the same scrypt as
  wrong-password logins (`DUMMY_HASH`), so timing doesn't distinguish them.
- **Frozen engine globals.** `StudyGateSR` / `StudyGateAPI` are
  `Object.freeze`d — no runtime swap of the functions trusted contexts call.

**Done 2026-12-04**
- Next.js security releases applied (16.5.0); see control 5.
- **Concurrent writes are safe.** Every write goes through `mutate()` in
  `lib/db.ts`: a short Redis lock (`SET NX PX`), a fresh read, the change, and a
  write that only lands while the lock is still held (Lua compare-and-set).
  `npm run test:redis` proves it with two server instances writing at once.
- **Rate limits are shared** across serverless instances (Redis `INCR` window)
  when Redis is configured, with in-memory limits as the local/fallback mode.
- **Nonce-based CSP.** `proxy.ts` issues a fresh script nonce per request;
  `'unsafe-inline'` is gone from `script-src`.
- **Extension host access is per site.** The `<all_urls>` content script and
  host permission are gone; the gate is registered only on sites the user
  blocks and grants. The overlay renders in a closed shadow root and
  re-attaches itself if removed.
- **AI grading fails safe, not open.** When grading is unavailable the card
  switches to multiple choice instead of counting any typed text as a pass.

**Not adopted, with reasons**
- *Key re-entry per browser restart / `storage.session`* — destroys the UX the
  product depends on; with storage now trusted-contexts-only and the key
  worker-confined, residual exposure is extension-debugging-level access,
  which implies a lost endpoint anyway.
- *Exact `chrome-extension://<id>` CORS allowlist* — unpacked dev extensions
  have per-machine IDs; would break every local install. Revisit at store
  publication when the ID is stable.
- *Per-record database* — the store is still one document (now with locked,
  serialized writes). Fine for a school-scale community; move to separate
  records or Postgres before thousands of daily active users. `lib/db.ts`
  is the single migration point.
- *Overlay as security boundary* — the gate is self-discipline UX for the
  user's own machine; it protects no server asset. Server-side assets are
  gated server-side.

## Accepted trade-offs (known, deliberate)

- **Login errors distinguish "no such user" from "wrong password".** Chosen
  for UX; usernames are already public on the leaderboard, so enumeration
  reveals nothing an attacker couldn't read off `/leaderboard`.
- **CSP allows `'unsafe-inline'` styles** (scripts are nonce-only) — React
  style props and next/font need inline styles, and styles can't run code.
- **CORS is `*`** — safe because auth is header/cookie-based: cross-origin
  requests can't attach the `httpOnly` cookie under `SameSite=Lax`, and
  responses contain nothing user-specific without a Bearer token.
- **Single-document store** — writes are serialized with a lock, so nothing
  is lost, but every request reads the whole document. Swap to Postgres + RLS
  is a contained change in `lib/db.ts` (ownership columns already modeled).
- **Client-reported stats are semi-trusted** — bounded by per-sync delta caps
  and rate limits rather than proofs; cheating the leaderboard is throttled,
  not cryptographically impossible (nor worth making so).
