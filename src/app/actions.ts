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
