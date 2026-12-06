/*
 * content.js — Study Gate
 *
 * When you open a blocked site, this intercepts the page and presents a short
 * review session drawn from YOUR study material, scheduled by spaced repetition.
 * Pass the session and the site unlocks for the cooldown window.
 *
 * Security model: this file runs in the (untrusted) page world, so it holds NO
 * secrets and touches NO storage. All state lives behind the service worker —
 * the content script asks for a gate session, reports grades, and renders.
 * The Gemini key never enters this context.
 *
 * Two review modes:
 *   - mcq    : multiple choice (fast warm-up)
 *   - recall : you type the answer, Gemini grades it 0–5 (ungameable)
 *
 * The overlay lives in a CLOSED shadow root on a host element: page CSS can't
 * restyle it, page scripts can't reach inside it, and if the host element is
 * removed it is put straight back until the session is passed.
 */

let SESSION = null; // active session state, set when the gate is shown
let HOST = null;    // the overlay's host element in the page
let ROOT = null;    // its closed shadow root (all overlay lookups go through here)
let GUARD = null;   // MutationObserver that re-attaches a removed overlay

const $g = (id) => (ROOT ? ROOT.getElementById(id) : null);

// The Open Book Gate mark, inlined so the overlay needs no web-accessible
// resource (nothing extra for a host page to fingerprint). Fills are also
// pinned in content.css so a broad host stylesheet can't recolour it.
const MARK_SVG =
    '<svg class="sg-mark" viewBox="14 22 100 84" width="100" height="84" aria-hidden="true">' +
    '<path class="sg-paper" d="M61 27 L14 35 L14 93 L61 101 Z"/>' +
    '<path class="sg-paper" d="M67 27 L114 35 L114 93 L67 101 Z"/>' +
    '<path class="sg-spine" d="M58 22 h12 v84 h-12 z"/>' +
    "</svg>";

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", checkAndBlock);
} else {
    checkAndBlock();
}

function checkAndBlock() {
    let host = "";
    try { host = window.location.hostname || ""; } catch { return; }
    if (!host) return;

    // The worker decides everything: blocked? cooled down? which cards?
    chrome.runtime.sendMessage({ action: "gateState", host }, (res) => {
        if (chrome.runtime.lastError || !res || !res.gated) return;
        if (!Array.isArray(res.queue) || res.queue.length === 0) return;
        if (HOST) return;

        SESSION = {
            queue: res.queue,
            idx: 0,
            startedAt: Date.now(),
            gateMode: res.gateMode || "mixed",
            // Whether AI recall grading is available (key present + quota OK).
            // The key itself stays in the worker.
            canRecall: !!res.canRecall
        };

        window.stop();
        mountWhenReady();
    });
}

// document_start means <body> may not exist yet when the worker answers.
function mountWhenReady() {
    if (!document.body) { setTimeout(mountWhenReady, 60); return; }
    if (HOST) return;
    injectOverlay();
}

/* ----------------------------------------------------------- gate rendering */

// Inline !important styles on the host beat any page stylesheet rule.
const HOST_STYLE =
    "all: initial !important; position: fixed !important; inset: 0 !important; " +
    "z-index: 2147483647 !important; display: block !important; " +
    "visibility: visible !important; opacity: 1 !important; pointer-events: auto !important;";

function injectOverlay() {
    if (!document.body) return;
    document.documentElement.style.setProperty("overflow", "hidden", "important");

    HOST = document.createElement("study-gate");
    HOST.setAttribute("style", HOST_STYLE);
    ROOT = HOST.attachShadow({ mode: "closed" });
    try {
        const sheet = new CSSStyleSheet();
        sheet.replaceSync(self.STUDYGATE_GATE_CSS || "");
        ROOT.adoptedStyleSheets = [sheet];
    } catch (err) {
        console.warn("StudyGate: overlay styles unavailable —", err);
    }

    const overlay = document.createElement("div");
    overlay.id = "study-gate-overlay";
    overlay.innerHTML = `
        <div class="sg-card" id="sg-card">
            <header class="sg-head">
                <div class="sg-headrow">
                    <span class="sg-brand">${MARK_SVG} Study Gate</span>
                    <span class="sg-count" id="sg-count"></span>
                </div>
                <div class="sg-progress-track"><div class="sg-progress-fill" id="sg-progress"></div></div>
                <div class="sg-meta" id="sg-meta"></div>
            </header>
            <main id="sg-body"></main>
        </div>`;
    ROOT.appendChild(overlay);
    document.documentElement.appendChild(HOST);
    guardOverlay();
    renderCard();
}

