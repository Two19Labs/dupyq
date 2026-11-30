# Content pipeline

1. `node scripts/crawl-dupyq.mjs` → `inventory/dupyq.tsv` (every paper dupyq lists for BMS, BBA FIA, B.Com H, BA Eco H, sems 1/3/5/7).
2. `node scripts/download-pdfs.mjs <programme> <sems>` → `raw-pdfs/` (gitignored; dupyq files carry their watermark, so they are never hosted).
3. Official syllabi from academicaffairs.du.ac.in → `subjects/<programme>/semN.json` (units + topics).
4. Each paper is read page by page (text layer + rendered page images) and written to `papers/<programme>/semN/<subject>/<year>-<driveid>.json`
   in the format of `src/lib/importFormat.ts` (every question: number, marks, type, unit, topics, body, confidence).
5. `node scripts/to-sql.mjs <files…> > sql/<batch>.sql`, commit + push, then load the file in the Supabase SQL editor from
   raw.githubusercontent.com at that commit and run it (uses `import_subject` / `import_paper`, migration 20261130170000).
6. Students download a clean copy at `/print/paper/<id>` (Save as PDF), generated from our transcription.

Rules: confidence ≥ 0.8 with a unit (or off_syllabus) and marks → published; otherwise Review with a note.
Transcribe exactly as printed (keep the paper's own typos). English only.
Scheme: NEP (UGCF-2022) from Sem1 2023, Sem3 2023, Sem5 2024, Sem7 2025; earlier sittings are CBCS (check the paper header).
