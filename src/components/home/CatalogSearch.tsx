"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

export type SearchCollege = {
  slug: string; name: string; short: string; live: boolean; questions: number; papers: number;
  programmes: { slug: string; name: string; short: string; semesters: number[]; questions: number }[];
};
export type SearchSubject = { slug: string; name: string; code: string | null; where: string; questions: number };

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
// Common ways students type college names.
const ALIASES: Record<string, string> = {
  sscbs: "shaheed sukhdev college of business studies sukhdev ssc bs",
  srcc: "shri ram college of commerce shriram sri ram",
};

/** Home search: type a college (or a subject) and its degrees appear right there. */
export function CatalogSearch({ colleges, subjects }: { colleges: SearchCollege[]; subjects: SearchSubject[] }) {
  const [q, setQ] = useState("");
  const query = norm(q);

  const matchedColleges = useMemo(() => {
    if (!query) return colleges;
    return colleges.filter((c) => {
      const hay = norm(`${c.name} ${c.short} ${c.slug} ${ALIASES[c.slug] ?? ""} ${c.programmes.map((p) => `${p.name} ${p.short}`).join(" ")}`);
      return query.split(" ").every((w) => hay.includes(w));
    });
  }, [colleges, query]);

  const matchedSubjects = useMemo(() => {
    if (query.length < 3) return [];
    return subjects.filter((s) => norm(`${s.name} ${s.code ?? ""}`).includes(query)).slice(0, 6);
  }, [subjects, query]);

  return (
    <div>
      <label className="flex items-center gap-3 rounded-xl border border-line bg-card px-4 py-3.5 shadow-sm focus-within:border-blue">
        <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-ink-soft" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        <input value={q} onChange={(e) => setQ(e.target.value)} autoFocus
          placeholder="Search your college, e.g. SSCBS, SRCC, Shaheed Sukhdev…"
          className="w-full bg-transparent text-base outline-none placeholder:text-ink-faint" aria-label="Search your college" />
        {q && <button onClick={() => setQ("")} className="text-xs font-semibold text-ink-soft hover:text-ink">Clear</button>}
      </label>

      {matchedSubjects.length > 0 && (
        <div className="mt-4">
          <p className="tag mb-2">Subjects</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {matchedSubjects.map((s) => (
              <Link key={s.slug} href={`/s/${s.slug}`} className="card card-hover flex items-center justify-between gap-3 px-4 py-3">
                <span className="min-w-0">
                  <span className="block truncate text-sm font-bold">{s.name}</span>
                  <span className="block truncate text-xs text-ink-soft">{s.where}</span>
                </span>
                <span className="pill-blue shrink-0">{s.questions} Qs</span>
              </Link>
            ))}
          </div>
        </div>
      )}

      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {matchedColleges.map((c) => (
          <div key={c.slug} className={`card p-5 ${c.live ? "" : "opacity-70"}`}>
            <div className="flex items-start gap-3">
              <span className="flex h-11 min-w-11 shrink-0 items-center justify-center rounded-[10px] border border-line bg-paper px-1.5 text-[11px] font-extrabold text-blue">
                {c.short.slice(0, 6)}
              </span>
              <div className="min-w-0 flex-1">
                <Link href={c.live ? `/${c.slug}` : "#"} className="block font-bold leading-snug hover:text-blue">{c.name}</Link>
                <p className="mt-0.5 text-xs text-ink-soft">
                  {c.live ? `${c.programmes.length} degrees · ${c.papers} papers · ${c.questions} questions` : "Coming soon"}
                </p>
              </div>
            </div>
            {c.live && (
              <div className="mt-4 flex flex-wrap gap-2">
                {c.programmes.map((p) => (
                  <Link key={p.slug} href={`/${c.slug}/${p.slug}`}
                    className={p.questions ? "chip chip-on" : "chip"} title={p.name}>
                    {p.short}
                    {p.questions ? <span className="text-[10px] font-bold opacity-70">{p.questions}</span> : <span className="text-[10px] font-medium">soon</span>}
                  </Link>
                ))}
              </div>
            )}
          </div>
        ))}
        {!matchedColleges.length && !matchedSubjects.length && (
          <div className="card col-span-full p-8 text-center">
            <p className="font-bold">We don&apos;t have that college yet.</p>
            <p className="mt-1 text-sm text-ink-soft">We&apos;re starting with SSCBS and SRCC. Tell us which one to add next at{" "}
              <a href="mailto:connect@two19labs.in" className="font-semibold text-blue">connect@two19labs.in</a>.</p>
          </div>
        )}
      </div>
    </div>
  );
}
