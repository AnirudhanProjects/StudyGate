import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { once } from "node:events";

const APP_PORT = 3103;
const APP_BASE = `http://127.0.0.1:${APP_PORT}`;
const SECOND_PORT = 3104;
const SECOND_BASE = `http://127.0.0.1:${SECOND_PORT}`;
// A small in-memory stand-in for the Upstash REST API: GET, SET (with NX/PX),
// and the three Lua scripts the app uses, recognised by their name comment.
const redisData = new Map();
const expiresAt = new Map();
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function live(key) {
  const exp = expiresAt.get(key);
  if (exp !== undefined && exp <= Date.now()) {
    redisData.delete(key);
    expiresAt.delete(key);
  }
  return redisData.get(key);
}

async function runCommand(args) {
  const name = String(args[0]).toUpperCase();
  if (name === "GET") return live(String(args[1])) ?? null;
  if (name === "SET") {
    const [, key, value, ...opts] = args.map(String);
    const flags = opts.map((o) => o.toUpperCase());
    if (flags.includes("NX") && live(key) !== undefined) return null;
    // A short delay catches routes that return before persistence finishes.
    if (!flags.includes("NX")) await delay(200);
    redisData.set(key, value);
    const px = flags.indexOf("PX");
    if (px >= 0) expiresAt.set(key, Date.now() + Number(opts[px + 1]));
    else expiresAt.delete(key);
    return "OK";
  }
  if (name === "EVAL") {
    const script = String(args[1]);
    const numKeys = Number(args[2]);
    const keys = args.slice(3, 3 + numKeys).map(String);
    const argv = args.slice(3 + numKeys).map(String);
    if (script.includes("sg:write-if-locked")) {
      if (live(keys[0]) !== argv[0]) return 0;
      await delay(50);
      redisData.set(keys[1], argv[1]);
      return 1;
    }
    if (script.includes("sg:release-lock")) {
      if (live(keys[0]) !== argv[0]) return 0;
      redisData.delete(keys[0]);
      expiresAt.delete(keys[0]);
      return 1;
    }
    if (script.includes("sg:rate-limit")) {
      const count = Number(live(keys[0]) ?? 0) + 1;
      redisData.set(keys[0], String(count));
      if (count === 1) expiresAt.set(keys[0], Date.now() + Number(argv[0]));
      return [count, Math.max(0, (expiresAt.get(keys[0]) ?? Date.now()) - Date.now())];
    }
    throw new Error("Unsupported script");
  }
  throw new Error(`Unsupported Redis command: ${name}`);
}

const redis = createServer(async (req, res) => {
  if (req.method !== "POST" || req.headers.authorization !== "Bearer test-token") {
    res.writeHead(401, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "Unauthorized" }));
    return;
  }

  let body = "";
  for await (const chunk of req) body += chunk;

  try {
    const result = await runCommand(JSON.parse(body));
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ result }));
  } catch (error) {
    res.writeHead(400, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: error instanceof Error ? error.message : "Bad request" }));
  }
});

await new Promise((resolve, reject) => {
  redis.once("error", reject);
  redis.listen(0, "127.0.0.1", resolve);
});
const redisAddress = redis.address();
assert.ok(redisAddress && typeof redisAddress === "object");
const redisUrl = `http://127.0.0.1:${redisAddress.port}`;

