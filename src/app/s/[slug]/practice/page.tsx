import Link from "next/link";
import { notFound } from "next/navigation";
import { SetupNotice } from "@/components/SetupNotice";
import { QuestionCard } from "@/components/QuestionCard";
import { KeyNav } from "@/components/KeyNav";
import { Wordmark } from "@/components/Wordmark";
import { supabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth";
import { getCourse, getMarks, getSolutions, getSubjectBundle } from "@/lib/data";
import { deleteFilter, saveFilter } from "@/app/actions";
import { QUESTION_TYPES, type Mark, type Question } from "@/lib/types";
import { cn, listParam, paperLabel, paperSortKey, sortPapers, toggleQuery } from "@/lib/utils";

export const dynamic = "force-dynamic";

type SP = Record<string, string | string[] | undefined>;

const MINE: { value: string; label: string }[] = [
  { value: "unpracticed", label: "Not practiced" },
  { value: "practiced", label: "Practiced" },
  { value: "doubt", label: "Doubts" },
  { value: "bookmark", label: "Bookmarked" },
];

/** Query string with one key set (or removed), keeping everything else. */
function withParam(sp: SP, key: string, value: string | null) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) { const s = Array.isArray(v) ? v[0] : v; if (s) p.set(k, s); }
  if (value == null) p.delete(key); else p.set(key, value);
  const q = p.toString();
  return q ? `?${q}` : "?";
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  if (!supabaseConfigured) return {};
  const course = await getCourse((await params).slug);
  return course ? { title: `Practise ${course.name}` } : {};
}

