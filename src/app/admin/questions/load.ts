import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Course, ExamPaper, Topic, Unit } from "@/lib/types";

export async function loadTaxonomy() {
  const sb = await createClient();
  const [c, p, u, t] = await Promise.all([
    sb.from("courses").select("*").order("name"),
    sb.from("exam_papers").select("*"),
    sb.from("units").select("*"),
    sb.from("topics").select("*").order("name"),
  ]);
  return {
    courses: (c.data ?? []) as Course[],
    papers: (p.data ?? []) as ExamPaper[],
    units: (u.data ?? []) as Unit[],
    topics: (t.data ?? []) as Topic[],
  };
}
