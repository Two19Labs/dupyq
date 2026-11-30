"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Mark } from "@/lib/types";

const MARKS: Mark[] = ["bookmark", "doubt", "practiced"];

async function userOrNull() {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  return { sb, user };
}

/** Toggle a bookmark / doubt / practiced mark. Returns the new state. */
export async function toggleMark(questionId: string, mark: Mark, on: boolean) {
  if (!MARKS.includes(mark)) throw new Error("Bad mark");
  const { sb, user } = await userOrNull();
  if (!user) return { ok: false as const, reason: "login" };
  if (on) {
    const { error } = await sb.from("user_question_marks").upsert({ user_id: user.id, question_id: questionId, mark });
    if (error) return { ok: false as const, reason: error.message };
  } else {
    const { error } = await sb.from("user_question_marks").delete()
      .eq("user_id", user.id).eq("question_id", questionId).eq("mark", mark);
    if (error) return { ok: false as const, reason: error.message };
  }
  revalidatePath("/dashboard");
  return { ok: true as const };
}

const REPORT_REASONS = ["text_error", "wrong_tags", "missing_part", "formatting", "duplicate", "solution_incorrect", "other"] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

/** Anyone can report a question; the database snapshots the text, sets status and throttles. */
export async function reportQuestion(input: { questionId: string; reason: ReportReason; details: string; website?: string }) {
  if (input.website) return { ok: true as const }; // honeypot: bots fill hidden fields
  if (!REPORT_REASONS.includes(input.reason)) return { ok: false as const, error: "Pick what's wrong." };
  const details = input.details.trim().slice(0, 1000);
  if (input.reason === "other" && details.length < 5) return { ok: false as const, error: "Tell us a little about the problem." };
  const sb = await createClient();
  const { error } = await sb.from("question_reports").insert({ question_id: input.questionId, reason: input.reason, details: details || null });
  if (error) {
    if (error.code === "23505") return { ok: false as const, error: "You've already reported this question. We're on it." };
    return { ok: false as const, error: error.message.includes("Too many") ? "This question has a lot of reports already. We're on it." : "Couldn't send the report. Try again." };
  }
  revalidatePath("/admin", "layout");
  return { ok: true as const };
}

export async function saveFilter(formData: FormData) {
  const { sb, user } = await userOrNull();
  if (!user) redirect("/login");
  const courseId = String(formData.get("course_id"));
  const slug = String(formData.get("slug"));
  const query = String(formData.get("query") ?? "");
  const name = String(formData.get("name") ?? "").trim() || "My filter";
  await sb.from("saved_filters").insert({ user_id: user.id, course_id: courseId, name, query });
  revalidatePath(`/s/${slug}/practice`);
  revalidatePath("/dashboard");
}

export async function deleteFilter(formData: FormData) {
  const { sb, user } = await userOrNull();
  if (!user) redirect("/login");
  await sb.from("saved_filters").delete().eq("id", String(formData.get("id"))).eq("user_id", user.id);
  revalidatePath("/dashboard");
  const slug = formData.get("slug");
  if (slug) revalidatePath(`/s/${slug}/practice`);
}
