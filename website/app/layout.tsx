import type { Metadata } from "next";
import { connection } from "next/server";
import { Fraunces, Hanken_Grotesk, JetBrains_Mono } from "next/font/google";
import "./globals.css";

// Editorial pairing: a characterful variable serif for display, a clean grotesk
// for body, and a mono for spec-sheet micro-labels. Deliberately not Inter.
const display = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
});
const sans = Hanken_Grotesk({
  subsets: ["latin"],
  variable: "--font-hanken",
  display: "swap",
});
const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jbmono",
  display: "swap",
});

// Absolute URLs for OG tags and the sitemap. On Vercel, set SITE_URL to the
// real domain once there is one; VERCEL_URL covers preview deployments.
export const SITE_URL =
  process.env.SITE_URL ||
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Study Gate | Turn distraction into study time",
  description:
    "Study Gate blocks distracting sites until you review your own coursework with spaced repetition.",
  openGraph: {
    title: "Study Gate | Turn distraction into study time",
    description:
      "The only website blocker that makes you smarter the more you procrastinate.",
    type: "website",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  // Render every page per request so proxy.ts can give each one a CSP nonce.
  await connection();
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${display.variable} ${sans.variable} ${mono.variable} antialiased`}
    >
      <body>{children}</body>
    </html>
  );
}
