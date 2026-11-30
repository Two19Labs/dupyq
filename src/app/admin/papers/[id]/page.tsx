import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ConfirmButton } from "@/components/ConfirmButton";
import { deletePaper, savePaper } from "../../actions";
import { PaperFields } from "../PaperFields";
import type { Course, ExamPaper, Question, Unit } from "@/lib/types";
import { paperLabel, typeLabel } from "@/lib/utils";

const statusStyle: Record<string, string> = {
  published: "bg-blue text-white", review: "bg-amber-500 text-white", draft: "bg-line text-ink", archived: "bg-ink-soft text-paper",
};

export default async function PaperEdit({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sb = await createClient();
  const { data: p } = await sb.from("exam_papers").select("*").eq("id", id).maybeSingle();
  if (!p) notFound();
  const paper = p as ExamPaper;
  const [{ data: c }, { data: q }, { data: u }] = await Promise.all([
    sb.from("courses").select("*").order("name"),
    sb.from("questions").select("*").eq("exam_paper_id", id).order("sort_order"),
    sb.from("units").select("*").eq("course_id", paper.course_id),
  ]);
  const courses = (c ?? []) as Course[];
  const course = courses.find((x) => x.id === paper.course_id);
  const questions = (q ?? []) as Question[];
  const unitById = new Map(((u ?? []) as Unit[]).map((x) => [x.id, x]));
  const nextOrder = (questions.at(-1)?.sort_order ?? 0) + 10;

  return (
    <>
      <Link href="/admin/papers" className="meta hover:text-ink">← Exam papers</Link>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight2">{course?.name}</h1>
          <p className="text-lg text-ink-soft">{paperLabel(paper)}</p>
        </div>
        <div className="flex gap-2">
          <Link href={`/paper/${paper.id}`} className="btn-ghost btn-sm">View live ↗</Link>
          <Link href={`/admin/questions/new?paper=${paper.id}&course=${paper.course_id}&order=${nextOrder}`} className="btn-blue btn-sm">+ Add question</Link>
        </div>
      </div>

      <section className="mt-6">
        <h2 className="font-bold">Questions ({questions.length})</h2>
        <div className="mt-3 space-y-2">
          {questions.map((x) => (
            <Link key={x.id} href={`/admin/questions/${x.id}`} className="card flex items-start gap-4 p-4 hover:border-ink">
              <span className="w-14 shrink-0 font-mono text-sm font-semibold">{x.question_number ?? "?"}</span>
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-sm">{x.body}</p>
                <p className="meta mt-1">
                  {[x.unit_id ? `Unit ${unitById.get(x.unit_id)?.number}` : "No unit", x.marks != null && `${x.marks} marks`, typeLabel(x.question_type)].filter(Boolean).join(" · ")}
                </p>
              </div>
              <span className={`shrink-0 rounded-pill px-2.5 py-0.5 font-mono text-[10px] uppercase ${statusStyle[x.status]}`}>{x.status}</span>
            </Link>
          ))}
          {!questions.length && <p className="card p-6 text-sm text-ink-soft">No questions yet. Add the first one.</p>}
        </div>
      </section>

      <section className="card mt-8 p-6">
        <h2 className="font-bold">Paper details</h2>
        <form action={savePaper} className="mt-4 space-y-4">
          <PaperFields paper={paper} courses={courses} />
          <button className="btn-primary btn-sm">Save paper</button>
        </form>
      </section>

      <section className="mt-6 rounded-2xl border border-red-200 p-6">
        <h2 className="font-bold text-red-600">Delete paper</h2>
        <form action={deletePaper} className="mt-3 flex flex-wrap items-center gap-4">
          <input type="hidden" name="id" value={paper.id} />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="with_questions" className="accent-red-600" /> Also delete its {questions.length} questions</label>
          <ConfirmButton message="Delete this exam paper? This cannot be undone." className="btn-danger btn-sm">Delete paper</ConfirmButton>
        </form>
      </section>
    </>
  );
}
