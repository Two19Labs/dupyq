import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { SetupNotice } from "@/components/SetupNotice";
import { supabaseConfigured } from "@/lib/supabase/env";
import { getCollege, getProgrammesForCollege } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function CollegePage({ params }: { params: Promise<{ college: string }> }) {
  if (!supabaseConfigured) return (<><SiteHeader /><SetupNotice /></>);
  const { college: slug } = await params;
  const college = await getCollege(slug);
  if (!college) notFound();
  const programmes = await getProgrammesForCollege(college.id);

  return (
    <>
      <SiteHeader />
      <main className="container-x py-10">
        <Breadcrumbs items={[{ label: "Colleges", href: "/" }, { label: college.short_name ?? college.name }]} />
        <h1 className="mt-4 text-4xl font-bold tracking-tight2">{college.name}</h1>
        <p className="mt-2 text-ink-soft">Pick your course.</p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {programmes.map((p) => (
            <Link key={p.id} href={`/${college.slug}/${p.slug}`} className="card group p-6 transition-colors hover:border-ink">
              <p className="meta">{p.scheme}</p>
              <p className="mt-2 text-2xl font-bold">{p.short_name ?? p.name}</p>
              <p className="mt-1 text-sm text-ink-soft">{p.name}</p>
              <p className="mt-6 text-sm font-semibold text-blue group-hover:underline">See semesters →</p>
            </Link>
          ))}
          {!programmes.length && <p className="text-ink-soft">No courses added yet.</p>}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
