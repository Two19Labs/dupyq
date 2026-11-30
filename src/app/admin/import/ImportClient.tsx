"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { checkFile, questionStatus, type Check, type ImportFile } from "@/lib/importFormat";
import { importFile } from "./actions";
import { cn } from "@/lib/utils";

type Item = { name: string; file: ImportFile | null; parseError?: string; checks: Check[]; result?: { ok: boolean; text: string } };

export function ImportClient() {
  const [items, setItems] = useState<Item[]>([]);
  const [pdfs, setPdfs] = useState<Map<string, File>>(new Map());
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<string | null>(null);

  async function onFiles(list: FileList | null) {
    if (!list) return;
    const nextItems: Item[] = [];
    const nextPdfs = new Map(pdfs);
    for (const f of Array.from(list)) {
      if (f.name.toLowerCase().endsWith(".pdf")) { nextPdfs.set(f.name, f); continue; }
      try {
        const parsed = JSON.parse(await f.text());
        const files: ImportFile[] = Array.isArray(parsed) ? parsed : [parsed];
        files.forEach((file, i) => nextItems.push({ name: files.length > 1 ? `${f.name} #${i + 1}` : f.name, file, checks: checkFile(file) }));
      } catch (e) {
        nextItems.push({ name: f.name, file: null, parseError: e instanceof Error ? e.message : "Not valid JSON", checks: [] });
      }
    }
    // Subjects before papers so papers can find their subject.
    const all = [...items, ...nextItems].sort((a, b) => (a.file?.kind === "subject" ? 0 : 1) - (b.file?.kind === "subject" ? 0 : 1));
    setItems(all);
    setPdfs(nextPdfs);
  }

  async function run() {
    setBusy(true);
    const sb = createClient();
    const next = [...items];
    for (let i = 0; i < next.length; i++) {
      const it = next[i];
      if (!it.file || it.result?.ok || it.checks.some((c) => c.level === "error")) continue;
      let pdfPath: string | null = null;
      if (it.file.kind === "paper" && it.file.pdf) {
        const pdf = pdfs.get(it.file.pdf);
        if (pdf) {
          const path = `${it.file.subject}/${it.file.pdf}`.replace(/[^a-zA-Z0-9/._-]/g, "-");
          const { error } = await sb.storage.from("papers").upload(path, pdf, { upsert: true, contentType: "application/pdf" });
          if (error) { next[i] = { ...it, result: { ok: false, text: `PDF upload failed: ${error.message}` } }; setItems([...next]); continue; }
          pdfPath = path;
        }
      }
      const res = await importFile(it.file, pdfPath);
      next[i] = { ...it, result: res.ok ? { ok: true, text: res.summary } : { ok: false, text: res.error } };
      setItems([...next]);
    }
    setBusy(false);
  }

  const ready = items.filter((i) => i.file && !i.checks.some((c) => c.level === "error") && !i.result?.ok).length;

  return (
    <div className="space-y-5">
      <label className="card flex cursor-pointer flex-col items-center justify-center gap-2 border-dashed p-8 text-center hover:border-blue">
        <span className="text-sm font-bold">Choose files</span>
        <span className="text-xs text-ink-soft">Subject and paper files (.json), plus the paper PDFs they name. You can pick many at once.</span>
        <input type="file" multiple accept=".json,.pdf,application/json,application/pdf" className="hidden" onChange={(e) => { onFiles(e.target.files); e.target.value = ""; }} />
      </label>

      {items.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-ink-soft">{items.length} file(s) · {pdfs.size} PDF(s) · <b className="text-ink">{ready}</b> ready to import</p>
          <div className="flex gap-2">
            <button onClick={() => { setItems([]); setPdfs(new Map()); }} className="btn-ghost btn-sm" disabled={busy}>Clear</button>
            <button onClick={run} disabled={busy || !ready} className="btn-primary btn-sm">{busy ? "Importing…" : `Import ${ready}`}</button>
          </div>
        </div>
      )}

      <div className="space-y-2">
        {items.map((it) => {
          const f = it.file;
          const errs = it.checks.filter((c) => c.level === "error");
          const warns = it.checks.filter((c) => c.level === "warn");
          const isPaper = f?.kind === "paper";
          const pdfOk = isPaper && f.pdf ? pdfs.has(f.pdf) : null;
          const review = isPaper ? f.questions.filter((q) => questionStatus(q) === "review").length : 0;
          return (
            <div key={it.name} className="card p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold">
                    {f?.kind === "subject" ? `Subject · ${f.name} (${f.code})` : isPaper ? `Paper · ${f.subject} · ${f.label ?? `${f.session} ${f.year}`} · ${f.scheme ?? "UGCF-2022"}` : it.name}
                  </p>
                  <p className="text-xs text-ink-soft">
                    {it.name}
                    {f?.kind === "subject" && ` · ${f.units.length} units · ${f.programmes.map((p) => p.slug).join(", ")} · Sem ${f.semester}`}
                    {isPaper && ` · ${f.questions.length} questions · ${f.questions.reduce((n, q) => n + (q.marks ?? 0), 0)} marks${f.max_marks ? ` / ${f.max_marks}` : ""} · ${review} to review`}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {pdfOk === true && <span className="pill-green">PDF ✓</span>}
                  {pdfOk === false && <span className="pill-amber">PDF not selected</span>}
                  {it.result ? (
                    <span className={it.result.ok ? "pill-green" : "pill-red"}>{it.result.ok ? "Imported" : "Failed"}</span>
                  ) : errs.length || it.parseError ? <span className="pill-red">Fix needed</span> : <span className="pill-blue">Ready</span>}
                  {isPaper && <button onClick={() => setOpen(open === it.name ? null : it.name)} className="text-xs font-semibold text-blue">{open === it.name ? "Hide" : "Preview"}</button>}
                </div>
              </div>
              {(it.parseError || errs.length > 0 || warns.length > 0 || it.result) && (
                <ul className="mt-2 space-y-0.5 text-xs">
                  {it.parseError && <li className="text-red-600">{it.parseError}</li>}
                  {errs.map((c, i) => <li key={`e${i}`} className="text-red-600">✕ {c.text}</li>)}
                  {warns.map((c, i) => <li key={`w${i}`} className="text-amber-700">! {c.text}</li>)}
                  {it.result && <li className={it.result.ok ? "text-emerald-700" : "text-red-600"}>{it.result.text}</li>}
                </ul>
              )}
              {open === it.name && isPaper && (
                <div className="mt-3 overflow-x-auto">
                  <table className="table-x text-xs">
                    <thead><tr><th>Q</th><th>Marks</th><th>Unit</th><th>Type</th><th>Status</th><th>Question</th></tr></thead>
                    <tbody>
                      {f.questions.map((q) => (
                        <tr key={q.number}>
                          <td className="font-mono">{q.number}</td>
                          <td>{q.marks ?? "–"}</td>
                          <td>{q.off_syllabus ? "Off syllabus" : q.unit ?? "–"}</td>
                          <td>{q.type}</td>
                          <td><span className={cn(questionStatus(q) === "published" ? "pill-green" : "pill-amber")}>{questionStatus(q)}</span></td>
                          <td className="max-w-[420px]"><p className="line-clamp-2">{q.body}</p>{q.review_note && <p className="text-amber-700">{q.review_note}</p>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
