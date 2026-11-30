import "server-only";
import { createClient } from "./supabase/server";
import type { College, Course, ExamPaper, Mark, Programme, Question, Unit } from "./types";

export type CatalogSubject = { course: Course; semester: number | null; questions: number; papers: number; units: number };
export type CatalogProgramme = { programme: Programme; subjects: CatalogSubject[]; semesters: number[]; questions: number };
export type CatalogCollege = { college: College; programmes: CatalogProgramme[]; questions: number; papers: number };

/** The whole browse tree with counts. Small (a handful of colleges), so one round of queries. */
export async function getCatalog() {
  const sb = await createClient();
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
}

export async function getColleges() {
  const sb = await createClient();
  const { data } = await sb.from("colleges").select("*").order("is_live", { ascending: false }).order("short_name");
  return (data ?? []) as College[];
}

export async function getCollege(slug: string) {
  const sb = await createClient();
  const { data } = await sb.from("colleges").select("*").eq("slug", slug).maybeSingle();
  return data as College | null;
}

export async function getProgrammesForCollege(collegeId: string) {
  const sb = await createClient();
  const { data } = await sb.from("college_programmes").select("programmes(*)").eq("college_id", collegeId);
  return ((data ?? []) as unknown as { programmes: Programme }[]).map((r) => r.programmes).filter(Boolean);
}

export async function getProgramme(slug: string) {
  const sb = await createClient();
  const { data } = await sb.from("programmes").select("*").eq("slug", slug).maybeSingle();
  return data as Programme | null;
}

/** Subjects of a programme with their semester and published question counts. */
export async function getProgrammeSubjects(programmeId: string) {
  const sb = await createClient();
  const { data } = await sb
    .from("programme_courses")
    .select("semester, courses(*)")
    .eq("programme_id", programmeId);
  const rows = ((data ?? []) as unknown as { semester: number | null; courses: Course }[]).filter((r) => r.courses);
  const ids = rows.map((r) => r.courses.id);
  const counts = await countPublished(ids);
  return rows.map((r) => ({
    course: r.courses,
    semester: r.semester ?? r.courses.semester,
    questions: counts.get(r.courses.id) ?? 0,
  }));
}

export async function countPublished(courseIds: string[]) {
  const map = new Map<string, number>();
  if (!courseIds.length) return map;
  const sb = await createClient();
  const { data } = await sb.from("questions").select("course_id").eq("status", "published").in("course_id", courseIds);
  for (const r of (data ?? []) as { course_id: string }[]) map.set(r.course_id, (map.get(r.course_id) ?? 0) + 1);
  return map;
}

export async function getCourse(slug: string) {
  const sb = await createClient();
  const { data } = await sb.from("courses").select("*").eq("slug", slug).maybeSingle();
  return data as Course | null;
}

/** Everything a subject page needs: units, papers, and published questions (light columns). */
export async function getSubjectBundle(courseId: string) {
  const sb = await createClient();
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
}

/** Published solutions by question id (empty until solutions are switched on). */
export async function getSolutions(questionIds: string[]) {
  const map = new Map<string, string>();
  if (!questionIds.length) return map;
  const sb = await createClient();
  const { data } = await sb.from("solutions").select("question_id, body").eq("status", "published").in("question_id", questionIds);
  for (const r of (data ?? []) as { question_id: string; body: string }[]) map.set(r.question_id, r.body);
  return map;
}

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
