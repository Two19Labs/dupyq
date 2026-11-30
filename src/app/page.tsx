import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { SetupNotice } from "@/components/SetupNotice";
import { supabaseConfigured } from "@/lib/supabase/env";
import { getColleges } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function Home() {
  if (!supabaseConfigured) return (<><SiteHeader /><SetupNotice /></>);
  const colleges = await getColleges();

  return (
    <>
      <SiteHeader />
      <main>
        <section className="dots border-b border-line">
          <div className="container-x py-20 text-center sm:py-28">
            <p className="tag justify-center">Free · No login to study · Delhi University</p>
            <h1 className="display mx-auto mt-6 max-w-4xl text-5xl sm:text-7xl md:text-8xl">
              Every DU PYQ.<br />Unit-wise<span className="ml-2 inline-block h-[0.16em] w-[0.16em] bg-blue align-baseline" aria-hidden />
            </h1>
            <p className="mx-auto mt-6 max-w-xl text-lg text-ink-soft">
              Past papers split into single questions, tagged by subject, unit and year. Filter what you need and study it right here.
            </p>
            <p className="mt-3 font-serif text-xl italic text-ink-soft">no PDFs for PDF&apos;s sake.</p>
          </div>
        </section>

        <section className="container-x py-16">
          <p className="tag">Step 1</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight2">Pick your college</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {colleges.map((c) =>
              c.is_live ? (
                <Link key={c.id} href={`/${c.slug}`} className="card group p-6 transition-colors hover:border-ink">
                  <p className="meta">Live</p>
                  <p className="mt-2 text-2xl font-bold">{c.short_name ?? c.name}</p>
                  <p className="mt-1 text-sm text-ink-soft">{c.name}</p>
                  <p className="mt-6 text-sm font-semibold text-blue group-hover:underline">Browse courses →</p>
                </Link>
              ) : (
                <div key={c.id} className="card p-6 opacity-60">
                  <p className="meta">Coming soon</p>
                  <p className="mt-2 text-2xl font-bold">{c.short_name ?? c.name}</p>
                  <p className="mt-1 text-sm text-ink-soft">{c.name}</p>
                </div>
              ),
            )}
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
