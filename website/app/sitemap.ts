import type { MetadataRoute } from "next";
import { SITE_URL } from "./layout";

// Static routes only: profiles, decks, and clubs are intentionally left out
// so user content is discovered by choice (shared links), not by crawlers.
export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ["", "/leaderboard", "/decks", "/clubs", "/login", "/signup", "/privacy", "/terms"];
  return pages.map((p) => ({
    url: `${SITE_URL}${p || "/"}`,
    changeFrequency: p === "" ? "weekly" : "monthly",
    priority: p === "" ? 1 : 0.6,
  }));
}
