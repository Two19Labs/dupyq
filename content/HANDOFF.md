# Handoff: transcribing DU past papers into PaperWise

Written for: any AI agent (e.g. Antigravity) continuing the content work. Read `context.md` and `content/PROGRESS.md` first.

## Goal
Every past paper for **SSCBS: BMS, BBA (FIA)** and **SRCC: B.Com (H), BA (H) Economics**, semesters **1, 3, 5, 7** first
(then 2/4/6/8), transcribed question by question into Supabase, each question tagged with **marks, unit, type, topics**.
B.Sc CS is skipped for now. Do subjects in this order: BMS 3 → 5 → 7, BBA FIA 1/3/5/7, B.Com (H) 1/3/5/7, BA Eco (H) 1/3/5/7.

**Done so far:** BMS Semester 1 (24 papers). See `content/PROGRESS.md`.

## Setup (once)
```bash
npm install                 # includes pdfjs-dist + @napi-rs/canvas for the PDF tools
```

## The loop (per subject)

1. **Find the papers.** `content/inventory/dupyq.tsv` lists every paper (programme, semester, subject, year, code, drive_id).
   Re-crawl only if needed: `npm run crawl`.
2. **Download.** `npm run pdfs -- <programme> <sem>` → `content/raw-pdfs/<programme>/sem<N>/<subject-slug>/<year>-<drive8>.pdf`
   (gitignored). Programmes: `bms`, `bba-fia`, `bcom-hons`, `ba-economics-hons`.
3. **Syllabus → subject file.** Official UGCF syllabi live at
   `https://academicaffairs.du.ac.in/syllabus/ug/<Programme folder>/<DSC|DSE|GE>/<file>.pdf`
   (BMS examples: `DSC/SEM 3.pdf`, `GE/GE3.pdf`, `DSE/MARKETING DSE1.pdf`, `DSE/FINANCE DSE2.pdf`). Already-fetched text is in
   `content/syllabi/<programme>/*.txt`. Write `content/subjects/<programme>/sem<N>.json`: an array of subject objects
   (format below), one per subject, with **all units and 5–10 short topic names per unit** (the topics are what you tag against).
   Copy the style of `content/subjects/bms/sem1.json`.
4. **Read each paper.**
   - Text layer: `npm run pdf:text -- <file.pdf>` (fast; most dupyq PDFs have OCR text).
   - Page images: `npm run pdf:render -- <file.pdf> <out-dir> 1.3` and **look at every page**. The text layer scrambles tables
     and numbers, and ~20% of files are image-only scans. Always verify tables and figures from the images.
   - **Skip duplicates:** dupyq often lists the same paper twice (different college library scans). Same "Sr. No. of Question Paper"
     = same paper. Transcribe it once.
5. **Write one JSON file per paper**: `content/papers/<programme>/sem<N>/<subject-slug>/<year>-<serial>.json` (format below).
6. **Build SQL**: `npm run content:sql -- content/subjects/<p>/sem<N>.json content/papers/<p>/sem<N> > content/sql/<p>-sem<N>-batchK.sql`
   Append a check query, for example:
   `select c.name, p.scheme, count(distinct p.id), count(q.id) filter (where q.status='published'), count(q.id) filter (where q.status='review') from courses c join exam_papers p on p.course_id=c.id left join questions q on q.exam_paper_id=p.id where c.slug like '<p>-%' group by 1,2;`
7. **Commit + push** (branch `main`), note the commit SHA.
8. **Import**: open the Supabase SQL editor (project `tsdurksdehkipgnsucwz`, "DU PYQs"), load the file from GitHub at that SHA and run it:
   ```js
   // in the SQL editor tab's devtools / browser automation
   const sql = await (await fetch('https://raw.githubusercontent.com/Two19Labs/dupyq/<SHA>/content/sql/<file>.sql')).text();
   monaco.editor.getModels().at(-1).setValue(sql);   // then click Run, confirm the "destructive" dialog
   ```
   Or paste the file contents into the editor by hand. The functions `public.import_subject(jsonb)` / `public.import_paper(jsonb)`
   (migration `20261130170000_import_functions.sql`) create-or-update, never duplicate, and can be re-run safely.
   Alternative for a logged-in admin: CMS → **Import** (`/admin/import`) accepts the same JSON files.
