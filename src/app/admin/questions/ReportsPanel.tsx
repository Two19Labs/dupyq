import { createClient } from "@/lib/supabase/server";
import { closeReport, resolveAllAndPublish, takeDownQuestion } from "../actions";
import type { QuestionStatus } from "@/lib/types";
import { REASON_LABEL, timeAgo } from "../reports/labels";

type Report = {
  id: string; reason: string; details: string | null; status: string; question_snapshot: string | null;
  resolution_note: string | null; created_at: string; resolved_at: string | null;
  reporter: { full_name: string | null } | null;
};

/** Reports for one question, shown in the question editor. */
export async function ReportsPanel({ questionId, status }: { questionId: string; status: QuestionStatus }) {
  const sb = await createClient();
  const { data } = await sb
    .from("question_reports")
    .select("id, reason, details, status, question_snapshot, resolution_note, created_at, resolved_at, reporter:profiles!question_reports_reporter_id_fkey(full_name)")
    .eq("question_id", questionId)
    .order("created_at", { ascending: false });
  const reports = (data ?? []) as unknown as Report[];
  if (!reports.length) return null;
  const open = reports.filter((r) => r.status === "open");

  return (
    <section className={`mb-6 rounded-2xl border p-5 ${open.length ? "border-red-300 bg-red-50/60 dark:border-red-500/40 dark:bg-red-500/5" : "border-line"}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="tag text-red-600">Student reports</p>
          <p className="mt-1 font-semibold">{open.length ? `${open.length} open report${open.length > 1 ? "s" : ""}` : "All reports closed"}</p>
          <p className="text-xs text-ink-soft">
            Question is <b>{status}</b>{status === "published" && open.length ? ". Students can still see it." : status === "review" ? ". Hidden from students." : "."}
          </p>
        </div>
        {open.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {status === "published" && (
              <form action={takeDownQuestion}>
                <input type="hidden" name="question_id" value={questionId} />
                <button className="btn-ghost btn-sm">Take down while fixing</button>
              </form>
            )}
            <form action={resolveAllAndPublish} className="flex gap-2">
              <input type="hidden" name="question_id" value={questionId} />
              <input name="note" placeholder="What did you fix? (optional)" className="input w-52 py-1.5 text-xs" />
              <button className="btn-blue btn-sm">Resolve all & publish</button>
            </form>
          </div>
        )}
      </div>
      <p className="mt-2 text-xs text-ink-soft">Save your edits below first, then resolve.</p>

      <div className="mt-4 space-y-2">
        {reports.map((r) => (
          <div key={r.id} className="rounded-xl border border-line bg-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold">{REASON_LABEL[r.reason] ?? r.reason}</p>
              <p className="meta">{r.reporter?.full_name ?? "Anonymous"} · {timeAgo(r.created_at)} · <span className={r.status === "open" ? "text-red-600" : ""}>{r.status}</span></p>
            </div>
            {r.details && <p className="mt-1.5 text-sm">{r.details}</p>}
            {r.resolution_note && <p className="mt-1.5 text-xs text-ink-soft">Note: {r.resolution_note}</p>}
            {r.status === "open" && (
              <div className="mt-3 flex flex-wrap gap-2">
                <form action={closeReport}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value="resolved" />
                  <button className="chip">✓ Mark resolved</button></form>
                <form action={closeReport} className="flex gap-1.5"><input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value="dismissed" />
                  <input name="note" placeholder="Why dismiss?" className="input w-40 py-1 text-xs" />
                  <button className="chip">Dismiss</button></form>
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
