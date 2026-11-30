import Link from "next/link";
import { PageHeader } from "@/components/shell/PageHeader";
import { createClient } from "@/lib/supabase/server";
import { getCatalog } from "@/lib/data";
import { pdfUrl } from "@/lib/supabase/env";
import type { ExamPaper } from "@/lib/types";
import { SEMESTERS } from "@/lib/types";
import { cn, paperLabel, sortPapers } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Paper repository", description: "Search and download DU past question papers." };

type SP = Record<string, string | undefined>;
const SCHEMES = [{ v: "nep", l: "NEP (current)" }, { v: "cbcs", l: "CBCS (old)" }, { v: "all", l: "Both" }];

function link(sp: SP, ch: Record<string, string | null>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) if (v) p.set(k, v);
  for (const [k, v] of Object.entries(ch)) { if (v == null) p.delete(k); else p.set(k, v); }
  const s = p.toString();
  return s ? `?${s}` : "?";
}

export default async function Papers({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const { tree } = await getCatalog();
  const sb = await createClient();
  const [{ data: paperRows }, { data: qRows }] = await Promise.all([
    sb.from("exam_papers").select("*"),
    sb.from("questions").select("exam_paper_id").eq("status", "published"),
  ]);
  const qCount = new Map<string, number>();
  for (const r of (qRows ?? []) as { exam_paper_id: string | null }[]) if (r.exam_paper_id) qCount.set(r.exam_paper_id, (qCount.get(r.exam_paper_id) ?? 0) + 1);

  const live = tree.filter((c) => c.college.is_live);
  const scheme = sp.scheme === "cbcs" || sp.scheme === "all" ? sp.scheme : "nep";
  const q = (sp.q ?? "").trim().toLowerCase();
  const sem = Number(sp.sem) || null;
  const programmes = [...new Map((sp.college ? live.filter((c) => c.college.slug === sp.college) : live)
    .flatMap((c) => c.programmes).map((p) => [p.programme.slug, p])).values()];

  // Subjects in scope, with where they're taught
  type Entry = { slug: string; name: string; code: string | null; where: string[]; semester: number | null; papers: ExamPaper[] };
  const bySubject = new Map<string, Entry>();
  for (const c of sp.college ? live.filter((x) => x.college.slug === sp.college) : live)
    for (const p of c.programmes) {
      if (sp.programme && p.programme.slug !== sp.programme) continue;
      for (const s of p.subjects) {
        if (sem && s.semester !== sem) continue;
        const e = bySubject.get(s.course.id) ?? { slug: s.course.slug, name: s.course.name, code: s.course.code, where: [], semester: s.semester, papers: [] };
        const w = `${c.college.short_name} ${p.programme.short_name ?? p.programme.name} · Sem ${s.semester ?? "?"}`;
        if (!e.where.includes(w)) e.where.push(w);
        bySubject.set(s.course.id, e);
      }
    }
  for (const p of (paperRows ?? []) as ExamPaper[]) {
    const e = bySubject.get(p.course_id);
    if (!e) continue;
    const isNep = p.scheme === "UGCF-2022";
    if (scheme === "nep" && !isNep) continue;
    if (scheme === "cbcs" && isNep) continue;
    if (sp.year && String(p.year) !== sp.year) continue;
    e.papers.push(p);
  }
  let subjects = [...bySubject.values()].filter((s) => s.papers.length);
  if (q) subjects = subjects.filter((s) => {
    const hay = `${s.name} ${s.code ?? ""} ${s.where.join(" ")} ${s.papers.map((p) => `${p.year} ${p.paper_code ?? ""} ${p.session}`).join(" ")}`.toLowerCase();
    return q.split(/\s+/).every((w) => hay.includes(w));
  });
  subjects.sort((a, b) => (a.semester ?? 9) - (b.semester ?? 9) || a.name.localeCompare(b.name));
  const years = [...new Set(((paperRows ?? []) as ExamPaper[]).map((p) => p.year))].sort((a, b) => b - a);
  const totalPapers = subjects.reduce((n, s) => n + s.papers.length, 0);
  const withPdf = subjects.reduce((n, s) => n + s.papers.filter((p) => p.pdf_path || qCount.get(p.id)).length, 0);

  const Chip = ({ k, v, label }: { k: string; v: string | null; label: string }) => (
    <Link scroll={false} href={link(sp, { [k]: v, ...(k === "college" ? { programme: null } : {}) })}
      className={(v == null ? !sp[k] : sp[k] === v) ? "chip chip-on" : "chip"}>{label}</Link>
  );

  return (
    <div className="mx-auto max-w-[1100px]">
      <PageHeader title="Paper repository"
        sub={<>Search and download past question papers. Papers are sourced from the{" "}
          <a href="https://qb.exam.du.ac.in/" target="_blank" rel="noreferrer" className="font-semibold text-blue hover:underline">University of Delhi Examination Branch</a>.</>} />

      <form className="flex gap-2">
        {Object.entries(sp).filter(([k, v]) => k !== "q" && v).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
        <label className="flex flex-1 items-center gap-3 rounded-xl border border-line bg-card px-4 py-3 focus-within:border-blue">
          <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-ink-soft" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input name="q" defaultValue={sp.q ?? ""} placeholder="Search a subject, paper code or year, e.g. macroeconomics 2024"
            className="w-full bg-transparent text-sm outline-none placeholder:text-ink-faint" />
        </label>
        <button className="btn-primary">Search</button>
      </form>

      <div className="card mt-4 space-y-3 p-4">
        <div className="flex flex-wrap items-center gap-1.5"><span className="w-20 text-xs font-bold text-ink-soft">College</span>
          <Chip k="college" v={null} label="All" />{live.map((c) => <Chip key={c.college.id} k="college" v={c.college.slug} label={c.college.short_name ?? c.college.name} />)}
        </div>
        <div className="flex flex-wrap items-center gap-1.5"><span className="w-20 text-xs font-bold text-ink-soft">Degree</span>
          <Chip k="programme" v={null} label="All" />{programmes.map((p) => <Chip key={p.programme.id} k="programme" v={p.programme.slug} label={p.programme.short_name ?? p.programme.name} />)}
        </div>
        <div className="flex flex-wrap items-center gap-1.5"><span className="w-20 text-xs font-bold text-ink-soft">Semester</span>
          <Chip k="sem" v={null} label="All" />{SEMESTERS.map((s) => <Chip key={s} k="sem" v={String(s)} label={String(s)} />)}
        </div>
        <div className="flex flex-wrap items-center gap-1.5"><span className="w-20 text-xs font-bold text-ink-soft">Year</span>
          <Chip k="year" v={null} label="All" />{years.map((y) => <Chip key={y} k="year" v={String(y)} label={String(y)} />)}
        </div>
        <div className="flex flex-wrap items-center gap-1.5"><span className="w-20 text-xs font-bold text-ink-soft">Syllabus</span>
          <div className="seg">
            {SCHEMES.map((s) => <Link key={s.v} scroll={false} href={link(sp, { scheme: s.v === "nep" ? null : s.v })} className={scheme === s.v ? "on" : ""}>{s.l}</Link>)}
          </div>
        </div>
      </div>

      <p className="mt-5 flex items-center gap-2 text-sm">
        <span className="h-2 w-2 rounded-full bg-emerald-500" /><b>{totalPapers}</b> papers in <b>{subjects.length}</b> subjects
        <span className="text-ink-soft">· {withPdf} with PDF</span>
      </p>

      <div className="mt-3 space-y-3">
        {subjects.map((s) => (
          <section key={s.slug} className="card p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <Link href={`/s/${s.slug}`} className="text-[17px] font-extrabold tracking-tight2 hover:text-blue">{s.name}</Link>
                <p className="text-xs text-ink-soft">{[s.where.join(" · "), s.code && `Code ${s.code}`].filter(Boolean).join(" · ")}</p>
              </div>
              <Link href={`/analyzer?subject=${s.slug}`} className="btn-soft btn-sm">Analyze →</Link>
            </div>
            <div className="mt-4 divide-y divide-line rounded-[10px] border border-line">
              {sortPapers(s.papers).map((p) => {
                const n = qCount.get(p.id) ?? 0;
                return (
                  <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-red-50 text-[10px] font-extrabold text-red-600">PDF</span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold">{paperLabel(p)}{p.exam_type !== "regular" && <span className="font-medium text-ink-soft"> · {p.exam_type}</span>}</p>
                        <p className="text-xs text-ink-soft">
                          <span className={cn("mr-1.5", p.scheme === "UGCF-2022" ? "text-emerald-700" : "text-amber-700")}>{p.scheme === "UGCF-2022" ? "NEP" : p.scheme}</span>
                          {p.paper_code && `Code ${p.paper_code}`}{n ? ` · ${n} questions` : ""}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {n > 0 && <Link href={`/paper/${p.id}`} className="btn-ghost btn-sm">Questions</Link>}
                      {p.pdf_path
                        ? <a href={pdfUrl(p.pdf_path)} target="_blank" rel="noreferrer" className="btn-primary btn-sm">Download PDF</a>
                        : n > 0 ? <a href={`/print/paper/${p.id}?auto=1`} target="_blank" rel="noreferrer" className="btn-primary btn-sm">Download PDF</a>
                        : <span className="pill-grey">Being transcribed</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ))}
        {!subjects.length && (
          <div className="card p-10 text-center">
            <p className="text-lg font-extrabold">No papers found</p>
            <p className="mt-1 text-sm text-ink-soft">Try a different search, or switch the syllabus to Both.</p>
            <Link href="/papers" className="btn-ghost btn-sm mt-4">Reset</Link>
          </div>
        )}
      </div>
    </div>
  );
}
