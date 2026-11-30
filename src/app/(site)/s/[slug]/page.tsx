import Link from "next/link";
import { notFound } from "next/navigation";
import { Heatmap } from "@/components/Heatmap";
import { QuestionCard } from "@/components/QuestionCard";
import { TrackRecent } from "@/components/home/Recent";
import { PageHeader } from "@/components/shell/PageHeader";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth";
import { getCourse, getMarks, getSolutions, getSubjectBundle } from "@/lib/data";
import { pdfUrl } from "@/lib/supabase/env";
import type { Mark, Question } from "@/lib/types";
import { cn, paperLabel, paperSortKey, sortPapers } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const course = await getCourse((await params).slug);
  return course ? { title: `${course.name} PYQs, unit-wise` } : {};
}

const TABS = [
  { key: "papers", label: "Papers" },
  { key: "questions", label: "Questions" },
  { key: "units", label: "Units & weightage" },
] as const;

export default async function SubjectPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ tab?: string }> }) {
  const course = await getCourse((await params).slug);
  if (!course) notFound();
  const tabParam = (await searchParams).tab;
  const tab = TABS.find((t) => t.key === tabParam)?.key ?? "papers";
  const { units, papers, questions, programmes } = await getSubjectBundle(course.id);
  const sorted = sortPapers(papers);
  const analyzer = `/analyzer?subject=${course.slug}`;

  const byUnit = new Map<string, number>();
  const marksByUnit = new Map<string, number>();
  const byPaper = new Map<string, number>();
  const cell = new Map<string, number>();
  for (const q of questions) {
    if (q.unit_id) {
      byUnit.set(q.unit_id, (byUnit.get(q.unit_id) ?? 0) + 1);
      marksByUnit.set(q.unit_id, (marksByUnit.get(q.unit_id) ?? 0) + (q.marks ?? 0));
    }
    if (q.exam_paper_id) byPaper.set(q.exam_paper_id, (byPaper.get(q.exam_paper_id) ?? 0) + 1);
    if (q.unit_id && q.exam_paper_id) cell.set(`${q.unit_id}:${q.exam_paper_id}`, (cell.get(`${q.unit_id}:${q.exam_paper_id}`) ?? 0) + 1);
  }
  const heatPapers = sorted.filter((p) => byPaper.has(p.id));
  const untagged = questions.filter((q) => !q.unit_id).length;
  const maxMarks = Math.max(1, ...marksByUnit.values());
  const totalMarks = [...marksByUnit.values()].reduce((a, b) => a + b, 0);

  const prog = programmes[0];
  const where = programmes.map((p) => `${p.programmes.short_name ?? p.programmes.name} · Sem ${p.semester ?? course.semester}`).join("  ·  ");

  // Questions tab needs full rows
  let full: Question[] = [];
  let marks = new Map<string, Set<Mark>>();
  let solutions = new Map<string, string>();
  const { user } = await getSession();
  if (tab === "questions") {
    const sb = await createClient();
    const { data } = await sb.from("questions").select("*").eq("course_id", course.id).eq("status", "published");
    const paperById = new Map(papers.map((p) => [p.id, p]));
    full = ((data ?? []) as Question[]).sort((a, b) => {
      const pa = a.exam_paper_id ? paperSortKey(paperById.get(a.exam_paper_id)!) : 0;
      const pb = b.exam_paper_id ? paperSortKey(paperById.get(b.exam_paper_id)!) : 0;
      return pb - pa || a.sort_order - b.sort_order;
    });
    [marks, solutions] = await Promise.all([
      user ? getMarks(user.id, full.map((x) => x.id)) : Promise.resolve(new Map<string, Set<Mark>>()),
      getSolutions(full.map((x) => x.id)),
    ]);
  }
  const paperById = new Map(papers.map((p) => [p.id, p]));
  const unitById = new Map(units.map((u) => [u.id, u]));
  const groups = [...units.map((u) => ({ key: u.id, title: `Unit ${u.number} · ${u.title}`, list: full.filter((q) => q.unit_id === u.id) })),
    { key: "none", title: "Not tagged to a unit yet", list: full.filter((q) => !q.unit_id) }].filter((g) => g.list.length);

  return (
    <div className="mx-auto max-w-[1100px]">
      <TrackRecent slug={course.slug} name={course.name} where={where} />
      <PageHeader
        back={prog ? undefined : "/"}
        crumbs={[{ label: "Home", href: "/" }, ...(prog ? [{ label: prog.programmes.short_name ?? prog.programmes.name }] : []), { label: course.name }]}
        title={course.name}
        sub={[where, course.code && `Paper code ${course.code}`, course.scheme].filter(Boolean).join(" · ")}
        actions={<>
          {course.syllabus_url && <a href={course.syllabus_url} target="_blank" rel="noreferrer" className="btn-ghost btn-sm">Official syllabus</a>}
          <Link href={analyzer} className="btn-primary btn-sm">Analyze this subject →</Link>
        </>}
      />

      <div className="mb-6 grid grid-cols-3 gap-3 sm:max-w-md">
        {[["Papers", sorted.length], ["Questions", questions.length], ["Units", units.length]].map(([l, n]) => (
          <div key={l} className="card px-4 py-3"><p className="text-xl font-extrabold">{n}</p><p className="text-xs text-ink-soft">{l}</p></div>
        ))}
      </div>

      <div className="mb-5 flex gap-1 border-b border-line">
        {TABS.map((t) => (
          <Link key={t.key} href={`?tab=${t.key}`} scroll={false}
            className={cn("-mb-px border-b-2 px-3 py-2.5 text-sm font-semibold", tab === t.key ? "border-blue text-ink" : "border-transparent text-ink-soft hover:text-ink")}>
            {t.label}
          </Link>
        ))}
      </div>

      {tab === "papers" && (
        <div className="space-y-2">
          {sorted.map((p) => {
            const n = byPaper.get(p.id) ?? 0;
            const meta = [p.scheme !== "UGCF-2022" ? `${p.scheme} (old syllabus)` : "UGCF", p.paper_code && `Code ${p.paper_code}`, p.exam_type !== "regular" && p.exam_type].filter(Boolean).join(" · ");
            return (
              <div key={p.id} className="card flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <div className="flex items-center gap-4">
                  <span className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-blue-50 text-xs font-extrabold text-blue">{String(p.year).slice(2)}</span>
                  <div>
                    <p className="font-bold">{paperLabel(p)}</p>
                    <p className="text-xs text-ink-soft">{meta}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {(p.pdf_path || n > 0) && <a href={p.pdf_path ? pdfUrl(p.pdf_path) : `/print/paper/${p.id}?auto=1`} target="_blank" rel="noreferrer" className="btn-ghost btn-sm">Download PDF</a>}
                  {n ? (<>
                    <Link href={`/paper/${p.id}`} className="btn-ghost btn-sm">Full paper</Link>
                    <Link href={`${analyzer}&paper=${p.id}`} className="btn-soft btn-sm">{n} questions →</Link>
                  </>) : <span className="pill-grey">Being tagged</span>}
                </div>
              </div>
            );
          })}
          {!sorted.length && <p className="card p-8 text-center text-sm text-ink-soft">No papers yet. They&apos;re being added.</p>}
        </div>
      )}

      {tab === "questions" && (
        <div className="space-y-8">
          {groups.map((g) => (
            <section key={g.key}>
              <div className="mb-3 flex items-center justify-between gap-3">
                <h2 className="font-extrabold tracking-tight2">{g.title} <span className="ml-1 text-sm font-semibold text-ink-soft">{g.list.length}</span></h2>
                {g.key !== "none" && <Link href={`${analyzer}&unit=${unitById.get(g.key)?.number}`} className="text-sm font-semibold text-blue hover:underline">Practise this unit →</Link>}
              </div>
              <div className="space-y-3">
                {g.list.map((q) => (
                  <QuestionCard key={q.id} q={q} paper={q.exam_paper_id ? paperById.get(q.exam_paper_id) : undefined}
                    unit={q.unit_id ? unitById.get(q.unit_id) : undefined} marks={[...(marks.get(q.id) ?? [])]} loggedIn={!!user}
                    solution={solutions.get(q.id) ?? null} />
                ))}
              </div>
            </section>
          ))}
          {!groups.length && <p className="card p-8 text-center text-sm text-ink-soft">Questions for this subject are being tagged.</p>}
        </div>
      )}

      {tab === "units" && (
        <div className="space-y-6">
          <div className="card p-5">
            <h2 className="font-extrabold tracking-tight2">Where the marks are</h2>
            <p className="mt-0.5 text-xs text-ink-soft">Total marks asked from each unit across all tagged papers.</p>
            <div className="mt-4 space-y-3">
              {units.map((u) => {
                const m = marksByUnit.get(u.id) ?? 0;
                return (
                  <Link key={u.id} href={`${analyzer}&unit=${u.number}`} className="group block">
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="truncate"><b>Unit {u.number}</b> <span className="text-ink-soft group-hover:text-ink">{u.title}</span></span>
                      <span className="shrink-0 text-xs text-ink-soft">{byUnit.get(u.id) ?? 0} Qs · <b className="text-ink">{m}</b> marks{totalMarks ? ` · ${Math.round((m / totalMarks) * 100)}%` : ""}</span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-pill bg-hover"><div className="h-full rounded-pill bg-blue" style={{ width: `${(m / maxMarks) * 100}%` }} /></div>
                  </Link>
                );
              })}
              {!units.length && <p className="text-sm text-ink-soft">Units for this subject are being added.</p>}
              {untagged > 0 && <p className="text-xs text-ink-soft">{untagged} questions aren&apos;t tagged to a unit yet.</p>}
            </div>
          </div>
          {heatPapers.length > 0 && units.length > 0 && (
            <div className="card p-5">
              <h2 className="font-extrabold tracking-tight2">Questions per unit, per paper</h2>
              <p className="mt-0.5 text-xs text-ink-soft">Darker means more questions. Tap a cell to open those questions.</p>
              <div className="mt-4"><Heatmap units={units} papers={heatPapers} counts={cell} base={analyzer} /></div>
            </div>
          )}
          {units.some((u) => u.description) && (
            <div className="card divide-y divide-line">
              {units.map((u) => (
                <div key={u.id} className="p-5">
                  <p className="font-bold">Unit {u.number}: {u.title}</p>
                  {u.description && <p className="mt-1 text-sm text-ink-soft">{u.description}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
