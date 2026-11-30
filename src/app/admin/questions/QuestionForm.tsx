"use client";

import { useMemo, useState, useTransition } from "react";
import { Markdown } from "@/components/Markdown";
import { saveQuestion, type QuestionInput } from "../actions";
import { QUESTION_TYPES, STATUSES, type Course, type ExamPaper, type Question, type Topic, type Unit } from "@/lib/types";
import { paperLabel, sortPapers } from "@/lib/utils";

export function QuestionForm({ question, topicIds = [], courses, papers, units, topics, defaults }: {
  question?: Question; topicIds?: string[];
  courses: Course[]; papers: ExamPaper[]; units: Unit[]; topics: Topic[];
  defaults?: { course_id?: string; exam_paper_id?: string; sort_order?: number };
}) {
  const [v, setV] = useState<QuestionInput>({
    id: question?.id,
    course_id: question?.course_id ?? defaults?.course_id ?? "",
    exam_paper_id: question?.exam_paper_id ?? defaults?.exam_paper_id ?? null,
    unit_id: question?.unit_id ?? null,
    question_number: question?.question_number ?? "",
    sort_order: question?.sort_order ?? defaults?.sort_order ?? 10,
    body: question?.body ?? "",
    marks: question?.marks ?? null,
    question_type: question?.question_type ?? "long",
    choice_note: question?.choice_note ?? "",
    status: question?.status ?? "review",
    topic_ids: topicIds,
  });
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();

  const set = <K extends keyof QuestionInput>(k: K, val: QuestionInput[K]) => { setV((s) => ({ ...s, [k]: val })); setSaved(false); };
  const coursePapers = useMemo(() => sortPapers(papers.filter((p) => p.course_id === v.course_id)), [papers, v.course_id]);
  const courseUnits = useMemo(() => units.filter((u) => u.course_id === v.course_id).sort((a, b) => a.number - b.number), [units, v.course_id]);
  const unitTopics = useMemo(() => topics.filter((t) => t.unit_id === v.unit_id), [topics, v.unit_id]);

  function submit(then: "stay" | "next" | "back") {
    setError(null);
    start(async () => {
      const payload = {
        ...v,
        question_number: v.question_number || null,
        choice_note: v.choice_note || null,
        topic_ids: v.topic_ids.filter((id) => unitTopics.some((t) => t.id === id)),
      };
      const res = await saveQuestion(payload, then);
      if (res && !res.ok) setError(res.error);
      else if (res?.ok) { setSaved(true); if (!v.id) setV((s) => ({ ...s, id: res.id })); }
    });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label">Subject</label>
            <select className="input" value={v.course_id}
              onChange={(e) => { set("course_id", e.target.value); set("exam_paper_id", null); set("unit_id", null); }}>
              <option value="">Pick a subject…</option>
              {courses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Exam paper</label>
            <select className="input" value={v.exam_paper_id ?? ""} onChange={(e) => set("exam_paper_id", e.target.value || null)}>
              <option value="">No paper</option>
              {coursePapers.map((p) => <option key={p.id} value={p.id}>{paperLabel(p)}{p.scheme !== "UGCF-2022" ? ` (${p.scheme})` : ""}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Unit</label>
            <select className="input" value={v.unit_id ?? ""} onChange={(e) => set("unit_id", e.target.value || null)}>
              <option value="">Not tagged</option>
              {courseUnits.map((u) => <option key={u.id} value={u.id}>Unit {u.number}: {u.title}</option>)}
            </select>
            {v.course_id && !courseUnits.length && <p className="mt-1 text-xs text-amber-600">This subject has no units yet. Add them under Subjects.</p>}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">Q no.</label><input className="input font-mono" value={v.question_number ?? ""} onChange={(e) => set("question_number", e.target.value)} placeholder="4(b)" /></div>
            <div><label className="label">Order</label><input type="number" className="input" value={v.sort_order} onChange={(e) => set("sort_order", Number(e.target.value))} /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">Marks</label><input type="number" step="0.5" className="input" value={v.marks ?? ""} onChange={(e) => set("marks", e.target.value === "" ? null : Number(e.target.value))} /></div>
            <div>
              <label className="label">Type</label>
              <select className="input" value={v.question_type ?? ""} onChange={(e) => set("question_type", e.target.value)}>
                {QUESTION_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="label">Status</label>
            <select className="input" value={v.status} onChange={(e) => set("status", e.target.value as QuestionInput["status"])}>
              {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
        </div>

        <div>
          <label className="label">Question (Markdown · LaTeX with $…$ · code with ```)</label>
          <textarea className="input min-h-[220px] font-mono text-[13px] leading-relaxed" value={v.body} onChange={(e) => set("body", e.target.value)}
            placeholder="Explain the differences between Classical, Behavioural and Modern Management Approaches." />
        </div>
        <div>
          <label className="label">Choice note (optional)</label>
          <input className="input" value={v.choice_note ?? ""} onChange={(e) => set("choice_note", e.target.value)} placeholder="Attempt any three of (a)–(d)" />
        </div>

        <div className="rounded-xl border border-dashed border-line p-4 opacity-70">
          <p className="label">Solution</p>
          <p className="text-xs text-ink-soft">Coming soon. You&apos;ll write the model answer here, and students will see a &ldquo;Show solution&rdquo; toggle once it&apos;s published.</p>
        </div>

        {unitTopics.length > 0 && (
          <div>
            <label className="label">Topics</label>
            <div className="flex flex-wrap gap-1.5">
              {unitTopics.map((t) => {
                const on = v.topic_ids.includes(t.id);
                return (
                  <button key={t.id} type="button" className={on ? "chip chip-on" : "chip"}
                    onClick={() => set("topic_ids", on ? v.topic_ids.filter((x) => x !== t.id) : [...v.topic_ids, t.id])}>
                    {t.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {saved && <p className="text-sm text-blue">Saved.</p>}
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={pending} onClick={() => submit("stay")} className="btn-primary">Save</button>
          <button type="button" disabled={pending} onClick={() => submit("next")} className="btn-blue">Save & add next</button>
          <button type="button" disabled={pending} onClick={() => submit("back")} className="btn-ghost">Save & back to paper</button>
        </div>
      </div>

      <div className="lg:sticky lg:top-6 lg:self-start">
        <p className="meta mb-2">Live preview</p>
        <div className="card p-6">
          <p className="tag">
            {[v.question_number && `Q${v.question_number}`, v.marks != null && `${v.marks} marks`,
              courseUnits.find((u) => u.id === v.unit_id) ? `Unit ${courseUnits.find((u) => u.id === v.unit_id)!.number}` : "Untagged"]
              .filter(Boolean).join(" · ")}
          </p>
          {v.body ? <Markdown className="mt-4">{v.body}</Markdown> : <p className="mt-4 text-ink-soft">Start typing the question…</p>}
          {v.choice_note && <p className="mt-3 font-serif italic text-ink-soft">{v.choice_note}</p>}
        </div>
      </div>
    </div>
  );
}
