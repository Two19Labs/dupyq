import { notFound } from "next/navigation";
import { Markdown } from "@/components/Markdown";
import { Logo } from "@/components/Wordmark";
import { createClient } from "@/lib/supabase/server";
import type { Course, ExamPaper, Question } from "@/lib/types";
import { paperLabel } from "@/lib/utils";
import { AutoPrint } from "./AutoPrint";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const sb = await createClient();
  const { data } = await sb.from("exam_papers").select("year, session, label, courses(name)").eq("id", (await params).id).maybeSingle();
  const p = data as unknown as (Pick<ExamPaper, "year" | "session" | "label"> & { courses: { name: string } }) | null;
  return p ? { title: `${p.courses.name} ${paperLabel(p)} question paper` } : {};
}

/** Clean, printable copy of a past paper built from our transcription. Students use "Save as PDF". */
export default async function PrintPaper({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ auto?: string }> }) {
  const { id } = await params;
  const auto = (await searchParams).auto === "1";
  const sb = await createClient();
  const { data: paper } = await sb.from("exam_papers").select("*, courses(*)").eq("id", id).maybeSingle();
  if (!paper) notFound();
  const p = paper as ExamPaper & { courses: Course };
  const { data } = await sb.from("questions").select("*").eq("exam_paper_id", id).eq("status", "published").order("sort_order");
  const questions = (data ?? []) as Question[];

  return (
    <div className="mx-auto max-w-[760px] bg-white px-8 py-10 text-[15px] leading-relaxed text-black print:px-0 print:py-0">
      {auto && <AutoPrint />}
      <div className="mb-6 flex items-center justify-between border-b border-black/20 pb-3 text-xs print:hidden">
        <Logo href={null} size="sm" />
        <span className="font-semibold">Use your browser&apos;s Print → Save as PDF</span>
      </div>
      <header className="text-center">
        <p className="text-xs uppercase tracking-wider">University of Delhi · {paperLabel(p)} Examination</p>
        <h1 className="mt-2 text-xl font-bold">{p.courses.name}</h1>
        <p className="mt-1 text-sm">
          {[p.paper_code && `Unique Paper Code: ${p.paper_code}`, p.serial_no && `Sr. No.: ${p.serial_no}`, p.scheme === "UGCF-2022" ? "NEP (UGCF)" : p.scheme].filter(Boolean).join("  ·  ")}
        </p>
        <div className="mt-3 flex justify-between border-y border-black/30 py-1.5 text-sm font-semibold">
          <span>Duration: {p.duration_minutes ? `${p.duration_minutes / 60} Hours` : "—"}</span>
          <span>Maximum Marks: {p.max_marks ?? "—"}</span>
        </div>
      </header>
      {p.instructions && (
        <section className="mt-4 text-sm">
          <p className="font-semibold">Instructions for Candidates</p>
          <p className="mt-1">{p.instructions}</p>
        </section>
      )}
      <ol className="mt-6 space-y-5">
        {questions.map((q, i) => {
          const showChoice = q.choice_note && questions[i - 1]?.choice_note !== q.choice_note;
          return (
            <li key={q.id} className="break-inside-avoid">
              {showChoice && <p className="mb-2 text-sm font-semibold italic">{q.choice_note}</p>}
              <div className="flex gap-3">
                <span className="w-12 shrink-0 font-semibold">{q.question_number}</span>
                <div className="min-w-0 flex-1 [&_.prose]:text-[15px] [&_table]:text-[13px]">
                  <Markdown>{q.body}</Markdown>
                </div>
                <span className="w-10 shrink-0 text-right font-semibold">{q.marks != null ? `(${q.marks})` : ""}</span>
              </div>
            </li>
          );
        })}
      </ol>
      {!questions.length && <p className="mt-10 text-center">This paper is still being transcribed.</p>}
      <footer className="mt-10 flex items-center justify-center gap-2 border-t border-black/20 pt-2 text-[11px]">
        <Logo href={null} size="sm" />
        <span>· Transcribed from University of Delhi examinations · paperwise.two19labs.in</span>
      </footer>
    </div>
  );
}
