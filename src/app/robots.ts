import type { MetadataRoute } from "next";

/**
 * GPTBot (OpenAI's training crawler) is blocked: in Dec 2026 it sent ~97K requests/day crawling
 * Analyzer filter combinations and nearly exhausted the free Vercel + Supabase limits.
 * ChatGPT search (OAI-SearchBot, ChatGPT-User), Google and Bing stay allowed, minus the
 * endless filter URLs and private pages.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "GPTBot", disallow: "/" },
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/analyzer?",
          "/papers?",
          "/s/*/practice",
          "/print/",
          "/admin",
          "/account",
          "/dashboard",
          "/auth/",
          "/no-access",
        ],
      },
    ],
    sitemap: "https://paperwise.two19labs.in/sitemap.xml",
  };
}
