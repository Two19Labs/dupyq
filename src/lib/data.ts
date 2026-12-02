import "server-only";
import { unstable_cache } from "next/cache";
import { createClient } from "./supabase/server";
import { publicClient } from "./supabase/public";
import { loadBundle, type Bundle } from "./analyzer";
import type { College, Course, ExamPaper, Mark, Programme, Question, Unit } from "./types";

/**
 * Public data is the same for every visitor, so it is read with the cookie-less client and cached
 * on the server (tag "public", refreshed hourly). Crawlers hitting thousands of URLs then cost
 * Supabase almost nothing. Admin edits call revalidateTag("public"); after SQL-editor imports,
 * use "Refresh public cache" in /admin.
 */
export const PUBLIC_TAG = "public";
function cached<A extends unknown[], R>(fn: (...args: A) => Promise<R>, key: string) {
  return unstable_cache(fn, [key], { tags: [PUBLIC_TAG], revalidate: 3600 });
}

export type CatalogSubject = { course: Course; semester: number | null; questions: number; papers: number; units: number };
export type CatalogProgramme = { programme: Programme; subjects: CatalogSubject[]; semesters: number[]; questions: number };
export type CatalogCollege = { college: College; programmes: CatalogProgramme[]; questions: number; papers: number };

/** The whole browse tree with counts. Small (a handful of colleges), so one round of queries. */
export const getCatalog = cached(async () => {
  const sb = publicClient();
  const [colleges, cp, pc, programmes, courses, qs, papers, units] = await Promise.all([
    sb.from("colleges").select("*").order("is_live", { ascending: false }).order("short_name"),
    sb.from("college_programmes").select("college_id, programme_id"),
    sb.from("programme_courses").select("programme_id, course_id, semester"),
    sb.from("programmes").select("*"),
    sb.from("courses").select("*"),
    sb.from("questions").select("course_id").eq("status", "published"),
    sb.from("exam_papers").select("course_id"),
    sb.from("units").select("course_id"),
  ]);
  const tally = (rows: { course_id: string }[] | null) => {
    const m = new Map<string, number>();
    for (const r of rows ?? []) m.set(r.course_id, (m.get(r.course_id) ?? 0) + 1);
    return m;
  };
  const qBy = tally(qs.data as { course_id: string }[]);
  const pBy = tally(papers.data as { course_id: string }[]);
  const uBy = tally(units.data as { course_id: string }[]);
  const courseById = new Map(((courses.data ?? []) as Course[]).map((c) => [c.id, c]));
  const progById = new Map(((programmes.data ?? []) as Programme[]).map((p) => [p.id, p]));
  const links = (pc.data ?? []) as { programme_id: string; course_id: string; semester: number | null }[];

  const buildProgramme = (programme: Programme): CatalogProgramme => {
    const subjects = links
      .filter((l) => l.programme_id === programme.id && courseById.has(l.course_id))
      .map((l) => {
        const course = courseById.get(l.course_id)!;
        return { course, semester: l.semester ?? course.semester, questions: qBy.get(course.id) ?? 0, papers: pBy.get(course.id) ?? 0, units: uBy.get(course.id) ?? 0 };
      })
      .sort((a, b) => (a.semester ?? 9) - (b.semester ?? 9) || a.course.name.localeCompare(b.course.name));
    const semesters = [...new Set(subjects.map((s) => s.semester).filter((n): n is number => n != null))].sort((a, b) => a - b);
    return { programme, subjects, semesters, questions: subjects.reduce((n, s) => n + s.questions, 0) };
  };

  const tree: CatalogCollege[] = ((colleges.data ?? []) as College[]).map((college) => {
    const progs = ((cp.data ?? []) as { college_id: string; programme_id: string }[])
      .filter((r) => r.college_id === college.id && progById.has(r.programme_id))
      .map((r) => buildProgramme(progById.get(r.programme_id)!))
      .sort((a, b) => b.questions - a.questions || (a.programme.short_name ?? a.programme.name).localeCompare(b.programme.short_name ?? b.programme.name));
    const courseIds = new Set(progs.flatMap((p) => p.subjects.map((s) => s.course.id)));
    return {
      college, programmes: progs,
      questions: [...courseIds].reduce((n, id) => n + (qBy.get(id) ?? 0), 0),
      papers: [...courseIds].reduce((n, id) => n + (pBy.get(id) ?? 0), 0),
    };
  });
  tree.sort((a, b) => Number(b.college.is_live) - Number(a.college.is_live) || b.questions - a.questions);
  const totals = {
    questions: (qs.data ?? []).length,
    papers: (papers.data ?? []).length,
    subjects: [...courseById.values()].filter((c) => (qBy.get(c.id) ?? 0) > 0).length,
  };
  return { tree, totals };
}, "catalog");

