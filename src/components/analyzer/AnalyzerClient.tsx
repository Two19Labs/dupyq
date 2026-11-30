"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Markdown } from "@/components/Markdown";
import { MarkButtons } from "@/components/MarkButtons";
import { ReportButton } from "@/components/ReportButton";
import { SolutionSlot } from "@/components/SolutionSlot";
import { CopyLink } from "@/components/analyzer/CopyLink";
import { deleteFilter, saveFilter } from "@/app/actions";
import { createClient } from "@/lib/supabase/client";
import { loadBundle, type Bundle, type CatCollege, type CatSubject } from "@/lib/analyzer";
import { QUESTION_TYPES, type ExamPaper, type Mark, type Question } from "@/lib/types";
import { cn, paperLabel, paperSortKey, sortPapers, typeLabel } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/* URL <-> state                                                       */
/* ------------------------------------------------------------------ */

export type InitParams = Record<string, string>;
type Scheme = "nep" | "cbcs";
const list = (v?: string) => (v ? v.split(",").map((s) => s.trim()).filter(Boolean) : []);
const isNep = (p?: ExamPaper) => (p?.scheme ?? "UGCF-2022") === "UGCF-2022";
const shortPaper = (p: ExamPaper) =>
  p.session === "Other" ? (p.label ?? String(p.year)) : `${p.session === "Nov-Dec" ? "Dec" : "May"} ${p.year}`;

function parseScheme(v?: string): Scheme[] {
  if (v === "cbcs") return ["cbcs"];
  if (v === "all") return ["nep", "cbcs"];
  if (v === "none") return [];
  return ["nep"];
}
function schemeParam(s: Scheme[]) {
  const nep = s.includes("nep"), cbcs = s.includes("cbcs");
  return nep && cbcs ? "all" : cbcs ? "cbcs" : nep ? null : "none";
}

type Filters = {
  scheme: Scheme[];
  papers: string[] | "all";
  unit: string[];
  topic: string[];
  marks: string[];
  type: string[];
  mine: string[];
  search: string;
};
const EMPTY: Omit<Filters, "scheme" | "papers"> = { unit: [], topic: [], marks: [], type: [], mine: [], search: "" };

function filtersFrom(p: InitParams): Filters {
  return {
    scheme: parseScheme(p.scheme),
    papers: !p.paper ? "all" : p.paper === "none" ? [] : list(p.paper),
    unit: list(p.unit), topic: list(p.topic), marks: list(p.marks), type: list(p.type), mine: list(p.mine),
    search: p.search ?? "",
  };
}

/* ------------------------------------------------------------------ */
/* Small pieces                                                        */
/* ------------------------------------------------------------------ */

const Chevron = ({ open }: { open: boolean }) => (
  <svg viewBox="0 0 24 24" className={cn("h-3.5 w-3.5 shrink-0 transition-transform", !open && "-rotate-90")} fill="none" stroke="currentColor" strokeWidth="2.5"><path d="m6 9 6 6 6-6" /></svg>
);

function Tick({ on, onChange, label, n, title, className }: { on: boolean; onChange: () => void; label: React.ReactNode; n?: number; title?: string; className?: string }) {
  return (
    <label title={title ?? (typeof label === "string" ? label : undefined)} className={cn("flex cursor-pointer select-none items-center gap-2.5 py-[3px] text-[14px] leading-5", n === 0 && !on && "opacity-45", className)}>
      <input type="checkbox" checked={on} onChange={onChange} className="h-[15px] w-[15px] shrink-0 cursor-pointer" style={{ accentColor: "#0f3ffe" }} />
      <span className={cn("min-w-0 flex-1 truncate", on && "font-semibold")}>{label}</span>
      {n != null && <span className="text-[11px] tabular-nums text-ink-faint">{n}</span>}
    </label>
  );
}

