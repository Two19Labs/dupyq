import Link from "next/link";
import { getCatalog } from "@/lib/data";
import { PageHeader } from "@/components/shell/PageHeader";

export const dynamic = "force-dynamic";
export const metadata = { title: "Browse colleges" };

export default async function Browse() {
  const { tree } = await getCatalog();
  return (
    <div className="mx-auto max-w-[1100px]">
      <PageHeader title="Browse" sub="Every college and degree on PaperWise. Pick yours to see its subjects and papers." />
      <div className="space-y-4">
        {tree.map(({ college, programmes, questions, papers }) => (
          <section key={college.id} className="card p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <Link href={college.is_live ? `/${college.slug}` : "#"} className="text-lg font-extrabold tracking-tight2 hover:text-blue">{college.name}</Link>
                <p className="text-xs text-ink-soft">{college.is_live ? `${programmes.length} degrees · ${papers} papers · ${questions} questions` : "Coming soon"}</p>
              </div>
              {college.is_live && <Link href={`/${college.slug}`} className="btn-ghost btn-sm">Open {college.short_name} →</Link>}
            </div>
            {college.is_live && (
              <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {programmes.map((p) => (
                  <Link key={p.programme.id} href={`/${college.slug}/${p.programme.slug}`} className="flex items-center justify-between gap-3 rounded-[10px] border border-line px-4 py-3 hover:border-ink-faint">
                    <span className="min-w-0">
                      <span className="block font-bold">{p.programme.short_name ?? p.programme.name}</span>
                      <span className="block truncate text-xs text-ink-soft">{p.programme.name}</span>
                    </span>
                    {p.questions ? <span className="pill-blue shrink-0">{p.questions} Qs</span> : <span className="pill-grey shrink-0">Soon</span>}
                  </Link>
                ))}
              </div>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
