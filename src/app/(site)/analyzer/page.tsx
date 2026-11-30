import Link from "next/link";
import { Suspense } from "react";
import { KeyNav } from "@/components/KeyNav";
import { Markdown } from "@/components/Markdown";
import { MarkButtons } from "@/components/MarkButtons";
import { ReportButton } from "@/components/ReportButton";
import { SolutionSlot } from "@/components/SolutionSlot";
import { CopyLink } from "@/components/analyzer/CopyLink";
import { SearchBox } from "@/components/analyzer/SearchBox";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth";
import { getCatalog, getMarks, getSolutions } from "@/lib/data";
import { deleteFilter, saveFilter } from "@/app/actions";
import { QUESTION_TYPES, type ExamPaper, type Mark, type Question, type Unit } from "@/lib/types";
import { cn, listParam, paperLabel, paperSortKey, sortPapers, typeLabel } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Analyzer" };

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || "";
const FACETS = ["paper", "unit", "marks", "type", "mine"] as const;

/** "?..." from current params with changes (null removes). Resets the question index unless asked. */
function href(sp: SP, changes: Record<string, string | null>, keepIndex = false) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) { const s = one(v); if (s) p.set(k, s); }
  if (!keepIndex) p.delete("i");
  for (const [k, v] of Object.entries(changes)) { if (v == null || v === "") p.delete(k); else p.set(k, v); }
  const s = p.toString();
  return s ? `?${s}` : "?";
}
function toggle(sp: SP, key: string, value: string) {
  const list = listParam(sp[key]);
  const next = list.includes(value) ? list.filter((x) => x !== value) : [...list, value];
  return href(sp, { [key]: next.join(",") || null });
}
const shortPaper = (p: ExamPaper) =>
  p.session === "Other" ? (p.label ?? String(p.year)) : `${p.session === "Nov-Dec" ? "Dec" : "May"} ${p.year}`;

