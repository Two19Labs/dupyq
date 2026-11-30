import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { SetupNotice } from "@/components/SetupNotice";
import { supabaseConfigured } from "@/lib/supabase/env";
import { getCollege, getProgramme, getProgrammeSubjects } from "@/lib/data";
import { SEMESTERS } from "@/lib/types";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function ProgrammePage({
  params, searchParams,
}: { params: Promise<{ college: string; programme: string }>; searchParams: Promise<{ sem?: string }> }) {
  if (!supabaseConfigured) return (<><SiteHeader /><SetupNotice /></>);
  const { college: cSlug, programme: pSlug } = await params;
  const { sem } = await searchParams;
  const [college, programme] = await Promise.all([getCollege(cSlug), getProgramme(pSlug)]);
  if (!college || !programme) notFound();

  const subjects = await getProgrammeSubjects(programme.id);
  const bySem = new Map<number, typeof subjects>();
  for (const s of subjects) {
    if (!s.semester) continue;
    bySem.set(s.semester, [...(bySem.get(s.semester) ?? []), s]);
  }
  const firstLive = SEMESTERS.find((n) => bySem.has(n)) ?? 1;
  const active = Number(sem) || firstLive;
  const list = (bySem.get(active) ?? []).sort((a, b) => a.course.name.localeCompare(b.course.name));

  return (
    <>
      <SiteHeader />
      <main className="container-x py-10">
        <Breadcrumbs items={[
          { label: "Colleges", href: "/" },
          { label: college.short_name ?? college.name, href: `/${college.slug}` },
          { label: programme.short_name ?? programme.name },
        ]} />
        <h1 className="mt-4 text-4xl font-bold tracking-tight2">{programme.name}</h1>

        <div className="mt-8 flex flex-wrap gap-2">
          {SEMESTERS.map((n) => {
            const live = bySem.has(n);
            return (
              <Link key={n} href={`?sem=${n}`} scroll={false}
                className={cn("chip px-4 py-2 text-sm", n === active && "chip-on", !live && n !== active && "opacity-50")}>
                Sem {n}{!live && <span className="font-mono text-[10px] uppercase">· soon</span>}
              </Link>
            );
          })}
        </div>

        {list.length ? (
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {list.map(({ course, questions }) => (
              <Link key={course.id} href={`/s/${course.slug}`} className="card group flex flex-col p-6 transition-colors hover:border-ink">
                <p className="meta">{[course.category, course.code].filter(Boolean).join(" · ")}</p>
                <p className="mt-2 text-xl font-bold leading-snug">{course.name}</p>
                <p className="mt-auto pt-6 text-sm text-ink-soft">
                  {questions ? <><span className="font-semibold text-ink">{questions}</span> questions tagged</> : "Papers being tagged"}
                </p>
              </Link>
            ))}
          </div>
        ) : (
          <div className="card mt-8 p-10 text-center">
            <p className="tag justify-center">Coming soon</p>
            <p className="mt-3 text-lg font-semibold">Semester {active} isn&apos;t up yet.</p>
            <p className="mt-1 text-sm text-ink-soft">We&apos;re adding papers semester by semester.</p>
          </div>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
