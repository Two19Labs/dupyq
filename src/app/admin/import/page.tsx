import { ImportClient } from "./ImportClient";

export const metadata = { title: "Import" };

export default function ImportPage() {
  return (
    <div>
      <h1 className="text-2xl font-extrabold tracking-tight2">Import</h1>
      <p className="mt-1 max-w-2xl text-sm text-ink-soft">
        Load subject files (units and topics) and paper files (every question with its marks, unit and type) together with the paper PDFs.
        Nothing here reads PDFs: the files are written by reading each paper first. Confident questions go live; the rest wait in Review.
      </p>
      <details className="card mt-4 p-4 text-xs">
        <summary className="cursor-pointer font-bold">File format</summary>
        <pre className="mt-3 overflow-x-auto whitespace-pre-wrap font-mono leading-5 text-ink-soft">{`Subject: { "kind": "subject", "code": "2922061101", "name": "Fundamentals of Management",
  "semester": 1, "category": "DSC", "programmes": [{ "slug": "bms" }],
  "units": [{ "number": 1, "title": "Introduction to Management", "topics": ["Functions of management"] }] }

Paper: { "kind": "paper", "subject": "2922061101", "year": 2025, "session": "Nov-Dec",
  "scheme": "UGCF-2022" | "CBCS", "paper_code": "…", "max_marks": 90, "duration_minutes": 180,
  "pdf": "bms-sem1-fom-2025-nov-dec.pdf",
  "questions": [{ "number": "1(a)", "marks": 9, "type": "long", "unit": 1, "topics": ["…"],
    "body": "…", "choice_note": null, "confidence": 0.95, "review_note": null, "off_syllabus": false }] }`}</pre>
      </details>
      <div className="mt-6"><ImportClient /></div>
    </div>
  );
}
