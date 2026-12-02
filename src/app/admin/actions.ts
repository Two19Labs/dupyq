"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { STATUSES, type QuestionStatus } from "@/lib/types";
import { slugify } from "@/lib/utils";

const s = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" && v.trim() !== "" ? v.trim() : null;
};
const n = (f: FormData, k: string) => {
  const v = s(f, k);
  return v == null || isNaN(Number(v)) ? null : Number(v);
};

async function db() {
  await requireStaff();
  return createClient();
}

function fail(message: string): never {
  throw new Error(message);
}

/** Public pages read cached data (lib/data.ts, tag "public"): clear it along with the rendered pages. */
function refreshAll() {
  revalidateTag("public");
  revalidatePath("/", "layout");
}

/** For content loaded through the Supabase SQL editor, which the site cannot see happen. */
export async function refreshPublicCache() {
  await requireStaff();
  refreshAll();
  redirect("/admin?refreshed=1");
}

// ---------------------------------------------------------------- colleges & courses (programmes)
export async function saveCollege(f: FormData) {
  const sb = await db();
  const id = s(f, "id");
  const name = s(f, "name") ?? fail("Name is required");
  const row = { name, short_name: s(f, "short_name"), slug: s(f, "slug") ?? slugify(s(f, "short_name") ?? name), is_live: f.get("is_live") === "on" };
  const { error } = id ? await sb.from("colleges").update(row).eq("id", id) : await sb.from("colleges").insert(row);
  if (error) fail(error.message);
  refreshAll();
}

export async function saveProgramme(f: FormData) {
  const sb = await db();
  const id = s(f, "id");
  const name = s(f, "name") ?? fail("Name is required");
  const row = { name, short_name: s(f, "short_name"), slug: s(f, "slug") ?? slugify(s(f, "short_name") ?? name), scheme: s(f, "scheme") ?? "UGCF-2022" };
  const { error } = id ? await sb.from("programmes").update(row).eq("id", id) : await sb.from("programmes").insert(row);
  if (error) fail(error.message);
  refreshAll();
}

export async function toggleCollegeProgramme(f: FormData) {
  const sb = await db();
  const college_id = s(f, "college_id")!, programme_id = s(f, "programme_id")!;
  if (f.get("linked") === "1") await sb.from("college_programmes").delete().eq("college_id", college_id).eq("programme_id", programme_id);
  else await sb.from("college_programmes").insert({ college_id, programme_id });
  refreshAll();
}

// ---------------------------------------------------------------- subjects (courses table)
export async function saveSubject(f: FormData) {
  const sb = await db();
  const id = s(f, "id");
  const name = s(f, "name") ?? fail("Name is required");
  const row = {
    name, code: s(f, "code"), category: s(f, "category"), semester: n(f, "semester"),
    scheme: s(f, "scheme") ?? "UGCF-2022", syllabus_url: s(f, "syllabus_url"),
    slug: s(f, "slug") ?? slugify(`${s(f, "slug_prefix") ?? ""} ${name}`),
  };
  if (id) {
    const { error } = await sb.from("courses").update(row).eq("id", id);
    if (error) fail(error.message);
  } else {
    const { data, error } = await sb.from("courses").insert(row).select("id").single();
    if (error) fail(error.message);
    const programme_id = s(f, "programme_id");
    if (programme_id) await sb.from("programme_courses").insert({ programme_id, course_id: data.id, semester: row.semester });
    refreshAll();
    redirect(`/admin/subjects/${data.id}`);
  }
  refreshAll();
}

export async function deleteSubject(f: FormData) {
  const sb = await db();
  const { error } = await sb.from("courses").delete().eq("id", s(f, "id")!);
  if (error) fail(error.message);
  refreshAll();
  redirect("/admin/subjects");
}

export async function linkSubjectProgramme(f: FormData) {
  const sb = await db();
  const course_id = s(f, "course_id")!, programme_id = s(f, "programme_id") ?? fail("Pick a course");
  const { error } = await sb.from("programme_courses").upsert({ programme_id, course_id, semester: n(f, "semester") });
  if (error) fail(error.message);
  refreshAll();
}

