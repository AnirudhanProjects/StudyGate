import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";

const BASE = (process.env.TEST_BASE_URL || "http://localhost:3000").replace(/\/$/, "");
const EXPECT_PRODUCTION = process.env.EXPECT_PRODUCTION_HEADERS === "1";
const suffix = randomBytes(4).toString("hex");
const cleanup = [];
let passed = 0;

async function request(path, { method = "GET", token, body, headers = {} } = {}) {
  const finalHeaders = { ...headers };
  if (token) finalHeaders.Authorization = `Bearer ${token}`;
  if (body !== undefined) finalHeaders["Content-Type"] = "application/json";
  const response = await fetch(BASE + path, {
    method,
    headers: finalHeaders,
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
    redirect: "manual",
  });
  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  return { response, data };
}

function check(name, condition, detail = "") {
  assert.ok(condition, `${name}${detail ? `: ${detail}` : ""}`);
  passed += 1;
  console.log(`PASS ${name}`);
}

async function signup(username, ip) {
  const out = await request("/api/auth/signup", {
    method: "POST",
    headers: { "X-Forwarded-For": ip },
    body: { username, password: "release-ready-42", displayName: `Test ${username}` },
  });
  check(`signup ${username}`, out.response.status === 201, `${out.response.status}`);
  check(`token issued ${username}`, /^[a-f0-9]{64}$/.test(out.data?.token || ""));
  cleanup.push({ username, token: out.data.token });
  return out.data.token;
}

async function deleteAccount(username, token) {
  if (!token) return;
  await request("/api/me", {
    method: "DELETE",
    token,
    body: { confirm: username },
  });
}

