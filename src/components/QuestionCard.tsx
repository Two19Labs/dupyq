import Link from "next/link";
import { Markdown } from "./Markdown";
import { MarkButtons } from "./MarkButtons";
import type { ExamPaper, Mark, Question, Unit } from "@/lib/types";
import { paperLabel, typeLabel } from "@/lib/utils";

export function QuestionCard({ q, paper, unit, marks, loggedIn, index, showPaperLink = true }: {
  q: Question; paper?: ExamPaper; unit?: Unit; marks: Mark[]; loggedIn: boolean; index?: number; showPaperLink?: boolean;
}) {
  const meta = [
    paper && paperLabel(paper),
    unit ? `Unit ${unit.number}` : "Untagged",
    q.marks != null && `${q.marks} marks`,
    typeLabel(q.question_type),
  ].filter(Boolean);

  return (
    <article id={index != null ? `q${index}` : undefined} className="card scroll-mt-24 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="tag">{meta.join(" · ")}</p>
        {q.question_number && <span className="font-mono text-xs text-ink-soft">Q{q.question_number}</span>}
      </div>
      {unit && <p className="mt-1 text-xs text-ink-soft">{unit.title}</p>}
      <Markdown className="mt-4">{q.body}</Markdown>
      {q.choice_note && <p className="mt-3 font-serif text-base italic text-ink-soft">{q.choice_note}</p>}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <MarkButtons questionId={q.id} initial={marks} loggedIn={loggedIn} />
        {showPaperLink && paper && (
          <Link href={`/paper/${paper.id}#${q.id}`} className="meta hover:text-blue">See in full paper →</Link>
        )}
      </div>
    </article>
  );
}