async function startApp(port = APP_PORT) {
  const base = `http://127.0.0.1:${port}`;
  const child = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", String(port)],
    {
      cwd: process.cwd(),
      env: {
        ...process.env,
        NODE_ENV: "production",
        VERCEL: "1",
        TRUST_PROXY: "1",
        KV_REST_API_URL: redisUrl,
        KV_REST_API_TOKEN: "test-token",
      },
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    }
  );

  let logs = "";
  child.stdout.on("data", (chunk) => (logs += chunk));
  child.stderr.on("data", (chunk) => (logs += chunk));

  for (let i = 0; i < 60; i++) {
    if (child.exitCode !== null) throw new Error(`Next server stopped early.\n${logs}`);
    try {
      const health = await fetch(`${base}/api/health`);
      if (health.ok) {
        const data = await health.json();
        assert.equal(data.mode, "redis");
        return child;
      }
    } catch {
      // The server is still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }

  child.kill();
  throw new Error(`Next server did not become ready.\n${logs}`);
}

async function stopApp(child) {
  if (child.exitCode !== null) return;
  child.kill();
  await Promise.race([
    once(child, "exit"),
    new Promise((resolve) => setTimeout(resolve, 3000)),
  ]);
}

async function post(path, body, { base = APP_BASE, token, ip } = {}) {
  return fetch(base + path, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(ip ? { "X-Forwarded-For": ip } : {}),
    },
    body: JSON.stringify(body),
    redirect: "manual",
  });
}

const username = `redis_${Date.now().toString(36)}`;
const password = "redis-release-ready-42";
let app;
let second;

try {
  app = await startApp();
  const signup = await post("/api/auth/signup", { username, password, displayName: "Redis Test" });
  assert.equal(signup.status, 201, `signup returned ${signup.status}`);
  console.log("PASS signup persisted to Redis");
  await stopApp(app);

  app = await startApp();
  const wrong = await post("/api/auth/login", { username, password: "wrong-password" });
  assert.equal(wrong.status, 401, `wrong password returned ${wrong.status}`);
  console.log("PASS wrong password rejected after restart");

  const login = await post("/api/auth/login", { username, password });
  assert.equal(login.status, 200, `login returned ${login.status}`);
  const cookie = login.headers.get("set-cookie");
  assert.ok(cookie, "login did not set a session cookie");
  console.log("PASS correct login persisted its session");
  await stopApp(app);

  app = await startApp();
  const account = await fetch(`${APP_BASE}/account`, {
    headers: { Cookie: cookie.split(";")[0] },
    redirect: "manual",
  });
  assert.equal(account.status, 200, `account returned ${account.status}`);
  assert.match(await account.text(), new RegExp(`@${username}`));
  console.log("PASS session survives a fresh server instance");

  // Two server instances sharing one Redis, writing at the same moment: the
  // old whole-document save let one overwrite the other.
  second = await startApp(SECOND_PORT);
  const stamp = Date.now().toString(36);
  const names = Array.from({ length: 6 }, (_, i) => `race${i}_${stamp}`);
  const signups = await Promise.all(
    names.map((name, i) =>
      post(
        "/api/auth/signup",
        { username: name, password, displayName: name },
        { base: i % 2 ? SECOND_BASE : APP_BASE, ip: `10.0.0.${i + 1}` }
      )
    )
  );
  assert.deepEqual(
    signups.map((r) => r.status),
    names.map(() => 201)
  );
  const tokens = await Promise.all(signups.map(async (r) => (await r.json()).token));
  const board = await (await fetch(`${APP_BASE}/api/leaderboard`)).json();
  for (const name of names) {
    assert.ok(board.rows.some((row) => row.username === name), `${name} lost in a concurrent write`);
  }
  console.log("PASS concurrent signups on two instances all persisted");

  const syncs = await Promise.all(
    tokens.map((token, i) =>
      post(
        "/api/sync",
        { syncId: `batch_${i}_${stamp}`, delta: { questionsAnswered: i + 1 }, stats: { streak: 1 } },
        { base: i % 2 ? APP_BASE : SECOND_BASE, token }
      )
    )
  );
  assert.deepEqual(
    syncs.map((r) => r.status),
    tokens.map(() => 200)
  );
  const after = await (await fetch(`${SECOND_BASE}/api/leaderboard`)).json();
  for (const [i, name] of names.entries()) {
    const row = after.rows.find((r) => r.username === name);
    assert.equal(row?.score, i + 1, `${name} sync lost in a concurrent write`);
  }
  console.log("PASS concurrent syncs on two instances all persisted");

  console.log("\nRedis auth smoke test passed 6 checks.");
} finally {
  if (second) await stopApp(second);
  if (app) await stopApp(app);
  await new Promise((resolve) => redis.close(resolve));
}
