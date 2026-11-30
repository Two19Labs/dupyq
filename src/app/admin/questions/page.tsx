import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { BulkTable, type Row } from "./BulkTable";
import { loadTaxonomy } from "./load";
import { STATUSES, type Question } from "@/lib/types";
import { paperLabel, paperSortKey, typeLabel } from "@/lib/utils";

type SP = { course?: string; paper?: string; unit?: string; status?: string; q?: string; reported?: string };

export default async function QuestionsAdmin({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const sb = await createClient();
  const tax = await loadTaxonomy();

  let query = sb.from("questions").select("*").limit(500);
  if (sp.course) query = query.eq("course_id", sp.course);
  if (sp.paper) query = query.eq("exam_paper_id", sp.paper);
  if (sp.unit === "none") query = query.is("unit_id", null);
  else if (sp.unit) query = query.eq("unit_id", sp.unit);
  if (sp.status) query = query.eq("status", sp.status);
  if (sp.q) query = query.ilike("body", `%${sp.q}%`);
  const { data: openReports } = await sb.from("question_reports").select("question_id").eq("status", "open");
  const reportCount = new Map<string, number>();
  for (const r of (openReports ?? []) as { question_id: string }[]) reportCount.set(r.question_id, (reportCount.get(r.question_id) ?? 0) + 1);
  if (sp.reported) query = query.in("id", [...reportCount.keys(), "00000000-0000-0000-0000-000000000000"]);
  const { data } = await query;
  const questions = (data ?? []) as Question[];

  const courseById = new Map(tax.courses.map((c) => [c.id, c]));
  const paperById = new Map(tax.papers.map((p) => [p.id, p]));
  const unitById = new Map(tax.units.map((u) => [u.id, u]));
  questions.sort((a, b) => {
    const ca = courseById.get(a.course_id)?.name ?? "", cb = courseById.get(b.course_id)?.name ?? "";
    const pa = a.exam_paper_id ? paperSortKey(paperById.get(a.exam_paper_id)!) : 0;
    const pb = b.exam_paper_id ? paperSortKey(paperById.get(b.exam_paper_id)!) : 0;
    return ca.localeCompare(cb) || pb - pa || a.sort_order - b.sort_order;
  });

  const rows: Row[] = questions.map((q) => {
    const p = q.exam_paper_id ? paperById.get(q.exam_paper_id) : undefined;
    const u = q.unit_id ? unitById.get(q.unit_id) : undefined;
    return {
      id: q.id, number: q.question_number, body: q.body,
      subject: courseById.get(q.course_id)?.name ?? "", paper: p ? paperLabel(p) + (p.scheme !== "UGCF-2022" ? ` (${p.scheme})` : "") : "No paper",
      unit: u ? `Unit ${u.number}` : q.off_syllabus ? "Off syllabus" : "None", marks: q.marks, type: typeLabel(q.question_type), status: q.status,
      reports: reportCount.get(q.id) ?? 0, note: q.review_note ?? null,
    };
  });

  const subjectUnits = sp.course ? tax.units.filter((u) => u.course_id === sp.course).sort((a, b) => a.number - b.number) : [];
  const subjectPapers = sp.course ? tax.papers.filter((p) => p.course_id === sp.course) : [];

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="tag">Content</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight2">Questions</h1>
        </div>
        <Link href={`/admin/questions/new${sp.course ? `?course=${sp.course}` : ""}`} className="btn-blue btn-sm">+ Add question</Link>
      </div>

      <form className="mt-6 flex flex-wrap gap-2">
        <input name="q" defaultValue={sp.q ?? ""} placeholder="Search text…" className="input w-48" />
        <select name="course" defaultValue={sp.course ?? ""} className="input w-auto">
          <option value="">All subjects</option>
          {tax.courses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        {sp.course && (
          <select name="paper" defaultValue={sp.paper ?? ""} className="input w-auto">
            <option value="">All papers</option>
            {subjectPapers.sort((a, b) => paperSortKey(b) - paperSortKey(a)).map((p) => <option key={p.id} value={p.id}>{paperLabel(p)}</option>)}
          </select>
        )}
        <select name="unit" defaultValue={sp.unit ?? ""} className="input w-auto">
          <option value="">Any unit</option>
          <option value="none">No unit yet</option>
          {subjectUnits.map((u) => <option key={u.id} value={u.id}>Unit {u.number}</option>)}
        </select>
        <select name="status" defaultValue={sp.status ?? ""} className="input w-auto">
          <option value="">Any status</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <label className="chip cursor-pointer"><input type="checkbox" name="reported" value="1" defaultChecked={!!sp.reported} className="accent-red-600" /> Reported only</label>
        <button className="btn-primary btn-sm">Filter</button>
        <Link href="/admin/questions" className="btn-ghost btn-sm">Reset</Link>
      </form>
      <p className="meta mt-3">{rows.length} questions{rows.length === 500 ? " (first 500)" : ""}</p>

      <BulkTable rows={rows} units={subjectUnits} />
    </>
  );
}
