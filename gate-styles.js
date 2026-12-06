/* gate-styles.js — Study Gate overlay styles.

   Editorial-dark, matching the marketing site: flat near-black, one vermilion
   accent, Fraunces display serif + Hanken Grotesk body + JetBrains Mono labels,
   hairline rules. content.js applies this text to the overlay's closed shadow
   root as a constructed stylesheet, so host-page styles can't bleed in and the
   page's Content-Security-Policy can't block it. Fonts are declared in
   content.css. */

self.STUDYGATE_GATE_CSS = `
#study-gate-overlay {
    position: fixed !important;
    inset: 0 !important;
    z-index: 2147483647 !important;
    display: flex !important;
    align-items: center !important;
    justify-content: center !important;
    padding: 24px !important;
    background: rgba(11, 11, 12, .86) !important;
    backdrop-filter: blur(16px) saturate(110%) !important;
    -webkit-backdrop-filter: blur(16px) saturate(110%) !important;
    font-family: 'SG Hanken', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
    font-size: 16px !important;
    line-height: 1.5 !important;
    color: #ededec !important;
    animation: sgFade .3s ease both !important;
    overflow: hidden !important;
}
#study-gate-overlay *,
#study-gate-overlay *::before,
#study-gate-overlay *::after {
    box-sizing: border-box !important;
    margin: 0 !important;
    font-family: inherit !important;
}
#study-gate-overlay ::selection { background: #ff5a36 !important; color: #0b0b0c !important; }

@keyframes sgFade { from { opacity: 0 } to { opacity: 1 } }

/* ---- card ---- */
.sg-card {
    position: relative !important;
    z-index: 1 !important;
    width: min(620px, 100%) !important;
    background: #111113 !important;
    border: 1px solid #232327 !important;
    border-radius: 18px !important;
    box-shadow: 0 24px 70px rgba(0, 0, 0, .5) !important;
    padding: 28px 32px 32px !important;
    animation: sgRise .4s cubic-bezier(.2, .8, .2, 1) both !important;
}
@keyframes sgRise {
    from { transform: translateY(18px); opacity: 0 }
    to   { transform: translateY(0); opacity: 1 }
}

/* ---- header ---- */
.sg-head { margin-bottom: 22px !important; }
.sg-headrow { display: flex !important; align-items: center !important; justify-content: space-between !important; }
#study-gate-overlay .sg-brand {
    display: inline-flex !important; align-items: center !important; gap: 7px !important;
    font-family: 'SG Mono', ui-monospace, Menlo, monospace !important;
    font-size: 10px !important; font-weight: 500 !important;
    letter-spacing: .22em !important; text-transform: uppercase !important; color: #5a5a60 !important;
}
/* brand mark — fills pinned so host-page CSS can't repaint it */
.sg-mark {
    height: 13px !important; width: auto !important;
    display: block !important; flex: 0 0 auto !important;
}
.sg-mark .sg-paper { fill: #ededec !important; }
.sg-mark .sg-spine { fill: #ff5a36 !important; }
#study-gate-overlay .sg-count {
    font-family: 'SG Mono', ui-monospace, Menlo, monospace !important;
    font-size: 10px !important; letter-spacing: .18em !important; color: #5a5a60 !important;
    font-variant-numeric: tabular-nums !important;
}
.sg-progress-track {
    margin: 14px 0 16px !important; height: 1px !important;
    background: #232327 !important; overflow: hidden !important;
}
.sg-progress-fill {
    height: 100% !important; width: 0% !important;
    background: #ff5a36 !important;
    transition: width .5s cubic-bezier(.2, .8, .2, 1) !important;
}
.sg-meta { display: flex !important; align-items: center !important; gap: 10px !important; font-size: 13px !important; }
#study-gate-overlay .sg-pill {
    font-family: 'SG Mono', ui-monospace, Menlo, monospace !important;
    font-size: 10px !important; font-weight: 500 !important; letter-spacing: .15em !important;
    padding: 4px 9px !important; border-radius: 999px !important; text-transform: uppercase !important;
}
.sg-pill-new    { color: #ff5a36 !important; background: rgba(255, 90, 54, .14) !important; }
.sg-pill-due    { color: #ededec !important; background: #232327 !important; }
.sg-pill-review { color: #ff9a7a !important; background: rgba(255, 154, 122, .12) !important; }
.sg-deck { color: #8c8c92 !important; }

/* ---- question ---- */
#study-gate-overlay .sg-mode-label {
    font-family: 'SG Mono', ui-monospace, Menlo, monospace !important;
    font-size: 11px !important; font-weight: 500 !important; letter-spacing: .2em !important;
    text-transform: uppercase !important; color: #ff5a36 !important; margin-bottom: 14px !important;
}
#study-gate-overlay .sg-question {
    font-family: 'SG Fraunces', Georgia, "Times New Roman", serif !important;
    font-optical-sizing: auto !important; letter-spacing: -.015em !important;
    font-size: 26px !important; font-weight: 600 !important; line-height: 1.28 !important;
    color: #ededec !important; margin-bottom: 24px !important;
}

/* ---- choices ---- */
.sg-choices { display: grid !important; gap: 10px !important; }
.sg-choice {
    text-align: left !important; padding: 15px 17px !important; font-size: 15px !important;
    color: #ededec !important; background: #16161a !important;
    border: 1px solid #232327 !important; border-radius: 11px !important;
    cursor: pointer !important; transition: transform .15s ease, background .2s ease, border-color .2s ease !important;
}
.sg-choice:hover:not(:disabled) {
    background: rgba(255, 90, 54, .07) !important; border-color: rgba(255, 90, 54, .55) !important;
    transform: translateX(4px) !important;
}
.sg-choice:focus-visible { outline: 2px solid #ff5a36 !important; outline-offset: 2px !important; }
.sg-choice:disabled { opacity: .45 !important; cursor: default !important; }
.sg-choice.correct {
    background: rgba(255, 90, 54, .12) !important; border-color: #ff5a36 !important; color: #ededec !important;
    animation: sgPulse .45s ease !important;
}
.sg-choice.wrong {
    border-color: #3a3a40 !important; color: #8c8c92 !important;
    animation: sgShake .4s ease !important;
}
@keyframes sgPulse { 0%,100% { transform: scale(1) } 50% { transform: scale(1.02) } }
@keyframes sgShake { 0%,100% { transform: translateX(0) } 25% { transform: translateX(-8px) } 75% { transform: translateX(8px) } }

.sg-feedback { min-height: 20px !important; margin-top: 14px !important; font-size: 13.5px !important; color: #8c8c92 !important; }
.sg-feedback.sg-bad { color: #e5544b !important; }

/* ---- recall ---- */
.sg-recall {
    width: 100% !important; resize: vertical !important; min-height: 88px !important;
    padding: 15px 16px !important; font-size: 15px !important; line-height: 1.55 !important;
    color: #ededec !important; background: #16161a !important;
    border: 1px solid #232327 !important; border-radius: 11px !important;
}
.sg-recall:focus { outline: none !important; border-color: #ff5a36 !important;
    box-shadow: 0 0 0 3px rgba(255, 90, 54, .18) !important; }
.sg-recall::placeholder { color: #5a5a60 !important; }

.sg-submit {
    margin-top: 14px !important; width: 100% !important; padding: 14px !important;
    font-size: 15px !important; font-weight: 500 !important;
    color: #0b0b0c !important; border: 1px solid transparent !important; border-radius: 999px !important; cursor: pointer !important;
    background: #ff5a36 !important;
    transition: filter .2s ease, transform .1s ease !important;
}
.sg-submit:hover:not(:disabled) { filter: brightness(1.05) !important; }
.sg-submit:active { transform: translateY(1px) !important; }
.sg-submit:disabled { opacity: .55 !important; cursor: default !important; }
.sg-submit.sg-loading { color: rgba(11, 11, 12, .65) !important; }
.sg-ghost {
    background: transparent !important; color: #ededec !important;
    border: 1px solid #232327 !important; margin-top: 12px !important;
}
.sg-ghost:hover:not(:disabled) { border-color: #ededec !important; filter: none !important; }

/* ---- grade reveal ---- */
.sg-grade { margin-top: 18px !important; animation: sgFade .3s ease both !important; }
.sg-grade-row { display: flex !important; align-items: center !important; gap: 12px !important; }
#study-gate-overlay .sg-grade-ok {
    font-family: 'SG Mono', ui-monospace, Menlo, monospace !important;
    color: #ff5a36 !important; font-weight: 500 !important; font-size: 12px !important;
    letter-spacing: .15em !important; text-transform: uppercase !important;
}
#study-gate-overlay .sg-grade-no {
    font-family: 'SG Mono', ui-monospace, Menlo, monospace !important;
    color: #8c8c92 !important; font-weight: 500 !important; font-size: 12px !important;
    letter-spacing: .15em !important; text-transform: uppercase !important;
}
.sg-grade-fb { margin-top: 9px !important; font-size: 14px !important; color: #8c8c92 !important; line-height: 1.55 !important; }

/* square grade pips (matches the site) */
.sg-pips { display: inline-flex !important; gap: 4px !important; }
.sg-pip { width: 11px !important; height: 11px !important; border-radius: 3px !important; background: #232327 !important; }
.sg-pip.on { background: #ff5a36 !important; }

.sg-reveal {
    margin-top: 16px !important; padding: 14px 16px !important; border-radius: 11px !important;
    background: #16161a !important; border: 1px solid #232327 !important;
}
#study-gate-overlay .sg-reveal-label {
    font-family: 'SG Mono', ui-monospace, Menlo, monospace !important;
    font-size: 10px !important; font-weight: 500 !important; letter-spacing: .2em !important;
    color: #ff5a36 !important; text-transform: uppercase !important;
}
.sg-reveal p { margin-top: 7px !important; font-size: 15px !important; color: #ededec !important; line-height: 1.5 !important; }

/* ---- completion ---- */
.sg-done { text-align: center !important; padding: 16px 0 !important; animation: sgRise .45s ease both !important; }
.sg-check {
    width: 56px !important; height: 56px !important; margin: 0 auto 20px !important;
    display: flex !important; align-items: center !important; justify-content: center !important;
    font-size: 26px !important; color: #ff5a36 !important; border-radius: 50% !important;
    background: transparent !important; border: 1.5px solid #ff5a36 !important;
    animation: sgPulse .55s ease !important;
}
#study-gate-overlay .sg-done h2 {
    font-family: 'SG Fraunces', Georgia, serif !important; font-optical-sizing: auto !important;
    letter-spacing: -.015em !important; font-size: 26px !important; font-weight: 600 !important; color: #ededec !important;
}
.sg-done-sub { margin-top: 10px !important; font-size: 14px !important; color: #8c8c92 !important; }
#study-gate-overlay .sg-done-note {
    font-family: 'SG Mono', ui-monospace, Menlo, monospace !important;
    margin-top: 18px !important; font-size: 10px !important; color: #5a5a60 !important;
    letter-spacing: .22em !important; text-transform: uppercase !important;
}

/* ---- confetti (restrained, monochrome + accent) ---- */
.sg-confetti-layer {
    position: fixed !important; inset: 0 !important; pointer-events: none !important;
    z-index: 2147483646 !important; overflow: hidden !important;
}
.sg-confetti {
    position: absolute !important; top: -12px !important; width: 7px !important; height: 7px !important;
    border-radius: 1px !important; animation: sgConfetti linear forwards !important;
}
@keyframes sgConfetti {
    to { transform: translateY(105vh) rotate(540deg) !important; opacity: 0 !important; }
}

@media (max-width: 520px) {
    .sg-card { padding: 22px 18px 26px !important; border-radius: 16px !important; }
    .sg-question { font-size: 22px !important; }
}
`;
