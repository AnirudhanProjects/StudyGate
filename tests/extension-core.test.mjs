// Unit tests for the extension's shared engine (sr.js). No browser needed:
//   node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

// sr.js attaches itself to `self`, exactly as in the extension.
function loadSR(extra = {}) {
  const context = vm.createContext({ ...extra });
  context.self = context;
  const file = fileURLToPath(new URL("../sr.js", import.meta.url));
  vm.runInContext(readFileSync(file, "utf8"), context, { filename: "sr.js" });
  return context.StudyGateSR;
}

const SR = loadSR();
const DAY = 24 * 60 * 60 * 1000;
// Objects made inside the vm context have their own prototypes; compare as JSON.
const plain = (value) => JSON.parse(JSON.stringify(value));

test("blocked sites match the domain and its subdomains only", () => {
  assert.equal(SR.hostMatches("youtube.com", "youtube.com"), true);
  assert.equal(SR.hostMatches("www.youtube.com", "youtube.com"), true);
  assert.equal(SR.hostMatches("m.youtube.com", "youtube.com"), true);
  assert.equal(SR.hostMatches("youtube.com.", "youtube.com"), true);
  assert.equal(SR.hostMatches("netflix.com", "x.com"), false);
  assert.equal(SR.hostMatches("dropbox.com", "x.com"), false);
  assert.equal(SR.hostMatches("xbox.com", "x.com"), false);
  assert.equal(SR.hostMatches("notyoutube.com", "youtube.com"), false);
  assert.equal(SR.hostMatches("youtube.com.evil.net", "youtube.com"), false);
  assert.equal(SR.hostMatches("", "youtube.com"), false);
});

test("site patterns cover the domain and its subdomains", () => {
  assert.deepEqual([...SR.sitePatterns("reddit.com")], ["*://reddit.com/*", "*://*.reddit.com/*"]);
});

test("SM-2 intervals grow on success and reset on a lapse", () => {
  let card = SR.newCard("Q", "A", ["w1", "w2", "w3"], "Bio");
  const intervals = [];
  for (let i = 0; i < 4; i++) {
    card = SR.schedule(card, 5, "recall");
    intervals.push(card.interval);
  }
  assert.deepEqual(intervals.slice(0, 2), [1, 6]);
  assert.ok(intervals[2] > 6 && intervals[3] > intervals[2]);
  assert.equal(SR.isMastered(card), true);

  const lapsed = SR.schedule(card, 1, "mcq");
  assert.equal(lapsed.interval, 1);
  assert.equal(lapsed.reps, 0);
  assert.equal(lapsed.lapses, 1);
  assert.ok(lapsed.ef >= 1.3);
});

test("schedule never produces runaway or non-finite intervals", () => {
  const card = { ...SR.newCard("Q", "A", [], "D"), interval: 1e9, reps: 5, ef: 99 };
  const next = SR.schedule(card, 5, "mcq");
  assert.equal(next.interval, 3650);
  assert.ok(Number.isFinite(next.due));
});

test("sessions pick overdue cards first and avoid recent repeats", () => {
  const now = Date.now();
  const mk = (id, dueOffsetDays, reps = 1) => ({ ...SR.newCard(id, "a", [], "d"), id, reps, due: now + dueOffsetDays * DAY });
  const cards = [mk("future", 5), mk("overdue", -10), mk("slightly", -1), mk("recent", -20)];
  const picked = SR.pickSession(cards, 2, ["recent"]).map((c) => c.id).sort();
  assert.deepEqual(picked, ["overdue", "slightly"]);
});

test("new cards are capped and cleaned", () => {
  const card = SR.newCard("x".repeat(5000), 42, ["a", "", "b", "c", "d"], "");
  assert.equal(card.q.length, 1000);
  assert.equal(card.a, "42");
  assert.deepEqual([...card.o], ["a", "b", "c"]);
  assert.equal(card.deck, "General");
});

test("loose JSON parsing survives fences and prose", () => {
  assert.deepEqual(plain(SR.looseJsonArray('```json\n[{"q":"a"}]\n```')), [{ q: "a" }]);
  assert.deepEqual(plain(SR.looseJsonObject('Sure! {"grade": 4, "feedback": "ok"} Hope that helps')), { grade: 4, feedback: "ok" });
  assert.equal(SR.looseJsonArray("nothing here"), null);
});

test("quota errors are detected and back-off honours RetryInfo", () => {
  assert.equal(SR.isQuotaError(429, {}), true);
  assert.equal(SR.isQuotaError(200, { error: { status: "RESOURCE_EXHAUSTED" } }), true);
  assert.equal(SR.isQuotaError(500, {}), false);
  const ms = SR.quotaRetryMs({ error: { details: [{ "@type": "type.googleapis.com/google.rpc.RetryInfo", retryDelay: "30s" }] } });
  assert.equal(ms, 35000);
  assert.equal(SR.quotaRetryMs({}), 15 * 60 * 1000);
});

test("model order puts a valid preferred model first, without duplicates", () => {
  assert.deepEqual([...SR.modelOrder("")], [...SR.MODELS]);
  assert.deepEqual([...SR.modelOrder("gemini-9-flash")], ["gemini-9-flash", ...SR.MODELS]);
  assert.deepEqual([...SR.modelOrder(SR.MODELS[1])], [SR.MODELS[1], SR.MODELS[0]]);
  assert.deepEqual([...SR.modelOrder("../../evil?x=1")], [...SR.MODELS]);
});

test("generate falls back when a model has been retired", async () => {
  const calls = [];
  const fakeFetch = async (url, init) => {
    calls.push({ url, key: init.headers["x-goog-api-key"] });
    const retired = url.includes("/models/retired-model:");
    return {
      status: retired ? 404 : 200,
      ok: !retired,
      json: async () => (retired ? { error: { code: 404, message: "models/retired-model is not found" } } : { candidates: [] }),
    };
  };
  const sr = loadSR({ fetch: fakeFetch });
  const out = await sr.generate("KEY", { contents: [] }, { preferredModel: "retired-model" });
  assert.equal(out.res.status, 200);
  assert.equal(out.model, sr.MODELS[0]);
  assert.equal(calls.length, 2);
  assert.ok(calls.every((c) => c.key === "KEY" && !c.url.includes("KEY")), "key goes in the header, never the URL");
});

test("generate does not retry on ordinary errors like a bad key", async () => {
  let n = 0;
  const sr = loadSR({
    fetch: async () => {
      n++;
      return { status: 400, ok: false, json: async () => ({ error: { message: "API key not valid" } }) };
    },
  });
  const out = await sr.generate("BAD", { contents: [] });
  assert.equal(out.res.status, 400);
  assert.equal(n, 1);
});
