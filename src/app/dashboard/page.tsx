import Link from "next/link";
import { redirect } from "next/navigation";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { SetupNotice } from "@/components/SetupNotice";
import { supabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth";
import { countPublished } from "@/lib/data";
import { deleteFilter } from "@/app/actions";
import type { Course, Mark } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "My progress" };

type MarkRow = {
  mark: Mark; created_at: string;
  questions: { id: string; question_number: string | null; body: string; exam_paper_id: string | null; courses: Course } | null;
};

export default async function Dashboard() {
  if (!supabaseConfigured) return (<><SiteHeader /><SetupNotice /></>);
  const { user, profile } = await getSession();
  if (!user) redirect("/login?next=/dashboard");
  const sb = await createClient();

  const [{ data: markData }, { data: filterData }, { data: reportData }] = await Promise.all([
    sb.from("user_question_marks")
      .select("mark, created_at, questions(id, question_number, body, exam_paper_id, courses(*))")
      .eq("user_id", user.id).order("created_at", { ascending: false }),
    sb.from("saved_filters").select("id, name, query, courses(slug, name)").eq("user_id", user.id).order("created_at", { ascending: false }),
    sb.from("question_reports").select("id, reason, status, resolution_note, created_at, questions(question_number, body, courses(name))")
      .eq("reporter_id", user.id).order("created_at", { ascending: false }).limit(10),
  ]);
  const myReports = (reportData ?? []) as unknown as { id: string; reason: string; status: string; resolution_note: string | null; created_at: string;
    questions: { question_number: string | null; body: string; courses: { name: string } | null } | null }[];
  const marks = ((markData ?? []) as unknown as MarkRow[]).filter((m) => m.questions);
  const filters = (filterData ?? []) as unknown as { id: string; name: string; query: string; courses: { slug: string; name: string } }[];

  // Progress per subject the user has touched
  const subjects = new Map<string, { course: Course; practiced: number; doubts: number; bookmarks: number }>();
  for (const m of marks) {
    const c = m.questions!.courses;
    const s = subjects.get(c.id) ?? { course: c, practiced: 0, doubts: 0, bookmarks: 0 };
    if (m.mark === "practiced") s.practiced++;
    if (m.mark === "doubt") s.doubts++;
    if (m.mark === "bookmark") s.bookmarks++;
    subjects.set(c.id, s);
  }
  const totals = await countPublished([...subjects.keys()]);
  const totalPracticed = marks.filter((m) => m.mark === "practiced").length;
  const doubts = marks.filter((m) => m.mark === "doubt");
  const bookmarks = marks.filter((m) => m.mark === "bookmark");

  const QList = ({ rows, empty }: { rows: MarkRow[]; empty: string }) => (
    <div className="space-y-2">
      {rows.slice(0, 20).map((m) => (
        <Link key={m.questions!.id} href={m.questions!.exam_paper_id ? `/paper/${m.questions!.exam_paper_id}#${m.questions!.id}` : `/s/${m.questions!.courses.slug}/practice`}
          className="block rounded-xl border border-line bg-card p-3 hover:border-ink">
          <p className="meta">{m.questions!.courses.name}{m.questions!.question_number && ` · Q${m.questions!.question_number}`}</p>
          <p className="mt-1 line-clamp-2 text-sm">{m.questions!.body}</p>
        </Link>
      ))}
      {!rows.length && <p className="text-sm text-ink-soft">{empty}</p>}
    </div>
  );

  return (
    <>
      <SiteHeader />
      <main className="container-x py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="tag">My progress</p>
            <h1 className="mt-2 text-4xl font-bold tracking-tight2">Hi{profile?.full_name ? `, ${profile.full_name}` : ""}</h1>
          </div>
          <form action="/auth/signout" method="post"><button className="btn-ghost btn-sm">Log out</button></form>
        </div>

        <div className="mt-8 grid grid-cols-3 gap-3 sm:max-w-xl">
          {[["Practiced", totalPracticed], ["Doubts", doubts.length], ["Bookmarked", bookmarks.length]].map(([l, n]) => (
            <div key={l} className="card p-4">
              <p className="text-3xl font-black">{n}</p>
              <p className="meta mt-1">{l}</p>
            </div>
          ))}
        </div>

        <section className="mt-10">
          <p className="tag">Subjects</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[...subjects.values()].map(({ course, practiced, doubts: d, bookmarks: b }) => {
              const total = totals.get(course.id) ?? 0;
              const pct = total ? Math.round((practiced / total) * 100) : 0;
              return (
                <Link key={course.id} href={`/s/${course.slug}/practice?mine=unpracticed`} className="card block p-5 hover:border-ink">
                  <p className="font-semibold">{course.name}</p>
                  <div className="mt-3 h-2 overflow-hidden rounded-pill bg-line/60">
                    <div className="h-full bg-blue" style={{ width: `${pct}%` }} />
                  </div>
                  <p className="meta mt-2">{practiced}/{total} practiced · {d} doubts · {b} saved</p>
                </Link>
              );
            })}
            {!subjects.size && (
              <p className="text-sm text-ink-soft">
                Nothing tracked yet. Open a subject, then mark questions as practiced, doubt or bookmark.{" "}
                <Link href="/" className="text-blue hover:underline">Find your subject →</Link>
              </p>
            )}
          </div>
        </section>

        <div className="mt-10 grid gap-8 lg:grid-cols-3">
          <section><p className="tag mb-4">Doubts</p><QList rows={doubts} empty="No doubts flagged." /></section>
          <section><p className="tag mb-4">Bookmarked</p><QList rows={bookmarks} empty="No bookmarks yet." /></section>
          <section>
            <p className="tag mb-4">Saved filters</p>
            <div className="space-y-2">
              {filters.map((f) => (
                <div key={f.id} className="flex items-center justify-between gap-2 rounded-xl border border-line bg-card p-3">
                  <Link href={`/s/${f.courses.slug}/practice?${f.query}`} className="min-w-0">
                    <p className="truncate text-sm font-semibold text-blue">{f.name}</p>
                    <p className="meta truncate">{f.courses.name}</p>
                  </Link>
                  <form action={deleteFilter}>
                    <input type="hidden" name="id" value={f.id} />
                    <button className="text-xs text-ink-soft hover:text-red-600" aria-label={`Delete ${f.name}`}>✕</button>
                  </form>
                </div>
              ))}
              {!filters.length && <p className="text-sm text-ink-soft">Save a filter from any practice page.</p>}
            </div>
          </section>
        </div>
        {myReports.length > 0 && (
          <section className="mt-10">
            <p className="tag mb-4">Questions you reported</p>
            <div className="space-y-2">
              {myReports.map((r) => (
                <div key={r.id} className="flex items-start justify-between gap-4 rounded-xl border border-line bg-card p-3">
                  <div className="min-w-0">
                    <p className="meta">{r.questions?.courses?.name}{r.questions?.question_number && ` · Q${r.questions.question_number}`}</p>
                    <p className="mt-1 line-clamp-1 text-sm">{r.questions?.body}</p>
                    {r.resolution_note && <p className="mt-1 text-xs text-ink-soft">Team note: {r.resolution_note}</p>}
                  </div>
                  <span className={`shrink-0 rounded-pill px-2.5 py-0.5 font-mono text-[10px] uppercase ${r.status === "resolved" ? "bg-blue text-white" : r.status === "open" ? "bg-amber-500 text-white" : "bg-line text-ink"}`}>
                    {r.status === "resolved" ? "Fixed" : r.status === "open" ? "Being checked" : "Closed"}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
