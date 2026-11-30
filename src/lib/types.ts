export type Role = "student" | "editor" | "admin";
export type QuestionStatus = "draft" | "review" | "published" | "archived";
export type QuestionType = "long" | "short_note" | "case" | "numerical" | "mcq" | "other";
export type Mark = "bookmark" | "doubt" | "practiced";

export interface College { id: string; slug: string; name: string; short_name: string | null; is_live: boolean }
export interface Programme { id: string; slug: string; name: string; short_name: string | null; scheme: string }
export interface Course {
  id: string; slug: string; code: string | null; name: string;
  category: string | null; semester: number | null; scheme: string; syllabus_url: string | null;
}
export interface Unit { id: string; course_id: string; number: number; title: string; description: string | null }
export interface Topic { id: string; unit_id: string; name: string }
export interface ExamPaper {
  id: string; course_id: string; year: number; session: "May-June" | "Nov-Dec" | "Other";
  exam_type: string; label: string | null; paper_code: string | null; scheme: string;
  serial_no: string | null; max_marks: number | null; duration_minutes: number | null;
  instructions: string | null; source_url: string | null; pdf_path: string | null; notes: string | null;
}
export interface Question {
  id: string; exam_paper_id: string | null; course_id: string; unit_id: string | null;
  question_number: string | null; sort_order: number; body: string; marks: number | null;
  question_type: QuestionType | null; choice_note: string | null; status: QuestionStatus;
  ai_confidence: number | null; created_at: string; updated_at: string;
  review_note?: string | null; off_syllabus?: boolean;
}
export interface Profile {
  id: string; full_name: string | null; role: Role;
  college_id: string | null; programme_id: string | null; semester: number | null;
}

// UI vocabulary: what students call things.
// programme -> "Course" (BMS, B.Com), course -> "Subject" (Fundamentals of Management)
export const QUESTION_TYPES: { value: QuestionType; label: string }[] = [
  { value: "long", label: "Long answer" },
  { value: "short_note", label: "Short note" },
  { value: "case", label: "Case study" },
  { value: "numerical", label: "Numerical" },
  { value: "mcq", label: "MCQ" },
  { value: "other", label: "Other" },
];
export const STATUSES: QuestionStatus[] = ["draft", "review", "published", "archived"];
export const CATEGORIES = ["DSC", "DSE", "GE", "SEC", "AEC", "VAC"];
export const SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8];