export default async function PracticePage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<SP> }) {
  if (!supabaseConfigured) return <SetupNotice />;
  const { slug } = await params;
  const sp = await searchParams;
  const course = await getCourse(slug);
  if (!course) notFound();

  const [{ units, papers, questions: light, programmes }, { user }] = await Promise.all([getSubjectBundle(course.id), getSession()]);
  const sb = await createClient();

  const fUnit = listParam(sp.unit), fPaper = listParam(sp.paper), fType = listParam(sp.type), fMarks = listParam(sp.marks), fMine = listParam(sp.mine);
  const view = sp.view === "list" ? "list" : "focus";
  const filterKeys = ["unit", "paper", "type", "marks", "mine"];
  const activeFilters = filterKeys.reduce((n, k) => n + listParam(sp[k]).length, 0);

  const unitIdsByNumber = new Map(units.map((u) => [String(u.number), u.id]));
  let q = sb.from("questions").select("*").eq("course_id", course.id).eq("status", "published");
  if (fUnit.length) q = q.in("unit_id", fUnit.map((n) => unitIdsByNumber.get(n)).filter(Boolean) as string[]);
  if (fPaper.length) q = q.in("exam_paper_id", fPaper);
  if (fType.length) q = q.in("question_type", fType);
  if (fMarks.length) q = q.in("marks", fMarks.map(Number));
  const { data } = await q;
  let list = (data ?? []) as Question[];

  const marks = user ? await getMarks(user.id, list.map((x) => x.id)) : new Map<string, Set<Mark>>();
  if (user && fMine.length) {
    list = list.filter((x) => {
      const m = marks.get(x.id) ?? new Set<Mark>();
      return fMine.some((f) => (f === "unpracticed" ? !m.has("practiced") : m.has(f as Mark)));
    });
  }

  const paperById = new Map(papers.map((p) => [p.id, p]));
  const unitById = new Map(units.map((u) => [u.id, u]));
  list.sort((a, b) => {
    const pa = a.exam_paper_id ? paperSortKey(paperById.get(a.exam_paper_id)!) : 0;
    const pb = b.exam_paper_id ? paperSortKey(paperById.get(b.exam_paper_id)!) : 0;
    return pb - pa || a.sort_order - b.sort_order;
  });

  const total = list.length;
  const current = Math.min(Math.max(1, Number(sp.q) || 1), Math.max(1, total));
  const shown = view === "focus" ? list.slice(current - 1, current) : list;
  const solutions = await getSolutions(shown.map((x) => x.id));
  const prevHref = view === "focus" && current > 1 ? withParam(sp, "q", String(current - 1)) : undefined;
  const nextHref = view === "focus" && current < total ? withParam(sp, "q", String(current + 1)) : undefined;

  const count = (fn: (x: (typeof light)[number]) => boolean) => light.filter(fn).length;
  const marksValues = [...new Set(light.map((x) => x.marks).filter((m): m is number => m != null))].sort((a, b) => a - b);
  const papersWithQs = sortPapers(papers.filter((p) => light.some((x) => x.exam_paper_id === p.id)));
  const typesWithQs = QUESTION_TYPES.filter((t) => light.some((x) => x.question_type === t.value));

  const savedFilters = user
    ? ((await sb.from("saved_filters").select("id, name, query").eq("course_id", course.id).order("created_at")).data ?? [])
    : [];
  const filterQuery = new URLSearchParams(
    Object.entries(sp).flatMap(([k, v]) => (filterKeys.includes(k) && typeof v === "string" && v ? [[k, v]] : [])),
  ).toString();

  // A toggle link that also resets the focus index to the first question
  const toggle = (k: string, v: string) => {
    const href = toggleQuery({ ...sp, q: undefined }, k, v);
    return href;
  };
  const Check = ({ k, v, label, n }: { k: string; v: string; label: string; n?: number }) => {
    const on = listParam(sp[k]).includes(v);
    return (
      <Link scroll={false} href={toggle(k, v)} className="group flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm hover:bg-paper">
        <span className={cn("flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[10px] text-white", on ? "border-blue bg-blue" : "border-line bg-card group-hover:border-ink")}>{on && "✓"}</span>
        <span className={cn("min-w-0 flex-1 truncate", on ? "font-semibold text-ink" : "text-ink-soft group-hover:text-ink")}>{label}</span>
        {n != null && <span className="font-mono text-[11px] text-ink-soft">{n}</span>}
      </Link>
    );
  };
  const Section = ({ title, open = true, children }: { title: string; open?: boolean; children: React.ReactNode }) => (
    <details open={open} className="group border-b border-line py-3 last:border-0">
      <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-semibold">
        {title}<span className="text-ink-soft transition-transform group-open:rotate-90">›</span>
      </summary>
      <div className="mt-2 space-y-0.5">{children}</div>
    </details>
  );

  const progLabel = programmes.map((p) => `${p.programmes.short_name ?? p.programmes.name} · Sem ${p.semester ?? course.semester}`).join(" · ");
  const navLink = "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-ink-soft hover:bg-paper hover:text-ink";

  const filters = (
    <div className="px-4">
      <Section title="Year / paper">
        {papersWithQs.map((p) => <Check key={p.id} k="paper" v={p.id} label={paperLabel(p)} n={count((x) => x.exam_paper_id === p.id)} />)}
      </Section>
      {units.length > 0 && (
        <Section title="Unit">
          {units.map((u) => <Check key={u.id} k="unit" v={String(u.number)} label={`${u.number}. ${u.title}`} n={count((x) => x.unit_id === u.id)} />)}
        </Section>
      )}
      <Section title="Question type" open={false}>
        {typesWithQs.map((t) => <Check key={t.value} k="type" v={t.value} label={t.label} n={count((x) => x.question_type === t.value)} />)}
      </Section>
      {marksValues.length > 0 && (
        <Section title="Marks" open={false}>
          {marksValues.map((m) => <Check key={m} k="marks" v={String(m)} label={`${m} marks`} n={count((x) => x.marks === m)} />)}
        </Section>
      )}
      <Section title="My progress" open={!!user}>
        {user ? MINE.map((m) => <Check key={m.value} k="mine" v={m.value} label={m.label} />) : (
          <p className="px-2 py-1 text-xs text-ink-soft"><Link href={`/login?next=/s/${course.slug}/practice`} className="font-semibold text-blue">Log in</Link> to track practiced questions, doubts and bookmarks.</p>
        )}
      </Section>
      {user && (
        <Section title="Saved filters" open={savedFilters.length > 0}>
          {savedFilters.map((f) => (
            <div key={f.id} className="flex items-center justify-between gap-2 px-2 py-1">
              <Link href={`?${f.query}`} className="truncate text-sm text-blue hover:underline">{f.name}</Link>
              <form action={deleteFilter}>
                <input type="hidden" name="id" value={f.id} /><input type="hidden" name="slug" value={course.slug} />
                <button className="text-xs text-ink-soft hover:text-red-600" aria-label={`Delete ${f.name}`}>✕</button>
              </form>
            </div>
          ))}
          {activeFilters > 0 ? (
            <form action={saveFilter} className="flex gap-2 px-2 pt-1">
              <input type="hidden" name="course_id" value={course.id} /><input type="hidden" name="slug" value={course.slug} />
              <input type="hidden" name="query" value={filterQuery} />
              <input name="name" placeholder="Name this filter" className="input py-1.5 text-xs" />
              <button className="btn-primary btn-sm">Save</button>
            </form>
          ) : <p className="px-2 text-xs text-ink-soft">Pick filters, then save them here.</p>}
        </Section>
      )}
    </div>
  );

  return (
    <div className="flex min-h-screen">
      {/* App sidebar */}
      <aside className="sticky top-0 hidden h-screen w-56 shrink-0 flex-col border-r border-line bg-card p-4 xl:flex">
        <Wordmark className="px-3" />
        <div className="mt-6 px-3">
          <p className="meta">{progLabel}</p>
          <p className="mt-1 font-semibold leading-snug">{course.name}</p>
        </div>
        <nav className="mt-5 space-y-0.5">
          <Link href={`/s/${course.slug}`} className={navLink}>Overview</Link>
          <Link href={`/s/${course.slug}/practice`} className={cn(navLink, "bg-paper text-ink")}>Practice</Link>
          <Link href={`/s/${course.slug}#years`} className={navLink}>Full papers</Link>
          <Link href={`/s/${course.slug}#unit-map`} className={navLink}>Unit map</Link>
          <Link href="/dashboard" className={navLink}>My progress</Link>
        </nav>
        <div className="mt-auto border-t border-line pt-4">
          {user ? <Link href="/account" className={navLink}>Account</Link> : (
            <Link href={`/signup?next=/s/${course.slug}/practice`} className="btn-primary btn-sm w-full">Sign up to track</Link>
          )}
        </div>
      </aside>

      {/* Filter panel (desktop) */}
      <aside className="sticky top-0 hidden h-screen w-72 shrink-0 overflow-y-auto border-r border-line bg-card lg:block">
        <div className="flex items-center justify-between px-6 pb-2 pt-6">
          <p className="font-bold">Filters</p>
          {activeFilters > 0 && <Link href="?" scroll={false} className="text-xs text-blue hover:underline">Clear ({activeFilters})</Link>}
        </div>
        {filters}
      </aside>

      <main className="min-w-0 flex-1">
        {/* Mobile top bar */}
        <div className="flex items-center justify-between border-b border-line bg-card px-4 py-3 xl:hidden">
          <Wordmark />
          <Link href={`/s/${course.slug}`} className="meta truncate pl-4 hover:text-ink">← {course.name}</Link>
        </div>

        <div className="mx-auto max-w-4xl px-4 py-6 sm:px-8">
          <details className="card mb-4 lg:hidden">
            <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-3 font-semibold">
              Filters {activeFilters > 0 && `(${activeFilters})`}<span className="text-ink-soft">›</span>
            </summary>
            <div className="border-t border-line pb-2">{filters}</div>
          </details>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-ink-soft"><span className="font-semibold text-ink">{total}</span> question{total === 1 ? "" : "s"}{activeFilters > 0 && " match"}</p>
            <div className="flex items-center gap-2">
              <div className="flex rounded-pill border border-line bg-card p-0.5 text-xs font-semibold">
                <Link scroll={false} href={withParam(sp, "view", null)} className={cn("rounded-pill px-3 py-1", view === "focus" ? "bg-ink text-paper" : "text-ink-soft")}>One at a time</Link>
                <Link scroll={false} href={withParam(sp, "view", "list")} className={cn("rounded-pill px-3 py-1", view === "list" ? "bg-ink text-paper" : "text-ink-soft")}>List</Link>
              </div>
              <Link href={`/s/${course.slug}#unit-map`} className="btn-ghost btn-sm">Unit map →</Link>
            </div>
          </div>

          {total > 0 && (
            <div className="mt-4 flex gap-1.5 overflow-x-auto pb-2">
              {list.map((x, i) => {
                const m = marks.get(x.id);
                const isCurrent = view === "focus" && i + 1 === current;
                return (
                  <Link key={x.id} scroll={false} href={view === "focus" ? withParam(sp, "q", String(i + 1)) : `#q${i + 1}`}
                    className={cn("flex h-9 min-w-9 shrink-0 items-center justify-center rounded-lg border px-2 font-mono text-xs font-semibold",
                      isCurrent ? "border-ink bg-ink text-paper"
                        : m?.has("doubt") ? "border-amber-400 bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
                        : m?.has("practiced") ? "border-blue bg-blue-50 text-blue dark:bg-blue/20"
                        : "border-line bg-card text-ink-soft hover:border-ink hover:text-ink")}>
                    {i + 1}
                  </Link>
                );
              })}
            </div>
          )}

          <div className="mt-4 space-y-4">
            {shown.map((x, i) => (
              <QuestionCard key={x.id} q={x} index={view === "focus" ? current : i + 1} large={view === "focus"}
                paper={x.exam_paper_id ? paperById.get(x.exam_paper_id) : undefined}
                unit={x.unit_id ? unitById.get(x.unit_id) : undefined}
                marks={[...(marks.get(x.id) ?? [])]} loggedIn={!!user} solution={solutions.get(x.id) ?? null} />
            ))}
            {!total && (
              <div className="card p-10 text-center">
                <p className="text-lg font-semibold">No questions match these filters.</p>
                <Link href="?" className="mt-3 inline-block text-sm text-blue hover:underline">Clear filters</Link>
              </div>
            )}
          </div>

          {view === "focus" && total > 0 && (
            <div className="mt-4 flex items-center justify-between">
              {prevHref ? <Link scroll={false} href={prevHref} className="btn-ghost">← Previous</Link> : <span />}
              <p className="hidden font-mono text-[11px] text-ink-soft sm:block">
                <kbd>A</kbd>/<kbd>D</kbd> move · <kbd>P</kbd> practiced · <kbd>B</kbd> bookmark · <kbd>S</kbd> solution
              </p>
              {nextHref ? <Link scroll={false} href={nextHref} className="btn-primary">Next →</Link> : <span />}
            </div>
          )}
          <KeyNav prevHref={prevHref} nextHref={nextHref} />
        </div>
      </main>
    </div>
  );
}
