import Link from "next/link";
import { notFound } from "next/navigation";
import { QuestionCard } from "@/components/QuestionCard";
import { PageHeader } from "@/components/shell/PageHeader";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth";
import { getMarks, getSolutions } from "@/lib/data";
import { pdfUrl } from "@/lib/supabase/env";
import type { Course, ExamPaper, Question, Unit } from "@/lib/types";
import { paperLabel } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function PaperPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sb = await createClient();
  const { data: paper } = await sb.from("exam_papers").select("*, courses(*)").eq("id", id).maybeSingle();
  if (!paper) notFound();
  const p = paper as ExamPaper & { courses: Course };

  const [{ data: qs }, { data: units }, { user }] = await Promise.all([
    sb.from("questions").select("*").eq("exam_paper_id", id).eq("status", "published").order("sort_order"),
    sb.from("units").select("*").eq("course_id", p.course_id),
    getSession(),
  ]);
  const questions = (qs ?? []) as Question[];
  const unitById = new Map(((units ?? []) as Unit[]).map((u) => [u.id, u]));
  const marks = user ? await getMarks(user.id, questions.map((q) => q.id)) : new Map();
  const solutions = await getSolutions(questions.map((q) => q.id));
  const totalMarks = questions.reduce((n, q) => n + (q.marks ?? 0), 0);

  const facts = [
    p.paper_code && ["Paper code", p.paper_code],
    p.max_marks && ["Max marks", String(p.max_marks)],
    p.duration_minutes && ["Duration", `${p.duration_minutes / 60} hours`],
    ["Scheme", p.scheme],
    ["Questions", String(questions.length)],
  ].filter(Boolean) as [string, string][];

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader back={`/s/${p.courses.slug}`} title={`${paperLabel(p)} paper`}
        sub={p.courses.name}
        actions={<>{(p.pdf_path || questions.length > 0) && <a href={p.pdf_path ? pdfUrl(p.pdf_path) : `/print/paper/${p.id}?auto=1`} target="_blank" rel="noreferrer" className="btn-ghost btn-sm">Download PDF</a>}{questions.length > 0 && <Link href={`/analyzer?subject=${p.courses.slug}&paper=${p.id}&view=practice`} className="btn-primary btn-sm">Practise this paper →</Link>}</>} />

      <div className="card p-5">
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-5">
          {facts.map(([k, v]) => <div key={k}><dt className="text-xs text-ink-soft">{k}</dt><dd className="mt-0.5 font-bold">{v}</dd></div>)}
        </dl>
        {p.instructions && <p className="mt-4 border-t border-line pt-4 text-sm text-ink-soft">{p.instructions}</p>}
        {totalMarks > 0 && <p className="mt-3 text-xs text-ink-soft">Tagged questions here carry {totalMarks} marks in total (includes internal choices).</p>}
      </div>

      <div className="mt-5 space-y-3">
        {questions.map((q) => (
          <div key={q.id} id={q.id} className="scroll-mt-24">
            <QuestionCard q={q} unit={q.unit_id ? unitById.get(q.unit_id) : undefined}
              marks={[...(marks.get(q.id) ?? [])]} loggedIn={!!user} showPaperLink={false} solution={solutions.get(q.id) ?? null} />
          </div>
        ))}
        {!questions.length && <p className="card p-8 text-center text-sm text-ink-soft">This paper is still being tagged.</p>}
      </div>
    </div>
  );
}
