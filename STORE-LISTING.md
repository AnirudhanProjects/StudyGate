# Chrome Web Store submission pack

Everything the listing form asks for. Assets are in `brand/store/`.

---

## Assets (built, correct dimensions verified)

| Field | File | Size |
|---|---|---|
| Store icon | `brand/store/store-icon-128.png` | 128×128 |
| Small promo tile | `brand/store/promo-small-440x280.png` | 440×280 |
| Marquee promo tile (optional) | `brand/store/promo-marquee-1400x560.png` | 1400×560 |
| Screenshots | **you need to capture these** | 1280×800 |

Regenerate any of them with `node brand/build-brand.mjs`.

---

## Screenshots: the shot list

Chrome requires at least one at **1280×800**; five is the max and worth using.
Set your browser window so the page area is 1280×800 (or capture larger and
scale down). Suggested order, because the store shows them in sequence:

1. **The gate, mid-review.** Go to a blocked site so the overlay appears on a
   free-recall card, with the question visible and an answer half-typed. This
   is the whole product in one image — lead with it.
2. **The gate, graded.** Same overlay right after submitting: the 0–5 pips and
   Gemini's feedback line showing.
3. **The dashboard.** Options page scrolled to the metrics row + activity
   heatmap. Use an account with real history so it isn't all zeros.
4. **Deck generation.** The "Generate cards from notes" card with notes pasted
   in, or a PDF dropped on the upload zone.
5. **The popup.** Toolbar popup open showing cards due, streak, and the
   sparkline.

Avoid: empty states, zeroed stats, placeholder text, or your API key on screen.

---

## Listing copy

**Name**
```
Study Gate
```

**Short description** (132 char max — this is 118)
```
Blocks distracting sites until you review your own notes. Spaced repetition turns procrastination into study time.
```

**Category:** Productivity
**Language:** English

**Detailed description**
```
Study Gate is a website blocker with a twist: instead of just saying "no," it
asks you a question.

Try to open a site you lose hours to and Study Gate intercepts it with a short
review drawn from your own study material. Answer correctly and the site
unlocks for as long as you choose. The friction isn't busywork, it's the thing
you were already trying to learn.

HOW IT WORKS

1. Feed it your material. Paste notes, or drop in PDFs, lecture slides, even
   photos of handwritten pages. Google's Gemini reads them and writes the deck.
2. Block your time-sinks. YouTube, Instagram, Reddit, TikTok, whatever quietly
   eats your hours.
3. Get gated. Opening one triggers a short review of the cards you're due for.
4. Learn. Spaced repetition schedules each card for the best day to see it
   again.

WHAT MAKES IT DIFFERENT

- Real spaced repetition. Every question is a scheduled card on an SM-2
  algorithm. Get it right and the interval grows: 1 day, 6 days, 16, 45, 131.
  Miss it and it comes back tomorrow.
- Free recall, not just multiple choice. Once a card is familiar you type the
  answer from memory and Gemini grades it 0 to 5 with feedback. Nothing to
  guess your way through.
- Progress worth screenshotting. Minutes reclaimed from distraction, mastery
  per topic, streaks, and a retention forecast.
- Optional community. Make an account for a global leaderboard spot, a
  shareable profile, published decks, and study clubs with your classmates.

YOUR DATA STAYS YOURS

Your notes, uploaded files, and generated cards never touch our servers. They
live in your browser's local extension storage. Card generation and grading use
your own free Google Gemini API key, sent directly from your browser to Google.

An account is entirely optional and needs no email address, only a username and
password. If you make one, we store your username, display name, optional bio,
and aggregate study stats. Nothing else. You can delete it, and everything
attached to it, from your account page at any time.

REQUIREMENTS

A free Google Gemini API key (aistudio.google.com/app/apikey) for card
generation and AI grading. Multiple-choice review works without one.
```

---

## Single purpose

The store requires one sentence. Use:

```
Study Gate blocks user-selected websites until the user completes a short
spaced-repetition review of their own study material.
```

---

## Permission justifications

The reviewer reads these. Vague answers cause rejections; these are specific.

**`storage`**
```
Stores the user's flashcard decks, spaced-repetition schedule, blocked site
list, review statistics, and settings locally in the browser. Storage is
restricted to trusted extension contexts.
```

**`scripting`**
```
Registers the review-gate content script only on the specific sites the user
adds to their block list (chrome.scripting.registerContentScripts), instead of
injecting a script into every page.
```

**`optional_host_permissions: *://*/*`**
```
Nothing is granted at install. When the user adds a site to their block list,
the extension requests access to that one site (e.g. *://youtube.com/* and its
subdomains) so it can show the review gate there. Access is released when the
site is unblocked. The gate does not read, collect, or transmit page content.
```

**`host_permissions: https://generativelanguage.googleapis.com/*`**
```
Sends the user's own study notes to Google's Gemini API, using an API key the
user supplies, to generate flashcards and to grade typed free-recall answers.
Requests are made from the extension's service worker directly to Google.
```

**Remote code:** No. All code is bundled in the package; nothing is fetched
and executed at runtime.

---

## Privacy practices form

- **Privacy policy URL:** `https://YOUR-DOMAIN/privacy` (must be publicly
  reachable before you submit)
- **Does it collect user data?** Yes, but only if the user creates an optional
  account.

Tick only these categories:

| Category | Collected? | Why |
|---|---|---|
| Personally identifiable information | **Yes** | Username, display name, optional bio (no email address) |
| Authentication information | **Yes** | Password, stored salted + scrypt-hashed |
| User activity | **Yes** | Aggregate study counts for the leaderboard |
| Website content | **No** | Notes go from the user's browser to Google, never to our servers |
| Web history | **No** | The blocked-site list stays in local storage and is never transmitted |
| Health, financial, location, personal communications | **No** | |

All three certifications apply and can be ticked truthfully:
- Data is not sold to third parties.
- Data is not used for purposes unrelated to the item's single purpose.
- Data is not used to determine creditworthiness or for lending.

---

## Before you click Submit

- [ ] `DEFAULT_BASE` in `api.js` points at the deployed site, not localhost
- [ ] The privacy policy URL loads publicly
- [ ] Zip the extension **without** `website/`, `brand/`, `node_modules/`,
      `*.md`, or `.claude/` (see the packaging command in DEPLOY.md)
- [ ] Load the zip unpacked once more and run one full gate session
- [ ] $5 one-time Chrome Web Store developer registration fee is paid

Review usually takes a few days. Version 4.1 requests no broad host access
at install, which usually means a faster review than 4.0's `<all_urls>`.
