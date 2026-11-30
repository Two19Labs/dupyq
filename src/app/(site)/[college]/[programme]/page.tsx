import Link from "next/link";
import { notFound } from "next/navigation";
import { getCatalog } from "@/lib/data";
import { getSession } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/shell/PageHeader";
import { SEMESTERS } from "@/lib/types";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ college: string; programme: string }> }) {
  const p = await params;
  const { tree } = await getCatalog();
  const c = tree.find((x) => x.college.slug === p.college);
  const prog = c?.programmes.find((x) => x.programme.slug === p.programme);
  return prog && c ? { title: `${c.college.short_name} ${prog.programme.short_name ?? prog.programme.name} PYQs` } : {};
}

export default async function ProgrammePage({
  params, searchParams,
}: { params: Promise<{ college: string; programme: string }>; searchParams: Promise<{ sem?: string }> }) {
  const { college: cSlug, programme: pSlug } = await params;
  const { sem } = await searchParams;
  const { tree } = await getCatalog();
  const c = tree.find((x) => x.college.slug === cSlug);
  const entry = c?.programmes.find((x) => x.programme.slug === pSlug);
  if (!c || !entry) notFound();
  const { college } = c;
  const { programme, subjects, semesters } = entry;

  const active = Number(sem) || semesters[0] || 1;
  const list = subjects.filter((s) => s.semester === active);

  // Practiced counts for logged-in students
  const { user } = await getSession();
  const practiced = new Map<string, number>();
  if (user && list.length) {
    const sb = await createClient();
    const { data } = await sb.from("user_question_marks").select("questions!inner(course_id)").eq("user_id", user.id).eq("mark", "practiced")
      .in("questions.course_id", list.map((s) => s.course.id));
    for (const r of (data ?? []) as unknown as { questions: { course_id: string } }[]) practiced.set(r.questions.course_id, (practiced.get(r.questions.course_id) ?? 0) + 1);
  }

  return (
    <div className="mx-auto max-w-[1100px]">
      <PageHeader back={`/${college.slug}`} title={programme.name}
        crumbs={[{ label: "Home", href: "/" }, { label: college.short_name ?? college.name, href: `/${college.slug}` }, { label: programme.short_name ?? programme.name }]}
        sub="Pick a semester, then a subject to see its papers and questions." />

      <div className="seg overflow-x-auto">
        {SEMESTERS.map((n) => {
          const live = semesters.includes(n);
          return (
            <Link key={n} href={`?sem=${n}`} scroll={false} className={cn("whitespace-nowrap", n === active && "on", !live && n !== active && "opacity-50")}>
              Sem {n}{!live && <span className="ml-1 text-[10px] font-medium">soon</span>}
            </Link>
          );
        })}
      </div>

      {list.length ? (
        <div className="mt-6 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {list.map(({ course, questions, papers, units }) => {
            const done = practiced.get(course.id) ?? 0;
            const pct = questions ? Math.round((done / questions) * 100) : 0;
            return (
              <Link key={course.id} href={`/s/${course.slug}`} className="card card-hover flex flex-col p-5">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs text-ink-soft">{[course.category, course.code].filter(Boolean).join(" · ")}</span>
                  {questions ? <span className="pill-green">Live</span> : <span className="pill-grey">Being tagged</span>}
                </div>
                <p className="mt-2 text-[17px] font-extrabold leading-snug tracking-tight2">{course.name}</p>
                <div className="mt-auto pt-5">
                  <div className="flex gap-4 text-xs text-ink-soft">
                    <span><b className="text-ink">{papers}</b> papers</span>
                    <span><b className="text-ink">{questions}</b> questions</span>
                    <span><b className="text-ink">{units || "–"}</b> units</span>
                  </div>
                  {user && questions > 0 && (
                    <div className="mt-3">
                      <div className="h-1.5 overflow-hidden rounded-pill bg-hover"><div className="h-full bg-blue" style={{ width: `${pct}%` }} /></div>
                      <p className="mt-1 text-[11px] text-ink-soft">{done}/{questions} practiced</p>
                    </div>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="card mt-6 p-10 text-center">
          <p className="text-lg font-extrabold">Semester {active} is coming soon</p>
          <p className="mt-1 text-sm text-ink-soft">We&apos;re adding papers semester by semester, starting with 1, 3, 5 and 7.</p>
        </div>
      )}
    </div>
  );
}