export default async function Analyzer({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const [{ tree }, { user }] = await Promise.all([getCatalog(), getSession()]);
  const sb = await createClient();

  // ---------- Pick a subject: college → degree → semester → subject ----------
  const live = tree.filter((c) => c.college.is_live);
  const fCollege = one(sp.college), fProg = one(sp.programme), fSem = Number(one(sp.sem)) || null;
  const progPool = (fCollege ? live.filter((c) => c.college.slug === fCollege) : live).flatMap((c) => c.programmes);
  const programmes = [...new Map(progPool.map((p) => [p.programme.slug, p])).values()];
  const progScope = fProg ? programmes.filter((p) => p.programme.slug === fProg) : programmes;
  const semesters = [...new Set(progScope.flatMap((p) => p.semesters))].sort((a, b) => a - b);
  const subjectMap = new Map<string, (typeof progScope)[number]["subjects"][number] & { where: string }>();
  for (const c of fCollege ? live.filter((x) => x.college.slug === fCollege) : live)
    for (const p of c.programmes) {
      if (fProg && p.programme.slug !== fProg) continue;
      for (const s of p.subjects) {
        if (fSem && s.semester !== fSem) continue;
        if (!subjectMap.has(s.course.id)) subjectMap.set(s.course.id, { ...s, where: `${c.college.short_name} · ${p.programme.short_name ?? p.programme.name} · Sem ${s.semester ?? "?"}` });
      }
    }
  const subjects = [...subjectMap.values()].sort((a, b) => b.questions - a.questions || a.course.name.localeCompare(b.course.name));
  const allSubjects = tree.flatMap((c) => c.programmes.flatMap((p) => p.subjects));
  const subject = allSubjects.find((s) => s.course.slug === one(sp.subject))?.course ?? null;

  // ---------- Load the subject ----------
  const [qRes, pRes, uRes] = subject
    ? await Promise.all([
      sb.from("questions").select("*").eq("status", "published").eq("course_id", subject.id),
      sb.from("exam_papers").select("*").eq("course_id", subject.id),
      sb.from("units").select("*").eq("course_id", subject.id).order("number"),
    ])
    : [{ data: [] }, { data: [] }, { data: [] }];
  const all = (qRes.data ?? []) as Question[];
  const scheme = one(sp.scheme) === "cbcs" || one(sp.scheme) === "all" ? one(sp.scheme) : "nep";
  const schemeOk = (p?: ExamPaper) => scheme === "all" || (scheme === "nep" ? (p?.scheme ?? "UGCF-2022") === "UGCF-2022" : !!p && p.scheme !== "UGCF-2022");
  const allPapers = ((pRes.data ?? []) as ExamPaper[]).filter((p) => all.some((q) => q.exam_paper_id === p.id));
  const hasCbcs = allPapers.some((p) => p.scheme !== "UGCF-2022");
  const papers = sortPapers(allPapers.filter((p) => schemeOk(p)));
  const units = (uRes.data ?? []) as Unit[];
  const paperById = new Map(allPapers.map((p) => [p.id, p]));
  const unitById = new Map(units.map((u) => [u.id, u]));

  // ---------- Filters ----------
  const fPaper = listParam(sp.paper), fUnit = listParam(sp.unit), fMarks = listParam(sp.marks), fType = listParam(sp.type),
    fMine = listParam(sp.mine), search = one(sp.search).toLowerCase();
  const marksMap = user ? await getMarks(user.id, all.map((q) => q.id)) : new Map<string, Set<Mark>>();
  const has = (q: Question, m: Mark) => marksMap.get(q.id)?.has(m) ?? false;
  const MINE: Record<string, (q: Question) => boolean> = {
    bookmarked: (q) => has(q, "bookmark"), "not-bookmarked": (q) => !has(q, "bookmark"),
    practiced: (q) => has(q, "practiced"), unpracticed: (q) => !has(q, "practiced"), doubt: (q) => has(q, "doubt"),
  };
  const tests: Record<string, (q: Question) => boolean> = {
    scheme: (q) => schemeOk(q.exam_paper_id ? paperById.get(q.exam_paper_id) : undefined),
    paper: (q) => !fPaper.length || (!!q.exam_paper_id && fPaper.includes(q.exam_paper_id)),
    unit: (q) => !fUnit.length || (!!q.unit_id && fUnit.includes(String(unitById.get(q.unit_id)?.number))),
    marks: (q) => !fMarks.length || fMarks.includes(String(q.marks)),
    type: (q) => !fType.length || (!!q.question_type && fType.includes(q.question_type)),
    mine: (q) => !user || !fMine.length || fMine.every((m) => MINE[m]?.(q) ?? true),
    search: (q) => !search || `${q.body} ${q.choice_note ?? ""}`.toLowerCase().includes(search),
  };
  const passes = (q: Question, skip?: string) => Object.entries(tests).every(([k, t]) => k === skip || t(q));
  const countFor = (key: string, fn: (q: Question) => boolean) => all.filter((q) => passes(q, key) && fn(q)).length;
  const pk = (q: Question) => (q.exam_paper_id ? paperSortKey(paperById.get(q.exam_paper_id)!) : 0);
  const list = all.filter((q) => passes(q)).sort((a, b) => pk(b) - pk(a) || a.sort_order - b.sort_order);

  const total = list.length;
  const asList = one(sp.view) === "list";
  const idx = Math.min(Math.max(1, Number(one(sp.i)) || 1), Math.max(1, total));
  const current = list[idx - 1];
  const shown = asList ? list : current ? [current] : [];
  const solutions = await getSolutions(shown.map((q) => q.id));
  const at = (n: number) => href(sp, { i: String(n) });
  const prevHref = !asList && idx > 1 ? at(idx - 1) : undefined;
  const nextHref = !asList && idx < total ? at(idx + 1) : undefined;
  const activeFilters = FACETS.reduce((n, k) => n + listParam(sp[k]).length, 0) + (search ? 1 : 0);

  // ---------- Unit distribution (drawer) ----------
  const showDist = one(sp.dist) === "1";
  const typeCols = QUESTION_TYPES.filter((t) => list.some((q) => q.question_type === t.value));
  const distRows = [...units.map((u) => ({ key: u.id, label: `${u.number}. ${u.title}`, qs: list.filter((q) => q.unit_id === u.id), num: u.number })),
    { key: "none", label: "Not tagged", qs: list.filter((q) => !q.unit_id), num: 99 }].filter((r) => r.qs.length || r.key !== "none");
  const distSort = one(sp.dsort) === "marks" ? "marks" : one(sp.dsort) === "unit" ? "unit" : "qs";
  const marksOf = (qs: Question[]) => qs.reduce((n, q) => n + (q.marks ?? 0), 0);
  distRows.sort((a, b) => distSort === "unit" ? a.num - b.num : distSort === "marks" ? marksOf(b.qs) - marksOf(a.qs) : b.qs.length - a.qs.length);

  const savedFilters = user && subject
    ? ((await sb.from("saved_filters").select("id, name, query").eq("course_id", subject.id).order("created_at")).data ?? []) as { id: string; name: string; query: string }[]
    : [];
  const facetQuery = new URLSearchParams(FACETS.flatMap((k) => (one(sp[k]) ? [[k, one(sp[k])]] : []))).toString();

  // ---------- UI bits ----------
  const Box = ({ on }: { on: boolean }) => (
    <span className={cn("flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[10px] font-bold text-white", on ? "border-blue bg-blue" : "border-ink-faint/60 bg-card")}>{on && "✓"}</span>
  );
  const Check = ({ k, v, label, n }: { k: string; v: string; label: string; n?: number }) => {
    const on = listParam(sp[k]).includes(v);
    return (
      <Link scroll={false} href={toggle(sp, k, v)} className={cn("flex items-center gap-2.5 rounded-md px-1 py-1 text-[13px] hover:bg-hover", n === 0 && !on && "opacity-45")}>
        <Box on={on} />
        <span className={cn("min-w-0 flex-1 truncate", on && "font-semibold")}>{label}</span>
        {n != null && <span className="text-[11px] text-ink-soft">{n}</span>}
      </Link>
    );
  };
  const Fold = ({ title, k, open, children }: { title: string; k?: string; open?: boolean; children: React.ReactNode }) => {
    const n = k ? listParam(sp[k]).length : 0;
    return (
      <details open={open ?? n > 0} className="group">
        <summary className="flex cursor-pointer list-none items-center gap-2 py-2 text-[15px]">
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 -rotate-90 text-ink transition-transform group-open:rotate-0" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="m6 9 6 6 6-6" /></svg>
          <span className="flex-1">{title}</span>
          {n > 0 && k && <Link scroll={false} href={href(sp, { [k]: null })} className="text-[11px] font-semibold text-blue">Clear {n}</Link>}
        </summary>
        <div className="mb-2 ml-1 space-y-0.5 rounded-lg bg-paper p-2">{children}</div>
      </details>
    );
  };
  const Pick = ({ k, v, label, clears }: { k: string; v: string | null; label: string; clears: string[] }) => {
    const on = v == null ? !one(sp[k]) : one(sp[k]) === v;
    const ch: Record<string, string | null> = { [k]: v, paper: null, unit: null };
    for (const c of clears) ch[c] = null;
    return <Link scroll={false} href={href(sp, ch)} className={on ? "chip chip-on" : "chip"}>{label}</Link>;
  };
  const MineCheck = ({ v, label }: { v: string; label: string }) => (
    <Check k="mine" v={v} label={label} n={user ? countFor("mine", MINE[v]) : undefined} />
  );
  const signUpHint = (
    <p className="px-1 py-1 text-xs leading-5 text-ink-soft">
      <Link href="/signup?next=/analyzer" className="font-semibold text-blue">Sign up free</Link> to track this. Everything else works without an account.
    </p>
  );

  const left = (
    <div className="space-y-4">
      {/* Subject picker (Afterboards' exam switcher) */}
      <div className="card p-5">
        <p className="border-b border-line pb-3 text-[17px] font-bold">Subject</p>
        <details open={!subject} className="group mt-3">
          <summary className="flex cursor-pointer list-none items-center gap-2 text-[15px]">
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 -rotate-90 transition-transform group-open:rotate-0" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="m6 9 6 6 6-6" /></svg>
            <span className="min-w-0 flex-1 truncate font-semibold">{subject ? subject.name : "Choose your subject"}</span>
            {subject && <span className="text-[11px] font-semibold text-blue group-open:hidden">Change</span>}
          </summary>
          <div className="mt-3 space-y-3 rounded-lg bg-paper p-3">
            <div>
              <p className="mb-1.5 text-[11px] font-bold text-ink-soft">College</p>
              <div className="flex flex-wrap gap-1.5">
                <Pick k="college" v={null} label="All" clears={["programme", "sem", "subject"]} />
                {live.map((c) => <Pick key={c.college.id} k="college" v={c.college.slug} label={c.college.short_name ?? c.college.name} clears={["programme", "sem", "subject"]} />)}
              </div>
            </div>
            <div>
              <p className="mb-1.5 text-[11px] font-bold text-ink-soft">Degree</p>
              <div className="flex flex-wrap gap-1.5">
                <Pick k="programme" v={null} label="All" clears={["sem", "subject"]} />
                {programmes.map((p) => <Pick key={p.programme.id} k="programme" v={p.programme.slug} label={p.programme.short_name ?? p.programme.name} clears={["sem", "subject"]} />)}
              </div>
            </div>
            <div>
              <p className="mb-1.5 text-[11px] font-bold text-ink-soft">Semester</p>
              <div className="flex flex-wrap gap-1.5">
                <Pick k="sem" v={null} label="All" clears={["subject"]} />
                {semesters.map((s) => <Pick key={s} k="sem" v={String(s)} label={String(s)} clears={["subject"]} />)}
              </div>
            </div>
            <div>
              <p className="mb-1 text-[11px] font-bold text-ink-soft">Subject</p>
              {subjects.map((s) => (
                <Link key={s.course.id} scroll={false} href={href(sp, { subject: s.course.slug, paper: null, unit: null })}
                  className={cn("flex items-center gap-2 rounded-md px-1 py-1 text-[13px] hover:bg-hover", !s.questions && "opacity-45", subject?.id === s.course.id && "font-semibold text-blue")}>
                  <span className="min-w-0 flex-1 truncate">{s.course.name}</span>
                  <span className="text-[11px] text-ink-soft">{s.questions}</span>
                </Link>
              ))}
              {!subjects.length && <p className="text-xs text-ink-soft">No subjects here yet.</p>}
            </div>
          </div>
        </details>
      </div>

      {subject && (<>
        {/* Papers (Afterboards' "Exams" card) */}
        <div className="card p-5">
          <p className="border-b border-line pb-3 text-[17px] font-bold">Papers</p>
          <div className="mt-3 seg w-full">
            {[["nep", "NEP"], ["cbcs", "CBCS (old)"], ["all", "Both"]].map(([v, l]) => (
              <Link key={v} scroll={false} href={href(sp, { scheme: v === "nep" ? null : v, paper: null })} className={cn("flex-1 text-center", scheme === v && "on", v !== "nep" && !hasCbcs && "pointer-events-none opacity-40")}>{l}</Link>
            ))}
          </div>
          <div className="mt-3 rounded-lg bg-paper p-3">
            <Link scroll={false} href={href(sp, { paper: null })}
              className="flex items-center gap-2.5 border-b border-line pb-2.5 text-sm">
              <Box on={!fPaper.length || fPaper.length === papers.length} /> Select all
            </Link>
            <div className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1.5">
              {papers.map((p) => {
                const on = !fPaper.length || fPaper.includes(p.id);
                // With "all" implied, ticking one paper means "only this one".
                const next = !fPaper.length ? papers.filter((x) => x.id !== p.id).map((x) => x.id) : (on ? fPaper.filter((x) => x !== p.id) : [...fPaper, p.id]);
                const value = next.length === papers.length || next.length === 0 ? null : next.join(",");
                return (
                  <Link key={p.id} scroll={false} href={href(sp, { paper: value })} title={`${paperLabel(p)} · ${countFor("paper", (q) => q.exam_paper_id === p.id)} questions`}
                    className="flex items-center gap-2 text-[13px]">
                    <Box on={on} /> <span className="truncate">{shortPaper(p)}{p.scheme !== "UGCF-2022" && <span className="text-ink-faint"> old</span>}</span>
                  </Link>
                );
              })}
            </div>
            {!papers.length && <p className="text-xs text-ink-soft">Papers are being tagged.</p>}
          </div>
        </div>

        {/* Questions (Afterboards' filter folds) */}
        <div className="card p-5">
          <p className="mb-1 border-b border-line pb-3 text-[17px] font-bold">Questions</p>
          <div className="pt-1">
            {units.length > 0 && (
              <Fold title="Units" k="unit">
                {units.map((u) => <Check key={u.id} k="unit" v={String(u.number)} label={`${u.number}. ${u.title}`} n={countFor("unit", (q) => q.unit_id === u.id)} />)}
              </Fold>
            )}
            <Fold title="Marks" k="marks">
              {[...new Set(all.map((q) => q.marks).filter((m): m is number => m != null))].sort((a, b) => a - b)
                .map((m) => <Check key={m} k="marks" v={String(m)} label={`${m} marks`} n={countFor("marks", (q) => q.marks === m)} />)}
            </Fold>
            <Fold title="Question type" k="type">
              {QUESTION_TYPES.filter((t) => all.some((q) => q.question_type === t.value))
                .map((t) => <Check key={t.value} k="type" v={t.value} label={t.label} n={countFor("type", (q) => q.question_type === t.value)} />)}
            </Fold>
            <Fold title="Bookmarks" open={user ? undefined : false}>
              {user ? <><MineCheck v="bookmarked" label="Bookmarked" /><MineCheck v="not-bookmarked" label="Not bookmarked" /></> : signUpHint}
            </Fold>
            <Fold title="Attempt" open={user ? undefined : false}>
              {user ? <><MineCheck v="unpracticed" label="Not practiced" /><MineCheck v="practiced" label="Practiced" /><MineCheck v="doubt" label="Doubts" /></> : signUpHint}
            </Fold>
            {user && (
              <Fold title="Saved filters" open={false}>
                {savedFilters.map((f) => (
                  <div key={f.id} className="flex items-center justify-between gap-2 px-1 py-1">
                    <Link href={`/analyzer?subject=${subject.slug}&${f.query}`} className="truncate text-[13px] font-semibold text-blue hover:underline">{f.name}</Link>
                    <form action={deleteFilter}><input type="hidden" name="id" value={f.id} /><button className="text-xs text-ink-soft hover:text-red-600" aria-label={`Delete ${f.name}`}>✕</button></form>
                  </div>
                ))}
                {facetQuery ? (
                  <form action={saveFilter} className="flex gap-2 pt-1">
                    <input type="hidden" name="course_id" value={subject.id} /><input type="hidden" name="slug" value={subject.slug} />
                    <input type="hidden" name="query" value={facetQuery} />
                    <input name="name" placeholder="Name this filter" className="input py-1.5 text-xs" />
                    <button className="btn-primary btn-sm">Save</button>
                  </form>
                ) : <p className="px-1 text-xs text-ink-soft">Pick some filters, then save them here.</p>}
              </Fold>
            )}
          </div>
          {activeFilters > 0 && (
            <Link scroll={false} href={href(sp, Object.fromEntries([...FACETS, "search"].map((k) => [k, null])))} className="btn-ghost btn-sm mt-3 w-full">Clear all filters</Link>
          )}
        </div>
      </>)}
    </div>
  );

  const q = current;
  return (
    <div className="mx-auto max-w-[1280px]">
      {/* Header card */}
      <div className="card mb-5 flex flex-wrap items-center justify-between gap-4 px-6 py-5">
        <div className="min-w-0">
          <h1 className="text-lg font-extrabold tracking-tight2">{subject ? `${subject.name} Past Year Papers` : "Analyzer"}</h1>
          <p className="mt-1.5 hidden flex-wrap items-center gap-1.5 text-sm text-ink-faint sm:flex">
            <svg viewBox="0 0 24 24" className="h-4 w-4 text-amber-500" fill="currentColor" aria-hidden><path d="M12 2 22 12 12 22 2 12z" /></svg> Press
            <kbd className="rounded border border-line bg-paper px-1.5 font-mono text-[11px]">Arrow keys</kbd> or
            <kbd className="rounded border border-line bg-paper px-1.5 font-mono text-[11px]">A</kbd> and
            <kbd className="rounded border border-line bg-paper px-1.5 font-mono text-[11px]">D</kbd> to move,
            <kbd className="rounded border border-line bg-paper px-1.5 font-mono text-[11px]">P</kbd> practiced,
            <kbd className="rounded border border-line bg-paper px-1.5 font-mono text-[11px]">B</kbd> bookmark,
            <kbd className="rounded border border-line bg-paper px-1.5 font-mono text-[11px]">S</kbd> solution.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {subject && <CopyLink />}
          {subject && <Link href={`/s/${subject.slug}`} className="btn-soft btn-sm">View subject page →</Link>}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[300px_minmax(0,1fr)]">
        {/* Filters: column on desktop, fold on phones */}
        <aside className="hidden lg:block">{left}</aside>
        <details className="card lg:hidden">
          <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-3.5 font-bold">
            <span className="min-w-0 truncate">{subject ? subject.name : "Choose your subject"}</span>
            <span className="shrink-0 text-sm font-semibold text-blue">{activeFilters ? `Filters (${activeFilters})` : "Filters"}</span>
          </summary>
          <div className="border-t border-line p-3">{left}</div>
        </details>

        <section className="min-w-0">
          {!subject ? (
            <div className="card p-6">
              <p className="text-[15px]">Choose a subject, then filter by paper, unit, marks and type!</p>
              <div className="mt-5 grid gap-2 sm:grid-cols-2">
                {subjects.filter((s) => s.questions).map((s) => (
                  <Link key={s.course.id} href={href(sp, { subject: s.course.slug })} className="flex items-center justify-between gap-3 rounded-[10px] border border-line px-4 py-3 hover:border-ink-faint">
                    <span className="min-w-0"><span className="block truncate text-sm font-bold">{s.course.name}</span><span className="block truncate text-xs text-ink-soft">{s.where}</span></span>
                    <span className="pill-blue shrink-0">{s.questions} Qs</span>
                  </Link>
                ))}
              </div>
            </div>
          ) : (<>
            {/* Number strip + distribution */}
            <div className="flex items-center gap-3">
              <div className="flex min-w-0 flex-1 gap-2 overflow-x-auto pb-1">
                {list.map((x, i) => {
                  const cur = !asList && i + 1 === idx;
                  return (
                    <Link key={x.id} scroll={false} href={asList ? `#q${i + 1}` : at(i + 1)}
                      className={cn("flex h-9 min-w-9 shrink-0 items-center justify-center rounded-lg px-2 text-sm font-semibold",
                        cur ? "bg-ink text-white"
                          : has(x, "doubt") ? "bg-amber-100 text-amber-800"
                          : has(x, "practiced") ? "bg-emerald-100 text-emerald-800"
                          : "bg-hover text-ink hover:bg-line")}>{i + 1}</Link>
                  );
                })}
              </div>
              <Link scroll={false} href={href(sp, { dist: "1" }, true)} className="btn-ghost btn-sm shrink-0">View unit distribution →</Link>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <Suspense><div className="w-full sm:max-w-sm"><SearchBox /></div></Suspense>
              <div className="flex items-center gap-3 text-sm">
                <span className="text-ink-soft"><b className="text-ink">{total}</b> question{total === 1 ? "" : "s"}</span>
                <div className="seg">
                  <Link scroll={false} href={href(sp, { view: null })} className={!asList ? "on" : ""}>One by one</Link>
                  <Link scroll={false} href={href(sp, { view: "list" })} className={asList ? "on" : ""}>All</Link>
                </div>
              </div>
            </div>

            <div className="mt-3 space-y-4">
              {shown.map((x, i) => {
                const paper = x.exam_paper_id ? paperById.get(x.exam_paper_id) : undefined;
                const unit = x.unit_id ? unitById.get(x.unit_id) : undefined;
                return (
                  <article key={x.id} id={`q${asList ? i + 1 : idx}`} className="card scroll-mt-24 p-5 sm:p-6">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {paper && <span className="rounded-pill bg-fuchsia-50 px-2.5 py-1 text-xs font-semibold text-fuchsia-700">{paperLabel(paper)}{paper.scheme !== "UGCF-2022" ? " · old syllabus" : ""}</span>}
                        <span className="rounded-pill bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue">{unit ? `Unit ${unit.number} > ${unit.title}` : x.off_syllabus ? "Not in current syllabus" : "Unit not tagged"}</span>
                        {x.marks != null && <span className="rounded-pill bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">{x.marks} marks</span>}
                        <span className="rounded-pill bg-hover px-2.5 py-1 text-xs font-semibold text-ink-soft">{typeLabel(x.question_type)}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        {x.question_number && <span className="font-mono text-xs text-ink-soft">Q{x.question_number}</span>}
                        <ReportButton questionId={x.id} hasSolution={!!solutions.get(x.id)} />
                      </div>
                    </div>
                    <div className="mt-4 rounded-xl border border-line px-5 py-4">
                      <Markdown className={asList ? undefined : "text-[18px]"}>{x.body}</Markdown>
                      {x.choice_note && <p className="mt-3 text-sm italic text-ink-soft">{x.choice_note}</p>}
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
                        <MarkButtons questionId={x.id} initial={[...(marksMap.get(x.id) ?? [])]} loggedIn={!!user} />
                        {paper && <Link href={`/paper/${paper.id}#${x.id}`} className="text-xs font-semibold text-blue hover:underline">Full paper →</Link>}
                      </div>
                    </div>
                    <div className="mt-3"><SolutionSlot solution={solutions.get(x.id) ?? null} /></div>
                  </article>
                );
              })}
              {!total && (
                <div className="card p-10 text-center">
                  <p className="text-lg font-extrabold">No questions match</p>
                  <p className="mt-1 text-sm text-ink-soft">Try removing a filter{search ? " or changing your search" : ""}.</p>
                  <Link scroll={false} href={href(sp, Object.fromEntries([...FACETS, "search"].map((k) => [k, null])))} className="btn-ghost btn-sm mt-4">Clear filters</Link>
                </div>
              )}
            </div>

            {!asList && total > 0 && (
              <div className="mt-4 flex items-center justify-between">
                {prevHref ? <Link scroll={false} href={prevHref} className="btn-ghost">← Previous</Link> : <span />}
                <span className="text-xs text-ink-soft">{idx} of {total}</span>
                {nextHref ? <Link scroll={false} href={nextHref} className="btn-primary">Next →</Link> : <span />}
              </div>
            )}
            <KeyNav prevHref={prevHref} nextHref={nextHref} />
          </>)}
        </section>
      </div>

      {/* Unit distribution drawer */}
      {showDist && subject && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <Link scroll={false} href={href(sp, { dist: null, dsort: null }, true)} aria-label="Close" className="absolute inset-0 bg-ink/30" />
          <div className="relative flex h-full w-full max-w-[720px] flex-col overflow-y-auto bg-card shadow-2xl">
            <div className="flex items-center justify-between border-b border-line px-6 py-4">
              <p className="text-lg font-bold">Unit distribution</p>
              <div className="flex items-center gap-3">
                <div className="seg">
                  {[["qs", "Most Qs"], ["marks", "Most marks"], ["unit", "Unit order"]].map(([v, l]) => (
                    <Link key={v} scroll={false} href={href(sp, { dsort: v === "qs" ? null : v }, true)} className={distSort === v ? "on" : ""}>{l}</Link>
                  ))}
                </div>
                <Link scroll={false} href={href(sp, { dist: null, dsort: null }, true)} aria-label="Close" className="text-xl leading-none text-ink-soft hover:text-ink">×</Link>
              </div>
            </div>
            <div className="overflow-x-auto px-6 py-4">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-[11px] font-semibold uppercase tracking-wider text-ink-soft">
                    <th className="py-2 pr-3 text-left">Unit</th>
                    {typeCols.map((t) => <th key={t.value} className="px-1.5 py-2 text-center">{t.label}</th>)}
                    <th className="px-1.5 py-2 text-center">Total</th>
                    <th className="px-1.5 py-2 text-center">Marks</th>
                  </tr>
                </thead>
                <tbody>
                  {distRows.map((r) => (
                    <tr key={r.key} className="border-t border-line">
                      <td className="py-3 pr-3 font-semibold">
                        {r.key === "none" ? r.label : <Link scroll={false} href={href(sp, { unit: String(r.num), dist: null, dsort: null })} className="hover:text-blue">{r.label}</Link>}
                      </td>
                      {typeCols.map((t) => {
                        const n = r.qs.filter((x) => x.question_type === t.value).length;
                        return <td key={t.value} className="px-1.5 py-3 text-center"><span className={cn("inline-flex h-9 min-w-[52px] items-center justify-center rounded-lg border border-line", !n && "text-ink-faint")}>{n || ""}</span></td>;
                      })}
                      <td className="px-1.5 py-3 text-center"><span className="inline-flex h-9 min-w-[52px] items-center justify-center rounded-lg border border-line font-bold">{r.qs.length}</span></td>
                      <td className="px-1.5 py-3 text-center"><span className="inline-flex h-9 min-w-[52px] items-center justify-center rounded-lg bg-blue-50 font-bold text-blue">{marksOf(r.qs)}</span></td>
                    </tr>
                  ))}
                  <tr className="border-t border-line bg-paper font-bold">
                    <td className="py-3 pl-2 pr-3">Total</td>
                    {typeCols.map((t) => <td key={t.value} className="px-1.5 py-3 text-center">{list.filter((x) => x.question_type === t.value).length}</td>)}
                    <td className="px-1.5 py-3 text-center">{total}</td>
                    <td className="px-1.5 py-3 text-center text-blue">{marksOf(list)}</td>
                  </tr>
                </tbody>
              </table>
              <p className="mt-3 text-xs text-ink-soft">Counts reflect your current filters. Tap a unit to filter to it.</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
