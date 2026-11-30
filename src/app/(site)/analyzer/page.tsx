import Link from "next/link";
import { Suspense } from "react";
import { QuestionCard } from "@/components/QuestionCard";
import { KeyNav } from "@/components/KeyNav";
import { PageHeader } from "@/components/shell/PageHeader";
import { CopyLink } from "@/components/analyzer/CopyLink";
import { SearchBox } from "@/components/analyzer/SearchBox";
import { SortSelect } from "@/components/analyzer/SortSelect";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth";
import { getCatalog, getMarks, getSolutions } from "@/lib/data";
import { deleteFilter, saveFilter } from "@/app/actions";
import { QUESTION_TYPES, type Course, type ExamPaper, type Mark, type Question, type Unit } from "@/lib/types";
import { cn, listParam, paperLabel, paperSortKey, sortPapers } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Analyzer" };

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || "";

// Where-chain keys narrow the scope; facet keys filter inside it.
const WHERE = ["college", "programme", "sem", "subject"] as const;
const FACETS = ["year", "paper", "unit", "marks", "type", "mine"] as const;
const PAGE = 30;

const MINE = [
  { value: "unpracticed", label: "Not practiced yet" },
  { value: "practiced", label: "Practiced" },
  { value: "doubt", label: "Doubts" },
  { value: "bookmark", label: "Bookmarked" },
];

/** Build "?..." from the current params with changes applied (null removes). Always resets the practice index. */
function href(sp: SP, changes: Record<string, string | null>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) { const s = one(v); if (s) p.set(k, s); }
  p.delete("i"); p.delete("limit");
  for (const [k, v] of Object.entries(changes)) { if (v == null || v === "") p.delete(k); else p.set(k, v); }
  const s = p.toString();
  return s ? `?${s}` : "?";
}
function toggle(sp: SP, key: string, value: string) {
  const list = listParam(sp[key]);
  const next = list.includes(value) ? list.filter((x) => x !== value) : [...list, value];
  return href(sp, { [key]: next.join(",") || null });
}

