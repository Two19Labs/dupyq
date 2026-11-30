import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { SetupNotice } from "@/components/SetupNotice";
import { QuestionCard } from "@/components/QuestionCard";
import { supabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth";
import { getCourse, getMarks, getSubjectBundle } from "@/lib/data";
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

export default async function PracticePage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<SP> }) {
  if (!supabaseConfigured) return (<><SiteHeader /><SetupNotice /></>);
  const { slug } = await params;
  const sp = await searchParams;
  const course = await getCourse(slug);
  if (!course) notFound();

  const [{ units, papers, questions: light }, { user }] = await Promise.all([getSubjectBundle(course.id), getSession()]);
  const sb = await createClient();

  const fUnit = listParam(sp.unit);
  const fPaper = listParam(sp.paper);
  const fType = listParam(sp.type);
  const fMarks = listParam(sp.marks);
  const fMine = listParam(sp.mine);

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

  // Counts for filter options (over all published questions of the subject)
  const count = (fn: (x: (typeof light)[number]) => boolean) => light.filter(fn).length;
  const marksValues = [...new Set(light.map((x) => x.marks).filter((m): m is number => m != null))].sort((a, b) => a - b);
  const papersWithQs = sortPapers(papers.filter((p) => light.some((x) => x.exam_paper_id === p.id)));

  const savedFilters = user
    ? ((await sb.from("saved_filters").select("id, name, query").eq("course_id", course.id).order("created_at")).data ?? [])
    : [];
  const currentQuery = new URLSearchParams(
    Object.entries(sp).flatMap(([k, v]) => (typeof v === "string" && v ? [[k, v]] : [])),
  ).toString();
  const anyFilter = currentQuery.length > 0;

  const Group = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <div>
      <p className="meta mb-2">{title}</p>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
  const Chip = ({ k, v, label, n }: { k: string; v: string; label: string; n?: number }) => (
    <Link scroll={false} href={toggleQuery(sp, k, v)} className={cn("chip", listParam(sp[k]).includes(v) && "chip-on")}>
      {label}{n != null && <span className="font-mono opacity-70">{n}</span>}
    </Link>
  );

  return (
    <>
      <SiteHeader />
      <main className="container-x py-8">
        <Link href={`/s/${course.slug}`} className="meta hover:text-ink">← {course.name}</Link>
        <h1 className="mt-2 text-3xl font-bold tracking-tight2">Practise {course.name}</h1>

        <div className="mt-6 grid gap-6 lg:grid-cols-[300px_1fr]">
          <aside className="space-y-5 lg:sticky lg:top-20 lg:self-start">
            <div className="card space-y-5 p-5">
              <div className="flex items-center justify-between">
                <p className="font-semibold">Filters</p>
                {anyFilter && <Link href="?" scroll={false} className="text-xs text-blue hover:underline">Clear all</Link>}
              </div>
              {units.length > 0 && (
                <Group title="Unit">
                  {units.map((u) => <Chip key={u.id} k="unit" v={String(u.number)} label={`Unit ${u.number}`} n={count((x) => x.unit_id === u.id)} />)}
                </Group>
              )}
              {papersWithQs.length > 0 && (
                <Group title="Year / paper">
                  {papersWithQs.map((p) => <Chip key={p.id} k="paper" v={p.id} label={paperLabel(p)} n={count((x) => x.exam_paper_id === p.id)} />)}
                </Group>
              )}
              <Group title="Type">
                {QUESTION_TYPES.filter((t) => light.some((x) => x.question_type === t.value)).map((t) => (
                  <Chip key={t.value} k="type" v={t.value} label={t.label} n={count((x) => x.question_type === t.value)} />
                ))}
              </Group>
              {marksValues.length > 0 && (
                <Group title="Marks">
                  {marksValues.map((m) => <Chip key={m} k="marks" v={String(m)} label={`${m}`} n={count((x) => x.marks === m)} />)}
                </Group>
              )}
              {user ? (
                <Group title="My progress">
                  {MINE.map((m) => <Chip key={m.value} k="mine" v={m.value} label={m.label} />)}
                </Group>
              ) : (
                <p className="rounded-xl bg-blue-50 p-3 text-xs text-ink dark:bg-blue/15">
                  <Link href="/login" className="font-semibold text-blue">Log in</Link> to track practiced questions, doubts and bookmarks, and to save these filters.
                </p>
              )}
            </div>

            {user && (
              <div className="card space-y-3 p-5">
                <p className="font-semibold">Saved filters</p>
                {savedFilters.map((f) => (
                  <div key={f.id} className="flex items-center justify-between gap-2">
                    <Link href={`?${f.query}`} className="truncate text-sm text-blue hover:underline">{f.name}</Link>
                    <form action={deleteFilter}>
                      <input type="hidden" name="id" value={f.id} />
                      <input type="hidden" name="slug" value={course.slug} />
                      <button className="text-xs text-ink-soft hover:text-red-600" aria-label={`Delete ${f.name}`}>✕</button>
                    </form>
                  </div>
                ))}
                {anyFilter && (
                  <form action={saveFilter} className="flex gap-2">
                    <input type="hidden" name="course_id" value={course.id} />
                    <input type="hidden" name="slug" value={course.slug} />
                    <input type="hidden" name="query" value={currentQuery} />
                    <input name="name" placeholder="Name this filter" className="input py-1.5 text-xs" />
                    <button className="btn-primary btn-sm">Save</button>
                  </form>
                )}
                {!savedFilters.length && !anyFilter && <p className="text-xs text-ink-soft">Pick some filters, then save them here.</p>}
              </div>
            )}
          </aside>

          <section>
            <div className="flex items-center justify-between">
              <p className="text-sm text-ink-soft"><span className="font-semibold text-ink">{list.length}</span> questions</p>
            </div>
            {list.length > 1 && (
              <div className="mt-3 flex flex-wrap gap-1">
                {list.map((x, i) => (
                  <a key={x.id} href={`#q${i + 1}`}
                    className={cn("flex h-7 min-w-7 items-center justify-center rounded-md border border-line bg-card px-1.5 font-mono text-[11px] hover:border-ink",
                      marks.get(x.id)?.has("practiced") && "border-blue bg-blue-50 text-blue dark:bg-blue/20")}>
                    {i + 1}
                  </a>
                ))}
              </div>
            )}
            <div className="mt-4 space-y-4">
              {list.map((x, i) => (
                <QuestionCard key={x.id} q={x} index={i + 1}
                  paper={x.exam_paper_id ? paperById.get(x.exam_paper_id) : undefined}
                  unit={x.unit_id ? unitById.get(x.unit_id) : undefined}
                  marks={[...(marks.get(x.id) ?? [])]} loggedIn={!!user} />
              ))}
              {!list.length && (
                <div className="card p-10 text-center">
                  <p className="text-lg font-semibold">No questions match these filters.</p>
                  <Link href="?" className="mt-3 inline-block text-sm text-blue hover:underline">Clear filters</Link>
                </div>
              )}
            </div>
          </section>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
