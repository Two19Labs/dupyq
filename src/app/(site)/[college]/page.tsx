import Link from "next/link";
import { notFound } from "next/navigation";
import { getCatalog } from "@/lib/data";
import { PageHeader } from "@/components/shell/PageHeader";
import { SEMESTERS } from "@/lib/types";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ college: string }> }) {
  const { college: slug } = await params;
  const { tree } = await getCatalog();
  const c = tree.find((x) => x.college.slug === slug);
  return c ? { title: `${c.college.short_name ?? c.college.name} PYQs` } : {};
}

export default async function CollegePage({ params }: { params: Promise<{ college: string }> }) {
  const { college: slug } = await params;
  const { tree } = await getCatalog();
  const entry = tree.find((x) => x.college.slug === slug);
  if (!entry) notFound();
  const { college, programmes, questions, papers } = entry;

  return (
    <div className="mx-auto max-w-[1100px]">
      <PageHeader back="/" title={college.name}
        sub={`${programmes.length} degrees · ${papers} papers · ${questions} questions tagged. Pick your degree.`} />
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {programmes.map(({ programme, semesters, questions: n, subjects }) => (
          <Link key={programme.id} href={`/${college.slug}/${programme.slug}`} className="card card-hover flex flex-col p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-lg font-extrabold tracking-tight2">{programme.short_name ?? programme.name}</p>
                <p className="text-xs text-ink-soft">{programme.name}</p>
              </div>
              {n ? <span className="pill-blue">{n} Qs</span> : <span className="pill-grey">Coming soon</span>}
            </div>
            <div className="mt-4 flex flex-wrap gap-1">
              {SEMESTERS.map((s) => (
                <span key={s} title={semesters.includes(s) ? `Semester ${s} live` : `Semester ${s} coming soon`}
                  className={cn("flex h-6 w-6 items-center justify-center rounded-md text-[11px] font-bold",
                    semesters.includes(s) ? "bg-blue-50 text-blue" : "bg-paper text-ink-faint")}>{s}</span>
              ))}
            </div>
            <p className="mt-4 text-xs text-ink-soft">{subjects.length ? `${subjects.length} subjects added` : "Subjects being added"}</p>
          </Link>
        ))}
        {!programmes.length && <p className="text-ink-soft">No degrees added yet.</p>}
      </div>
    </div>
  );
}
