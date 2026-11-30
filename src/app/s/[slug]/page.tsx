import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { SetupNotice } from "@/components/SetupNotice";
import { Heatmap } from "@/components/Heatmap";
import { supabaseConfigured } from "@/lib/supabase/env";
import { getCourse, getSubjectBundle } from "@/lib/data";
import { paperLabel, sortPapers } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  if (!supabaseConfigured) return {};
  const course = await getCourse((await params).slug);
  return course ? { title: `${course.name} PYQs, unit-wise` } : {};
}

export default async function SubjectPage({ params }: { params: Promise<{ slug: string }> }) {
  if (!supabaseConfigured) return (<><SiteHeader /><SetupNotice /></>);
  const course = await getCourse((await params).slug);
  if (!course) notFound();
  const { units, papers, questions, programmes } = await getSubjectBundle(course.id);
  const sorted = sortPapers(papers);
  const practice = `/s/${course.slug}/practice`;

  const byUnit = new Map<string, number>();
  const byPaper = new Map<string, number>();
  const cell = new Map<string, number>();
  for (const q of questions) {
    if (q.unit_id) byUnit.set(q.unit_id, (byUnit.get(q.unit_id) ?? 0) + 1);
    if (q.exam_paper_id) byPaper.set(q.exam_paper_id, (byPaper.get(q.exam_paper_id) ?? 0) + 1);
    if (q.unit_id && q.exam_paper_id) {
      const k = `${q.unit_id}:${q.exam_paper_id}`;
      cell.set(k, (cell.get(k) ?? 0) + 1);
    }
  }
  const heatPapers = sorted.filter((p) => byPaper.has(p.id));
  const untagged = questions.filter((q) => !q.unit_id).length;

  return (
    <>
      <SiteHeader />
      <main className="container-x py-10">
        <p className="meta">
          {programmes.map((p) => `${p.programmes.short_name ?? p.programmes.name} · Sem ${p.semester ?? course.semester}`).join("  ·  ")}
        </p>
        <h1 className="mt-3 text-4xl font-bold tracking-tight2 sm:text-5xl">{course.name}</h1>
        <p className="mt-2 font-mono text-xs text-ink-soft">
          {[course.category, course.code && `Paper code ${course.code}`, course.scheme].filter(Boolean).join(" · ")}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href={practice} className="btn-blue">Practise all {questions.length} questions →</Link>
          {course.syllabus_url && (
            <a href={course.syllabus_url} target="_blank" rel="noreferrer" className="btn-ghost">Official syllabus</a>
          )}
        </div>

        <div className="mt-12 grid gap-8 lg:grid-cols-2">
          <section>
            <p className="tag">Unit-wise</p>
            <div className="mt-4 space-y-3">
              {units.map((u) => (
                <Link key={u.id} href={`${practice}?unit=${u.number}`} className="card group block p-5 transition-colors hover:border-ink">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="meta">Unit {u.number}</p>
                      <p className="mt-1 font-semibold">{u.title}</p>
                      {u.description && <p className="mt-1 line-clamp-2 text-sm text-ink-soft">{u.description}</p>}
                    </div>
                    <span className="shrink-0 rounded-pill bg-blue-50 px-3 py-1 font-mono text-xs font-semibold text-blue dark:bg-blue/20">
                      {byUnit.get(u.id) ?? 0} Qs
                    </span>
                  </div>
                </Link>
              ))}
              {!units.length && <p className="card p-5 text-sm text-ink-soft">Units for this subject are being added.</p>}
              {untagged > 0 && <p className="text-xs text-ink-soft">{untagged} questions not yet tagged to a unit.</p>}
            </div>
          </section>

          <section id="years" className="scroll-mt-20">
            <p className="tag">Year-wise</p>
            <div className="mt-4 space-y-3">
              {sorted.map((p) => {
                const n = byPaper.get(p.id) ?? 0;
                const meta = [
                  p.scheme !== "UGCF-2022" && `${p.scheme} · old syllabus`,
                  p.paper_code,
                  p.exam_type !== "regular" && p.exam_type,
                ].filter(Boolean).join(" · ");
                return (
                  <div key={p.id} className="card flex items-center justify-between gap-4 p-5">
                    <div>
                      <p className="font-semibold">{paperLabel(p)}</p>
                      <p className="meta mt-1">{meta || "Regular"}</p>
                    </div>
                    {n ? (
                      <div className="flex gap-2">
                        <Link href={`/paper/${p.id}`} className="btn-ghost btn-sm">Full paper</Link>
                        <Link href={`${practice}?paper=${p.id}`} className="btn-primary btn-sm">{n} Qs</Link>
                      </div>
                    ) : (
                      <span className="meta">Being tagged</span>
                    )}
                  </div>
                );
              })}
              {!sorted.length && <p className="card p-5 text-sm text-ink-soft">No papers yet.</p>}
            </div>
          </section>
        </div>

        {heatPapers.length > 0 && units.length > 0 && (
          <section id="unit-map" className="mt-12 scroll-mt-20">
            <p className="tag">What gets asked</p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight2">Questions per unit, per paper</h2>
            <p className="mt-1 text-sm text-ink-soft">Darker means more questions. Tap a cell to practise it.</p>
            <div className="card mt-4 p-5">
              <Heatmap units={units} papers={heatPapers} counts={cell} base={practice} />
            </div>
          </section>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
