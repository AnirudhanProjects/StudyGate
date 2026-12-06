/*
 * sr.js — Study Gate shared spaced-repetition core (SM-2 variant)
 *
 * Loaded in two contexts:
 *   - service worker    (via importScripts in background.js)
 *   - extension pages   (via <script src="sr.js"> in options/popup)
 * The gate's content script deliberately does NOT load it: the worker makes
 * every scheduling decision and hands the page only what it must render.
 *
 * It attaches to `self`, so the same code runs in both with no bundling, and
 * the unit tests in tests/ load it the same way.
 */
(function (root) {
    "use strict";

    const DAY = 24 * 60 * 60 * 1000;

    // Gemini models, tried in order. "gemini-flash-latest" is Google's moving
    // alias for the newest Flash model, so the extension keeps working when
    // older versions are retired; the pinned model is a fallback in case the
    // alias is ever unavailable. Users can put a specific model first under
    // Settings > Advanced (stored as `geminiModel`).
    const MODELS = ["gemini-flash-latest", "gemini-2.5-flash"];
    const MODEL = MODELS[0];
    const MODEL_RE = /^[a-z0-9][a-z0-9.-]{1,63}$/;

    // The API key travels in the x-goog-api-key header, never the URL — query
    // strings leak into logs and proxies, headers don't.
    function endpoint(model) {
        return "https://generativelanguage.googleapis.com/v1beta/models/" +
            (model || MODEL) + ":generateContent";
    }

    function modelOrder(preferred) {
        const first = typeof preferred === "string" && MODEL_RE.test(preferred.trim())
            ? [preferred.trim()] : [];
        return first.concat(MODELS.filter(function (m) { return first.indexOf(m) < 0; }));
    }

    // "This model doesn't exist / isn't available to you": try the next one.
    function isModelMissing(status, json) {
        if (status === 404) return true;
        const msg = String((json && json.error && json.error.message) || "");
        return status === 400 && /not found|not supported|unknown model|no longer available|is not available/i.test(msg);
    }

    /*
     * POST a generateContent request, falling back through the model list when
     * a model has been retired. Resolves { res, json, model } for the first
     * model that exists (successful or not); network errors reject.
     */
    async function generate(key, body, opts) {
        const o = opts || {};
        const order = modelOrder(o.preferredModel);
        let last = null;
        for (let i = 0; i < order.length; i++) {
            const res = await fetch(endpoint(order[i]), {
                method: "POST",
                headers: { "Content-Type": "application/json", "x-goog-api-key": key },
                body: JSON.stringify(body),
                signal: o.signal
            });
            let json = {};
            try { json = await res.json(); } catch (e) { /* empty or non-JSON body */ }
            last = { res: res, json: json, model: order[i] };
            if (!isModelMissing(res.status, json)) return last;
        }
        return last;
    }

    // Structured-output schemas: the API itself guarantees this JSON shape,
    // so the loose parsers below are only a safety net.
    const CARD_SCHEMA = {
        type: "ARRAY",
        items: {
            type: "OBJECT",
            properties: {
                q: { type: "STRING" },
                a: { type: "STRING" },
                o: { type: "ARRAY", items: { type: "STRING" } }
            },
            required: ["q", "a", "o"]
        }
    };
    const GRADE_SCHEMA = {
        type: "OBJECT",
        properties: {
            grade: { type: "INTEGER" },
            feedback: { type: "STRING" }
        },
        required: ["grade", "feedback"]
    };

    /*
     * Does a page's hostname fall under a blocked site? Exact domain or any
     * subdomain: "youtube.com" gates m.youtube.com, but "x.com" must not gate
     * netflix.com or dropbox.com.
     */
    function hostMatches(host, site) {
        const h = String(host || "").toLowerCase().replace(/\.$/, "");
        const s = String(site || "").toLowerCase().replace(/^www\./, "");
        if (!h || !s) return false;
        return h === s || h.endsWith("." + s);
    }

    // Chrome match patterns covering a blocked site and its subdomains.
    function sitePatterns(site) {
        return ["*://" + site + "/*", "*://*." + site + "/*"];
    }

    function uid() {
        return "c_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    }

    /* ------------------------------------------------------- file uploads ---
     * Limits chosen so a single Gemini request stays well under the inline-data
     * ceiling and doesn't time out: a handful of files, a sane total size.
     */
    const UPLOAD = {
        MAX_FILES: 5,
        MAX_TOTAL_BYTES: 12 * 1024 * 1024, // 12 MB across all files
        IMAGE_TYPES: ["image/png", "image/jpeg", "image/webp", "image/heic", "image/heif"],
        PDF_TYPES: ["application/pdf"],
        TEXT_EXT: [".txt", ".md", ".markdown", ".csv", ".rtf"]
    };

    // How should this file be sent to Gemini? Returns "image" | "pdf" | "text" | null.
    function classifyFile(file) {
        const type = (file.type || "").toLowerCase();
        const name = (file.name || "").toLowerCase();
        if (UPLOAD.IMAGE_TYPES.includes(type)) return "image";
        if (UPLOAD.PDF_TYPES.includes(type) || name.endsWith(".pdf")) return "pdf";
        if (type.startsWith("text/") || UPLOAD.TEXT_EXT.some(function (e) { return name.endsWith(e); }))
            return "text";
        return null;
    }

    function humanSize(bytes) {
        if (bytes < 1024) return bytes + " B";
        if (bytes < 1024 * 1024) return Math.round(bytes / 1024) + " KB";
        return (bytes / (1024 * 1024)).toFixed(1) + " MB";
    }

    /* ----------------------------------------------------- quota watch ---
     * The free Gemini tier rate-limits (HTTP 429 / RESOURCE_EXHAUSTED). When
     * that happens the gate falls back to multiple choice until the quota
     * window resets, instead of burning every card on doomed recall calls.
     */
    function isQuotaError(status, json) {
        if (status === 429) return true;
        const e = json && json.error;
        return !!(e && (e.code === 429 || e.status === "RESOURCE_EXHAUSTED"));
    }

    // How long to back off. Honors the API's RetryInfo when present,
    // else 15 minutes; capped at 6 hours.
    function quotaRetryMs(json) {
        try {
            const details = (json && json.error && json.error.details) || [];
            for (let i = 0; i < details.length; i++) {
                const d = details[i];
                if (String(d["@type"] || "").indexOf("RetryInfo") >= 0 && d.retryDelay) {
                    const s = parseFloat(d.retryDelay);
                    if (isFinite(s) && s > 0) return Math.min(s * 1000 + 5000, 6 * 60 * 60 * 1000);
                }
            }
        } catch (e) { /* fall through to default */ }
        return 15 * 60 * 1000;
    }

    /* --------------------------------------------------- tolerant JSON ---
     * Models wrap JSON in fences, prose, or stray characters. These pull the
     * first well-formed array/object out of whatever came back.
     */
    function looseJsonArray(raw) {
        const s = String(raw == null ? "" : raw).replace(/```json|```/gi, "").trim();
        if (!s) return null;
        try { const v = JSON.parse(s); if (Array.isArray(v)) return v; } catch (e) { /* fall through */ }
        const a = s.indexOf("["), b = s.lastIndexOf("]");
        if (a >= 0 && b > a) {
            try { const v = JSON.parse(s.slice(a, b + 1)); if (Array.isArray(v)) return v; } catch (e) { /* no */ }
        }
        return null;
    }

    function looseJsonObject(raw) {
        const s = String(raw == null ? "" : raw).replace(/```json|```/gi, "").trim();
        if (!s) return null;
        try { const v = JSON.parse(s); if (v && typeof v === "object" && !Array.isArray(v)) return v; } catch (e) { /* fall through */ }
        const a = s.indexOf("{"), b = s.lastIndexOf("}");
        if (a >= 0 && b > a) {
            try { const v = JSON.parse(s.slice(a, b + 1)); if (v && typeof v === "object") return v; } catch (e) { /* no */ }
        }
        return null;
    }

    // Build a fresh card from raw generated content. Content can come from the
    // model, a backup, or a stranger's shared deck — every field is length-capped
    // here so no path can write unbounded strings into storage.
    function newCard(q, a, o, deck) {
        const now = Date.now();
        return {
            id: uid(),
            q: String(q || "").trim().slice(0, 1000),
            a: String(a || "").trim().slice(0, 1000),
            o: Array.isArray(o)
                ? o.filter(Boolean).slice(0, 3).map(function (x) { return String(x).slice(0, 1000); })
                : [],
            deck: ((deck && String(deck).trim()) || "General").slice(0, 80),
            // SM-2 scheduling state
            ef: 2.5,        // easiness factor
            interval: 0,    // current interval in days
            reps: 0,        // consecutive successful reviews
            lapses: 0,      // times forgotten
            due: now,       // next review timestamp (new cards are due now)
            createdAt: now,
            lastReviewed: null,
            lastGrade: null,
            history: []     // [{ ts, grade, mode }]
        };
    }

    /*
     * Apply an SM-2 grade (0..5) and return an updated card.
     *   5 perfect · 4 correct w/ hesitation · 3 correct w/ difficulty
     *   2 wrong but familiar · 1 wrong · 0 blackout
     * A grade < 3 is a lapse: the card resets and comes back fast.
     */
    function schedule(card, grade, mode) {
        const now = Date.now();
        const g = Math.max(0, Math.min(5, Math.round(grade)));
        let ef = card.ef || 2.5;
        let interval = card.interval || 0;
        let reps = card.reps || 0;
        let lapses = card.lapses || 0;

        if (g < 3) {
            reps = 0;
            interval = 1;          // resurface tomorrow
            lapses += 1;
        } else {
            reps += 1;
            if (reps === 1) interval = 1;
            else if (reps === 2) interval = 6;
            else interval = Math.round(interval * ef);
            ef = ef + (0.1 - (5 - g) * (0.08 + (5 - g) * 0.02));
            if (ef < 1.3) ef = 1.3;
        }
        // Bound the schedule: corrupt inputs (NaN, huge imports) must never
        // push a card decades out or into non-finite arithmetic.
        if (!Number.isFinite(interval) || interval < 0) interval = 1;
        if (interval > 3650) interval = 3650;

        return Object.assign({}, card, {
            ef: Math.round(ef * 1000) / 1000,
            interval,
            reps,
            lapses,
            due: now + interval * DAY,
            lastReviewed: now,
            lastGrade: g,
            history: (card.history || []).concat([{ ts: now, grade: g, mode: mode || "mcq" }]).slice(-40)
        });
    }

    function isDue(card, now) {
        return (card.due || 0) <= (now || Date.now());
    }

    function dueCards(cards, now) {
        const t = now || Date.now();
        return (cards || []).filter(function (c) { return (c.due || 0) <= t; });
    }

    /*
     * Choose the cards for one gate session.
     * Priority: most-overdue first, then brand-new, then soonest-due to fill.
     * Avoids repeating cards seen in the last few sessions when alternatives exist.
     */
    function pickSession(cards, n, recentIds) {
        if (!cards || cards.length === 0) return [];
        const want = Math.max(1, n || 3);
        const now = Date.now();
        const recent = new Set(recentIds || []);

        const score = function (c) {
            const overdueDays = ((now - (c.due || now)) / DAY);
            const isNew = (c.reps || 0) === 0;
            // higher score = pick sooner
            return (overdueDays) + (isNew ? 0.5 : 0) + (recent.has(c.id) ? -100 : 0);
        };

        const due = cards.filter(function (c) { return isDue(c, now); });
        let pool = due.length >= want
            ? due.slice()
            : cards.slice().sort(function (a, b) { return (a.due || 0) - (b.due || 0); });

        pool.sort(function (a, b) { return score(b) - score(a); });
        const picked = pool.slice(0, want);

        // light shuffle so order isn't identical every time
        for (let i = picked.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            const tmp = picked[i]; picked[i] = picked[j]; picked[j] = tmp;
        }
        return picked;
    }

    // Estimated mastery of a single card, 0..1.
    function mastery(card) {
        const efPart = Math.min(1, ((card.ef || 2.5) - 1.3) / (2.8 - 1.3));
        const repPart = Math.min(1, (card.reps || 0) / 5);
        return Math.round((0.55 * repPart + 0.45 * efPart) * 100) / 100;
    }

    // A card counts as "mastered" once it survives a few reps with a healthy interval.
    function isMastered(card) {
        return (card.reps || 0) >= 3 && (card.interval || 0) >= 6;
    }

    // Group cards by deck with aggregate stats — feeds the dashboard.
    function deckSummary(cards) {
        const map = {};
        (cards || []).forEach(function (c) {
            const d = c.deck || "General";
            if (!map[d]) map[d] = { deck: d, total: 0, mastered: 0, due: 0, masterySum: 0 };
            map[d].total += 1;
            map[d].masterySum += mastery(c);
            if (isMastered(c)) map[d].mastered += 1;
            if (isDue(c)) map[d].due += 1;
        });
        return Object.keys(map).map(function (k) {
            const s = map[k];
            s.mastery = s.total ? s.masterySum / s.total : 0;
            return s;
        }).sort(function (a, b) { return b.total - a.total; });
    }

    // Cards becoming due over the next `days` days — feeds the forecast chart.
    function forecast(cards, days) {
        const n = days || 7;
        const now = Date.now();
        const buckets = new Array(n).fill(0);
        let overdue = 0;
        (cards || []).forEach(function (c) {
            const delta = (c.due || now) - now;
            if (delta <= 0) { overdue += 1; return; }
            const idx = Math.floor(delta / DAY);
            if (idx < n) buckets[idx] += 1;
        });
        return { overdue: overdue, buckets: buckets };
    }

    // Migrate the legacy flat `questions` array into scheduled cards.
    function migrateQuestions(questions, deck) {
        return (questions || [])
            .filter(function (q) { return q && q.q && q.a; })
            .map(function (q) { return newCard(q.q, q.a, q.o, deck || "Imported"); });
    }

    // Frozen so page-world script (or any later XSS) can't swap the engine's
    // functions out from under the trusted contexts that share this global.
    root.StudyGateSR = Object.freeze({
        DAY: DAY,
        MODEL: MODEL,
        MODELS: MODELS,
        MODEL_RE: MODEL_RE,
        UPLOAD: UPLOAD,
        endpoint: endpoint,
        modelOrder: modelOrder,
        isModelMissing: isModelMissing,
        generate: generate,
        CARD_SCHEMA: CARD_SCHEMA,
        GRADE_SCHEMA: GRADE_SCHEMA,
        hostMatches: hostMatches,
        sitePatterns: sitePatterns,
        classifyFile: classifyFile,
        humanSize: humanSize,
        looseJsonArray: looseJsonArray,
        looseJsonObject: looseJsonObject,
        isQuotaError: isQuotaError,
        quotaRetryMs: quotaRetryMs,
        newCard: newCard,
        schedule: schedule,
        isDue: isDue,
        dueCards: dueCards,
        pickSession: pickSession,
        mastery: mastery,
        isMastered: isMastered,
        deckSummary: deckSummary,
        forecast: forecast,
        migrateQuestions: migrateQuestions
    });
})(typeof self !== "undefined" ? self : this);
