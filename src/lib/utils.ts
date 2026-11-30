import type { ExamPaper, QuestionType } from "./types";
import { QUESTION_TYPES } from "./types";

export function cn(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}

/** "Nov-Dec 2025", or the source label ("2023-25") when the session is unclear. */
export function paperLabel(p: Pick<ExamPaper, "year" | "session" | "label">) {
  if (p.session === "Other") return p.label ?? String(p.year);
  return `${p.session} ${p.year}`;
}

/** Newest first: year, then Nov-Dec after May-June. */
export function paperSortKey(p: Pick<ExamPaper, "year" | "session">) {
  return p.year * 10 + (p.session === "Nov-Dec" ? 2 : p.session === "May-June" ? 1 : 0);
}
export function sortPapers<T extends Pick<ExamPaper, "year" | "session">>(papers: T[]) {
  return [...papers].sort((a, b) => paperSortKey(b) - paperSortKey(a));
}

export function typeLabel(t: QuestionType | null) {
  return QUESTION_TYPES.find((x) => x.value === t)?.label ?? "Question";
}

export function slugify(s: string) {
  return s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

/** Read a comma list from search params. */
export function listParam(v: string | string[] | undefined): string[] {
  const s = Array.isArray(v) ? v[0] : v;
  return s ? s.split(",").filter(Boolean) : [];
}

/** Build a query string with one value toggled in a comma list. */
export function toggleQuery(current: Record<string, string | string[] | undefined>, key: string, value: string) {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(current)) {
    const s = Array.isArray(v) ? v[0] : v;
    if (s) params.set(k, s);
  }
  const list = listParam(current[key]);
  const next = list.includes(value) ? list.filter((x) => x !== value) : [...list, value];
  if (next.length) params.set(key, next.join(","));
  else params.delete(key);
  const q = params.toString();
  return q ? `?${q}` : "?";
}