// Until the session is passed, put the overlay back if anything removes it or
// tampers with its host styling.
function guardOverlay() {
    GUARD = new MutationObserver(() => {
        if (!HOST || !SESSION) return;
        if (!HOST.isConnected) document.documentElement.appendChild(HOST);
        if (HOST.getAttribute("style") !== HOST_STYLE) HOST.setAttribute("style", HOST_STYLE);
    });
    GUARD.observe(document.documentElement, { childList: true });
    GUARD.observe(HOST, { attributes: true });
}

function removeOverlay() {
    if (GUARD) { GUARD.disconnect(); GUARD = null; }
    if (HOST) HOST.remove();
    HOST = null;
    ROOT = null;
    document.documentElement.style.removeProperty("overflow");
}

function chooseMode(card) {
    const mode = SESSION.gateMode;
    if (mode === "recall") return SESSION.canRecall ? "recall" : "mcq";
    if (mode === "mcq") return "mcq";
    // mixed: prove genuine recall once a card is familiar
    return SESSION.canRecall && (card.reps || 0) >= 2 ? "recall" : "mcq";
}

function renderCard() {
    const card = SESSION.queue[SESSION.idx];
    const total = SESSION.queue.length;
    const n = SESSION.idx + 1;

    const progress = $g("sg-progress");
    if (progress) progress.style.width = Math.round(((SESSION.idx) / total) * 100) + "%";

    const count = $g("sg-count");
    if (count) count.textContent = `${n} / ${total}`;

    const meta = $g("sg-meta");
    const tag = (card.reps || 0) === 0 ? "NEW" : (card.lapses || 0) > 0 ? "REVIEW" : "DUE";
    if (meta) meta.innerHTML =
        `<span class="sg-pill sg-pill-${tag.toLowerCase()}">${tag}</span>
         <span class="sg-deck">${escapeHtml(card.deck || "General")}</span>`;

    const mode = chooseMode(card);
    if (mode === "recall") renderRecall(card);
    else renderMcq(card);
}

/* -------------------------------------------------------------- MCQ mode */

// `notice` explains a switch from typed recall (e.g. the AI grader is down).
function renderMcq(card, notice) {
    const body = $g("sg-body");
    const choices = dedupe([card.a].concat(card.o || [])).sort(() => 0.5 - Math.random());

    body.innerHTML = `
        ${notice ? `<p class="sg-grade-fb">${escapeHtml(notice)}</p>` : ""}
        <p class="sg-mode-label">CHOOSE THE CORRECT ANSWER</p>
        <h2 class="sg-question">${escapeHtml(card.q)}</h2>
        <div class="sg-choices" id="sg-choices"></div>
        <p class="sg-feedback" id="sg-feedback"></p>`;

    const wrap = body.querySelector("#sg-choices");
    let attempts = 0;
    let locked = false;

    choices.forEach((choice) => {
        const btn = document.createElement("button");
        btn.className = "sg-choice";
        btn.textContent = choice;
        btn.tabIndex = 0;
        btn.addEventListener("keydown", (e) => {
            if (e.key === "Enter" || e.key === " ") { e.preventDefault(); btn.click(); }
        });
        btn.onclick = () => {
            if (locked) return;
            attempts++;
            if (choice === card.a) {
                locked = true;
                btn.classList.add("correct");
                // first try = 5; degrades with each retry, floored at 3 (still a pass)
                const grade = Math.max(3, 5 - (attempts - 1));
                resolveCard(card, grade, "mcq");
                setTimeout(advance, 650);
            } else {
                btn.classList.add("wrong");
                btn.disabled = true;
                const fb = body.querySelector("#sg-feedback");
                fb.textContent = "Not quite — try again.";
                fb.className = "sg-feedback sg-bad";
                setTimeout(() => { fb.textContent = ""; fb.className = "sg-feedback"; }, 1100);
            }
        };
        wrap.appendChild(btn);
    });
    wrap.querySelector(".sg-choice")?.focus();
}