export default async function Analyzer({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const [{ tree }, { user }] = await Promise.all([getCatalog(), getSession()]);
  const sb = await createClient();

  // ---------- Where: college → degree → semester → subject ----------
  const live = tree.filter((c) => c.college.is_live);
  const fCollege = one(sp.college), fProg = one(sp.programme), fSem = Number(one(sp.sem)) || null, fSubject = one(sp.subject);
  const colleges = live;
  const progPool = (fCollege ? live.filter((c) => c.college.slug === fCollege) : live).flatMap((c) => c.programmes);
  const programmes = [...new Map(progPool.map((p) => [p.programme.slug, p])).values()];
  const progScope = fProg ? programmes.filter((p) => p.programme.slug === fProg) : programmes;
  const semesters = [...new Set(progScope.flatMap((p) => p.semesters))].sort((a, b) => a - b);
  const subjectPool = new Map<string, { course: Course; questions: number; semester: number | null }>();
  for (const p of progScope) for (const s of p.subjects) {
    if (fSem && s.semester !== fSem) continue;
    if (!subjectPool.has(s.course.id)) subjectPool.set(s.course.id, s);
  }
  const subjects = [...subjectPool.values()].filter((s) => s.questions > 0).sort((a, b) => a.course.name.localeCompare(b.course.name));
  const subject = fSubject ? [...tree.flatMap((c) => c.programmes.flatMap((p) => p.subjects))].find((s) => s.course.slug === fSubject)?.course ?? null : null;
  const scopeIds = subject ? [subject.id] : subjects.map((s) => s.course.id);

  // ---------- Load everything in scope ----------
  const [qRes, pRes, uRes] = scopeIds.length
    ? await Promise.all([
      sb.from("questions").select("*").eq("status", "published").in("course_id", scopeIds),
      sb.from("exam_papers").select("*").in("course_id", scopeIds),
      sb.from("units").select("*").in("course_id", scopeIds).order("number"),
    ])
    : [{ data: [] }, { data: [] }, { data: [] }];
  const all = (qRes.data ?? []) as Question[];
  const papers = (pRes.data ?? []) as ExamPaper[];
  const units = (uRes.data ?? []) as Unit[];
  const paperById = new Map(papers.map((p) => [p.id, p]));
  const unitById = new Map(units.map((u) => [u.id, u]));
  const courseById = new Map([...tree.flatMap((c) => c.programmes.flatMap((p) => p.subjects.map((s) => [s.course.id, s.course] as const)))]);

  // ---------- Facets ----------
  const fYear = listParam(sp.year), fPaper = listParam(sp.paper), fUnit = listParam(sp.unit), fMarks = listParam(sp.marks),
    fType = listParam(sp.type), fMine = listParam(sp.mine), search = one(sp.search).toLowerCase();
  const marksMap = user ? await getMarks(user.id, all.map((q) => q.id)) : new Map<string, Set<Mark>>();
  const yearOf = (q: Question) => (q.exam_paper_id ? paperById.get(q.exam_paper_id)?.year : undefined);
  const tests: Record<string, (q: Question) => boolean> = {
    year: (q) => !fYear.length || fYear.includes(String(yearOf(q))),
    paper: (q) => !fPaper.length || (!!q.exam_paper_id && fPaper.includes(q.exam_paper_id)),
    unit: (q) => !fUnit.length || (!!q.unit_id && fUnit.includes(String(unitById.get(q.unit_id)?.number))),
    marks: (q) => !fMarks.length || fMarks.includes(String(q.marks)),
    type: (q) => !fType.length || (!!q.question_type && fType.includes(q.question_type)),
    mine: (q) => !user || !fMine.length || fMine.some((m) => {
      const s = marksMap.get(q.id) ?? new Set<Mark>();
      return m === "unpracticed" ? !s.has("practiced") : s.has(m as Mark);
    }),
    search: (q) => !search || q.body.toLowerCase().includes(search) || (q.choice_note ?? "").toLowerCase().includes(search),
  };
  const passes = (q: Question, skip?: string) => Object.entries(tests).every(([k, t]) => k === skip || t(q));
  const list = all.filter((q) => passes(q));
  // Facet counts respect every other active filter (so the numbers are honest).
  const countFor = (key: string, fn: (q: Question) => boolean) => all.filter((q) => passes(q, key) && fn(q)).length;

  const sort = one(sp.sort) || "newest";
  const pk = (q: Question) => (q.exam_paper_id ? paperSortKey(paperById.get(q.exam_paper_id)!) : 0);
  list.sort((a, b) => {
    if (sort === "marks") return (b.marks ?? 0) - (a.marks ?? 0) || pk(b) - pk(a);
    if (sort === "oldest") return pk(a) - pk(b) || a.sort_order - b.sort_order;
    if (sort === "unit") return (unitById.get(a.unit_id ?? "")?.number ?? 99) - (unitById.get(b.unit_id ?? "")?.number ?? 99) || pk(b) - pk(a);
    return pk(b) - pk(a) || a.sort_order - b.sort_order;
  });

  // ---------- View ----------
  const view = one(sp.view) === "practice" ? "practice" : "list";
  const total = list.length;
  const idx = Math.min(Math.max(1, Number(one(sp.i)) || 1), Math.max(1, total));
  const limit = Math.max(PAGE, Number(one(sp.limit)) || PAGE);
  const shown = view === "practice" ? list.slice(idx - 1, idx) : list.slice(0, limit);
  const solutions = await getSolutions(shown.map((q) => q.id));
  const withI = (n: number) => { const p = new URLSearchParams(href(sp, {}).slice(1)); p.set("i", String(n)); return `?${p}`; };
  const prevHref = view === "practice" && idx > 1 ? withI(idx - 1) : undefined;
  const nextHref = view === "practice" && idx < total ? withI(idx + 1) : undefined;

  // ---------- Insights on the current result ----------
  const totalMarks = list.reduce((n, q) => n + (q.marks ?? 0), 0);
  const byBucket = new Map<string, { label: string; marks: number; n: number; href: string }>();
  for (const q of list) {
    const u = q.unit_id ? unitById.get(q.unit_id) : undefined;
    const key = subject ? (u ? `u${u.number}` : "none") : q.course_id;
    const label = subject ? (u ? `Unit ${u.number} · ${u.title}` : "Not tagged") : courseById.get(q.course_id)?.name ?? "Subject";
    const b = byBucket.get(key) ?? { label, marks: 0, n: 0,
      href: subject ? (u ? href(sp, { unit: String(u.number) }) : "#") : href(sp, { subject: courseById.get(q.course_id)?.slug ?? null }) };
    b.marks += q.marks ?? 0; b.n++; byBucket.set(key, b);
  }
  const buckets = [...byBucket.entries()].sort((a, b) => (subject ? a[0].localeCompare(b[0], undefined, { numeric: true }) : b[1].marks - a[1].marks)).slice(0, 8);
  const maxBucket = Math.max(1, ...buckets.map(([, b]) => b.marks));
  const typeMix = QUESTION_TYPES.map((t) => ({ ...t, n: list.filter((q) => q.question_type === t.value).length })).filter((t) => t.n);
  const papersHit = new Set(list.map((q) => q.exam_paper_id).filter(Boolean)).size;

  // ---------- Facet option lists ----------
  const years = [...new Set(papers.map((p) => p.year))].sort((a, b) => b - a);
  const subjectPapers = subject ? sortPapers(papers.filter((p) => all.some((q) => q.exam_paper_id === p.id))) : [];
  const marksValues = [...new Set(all.map((q) => q.marks).filter((m): m is number => m != null))].sort((a, b) => a - b);
  const types = QUESTION_TYPES.filter((t) => all.some((q) => q.question_type === t.value));
  const activeFacets = FACETS.reduce((n, k) => n + listParam(sp[k]).length, 0) + (search ? 1 : 0);

  const savedFilters = user && subject
    ? ((await sb.from("saved_filters").select("id, name, query").eq("course_id", subject.id).order("created_at")).data ?? []) as { id: string; name: string; query: string }[]
    : [];
  const facetQuery = new URLSearchParams(FACETS.flatMap((k) => (one(sp[k]) ? [[k, one(sp[k])]] : []))).toString();

  // ---------- Small UI pieces ----------
  const Check = ({ k, v, label, n }: { k: string; v: string; label: string; n?: number }) => {
    const on = listParam(sp[k]).includes(v);
    return (
      <Link scroll={false} href={toggle(sp, k, v)} className={cn("group flex items-center gap-2.5 rounded-md px-1.5 py-1 text-[13px]", n === 0 && !on && "opacity-45")}>
        <span className={cn("flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[10px] font-bold text-white", on ? "border-blue bg-blue" : "border-line bg-card group-hover:border-ink-faint")}>{on && "✓"}</span>
        <span className={cn("min-w-0 flex-1 truncate", on ? "font-semibold text-ink" : "text-ink group-hover:text-ink")}>{label}</span>
        {n != null && <span className="text-[11px] text-ink-soft">({n})</span>}
      </Link>
    );
  };
  const Radio = ({ k, v, label, n, clears = [] }: { k: string; v: string | null; label: string; n?: number; clears?: string[] }) => {
    const on = v == null ? !one(sp[k]) : one(sp[k]) === v;
    const ch: Record<string, string | null> = { [k]: v };
    for (const c of clears) ch[c] = null;
    ch.paper = null; ch.unit = null; // these belong to one subject
    return (
      <Link scroll={false} href={href(sp, ch)} className="group flex items-center gap-2.5 rounded-md px-1.5 py-1 text-[13px]">
        <span className={cn("flex h-4 w-4 shrink-0 items-center justify-center rounded-full border", on ? "border-blue" : "border-line bg-card group-hover:border-ink-faint")}>
          {on && <span className="h-2 w-2 rounded-full bg-blue" />}
        </span>
        <span className={cn("min-w-0 flex-1 truncate", on ? "font-semibold" : "")}>{label}</span>
        {n != null && <span className="text-[11px] text-ink-soft">({n})</span>}
      </Link>
    );
  };
  const Group = ({ title, clearKey, open = true, children }: { title: string; clearKey?: string; open?: boolean; children: React.ReactNode }) => (
    <details open={open} className="group border-b border-line py-3 last:border-0">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-sm font-bold">
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 -rotate-90 text-ink-soft transition-transform group-open:rotate-0" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="m6 9 6 6 6-6" /></svg>
          {title}
        </span>
        {clearKey && (one(sp[clearKey])
          ? <Link scroll={false} href={href(sp, { [clearKey]: null })} className="text-[11px] font-semibold text-blue">Clear</Link>
          : <span className="text-[11px] font-semibold text-ink-soft">All</span>)}
      </summary>
      <div className="mt-2 space-y-0.5">{children}</div>
    </details>
  );

  const filters = (
    <div className="px-4 pb-2">
      <Group title="College">
        <Radio k="college" v={null} label="All colleges" clears={["programme", "sem", "subject"]} />
        {colleges.map((c) => <Radio key={c.college.id} k="college" v={c.college.slug} label={c.college.short_name ?? c.college.name} n={c.questions} clears={["programme", "sem", "subject"]} />)}
      </Group>
      <Group title="Degree">
        <Radio k="programme" v={null} label="All degrees" clears={["sem", "subject"]} />
        {programmes.map((p) => <Radio key={p.programme.id} k="programme" v={p.programme.slug} label={p.programme.short_name ?? p.programme.name} n={p.questions} clears={["sem", "subject"]} />)}
      </Group>
      <Group title="Semester">
        <div className="flex flex-wrap gap-1.5 px-1.5 pt-1">
          <Link scroll={false} href={href(sp, { sem: null, subject: null, paper: null, unit: null })} className={!fSem ? "chip chip-on" : "chip"}>All</Link>
          {semesters.map((s) => <Link key={s} scroll={false} href={href(sp, { sem: String(s), subject: null, paper: null, unit: null })} className={fSem === s ? "chip chip-on" : "chip"}>{s}</Link>)}
        </div>
      </Group>
      <Group title="Subject">
        <Radio k="subject" v={null} label="All subjects" />
        {subjects.map((s) => <Radio key={s.course.id} k="subject" v={s.course.slug} label={s.course.name} n={s.questions} />)}
        {!subjects.length && <p className="px-1.5 text-xs text-ink-soft">No subjects with questions here yet.</p>}
      </Group>

      {subject ? (
        <Group title="Year / paper" clearKey="paper">
          {subjectPapers.map((p) => <Check key={p.id} k="paper" v={p.id} label={paperLabel(p) + (p.scheme !== "UGCF-2022" ? " (old)" : "")} n={countFor("paper", (q) => q.exam_paper_id === p.id)} />)}
        </Group>
      ) : (
        <Group title="Year" clearKey="year">
          {years.map((y) => <Check key={y} k="year" v={String(y)} label={String(y)} n={countFor("year", (q) => yearOf(q) === y)} />)}
        </Group>
      )}
      {subject && units.length > 0 && (
        <Group title="Unit" clearKey="unit">
          {units.map((u) => <Check key={u.id} k="unit" v={String(u.number)} label={`${u.number}. ${u.title}`} n={countFor("unit", (q) => q.unit_id === u.id)} />)}
        </Group>
      )}
      {marksValues.length > 0 && (
        <Group title="Marks" clearKey="marks">
          <div className="flex flex-wrap gap-1.5 px-1.5 pt-1">
            {marksValues.map((m) => (
              <Link key={m} scroll={false} href={toggle(sp, "marks", String(m))} className={listParam(sp.marks).includes(String(m)) ? "chip chip-on" : "chip"}>
                {m} <span className="text-[10px] opacity-70">({countFor("marks", (q) => q.marks === m)})</span>
              </Link>
            ))}
          </div>
        </Group>
      )}
      <Group title="Question type" clearKey="type" open={false}>
        {types.map((t) => <Check key={t.value} k="type" v={t.value} label={t.label} n={countFor("type", (q) => q.question_type === t.value)} />)}
      </Group>
      <Group title="My progress" clearKey="mine" open={!!user && !!one(sp.mine)}>
        {user ? MINE.map((m) => <Check key={m.value} k="mine" v={m.value} label={m.label} />) : (
          <p className="px-1.5 text-xs leading-5 text-ink-soft">
            <Link href="/signup?next=/analyzer" className="font-semibold text-blue">Sign up free</Link> to filter by what you&apos;ve practiced, doubts and bookmarks.
          </p>
        )}
      </Group>
      {user && subject && (
        <Group title="Saved filters" open={savedFilters.length > 0}>
          {savedFilters.map((f) => (
            <div key={f.id} className="flex items-center justify-between gap-2 px-1.5 py-1">
              <Link href={`/analyzer?subject=${subject.slug}&${f.query}`} className="truncate text-[13px] font-semibold text-blue hover:underline">{f.name}</Link>
              <form action={deleteFilter}>
                <input type="hidden" name="id" value={f.id} />
                <button className="text-xs text-ink-soft hover:text-red-600" aria-label={`Delete ${f.name}`}>✕</button>
              </form>
            </div>
          ))}
          {facetQuery ? (
            <form action={saveFilter} className="flex gap-2 px-1.5 pt-1">
              <input type="hidden" name="course_id" value={subject.id} /><input type="hidden" name="slug" value={subject.slug} />
              <input type="hidden" name="query" value={facetQuery} />
              <input name="name" placeholder="Name this filter" className="input py-1.5 text-xs" />
              <button className="btn-primary btn-sm">Save</button>
            </form>
          ) : <p className="px-1.5 text-xs text-ink-soft">Pick some filters, then save them here.</p>}
        </Group>
      )}
    </div>
  );

  const scopeLabel = subject?.name
    ?? [fCollege && live.find((c) => c.college.slug === fCollege)?.college.short_name,
      fProg && programmes.find((p) => p.programme.slug === fProg)?.programme.short_name,
      fSem && `Sem ${fSem}`].filter(Boolean).join(" · ")
    ?? "";

  return (
    <div className="mx-auto max-w-[1280px]">
      <PageHeader title="Analyzer"
        sub="Filter every question by college, degree, subject, year, unit and marks. See where the marks are, then practise."
        actions={<CopyLink />} />

      <div className="flex gap-6">
        {/* Desktop filter panel */}
        <aside className="hidden w-[270px] shrink-0 lg:block">
          <div className="card sticky top-6 max-h-[calc(100vh-3rem)] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <p className="font-bold">Filters</p>
              {(activeFacets > 0 || WHERE.some((k) => one(sp[k]))) && <Link href="/analyzer" className="text-xs font-semibold text-blue">Reset all</Link>}
            </div>
            {filters}
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          {/* Mobile filters */}
          <details className="card mb-4 lg:hidden">
            <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 font-bold">
              Filters {activeFacets > 0 && <span className="pill-blue">{activeFacets} on</span>}
              <span className="text-sm font-semibold text-blue">Show</span>
            </summary>
            <div className="border-t border-line">{filters}</div>
          </details>

          <div className="flex flex-col gap-3 sm:flex-row">
            <Suspense><SearchBox /></Suspense>
            <Suspense><SortSelect /></Suspense>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-sm">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              <b>{total}</b> question{total === 1 ? "" : "s"}
              {scopeLabel && <span className="text-ink-soft">in {scopeLabel}</span>}
              {activeFacets > 0 && <Link scroll={false} href={href(sp, Object.fromEntries([...FACETS, "search"].map((k) => [k, null])))} className="text-xs font-semibold text-blue">Clear filters</Link>}
            </p>
            <div className="seg">
              <Link scroll={false} href={href(sp, { view: null })} className={view === "list" ? "on" : ""}>List</Link>
              <Link scroll={false} href={href(sp, { view: "practice" })} className={view === "practice" ? "on" : ""}>Practice one by one</Link>
            </div>
          </div>

          {/* Insights */}
          {total > 0 && (
            <div className="mt-4 grid gap-3 md:grid-cols-3">
              <div className="card p-4 md:col-span-2">
                <p className="text-xs font-bold text-ink-soft">{subject ? "Marks by unit" : "Marks by subject"} <span className="font-medium">· in these {total} questions</span></p>
                <div className="mt-3 space-y-2">
                  {buckets.map(([k, b]) => (
                    <Link key={k} scroll={false} href={b.href} className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1">
                      <span className="truncate text-[13px] group-hover:text-blue">{b.label}</span>
                      <span className="text-[11px] text-ink-soft"><b className="text-ink">{b.marks}</b> marks · {b.n} Qs{totalMarks ? ` · ${Math.round((b.marks / totalMarks) * 100)}%` : ""}</span>
                      <span className="col-span-2 h-1.5 overflow-hidden rounded-pill bg-hover"><span className="block h-full rounded-pill bg-blue" style={{ width: `${(b.marks / maxBucket) * 100}%` }} /></span>
                    </Link>
                  ))}
                </div>
              </div>
              <div className="card grid grid-cols-2 gap-3 p-4 md:grid-cols-1">
                <div>
                  <p className="text-xs font-bold text-ink-soft">Coverage</p>
                  <p className="mt-1 text-sm"><b className="text-lg font-extrabold">{papersHit}</b> paper{papersHit === 1 ? "" : "s"} · <b className="text-lg font-extrabold">{totalMarks}</b> marks</p>
                </div>
                <div>
                  <p className="text-xs font-bold text-ink-soft">Question types</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {typeMix.map((t) => <span key={t.value} className="pill-grey">{t.label} · {t.n}</span>)}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Practice strip */}
          {view === "practice" && total > 0 && (
            <div className="mt-4 flex gap-1.5 overflow-x-auto pb-1">
              {list.map((q, i) => {
                const m = marksMap.get(q.id);
                const cur = i + 1 === idx;
                return (
                  <Link key={q.id} scroll={false} href={withI(i + 1)}
                    className={cn("flex h-8 min-w-8 shrink-0 items-center justify-center rounded-md border px-1.5 text-xs font-bold",
                      cur ? "border-blue bg-blue text-white"
                        : m?.has("doubt") ? "border-amber-300 bg-amber-50 text-amber-700"
                        : m?.has("practiced") ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                        : "border-line bg-card text-ink-soft hover:border-ink-faint")}>{i + 1}</Link>
                );
              })}
            </div>
          )}

          <div className="mt-4 space-y-3">
            {shown.map((q, i) => (
              <QuestionCard key={q.id} q={q} index={view === "practice" ? idx : i + 1} large={view === "practice"}
                subject={subject ? undefined : courseById.get(q.course_id)?.name}
                paper={q.exam_paper_id ? paperById.get(q.exam_paper_id) : undefined}
                unit={q.unit_id ? unitById.get(q.unit_id) : undefined}
                marks={[...(marksMap.get(q.id) ?? [])]} loggedIn={!!user} solution={solutions.get(q.id) ?? null} />
            ))}
            {!total && (
              <div className="card p-10 text-center">
                <p className="text-lg font-extrabold">No questions match</p>
                <p className="mt-1 text-sm text-ink-soft">Try removing a filter{search ? " or changing your search" : ""}.</p>
                <Link href="/analyzer" className="btn-ghost btn-sm mt-4">Reset all filters</Link>
              </div>
            )}
          </div>

          {view === "list" && total > limit && (
            <div className="mt-4 text-center">
              <Link scroll={false} href={(() => { const p = new URLSearchParams(href(sp, {}).slice(1)); p.set("limit", String(limit + PAGE)); return `?${p}`; })()} className="btn-ghost">
                Show more ({total - limit} left)
              </Link>
            </div>
          )}

          {view === "practice" && total > 0 && (
            <div className="mt-4 flex items-center justify-between">
              {prevHref ? <Link scroll={false} href={prevHref} className="btn-ghost">← Previous</Link> : <span />}
              <p className="hidden text-[11px] text-ink-soft sm:block">
                <kbd className="rounded border border-line bg-card px-1">A</kbd>/<kbd className="rounded border border-line bg-card px-1">D</kbd> move · <kbd className="rounded border border-line bg-card px-1">P</kbd> practiced · <kbd className="rounded border border-line bg-card px-1">B</kbd> bookmark · <kbd className="rounded border border-line bg-card px-1">S</kbd> solution
              </p>
              {nextHref ? <Link scroll={false} href={nextHref} className="btn-primary">Next →</Link> : <span />}
            </div>
          )}
          <KeyNav prevHref={prevHref} nextHref={nextHref} />
        </div>
      </div>
    </div>
  );
}
