export const REASON_LABEL: Record<string, string> = {
  text_error: "Question text has an error",
  wrong_tags: "Wrong unit / year / marks",
  missing_part: "Part of the question is missing",
  formatting: "Formatting broken / unreadable",
  duplicate: "Duplicate question",
  solution_incorrect: "Solution is incorrect",
  other: "Something else",
};

export function timeAgo(iso: string) {
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  const m = Math.round(s / 60); if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60); if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24); return `${d}d ago`;
}
