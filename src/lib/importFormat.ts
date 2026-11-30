// The files the CMS Import page accepts. Claude (or the team) writes these after reading each PDF;
// the site never parses PDFs itself. See content/README.md for examples.

export type SubjectFile = {
  kind: "subject";
  code: string;                    // UGCF paper code, e.g. "2922061101"
  name: string;
  slug?: string;                   // defaults to "<programme>-<slugified name>"
  category?: "DSC" | "DSE" | "GE" | "SEC" | "AEC" | "VAC" | null;
  semester: number;
  scheme?: string;                 // default "UGCF-2022"
  syllabus_url?: string | null;
  programmes: { slug: string; semester?: number }[];   // e.g. [{ slug: "bms" }]
  units: { number: number; title: string; description?: string | null; topics?: string[] }[];
};

export type QuestionFile = {
  number: string;                  // "1(a)"
  marks: number | null;            // marks printed for this question / part
  type: "long" | "short_note" | "case" | "numerical" | "mcq" | "other";
  unit?: number | null;            // unit number of the subject; null when it doesn't fit
  topics?: string[];
  body: string;                    // markdown + $LaTeX$
  choice_note?: string | null;     // "Attempt any two"
  confidence?: number;             // 0..1, how sure the unit/text are
  review_note?: string | null;     // set => goes to Review with this reason
  off_syllabus?: boolean;          // old CBCS question not in today's syllabus
};

export type PaperFile = {
  kind: "paper";
  subject: string;                 // subject code (or slug) of the CURRENT course it belongs to
  year: number;
  session: "May-June" | "Nov-Dec" | "Other";
  exam_type?: "regular" | "supplementary" | "other";
  label?: string | null;
  paper_code?: string | null;      // code printed on this paper (CBCS papers differ)
  scheme?: string;                 // "UGCF-2022" (NEP) or "CBCS"
  serial_no?: string | null;
  max_marks?: number | null;
  duration_minutes?: number | null;
  instructions?: string | null;
  source_url?: string | null;
  pdf?: string | null;             // file name of the PDF uploaded alongside
  questions: QuestionFile[];
};

export type ImportFile = SubjectFile | PaperFile;
export type Check = { level: "error" | "warn"; text: string };

export const CONFIDENT = 0.8;
const TYPES = ["long", "short_note", "case", "numerical", "mcq", "other"];

export function questionStatus(q: QuestionFile) {
  const sure = (q.confidence ?? 1) >= CONFIDENT && !q.review_note && q.marks != null && (q.unit != null || q.off_syllabus);
  return sure ? "published" : "review";
}

export function checkFile(f: ImportFile): Check[] {
  const out: Check[] = [];
  const err = (text: string) => out.push({ level: "error", text });
  const warn = (text: string) => out.push({ level: "warn", text });
  if (!f || (f.kind !== "subject" && f.kind !== "paper")) { err('"kind" must be "subject" or "paper"'); return out; }

  if (f.kind === "subject") {
    if (!f.code) err("Subject code is missing");
    if (!f.name) err("Subject name is missing");
    if (!(f.semester >= 1 && f.semester <= 8)) err("Semester must be 1–8");
    if (!f.programmes?.length) err("Link at least one degree (programmes)");
    if (!f.units?.length) warn("No units given");
    const nums = (f.units ?? []).map((u) => u.number);
    if (new Set(nums).size !== nums.length) err("Duplicate unit numbers");
    return out;
  }

  if (!f.subject) err("Paper has no subject");
  if (!(f.year >= 2000 && f.year <= 2100)) err("Year looks wrong");
  if (!["May-June", "Nov-Dec", "Other"].includes(f.session)) err("Session must be May-June, Nov-Dec or Other");
  if (!f.questions?.length) err("No questions");
  const seen = new Set<string>();
  for (const q of f.questions ?? []) {
    const id = `Q${q.number || "?"}`;
    if (!q.number) err("A question has no number");
    if (seen.has(q.number)) err(`${id} appears twice`);
    seen.add(q.number);
    if (!q.body?.trim()) err(`${id} has no text`);
    if (q.marks == null) warn(`${id} has no marks`);
    if (!TYPES.includes(q.type)) err(`${id} has an unknown type "${q.type}"`);
    if (q.unit == null && !q.off_syllabus) warn(`${id} has no unit (goes to Review)`);
  }
  const total = (f.questions ?? []).reduce((n, q) => n + (q.marks ?? 0), 0);
  if (f.max_marks && total < f.max_marks) warn(`Question marks add up to ${total}, below the paper's ${f.max_marks}`);
  return out;
}
