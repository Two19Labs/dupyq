import Link from "next/link";
import { Markdown } from "./Markdown";
import { MarkButtons } from "./MarkButtons";
import { ReportButton } from "./ReportButton";
import { SolutionSlot } from "./SolutionSlot";
import type { ExamPaper, Mark, Question, Unit } from "@/lib/types";
import { paperLabel, typeLabel } from "@/lib/utils";

export function QuestionCard({ q, paper, unit, subject, marks, loggedIn, index, showPaperLink = true, solution, large = false }: {
  q: Question; paper?: ExamPaper; unit?: Unit; subject?: string; marks: Mark[]; loggedIn: boolean; index?: number;
  showPaperLink?: boolean; solution?: string | null; large?: boolean;
}) {
  return (
    <article id={index != null ? `q${index}` : undefined} className="card scroll-mt-24 overflow-visible">
      <header className="flex flex-wrap items-start justify-between gap-2 px-5 pt-4 sm:px-6">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          {subject && <span className="pill-grey max-w-[260px] truncate">{subject}</span>}
          {paper && <span className="pill-blue">{paperLabel(paper)}{paper.scheme !== "UGCF-2022" ? " · old" : ""}</span>}
          <span className={unit ? "pill-grey" : "pill-amber"}>
            {unit ? <>Unit {unit.number} <span className="font-medium text-ink-faint">· {unit.title}</span></> : "No unit yet"}
          </span>
          {q.marks != null && <span className="pill-green">{q.marks} marks</span>}
          <span className="pill-grey">{typeLabel(q.question_type)}</span>
        </div>
        <div className="flex items-center gap-4">
          {q.question_number && <span className="font-mono text-xs font-semibold text-ink-soft">Q{q.question_number}</span>}
          <ReportButton questionId={q.id} hasSolution={!!solution} />
        </div>
      </header>
      <div className="px-5 py-4 sm:px-6">
        <Markdown className={large ? "text-[18px]" : undefined}>{q.body}</Markdown>
        {q.choice_note && <p className="mt-3 text-sm italic text-ink-soft">{q.choice_note}</p>}
      </div>
      <div className="space-y-3 border-t border-line px-5 py-3 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <MarkButtons questionId={q.id} initial={marks} loggedIn={loggedIn} />
          {showPaperLink && paper && (
            <Link href={`/paper/${paper.id}#${q.id}`} className="text-xs font-semibold text-blue hover:underline">Full paper →</Link>
          )}
        </div>
        <SolutionSlot solution={solution} />
      </div>
    </article>
  );
}
