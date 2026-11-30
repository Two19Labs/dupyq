import Link from "next/link";
import { QuestionForm } from "../QuestionForm";
import { loadTaxonomy } from "../load";

export default async function NewQuestion({ searchParams }: { searchParams: Promise<{ paper?: string; course?: string; order?: string }> }) {
  const sp = await searchParams;
  const tax = await loadTaxonomy();
  const paper = tax.papers.find((p) => p.id === sp.paper);
  return (
    <>
      <Link href={paper ? `/admin/papers/${paper.id}` : "/admin/questions"} className="meta hover:text-ink">← Back</Link>
      <h1 className="mt-2 text-3xl font-bold tracking-tight2">Add question</h1>
      <div className="mt-6">
        <QuestionForm {...tax} defaults={{ course_id: paper?.course_id ?? sp.course, exam_paper_id: paper?.id, sort_order: Number(sp.order) || 10 }} />
      </div>
    </>
  );
}
