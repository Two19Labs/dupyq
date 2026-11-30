"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { bulkQuestions } from "../actions";
import { STATUSES, type Unit } from "@/lib/types";

export type Row = {
  id: string; number: string | null; body: string; subject: string; paper: string;
  unit: string; marks: number | null; type: string; status: string; reports: number; note?: string | null;
};

const statusStyle: Record<string, string> = {
  published: "bg-blue text-white", review: "bg-amber-500 text-white", draft: "bg-line text-ink", archived: "bg-ink-soft text-paper",
};

export function BulkTable({ rows, units }: { rows: Row[]; units: Unit[] }) {
  const router = useRouter();
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const all = rows.length > 0 && sel.size === rows.length;

  function run(action: "delete" | "status" | "unit", value?: string) {
    if (action === "delete" && !window.confirm(`Delete ${sel.size} question(s)? This cannot be undone.`)) return;
    setMsg(null);
    start(async () => {
      const res = await bulkQuestions([...sel], action, value);
      if (!res.ok) setMsg(res.error);
      else { setSel(new Set()); setMsg("Done."); router.refresh(); }
    });
  }

  return (
    <>
      <div className="sticky top-0 z-10 mt-4 flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-card p-3">
        <span className="meta mr-2">{sel.size} selected</span>
        <select disabled={!sel.size || pending} defaultValue="" onChange={(e) => { if (e.target.value) run("status", e.target.value); e.target.value = ""; }} className="input w-auto py-1.5 text-xs">
          <option value="">Set status…</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        {units.length > 0 && (
          <select disabled={!sel.size || pending} defaultValue="" onChange={(e) => { if (e.target.value) run("unit", e.target.value === "none" ? "" : e.target.value); e.target.value = ""; }} className="input w-auto py-1.5 text-xs">
            <option value="">Set unit…</option>
            {units.map((u) => <option key={u.id} value={u.id}>Unit {u.number}: {u.title}</option>)}
            <option value="none">Clear unit</option>
          </select>
        )}
        <button disabled={!sel.size || pending} onClick={() => run("delete")} className="btn-danger btn-sm">Delete</button>
        {msg && <span className="text-xs text-ink-soft">{msg}</span>}
        {!units.length && <span className="text-xs text-ink-soft">Filter to one subject to bulk-set units.</span>}
      </div>

      <div className="card mt-3 overflow-x-auto">
        <table className="table-x">
          <thead>
            <tr>
              <th className="w-8"><input type="checkbox" checked={all} onChange={() => setSel(all ? new Set() : new Set(rows.map((r) => r.id)))} className="accent-[#0f3ffe]" aria-label="Select all" /></th>
              <th>Q</th><th>Question</th><th>Subject · Paper</th><th>Unit</th><th>Marks</th><th>Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className={sel.has(r.id) ? "bg-blue-50" : ""}>
                <td><input type="checkbox" checked={sel.has(r.id)} className="accent-[#0f3ffe]" aria-label="Select"
                  onChange={() => { const n = new Set(sel); if (n.has(r.id)) n.delete(r.id); else n.add(r.id); setSel(n); }} /></td>
                <td className="font-mono text-xs">{r.number}{r.reports > 0 && <span title={`${r.reports} open report(s)`} className="ml-1.5 rounded-pill bg-red-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">{r.reports}⚑</span>}</td>
                <td className="max-w-[420px]"><Link href={`/admin/questions/${r.id}`} className="line-clamp-2 hover:text-blue">{r.body}</Link>{r.note && <p className="mt-1 text-xs text-amber-700">⚑ {r.note}</p>}</td>
                <td className="text-xs"><p>{r.subject}</p><p className="text-ink-soft">{r.paper}</p></td>
                <td className={r.unit === "None" ? "text-xs text-amber-600" : "text-xs"}>{r.unit}</td>
                <td className="text-xs">{r.marks ?? ""}</td>
                <td><span className={`rounded-pill px-2.5 py-0.5 font-mono text-[10px] uppercase ${statusStyle[r.status]}`}>{r.status}</span></td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={7} className="text-ink-soft">No questions match.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
