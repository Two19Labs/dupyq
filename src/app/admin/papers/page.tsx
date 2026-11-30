import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { savePaper } from "../actions";
import { PaperFields } from "./PaperFields";
import type { Course, ExamPaper } from "@/lib/types";
import { paperLabel, paperSortKey } from "@/lib/utils";

export default async function PapersAdmin({ searchParams }: { searchParams: Promise<{ course?: string }> }) {
  const { course } = await searchParams;
  const sb = await createClient();
  let pq = sb.from("exam_papers").select("*");
  if (course) pq = pq.eq("course_id", course);
  const [{ data: p }, { data: c }, { data: qs }] = await Promise.all([
    pq,
    sb.from("courses").select("*").order("name"),
    sb.from("questions").select("exam_paper_id, status"),
  ]);
  const courses = (c ?? []) as Course[];
  const courseById = new Map(courses.map((x) => [x.id, x]));
  const counts = new Map<string, { all: number; pub: number }>();
  for (const q of (qs ?? []) as { exam_paper_id: string | null; status: string }[]) {
    if (!q.exam_paper_id) continue;
    const v = counts.get(q.exam_paper_id) ?? { all: 0, pub: 0 };
    v.all++; if (q.status === "published") v.pub++;
    counts.set(q.exam_paper_id, v);
  }
  const papers = ((p ?? []) as ExamPaper[]).sort((a, b) =>
    (courseById.get(a.course_id)?.name ?? "").localeCompare(courseById.get(b.course_id)?.name ?? "") || paperSortKey(b) - paperSortKey(a));

  return (
    <>
      <p className="tag">Content</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight2">Exam papers</h1>
      <form className="mt-6 flex gap-2">
        <select name="course" defaultValue={course ?? ""} className="input w-auto">
          <option value="">All subjects</option>
          {courses.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
        </select>
        <button className="btn-ghost btn-sm">Filter</button>
      </form>

      <div className="card mt-4 overflow-x-auto">
        <table className="table-x">
          <thead><tr><th>Subject</th><th>Paper</th><th>Code</th><th>Scheme</th><th>Questions (pub / all)</th><th>Notes</th></tr></thead>
          <tbody>
            {papers.map((x) => (
              <tr key={x.id}>
                <td>{courseById.get(x.course_id)?.name}</td>
                <td><Link href={`/admin/papers/${x.id}`} className="font-semibold text-blue hover:underline">{paperLabel(x)}</Link></td>
                <td className="font-mono text-xs">{x.paper_code}</td>
                <td className="text-xs">{x.scheme}</td>
                <td className="font-mono text-xs">{counts.get(x.id)?.pub ?? 0} / {counts.get(x.id)?.all ?? 0}</td>
                <td className="max-w-[220px] truncate text-xs text-ink-soft">{x.notes}</td>
              </tr>
            ))}
            {!papers.length && <tr><td colSpan={6} className="text-ink-soft">No papers yet.</td></tr>}
          </tbody>
        </table>
      </div>

      <section className="card mt-8 p-6">
        <h2 className="text-lg font-bold">Add an exam paper</h2>
        <form action={savePaper} className="mt-4 space-y-4">
          <PaperFields courses={courses} courseId={course} />
          <button className="btn-primary">Create paper</button>
        </form>
      </section>
    </>
  );
}