/** Afterboards-style fold: closed until you open it (or until it has something ticked). */
function Fold({ title, count = 0, onClear, defaultOpen = false, children }: { title: React.ReactNode; count?: number; onClear?: () => void; defaultOpen?: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(defaultOpen || count > 0);
  return (
    <div>
      <div className="flex items-center gap-2 py-2">
        <button type="button" onClick={() => setOpen(!open)} className="flex min-w-0 flex-1 items-center gap-2 text-left text-[15px]">
          <Chevron open={open} /><span className="truncate">{title}</span>
        </button>
        {count > 0 && onClear && <button type="button" onClick={onClear} className="text-[11px] font-semibold text-blue">Clear {count}</button>}
      </div>
      {open && <div className="-mx-5 mb-1 bg-paper px-5 py-2.5">{children}</div>}
    </div>
  );
}

function Step({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="animate-[fadein_.15s_ease-out]">
      <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-ink-faint">{label}</p>
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Analyzer                                                            */
/* ------------------------------------------------------------------ */

export function AnalyzerClient({ catalog, init, initialBundle, userId }: {
  catalog: CatCollege[];
  init: InitParams;
  initialBundle: Bundle | null;
  userId: string | null;
}) {
  const sb = useMemo(() => createClient(), []);

  // Every subject in the catalog, with where it lives (for deep links that only carry ?subject=).
  const allSubjects = useMemo(() => {
    const m = new Map<string, { s: CatSubject; college: string; programme: string }>();
    for (const c of catalog) for (const p of c.programmes) for (const s of p.subjects)
      if (!m.has(s.slug)) m.set(s.slug, { s, college: c.slug, programme: p.slug });
    return m;
  }, [catalog]);

  // ---------- Picker state ----------
  const start = init.subject ? allSubjects.get(init.subject) : undefined;
  const [college, setCollege] = useState(init.college || start?.college || "");
  const [programme, setProgramme] = useState(init.programme || start?.programme || "");
  const [sem, setSem] = useState<number | null>(Number(init.sem) || start?.s.semester || null);
  const [subjectSlug, setSubjectSlug] = useState(start ? init.subject : "");
  const [pickerOpen, setPickerOpen] = useState(!start);

  // ---------- Filter / view state ----------
  const [f, setF] = useState<Filters>(() => filtersFrom(init));
  const [asList, setAsList] = useState(init.view === "list");
  const [idx, setIdx] = useState(Math.max(1, Number(init.i) || 1));
  const [dist, setDist] = useState(init.dist === "1");
  const [dsort, setDsort] = useState(init.dsort === "marks" ? "marks" : init.dsort === "unit" ? "unit" : "qs");

  // ---------- Subject data (cached per subject) ----------
  const cache = useRef(new Map<string, Bundle>());
  const inflight = useRef(new Map<string, Promise<Bundle>>());
  if (initialBundle && start && !cache.current.has(start.s.id)) cache.current.set(start.s.id, initialBundle);
  const subject = subjectSlug ? allSubjects.get(subjectSlug)?.s ?? null : null;
  const [bundle, setBundle] = useState<Bundle | null>(subject ? cache.current.get(subject.id) ?? null : null);
  const [marks, setMarks] = useState<Record<string, Mark[]>>(initialBundle?.marks ?? {});
  const [saved, setSaved] = useState(initialBundle?.saved ?? []);

  const fetchBundle = useCallback((id: string) => {
    const hit = cache.current.get(id);
    if (hit) return Promise.resolve(hit);
    let p = inflight.current.get(id);
    if (!p) {
      p = loadBundle(sb, id, userId).then((b) => { cache.current.set(id, b); inflight.current.delete(id); return b; });
      inflight.current.set(id, p);
    }
    return p;
  }, [sb, userId]);

  useEffect(() => {
    if (!subject) { setBundle(null); return; }
    const hit = cache.current.get(subject.id);
    if (hit) { setBundle(hit); setMarks(hit.marks); setSaved(hit.saved); return; }
    let live = true;
    setBundle(null);
    fetchBundle(subject.id).then((b) => { if (live) { setBundle(b); setMarks(b.marks); setSaved(b.saved); } });
    return () => { live = false; };
  }, [subject, fetchBundle]);

  // A deep link to an old-syllabus paper should show it: tick CBCS if needed.
  const fixedScheme = useRef(false);
  useEffect(() => {
    if (!bundle || fixedScheme.current || f.papers === "all") return;
    fixedScheme.current = true;
    const picked = bundle.papers.filter((p) => (f.papers as string[]).includes(p.id));
    if (picked.some((p) => !isNep(p)) && !f.scheme.includes("cbcs")) setF((x) => ({ ...x, scheme: [...x.scheme, "cbcs"] }));
  }, [bundle, f.papers, f.scheme]);

  // ---------- Derived: picker lists ----------
  const collegeObj = catalog.find((c) => c.slug === college);
  const progObj = collegeObj?.programmes.find((p) => p.slug === programme);
  const semSubjects = (progObj?.subjects ?? []).filter((s) => s.semester === sem)
    .sort((a, b) => b.questions - a.questions || a.name.localeCompare(b.name));

  // ---------- Derived: papers, filters, list ----------
  const D = useMemo(() => {
    if (!bundle) return null;
    const all = bundle.questions;
    const used = new Set(all.map((q) => q.exam_paper_id));
    const allPapers = sortPapers(bundle.papers.filter((p) => used.has(p.id)));
    const visible = allPapers.filter((p) => (isNep(p) ? f.scheme.includes("nep") : f.scheme.includes("cbcs")));
    const visibleIds = new Set(visible.map((p) => p.id));
    const selected = new Set(f.papers === "all" ? visible.map((p) => p.id) : f.papers.filter((id) => visibleIds.has(id)));
    const paperById = new Map(allPapers.map((p) => [p.id, p]));
    const unitById = new Map(bundle.units.map((u) => [u.id, u]));
    const topicsByUnit = new Map<string, typeof bundle.topics>();
    for (const t of bundle.topics) {
      if (!all.some((q) => bundle.qTopics[q.id]?.includes(t.id))) continue; // only topics with questions
      topicsByUnit.set(t.unit_id, [...(topicsByUnit.get(t.unit_id) ?? []), t]);
    }
    const has = (q: Question, m: Mark) => marks[q.id]?.includes(m) ?? false;
    const MINE: Record<string, (q: Question) => boolean> = {
      bookmarked: (q) => has(q, "bookmark"), "not-bookmarked": (q) => !has(q, "bookmark"),
      practiced: (q) => has(q, "practiced"), unpracticed: (q) => !has(q, "practiced"), doubt: (q) => has(q, "doubt"),
    };
    const search = f.search.trim().toLowerCase();
    const topicOk = (q: Question) => {
      const picked = (topicsByUnit.get(q.unit_id!) ?? []).filter((t) => f.topic.includes(t.id));
      return !picked.length || picked.some((t) => bundle.qTopics[q.id]?.includes(t.id));
    };
    const tests: Record<string, (q: Question) => boolean> = {
      paper: (q) => !!q.exam_paper_id && selected.has(q.exam_paper_id),
      unit: (q) => !f.unit.length || (!!q.unit_id && f.unit.includes(String(unitById.get(q.unit_id)?.number)) && topicOk(q)),
      marks: (q) => !f.marks.length || f.marks.includes(String(q.marks)),
      type: (q) => !f.type.length || (!!q.question_type && f.type.includes(q.question_type)),
      mine: (q) => !userId || !f.mine.length || f.mine.every((m) => MINE[m]?.(q) ?? true),
      search: (q) => !search || `${q.body} ${q.choice_note ?? ""}`.toLowerCase().includes(search),
    };
    const passes = (q: Question, skip?: string) => Object.entries(tests).every(([k, t]) => k === skip || t(q));
    const countFor = (key: string, fn: (q: Question) => boolean) => all.filter((q) => passes(q, key) && fn(q)).length;
    const pk = (q: Question) => (q.exam_paper_id ? paperSortKey(paperById.get(q.exam_paper_id)!) : 0);
    const shown = all.filter((q) => passes(q)).sort((a, b) => pk(b) - pk(a) || a.sort_order - b.sort_order);
    return { all, allPapers, visible, selected, paperById, unitById, topicsByUnit, MINE, has, countFor, list: shown };
  }, [bundle, f, marks, userId]);

  const total = D?.list.length ?? 0;
  const cur = Math.min(Math.max(1, idx), Math.max(1, total));
  const current = D?.list[cur - 1];
  const shownQs = !D ? [] : asList ? D.list : current ? [current] : [];

  // ---------- Updaters ----------
  const [toast, setToast] = useState(false);
  const toastT = useRef<ReturnType<typeof setTimeout>>(undefined);
  const applied = () => { setToast(true); clearTimeout(toastT.current); toastT.current = setTimeout(() => setToast(false), 1300); };
  const patch = (ch: Partial<Filters>) => { setF((x) => ({ ...x, ...ch })); setIdx(1); applied(); };
  const flip = (k: "unit" | "topic" | "marks" | "type" | "mine", v: string) => {
    const now = f[k];
    const next = now.includes(v) ? now.filter((x) => x !== v) : [...now, v];
    const ch: Partial<Filters> = { [k]: next };
    // Unticking a unit drops its topics too.
    if (k === "unit" && !next.includes(v) && D) {
      const u = bundle?.units.find((x) => String(x.number) === v);
      const ids = new Set((D.topicsByUnit.get(u?.id ?? "") ?? []).map((t) => t.id));
      ch.topic = f.topic.filter((t) => !ids.has(t));
    }
    patch(ch);
  };
  const flipPaper = (id: string) => {
    if (!D) return;
    const sel = [...D.selected];
    const next = sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id];
    patch({ papers: next.length === D.visible.length && next.length > 0 ? "all" : next });
  };
  const flipScheme = (s: Scheme) => patch({ scheme: f.scheme.includes(s) ? f.scheme.filter((x) => x !== s) : [...f.scheme, s] });
  const clearAll = () => patch({ ...EMPTY });

  const chooseSubject = (s: CatSubject) => {
    setSubjectSlug(s.slug);
    setPickerOpen(false);
    setF((x) => ({ ...x, ...EMPTY, papers: [] })); // like Afterboards: pick the papers next
    setIdx(1); setDist(false);
  };

  // ---------- URL sync (no navigation, so nothing waits on the server) ----------
  useEffect(() => {
    const p = new URLSearchParams();
    if (subjectSlug) p.set("subject", subjectSlug);
    else { if (college) p.set("college", college); if (programme) p.set("programme", programme); if (sem) p.set("sem", String(sem)); }
    const sp = schemeParam(f.scheme); if (sp) p.set("scheme", sp);
    if (f.papers !== "all") p.set("paper", f.papers.length ? f.papers.join(",") : "none");
    for (const k of ["unit", "topic", "marks", "type", "mine"] as const) if (f[k].length) p.set(k, f[k].join(","));
    if (f.search.trim()) p.set("search", f.search.trim());
    if (asList) p.set("view", "list");
    if (!asList && cur > 1) p.set("i", String(cur));
    if (dist) p.set("dist", "1");
    if (dist && dsort !== "qs") p.set("dsort", dsort);
    const qs = p.toString();
    const url = `${window.location.pathname}${qs ? `?${qs}` : ""}`;
    if (url !== window.location.pathname + window.location.search) window.history.replaceState(window.history.state, "", url);
  }, [subjectSlug, college, programme, sem, f, asList, cur, dist, dsort]);

  // ---------- Keyboard ----------
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, [contenteditable=true]") || e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (!asList && (k === "arrowleft" || k === "a") && cur > 1) { e.preventDefault(); setIdx(cur - 1); }
      else if (!asList && (k === "arrowright" || k === "d") && cur < total) { e.preventDefault(); setIdx(cur + 1); }
      else if (k === "p") document.querySelector<HTMLButtonElement>('[data-mark="practiced"]')?.click();
      else if (k === "b") document.querySelector<HTMLButtonElement>('[data-mark="bookmark"]')?.click();
      else if (k === "s") { const d = document.querySelector<HTMLDetailsElement>("details[data-solution]"); if (d) d.open = !d.open; }
      else if (k === "escape" && dist) setDist(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [asList, cur, total, dist]);

  // Keep the current number visible in the strip.
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    strip.current?.querySelector<HTMLElement>("[data-cur]")?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [cur, total]);

  // ---------- Saved filters ----------
  const facetQuery = () => {
    const p = new URLSearchParams();
    const sp = schemeParam(f.scheme); if (sp) p.set("scheme", sp);
    if (f.papers !== "all") p.set("paper", f.papers.length ? f.papers.join(",") : "none");
    for (const k of ["unit", "topic", "marks", "type", "mine"] as const) if (f[k].length) p.set(k, f[k].join(","));
    return p.toString();
  };
  const [filterName, setFilterName] = useState("");
  const [savingFilter, setSavingFilter] = useState(false);
  const refreshSaved = async () => {
    if (!subject) return;
    const { data } = await sb.from("saved_filters").select("id, name, query").eq("course_id", subject.id).order("created_at");
    setSaved((data ?? []) as typeof saved);
    cache.current.delete(subject.id);
  };
  const onSave = async () => {
    if (!subject) return;
    setSavingFilter(true);
    const fd = new FormData();
    fd.set("course_id", subject.id); fd.set("slug", subject.slug); fd.set("query", facetQuery()); fd.set("name", filterName);
    await saveFilter(fd);
    setFilterName(""); await refreshSaved(); setSavingFilter(false);
  };
  const onDelete = async (id: string) => {
    setSaved((s) => s.filter((x) => x.id !== id));
    const fd = new FormData(); fd.set("id", id);
    await deleteFilter(fd);
    await refreshSaved();
  };
  const applySaved = (query: string) => {
    const p = Object.fromEntries(new URLSearchParams(query));
    setF(filtersFrom(p)); setIdx(1); applied();
  };

  const activeFilters = f.unit.length + f.topic.length + f.marks.length + f.type.length + f.mine.length + (f.search.trim() ? 1 : 0);
  const where = [collegeObj?.name, progObj?.name, sem ? `Sem ${sem}` : null].filter(Boolean).join(" · ");

  /* ------------------------------ Left column ------------------------------ */
  const signUpHint = (
    <p className="py-1 text-xs leading-5 text-ink-soft">
      <Link href="/signup?next=/analyzer" className="font-semibold text-blue">Sign up free</Link> to track this. Everything else works without an account.
    </p>
  );

  const picker = (
    <div className="card p-5">
      <p className="border-b border-line pb-3 text-[17px] font-bold">Subject</p>
      {subject && !pickerOpen ? (
        <button type="button" onClick={() => setPickerOpen(true)} className="mt-3 flex w-full items-center gap-2 text-left">
          <Chevron open={false} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[15px] font-semibold">{subject.name}</span>
            {where && <span className="block truncate text-xs text-ink-soft">{where}</span>}
          </span>
          <span className="text-[11px] font-semibold text-blue">Change</span>
        </button>
      ) : (
        <div className="mt-3 space-y-4">
          <Step label="College">
            <div className="flex flex-wrap gap-1.5">
              {catalog.map((c) => (
                <button key={c.slug} type="button" className={college === c.slug ? "chip chip-on" : "chip"}
                  onClick={() => { setCollege(c.slug); if (c.slug !== college) { setProgramme(""); setSem(null); } }}>{c.name}</button>
              ))}
            </div>
          </Step>
          {collegeObj && (
            <Step label="Degree">
              <div className="flex flex-wrap gap-1.5">
                {collegeObj.programmes.map((p) => (
                  <button key={p.slug} type="button" className={programme === p.slug ? "chip chip-on" : "chip"}
                    onClick={() => { setProgramme(p.slug); if (p.slug !== programme) setSem(null); }}>{p.name}</button>
                ))}
              </div>
            </Step>
          )}
          {progObj && (
            <Step label="Semester">
              <div className="flex flex-wrap gap-1.5">
                {progObj.semesters.map((s) => (
                  <button key={s} type="button" className={cn(sem === s ? "chip chip-on" : "chip", "min-w-10 justify-center")} onClick={() => setSem(s)}>{s}</button>
                ))}
              </div>
            </Step>
          )}
          {progObj && sem && (
            <Step label="Subject">
              <div className="-mx-1">
                {semSubjects.map((s) => (
                  <button key={s.id} type="button" onClick={() => chooseSubject(s)} onMouseEnter={() => s.questions && fetchBundle(s.id)}
                    disabled={!s.questions}
                    className={cn("flex w-full items-center gap-2 rounded-md px-1 py-1.5 text-left text-[14px] hover:bg-hover disabled:cursor-default disabled:opacity-45 disabled:hover:bg-transparent",
                      subject?.id === s.id && "font-semibold text-blue")}>
                    <span className="min-w-0 flex-1 truncate">{s.name}</span>
                    <span className="text-[11px] tabular-nums text-ink-faint">{s.questions || "soon"}</span>
                  </button>
                ))}
                {!semSubjects.length && <p className="px-1 text-xs text-ink-soft">No subjects here yet.</p>}
              </div>
            </Step>
          )}
          {subject && <button type="button" onClick={() => setPickerOpen(false)} className="text-xs font-semibold text-ink-soft hover:text-ink">Keep {subject.name}</button>}
        </div>
      )}
    </div>
  );

  const left = (
    <div className="space-y-4">
      {picker}
      {subject && D && (<>
        {/* Papers: Afterboards' "Exams" card */}
        <div className="card px-5 pb-3 pt-5">
          <p className="border-b border-line pb-3 text-[17px] font-bold">Papers</p>
          <Fold title={subject.name} defaultOpen>
            <div className="flex gap-6 border-b border-line pb-2">
              <Tick on={f.scheme.includes("nep")} onChange={() => flipScheme("nep")} label="NEP (UGCF)" />
              <Tick on={f.scheme.includes("cbcs")} onChange={() => flipScheme("cbcs")} label="CBCS (old)"
                title={D.allPapers.some((p) => !isNep(p)) ? undefined : "No old-syllabus papers for this subject"}
                n={D.allPapers.some((p) => !isNep(p)) ? undefined : 0} />
            </div>
            {D.visible.length > 0 ? (<>
              <Tick className="mt-1.5" on={D.selected.size === D.visible.length} onChange={() => patch({ papers: D.selected.size === D.visible.length ? [] : "all" })} label="Select All" />
              <div className="mt-1 grid grid-cols-2 gap-x-3 border-t border-line pt-1.5">
                {D.visible.map((p) => (
                  <Tick key={p.id} on={D.selected.has(p.id)} onChange={() => flipPaper(p.id)}
                    title={`${paperLabel(p)} · ${D.all.filter((q) => q.exam_paper_id === p.id).length} questions`}
                    label={<>{shortPaper(p)}{!isNep(p) && <span className="font-normal text-ink-faint"> old</span>}</>} />
                ))}
              </div>
            </>) : <p className="py-1.5 text-xs text-ink-soft">{f.scheme.length ? "No papers for this syllabus yet." : "Tick NEP or CBCS to see papers."}</p>}
          </Fold>
        </div>

        {/* Questions: Afterboards' filter folds, all closed to start */}
        <div className="card px-5 pb-3 pt-5">
          <p className="border-b border-line pb-3 text-[17px] font-bold">Questions</p>
          <div className="pt-1">
            {bundle!.units.length > 0 && (
              <Fold title="Units" count={f.unit.length + f.topic.length} onClear={() => patch({ unit: [], topic: [] })}>
                {bundle!.units.map((u) => {
                  const on = f.unit.includes(String(u.number));
                  const topics = D.topicsByUnit.get(u.id) ?? [];
                  return (
                    <div key={u.id}>
                      <Tick on={on} onChange={() => flip("unit", String(u.number))} label={`${u.number}. ${u.title}`}
                        n={D.countFor("unit", (q) => q.unit_id === u.id)} />
                      {on && topics.length > 0 && (
                        <div className="mb-1 ml-[25px] animate-[fadein_.15s_ease-out]">
                          {topics.map((t) => (
                            <Tick key={t.id} className="text-[13px]" on={f.topic.includes(t.id)} onChange={() => flip("topic", t.id)} label={t.name}
                              n={D.countFor("unit", (q) => q.unit_id === u.id && !!bundle!.qTopics[q.id]?.includes(t.id))} />
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </Fold>
            )}
            <Fold title="Marks" count={f.marks.length} onClear={() => patch({ marks: [] })}>
              <div className="grid grid-cols-3 gap-x-3">
                {[...new Set(D.all.map((q) => q.marks).filter((m): m is number => m != null))].sort((a, b) => a - b)
                  .map((m) => <Tick key={m} on={f.marks.includes(String(m))} onChange={() => flip("marks", String(m))} label={`${m}`} n={D.countFor("marks", (q) => q.marks === m)} />)}
              </div>
            </Fold>
            <Fold title="Question type" count={f.type.length} onClear={() => patch({ type: [] })}>
              {QUESTION_TYPES.filter((t) => D.all.some((q) => q.question_type === t.value))
                .map((t) => <Tick key={t.value} on={f.type.includes(t.value)} onChange={() => flip("type", t.value)} label={t.label} n={D.countFor("type", (q) => q.question_type === t.value)} />)}
            </Fold>
            <Fold title="Bookmarks" count={f.mine.filter((m) => m.includes("bookmarked")).length}>
              {userId ? (<>
                <Tick on={f.mine.includes("bookmarked")} onChange={() => flip("mine", "bookmarked")} label="Bookmarked" n={D.countFor("mine", D.MINE.bookmarked)} />
                <Tick on={f.mine.includes("not-bookmarked")} onChange={() => flip("mine", "not-bookmarked")} label="Not bookmarked" n={D.countFor("mine", D.MINE["not-bookmarked"])} />
              </>) : signUpHint}
            </Fold>
            <Fold title="Attempt" count={f.mine.filter((m) => !m.includes("bookmarked")).length}>
              {userId ? (<>
                <Tick on={f.mine.includes("unpracticed")} onChange={() => flip("mine", "unpracticed")} label="Not practiced" n={D.countFor("mine", D.MINE.unpracticed)} />
                <Tick on={f.mine.includes("practiced")} onChange={() => flip("mine", "practiced")} label="Practiced" n={D.countFor("mine", D.MINE.practiced)} />
                <Tick on={f.mine.includes("doubt")} onChange={() => flip("mine", "doubt")} label="Doubts" n={D.countFor("mine", D.MINE.doubt)} />
              </>) : signUpHint}
            </Fold>
            {userId && (
              <Fold title="Saved filters" count={0}>
                {saved.map((s) => (
                  <div key={s.id} className="flex items-center justify-between gap-2 py-1">
                    <button type="button" onClick={() => applySaved(s.query)} className="truncate text-left text-[13px] font-semibold text-blue hover:underline">{s.name}</button>
                    <button type="button" onClick={() => onDelete(s.id)} className="text-xs text-ink-soft hover:text-red-600" aria-label={`Delete ${s.name}`}>✕</button>
                  </div>
                ))}
                {facetQuery() ? (
                  <form onSubmit={(e) => { e.preventDefault(); onSave(); }} className="flex gap-2 pt-1">
                    <input value={filterName} onChange={(e) => setFilterName(e.target.value)} placeholder="Name this filter" className="input py-1.5 text-xs" />
                    <button disabled={savingFilter} className="btn-primary btn-sm">{savingFilter ? "…" : "Save"}</button>
                  </form>
                ) : <p className="text-xs text-ink-soft">Pick some filters, then save them here.</p>}
              </Fold>
            )}
          </div>
          {activeFilters > 0 && <button type="button" onClick={clearAll} className="btn-ghost btn-sm mb-2 mt-2 w-full">Clear all filters</button>}
        </div>
      </>)}
    </div>
  );

  /* ------------------------------ Right column ------------------------------ */
  const Empty = ({ children }: { children: React.ReactNode }) => <div className="card min-h-[320px] p-6 text-[15px]">{children}</div>;

  let right: React.ReactNode;
  if (!subject) {
    right = <Empty>Choose your college, degree, semester and subject, then filter by paper, unit, topic, marks and type!</Empty>;
  } else if (!D) {
    right = (
      <div className="card min-h-[320px] space-y-3 p-6">
        {[0, 1, 2].map((i) => <div key={i} className="h-4 animate-pulse rounded bg-hover" style={{ width: `${90 - i * 20}%` }} />)}
      </div>
    );
  } else if (!D.selected.size) {
    right = <Empty>Choose the papers and filter on the basis of unit, topic, marks and type!</Empty>;
  } else {
    right = (<>
      {/* Number strip + distribution */}
      <div className="flex items-center gap-3">
        <div ref={strip} className="flex min-w-0 flex-1 gap-2 overflow-x-auto pb-1">
          {D.list.map((x, i) => {
            const isCur = !asList && i + 1 === cur;
            return (
              <button key={x.id} type="button" data-cur={isCur || undefined}
                onClick={() => (asList ? document.getElementById(`q${i + 1}`)?.scrollIntoView({ behavior: "smooth" }) : setIdx(i + 1))}
                className={cn("flex h-9 min-w-9 shrink-0 items-center justify-center rounded-lg px-2 text-sm font-semibold",
                  isCur ? "bg-ink text-white"
                    : D.has(x, "doubt") ? "bg-amber-100 text-amber-800"
                    : D.has(x, "practiced") ? "bg-emerald-100 text-emerald-800"
                    : "bg-hover text-ink hover:bg-line")}>{i + 1}</button>
            );
          })}
        </div>
        <button type="button" onClick={() => setDist(true)} className="btn-ghost btn-sm shrink-0">View unit distribution →</button>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <label className="flex w-full items-center gap-2.5 rounded-[10px] border border-line bg-card px-3.5 py-2.5 focus-within:border-blue sm:max-w-sm">
          <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-ink-soft" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input value={f.search} onChange={(e) => { setF((x) => ({ ...x, search: e.target.value })); setIdx(1); }}
            placeholder="Search inside questions, e.g. Taylor, SWOT, regression"
            className="w-full bg-transparent text-sm outline-none placeholder:text-ink-faint" aria-label="Search questions" />
        </label>
        <div className="flex items-center gap-3 text-sm">
          <span className="text-ink-soft"><b className="text-ink">{total}</b> question{total === 1 ? "" : "s"}</span>
          <div className="seg">
            <button type="button" onClick={() => setAsList(false)} className={!asList ? "on" : ""}>One by one</button>
            <button type="button" onClick={() => setAsList(true)} className={asList ? "on" : ""}>All</button>
          </div>
        </div>
      </div>

      <div className="mt-3 space-y-4">
        {shownQs.map((x, i) => {
          const paper = x.exam_paper_id ? D.paperById.get(x.exam_paper_id) : undefined;
          const unit = x.unit_id ? D.unitById.get(x.unit_id) : undefined;
          const solution = bundle!.solutions[x.id] ?? null;
          return (
            <article key={x.id} id={`q${asList ? i + 1 : cur}`} className="card scroll-mt-24 p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {paper && <span className="rounded-pill bg-fuchsia-50 px-2.5 py-1 text-xs font-semibold text-fuchsia-700">{paperLabel(paper)}{!isNep(paper) ? " · old syllabus" : ""}</span>}
                  <span className="rounded-pill bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue">{unit ? `Unit ${unit.number} > ${unit.title}` : x.off_syllabus ? "Not in current syllabus" : "Unit not tagged"}</span>
                  {x.marks != null && <span className="rounded-pill bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">{x.marks} marks</span>}
                  <span className="rounded-pill bg-hover px-2.5 py-1 text-xs font-semibold text-ink-soft">{typeLabel(x.question_type)}</span>
                </div>
                <div className="flex items-center gap-3">
                  {x.question_number && <span className="font-mono text-xs text-ink-soft">Q{x.question_number}</span>}
                  <ReportButton questionId={x.id} hasSolution={!!solution} />
                </div>
              </div>
              <div className="mt-4 rounded-xl border border-line px-5 py-4">
                <Markdown className={asList ? undefined : "text-[18px]"}>{x.body}</Markdown>
                {x.choice_note && <p className="mt-3 text-sm italic text-ink-soft">{x.choice_note}</p>}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
                  <MarkButtons key={x.id} questionId={x.id} initial={marks[x.id] ?? []} loggedIn={!!userId}
                    onChange={(m) => setMarks((all) => ({ ...all, [x.id]: m }))} />
                  {paper && <Link href={`/paper/${paper.id}#${x.id}`} className="text-xs font-semibold text-blue hover:underline">Full paper →</Link>}
                </div>
              </div>
              <div className="mt-3"><SolutionSlot key={x.id} solution={solution} /></div>
            </article>
          );
        })}
        {!total && (
          <div className="card p-10 text-center">
            <p className="text-lg font-extrabold">No questions match</p>
            <p className="mt-1 text-sm text-ink-soft">Try removing a filter{f.search ? " or changing your search" : ""}.</p>
            <button type="button" onClick={clearAll} className="btn-ghost btn-sm mt-4">Clear filters</button>
          </div>
        )}
      </div>

      {!asList && total > 0 && (
        <div className="mt-4 flex items-center justify-between">
          {cur > 1 ? <button type="button" onClick={() => setIdx(cur - 1)} className="btn-ghost">← Previous</button> : <span />}
          <span className="text-xs text-ink-soft">{cur} of {total}</span>
          {cur < total ? <button type="button" onClick={() => setIdx(cur + 1)} className="btn-primary">Next →</button> : <span />}
        </div>
      )}
    </>);
  }

  /* ------------------------------ Distribution drawer ------------------------------ */
  let drawer: React.ReactNode = null;
  if (dist && D && bundle) {
    const L = D.list;
    const marksOf = (qs: Question[]) => qs.reduce((n, q) => n + (q.marks ?? 0), 0);
    const typeCols = QUESTION_TYPES.filter((t) => L.some((q) => q.question_type === t.value));
    const rows = [...bundle.units.map((u) => ({ key: u.id, label: `${u.number}. ${u.title}`, qs: L.filter((q) => q.unit_id === u.id), num: u.number })),
      { key: "none", label: "Not tagged", qs: L.filter((q) => !q.unit_id), num: 99 }].filter((r) => r.qs.length || r.key !== "none");
    rows.sort((a, b) => dsort === "unit" ? a.num - b.num : dsort === "marks" ? marksOf(b.qs) - marksOf(a.qs) : b.qs.length - a.qs.length);
    drawer = (
      <div className="fixed inset-0 z-50 flex justify-end">
        <button type="button" onClick={() => setDist(false)} aria-label="Close" className="absolute inset-0 bg-ink/30" />
        <div className="relative flex h-full w-full max-w-[720px] flex-col overflow-y-auto bg-card shadow-2xl">
          <div className="flex items-center justify-between border-b border-line px-6 py-4">
            <p className="text-lg font-bold">Unit distribution</p>
            <div className="flex items-center gap-3">
              <div className="seg">
                {([["qs", "Most Qs"], ["marks", "Most marks"], ["unit", "Unit order"]] as const).map(([v, l]) => (
                  <button key={v} type="button" onClick={() => setDsort(v)} className={dsort === v ? "on" : ""}>{l}</button>
                ))}
              </div>
              <button type="button" onClick={() => setDist(false)} aria-label="Close" className="text-xl leading-none text-ink-soft hover:text-ink">×</button>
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
                {rows.map((r) => (
                  <tr key={r.key} className="border-t border-line">
                    <td className="py-3 pr-3 font-semibold">
                      {r.key === "none" ? r.label : <button type="button" onClick={() => { patch({ unit: [String(r.num)], topic: [] }); setDist(false); }} className="text-left hover:text-blue">{r.label}</button>}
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
                  {typeCols.map((t) => <td key={t.value} className="px-1.5 py-3 text-center">{L.filter((x) => x.question_type === t.value).length}</td>)}
                  <td className="px-1.5 py-3 text-center">{L.length}</td>
                  <td className="px-1.5 py-3 text-center text-blue">{marksOf(L)}</td>
                </tr>
              </tbody>
            </table>
            <p className="mt-3 text-xs text-ink-soft">Counts reflect your current filters. Tap a unit to filter to it.</p>
          </div>
        </div>
      </div>
    );
  }

  /* ------------------------------ Page ------------------------------ */
  return (
    <div className="mx-auto max-w-[1280px]">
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
        <aside className="hidden lg:block">{left}</aside>
        <details className="card lg:hidden" open={!subject || undefined}>
          <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-3.5 font-bold">
            <span className="min-w-0 truncate">{subject ? subject.name : "Choose your subject"}</span>
            <span className="shrink-0 text-sm font-semibold text-blue">{activeFilters ? `Filters (${activeFilters})` : "Filters"}</span>
          </summary>
          <div className="border-t border-line p-3">{left}</div>
        </details>
        <section className="min-w-0">{right}</section>
      </div>

      {drawer}
      {toast && (
        <div className="pointer-events-none fixed bottom-24 left-1/2 z-40 -translate-x-1/2 animate-[fadein_.15s_ease-out] lg:bottom-8">
          <div className="flex items-center gap-2 rounded-xl border border-line bg-card px-4 py-2.5 text-sm font-medium shadow-lg">
            <span className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-[10px] text-white">✓</span> Filters applied!
          </div>
        </div>
      )}
    </div>
  );
}
