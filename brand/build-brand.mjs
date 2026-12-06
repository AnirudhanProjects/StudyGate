/*
 * build-brand.mjs — single source of truth for the Study Gate mark.
 *
 * "The Open Book Gate": two covers pushed outward from a vermilion spine.
 * Read one way it's an open book, read the other it's gate doors mid-swing.
 *
 * Emits every SVG variant and rasterizes every PNG the extension, the site,
 * and the Chrome Web Store listing need. Re-run after any geometry change:
 *   node brand/build-brand.mjs
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

// sharp lives in the website's dependency tree (Next.js image optimization).
const require = createRequire(import.meta.url);
const sharp = require(
  path.join(fileURLToPath(new URL("../website/node_modules/sharp/lib/index.js", import.meta.url)))
);

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const p = (...s) => path.join(ROOT, ...s);

/* ------------------------------------------------------------------ palette */

const INK = "#0b0b0c";
const PAPER = "#ededec";
const ACCENT = "#ff5a36";

/* ----------------------------------------------------------------- geometry */

// Display mark. Bounds x 14..114, y 22..106, optically centered in a 128 box.
const MARK = {
  left: "M61 27 L14 35 L14 93 L61 101 Z",
  right: "M67 27 L114 35 L114 93 L67 101 Z",
  spine: "M58 22 h12 v84 h-12 z",
};

// Chunky variant: at 16px the display spine lands under 1.5 device pixels and
// turns to mush, so the small icon gets a fatter spine and flatter perspective.
const MARK_SM = {
  left: "M56 28 L18 36 L18 92 L56 100 Z",
  right: "M72 28 L110 36 L110 92 L72 100 Z",
  spine: "M54 23 h20 v82 h-20 z",
};

/** The three paths, optionally scaled about the 128-box centre. */
function markPaths({ mark = MARK, paper = PAPER, accent = ACCENT, scale = 1 } = {}) {
  const g =
    scale === 1 ? "" : ` transform="translate(64,64) scale(${scale}) translate(-64,-64)"`;
  return (
    `<g${g}>` +
    `<path d="${mark.left}" fill="${paper}"/>` +
    `<path d="${mark.right}" fill="${paper}"/>` +
    `<path d="${mark.spine}" fill="${accent}"/>` +
    `</g>`
  );
}

const svg = (body, { viewBox = "0 0 128 128", w = 128, h = 128 } = {}) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${w}" height="${h}">${body}</svg>`;

/**
 * Bare mark on transparency, for an already-dark surface. The viewBox is
 * cropped tight to the artwork (100x84) so `height: 1em` in a lockup gives a
 * predictable optical size next to text.
 */
const bareMark = (opts) =>
  svg(markPaths(opts), { viewBox: "14 22 100 84", w: 100, h: 84 });

/** Rounded tile, for anywhere the mark needs its own background (icons). */
function tileMark({ bg = INK, paper = PAPER, accent = ACCENT, mark = MARK, scale = 0.8, r = 26 } = {}) {
  return svg(
    `<rect width="128" height="128" rx="${r}" ry="${r}" fill="${bg}"/>` +
      markPaths({ mark, paper, accent, scale })
  );
}

/* ------------------------------------------------------------ SVG artefacts */

mkdirSync(p("brand"), { recursive: true });
mkdirSync(p("brand", "store"), { recursive: true });
mkdirSync(p("icons"), { recursive: true });

const files = {
  // bare mark (dark surfaces): nav, popup header, gate overlay
  "brand/logo.svg": bareMark(),
  // shipped inside the extension; referenced by popup.html and options.html
  "icons/logo.svg": bareMark(),
  // primary icon tile
  "brand/logo-tile.svg": tileMark(),
  // alternate: vermilion tile, ink mark
  "brand/logo-tile-accent.svg": tileMark({ bg: ACCENT, paper: INK, accent: PAPER }),
};
for (const [rel, body] of Object.entries(files)) {
  writeFileSync(p(rel), body + "\n", "utf8");
  console.log("svg  ", rel);
}

/* ----------------------------------------------------------------- raster */

const png = async (source, size, out, { width, height } = {}) => {
  const w = width ?? size;
  const h = height ?? size;
  await sharp(Buffer.from(source), { density: 384 })
    .resize(w, h, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png({ compressionLevel: 9 })
    .toFile(p(out));
  console.log("png  ", out, `${w}x${h}`);
};

const tileDisplay = tileMark();
const tileSmall = tileMark({ mark: MARK_SM, scale: 0.88, r: 22 });

// --- extension icons (manifest.json) ---
await png(tileSmall, 16, "icons/icon16.png");
await png(tileSmall, 32, "icons/icon32.png");
await png(tileDisplay, 48, "icons/icon48.png");
await png(tileDisplay, 128, "icons/icon128.png");

// --- website ---
await png(tileDisplay, 180, "website/app/apple-icon.png");
writeFileSync(p("website/app/icon.svg"), tileDisplay + "\n", "utf8");
console.log("svg   website/app/icon.svg");

// --- Chrome Web Store ---
await png(tileDisplay, 128, "brand/store/store-icon-128.png");

/* --------------------------------------------------- store promotional tiles */

/**
 * Promo tile: mark + wordmark on ink. Georgia stands in for Fraunces here
 * because the rasterizer only sees system fonts; it keeps the same editorial
 * serif character at tile sizes.
 */
function promo(w, h) {
  const markH = Math.round(h * 0.30);
  const markW = Math.round(markH * (100 / 84));
  const cx = Math.round(w * 0.5);
  const markY = Math.round(h * 0.20);
  const titleSize = Math.round(h * 0.155);
  const subSize = Math.round(h * 0.052);

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">` +
    `<rect width="${w}" height="${h}" fill="${INK}"/>` +
    `<g transform="translate(${cx - markW / 2} ${markY}) scale(${markW / 128} ${markH / 128})">` +
    `<g transform="translate(0 -22)">` +
    `<path d="${MARK.left}" fill="${PAPER}"/>` +
    `<path d="${MARK.right}" fill="${PAPER}"/>` +
    `<path d="${MARK.spine}" fill="${ACCENT}"/>` +
    `</g></g>` +
    `<text x="${cx}" y="${markY + markH + Math.round(h * 0.20)}" text-anchor="middle" ` +
    `font-family="Georgia, 'Times New Roman', serif" font-size="${titleSize}" font-weight="600" ` +
    `fill="${PAPER}">Study Gate<tspan fill="${ACCENT}">.</tspan></text>` +
    `<text x="${cx}" y="${markY + markH + Math.round(h * 0.20) + Math.round(h * 0.105)}" ` +
    `text-anchor="middle" font-family="Segoe UI, Helvetica, Arial, sans-serif" ` +
    `font-size="${subSize}" letter-spacing="${(subSize * 0.16).toFixed(2)}" ` +
    `fill="#8c8c92">MAKE PROCRASTINATION PAY RENT</text>` +
    `</svg>`
  );
}

// The store rejects anything that isn't the exact pixel size, and `density`
// renders the SVG oversized, so every tile is resized back down explicitly.
for (const [w, h, name] of [
  [440, 280, "promo-small-440x280.png"],
  [1400, 560, "promo-marquee-1400x560.png"],
]) {
  await sharp(Buffer.from(promo(w, h)), { density: 384 })
    .resize(w, h, { fit: "fill" })
    .png({ compressionLevel: 9 })
    .toFile(p("brand", "store", name));
  console.log("png   brand/store/" + name, `${w}x${h}`);
}

console.log("\nbrand build complete.");
