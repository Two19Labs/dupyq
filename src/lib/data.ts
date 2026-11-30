import "server-only";
import { createClient } from "./supabase/server";
import type { College, Course, ExamPaper, Mark, Programme, Question, Unit } from "./types";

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
