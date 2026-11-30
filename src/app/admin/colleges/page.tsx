import { createClient } from "@/lib/supabase/server";
import { saveCollege, saveProgramme, toggleCollegeProgramme } from "../actions";
import type { College, Programme } from "@/lib/types";

export default async function CollegesAdmin() {
  const sb = await createClient();
  const [{ data: c }, { data: p }, { data: links }] = await Promise.all([
    sb.from("colleges").select("*").order("short_name"),
    sb.from("programmes").select("*").order("short_name"),
    sb.from("college_programmes").select("*"),
  ]);
  const colleges = (c ?? []) as College[];
  const programmes = (p ?? []) as Programme[];
  const linked = new Set((links ?? []).map((l: { college_id: string; programme_id: string }) => `${l.college_id}:${l.programme_id}`));

  return (
    <>
      <p className="tag">Structure</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight2">Colleges & courses</h1>
      <p className="mt-1 text-sm text-ink-soft">A course (BMS, B.Com) can belong to many colleges. Subjects are linked to courses on the Subjects page.</p>

      <section className="mt-8">
        <h2 className="text-lg font-bold">Colleges</h2>
        <div className="card mt-3 overflow-x-auto">
          <table className="table-x">
            <thead><tr><th>Short name</th><th>Full name</th><th>Slug</th><th>Live</th><th /></tr></thead>
            <tbody>
              {colleges.map((col) => (
                <tr key={col.id}>
                  <td colSpan={5} className="p-0">
                    <form action={saveCollege} className="grid grid-cols-[120px_1fr_120px_60px_auto] items-center gap-2 px-3 py-2">
                      <input type="hidden" name="id" value={col.id} />
                      <input name="short_name" defaultValue={col.short_name ?? ""} className="input" />
                      <input name="name" defaultValue={col.name} className="input" />
                      <input name="slug" defaultValue={col.slug} className="input font-mono text-xs" />
                      <input type="checkbox" name="is_live" defaultChecked={col.is_live} className="h-4 w-4 accent-[#0f3ffe]" />
                      <button className="btn-ghost btn-sm">Save</button>
                    </form>
                  </td>
                </tr>
              ))}
              <tr>
                <td colSpan={5} className="p-0">
                  <form action={saveCollege} className="grid grid-cols-[120px_1fr_120px_60px_auto] items-center gap-2 bg-paper/60 px-3 py-2">
                    <input name="short_name" placeholder="SRCC" className="input" />
                    <input name="name" placeholder="Full college name" className="input" required />
                    <input name="slug" placeholder="auto" className="input font-mono text-xs" />
                    <input type="checkbox" name="is_live" className="h-4 w-4 accent-[#0f3ffe]" />
                    <button className="btn-primary btn-sm">Add</button>
                  </form>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-lg font-bold">Courses</h2>
        <div className="card mt-3 overflow-x-auto">
          <table className="table-x">
            <thead><tr><th>Short name</th><th>Full name</th><th>Slug</th><th>Scheme</th><th /></tr></thead>
            <tbody>
              {programmes.map((pr) => (
                <tr key={pr.id}>
                  <td colSpan={5} className="p-0">
                    <form action={saveProgramme} className="grid grid-cols-[120px_1fr_120px_110px_auto] items-center gap-2 px-3 py-2">
                      <input type="hidden" name="id" value={pr.id} />
                      <input name="short_name" defaultValue={pr.short_name ?? ""} className="input" />
                      <input name="name" defaultValue={pr.name} className="input" />
                      <input name="slug" defaultValue={pr.slug} className="input font-mono text-xs" />
                      <input name="scheme" defaultValue={pr.scheme} className="input" />
                      <button className="btn-ghost btn-sm">Save</button>
                    </form>
                  </td>
                </tr>
              ))}
              <tr>
                <td colSpan={5} className="p-0">
                  <form action={saveProgramme} className="grid grid-cols-[120px_1fr_120px_110px_auto] items-center gap-2 bg-paper/60 px-3 py-2">
                    <input name="short_name" placeholder="B.Com (H)" className="input" />
                    <input name="name" placeholder="Full course name" className="input" required />
                    <input name="slug" placeholder="auto" className="input font-mono text-xs" />
                    <input name="scheme" defaultValue="UGCF-2022" className="input" />
                    <button className="btn-primary btn-sm">Add</button>
                  </form>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-lg font-bold">Which college runs which course</h2>
        <div className="card mt-3 overflow-x-auto">
          <table className="table-x">
            <thead><tr><th>Course</th>{colleges.map((col) => <th key={col.id} className="text-center">{col.short_name ?? col.name}</th>)}</tr></thead>
            <tbody>
              {programmes.map((pr) => (
                <tr key={pr.id}>
                  <td className="font-medium">{pr.short_name ?? pr.name}</td>
                  {colleges.map((col) => {
                    const on = linked.has(`${col.id}:${pr.id}`);
                    return (
                      <td key={col.id} className="text-center">
                        <form action={toggleCollegeProgramme}>
                          <input type="hidden" name="college_id" value={col.id} />
                          <input type="hidden" name="programme_id" value={pr.id} />
                          <input type="hidden" name="linked" value={on ? "1" : "0"} />
                          <button className={on ? "chip chip-on" : "chip"}>{on ? "✓ Linked" : "Link"}</button>
                        </form>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
