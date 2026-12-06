/*
 * lib/db.ts: StudyGate's persistent store.
 *
 * One JSON document with two storage backends selected by environment:
 *
 *  - KV mode (Vercel): if Upstash Redis env vars are present, the document
 *    lives under a single Redis key. Every write goes through `mutate()`,
 *    which takes a short Redis lock, loads the latest document, applies the
 *    change, and writes it back only while it still holds the lock. Writers
 *    on different serverless instances therefore take turns instead of
 *    overwriting each other.
 *
 *  - File mode (local dev, or any host with a disk): a JSON file, flushed
 *    atomically (tmp file + rename). Writes are serialized in-process.
 *
 * Reads (pages, GET routes) use `await dbReady()` then `db()`, which give a
 * recent snapshot. Writes must use the store object `mutate()` passes in,
 * never `db()`, so a concurrent read refresh can't swap it out mid-write.
 *
 * At real scale (thousands of active users) move users, sessions, decks and
 * clubs into separate records or a SQL database; the helpers below all take
 * the store as a parameter, so that swap stays confined to this file.
 */

import {
  accessSync,
  constants,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { randomBytes } from "node:crypto";
import path from "node:path";

/* ------------------------------------------------------------------ types */

/** Cumulative, monotonically-growing counters. */
export type CounterStats = {
  questionsAnswered: number;
  correctAnswers: number;
  wrongAnswers: number;
  studySeconds: number;
  sessions: number;
};

/** Point-in-time values (synced as latest reading). */
export type GaugeStats = {
  streak: number;
  cardsMastered: number;
};

export type Stats = CounterStats & GaugeStats;

export type User = {
  id: string;
  username: string; // canonical lowercase handle
  displayName: string;
  passHash: string; // "salt:scryptHex"
  bio: string;
  createdAt: number;
  clubId: string | null;
  stats: Stats;
  /** Last lifetime totals reported by pre-4.1 extensions (legacy sync). */
  extTotals: CounterStats;
  /** Questions answered per day ("YYYY-MM-DD" → count) for weekly boards. */
  daily: Record<string, number>;
  lastSyncAt: number | null;
  /** Recent delta-sync batch ids, so a retried batch is never counted twice. */
  syncIds?: string[];
  /** The student's UTC offset in minutes (getTimezoneOffset), from the extension. */
  tzOffset?: number;
};

export type Card = { q: string; a: string; o: string[] };

export type Deck = {
  id: string; // short shareable code, e.g. "K7QX2M"
  name: string;
  description: string;
  subject: string;
  cards: Card[];
  ownerId: string;
  downloads: number;
  createdAt: number;
};

export type Club = {
  id: string; // short join code
  name: string;
  description: string;
  ownerId: string;
  memberIds: string[];
  createdAt: number;
};

export type DB = {
  users: Record<string, User>;
  /** sha256(session token) → { userId, createdAt } */
  sessions: Record<string, { userId: string; createdAt: number }>;
  decks: Record<string, Deck>;
  clubs: Record<string, Club>;
};

/* ------------------------------------------------------ load/save machinery */

const configuredDataDir = process.env.STUDYGATE_DATA_DIR?.trim();

// Upstash Redis (what Vercel's Marketplace provisions). Both env-var spellings
// are accepted: KV_* is what the Vercel KV integration injects, UPSTASH_* is
// what a direct Upstash integration injects.
const KV_URL = (process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || "").trim();
const KV_TOKEN = (
  process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || ""
).trim();
export const kvMode = !!(KV_URL && KV_TOKEN);
const KV_KEY = process.env.STUDYGATE_KV_KEY?.trim() || "studygate:db";
const LOCK_KEY = KV_KEY + ":lock";
const LOCK_TTL_MS = 10_000;

const useVercelReadOnlyFallback =
  process.env.VERCEL === "1" && !configuredDataDir && !kvMode;
const DATA_DIR = configuredDataDir
  ? path.resolve(configuredDataDir)
  : path.join(process.cwd(), "data");
const DB_FILE = path.join(DATA_DIR, "studygate.json");

const EMPTY: DB = { users: {}, sessions: {}, decks: {}, clubs: {} };

// Survive Next.js dev-server HMR: keep one instance on globalThis.
const g = globalThis as unknown as {
  __sgDB?: DB;
  __sgDBReady?: Promise<void>;
  __sgWriteChain?: Promise<unknown>;
};

function storageReady(): void {
  if (process.env.NODE_ENV === "production" && !configuredDataDir) {
    throw new Error(
      "Set STUDYGATE_DATA_DIR (persistent disk) or add Upstash Redis (Vercel) in production."
    );
  }
  mkdirSync(DATA_DIR, { recursive: true });
  accessSync(DATA_DIR, constants.R_OK | constants.W_OK);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseDatabase(value: unknown): DB {
  if (!isRecord(value)) throw new Error("Database root must be an object.");
  for (const key of ["users", "sessions", "decks", "clubs"] as const) {
    if (value[key] !== undefined && !isRecord(value[key])) {
      throw new Error(`Database field ${key} must be an object.`);
    }
  }
  return {
    users: (value.users as DB["users"] | undefined) ?? {},
    sessions: (value.sessions as DB["sessions"] | undefined) ?? {},
    decks: (value.decks as DB["decks"] | undefined) ?? {},
    clubs: (value.clubs as DB["clubs"] | undefined) ?? {},
  };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/* ---- Upstash Redis REST client (no dependency) ---- */

export async function kvCommand<T>(command: (string | number)[]): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch(KV_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${KV_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(command),
      signal: ctrl.signal,
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`KV ${command[0]} failed: HTTP ${res.status}`);
    const data = (await res.json()) as { result?: T; error?: string };
    if (data.error) throw new Error(`KV ${command[0]} failed: ${data.error}`);
    return data.result as T;
  } finally {
    clearTimeout(timer);
  }
}

// Lua scripts run atomically inside Redis. The leading comment names each
// one (the local Redis test double keys off it).
const WRITE_IF_LOCKED = `-- sg:write-if-locked
if redis.call('GET', KEYS[1]) == ARGV[1] then
  redis.call('SET', KEYS[2], ARGV[2])
  return 1
end
return 0`;

const RELEASE_LOCK = `-- sg:release-lock
if redis.call('GET', KEYS[1]) == ARGV[1] then
  return redis.call('DEL', KEYS[1])
end
return 0`;

async function kvLoadRaw(): Promise<{ db: DB; raw: string }> {
  const raw = await kvCommand<string | null>(["GET", KV_KEY]);
  if (raw == null || raw === "") return { db: structuredClone(EMPTY), raw: "" };
  try {
    return { db: parseDatabase(JSON.parse(raw)), raw };
  } catch (err) {
    // Fail closed: a corrupt store must never be silently replaced by an
    // empty one on the next save.
    console.error("StudyGate: KV database is unreadable. Refusing to serve empty data.", err);
    throw err;
  }
}

function loadFromFile(): DB {
  // No disk, no KV: public pages render empty states, writes stay disabled.
  if (useVercelReadOnlyFallback) return structuredClone(EMPTY);
  storageReady();
  if (existsSync(DB_FILE)) {
    try {
      return parseDatabase(JSON.parse(readFileSync(DB_FILE, "utf8")));
    } catch (err) {
      console.error("StudyGate: database is unreadable. Refusing to start with empty data.", err);
      throw err;
    }
  }
  return structuredClone(EMPTY);
}

function writeFile(store: DB): void {
  storageReady();
  const tmp = DB_FILE + ".tmp";
  writeFileSync(tmp, JSON.stringify(store), { encoding: "utf8", mode: 0o600 });
  renameSync(tmp, DB_FILE);
}

/**
 * Hydrate the read snapshot. Await this before the first db() call in any
 * page or GET route (getAuth() already does).
 */
export function dbReady(): Promise<void> {
  // Vercel can route consecutive requests to different warm instances. Redis
  // is the source of truth, so do not reuse a process-local snapshot there.
  if (kvMode) {
    return kvLoadRaw().then(({ db: fresh }) => {
      g.__sgDB = fresh;
    });
  }

  if (!g.__sgDBReady) {
    g.__sgDBReady = (async () => {
      if (!g.__sgDB) g.__sgDB = loadFromFile();
    })().catch((err) => {
      g.__sgDBReady = undefined;
      throw err;
    });
  }
  return g.__sgDBReady;
}

/** Read-only snapshot. Never mutate what this returns; use mutate(). */
export function db(): DB {
  if (!g.__sgDB) {
    if (kvMode)
      throw new Error("Store not hydrated. `await dbReady()` before reading the database.");
    g.__sgDB = loadFromFile();
  }
  return g.__sgDB;
}

/** Thrown when the write lock can't be taken in time (heavy contention). */
export class StoreBusyError extends Error {
  constructor() {
    super("The server is busy. Try again in a moment.");
  }
}

/**
 * Run one write transaction. `fn` receives the latest store and may change
 * it; the result is persisted before mutate() resolves. Do slow work
 * (password hashing, body parsing) BEFORE calling this, not inside it.
 */
export async function mutate<T>(fn: (store: DB) => T | Promise<T>): Promise<T> {
  if (kvMode) return kvMutate(fn);

  // File mode: one writer at a time in this process.
  const run = (g.__sgWriteChain ?? Promise.resolve()).catch(() => undefined).then(async () => {
    const store = db();
    try {
      const result = await fn(store);
      writeFile(store);
      return result;
    } catch (err) {
      // Roll the in-memory copy back to what is on disk.
      g.__sgDB = loadFromFile();
      throw err;
    }
  });
  g.__sgWriteChain = run;
  return run;
}

async function kvMutate<T>(fn: (store: DB) => T | Promise<T>): Promise<T> {
  const token = randomBytes(16).toString("hex");
  let locked = false;
  for (let attempt = 0; attempt < 60 && !locked; attempt++) {
    const ok = await kvCommand<string | null>(["SET", LOCK_KEY, token, "NX", "PX", LOCK_TTL_MS]);
    if (ok === "OK") locked = true;
    else await sleep(60 + Math.floor(Math.random() * 90));
  }
  if (!locked) throw new StoreBusyError();

  try {
    const { db: store, raw } = await kvLoadRaw();
    const result = await fn(store);
    const next = JSON.stringify(store);
    if (next !== raw) {
      const wrote = await kvCommand<number>(["EVAL", WRITE_IF_LOCKED, 2, LOCK_KEY, KV_KEY, token, next]);
      if (Number(wrote) !== 1) throw new Error("StudyGate: write lock expired before saving.");
    }
    g.__sgDB = store;
    return result;
  } finally {
    await kvCommand(["EVAL", RELEASE_LOCK, 1, LOCK_KEY, token]).catch((err) =>
      console.warn("StudyGate: lock release failed (it will expire).", err)
    );
  }
}

export function hasWritableStorage(): boolean {
  return kvMode || process.env.NODE_ENV !== "production" || !!configuredDataDir;
}

export function isCommunityReadOnly(): boolean {
  return useVercelReadOnlyFallback;
}

/**
 * Names-only view of the storage configuration for /api/health. Safe to
 * expose: a mode string and which env var NAMES exist. Values never leave
 * the server.
 */
export function storageDiagnostics() {
  const seen = Object.keys(process.env)
    .filter((k) => /(KV|UPSTASH|REDIS)/i.test(k))
    .sort();
  return {
    mode: kvMode
      ? "redis"
      : configuredDataDir
        ? "disk"
        : useVercelReadOnlyFallback
          ? "none"
          : "local-file",
    onVercel: process.env.VERCEL === "1",
    restUrlFound: !!KV_URL,
    restTokenFound: !!KV_TOKEN,
    storageEnvNamesSeen: seen,
  };
}

/* --------------------------------------------------------------- factories */

export const FRESH_COUNTERS: CounterStats = {
  questionsAnswered: 0,
  correctAnswers: 0,
  wrongAnswers: 0,
  studySeconds: 0,
  sessions: 0,
};

export const FRESH_STATS: Stats = { ...FRESH_COUNTERS, streak: 0, cardsMastered: 0 };

const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O/1/I/L

export function shortCode(len = 6): string {
  const bytes = randomBytes(len);
  let out = "";
  for (let i = 0; i < len; i++) out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  return out;
}

export function uniqueCode(taken: Record<string, unknown>, len = 6): string {
  for (let i = 0; i < 50; i++) {
    const code = shortCode(len);
    if (!taken[code]) return code;
  }
  return shortCode(len + 4); // practically unreachable
}

export function newUser(username: string, displayName: string, passHash: string): User {
  return {
    id: "u_" + randomBytes(9).toString("hex"),
    username,
    displayName,
    passHash,
    bio: "",
    createdAt: Date.now(),
    clubId: null,
    stats: structuredClone(FRESH_STATS),
    extTotals: structuredClone(FRESH_COUNTERS),
    daily: {},
    lastSyncAt: null,
  };
}

/* ------------------------------------------------------------------ queries */

/** Canonical handle: trimmed, lowercased, leading @ stripped (the UI shows
 *  "@name" everywhere, so people naturally type it back with the @). */
export function normalizeUsername(v: unknown): string {
  return String(v ?? "").trim().replace(/^@+/, "").toLowerCase();
}

export function findUserByUsername(username: string, store: DB = db()): User | null {
  const uname = normalizeUsername(username);
  for (const u of Object.values(store.users)) if (u.username === uname) return u;
  return null;
}

export function dayKey(d = new Date()): string {
  return (
    d.getFullYear() +
    "-" +
    String(d.getMonth() + 1).padStart(2, "0") +
    "-" +
    String(d.getDate()).padStart(2, "0")
  );
}

/**
 * "YYYY-MM-DD" in a student's own time zone. `offsetMin` uses the
 * Date#getTimezoneOffset convention (minutes behind UTC, e.g. 300 for EST).
 */
export function localDayKey(offsetMin = 0, daysAgo = 0, now = Date.now()): string {
  const d = new Date(now - offsetMin * 60_000 - daysAgo * 86_400_000);
  return (
    d.getUTCFullYear() +
    "-" +
    String(d.getUTCMonth() + 1).padStart(2, "0") +
    "-" +
    String(d.getUTCDate()).padStart(2, "0")
  );
}

/** Questions answered in the student's last 7 local days (including today). */
export function weeklyCount(user: User): number {
  let sum = 0;
  for (let i = 0; i < 7; i++) sum += user.daily[localDayKey(user.tzOffset ?? 0, i)] || 0;
  return sum;
}

export type RankedUser = { user: User; score: number; rank: number };

export function leaderboard(
  range: "all" | "week",
  limit = 100,
  store: DB = db()
): RankedUser[] {
  const users = Object.values(store.users);
  const scored = users
    .map((user) => ({
      user,
      score: range === "week" ? weeklyCount(user) : user.stats.questionsAnswered,
    }))
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.user.stats.questionsAnswered - a.user.stats.questionsAnswered ||
        a.user.createdAt - b.user.createdAt
    );
  return scored.slice(0, limit).map((row, i) => ({ ...row, rank: i + 1 }));
}

/** 1-based all-time rank of a user (by questions answered). */
export function rankOf(userId: string, store: DB = db()): number {
  const users = Object.values(store.users).sort(
    (a, b) =>
      b.stats.questionsAnswered - a.stats.questionsAnswered || a.createdAt - b.createdAt
  );
  const i = users.findIndex((u) => u.id === userId);
  return i < 0 ? 0 : i + 1;
}

export function clubTotal(club: Club, store: DB = db()): number {
  const users = store.users;
  return club.memberIds.reduce((sum, id) => sum + (users[id]?.stats.questionsAnswered || 0), 0);
}

export function clubWeekly(club: Club, store: DB = db()): number {
  const users = store.users;
  return club.memberIds.reduce((sum, id) => {
    const u = users[id];
    return sum + (u ? weeklyCount(u) : 0);
  }, 0);
}

/* ----------------------------------------------------------- public shapes */

/** The safe, public view of a user (never leaks hash/token material). */
export function publicUser(u: User) {
  return {
    username: u.username,
    displayName: u.displayName,
    bio: u.bio,
    createdAt: u.createdAt,
    stats: u.stats,
    weekly: weeklyCount(u),
    clubId: u.clubId,
  };
}

export function publicDeck(d: Deck, includeCards = false, store: DB = db()) {
  const owner = store.users[d.ownerId];
  return {
    code: d.id,
    name: d.name,
    description: d.description,
    subject: d.subject,
    cardCount: d.cards.length,
    downloads: d.downloads,
    createdAt: d.createdAt,
    owner: owner ? { username: owner.username, displayName: owner.displayName } : null,
    ...(includeCards ? { cards: d.cards } : {}),
  };
}
