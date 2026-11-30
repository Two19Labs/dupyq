import type { Course, ExamPaper } from "@/lib/types";

/** Shared fields for creating / editing an exam paper. */
export function PaperFields({ paper, courses, courseId }: { paper?: ExamPaper; courses: Course[]; courseId?: string }) {
  return (
    <div className="grid gap-3 sm:grid-cols-6">
      {paper && <input type="hidden" name="id" value={paper.id} />}
      <div className="sm:col-span-3">
        <label className="label">Subject</label>
        <select name="course_id" defaultValue={paper?.course_id ?? courseId ?? ""} required className="input">
          <option value="">Pick a subject…</option>
          {courses.map((c) => <option key={c.id} value={c.id}>{c.name}{c.code ? ` (${c.code})` : ""}</option>)}
        </select>
      </div>
      <div><label className="label">Year</label><input name="year" type="number" required defaultValue={paper?.year ?? new Date().getFullYear()} className="input" /></div>
      <div>
        <label className="label">Session</label>
        <select name="session" defaultValue={paper?.session ?? "Nov-Dec"} className="input">
          <option>Nov-Dec</option><option>May-June</option><option>Other</option>
        </select>
      </div>
      <div>
        <label className="label">Exam type</label>
        <select name="exam_type" defaultValue={paper?.exam_type ?? "regular"} className="input">
          <option value="regular">Regular</option><option value="supplementary">Supplementary</option><option value="other">Other</option>
        </select>
      </div>
      <div className="sm:col-span-2"><label className="label">Label (if session is unclear)</label><input name="label" defaultValue={paper?.label ?? ""} placeholder="2023-25" className="input" /></div>
      <div className="sm:col-span-2"><label className="label">Paper code on the paper</label><input name="paper_code" defaultValue={paper?.paper_code ?? ""} className="input font-mono" /></div>
      <div className="sm:col-span-2"><label className="label">Scheme</label>
        <select name="scheme" defaultValue={paper?.scheme ?? "UGCF-2022"} className="input">
          <option>UGCF-2022</option><option>CBCS</option><option>Annual</option>
        </select>
      </div>
      <div className="sm:col-span-2"><label className="label">Sr. No. of question paper</label><input name="serial_no" defaultValue={paper?.serial_no ?? ""} className="input font-mono" /></div>
      <div><label className="label">Max marks</label><input name="max_marks" type="number" defaultValue={paper?.max_marks ?? ""} className="input" /></div>
      <div><label className="label">Duration (min)</label><input name="duration_minutes" type="number" defaultValue={paper?.duration_minutes ?? ""} className="input" /></div>
      <div className="sm:col-span-6"><label className="label">Instructions</label><textarea name="instructions" rows={2} defaultValue={paper?.instructions ?? ""} placeholder="Attempt any five questions. All questions carry equal marks." className="input" /></div>
      <div className="sm:col-span-3"><label className="label">Source URL (official, if any)</label><input name="source_url" defaultValue={paper?.source_url ?? ""} className="input" /></div>
      <div className="sm:col-span-3"><label className="label">Internal notes</label><input name="notes" defaultValue={paper?.notes ?? ""} className="input" /></div>
    </div>
  );
}