export async function unlinkSubjectProgramme(f: FormData) {
  const sb = await db();
  await sb.from("programme_courses").delete().eq("course_id", s(f, "course_id")!).eq("programme_id", s(f, "programme_id")!);
  refreshAll();
}

// ---------------------------------------------------------------- units & topics
export async function saveUnit(f: FormData) {
  const sb = await db();
  const id = s(f, "id");
  const row = {
    course_id: s(f, "course_id")!, number: n(f, "number") ?? fail("Unit number is required"),
    title: s(f, "title") ?? fail("Title is required"), description: s(f, "description"),
  };
  const { error } = id ? await sb.from("units").update(row).eq("id", id) : await sb.from("units").insert(row);
  if (error) fail(error.message);
  refreshAll();
}

export async function deleteUnit(f: FormData) {
  const sb = await db();
  await sb.from("units").delete().eq("id", s(f, "id")!);
  refreshAll();
}

export async function addTopic(f: FormData) {
  const sb = await db();
  const name = s(f, "name");
  if (!name) return;
  await sb.from("topics").insert({ unit_id: s(f, "unit_id")!, name });
  refreshAll();
}

export async function deleteTopic(f: FormData) {
  const sb = await db();
  await sb.from("topics").delete().eq("id", s(f, "id")!);
  refreshAll();
}

// ---------------------------------------------------------------- exam papers
export async function savePaper(f: FormData) {
  const sb = await db();
  const id = s(f, "id");
  const row = {
    course_id: s(f, "course_id") ?? fail("Subject is required"),
    year: n(f, "year") ?? fail("Year is required"),
    session: s(f, "session") ?? "Nov-Dec",
    exam_type: s(f, "exam_type") ?? "regular",
    label: s(f, "label"), paper_code: s(f, "paper_code"), scheme: s(f, "scheme") ?? "UGCF-2022",
    serial_no: s(f, "serial_no"), max_marks: n(f, "max_marks"), duration_minutes: n(f, "duration_minutes"),
    instructions: s(f, "instructions"), source_url: s(f, "source_url"), notes: s(f, "notes"),
  };
  if (id) {
    const { error } = await sb.from("exam_papers").update(row).eq("id", id);
    if (error) fail(error.message);
    refreshAll();
  } else {
    const { data, error } = await sb.from("exam_papers").insert(row).select("id").single();
    if (error) fail(error.message);
    refreshAll();
    redirect(`/admin/papers/${data.id}`);
  }
}

export async function deletePaper(f: FormData) {
  const sb = await db();
  const id = s(f, "id")!;
  if (f.get("with_questions") === "on") await sb.from("questions").delete().eq("exam_paper_id", id);
  const { error } = await sb.from("exam_papers").delete().eq("id", id);
  if (error) fail(error.message);
  refreshAll();
  redirect("/admin/papers");
}

// ---------------------------------------------------------------- questions
export type QuestionInput = {
  id?: string; course_id: string; exam_paper_id: string | null; unit_id: string | null;
  question_number: string | null; sort_order: number; body: string; marks: number | null;
  question_type: string | null; choice_note: string | null; status: QuestionStatus; topic_ids: string[];
};

