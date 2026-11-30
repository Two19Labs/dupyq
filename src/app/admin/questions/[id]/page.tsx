import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ConfirmButton } from "@/components/ConfirmButton";
import { deleteQuestion } from "../../actions";
import { QuestionForm } from "../QuestionForm";
import { loadTaxonomy } from "../load";
import { ReportsPanel } from "../ReportsPanel";
import type { Question } from "@/lib/types";

export default async function EditQuestion({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sb = await createClient();
  const [{ data: q }, { data: qt }, tax] = await Promise.all([
    sb.from("questions").select("*").eq("id", id).maybeSingle(),
    sb.from("question_topics").select("topic_id").eq("question_id", id),
    loadTaxonomy(),
  ]);
  if (!q) notFound();
  const question = q as Question;
  const back = question.exam_paper_id ? `/admin/papers/${question.exam_paper_id}` : "/admin/questions";
  return (
    <>
      <Link href={back} className="meta hover:text-ink">← Back</Link>
      <div className="mt-2 flex items-end justify-between gap-3">
        <h1 className="text-3xl font-bold tracking-tight2">Edit question {question.question_number && `Q${question.question_number}`}</h1>
        <form action={deleteQuestion}>
          <input type="hidden" name="id" value={question.id} />
          <input type="hidden" name="back" value={back} />
          <ConfirmButton message="Delete this question? This cannot be undone." className="btn-danger btn-sm">Delete</ConfirmButton>
        </form>
      </div>
      <div className="mt-6">
        <ReportsPanel questionId={question.id} status={question.status} />
        <QuestionForm {...tax} question={question} topicIds={(qt ?? []).map((r: { topic_id: string }) => r.topic_id)} />
      </div>
    </>
  );
}
