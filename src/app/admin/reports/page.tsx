import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { REASON_LABEL, timeAgo } from "./labels";
import { cn, paperLabel } from "@/lib/utils";
import type { ExamPaper } from "@/lib/types";

type Row = {
  id: string; reason: string; details: string | null; status: string; created_at: string;
  question_id: string;
  questions: { id: string; question_number: string | null; body: string; status: string;
    courses: { name: string } | null; exam_papers: ExamPaper | null } | null;
};

export default async function ReportsInbox({ searchParams }: { searchParams: Promise<{ status?: string; reason?: string }> }) {
  const sp = await searchParams;
  const status = sp.status ?? "open";
  const sb = await createClient();
  let q = sb.from("question_reports")
    .select("id, reason, details, status, created_at, question_id, questions(id, question_number, body, status, courses(name), exam_papers(*))")
    .order("created_at", { ascending: false }).limit(500);
  if (status !== "all") q = q.eq("status", status);
  if (sp.reason) q = q.eq("reason", sp.reason);
  const { data } = await q;
  const rows = ((data ?? []) as unknown as Row[]).filter((r) => r.questions);

  // Group by question
  const groups = new Map<string, { q: NonNullable<Row["questions"]>; reports: Row[] }>();
  for (const r of rows) {
    const g = groups.get(r.question_id) ?? { q: r.questions!, reports: [] };
    g.reports.push(r);
    groups.set(r.question_id, g);
  }
  const tabs = [["open", "Open"], ["resolved", "Resolved"], ["dismissed", "Dismissed"], ["all", "All"]];

  return (
    <>
      <p className="tag">Quality</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight2">Reports</h1>
      <p className="mt-1 text-sm text-ink-soft">Problems students flagged on questions. Open one to fix it, then resolve and publish.</p>

      <div className="mt-6 flex flex-wrap items-center gap-2">
        {tabs.map(([v, l]) => (
          <Link key={v} href={`?status=${v}${sp.reason ? `&reason=${sp.reason}` : ""}`} className={cn("chip", status === v && "chip-on")}>{l}</Link>
        ))}
        <span className="mx-1 h-5 w-px bg-line" />
        <Link href={`?status=${status}`} className={cn("chip", !sp.reason && "chip-on")}>Any reason</Link>
        {Object.entries(REASON_LABEL).map(([v, l]) => (
          <Link key={v} href={`?status=${status}&reason=${v}`} className={cn("chip", sp.reason === v && "chip-on")}>{l}</Link>
        ))}
      </div>

      <div className="mt-6 space-y-3">
        {[...groups.values()].map(({ q, reports }) => (
          <Link key={q.id} href={`/admin/questions/${q.id}`} className="card block p-5 hover:border-ink">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="meta">{q.courses?.name}{q.exam_papers && ` · ${paperLabel(q.exam_papers)}`}{q.question_number && ` · Q${q.question_number}`} · question is {q.status}</p>
                <p className="mt-1 line-clamp-2 text-sm">{q.body}</p>
              </div>
              <span className="shrink-0 rounded-pill bg-red-600 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-white">
                {reports.length} report{reports.length > 1 ? "s" : ""}
              </span>
            </div>
            <div className="mt-3 space-y-1">
              {reports.slice(0, 3).map((r) => (
                <p key={r.id} className="text-xs text-ink-soft">
                  <span className="font-semibold text-ink">{REASON_LABEL[r.reason] ?? r.reason}</span>
                  {r.details && <> · “{r.details.slice(0, 120)}”</>} · {timeAgo(r.created_at)}
                </p>
              ))}
            </div>
          </Link>
        ))}
        {!groups.size && <p className="card p-10 text-center text-ink-soft">No {status === "all" ? "" : status} reports. Nice.</p>}
      </div>
    </>
  );
}
