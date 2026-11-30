import Link from "next/link";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { PageHeader, SectionTitle } from "@/components/shell/PageHeader";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth";
import { getCatalog } from "@/lib/data";
import { deleteFilter } from "@/app/actions";
import { SEMESTERS, type Course, type Mark } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "My progress" };

type MarkRow = {
  mark: Mark; created_at: string;
  questions: { id: string; question_number: string | null; body: string; exam_paper_id: string | null; course_id: string; courses: Course } | null;
};

async function saveCourse(f: FormData) {
  "use server";
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect("/login?next=/dashboard");
  const v = (k: string) => { const x = f.get(k); return typeof x === "string" && x ? x : null; };
  const [college_id, programme_id] = (v("where") ?? "|").split("|");
  await sb.from("profiles").update({
    college_id: college_id || null, programme_id: programme_id || null, semester: v("semester") ? Number(v("semester")) : null,
  }).eq("id", user.id);
  revalidatePath("/dashboard");
}

const FEATURES = [
  ["Your subjects only", "Pick your college, degree and semester once. We show just your subjects."],
  ["Practiced, doubts, bookmarks", "Mark any question and find it again in one place."],
  ["Progress per subject", "See how much of each subject's past questions you've covered."],
  ["Saved filters", "Save Analyzer filters like \"Unit 2, 10-markers\" and reopen them in a click."],
];

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  const { user, profile } = await getSession();

  if (!user) {
    return (
      <div className="mx-auto max-w-3xl">
        <PageHeader title="My progress" sub="Your personal study space. Studying stays free and open; this part needs a free account." />
        <div className="card p-6 sm:p-8">
          <div className="grid gap-3 sm:grid-cols-2">
            {FEATURES.map(([t, d]) => (
              <div key={t} className="rounded-[10px] border border-line bg-paper p-4">
                <p className="font-bold">{t}</p>
                <p className="mt-1 text-sm text-ink-soft">{d}</p>
              </div>
            ))}
          </div>
          <div className="mt-6 flex flex-wrap gap-2">
            <Link href="/signup?next=/dashboard" className="btn-primary">Sign up free</Link>
            <Link href="/login?next=/dashboard" className="btn-ghost">I have an account</Link>
          </div>
        </div>
      </div>
    );
  }

  const editing = (await searchParams).edit === "1";
  const sb = await createClient();
  const [{ tree }, { data: markData }, { data: filterData }, { data: reportData }] = await Promise.all([
    getCatalog(),
    sb.from("user_question_marks")
      .select("mark, created_at, questions(id, question_number, body, exam_paper_id, course_id, courses(*))")
      .eq("user_id", user.id).order("created_at", { ascending: false }),
    sb.from("saved_filters").select("id, name, query, courses(slug, name)").eq("user_id", user.id).order("created_at", { ascending: false }),
    sb.from("question_reports").select("id, reason, status, resolution_note, created_at, questions(question_number, body, courses(name))")
      .eq("reporter_id", user.id).order("created_at", { ascending: false }).limit(10),
  ]);
  const marks = ((markData ?? []) as unknown as MarkRow[]).filter((m) => m.questions);
  const filters = (filterData ?? []) as unknown as { id: string; name: string; query: string; courses: { slug: string; name: string } }[];
  const myReports = (reportData ?? []) as unknown as { id: string; status: string; resolution_note: string | null;
    questions: { question_number: string | null; body: string; courses: { name: string } | null } | null }[];

  // The student's course
  const college = tree.find((c) => c.college.id === profile?.college_id);
  const prog = college?.programmes.find((p) => p.programme.id === profile?.programme_id);
  const sem = profile?.semester ?? null;
  const mySubjects = prog ? prog.subjects.filter((s) => !sem || s.semester === sem) : [];
  const practicedBy = new Map<string, number>();
  const doubtsBy = new Map<string, number>();
  for (const m of marks) {
    const cid = m.questions!.course_id;
    if (m.mark === "practiced") practicedBy.set(cid, (practicedBy.get(cid) ?? 0) + 1);
    if (m.mark === "doubt") doubtsBy.set(cid, (doubtsBy.get(cid) ?? 0) + 1);
  }
  const doubts = marks.filter((m) => m.mark === "doubt");
  const bookmarks = marks.filter((m) => m.mark === "bookmark");
  const practicedTotal = marks.filter((m) => m.mark === "practiced").length;
  const options = tree.filter((c) => c.college.is_live).flatMap((c) => c.programmes.map((p) => ({
    value: `${c.college.id}|${p.programme.id}`, label: `${c.college.short_name} · ${p.programme.short_name ?? p.programme.name}`,
  })));
  const showSetup = editing || !prog;

  const QList = ({ rows, empty }: { rows: MarkRow[]; empty: string }) => (
    <div className="space-y-2">
      {rows.slice(0, 8).map((m) => (
        <Link key={m.questions!.id} href={m.questions!.exam_paper_id ? `/paper/${m.questions!.exam_paper_id}#${m.questions!.id}` : `/s/${m.questions!.courses.slug}?tab=questions`}
          className="block rounded-[10px] border border-line bg-card p-3 hover:border-ink-faint">
          <p className="text-xs text-ink-soft">{m.questions!.courses.name}{m.questions!.question_number && ` · Q${m.questions!.question_number}`}</p>
          <p className="mt-1 line-clamp-2 text-sm">{m.questions!.body}</p>
        </Link>
      ))}
      {!rows.length && <p className="rounded-[10px] border border-dashed border-line p-4 text-sm text-ink-soft">{empty}</p>}
    </div>
  );

  return (
    <div className="mx-auto max-w-[1100px]">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-6">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight2">My progress</h1>
          <p className="mt-1 text-sm text-ink-soft">
            {prog ? <>{college!.college.short_name} · {prog.programme.short_name ?? prog.programme.name}{sem ? ` · Semester ${sem}` : ""} · <Link href="?edit=1" className="font-semibold text-blue">Change</Link></> : "Set up your course to see your subjects."}
          </p>
        </div>
        <dl className="flex divide-x divide-line">
          {[["Practiced", practicedTotal], ["Doubts", doubts.length], ["Bookmarked", bookmarks.length]].map(([l, n]) => (
            <div key={l} className="px-5 first:pl-0 last:pr-0"><dd className="text-xl font-extrabold">{n}</dd><dt className="text-xs text-ink-soft">{l}</dt></div>
          ))}
        </dl>
      </div>

      {showSetup && (
        <form action={saveCourse} className="card mb-8 p-5">
          <p className="font-bold">{prog ? "Change your course" : "Which course are you in?"}</p>
          <p className="mt-0.5 text-sm text-ink-soft">We&apos;ll show only your subjects here. You can still browse everything else.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_180px_auto]">
            <select name="where" required defaultValue={prog ? `${college!.college.id}|${prog.programme.id}` : ""} className="input">
              <option value="" disabled>College and degree…</option>
              {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            <select name="semester" defaultValue={sem ?? ""} className="input">
              <option value="">All semesters</option>
              {SEMESTERS.map((s) => <option key={s} value={s}>Semester {s}</option>)}
            </select>
            <button className="btn-primary">Save</button>
          </div>
        </form>
      )}

      {prog && (
        <section className="mb-10">
          <SectionTitle title="Your subjects" count={mySubjects.length} note={sem ? `Semester ${sem}` : "all semesters"} />
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {mySubjects.map(({ course, questions }) => {
              const done = practicedBy.get(course.id) ?? 0;
              const pct = questions ? Math.round((done / questions) * 100) : 0;
              return (
                <div key={course.id} className="card flex flex-col p-5">
                  <Link href={`/s/${course.slug}`} className="font-extrabold leading-snug tracking-tight2 hover:text-blue">{course.name}</Link>
                  <p className="text-xs text-ink-soft">{course.code}</p>
                  <div className="mt-4 h-1.5 overflow-hidden rounded-pill bg-hover"><div className="h-full bg-blue" style={{ width: `${pct}%` }} /></div>
                  <p className="mt-1.5 text-xs text-ink-soft">{questions ? `${done}/${questions} practiced · ${doubtsBy.get(course.id) ?? 0} doubts` : "Questions coming soon"}</p>
                  {questions > 0 && (
                    <div className="mt-4 flex gap-2">
                      <Link href={`/analyzer?subject=${course.slug}&mine=unpracticed&view=practice`} className="btn-primary btn-sm">Continue</Link>
                      <Link href={`/analyzer?subject=${course.slug}`} className="btn-ghost btn-sm">Analyze</Link>
                    </div>
                  )}
                </div>
              );
            })}
            {!mySubjects.length && <p className="card p-6 text-sm text-ink-soft md:col-span-3">Subjects for this semester are coming soon.</p>}
          </div>
        </section>
      )}

      <div className="grid gap-8 lg:grid-cols-3">
        <section><SectionTitle title="Doubts" count={doubts.length} /><QList rows={doubts} empty="Mark a question as a doubt and it shows up here." /></section>
        <section><SectionTitle title="Bookmarked" count={bookmarks.length} /><QList rows={bookmarks} empty="Bookmark questions to revise them later." /></section>
        <section>
          <SectionTitle title="Saved filters" count={filters.length} />
          <div className="space-y-2">
            {filters.map((f) => (
              <div key={f.id} className="flex items-center justify-between gap-2 rounded-[10px] border border-line bg-card p-3">
                <Link href={`/analyzer?subject=${f.courses.slug}&${f.query}`} className="min-w-0">
                  <p className="truncate text-sm font-bold text-blue">{f.name}</p>
                  <p className="truncate text-xs text-ink-soft">{f.courses.name}</p>
                </Link>
                <form action={deleteFilter}>
                  <input type="hidden" name="id" value={f.id} />
                  <button className="text-xs text-ink-soft hover:text-red-600" aria-label={`Delete ${f.name}`}>✕</button>
                </form>
              </div>
            ))}
            {!filters.length && <p className="rounded-[10px] border border-dashed border-line p-4 text-sm text-ink-soft">Save a filter from the <Link href="/analyzer" className="font-semibold text-blue">Analyzer</Link>.</p>}
          </div>
        </section>
      </div>

      {myReports.length > 0 && (
        <section className="mt-10">
          <SectionTitle title="Questions you reported" count={myReports.length} />
          <div className="space-y-2">
            {myReports.map((r) => (
              <div key={r.id} className="flex items-start justify-between gap-4 rounded-[10px] border border-line bg-card p-3">
                <div className="min-w-0">
                  <p className="text-xs text-ink-soft">{r.questions?.courses?.name}{r.questions?.question_number && ` · Q${r.questions.question_number}`}</p>
                  <p className="mt-1 line-clamp-1 text-sm">{r.questions?.body}</p>
                  {r.resolution_note && <p className="mt-1 text-xs text-ink-soft">Team note: {r.resolution_note}</p>}
                </div>
                <span className={r.status === "resolved" ? "pill-green" : r.status === "open" ? "pill-amber" : "pill-grey"}>
                  {r.status === "resolved" ? "Fixed" : r.status === "open" ? "Being checked" : "Closed"}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
