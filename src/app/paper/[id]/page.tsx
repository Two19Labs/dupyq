import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { SetupNotice } from "@/components/SetupNotice";
import { QuestionCard } from "@/components/QuestionCard";
import { supabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth";
import { getMarks, getSolutions } from "@/lib/data";
import type { Course, ExamPaper, Question, Unit } from "@/lib/types";
import { paperLabel } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function PaperPage({ params }: { params: Promise<{ id: string }> }) {
  if (!supabaseConfigured) return (<><SiteHeader /><SetupNotice /></>);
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

  return (
    <>
      <SiteHeader />
      <main className="container-x max-w-3xl py-8">
        <Link href={`/s/${p.courses.slug}`} className="meta hover:text-ink">← {p.courses.name}</Link>
        <div className="card mt-4 p-6">
          <p className="tag">Full paper</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight2">{p.courses.name}</h1>
          <p className="mt-1 text-lg">{paperLabel(p)}</p>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            {p.paper_code && <div><dt className="meta">Paper code</dt><dd className="font-mono">{p.paper_code}</dd></div>}
            {p.max_marks && <div><dt className="meta">Max marks</dt><dd>{p.max_marks}</dd></div>}
            {p.duration_minutes && <div><dt className="meta">Duration</dt><dd>{p.duration_minutes / 60} hours</dd></div>}
            <div><dt className="meta">Scheme</dt><dd>{p.scheme}</dd></div>
          </dl>
          {p.instructions && <p className="mt-4 border-t border-line pt-4 font-serif text-lg italic text-ink-soft">{p.instructions}</p>}
        </div>
        <div className="mt-6 space-y-4">
          {questions.map((q) => (
            <div key={q.id} id={q.id} className="scroll-mt-24">
              <QuestionCard q={q} unit={q.unit_id ? unitById.get(q.unit_id) : undefined}
                marks={[...(marks.get(q.id) ?? [])]} loggedIn={!!user} showPaperLink={false} solution={solutions.get(q.id) ?? null} />
            </div>
          ))}
          {!questions.length && <p className="card p-8 text-center text-ink-soft">This paper is still being tagged.</p>}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
