import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { saveSubject } from "../actions";
import { CATEGORIES, SEMESTERS, type Course, type Programme } from "@/lib/types";

export default async function SubjectsAdmin({ searchParams }: { searchParams: Promise<{ programme?: string; sem?: string }> }) {
  const sp = await searchParams;
  const sb = await createClient();
  const [{ data: c }, { data: p }, { data: links }, { data: units }, { data: qs }] = await Promise.all([
    sb.from("courses").select("*").order("semester").order("name"),
    sb.from("programmes").select("*").order("short_name"),
    sb.from("programme_courses").select("programme_id, course_id, semester"),
    sb.from("units").select("course_id"),
    sb.from("questions").select("course_id, status"),
  ]);
  const programmes = (p ?? []) as Programme[];
  const progById = new Map(programmes.map((x) => [x.id, x]));
  type Link = { programme_id: string; course_id: string; semester: number | null };
  const linksByCourse = new Map<string, Link[]>();
  for (const l of (links ?? []) as Link[]) linksByCourse.set(l.course_id, [...(linksByCourse.get(l.course_id) ?? []), l]);
  const unitCount = new Map<string, number>();
  for (const u of (units ?? []) as { course_id: string }[]) unitCount.set(u.course_id, (unitCount.get(u.course_id) ?? 0) + 1);
  const qCount = new Map<string, { all: number; pub: number }>();
  for (const q of (qs ?? []) as { course_id: string; status: string }[]) {
    const v = qCount.get(q.course_id) ?? { all: 0, pub: 0 };
    v.all++; if (q.status === "published") v.pub++;
    qCount.set(q.course_id, v);
  }

  let courses = (c ?? []) as Course[];
  if (sp.programme) courses = courses.filter((x) => linksByCourse.get(x.id)?.some((l) => l.programme_id === sp.programme));
  if (sp.sem) courses = courses.filter((x) => String(x.semester) === sp.sem);

  return (
    <>
      <p className="tag">Syllabus</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight2">Subjects & units</h1>

      <form className="mt-6 flex flex-wrap gap-2">
        <select name="programme" defaultValue={sp.programme ?? ""} className="input w-auto">
          <option value="">All courses</option>
          {programmes.map((x) => <option key={x.id} value={x.id}>{x.short_name ?? x.name}</option>)}
        </select>
        <select name="sem" defaultValue={sp.sem ?? ""} className="input w-auto">
          <option value="">All semesters</option>
          {SEMESTERS.map((s) => <option key={s} value={s}>Sem {s}</option>)}
        </select>
        <button className="btn-ghost btn-sm">Filter</button>
      </form>

      <div className="card mt-4 overflow-x-auto">
        <table className="table-x">
          <thead><tr><th>Subject</th><th>Code</th><th>Type</th><th>Sem</th><th>Courses</th><th>Units</th><th>Questions</th></tr></thead>
          <tbody>
            {courses.map((x) => (
              <tr key={x.id}>
                <td><Link href={`/admin/subjects/${x.id}`} className="font-semibold text-blue hover:underline">{x.name}</Link></td>
                <td className="font-mono text-xs">{x.code}</td>
                <td>{x.category}</td>
                <td>{x.semester}</td>
                <td className="text-xs">{(linksByCourse.get(x.id) ?? []).map((l) => progById.get(l.programme_id)?.short_name).join(", ")}</td>
                <td className={unitCount.get(x.id) ? "" : "text-amber-600"}>{unitCount.get(x.id) ?? "none"}</td>
                <td className="font-mono text-xs">{qCount.get(x.id)?.pub ?? 0} / {qCount.get(x.id)?.all ?? 0}</td>
              </tr>
            ))}
            {!courses.length && <tr><td colSpan={7} className="text-ink-soft">No subjects match.</td></tr>}
          </tbody>
        </table>
      </div>

      <section className="card mt-8 p-6">
        <h2 className="text-lg font-bold">Add a subject</h2>
        <form action={saveSubject} className="mt-4 grid gap-3 sm:grid-cols-6">
          <div className="sm:col-span-3"><label className="label">Subject name</label><input name="name" required className="input" placeholder="Statistics for Business Decisions" /></div>
          <div className="sm:col-span-2"><label className="label">Unique paper code</label><input name="code" className="input font-mono" placeholder="2922061102" /></div>
          <div><label className="label">Type</label>
            <select name="category" className="input">{CATEGORIES.map((k) => <option key={k}>{k}</option>)}</select></div>
          <div className="sm:col-span-2"><label className="label">Course</label>
            <select name="programme_id" className="input"><option value="">—</option>{programmes.map((x) => <option key={x.id} value={x.id}>{x.short_name ?? x.name}</option>)}</select></div>
          <div><label className="label">Semester</label>
            <select name="semester" className="input">{SEMESTERS.map((s) => <option key={s}>{s}</option>)}</select></div>
          <div><label className="label">Slug prefix</label><input name="slug_prefix" className="input font-mono text-xs" placeholder="bms" /></div>
          <div className="sm:col-span-2"><label className="label">Scheme</label><input name="scheme" defaultValue="UGCF-2022" className="input" /></div>
          <div className="sm:col-span-6"><label className="label">Official syllabus URL</label><input name="syllabus_url" className="input" placeholder="https://..." /></div>
          <div className="sm:col-span-6"><button className="btn-primary">Create subject</button></div>
        </form>
      </section>
    </>
  );
}
