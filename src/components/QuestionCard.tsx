import Link from "next/link";
import { Markdown } from "./Markdown";
import { MarkButtons } from "./MarkButtons";
import { ReportButton } from "./ReportButton";
import { SolutionSlot } from "./SolutionSlot";
import type { ExamPaper, Mark, Question, Unit } from "@/lib/types";
import { paperLabel, typeLabel } from "@/lib/utils";

export function QuestionCard({ q, paper, unit, marks, loggedIn, index, showPaperLink = true, solution, large = false }: {
  q: Question; paper?: ExamPaper; unit?: Unit; marks: Mark[]; loggedIn: boolean; index?: number;
  showPaperLink?: boolean; solution?: string | null; large?: boolean;
}) {
  return (
    <article id={index != null ? `q${index}` : undefined} className="card scroll-mt-24 overflow-visible">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3 sm:px-6">
        <div className="flex flex-wrap items-center gap-1.5">
          {paper && <span className="rounded-md bg-ink px-2 py-0.5 font-mono text-[11px] font-semibold text-paper">{paperLabel(paper)}</span>}
          <span className="rounded-md border border-line px-2 py-0.5 font-mono text-[11px] text-ink">
            {unit ? <>Unit {unit.number} <span className="text-ink-soft">› {unit.title}</span></> : "Untagged"}
          </span>
          {q.marks != null && <span className="rounded-md bg-blue-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-blue dark:bg-blue/25 dark:text-blue-200">{q.marks} marks</span>}
          <span className="rounded-md border border-line px-2 py-0.5 font-mono text-[11px] text-ink-soft">{typeLabel(q.question_type)}</span>
        </div>
        <div className="flex items-center gap-4">
          {q.question_number && <span className="font-mono text-xs text-ink-soft">Q{q.question_number}</span>}
          <ReportButton questionId={q.id} hasSolution={!!solution} />
        </div>
      </header>
      <div className="px-5 py-5 sm:px-6">
        <Markdown className={large ? "text-[18px]" : undefined}>{q.body}</Markdown>
        {q.choice_note && <p className="mt-3 font-serif text-base italic text-ink-soft">{q.choice_note}</p>}
      </div>
      <div className="space-y-4 px-5 pb-5 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <MarkButtons questionId={q.id} initial={marks} loggedIn={loggedIn} />
          {showPaperLink && paper && (
            <Link href={`/paper/${paper.id}#${q.id}`} className="meta hover:text-blue">Full paper →</Link>
          )}
        </div>
        <SolutionSlot solution={solution} />
      </div>
    </article>
  );
}