try {
  const health = await request("/api/health");
  check("health check", health.response.status === 200 && health.data?.ok === true);

  for (const page of ["/", "/leaderboard", "/decks", "/decks?q=a&q=b", "/clubs", "/privacy", "/terms", "/login", "/signup"]) {
    const { response } = await request(page);
    check(`public page ${page}`, response.status === 200, `${response.status}`);
  }

  const home = await request("/");
  check("nosniff header", home.response.headers.get("x-content-type-options") === "nosniff");
  check("frame protection", home.response.headers.get("x-frame-options") === "DENY");
  check("referrer policy", home.response.headers.get("referrer-policy") === "strict-origin-when-cross-origin");
  if (EXPECT_PRODUCTION) {
    const csp = home.response.headers.get("content-security-policy") || "";
    check("production CSP", csp.includes("object-src 'none'") && csp.includes("frame-ancestors 'none'"));
    check("production HSTS", /max-age=63072000/.test(home.response.headers.get("strict-transport-security") || ""));
  }

  const preflight = await request("/api/me", { method: "OPTIONS" });
  check("CORS preflight succeeds", preflight.response.status === 204);
  check("Bearer header allowed by CORS", /authorization/i.test(preflight.response.headers.get("access-control-allow-headers") || ""));

  for (const [path, method, body] of [
    ["/api/me", "GET", undefined],
    ["/api/sync", "POST", { stats: {} }],
    ["/api/decks", "POST", { name: "x", cards: [] }],
    ["/api/clubs", "POST", { name: "x" }],
  ]) {
    const { response } = await request(path, { method, body });
    check(`unauthorized ${method} ${path}`, response.status === 401, `${response.status}`);
  }

  const badJson = await request("/api/auth/signup", {
    method: "POST",
    headers: { "X-Forwarded-For": `bad-${suffix}` },
    body: "{not json",
  });
  check("invalid JSON rejected", badJson.response.status === 400);

  const oversized = await request("/api/auth/signup", {
    method: "POST",
    headers: { "X-Forwarded-For": `oversized-${suffix}` },
    body: JSON.stringify({ username: "x".repeat(300_000), password: "release-ready-42" }),
  });
  check("oversized body rejected", oversized.response.status === 400);

  let limited = null;
  for (let i = 0; i < 6; i++) {
    limited = await request("/api/auth/signup", {
      method: "POST",
      headers: { "X-Forwarded-For": `limit-${suffix}` },
      body: { username: "x", password: "short" },
    });
  }
  check("signup rate limit enforced", limited?.response.status === 429);
  check("rate limit includes retry time", Number(limited?.response.headers.get("retry-after")) > 0);

  const duplicateName = `race_${suffix}`;
  const duplicateBody = {
    method: "POST",
    body: { username: duplicateName, password: "release-ready-42", displayName: "Race Test" },
  };
  const duplicates = await Promise.all([
    request("/api/auth/signup", { ...duplicateBody, headers: { "X-Forwarded-For": `race-a-${suffix}` } }),
    request("/api/auth/signup", { ...duplicateBody, headers: { "X-Forwarded-For": `race-b-${suffix}` } }),
  ]);
  for (const item of duplicates) {
    if (item.data?.token) cleanup.push({ username: duplicateName, token: item.data.token });
  }
  check(
    "concurrent duplicate signup blocked",
    duplicates.map((x) => x.response.status).sort().join(",") === "201,409",
    duplicates.map((x) => x.response.status).join(",")
  );

  const userA = `audit_a_${suffix}`;
  const userB = `audit_b_${suffix}`;
  const tokenA = await signup(userA, `user-a-${suffix}`);
  const tokenB = await signup(userB, `user-b-${suffix}`);

  const wrongPassword = await request("/api/auth/login", {
    method: "POST",
    headers: { "X-Forwarded-For": `login-bad-${suffix}` },
    body: { username: userA, password: "definitely-wrong" },
  });
  check("wrong password rejected", wrongPassword.response.status === 401);

  const normalizedLogin = await request("/api/auth/login", {
    method: "POST",
    headers: { "X-Forwarded-For": `login-good-${suffix}` },
    body: { username: `@${userA.toUpperCase()}`, password: "release-ready-42" },
  });
  check("normalized username login", normalizedLogin.response.status === 200);
  if (normalizedLogin.data?.token) cleanup.push({ username: userA, token: normalizedLogin.data.token });

  const cookie = normalizedLogin.response.headers.get("set-cookie") || "";
  check("session cookie is httpOnly", /httponly/i.test(cookie));
  check("session cookie is SameSite Lax", /samesite=lax/i.test(cookie));
  if (EXPECT_PRODUCTION) check("production cookie is Secure", /secure/i.test(cookie));

  const authenticatedAccount = await fetch(`${BASE}/account`, {
    headers: { Cookie: cookie.split(";")[0] },
    redirect: "manual",
  });
  check(
    "correct login opens account page",
    authenticatedAccount.status === 200,
    `${authenticatedAccount.status}`
  );

  const csrf = await request("/api/me", {
    method: "POST",
    headers: { Cookie: cookie.split(";")[0], Origin: "https://attacker.example" },
    body: { displayName: "Hacked" },
  });
  check("cross-origin cookie mutation blocked", csrf.response.status === 401, `${csrf.response.status}`);

  const missingOrigin = await request("/api/me", {
    method: "POST",
    headers: { Cookie: cookie.split(";")[0] },
    body: { displayName: "Hacked" },
  });
  check("cookie mutation without source blocked", missingOrigin.response.status === 401);

  const logout = await request("/api/auth/logout", {
    method: "POST",
    token: normalizedLogin.data?.token,
    body: {},
  });
  check("Bearer logout succeeds", logout.response.status === 200);
  const afterLogout = await request("/api/me", { token: normalizedLogin.data?.token });
  check("logout revokes session", afterLogout.response.status === 401);

  const profile = await request("/api/me", {
    method: "POST",
    token: tokenA,
    body: { displayName: "  Release\nTester  ", bio: "<script>window.profilePwned=1</script>" },
  });
  check("profile update succeeds", profile.response.status === 200);
  check("profile whitespace normalized", profile.data?.user?.displayName === "Release Tester");

  const profileHtml = await (await fetch(`${BASE}/u/${userA}`)).text();
  check("profile HTML escapes user content", !profileHtml.includes("<script>window.profilePwned=1</script>"));

  const firstSync = await request("/api/sync", {
    method: "POST",
    token: tokenA,
    body: { stats: { questionsAnswered: 500, correctAnswers: 500, studySeconds: 999999, sessions: 999, streak: 99999 } },
  });
  check("sync delta capped", firstSync.data?.user?.stats?.questionsAnswered === 500);
  check("study time capped", firstSync.data?.user?.stats?.studySeconds === 21600);
  check("streak bounded", firstSync.data?.user?.stats?.streak === 3650);

  await request("/api/sync", {
    method: "POST",
    token: tokenA,
    body: { stats: { questionsAnswered: 0 } },
  });
  const replay = await request("/api/sync", {
    method: "POST",
    token: tokenA,
    body: { stats: { questionsAnswered: 500 } },
  });
  check(
    "counter reset cannot replay old totals",
    replay.data?.user?.stats?.questionsAnswered === 500,
    `${replay.data?.user?.stats?.questionsAnswered}`
  );

  // Delta protocol (extension 4.1+): new activity counts even after a local
  // reset, and a retried batch is not counted twice.
  const batch = { syncId: `batch_${suffix}_1`, delta: { questionsAnswered: 7, sessions: 1 }, stats: { streak: 2 }, tzOffset: -330 };
  const deltaSync = await request("/api/sync", { method: "POST", token: tokenA, body: batch });
  check("delta sync counts new activity", deltaSync.data?.user?.stats?.questionsAnswered === 507, `${deltaSync.data?.user?.stats?.questionsAnswered}`);
  const retried = await request("/api/sync", { method: "POST", token: tokenA, body: batch });
  check("retried batch not double counted", retried.data?.user?.stats?.questionsAnswered === 507, `${retried.data?.user?.stats?.questionsAnswered}`);
  check("delta sync counts toward this week", retried.data?.user?.weekly === 507, `${retried.data?.user?.weekly}`);
  const bigDelta = await request("/api/sync", {
    method: "POST",
    token: tokenA,
    body: { syncId: `batch_${suffix}_2`, delta: { questionsAnswered: 99999 } },
  });
  check("delta sync capped", bigDelta.data?.user?.stats?.questionsAnswered === 1007, `${bigDelta.data?.user?.stats?.questionsAnswered}`);
  const badId = await request("/api/sync", { method: "POST", token: tokenA, body: { syncId: "x", delta: { questionsAnswered: 1 } } });
  check("delta sync requires a valid batch id", badId.response.status === 400);

  const deck = await request("/api/decks", {
    method: "POST",
    token: tokenA,
    body: {
      name: `<img src=x onerror=alert(1)> ${suffix}`,
      description: "Release audit deck",
      subject: "Security",
      cards: [{ q: "<script>window.pwned=1</script>Question?", a: "Answer", o: ["Wrong"] }],
    },
  });
  check("deck publish succeeds", deck.response.status === 201);
  const deckCode = deck.data?.deck?.code;

  const deckRead = await request(`/api/decks/${deckCode}`);
  check("published deck readable", deckRead.response.status === 200);
  check("deck card preserved as text", deckRead.data?.deck?.cards?.[0]?.q.includes("<script>"));

  const deckHtml = await (await fetch(`${BASE}/decks/${deckCode}`)).text();
  check("deck HTML escapes card content", !deckHtml.includes("<script>window.pwned=1</script>"));

  const unsupported = await request(`/api/decks/${deckCode}`, { method: "PUT", token: tokenA, body: {} });
  check("unsupported method rejected", unsupported.response.status === 405);

  const forbiddenDelete = await request(`/api/decks/${deckCode}`, { method: "DELETE", token: tokenB });
  check("non-owner deck deletion blocked", forbiddenDelete.response.status === 403);

  const imported = await request(`/api/decks/${deckCode}/import`, {
    method: "POST",
    headers: { "X-Forwarded-For": `import-${suffix}` },
  });
  check("shared deck import succeeds", imported.response.status === 200);

  const club = await request("/api/clubs", {
    method: "POST",
    token: tokenA,
    body: { name: `Release Club ${suffix}`, description: "Audit club" },
  });
  check("club creation succeeds", club.response.status === 201);
  const clubCode = club.data?.club?.code;

  const joined = await request("/api/clubs/join", {
    method: "POST",
    token: tokenB,
    body: { code: clubCode },
  });
  check("second account joins club", joined.response.status === 200);

  const leaveOwner = await request("/api/clubs/leave", { method: "POST", token: tokenA, body: {} });
  check("owner can leave club", leaveOwner.response.status === 200);
  const clubAfter = await request(`/api/clubs/${clubCode}`);
  check("club survives owner transfer", clubAfter.response.status === 200);
  check("new owner assigned", clubAfter.data?.club?.members?.[0]?.isOwner === true);

  const removeDeck = await request(`/api/decks/${deckCode}`, { method: "DELETE", token: tokenA });
  check("owner can remove deck", removeDeck.response.status === 200);

  console.log(`\nRelease audit passed ${passed} checks.`);
} finally {
  for (const account of cleanup.reverse()) {
    await deleteAccount(account.username, account.token).catch(() => {});
  }
}
