"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { checkFile, questionStatus, type ImportFile, type PaperFile, type SubjectFile } from "@/lib/importFormat";
import { slugify } from "@/lib/utils";

type Result = { ok: true; summary: string } | { ok: false; error: string };

export async function importFile(file: ImportFile, pdfPath: string | null): Promise<Result> {
  await requireStaff();
  const errors = checkFile(file).filter((c) => c.level === "error");
  if (errors.length) return { ok: false, error: errors.map((e) => e.text).join("; ") };
  try {
    const summary = file.kind === "subject" ? await importSubject(file) : await importPaper(file, pdfPath);
    revalidateTag("public");
    revalidatePath("/", "layout");
    return { ok: true, summary };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

async function must<T>(p: PromiseLike<{ data: T; error: { message: string } | null }>, what: string): Promise<NonNullable<T>> {
  const { data, error } = await p;
  if (error) throw new Error(`${what}: ${error.message}`);
  if (data == null) throw new Error(`${what}: nothing returned`);
  return data as NonNullable<T>;
}

async function importSubject(f: SubjectFile) {
  const sb = await createClient();
  const scheme = f.scheme ?? "UGCF-2022";
  const { data: programmes } = await sb.from("programmes").select("id, slug").in("slug", f.programmes.map((p) => p.slug));
  const progBySlug = new Map((programmes ?? []).map((p) => [p.slug as string, p.id as string]));
  const missing = f.programmes.filter((p) => !progBySlug.has(p.slug)).map((p) => p.slug);
  if (missing.length) throw new Error(`Unknown degree slug(s): ${missing.join(", ")}`);

  const slug = f.slug ?? `${f.programmes[0].slug}-${slugify(f.name)}`;
  const { data: existing } = await sb.from("courses").select("id").or(`slug.eq.${slug},and(code.eq.${f.code},scheme.eq.${scheme})`).limit(1);
  const row = { slug, code: f.code, name: f.name, category: f.category ?? null, semester: f.semester, scheme, syllabus_url: f.syllabus_url ?? null };
  const courseId = existing?.[0]?.id
    ? (await must(sb.from("courses").update(row).eq("id", existing[0].id).select("id").single(), "Update subject")).id as string
    : (await must(sb.from("courses").insert(row).select("id").single(), "Create subject")).id as string;

  for (const p of f.programmes) {
    await must(sb.from("programme_courses").upsert({ programme_id: progBySlug.get(p.slug), course_id: courseId, semester: p.semester ?? f.semester }), "Link degree");
  }

  let topicCount = 0;
  for (const u of f.units ?? []) {
    const unit = await must(sb.from("units").upsert({ course_id: courseId, number: u.number, title: u.title, description: u.description ?? null }, { onConflict: "course_id,number" }).select("id").single(), `Unit ${u.number}`);
    const { data: have } = await sb.from("topics").select("name").eq("unit_id", unit.id);
    const known = new Set((have ?? []).map((t) => (t.name as string).toLowerCase()));
    const fresh = (u.topics ?? []).filter((t) => t.trim() && !known.has(t.trim().toLowerCase())).map((name) => ({ unit_id: unit.id, name: name.trim() }));
    if (fresh.length) await must(sb.from("topics").insert(fresh), "Topics");
    topicCount += fresh.length;
  }
  return `Subject "${f.name}" saved: ${f.units?.length ?? 0} units, ${topicCount} new topics, linked to ${f.programmes.map((p) => p.slug).join(", ")}.`;
}

async function importPaper(f: PaperFile, pdfPath: string | null) {
  const sb = await createClient();
  const { data: courses } = await sb.from("courses").select("id, name").or(`code.eq.${f.subject},slug.eq.${f.subject}`).limit(2);
  if (!courses?.length) throw new Error(`No subject with code/slug "${f.subject}". Import the subject file first.`);
  if (courses.length > 1) throw new Error(`"${f.subject}" matches more than one subject; use the slug.`);
  const course = courses[0];
  const scheme = f.scheme ?? "UGCF-2022";
  const exam_type = f.exam_type ?? "regular";

  // Find the same sitting (same subject, year, session, type, scheme, label, code, serial).
  let q = sb.from("exam_papers").select("id").eq("course_id", course.id).eq("year", f.year).eq("session", f.session).eq("exam_type", exam_type).eq("scheme", scheme);
  q = f.label ? q.eq("label", f.label) : q.is("label", null);
  q = f.paper_code ? q.eq("paper_code", f.paper_code) : q.is("paper_code", null);
  q = f.serial_no ? q.eq("serial_no", f.serial_no) : q;
  const { data: found } = await q.limit(1);
  const paperRow = {
    course_id: course.id, year: f.year, session: f.session, exam_type, label: f.label ?? null, paper_code: f.paper_code ?? null, scheme,
    serial_no: f.serial_no ?? null, max_marks: f.max_marks ?? null, duration_minutes: f.duration_minutes ?? null,
    instructions: f.instructions ?? null, source_url: f.source_url ?? null, ...(pdfPath ? { pdf_path: pdfPath } : {}),
  };
  const paperId = found?.[0]?.id
    ? (await must(sb.from("exam_papers").update(paperRow).eq("id", found[0].id).select("id").single(), "Update paper")).id as string
    : (await must(sb.from("exam_papers").insert(paperRow).select("id").single(), "Create paper")).id as string;

  const [{ data: units }, { data: existingQs }] = await Promise.all([
    sb.from("units").select("id, number").eq("course_id", course.id),
    sb.from("questions").select("id, question_number").eq("exam_paper_id", paperId),
  ]);
  const unitByNo = new Map((units ?? []).map((u) => [u.number as number, u.id as string]));
  const qByNo = new Map((existingQs ?? []).map((x) => [x.question_number as string, x.id as string]));
  const { data: topicRows } = unitByNo.size
    ? await sb.from("topics").select("id, unit_id, name").in("unit_id", [...unitByNo.values()])
    : { data: [] as { id: string; unit_id: string; name: string }[] };

  let published = 0, review = 0;
  for (const [i, x] of f.questions.entries()) {
    const unitId = x.unit != null ? unitByNo.get(x.unit) ?? null : null;
    const note = x.review_note ?? (x.unit != null && !unitId ? `Unit ${x.unit} doesn't exist for this subject` : null);
    const status = note ? "review" : questionStatus(x);
    const row = {
      exam_paper_id: paperId, course_id: course.id, unit_id: unitId, question_number: x.number, sort_order: (i + 1) * 10,
      body: x.body.trim(), marks: x.marks, question_type: x.type, choice_note: x.choice_note ?? null,
      status, ai_confidence: x.confidence ?? null, review_note: status === "review" ? (note ?? "Low confidence; please check") : null,
      off_syllabus: !!x.off_syllabus,
    };
    const existingId = qByNo.get(x.number);
    const saved = existingId
      ? await must(sb.from("questions").update(row).eq("id", existingId).select("id").single(), `Q${x.number}`)
      : await must(sb.from("questions").insert(row).select("id").single(), `Q${x.number}`);
    if (status === "published") published++; else review++;

    if (unitId && x.topics?.length) {
      const ids = (topicRows ?? []).filter((t) => t.unit_id === unitId && x.topics!.some((n) => n.toLowerCase() === (t.name as string).toLowerCase())).map((t) => t.id);
      await sb.from("question_topics").delete().eq("question_id", saved.id);
      if (ids.length) await must(sb.from("question_topics").insert(ids.map((topic_id) => ({ question_id: saved.id, topic_id }))), "Question topics");
    }
  }
  const label = f.label ?? `${f.session} ${f.year}`;
  return `${course.name} · ${label}${scheme !== "UGCF-2022" ? ` (${scheme})` : ""}: ${published} published, ${review} to review${pdfPath ? ", PDF attached" : ""}.`;
}
