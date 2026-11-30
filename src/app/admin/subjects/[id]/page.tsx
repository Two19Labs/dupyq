import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  addTopic, deleteSubject, deleteTopic, deleteUnit, linkSubjectProgramme, saveSubject, saveUnit, unlinkSubjectProgramme,
} from "../../actions";
import { ConfirmButton } from "@/components/ConfirmButton";
import { CATEGORIES, SEMESTERS, type Course, type Programme, type Topic, type Unit } from "@/lib/types";

export default async function SubjectEdit({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sb = await createClient();
  const { data: c } = await sb.from("courses").select("*").eq("id", id).maybeSingle();
  if (!c) notFound();
  const course = c as Course;
  const [{ data: u }, { data: t }, { data: p }, { data: links }, { count: paperCount }] = await Promise.all([
    sb.from("units").select("*").eq("course_id", id).order("number"),
    sb.from("topics").select("*, units!inner(course_id)").eq("units.course_id", id).order("name"),
    sb.from("programmes").select("*").order("short_name"),
    sb.from("programme_courses").select("programme_id, semester").eq("course_id", id),
    sb.from("exam_papers").select("id", { count: "exact", head: true }).eq("course_id", id),
  ]);
  const units = (u ?? []) as Unit[];
  const topics = (t ?? []) as Topic[];
  const programmes = (p ?? []) as Programme[];
  const progById = new Map(programmes.map((x) => [x.id, x]));
  const linked = (links ?? []) as { programme_id: string; semester: number | null }[];
  const nextUnit = (units.at(-1)?.number ?? 0) + 1;

  return (
    <>
      <Link href="/admin/subjects" className="meta hover:text-ink">← Subjects</Link>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-3xl font-bold tracking-tight2">{course.name}</h1>
        <div className="flex gap-2">
          <Link href={`/admin/papers?course=${course.id}`} className="btn-ghost btn-sm">{paperCount ?? 0} papers</Link>
          <Link href={`/admin/questions?course=${course.id}`} className="btn-ghost btn-sm">Questions</Link>
          <Link href={`/s/${course.slug}`} className="btn-ghost btn-sm">View live ↗</Link>
        </div>
      </div>

      <section className="card mt-6 p-6">
        <h2 className="font-bold">Details</h2>
        <form action={saveSubject} className="mt-4 grid gap-3 sm:grid-cols-6">
          <input type="hidden" name="id" value={course.id} />
          <div className="sm:col-span-3"><label className="label">Name</label><input name="name" defaultValue={course.name} required className="input" /></div>
          <div className="sm:col-span-2"><label className="label">Unique paper code</label><input name="code" defaultValue={course.code ?? ""} className="input font-mono" /></div>
          <div><label className="label">Type</label>
            <select name="category" defaultValue={course.category ?? "DSC"} className="input">{CATEGORIES.map((k) => <option key={k}>{k}</option>)}</select></div>
          <div><label className="label">Semester</label>
            <select name="semester" defaultValue={course.semester ?? 1} className="input">{SEMESTERS.map((s) => <option key={s}>{s}</option>)}</select></div>
          <div className="sm:col-span-2"><label className="label">Slug (URL)</label><input name="slug" defaultValue={course.slug} className="input font-mono text-xs" /></div>
          <div className="sm:col-span-3"><label className="label">Scheme</label><input name="scheme" defaultValue={course.scheme} className="input" /></div>
          <div className="sm:col-span-6"><label className="label">Official syllabus URL</label><input name="syllabus_url" defaultValue={course.syllabus_url ?? ""} className="input" /></div>
          <div className="sm:col-span-6"><button className="btn-primary btn-sm">Save details</button></div>
        </form>
      </section>

      <section className="card mt-6 p-6">
        <h2 className="font-bold">Taught in</h2>
        <p className="text-xs text-ink-soft">One subject can belong to several courses (common for GE / SEC / VAC).</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {linked.map((l) => (
            <form key={l.programme_id} action={unlinkSubjectProgramme} className="chip">
              <input type="hidden" name="course_id" value={course.id} />
              <input type="hidden" name="programme_id" value={l.programme_id} />
              {progById.get(l.programme_id)?.short_name} · Sem {l.semester}
              <button className="ml-1 hover:text-red-600" aria-label="Remove">✕</button>
            </form>
          ))}
        </div>
        <form action={linkSubjectProgramme} className="mt-3 flex flex-wrap gap-2">
          <input type="hidden" name="course_id" value={course.id} />
          <select name="programme_id" className="input w-auto"><option value="">Add to course…</option>
            {programmes.map((x) => <option key={x.id} value={x.id}>{x.short_name ?? x.name}</option>)}</select>
          <select name="semester" defaultValue={course.semester ?? 1} className="input w-auto">{SEMESTERS.map((s) => <option key={s} value={s}>Sem {s}</option>)}</select>
          <button className="btn-ghost btn-sm">Link</button>
        </form>
      </section>

      <section className="card mt-6 p-6">
        <h2 className="font-bold">Units</h2>
        <p className="text-xs text-ink-soft">Enter these from the official syllabus. Unit counts vary by subject.</p>
        <div className="mt-4 space-y-4">
          {units.map((unit) => (
            <div key={unit.id} className="rounded-xl border border-line p-4">
              <form action={saveUnit} className="grid gap-2 sm:grid-cols-[80px_1fr_auto]">
                <input type="hidden" name="id" value={unit.id} />
                <input type="hidden" name="course_id" value={course.id} />
                <input name="number" type="number" defaultValue={unit.number} className="input" aria-label="Unit number" />
                <input name="title" defaultValue={unit.title} className="input font-semibold" aria-label="Unit title" />
                <button className="btn-ghost btn-sm">Save</button>
                <textarea name="description" defaultValue={unit.description ?? ""} rows={2} placeholder="Syllabus topics (optional)"
                  className="input text-xs sm:col-span-3" />
              </form>
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <span className="meta mr-1">Topics</span>
                {topics.filter((x) => x.unit_id === unit.id).map((tp) => (
                  <form key={tp.id} action={deleteTopic} className="chip">
                    <input type="hidden" name="id" value={tp.id} />{tp.name}
                    <button className="hover:text-red-600" aria-label={`Remove ${tp.name}`}>✕</button>
                  </form>
                ))}
                <form action={addTopic} className="flex gap-1">
                  <input type="hidden" name="unit_id" value={unit.id} />
                  <input name="name" placeholder="+ topic" className="input w-36 py-1 text-xs" />
                </form>
              </div>
              <form action={deleteUnit} className="mt-2 text-right">
                <input type="hidden" name="id" value={unit.id} />
                <ConfirmButton message={`Delete Unit ${unit.number}? Questions tagged to it become untagged.`} className="text-xs text-ink-soft hover:text-red-600">Delete unit</ConfirmButton>
              </form>
            </div>
          ))}
          <form action={saveUnit} className="grid gap-2 rounded-xl border border-dashed border-line p-4 sm:grid-cols-[80px_1fr_auto]">
            <input type="hidden" name="course_id" value={course.id} />
            <input name="number" type="number" defaultValue={nextUnit} className="input" aria-label="Unit number" />
            <input name="title" required placeholder={`Unit ${nextUnit} title`} className="input" />
            <button className="btn-primary btn-sm">Add unit</button>
            <textarea name="description" rows={2} placeholder="Syllabus topics (optional)" className="input text-xs sm:col-span-3" />
          </form>
        </div>
      </section>

      <section className="mt-6 rounded-2xl border border-red-200 p-6">
        <h2 className="font-bold text-red-600">Delete subject</h2>
        <p className="text-xs text-ink-soft">Deletes its units, papers and every question in it. This cannot be undone.</p>
        <form action={deleteSubject} className="mt-3">
          <input type="hidden" name="id" value={course.id} />
          <ConfirmButton message={`Delete ${course.name} and ALL its papers and questions? This cannot be undone.`} className="btn-danger btn-sm">Delete {course.name}</ConfirmButton>
        </form>
      </section>
    </>
  );
}
