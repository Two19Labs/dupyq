import { AnalyzerClient, type InitParams } from "@/components/analyzer/AnalyzerClient";
import { getSession } from "@/lib/auth";
import { getCatalog, getPublicBundle } from "@/lib/data";
import { loadMine, type CatCollege } from "@/lib/analyzer";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata = { title: "Analyzer" };

type SP = Record<string, string | string[] | undefined>;

/**
 * The Analyzer is a client app: this page only sends the catalog (for the picker) and, on a deep link,
 * the chosen subject's data. Every click after that is handled in the browser, so nothing waits on the server.
 */
export default async function Analyzer({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const init: InitParams = {};
  for (const [k, v] of Object.entries(sp)) { const s = Array.isArray(v) ? v[0] : v; if (s) init[k] = s; }
  // Old links used view=practice for the one-by-one view.
  if (init.view === "practice") delete init.view;

  const [{ tree }, { user }] = await Promise.all([getCatalog(), getSession()]);
  const catalog: CatCollege[] = tree.filter((c) => c.college.is_live).map((c) => ({
    slug: c.college.slug,
    name: c.college.short_name ?? c.college.name,
    programmes: c.programmes.map((p) => ({
      slug: p.programme.slug,
      name: p.programme.short_name ?? p.programme.name,
      semesters: p.semesters,
      subjects: p.subjects.map((s) => ({ id: s.course.id, slug: s.course.slug, name: s.course.name, semester: s.semester, questions: s.questions })),
    })),
  }));

  const subject = init.subject ? catalog.flatMap((c) => c.programmes.flatMap((p) => p.subjects)).find((s) => s.slug === init.subject) : undefined;
  // Public subject data comes from the shared server cache; only a signed-in student's marks hit Supabase.
  const initialBundle = subject
    ? { ...(await getPublicBundle(subject.id)), ...(user ? await loadMine(await createClient(), subject.id, user.id) : {}) }
    : null;

  return <AnalyzerClient catalog={catalog} init={init} initialBundle={initialBundle} userId={user?.id ?? null} />;
}
