import { redirect } from "next/navigation";

/** The old per-subject practice page now lives in the Analyzer. Keep old links working. */
export default async function OldPractice({ params, searchParams }: {
  params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const p = new URLSearchParams({ subject: slug });
  for (const [k, v] of Object.entries(sp)) {
    const s = Array.isArray(v) ? v[0] : v;
    if (!s) continue;
    if (k === "q") p.set("i", s);                       // old focus index
    else if (k === "view") { if (s !== "list") p.set("view", "practice"); }
    else p.set(k, s);
  }
  if (!sp.view && sp.q) p.set("view", "practice");
  redirect(`/analyzer?${p}`);
}
