import type { MetadataRoute } from "next";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/supabase/env";

const BASE = "https://paperwise.two19labs.in";

// Rebuilt at most once a day; served from the CDN in between.
export const revalidate = 86400;

/** Only clean, canonical URLs (no filter query strings), so crawlers have a finite list. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false } });
  const [colleges, cp, courses, papers] = await Promise.all([
    sb.from("colleges").select("id, slug"),
    sb.from("college_programmes").select("college_id, programmes(slug)"),
    sb.from("courses").select("slug"),
    sb.from("exam_papers").select("id"),
  ]);

  const slugById = new Map(((colleges.data ?? []) as { id: string; slug: string }[]).map((c) => [c.id, c.slug]));
  const urls = ["/", "/browse", "/papers", "/about", "/privacy", "/terms"];
  for (const slug of slugById.values()) urls.push(`/${slug}`);
  for (const r of (cp.data ?? []) as unknown as { college_id: string; programmes: { slug: string } | null }[]) {
    const c = slugById.get(r.college_id);
    if (c && r.programmes) urls.push(`/${c}/${r.programmes.slug}`);
  }
  for (const c of (courses.data ?? []) as { slug: string }[]) urls.push(`/s/${c.slug}`);
  for (const p of (papers.data ?? []) as { id: string }[]) urls.push(`/paper/${p.id}`);

  return urls.map((u) => ({ url: `${BASE}${u}` }));
}