/* ------------------------------------------------------- Free-recall mode */

function renderRecall(card) {
    const body = $g("sg-body");
    body.innerHTML = `
        <p class="sg-mode-label">ANSWER FROM MEMORY · AI&nbsp;GRADED</p>
        <h2 class="sg-question">${escapeHtml(card.q)}</h2>
        <textarea id="sg-recall" class="sg-recall" rows="3"
            placeholder="Type what you remember…  (Ctrl+Enter to submit)"></textarea>
        <button id="sg-submit" class="sg-submit">Submit answer</button>
        <div class="sg-grade" id="sg-grade"></div>`;

    const input = body.querySelector("#sg-recall");
    const submit = body.querySelector("#sg-submit");
    let attempts = 0;
    input.focus();

    input.addEventListener("keydown", (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); submit.click(); }
    });

    submit.onclick = async () => {
        const answer = input.value.trim();
        if (!answer) { input.focus(); return; }
        attempts++;
        submit.disabled = true;
        input.disabled = true;
        submit.classList.add("sg-loading");
        submit.textContent = "Grading…";

        const result = await gradeRecall(card, answer);
        if (!ROOT) return; // the session ended while grading

        // Grading isn't available: don't wave the answer through — ask the
        // same card as multiple choice instead. Only a card with no wrong
        // options to choose from is accepted as-is.
        if (result.unavailable) {
            if (dedupe([card.a].concat(card.o || [])).length > 1) {
                renderMcq(card, result.feedback);
            } else {
                resolveCard(card, 3, "recall");
                advance();
            }
            return;
        }

        const gradeBox = body.querySelector("#sg-grade");
        const passed = result.grade >= 3;

        if (passed) {
            // Penalise multiple attempts but a pass is always >= 3.
            const grade = Math.max(3, result.grade - (attempts - 1));
            gradeBox.innerHTML = `
                <div class="sg-grade-row">${renderPips(grade)}<span class="sg-grade-ok">Passed</span></div>
                <p class="sg-grade-fb">${escapeHtml(result.feedback)}</p>`;
            resolveCard(card, grade, "recall");
            setTimeout(advance, 1300);
        } else {
            gradeBox.innerHTML = `
                <div class="sg-grade-row">${renderPips(result.grade)}<span class="sg-grade-no">Keep going</span></div>
                <p class="sg-grade-fb">${escapeHtml(result.feedback)}</p>`;
            if (attempts >= 2) {
                gradeBox.innerHTML += `
                    <div class="sg-reveal">
                        <span class="sg-reveal-label">Answer</span>
                        <p>${escapeHtml(card.a)}</p>
                        <button id="sg-continue" class="sg-submit sg-ghost">Got it — continue</button>
                    </div>`;
                body.querySelector("#sg-continue").onclick = () => {
                    resolveCard(card, 2, "recall"); // a lapse: it comes back soon
                    advance();
                };
            } else {
                submit.disabled = false;
                input.disabled = false;
                submit.classList.remove("sg-loading");
                submit.textContent = "Try again";
                input.focus();
                input.select();
            }
        }
    };
}

// Grade a free-recall answer. The Gemini call runs in the service worker with
// the key it holds — the content script sends only the card text and answer.
// Any failure resolves { unavailable: true } so the card falls back to
// multiple choice: the student is never trapped, and never waved through.
async function gradeRecall(card, answer) {
    if (!SESSION.canRecall) {
        return { unavailable: true, feedback: "AI grading is off right now — multiple choice instead." };
    }
    try {
        const res = await chrome.runtime.sendMessage({
            action: "gradeRecall",
            q: String(card.q || ""),
            a: String(card.a || ""),
            answer: String(answer || "").slice(0, 4000)
        });
        // Quota ran out on this very call: the rest of the session is MCQ.
        if (res && res.quotaExhausted) SESSION.canRecall = false;
        if (res && typeof res.grade === "number") return res;
        return {
            unavailable: true,
            feedback: (res && res.feedback) || "Couldn't grade that — multiple choice instead."
        };
    } catch (err) {
        console.warn("StudyGate: grading failed, switching to multiple choice.", err);
        return { unavailable: true, feedback: "Couldn't reach the grader — multiple choice instead." };
    }
}