9. **Refresh the public cache** after a SQL-editor import: CMS overview (`/admin`) → **Refresh public cache**.
   The student site serves cached data for up to an hour and cannot see SQL-editor writes (CMS edits and
   `/admin/import` clear it automatically). Then **verify** on the live site:
   `https://paperwise.two19labs.in/s/<subject-slug>` and `/papers?programme=<p>&sem=<N>`.
   Command-line `curl` checks get challenged by Vercel Bot Protection; verify in a real browser.
10. **Update** `content/PROGRESS.md` and `context.md`, commit, push.

## File formats (source of truth: `src/lib/importFormat.ts`)

**Subject**
```json
{ "kind": "subject", "code": "2922062302", "name": "Macroeconomics", "slug": "bms-macroeconomics",
  "category": "DSC", "semester": 3, "scheme": "UGCF-2022",
  "syllabus_url": "https://academicaffairs.du.ac.in/syllabus/ug/...pdf",
  "programmes": [{ "slug": "bms", "semester": 3 }],
  "units": [{ "number": 1, "title": "…", "description": "one-line summary", "topics": ["IS-LM model", "…"] }] }
```
- `slug` = `<programme>-<kebab-name>`; the code is the 10-digit UGCF paper code printed on the paper / in the inventory.
- The same GE subject offered to several degrees: one subject, several entries in `programmes`.

**Paper**
```json
{ "kind": "paper", "subject": "<UGCF code of the CURRENT subject>", "year": 2025, "session": "Nov-Dec",
  "scheme": "UGCF-2022", "paper_code": "<code printed on this paper>", "serial_no": "5176",
  "max_marks": 90, "duration_minutes": 180, "instructions": "Attempt any five questions…",
  "questions": [
    { "number": "1(a)", "marks": 9, "type": "long", "unit": 2, "topics": ["IS-LM model"],
      "body": "markdown; tables as markdown tables; maths as $…$", "choice_note": null,
      "confidence": 0.95, "review_note": null, "off_syllabus": false } ] }
```

## Tagging rules
- **Every question has marks** as printed. Split "(9+9)" into parts. For "attempt any two of (a)–(c)", give each option its own
  marks and the same `choice_note`. For OR alternatives, number them `4 OR (a)`.
- **type**: `long` | `short_note` | `case` | `numerical` | `mcq` | `other`.
- **unit**: the unit number in that subject's current syllabus. Pick the unit whose topics the question mainly tests.
- **confidence** ≥ 0.8 with a unit and marks → goes live. Otherwise it lands in the CMS Review queue. Set `review_note`
  with the reason when unsure (e.g. "could be Unit 2 or 3").
- **Scheme**: NEP papers = `UGCF-2022` (Sem 1 & 3 from 2023, Sem 5 from Dec 2024, Sem 7 from Dec 2025). Earlier papers are
  `CBCS` (8-digit paper codes like 61011104, max marks often 75). Attach CBCS papers to the current subject. If a CBCS
  question's topic isn't in today's syllabus: `"unit": null, "off_syllabus": true`.
- **Sessions**: odd semesters = `Nov-Dec`, even = `May-June`. Unsure → `"session": "Other", "label": "2023"`.
- **Transcribe exactly** as printed (keep the paper's own typos). English only; ignore Hindi. Remove dupyq branding.
- **Figures**: describe in italics in the body, e.g. `*[Figure: three bell curves with the same mean, different peaks]*`.
- **Long case studies copied from published textbooks**: the model API's content filter blocks long verbatim reproductions. Write a
  short **summary** of the case + the exact questions, and set `review_note: "Case text condensed; see the original paper."`.
  Write one paper per file so a blocked write doesn't lose others.

## Don'ts
- Don't upload dupyq's PDFs: they carry dupyq's watermark/logo. Students get a clean copy from `/print/paper/<id>`.
- Don't bypass TLS errors (qb.exam.du.ac.in has a broken certificate; it's not usable right now).
- Don't enter passwords or secret keys anywhere; the SQL-editor route needs none.
- Don't delete rows except empty seeded placeholders (BMS Sem 3 has empty placeholder papers for Intro to Business Analytics (2)
  and Macroeconomics (7): `delete from exam_papers p where p.course_id in (select id from courses where slug in
  ('bms-introduction-to-business-analytics','bms-macroeconomics')) and not exists (select 1 from questions q where q.exam_paper_id=p.id);`).
- Push to `main` after every subject. End commit messages with the co-author line used in this repo.
