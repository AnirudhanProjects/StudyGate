import { ImageResponse } from "next/og";

export const alt = "Study Gate. Make procrastination pay rent.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// The Open Book Gate mark, inlined as a data URI: Satori renders <img> data
// URIs reliably, where inline SVG support is patchier.
const MARK_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="14 22 100 84" width="100" height="84">' +
  '<path d="M61 27 L14 35 L14 93 L61 101 Z" fill="#ededec"/>' +
  '<path d="M67 27 L114 35 L114 93 L67 101 Z" fill="#ededec"/>' +
  '<path d="M58 22 h12 v84 h-12 z" fill="#ff5a36"/></svg>';
const MARK = `data:image/svg+xml;base64,${Buffer.from(MARK_SVG).toString("base64")}`;

// Link-preview card, drawn with the brand palette. Satori has no system
// fonts, so this leans on layout and color instead of the display serif.
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#0b0b0c",
          color: "#ededec",
          padding: 72,
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontSize: 26,
            letterSpacing: 6,
            textTransform: "uppercase",
            color: "#8c8c92",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={MARK} width={56} height={47} alt="" />
            <span>Study Gate</span>
          </div>
          <span style={{ color: "#5a5a60" }}>studygateapp@gmail.com</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 96, fontWeight: 700, lineHeight: 1.05 }}>
            Make procrastination
          </div>
          <div
            style={{
              fontSize: 96,
              fontWeight: 700,
              lineHeight: 1.05,
              color: "#ff5a36",
              fontStyle: "italic",
            }}
          >
            pay rent.
          </div>
          <div style={{ marginTop: 28, fontSize: 32, color: "#8c8c92", maxWidth: 900 }}>
            The website blocker that opens your time-sinks only after you review your own
            coursework.
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{ width: 220, height: 2, background: "#ff5a36", display: "flex" }} />
          <div
            style={{
              fontSize: 24,
              letterSpacing: 4,
              textTransform: "uppercase",
              color: "#5a5a60",
            }}
          >
            Spaced repetition · AI-graded recall
          </div>
        </div>
      </div>
    ),
    size
  );
}
