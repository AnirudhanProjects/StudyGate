# Study Gate website and community backend

This Next.js app contains the Study Gate marketing site and community features for the
Chrome extension: accounts, leaderboards, public profiles, shared decks, and study clubs.
Passwords use scrypt and sessions use opaque, server-side tokens.

## Local development

Requirements: Node.js 20.9 or newer.

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. In the extension, open **Manage decks & analytics**, then
**Community**, to create an account and connect it to this server. The extension syncs
aggregate study totals. Notes and the Gemini API key stay in the browser.

## Release checks

Run these before deployment:

```bash
npm audit --audit-level=moderate
npm run test:release
npm run build
```

`test:release` expects the app at `http://localhost:3000`. Set `TEST_BASE_URL` to test a
different origin. `npm run test:redis` (after `npm run build`) starts two production
servers against a local Redis stand-in and checks that concurrent writes all persist.

## Production deployment

On Vercel, connect an Upstash Redis database from the Vercel Marketplace. The integration
must provide either `KV_REST_API_URL` and `KV_REST_API_TOKEN`, or
`UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`.

1. Connect Upstash Redis to the Production and Preview environments in Vercel.
2. Redeploy after connecting it so the functions receive the new variables.
3. Set `TRUST_PROXY=1` because Vercel overwrites `X-Forwarded-For`.
4. Open `GET /api/health` and confirm that `mode` is `redis` and `storage` is `writable`.
5. Point the extension's Community server URL at the deployed HTTPS origin.

For a long-running Node.js host instead, set `STUDYGATE_DATA_DIR` to a persistent, writable
volume and use the remaining variables in `.env.example`.

The Redis backend stores the database as one document. Writes go through `mutate()`,
which takes a short Redis lock so concurrent serverless instances apply changes one at a
time, and rate limits are shared through Redis. Before sustained traffic in the thousands
of active users, move users, sessions, decks, and clubs to separate records.

## Project layout

```text
lib/db.ts          Persistent store and ranking helpers
lib/auth.ts        Password hashing and token/cookie sessions
lib/api.ts         API response, CORS, and input helpers
lib/ratelimit.ts   Rate limits (shared via Redis on Vercel, in-memory locally)
proxy.ts           Per-request Content-Security-Policy nonce

app/page.tsx       Landing page
app/(hub)/         Community pages
app/api/           Account, sync, leaderboard, deck, and club APIs
tests/             Release regression audit
```
