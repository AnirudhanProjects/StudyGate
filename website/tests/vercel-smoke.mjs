import assert from "node:assert/strict";

const BASE = (process.env.TEST_BASE_URL || "http://127.0.0.1:3102").replace(/\/$/, "");
let passed = 0;

async function checkPage(path) {
  const response = await fetch(BASE + path, { redirect: "manual" });
  assert.equal(response.status, 200, `${path} returned ${response.status}`);
  passed += 1;
  console.log(`PASS ${path}`);
}

for (const path of [
  "/",
  "/leaderboard",
  "/decks",
  "/decks?q=a&q=b",
  "/clubs",
  "/login",
  "/signup",
]) {
  await checkPage(path);
}

const health = await fetch(BASE + "/api/health");
assert.equal(health.status, 200);
assert.equal((await health.json()).storage, "read-only");
passed += 1;
console.log("PASS read-only health status");

for (const endpoint of ["signup", "login"]) {
  const response = await fetch(`${BASE}/api/auth/${endpoint}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "vercel_test", password: "release-ready-42" }),
  });
  assert.equal(response.status, 503, `${endpoint} returned ${response.status}`);
  passed += 1;
  console.log(`PASS ${endpoint} fails safely`);
}

console.log(`\nVercel smoke test passed ${passed} checks.`);
