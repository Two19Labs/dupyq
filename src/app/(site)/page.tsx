import Link from "next/link";
import { getCatalog } from "@/lib/data";
import { getSession } from "@/lib/auth";
import { CatalogSearch, type SearchCollege, type SearchSubject } from "@/components/home/CatalogSearch";
import { RecentSubjects } from "@/components/home/Recent";

export const dynamic = "force-dynamic";

function greeting() {
  const h = Number(new Intl.DateTimeFormat("en-IN", { hour: "numeric", hour12: false, timeZone: "Asia/Kolkata" }).format(new Date()));
  return h < 5 ? "Up late?" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export default async function Home() {
  const [{ tree, totals }, { user, profile }] = await Promise.all([getCatalog(), getSession()]);

  const colleges: SearchCollege[] = tree.map(({ college, programmes, questions, papers }) => ({
    slug: college.slug, name: college.name, short: college.short_name ?? college.name, live: college.is_live, questions, papers,
    programmes: programmes.map((p) => ({
      slug: p.programme.slug, name: p.programme.name, short: p.programme.short_name ?? p.programme.name,
      semesters: p.semesters, questions: p.questions,
    })),
  }));
  const seen = new Set<string>();
  const subjects: SearchSubject[] = [];
  for (const c of tree) for (const p of c.programmes) for (const s of p.subjects) {
    if (seen.has(s.course.id) || !s.questions) continue;
    seen.add(s.course.id);
    subjects.push({ slug: s.course.slug, name: s.course.name, code: s.course.code, questions: s.questions,
      where: `${c.college.short_name ?? c.college.name} · ${p.programme.short_name ?? p.programme.name} · Sem ${s.semester ?? "?"}` });
  }
  const first = profile?.full_name?.split(" ")[0];

  return (
    <div className="mx-auto max-w-[1100px]">
      <div className="flex flex-wrap items-start justify-between gap-6">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight2 sm:text-[28px]">{greeting()}{first ? `, ${first}` : ""}</h1>
          <p className="mt-1 text-sm text-ink-soft">Every DU previous year question, split by unit and year. Free, no login needed.</p>
        </div>
        <dl className="flex divide-x divide-line">
          {[["Questions", totals.questions], ["Papers", totals.papers], ["Subjects", totals.subjects]].map(([l, n]) => (
            <div key={l} className="px-5 first:pl-0 last:pr-0">
              <dd className="text-xl font-extrabold">{n}</dd>
              <dt className="text-xs text-ink-soft">{l}</dt>
            </div>
          ))}
        </dl>
      </div>

      <section className="mt-8">
        <h2 className="mb-3 text-lg font-extrabold tracking-tight2">Find your papers</h2>
        <CatalogSearch colleges={colleges} subjects={subjects} />
      </section>

      <RecentSubjects />

      <section className="mt-10 grid gap-3 md:grid-cols-3">
        <Link href="/analyzer" className="card card-hover group p-5 md:col-span-2">
          <p className="tag">Analyzer</p>
          <p className="mt-2 text-lg font-extrabold tracking-tight2">Filter every question like a pro</p>
          <p className="mt-1 text-sm text-ink-soft">
            Pick a subject, then slice by year, unit, marks and type. See which units carry the most marks before you start.
          </p>
          <span className="btn-primary btn-sm mt-4">Open the Analyzer →</span>
        </Link>
        {user ? (
          <Link href="/dashboard" className="card card-hover p-5">
            <p className="tag">My progress</p>
            <p className="mt-2 text-lg font-extrabold tracking-tight2">Your doubts, bookmarks and progress</p>
            <p className="mt-1 text-sm text-ink-soft">Everything you&apos;ve marked, in one place.</p>
            <span className="btn-ghost btn-sm mt-4">Open →</span>
          </Link>
        ) : (
          <Link href="/signup?next=/dashboard" className="card card-hover p-5">
            <p className="tag">Free account</p>
            <p className="mt-2 text-lg font-extrabold tracking-tight2">Track what you&apos;ve practiced</p>
            <p className="mt-1 text-sm text-ink-soft">Mark doubts and bookmarks, save filters, and see your progress per subject.</p>
            <span className="btn-soft btn-sm mt-4">Sign up free →</span>
          </Link>
        )}
      </section>
    </div>
  );
}
