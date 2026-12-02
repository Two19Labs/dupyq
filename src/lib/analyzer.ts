import type { SupabaseClient } from "@supabase/supabase-js";
import type { ExamPaper, Mark, Question, Topic, Unit } from "./types";

/** Catalog shape the Analyzer's subject picker needs (college → degree → semester → subject). */
export type CatSubject = { id: string; slug: string; name: string; semester: number | null; questions: number };
export type CatProgramme = { slug: string; name: string; semesters: number[]; subjects: CatSubject[] };
export type CatCollege = { slug: string; name: string; programmes: CatProgramme[] };

export type SavedFilter = { id: string; name: string; query: string };

/** Everything the Analyzer needs for one subject. Loaded once, then all filtering happens in the browser. */
export type Bundle = {
  questions: Question[];
  papers: ExamPaper[];
  units: Unit[];
  topics: Topic[];
  qTopics: Record<string, string[]>;
  solutions: Record<string, string>;
  marks: Record<string, Mark[]>;
  saved: SavedFilter[];
};

/** The signed-in student's marks and saved filters for one subject (never cached). */
export async function loadMine(sb: SupabaseClient, courseId: string, userId: string): Promise<Pick<Bundle, "marks" | "saved">> {
  const [m, f] = await Promise.all([
    sb.from("user_question_marks").select("question_id, mark, questions!inner(course_id)").eq("user_id", userId).eq("questions.course_id", courseId),
    sb.from("saved_filters").select("id, name, query").eq("course_id", courseId).order("created_at"),
  ]);
  const marks: Record<string, Mark[]> = {};
  for (const r of (m.data ?? []) as { question_id: string; mark: Mark }[]) (marks[r.question_id] ??= []).push(r.mark);
  return { marks, saved: (f.data ?? []) as SavedFilter[] };
}

/** One round of parallel queries. Works with the server or the browser Supabase client (RLS applies either way). */
export async function loadBundle(sb: SupabaseClient, courseId: string, userId: string | null): Promise<Bundle> {
  const [q, p, u, t, qt, s, mine] = await Promise.all([
    sb.from("questions").select("*").eq("status", "published").eq("course_id", courseId),
    sb.from("exam_papers").select("*").eq("course_id", courseId),
    sb.from("units").select("*").eq("course_id", courseId).order("number"),
    sb.from("topics").select("id, unit_id, name, units!inner(course_id)").eq("units.course_id", courseId),
    sb.from("question_topics").select("question_id, topic_id, questions!inner(course_id)").eq("questions.course_id", courseId),
    sb.from("solutions").select("question_id, body, questions!inner(course_id)").eq("status", "published").eq("questions.course_id", courseId),
    userId ? loadMine(sb, courseId, userId) : Promise.resolve({ marks: {}, saved: [] }),
  ]);

  const qTopics: Record<string, string[]> = {};
  for (const r of (qt.data ?? []) as { question_id: string; topic_id: string }[]) (qTopics[r.question_id] ??= []).push(r.topic_id);
  const solutions: Record<string, string> = {};
  for (const r of (s.data ?? []) as { question_id: string; body: string }[]) solutions[r.question_id] = r.body;

  return {
    questions: (q.data ?? []) as Question[],
    papers: (p.data ?? []) as ExamPaper[],
    units: (u.data ?? []) as Unit[],
    topics: ((t.data ?? []) as Topic[]).map(({ id, unit_id, name }) => ({ id, unit_id, name })).sort((a, b) => a.name.localeCompare(b.name)),
    qTopics, solutions, ...mine,
  };
}