/* ----------------------------------------------------------- progression */

// The worker reschedules the card, persists it, and logs the review stats —
// this context can't (and shouldn't) write storage.
function resolveCard(card, grade, mode) {
    try {
        chrome.runtime.sendMessage(
            { action: "resolveCard", cardId: String(card.id || ""), grade, mode },
            () => void chrome.runtime.lastError // fire-and-forget; errors are non-fatal
        );
    } catch { /* worker unreachable — the session still flows */ }
}

function advance() {
    SESSION.idx++;
    if (SESSION.idx >= SESSION.queue.length) unlockSite();
    else renderCard();
}

function unlockSite() {
    const progress = $g("sg-progress");
    if (progress) progress.style.width = "100%";

    const elapsedSec = Math.min(1800, Math.round((Date.now() - SESSION.startedAt) / 1000));
    const reviewed = SESSION.queue.length;

    createConfetti();
    const body = $g("sg-body");
    if (body) {
        body.innerHTML = `
            <div class="sg-done">
                <div class="sg-check">✓</div>
                <h2>Session complete</h2>
                <p class="sg-done-sub">${reviewed} card${reviewed === 1 ? "" : "s"} reviewed ·
                    ${formatDuration(elapsedSec)} of focused study</p>
                <p class="sg-done-note">Unlocking…</p>
            </div>`;
    }

    // The worker records the pass (stats + streak + lastPassTime) and answers
    // when it's saved — only then is a reload guaranteed not to re-gate.
    const finish = () => {
        setTimeout(() => {
            SESSION = null; // passed: stop guarding the overlay
            removeOverlay();
            location.reload();
        }, 1900);
    };
    try {
        chrome.runtime.sendMessage(
            { action: "sessionComplete", seconds: elapsedSec, reviewed },
            () => { void chrome.runtime.lastError; finish(); }
        );
    } catch {
        finish(); // worker gone — unlock the page anyway; worst case it re-gates
    }
}

/* --------------------------------------------------------------- helpers */

function renderPips(grade) {
    let html = '<span class="sg-pips">';
    for (let i = 1; i <= 5; i++) {
        html += `<span class="sg-pip${i <= grade ? " on" : ""}"></span>`;
    }
    return html + "</span>";
}

function formatDuration(sec) {
    if (sec < 60) return sec + "s";
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return s ? `${m}m ${s}s` : `${m}m`;
}

function dedupe(arr) {
    const seen = new Set();
    return arr.filter((x) => {
        const k = String(x).trim().toLowerCase();
        if (!k || seen.has(k)) return false;
        seen.add(k);
        return true;
    });
}

// Escapes for both text and attribute contexts (quotes included) — cards can
// come from other people via shared-deck imports, so treat them as untrusted.
function escapeHtml(text) {
    return String(text == null ? "" : text)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function createConfetti() {
    const layer = document.createElement("div");
    layer.className = "sg-confetti-layer";
    (ROOT || document.body).appendChild(layer);
    const colors = ["#ff5a36", "#ff9a7a", "#ededec", "#5a5a60"];
    for (let i = 0; i < 44; i++) {
        const c = document.createElement("div");
        c.className = "sg-confetti";
        c.style.left = Math.random() * 100 + "vw";
        c.style.background = colors[Math.floor(Math.random() * colors.length)];
        c.style.animationDelay = Math.random() * 0.4 + "s";
        c.style.animationDuration = Math.random() * 1.5 + 2 + "s";
        c.style.transform = `rotate(${Math.random() * 360}deg)`;
        layer.appendChild(c);
    }
}