export const getCourse = cached(async (slug: string) => {
  const { data } = await publicClient().from("courses").select("*").eq("slug", slug).maybeSingle();
  return data as Course | null;
}, "course");

/** Everything a subject page needs: units, papers, and published questions (light columns). */
export const getSubjectBundle = cached(async (courseId: string) => {
  const sb = publicClient();
  const [units, papers, questions, programmes] = await Promise.all([
    sb.from("units").select("*").eq("course_id", courseId).order("number"),
    sb.from("exam_papers").select("*").eq("course_id", courseId),
    sb.from("questions").select("id, unit_id, exam_paper_id, question_type, marks").eq("course_id", courseId).eq("status", "published"),
    sb.from("programme_courses").select("semester, programmes(*)").eq("course_id", courseId),
  ]);
  return {
    units: (units.data ?? []) as Unit[],
    papers: (papers.data ?? []) as ExamPaper[],
    questions: (questions.data ?? []) as Pick<Question, "id" | "unit_id" | "exam_paper_id" | "question_type" | "marks">[],
    programmes: ((programmes.data ?? []) as unknown as { semester: number | null; programmes: Programme }[]).filter((r) => r.programmes),
  };
}, "subject-bundle");

/** Full published question rows of one subject. */
export const getCourseQuestions = cached(async (courseId: string) => {
  const { data } = await publicClient().from("questions").select("*").eq("course_id", courseId).eq("status", "published");
  return (data ?? []) as Question[];
}, "course-questions");

/** Published solutions of one subject, by question id (empty until solutions are switched on). */
export const getCourseSolutions = cached(async (courseId: string) => {
  const { data } = await publicClient().from("solutions").select("question_id, body, questions!inner(course_id)")
    .eq("status", "published").eq("questions.course_id", courseId);
  const out: Record<string, string> = {};
  for (const r of (data ?? []) as { question_id: string; body: string }[]) out[r.question_id] = r.body;
  return out;
}, "course-solutions");

/** One paper with its subject, published questions (in order) and the subject's units. */
export const getPaper = cached(async (id: string) => {
  const sb = publicClient();
  const { data: paper } = await sb.from("exam_papers").select("*, courses(*)").eq("id", id).maybeSingle();
  if (!paper) return null;
  const p = paper as ExamPaper & { courses: Course };
  const [{ data: qs }, { data: units }] = await Promise.all([
    sb.from("questions").select("*").eq("exam_paper_id", id).eq("status", "published").order("sort_order"),
    sb.from("units").select("*").eq("course_id", p.course_id),
  ]);
  return { paper: p, questions: (qs ?? []) as Question[], units: (units ?? []) as Unit[] };
}, "paper");

/** Every exam paper plus published-question counts per paper (Paper repository). */
export const getPaperIndex = cached(async () => {
  const sb = publicClient();
  const [{ data: papers }, { data: qRows }] = await Promise.all([
    sb.from("exam_papers").select("*"),
    sb.from("questions").select("exam_paper_id").eq("status", "published"),
  ]);
  const qCount: Record<string, number> = {};
  for (const r of (qRows ?? []) as { exam_paper_id: string | null }[]) if (r.exam_paper_id) qCount[r.exam_paper_id] = (qCount[r.exam_paper_id] ?? 0) + 1;
  return { papers: (papers ?? []) as ExamPaper[], qCount };
}, "paper-index");

/** The Analyzer's public subject data (questions, papers, units, topics, solutions). User marks are added separately. */
export const getPublicBundle = cached(
  async (courseId: string): Promise<Bundle> => loadBundle(publicClient(), courseId, null),
  "analyzer-bundle",
);

/** The signed-in student's marks on these questions (never cached). */
export async function getMarks(userId: string, questionIds: string[]) {
  const map = new Map<string, Set<Mark>>();
  if (!questionIds.length) return map;
  const sb = await createClient();
  const { data } = await sb.from("user_question_marks").select("question_id, mark").eq("user_id", userId).in("question_id", questionIds);
  for (const r of (data ?? []) as { question_id: string; mark: Mark }[]) {
    if (!map.has(r.question_id)) map.set(r.question_id, new Set());
    map.get(r.question_id)!.add(r.mark);
  }
  return map;
}