export async function saveQuestion(input: QuestionInput, then: "stay" | "next" | "back") {
  const sb = await db();
  if (!input.body.trim()) return { ok: false as const, error: "Question text is required" };
  if (!input.course_id) return { ok: false as const, error: "Subject is required" };
  if (input.status === "published" && !input.unit_id) {
    const { data: cur } = input.id ? await sb.from("questions").select("off_syllabus").eq("id", input.id).single() : { data: null };
    if (!cur?.off_syllabus) return { ok: false as const, error: "Tag a unit before publishing" };
  }
  const { id, topic_ids, ...fields } = input;
  const row = { ...fields, ...(input.status === "published" ? { review_note: null } : {}) };
  let qid = id;
  if (id) {
    const { error } = await sb.from("questions").update(row).eq("id", id);
    if (error) return { ok: false as const, error: error.message };
  } else {
    const { data, error } = await sb.from("questions").insert(row).select("id").single();
    if (error) return { ok: false as const, error: error.message };
    qid = data.id;
  }
  await sb.from("question_topics").delete().eq("question_id", qid!);
  if (topic_ids.length) await sb.from("question_topics").insert(topic_ids.map((topic_id) => ({ question_id: qid!, topic_id })));
  refreshAll();
  if (then === "next") redirect(`/admin/questions/new?paper=${row.exam_paper_id ?? ""}&course=${row.course_id}&order=${row.sort_order + 10}`);
  if (then === "back") redirect(row.exam_paper_id ? `/admin/papers/${row.exam_paper_id}` : "/admin/questions");
  return { ok: true as const, id: qid };
}

export async function deleteQuestion(f: FormData) {
  const sb = await db();
  const back = s(f, "back") ?? "/admin/questions";
  await sb.from("questions").delete().eq("id", s(f, "id")!);
  refreshAll();
  redirect(back);
}

// ---------------------------------------------------------------- reports
async function staffId() {
  const { user } = await requireStaff();
  return user!.id;
}

/** Mark one report resolved or dismissed. */
export async function closeReport(f: FormData) {
  const sb = await db();
  const uid = await staffId();
  const status = s(f, "status") === "dismissed" ? "dismissed" : "resolved";
  const { error } = await sb.from("question_reports").update({
    status, resolution_note: s(f, "note"), resolved_by: uid, resolved_at: new Date().toISOString(),
  }).eq("id", s(f, "id")!);
  if (error) fail(error.message);
  refreshAll();
}

/** Pull a reported question off the student site while it gets fixed. */
export async function takeDownQuestion(f: FormData) {
  const sb = await db();
  const { error } = await sb.from("questions").update({ status: "review" }).eq("id", s(f, "question_id")!);
  if (error) fail(error.message);
  refreshAll();
}

/** After fixing: resolve every open report on the question and publish it again. */
export async function resolveAllAndPublish(f: FormData) {
  const sb = await db();
  const uid = await staffId();
  const qid = s(f, "question_id")!;
  const { data: q } = await sb.from("questions").select("unit_id, off_syllabus").eq("id", qid).single();
  if (!q?.unit_id && !q?.off_syllabus) fail("Tag a unit before publishing");
  const { error: e1 } = await sb.from("question_reports").update({
    status: "resolved", resolution_note: s(f, "note"), resolved_by: uid, resolved_at: new Date().toISOString(),
  }).eq("question_id", qid).eq("status", "open");
  if (e1) fail(e1.message);
  const { error: e2 } = await sb.from("questions").update({ status: "published", review_note: null }).eq("id", qid);
  if (e2) fail(e2.message);
  refreshAll();
}

export async function bulkQuestions(ids: string[], action: "delete" | "status" | "unit", value?: string) {
  const sb = await db();
  if (!ids.length) return { ok: false as const, error: "Select some questions" };
  let error;
  if (action === "delete") ({ error } = await sb.from("questions").delete().in("id", ids));
  if (action === "status") {
    if (!STATUSES.includes(value as QuestionStatus)) return { ok: false as const, error: "Bad status" };
    if (value === "published") {
      const { data } = await sb.from("questions").select("id").in("id", ids).is("unit_id", null).eq("off_syllabus", false);
      if (data?.length) return { ok: false as const, error: `${data.length} selected question(s) have no unit. Tag them first.` };
    }
    ({ error } = await sb.from("questions").update({ status: value, ...(value === "published" ? { review_note: null } : {}) }).in("id", ids));
  }
  if (action === "unit") ({ error } = await sb.from("questions").update({ unit_id: value || null }).in("id", ids));
  if (error) return { ok: false as const, error: error.message };
  refreshAll();
  return { ok: true as const };
}
