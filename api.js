/*
 * api.js — Study Gate account client (shared by options + background).
 *
 * Talks to the Study Gate website. The server URL and the session token live in
 * chrome.storage.local; the token is sent as a Bearer header (never a cookie),
 * so the same account works from the extension and the site independently.
 *
 * Attaches to `self` so it loads in both the options page (<script>) and the
 * service worker (importScripts).
 */
(function (root) {
    "use strict";

    // Production account and community API. Users can override this under
    // Community > Advanced when testing against a local development server.
    const DEFAULT_BASE = "https://www.studygate.site";
    const LEGACY_LOCAL_BASE = "http://localhost:3000";
    const SERVER_MIGRATION_KEY = "sgProductionServerV1";

    function storageGet(keys) {
        return new Promise((resolve) => chrome.storage.local.get(keys, resolve));
    }
    function storageSet(obj) {
        return new Promise((resolve) => chrome.storage.local.set(obj, resolve));
    }

    async function config() {
        const d = await storageGet([
            "sgServerUrl", "sgToken", "sgUser", SERVER_MIGRATION_KEY
        ]);
        let base = (d.sgServerUrl || DEFAULT_BASE).replace(/\/+$/, "");

        // Move existing installs off the old development server once. After
        // migration, developers can still set a local address manually.
        if (!d[SERVER_MIGRATION_KEY]) {
            const update = { [SERVER_MIGRATION_KEY]: true };
            if (base === LEGACY_LOCAL_BASE) {
                base = DEFAULT_BASE;
                update.sgServerUrl = DEFAULT_BASE;
            }
            await storageSet(update);
        }

        return {
            base,
            token: d.sgToken || "",
            user: d.sgUser || null
        };
    }

    async function request(path, { method = "GET", body, auth = true } = {}) {
        const { base, token } = await config();
        const headers = {};
        if (body !== undefined) headers["Content-Type"] = "application/json";
        if (auth && token) headers["Authorization"] = "Bearer " + token;

        let res;
        try {
            res = await fetch(base + path, {
                method,
                headers,
                body: body !== undefined ? JSON.stringify(body) : undefined
            });
        } catch {
            throw new Error(
                `Can't reach the Study Gate server at ${base}. ` +
                `Check your internet connection or update the server address ` +
                `under Community > Advanced.`
            );
        }
        let json = {};
        try { json = await res.json(); } catch { /* empty body */ }
        if (!res.ok) throw new Error(json.error || `Request failed (${res.status}).`);
        return json;
    }

    /* ------------------------------------------------------------- session */

    async function signup(username, password, displayName) {
        const out = await request("/api/auth/signup", {
            method: "POST", auth: false, body: { username, password, displayName }
        });
        await storageSet({ sgToken: out.token, sgUser: out.user });
        return out.user;
    }

    async function login(username, password) {
        const out = await request("/api/auth/login", {
            method: "POST", auth: false, body: { username, password }
        });
        await storageSet({ sgToken: out.token, sgUser: out.user });
        return out.user;
    }

    async function logout() {
        try { await request("/api/auth/logout", { method: "POST" }); } catch { /* ignore */ }
        // Unsent activity belongs to the account that earned it; drop it.
        await storageSet({ sgToken: "", sgUser: null, sgPending: {}, sgOutbox: null });
    }

    async function me() {
        const out = await request("/api/me");
        await storageSet({ sgUser: out.user });
        return out;
    }

    /* --------------------------------------------------------------- data */

    // Send one batch of new activity (built by the service worker, which owns
    // the pending counters). Returns the server's view: user, rank, club.
    async function syncBatch(batch) {
        const out = await request("/api/sync", { method: "POST", body: batch });
        await storageSet({ sgUser: out.user, sgLastSync: Date.now() });
        return out;
    }

    function publishDeck(deck) {
        return request("/api/decks", { method: "POST", body: deck });
    }

    function importDeck(code) {
        return request("/api/decks/" + encodeURIComponent(code) + "/import", {
            method: "POST", auth: false
        });
    }

    async function isSignedIn() {
        const { token } = await config();
        return !!token;
    }

    // Is the server up? Cheap unauthenticated GET with a short timeout.
    async function ping() {
        const { base } = await config();
        try {
            const ctrl = new AbortController();
            const timer = setTimeout(() => ctrl.abort(), 4000);
            const res = await fetch(base + "/api/leaderboard", { signal: ctrl.signal });
            clearTimeout(timer);
            return res.ok;
        } catch {
            return false;
        }
    }

    // Frozen for the same reason as StudyGateSR: no runtime swaps of the
    // functions trusted contexts call.
    root.StudyGateAPI = Object.freeze({
        DEFAULT_BASE,
        config,
        signup,
        login,
        logout,
        me,
        syncBatch,
        publishDeck,
        importDeck,
        isSignedIn,
        ping,
        setServerUrl: (url) => storageSet({ sgServerUrl: url }),
        currentUser: async () => (await config()).user
    });
})(typeof self !== "undefined" ? self : this);
