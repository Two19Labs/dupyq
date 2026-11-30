"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { reportQuestion, type ReportReason } from "@/app/actions";
import { cn } from "@/lib/utils";

const REASONS: { value: ReportReason; label: string }[] = [
  { value: "text_error", label: "Question text has an error" },
  { value: "wrong_tags", label: "Wrong unit / year / marks" },
  { value: "missing_part", label: "Part of the question is missing" },
  { value: "formatting", label: "Formatting is broken / unreadable" },
  { value: "duplicate", label: "Duplicate question" },
  { value: "other", label: "Something else" },
];

export function ReportButton({ questionId, hasSolution = false }: { questionId: string; hasSolution?: boolean }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason | "">("");
  const [details, setDetails] = useState("");
  const [website, setWebsite] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const box = useRef<HTMLDivElement>(null);
  const reasons = hasSolution ? [...REASONS.slice(0, 5), { value: "solution_incorrect" as const, label: "Solution is incorrect" }, REASONS[5]] : REASONS;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onClick = (e: MouseEvent) => box.current && !box.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => { document.removeEventListener("keydown", onKey); document.removeEventListener("mousedown", onClick); };
  }, [open]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!reason) { setError("Pick what's wrong."); return; }
    setError(null);
    start(async () => {
      const res = await reportQuestion({ questionId, reason, details, website });
      if (res.ok) { setDone(true); setTimeout(() => setOpen(false), 1600); } else setError(res.error);
    });
  }

  if (done && !open) return <span className="meta text-ink-soft">Reported ✓</span>;

  return (
    <div className="relative" ref={box}>
      <button type="button" onClick={() => setOpen((o) => !o)} data-report-toggle
        className="meta inline-flex items-center gap-1 hover:text-red-600" aria-expanded={open}>
        <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
          <circle cx="8" cy="8" r="6.5" /><path d="M8 4.5v4M8 10.8v.2" strokeLinecap="round" />
        </svg>
        Report
      </button>
      {open && (
        <div className="absolute right-0 top-7 z-20 w-[min(88vw,340px)] rounded-2xl border border-line bg-card p-5 shadow-xl shadow-ink/5">
          {done ? (
            <div className="py-4 text-center">
              <p className="font-semibold">Thanks, we&apos;ll check this.</p>
              <p className="mt-1 text-xs text-ink-soft">Our team reviews every report.</p>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-3">
              <p className="font-semibold">What&apos;s wrong with this question?</p>
              <div className="space-y-1.5">
                {reasons.map((r) => (
                  <label key={r.value} className={cn("flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-sm",
                    reason === r.value ? "border-blue bg-blue-50 dark:bg-blue/15" : "border-line hover:border-ink")}>
                    <input type="radio" name="reason" value={r.value} checked={reason === r.value} onChange={() => setReason(r.value)} className="accent-[#2540ff]" />
                    {r.label}
                  </label>
                ))}
              </div>
              <textarea value={details} onChange={(e) => setDetails(e.target.value)} maxLength={1000} rows={3}
                placeholder="Describe the exact issue so we can fix it (optional)" className="input text-sm" />
              <input type="text" name="website" value={website} onChange={(e) => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off"
                className="absolute -left-[9999px] h-0 w-0 opacity-0" aria-hidden />
              {error && <p className="text-xs text-red-600">{error}</p>}
              <div className="flex items-center justify-between">
                <button type="button" onClick={() => setOpen(false)} className="text-xs text-ink-soft hover:text-ink">Cancel</button>
                <button disabled={pending} className="btn-primary btn-sm">{pending ? "Sending…" : "Send report"}</button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
