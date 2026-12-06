# Deploying Study Gate

Two pieces ship separately: the **website** (`website/`, Next.js) and the
**extension** (repo root, loaded into Chrome). The website must go live first;
the extension then points at it.

## 1. Put the site on Vercel

1. Push this repo to GitHub.
2. Go to [vercel.com/new](https://vercel.com/new) and import the repo.
3. **Set "Root Directory" to `website`** (the repo root is the extension, not
   the app). Vercel auto-detects Next.js; deploy.

The site now works: landing page, privacy, terms, and all pages render. But
community accounts are still **read-only** (signup returns a clear
"not connected yet" message) because Vercel has no persistent disk.

## 2. Turn on accounts (one integration, free)

1. In your Vercel project: **Storage → Create Database → Upstash (Redis)**,
   free plan.
2. Connect it to the project. This injects the env vars the site looks for
   (`KV_REST_API_URL` / `KV_REST_API_TOKEN`, or the `UPSTASH_*` pair).
3. Redeploy.

That's it. The store detects the env vars and keeps all data in Redis:
signups, sessions, decks, clubs, and the leaderboard survive every deploy and
serverless cold start. Check `https://your-app.vercel.app/api/health`; it
should say `"storage": "writable"`.

## 3. Optional polish

- **SITE_URL** env var: set it to `https://www.studygate.site` so link previews and
  the sitemap use the production domain.
- **Custom domain**: add it in Vercel → Domains, then update SITE_URL.

## 4. Point the extension at the deployed site

Published extension builds use `https://www.studygate.site` by default. Existing
installs that saved the old localhost default migrate automatically. For local
development, set **Community > Advanced > Server URL** to
`http://localhost:3000` after the production migration has run once.

## 5. Package the extension for the Chrome Web Store

```bash
powershell -ExecutionPolicy Bypass -File package-extension.ps1
```

This stages only the files the extension runs (no website, brand sources, or
docs) and writes `study-gate-v<version>.zip` next to it. Upload that at
[chrome.google.com/webstore/devconsole](https://chrome.google.com/webstore/devconsole).

Everything the listing form asks for, including permission justifications and
the privacy-practices answers, is written out in [STORE-LISTING.md](STORE-LISTING.md).

---

## Launch checklist

Ordered by dependency: each step unblocks the next.

**Site**
- [ ] Site deployed on Vercel with Root Directory set to `website`
- [ ] Upstash Redis connected, then **redeployed**, and
      `/api/health` reports `"storage": "writable"`
- [ ] Signed up on the deployed site (local dev accounts do not exist there)
- [ ] `SITE_URL` env var set to the real domain so link previews resolve

**Extension**
- [ ] `DEFAULT_BASE` in [api.js](api.js) points at the deployed site
- [ ] Loaded unpacked in Chrome and run end-to-end at least once:
      block a site, get gated, answer a card, confirm it unlocks
- [ ] Signed in from Options → Community and confirmed stats sync to the site
- [ ] Five screenshots captured at 1280×800 (shot list in STORE-LISTING.md)

**Store**
- [ ] $5 developer registration paid
- [ ] `package-extension.ps1` run and the zip uploaded
- [ ] Privacy policy URL (`https://your-domain/privacy`) loads publicly

**Housekeeping**
- [ ] Next.js security release applied: `npm install next@latest` in `website/`,
      rebuild, redeploy
- [x] Old `landing.html` removed (December 2026 update)

---

## Alternative: a host with a disk

On Railway, Render, Fly, or any VPS you can skip Redis entirely: mount a
persistent volume and set `STUDYGATE_DATA_DIR=/path/to/volume`. The store
falls back to its JSON file, atomically flushed on every write.

## Scale note

The store is one JSON document. Writes take a short Redis lock and are
applied one at a time, so concurrent serverless instances never overwrite
each other (`npm run test:redis` checks this with two instances). Every
request still reads the whole document, so if the community grows into the
thousands of active users, swap `website/lib/db.ts` for a per-record or SQL
database; the helpers all take the store as a parameter, so the swap stays
confined to that one file.

## If the live site shows errors

Open `https://www.studygate.site/api/health`. If it says `"storage": "error"`
with `"mode": "redis"`, the site can't reach its Upstash database (it was
deleted, archived for inactivity, or its credentials changed):

1. Vercel → the project → **Storage**. Check the Upstash database is listed
   and active. If it's gone, **Create Database → Upstash (Redis)** and connect
   it to Production and Preview.
2. **Redeploy** (env vars only reach new deployments).
3. Reload `/api/health` and confirm `"storage": "writable"`.

While storage is down, the landing, privacy, terms, login and signup pages
still load, and community pages show a "temporarily unavailable" message.
