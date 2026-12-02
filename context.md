# Project Context (`DU PYQs` / `dupyq`)

## Strict Agent Protocol (MANDATORY)
1. **Read First:** Whenever you receive a prompt in this project, **read `context.md` first** to catch up on the current state, architecture, conventions, and recent changes.
2. **Update Last:** Once you finish your task, **update `context.md`** with relevant context (what you changed, decisions made, current status, and any next steps or gotchas) for the next agent.

---

## Project Overview
- **Workspace:** `c:\Users\adity\Downloads\DU PYQs`
- **GitHub Repository:** `https://github.com/Two19Labs/dupyq.git` (remote `origin`)
- **Default Branch:** `main`
- **Git Author Config:** `Two19Labs` (`two19labs@gmail.com`)

---

## Current State
- The workspace is initialized and synced with `https://github.com/Two19Labs/dupyq.git` on branch `main`.
- `AGENTS.md` is configured at the repository root so all AI agents automatically enforce the `context.md` read/update protocol.
- **Connected to Supabase (2026-11-30):** project "DU PYQs", ref `tsdurksdehkipgnsucwz` (ap-southeast-1, Two19Labs org).
  - Schema, grants and seed were applied through the dashboard SQL Editor (no `supabase link`; the DB password is not used by agents).
  - `.env.local` holds the URL + publishable key.
  - Auth: Site URL `http://localhost:3000`, redirect `http://localhost:3000/**`.
  - **Gotcha:** this project does not auto-grant table privileges to anon/authenticated, which is why migration `20261130120100_grants.sql` exists. Any new table needs grants as well as RLS.
- **Foundation built (2026-11-30).** `npx tsc` and `next build` pass. Without env keys every page shows a "Supabase isn't connected" notice.
- `BMS PYQs (dupyq)/` holds 12 downloaded PDFs; it's gitignored, along with `content/raw-pdfs/`.

## Codebase map
- Stack: Next.js 15 (App Router, TS), Tailwind 3 (Two19 tokens in `tailwind.config.ts` + CSS vars in `src/app/globals.css`), `@supabase/ssr`, react-markdown + remark-math + rehype-katex.
- `supabase/migrations/20261130120000_init.sql`: full schema + RLS + `is_staff()` + new-user profile trigger. `supabase/seed.sql`: SSCBS + SRCC, 5 programmes, 3 BMS subjects, 12 papers, FOM Nov-Dec 2025 fully tagged (15 questions, official units).
- **Vocabulary:** DB `programmes` = UI "Course" (BMS, B.Com); DB `courses` = UI "Subject". Keep that mapping.
- Student routes: `/` (colleges), `/[college]` (courses), `/[college]/[programme]?sem=N` (semester tabs 1–8, "soon" when empty), `/s/[slug]` (subject: units, years, heatmap), `/s/[slug]/practice` (explorer; URL filters unit/paper/type/marks/mine), `/paper/[id]`, `/login`, `/auth/callback`, `/auth/signout` (POST), `/dashboard`.
- Login is optional: studying is free; marks (practiced/doubt/bookmark), saved filters and the dashboard need an account. `src/app/actions.ts`.
- CMS `/admin/*`: guarded by middleware (login) + `requireStaff()` (role editor/admin) + RLS. Overview, Questions (bank, filters, bulk status/unit/delete), Exam papers, Subjects & units (units + topics CRUD, programme links), Colleges & courses. Actions in `src/app/admin/actions.ts`. Publishing requires a unit.
- Make a user admin: `update public.profiles set role='admin' where id = (select id from auth.users where email = '<email>');`

---

## Product Decisions (as of 2026-11-30)
- **Name:** PaperWise. **URL:** `paperwise.two19labs.in` (subdomain of the user's company domain; Vercel CNAME at launch). Footer: "by Two19 Labs". Do NOT brand it "DU PYQ(s)": dupyq.online is a competitor using that name.
- **What it is:** a free, question-level DU past-paper platform, Afterboards-style (afterboards.in/past-year-questions). An internal CMS (`/admin`) where staff upload, tag, edit and publish every question, plus a public student site that filters questions by course / unit / topic / year / marks / type.
- **Free forever.** Payments and monetisation were explicitly dropped (no Razorpay, passes or paywall). Positioning: give away what dupyq.online sells (most-repeated questions, unit-wise view).
- **Launch scope:** SSCBS only. Programmes in order: BMS, then B.Sc. (Hons) CS, then BBA (FIA). Include only the GE/AEC/SEC/VAC courses SSCBS offers. Other colleges show "coming soon" with a request form.
- **Taxonomy:** College → Programme → Course → Unit → Topic; ExamPaper belongs to a Course; Question belongs to an ExamPaper. Course is the key tag (same across colleges; many-to-many with programmes). **Units per course vary (3–6), not fixed at 4.** UGCF-2022 is primary; old CBCS papers are flagged "old syllabus".
- **Login:** optional for students (bookmarks, done tracking, My courses); required for staff. Supabase Auth (Google + email).

## Architecture (planned)
- One Next.js app (TypeScript, Tailwind, shadcn/ui) on Vercel; `/admin` route group = CMS, guarded by staff role.
- Supabase: Postgres + Auth + Storage (question images; official or student-contributed PDFs only) + RLS (public reads published questions only; staff write; students own their bookmarks).
- Tables: colleges, profiles(role, college, programme, semester), programmes, college_programmes, courses, programme_courses, units, topics, exam_papers(source), questions(status: draft/review/published/archived, ai_confidence), question_topics, import_jobs, bookmarks, contributions, college_requests.
- Later: in-CMS bulk import via the Claude API (output lands as drafts only).

## Build Order
1. Foundation: scaffold, design tokens, Supabase link, schema + RLS + storage, types. **(next)**
2. Auth + `/admin` guard.
3. CMS: syllabus manager, exam papers, question editor (markdown/LaTeX/code/images), question bank + bulk edit, review queue.
4. Content: collect PDFs from dupyq.online, inventory.csv, UGCF syllabi, per-paper JSON extraction, `npm run import` with status `review`.
5. Student site: landing, programme/course pages, unit×year heatmap, Explorer (URL-synced filters, keyboard/swipe), full-paper view, bookmarks.
6. Launch: SEO pages, Privacy/Terms/Contact, forms, Vercel + domain.
7. In-CMS AI import; more colleges.

## Content Sourcing (dupyq.online)
- dupyq.com redirects to dupyq.online. Papers live on Google Drive. Method: browse `/papers?course=<Programme>&sem=<n>`, pick a subject, click each year chip (some years have sub-chips), and read the "Download" link → Drive file ID. Download via `https://drive.usercontent.google.com/download?id=<ID>&export=download&confirm=t`.
- Counts on dupyq: BMS 243, B.Sc. (Hons) CS 474, BBA (FIA) 91.
- **Rules:** only run bulk collection after Phase 1 AND after the user confirms dupyq's terms are OK. Pause between downloads. Use their files only for extraction; don't host their PDFs; "view original" links should point to official sources (DU Exam Branch qb.exam.du.ac.in, college library pages).
- Label gotchas: vague sessions ("2023-25"), near-duplicates (the two IBA files share serial no. 1654), old CBCS codes (e.g. Macroeconomics 61011304 vs UGCF 2922062302).

## Design Direction (Two19 Labs brand)
- Sources: two19labs.in (live), the website repo clone at `C:\Users\adity\Downloads\two19labs.in` (`Two19Labs/Two19-Labs-Website`, tokens in `tailwind.config.js`), and onestop.two19labs.in (a Two19 product app; the best reference for app UI).
- Tokens: paper `#f4f4f1`, card `#ffffff`, ink `#0a0a0c`, ink-soft `#5a5a64`, line `#dcdcd6`, blue accent `#2540ff`. Radii: pill 100px, band 28px.
- Fonts: **Archivo** (live site uses 900 uppercase for display; OneStop uses 700 sentence case for app headings), **Instrument Serif** italic for small accent lines, **JetBrains Mono** for `//` tags, metadata and code. The local repo clone still lists Space Grotesk, so it is outdated; trust the live site.
- Motifs: blue square full stop after wordmarks/headlines ("Two19 Labs."), blue-ramp pixel-art illustrations, dot-grid/halftone texture, mono `// TAG` labels, dark pill primary button with blue fill on hover.
- OneStop app patterns to reuse: left sidebar nav, greeting header with stat counters, cards with hairline borders and tinted chips, solid blue primary buttons, footer "From the House of Two19 Labs".

---

## Agent Handoff Log

### 2026-11-30 — Initial Setup, Rule Enforcement & GitHub Sync
- **What was done:**
  - Verified the workspace was empty and cloned `https://github.com/Two19Labs/dupyq.git` into `c:\Users\adity\Downloads\DU PYQs` (`origin` on branch `main`).
  - Created `context.md` with the mandatory multi-agent read/update protocol and project state.
  - Created `AGENTS.md` at the repository root to automatically enforce the `context.md` protocol for future AI agents.
  - Committed and pushed `context.md` and `AGENTS.md` to `origin/main`.
- **Next steps / Open items:**
  - Begin adding project files / codebase structure as directed by the user.

### 2026-11-30 — Product planning, competitor research, branding (Claude Code)
- **What was done:**
  - Researched Afterboards' PYQ analyser and wrote a PRD as a Claude Doc: https://claude.ai/artifact/PoPjFMNUTzXiUssREkcmi7. It is outdated: it predates the free model, the SSCBS scope and the PaperWise name.
  - Iterated the plan in chat: added a CMS, Supabase and auth; added then removed paid access; narrowed the launch to SSCBS; named it PaperWise.
  - Downloaded 12 BMS PDFs from dupyq.online into `BMS PYQs (dupyq)/` at the user's request: Sem 3 Intro to Business Analytics (2), Macroeconomics (7), Sem 1 Fundamentals of Management (3).
  - Reviewed the Two19 Labs brand (website, repo, OneStop) for the design direction above.
  - Did NOT read or update context.md during most of this session (protocol miss); backfilled here.
- **Next steps / Open items:**
  - User creates a Supabase project (Mumbai), runs `supabase link`, and puts keys in `.env.local` themselves.
  - Phase 1 foundation.
  - Open decisions: BMS-only soft launch or all three programmes; confirm dupyq terms before bulk collection.
  - Update the PRD doc to match the current plan if the user wants it.

### 2026-11-30 — Auth, reports, practice redesign, deploy setup (Claude Code)
- **Done:**
  - **Commits** (on `main`): 77d299c foundation, b1843bc auth, e85e19f reports + practice redesign.
  - **Auth:** sign-up / login / forgot / reset / account with 6-digit email codes (verifyOtp; links also work via `/auth/callback?token_hash=`), and Google via `signInWithOAuth`.
  - **Public config:** the Supabase URL and publishable key are hardcoded defaults in `src/lib/supabase/env.ts`, so Vercel needs no env vars.
  - **Reports:** `question_reports` table. Anonymous insert is allowed; a trigger snapshots the question text and throttles at 25/hour per question.
    - Student: Report button on every card.
    - CMS: `/admin/reports` inbox, ReportsPanel in the question editor (take down / resolve all & publish / resolve or dismiss one), sidebar badge, bank filter.
  - **Solutions:** table plus SolutionSlot (published only; "coming soon" otherwise).
  - **Practice page:** redesigned in an Afterboards-like layout. Focus view uses `?q=N`, list view uses `?view=list`; KeyNav handles A/D/P/B/S.
  - **Supabase auth settings:**
    - Site URL `https://paperwise.two19labs.in`; redirects for localhost, production, `*-two19-labs-projects.vercel.app` and `paperwise-pearl.vercel.app`.
    - OTP 6 digits, 30 min; minimum password 8; secure password change ON.
    - Custom SMTP form filled (smtp-relay.brevo.com:587, sender connect@two19labs.in, user b25459001@smtp-brevo.com) **but NOT saved**: the user must paste the Brevo SMTP key and save.
  - **Vercel:** project `paperwise` (team two19-labs-projects) created from Two19Labs/dupyq; domain `paperwise.two19labs.in` added. **The first deploy is blocked by Vercel's email verification code** (the user's).
  - **Test data:** one test report exists on FOM Nov-Dec 2025 Q1(b) ("TEST report from Claude…"). Dismiss it in the CMS.
- **Blocked on user:**
  - The Vercel verification code.
  - GoDaddy CNAME `paperwise` → `cde3eb513ebe9283.vercel-dns-017.com` (the extension can't open GoDaddy).
  - The Brevo SMTP key in Supabase.
  - The Google OAuth client (the extension can't open Google Cloud Console), then the client ID and secret in Supabase.
  - Signing up and making the account admin.
- **After SMTP is saved:** paste the `supabase/templates/*.html` templates (subjects in `supabase/templates/README.md`) and raise the email rate limit (Brevo allows 300/day, shared across Two19 projects).

### 2026-11-30 — Foundation build (Claude Code)
- **What was done:** scaffolded the Next.js app and wrote the Supabase schema/RLS/seed, the student site, the login/tracking features (user re-enabled login: free filtering, account for tracking) and the full CMS. Verified with `tsc` and `next build`, and smoke-tested the dev server without keys.
- **Scope change from user:** SSCBS (BMS, BBA FIA, B.Sc CS) + SRCC (B.Com (H), BA (H) Economics); semesters 1, 3, 5, 7 first; other semesters show "Coming soon".
- **Next steps:**
  - User sets up Supabase: URL + anon key in `.env.local`, `npx supabase login`, `npx supabase link`, `npx supabase db push --include-seed`, auth redirect URLs, then signs up and is made admin.
  - Then: the content pipeline (dupyq collection for the 5 programmes, odd semesters) once dupyq terms are confirmed.
- **Gotchas:**
  - No Docker on this machine, so there's no local Supabase.
  - npm pulled TypeScript 7 by default; it's pinned to 5.
  - Python isn't installed.
  - Bash heredocs containing JSX with apostrophes broke once; prefer the Write tool for TSX.

### 2026-11-30 — Vercel deploy live
- First production deploy is live at https://paperwise-pearl.vercel.app (home, subject, practice, login/signup/forgot = 200; /admin and /dashboard 307 to /login). Auto-deploys on push to main.
- paperwise.two19labs.in does NOT resolve yet: waiting on the user's GoDaddy CNAME `paperwise` -> `cde3eb513ebe9283.vercel-dns-017.com`.
- Still pending on the user: Brevo SMTP password + Save (Supabase Auth > Emails), Google OAuth client + enable the Google provider, sign up so they can be made admin.
- 2026-11-30 later: GoDaddy CNAME added; https://paperwise.two19labs.in is LIVE (200, HSTS, Vercel). Brevo SMTP saved in Supabase. All 5 branded auth templates applied (confirm, recovery, reauth, magic link [URL slug magic-link-or-otp], email change), applied by setting monaco model + subject input via JS. Email rate limit left at 30/h (Brevo 300/day is shared with OneStop).
- Remaining: user signs up -> make admin via SQL; Google OAuth client + enable provider; full live E2E.

### 2026-11-30 — Google OAuth + design overhaul planned
- Google Cloud project "PaperWise" (sacred-epigram-516310-b0, account two19labs@gmail.com): consent screen External + In production, client "PaperWise web" created. User must paste Client ID/secret into Supabase Google provider.
- Added /privacy and /terms (LegalPage component) + footer links (commit 718e5d1).
- User says the current design is too Two19-brand. Proposed overhaul (awaiting approval): OneStop-style light UI (bg #f6f6f4, white cards, border #e7e6e2, ink #1a1a19, muted #55534d, blue #0f3ffe, Archivo 400-800 sentence case, radius 8-12, no shadows), left-sidebar app shell, flow Home(search college) -> College -> Degree(sem tabs) -> Subject(Papers/Questions/Units tabs) -> Paper viewer, plus /analyzer (Afterboards-style filters + insights). Needs exam_papers.pdf_url + Supabase Storage bucket for PDFs.

### 2026-11-30 — Design overhaul SHIPPED (OneStop style)
- **Look:** light only. Tokens live in tailwind.config.ts as plain hex: paper #f6f6f4, card #fff, ink #1a1a19, ink-soft #55534d, ink-faint #8a877f, line #e7e6e2, hover #efeeeb, blue #0f3ffe. Archivo for everything, JetBrains Mono only for Q numbers. No serif, no dark mode, no "//" tags. globals.css has .btn-primary (blue), .btn-ghost, .btn-soft, .chip/.chip-on, .pill-{blue,green,amber,red,grey}, .seg (segmented control), .card, .card-hover.
- **Frame:** student pages live in the `src/app/(site)/` route group (URLs unchanged). Its layout = components/shell/AppShell (left sidebar: Home, Browse, Analyzer, My progress, plus "What is PaperWise?", About/Contact and a login/profile card; phone = top bar + bottom TabBar). components/shell/PageHeader (back arrow, title, sub, crumbs, actions) + SectionTitle; components/shell/Footer = OneStop credit line (Aditya Singhani & Manthan Kabra LinkedIn, Two19 Labs, About, Contact, Privacy, Terms). Auth pages stay outside the group (AuthShell = logo + centred card + Footer). CMS keeps its own sidebar.
- **Flow:** / (greeting, stats, CatalogSearch: college search with aliases + subject search, RecentSubjects from localStorage) → /browse → /[college] (degree cards with semester dots) → /[college]/[programme]?sem= (subject cards, practiced bar if logged in) → /s/[slug]?tab=papers|questions|units (units tab = marks-per-unit bars + heatmap) → /paper/[id]. /about added.
- **Analyzer** (/analyzer): params college, programme, sem, subject (slugs) narrow scope; facets year (no subject) / paper (subject), unit (subject only), marks, type, mine; search, sort (newest|oldest|marks|unit), view (list|practice), i (practice index), limit (paging by 30). Loads all published questions in scope and filters in JS (fine at current scale; move to SQL/RPC when a scope reaches thousands). Facet counts respect other active filters. Insights strip: marks by unit (or by subject), coverage, type mix. Saved filters need a subject (saved_filters.course_id NOT NULL); query stored WITHOUT subject, links are /analyzer?subject=<slug>&<query>. /s/[slug]/practice now redirects to the Analyzer (q→i).
- **My progress** (/dashboard) is public: logged out = sign-up pitch; logged in = pick college+degree+semester (writes profiles.college_id/programme_id/semester) then "Your subjects" with progress + Continue/Analyze, doubts, bookmarks, saved filters, reports. Middleware no longer protects /dashboard.
- lib/data.ts getCatalog() returns the whole college→degree→subject tree with counts (used by most pages).
- PDFs intentionally left out (user decision); no pdf_url yet.
- Windows gotcha: an orphaned `next dev` keeps folders locked and corrupts .next; kill the PID on the port (Get-NetTCPConnection) and rm -rf .next before building.
- 2026-11-30 later: Analyzer rebuilt in the **Afterboards analyser format** (user loves it; copy the format, keep our look): header card (title "<Subject> Past Year Papers" + keyboard hint + Share/Subject page buttons); left column of cards = Subject picker (college/degree/sem chips + subject list, folded once chosen), Papers (Select all + 2-col checkbox grid; no `paper` param = all), Questions (folds: Units, Marks, Question type, Bookmarks, Attempt, Saved filters); right = numbered strip (current = ink, practiced green, doubt amber) + "View unit distribution →" drawer (?dist=1, units × question types + total + marks, sort via dsort), search, One by one (default) / All (?view=list), question card with coloured tag pills, body in an inner bordered box, separate solution box. Analyzer now always needs a subject (no cross-subject results); the no-subject state lists subjects. Sort control removed.
- 2026-11-30: **Admin = email allowlist** (like OneStop / SSCBS OS). Migration 20261130150000_staff_emails.sql (APPLIED live): table public.staff_emails(email lowercase PK, role editor|admin), RLS on with no policies + revoked from anon/authenticated (browser can't read/change it). is_staff() now = signed-in user whose VERIFIED email is in staff_emails. Trigger on staff_emails syncs profiles.role (app UI/requireStaff read role); handle_new_user sets role from the list at sign-up. Add staff: `insert into public.staff_emails (email, role) values ('x@y.com','editor');` remove: delete row. Current admin: adityasinghani1610@gmail.com. Users still can't set their own role (column grants exclude role).

### 2026-11-30 — Content pipeline plan proposed (awaiting go)
- User wants: every SSCBS (BMS, BBA FIA, B.Sc CS) + SRCC (B.Com H, BA Eco H) PYQ for sems 1/3/5/7, every question extracted into the CMS with unit tags against the latest UGCF syllabus, and a public **Paper repository** (/papers) to search and download PDFs.
- Findings: DU's official bank is the Examination Branch Question Paper Bank (qb.exam.du.ac.in, about 8-9k papers). dupyq.online has no terms page (/terms is a 404), and its PDFs sit on Google Drive. Syllabi: du.ac.in NEP UGCF syllabi page and appendices (Commerce UGCF revised 27.01.2026), plus sscbs.du.ac.in.
- Proposed: host PDFs sourced from the official QB (dupyq only for discovery/cross-check); import via an admin-session CMS bulk-import page (no service key needed); exam_papers already has pdf_path/source_url; Supabase Storage bucket `papers` (watch the free tier's 1 GB storage / 5 GB egress; Cloudflare R2 as fallback).
- 2026-11-30 Step 1 BUILT: migration 20261130160000_import_repository.sql (APPLIED: questions.review_note, questions.off_syllabus, public storage bucket `papers` 50MB/pdf-only, staff-only write policies; NO unique index on exam_papers because the seed has true duplicates). CMS /admin/import (ImportClient + import/actions.ts; format in src/lib/importFormat.ts: kind subject|paper, every question carries marks; status published if confidence>=0.8 && no review_note && marks && (unit||off_syllabus)). PDFs upload from the browser with the admin session to papers/<subject>/<file>.pdf. CMS sidebar grouped (Content / Catalogue / Students) with Review queue badge; review_note shown in the question table. /papers repository (chips: college, degree, sem, year; NEP/CBCS/Both, default NEP; "sourced from DU Examination Branch" header link). Analyzer has a NEP/CBCS/Both switch (param scheme). pdfUrl() in lib/supabase/env.ts. qb.exam.du.ac.in has a broken TLS certificate (Chrome blocks it, and curl -k was refused by the safety check) so dupyq.online is the PDF source.
- 2026-11-30 content run: import path that needs no login = SQL functions import_subject/import_paper (migration 20261130170000, APPLIED; execute revoked from web roles). Flow: write JSON → node scripts/to-sql.mjs → commit+push → in Supabase SQL editor tab, JS fetches raw.githubusercontent.com/Two19Labs/dupyq/<sha>/content/sql/<batch>.sql into monaco → Run (confirm the "destructive" dialog). PDF tooling lives in $TEMP/pw-tools (pdfjs-dist + @napi-rs/canvas): pdftext.mjs (text layer) and render.mjs (page PNGs to read). dupyq PDFs carry dupyq watermark → never hosted; /print/paper/[id] makes a clean PaperWise copy (Download PDF buttons use it when no pdf_path). The API content filter blocks long verbatim textbook case studies: write one paper per file and store such cases as summaries with review_note "Case text condensed". Progress: content/PROGRESS.md.

### 2026-12-01 — Supabase Egress & Vercel Spike Diagnosis (Antigravity)
- **Vercel metrics observed (Dec 1–2):** 332K Function Invocations, 326K CDN Requests, 3h 19m / 4h Fluid Active CPU (99.8% `paperwise`), 4.53 GB Fast Origin Transfer, 10.22 GB Fast Data Transfer, **only 48 ISR Reads**, vs **349 Web Analytics Events**.
- **Root causes found in `src/`:**
  1. `src/middleware.ts` runs on every non-image route (`matcher: ["/((?!...))"]`) and calls `await supabase.auth.getUser()` on every request (even anonymous visitors/bots), blocking CDN caching and multiplying Supabase Auth calls.
  2. `src/app/(site)/layout.tsx` (via `force-dynamic` + `AppShell` calling `getSession()`/`cookies()`) and every `(site)` page has `export const dynamic = "force-dynamic"`, forcing every navigation, `<Link>` prefetch, and bot hit into a Serverless Function (0% ISR/CDN caching).
  3. `getCatalog()` (`src/lib/data.ts`) runs 8 uncached queries on almost every navigation, pulling all rows of `questions (course_id)`, `exam_papers (course_id)`, `units (course_id)` to count in JS.
  4. `AnalyzerClient.tsx` (`onMouseEnter` at L392) prefetches `loadBundle()` directly from browser → Supabase (bypassing Next.js/Vercel cache) with `select("*")` on `questions`, `exam_papers`, `units`.
  5. Duplicate queries (`papers/page.tsx`, `s/[slug]/page.tsx`) + no `robots.ts` to block combinatoric `/analyzer?...` and `/papers?...` crawler hits.
- **3-Phase Plan proposed (awaiting user go):**
  - Phase 1: Scope `middleware.ts` to `/admin/:path*` and `/account/:path*`; remove `force-dynamic` from `(site)/layout.tsx` and public pages (use ISR `revalidate = 3600` + client-side `UserNavChip` for auth state); add `robots.ts` + check Vercel Logs/Firewall for Dec 1 bot spike.
  - Phase 2: Cache `getCatalog()` + public data with `unstable_cache` (cookie-less anon client) + `get_catalog_counts()` RPC; move Analyzer public bundle behind CDN-cached `/api/subject-bundle/[courseId]`; remove `onMouseEnter` prefetch; replace `select("*")` and deduplicate queries; add `prefetch={false}` on dense `<Link>` grids.
  - Phase 3: Revalidate tags from `/admin` + add a "Refresh public cache" button in `/admin` for after SQL-editor imports.

### 2026-12-02 — Spike ROOT CAUSE confirmed: GPTBot crawl (Claude Code)
- **Vercel Firewall > Bot Management (past day):** 99.8% of traffic is bots, **97K requests from `gptbot`** (OpenAI training crawler), 24 from oai-searchbot. Bot Protection = Off, AI Bots = Allow. Steady ~1 req/s, 24/7.
- **Observability > Functions (12h):** `/analyzer` 43K invocations / 43m Active CPU; `/s/[slug]/practice` 9.1K; `/papers` 1.3K; `/` only 4. Sample log: GPTBot GET `/analyzer?subject=bms-fundamentals-of-management&marks=9,6&type=short_note,long,case&unit=1,3,4&dist=1&view=list`, 619ms, 445MB, region **iad1** (Supabase is ap-southeast-1, so every query crosses the Pacific).
- **Why GPTBot finds endless URLs:** the pre-`ca58698` Analyzer/practice pages rendered every filter chip as `<a href>` with query params; GPTBot harvested that combinatorial URL space and is draining the queue. The current Analyzer emits no filter links, but old URLs keep coming.
- **No robots.txt:** `/robots.txt` (and sitemap.xml, wp-login.php…) falls into the `/[college]` dynamic route and returns a 200 HTML page (running getCatalog). Every response is `Cache-Control: private, no-store`, `X-Vercel-Cache: MISS`.
- **Measured Supabase payloads (uncompressed):** getCatalog ≈ 53 KB per call (34 KB is `questions.course_id` × 600 rows just to count); /papers ≈ 115 KB; all published `questions *` 447 KB. 2.3 GB/day ÷ ~55 KB ≈ the ~43K bot renders. Auth egress is tiny because getUser() with no cookie makes no network call.
- **Budget state (Dec 2):** Supabase egress 4.14 / 5 GB (cycle to Dec 18) → will cross within ~a day at this rate. Vercel Active CPU ~3h19m / 4h.
- **Plan given to user (awaiting go):** Phase 0 = Firewall AI Bots → Deny (needs user OK) + robots.ts/sitemap.ts + notFound in /[college]; Phase 1 = middleware matcher only /admin,/account,/dashboard, /s/*/practice as next.config redirect, vercel.json regions sin1, noindex/canonical on param URLs; Phase 2 = drop force-dynamic, client-side user chip, cached catalog via `catalog_counts()` RPC + unstable_cache, analyzer static shell + CDN-cached per-subject bundle route, trimmed selects; Phase 3 = revalidateTag from admin + "Refresh public cache" button.

### 2026-12-02 — Bot-proofing SHIPPED (Claude Code), commit 3abf8a9
- **Context:** project is postponed to the next academic semester (little student traffic expected). Goal: no crawler can drain the free Vercel/Supabase limits. Full ISR/static-page conversion (old "Phase 2" pages part) was intentionally NOT done; pages are still `force-dynamic`, but their Supabase reads are cached.
- **Cached public data** (`src/lib/data.ts`): `getCatalog`, `getCourse`, `getSubjectBundle`, `getCourseQuestions`, `getCourseSolutions`, `getPaper`, `getPaperIndex`, `getPublicBundle` (Analyzer) use the cookie-less anon client `src/lib/supabase/public.ts` inside `unstable_cache` (tag `"public"`, revalidate 3600). Only user-specific reads stay live: `getMarks`, `loadMine` (marks + saved filters, `src/lib/analyzer.ts`), dashboard/account, programme-page practiced counts. **Never put user-specific data through `cached()`.** Unused helpers (getColleges, getProgrammeSubjects, countPublished, getSolutions…) were deleted.
- **Invalidation:** every admin action (`refreshAll()` in `src/app/admin/actions.ts`) and `/admin/import` call `revalidateTag("public")`. New **"Refresh public cache"** button on `/admin` (server action `refreshPublicCache`) for SQL-editor imports; `content/HANDOFF.md` step 9 updated.
- **Middleware:** skips the Supabase client when there's no `sb-` cookie (anon + bots); `/admin` and `/account` without a cookie → /login. Dotted paths → 404.
- **`/s/:slug/practice`** → permanent redirect in `next.config.ts` (page file deleted); query string passes through (old `q` is ignored).
- **`vercel.json` regions `sin1`**: verified live (`x-vercel-id` bom1>sin1, was iad1).
- **Vercel Firewall:** Bot Protection = **Challenge** (unverified bots/scrapers/headless/curl get challenged; browsers and verified bots like Googlebot, OAI-SearchBot pass). AI Bots toggles left on Log. Custom rule "Block GPTBot" stays. Bot Management showed 6.1K/day unknown bots too (ai_scraper 2.5K, headless_chrome 1.4K, automated_browser 1K, http_library 701).
- **Gotchas:** curl/scripts against the live site now get challenged (verify in a real browser). Link-preview fetchers (WhatsApp etc.) may be challenged if not on Vercel's verified list; re-check at relaunch and switch Bot Protection to Log if previews break. `notFound()` pages still return 200 (loading.tsx streaming).
- **Verified:** local prod build smoke test (all public pages 200 with data, repeat hits ~40ms from cache, redirect 308, /admin → login) and live in Chrome (all pages 200, Analyzer shows questions, probe blocked at edge).
- **Left for relaunch (optional):** make public pages static/ISR (remove force-dynamic, client-side user chip) so real-traffic spikes cost ~nothing on Vercel too; `catalog_counts()` RPC.

### 2026-12-02 — Phase 0 SHIPPED: GPTBot blocked (Claude Code)
- **User decision:** block GPTBot (OpenAI training crawler) only; keep OAI-SearchBot / ChatGPT-User (ChatGPT search), Google, Bing. Do NOT flip Vercel's "AI Bots → Deny" toggle (it would also block ChatGPT search).
- **Vercel Firewall custom rule "Block GPTBot"** (published): User Agent contains `GPTBot` → Deny. Verified live: GPTBot UA → 403, OAI-SearchBot and Chrome → 200. Blocked requests aren't billed.
- **Commit 87407d6:** `src/app/robots.ts` (GPTBot Disallow /; all others disallow `/analyzer?`, `/papers?`, `/s/*/practice`, `/print/`, `/admin`, `/account`, `/dashboard`, `/auth/`, `/no-access`), `src/app/sitemap.ts` (cookie-less supabase-js client, revalidate 1 day, 87 canonical URLs), middleware returns 404 for any path with a file extension (bot probes) and its matcher now excludes robots.txt/sitemap.xml/manifest.webmanifest.
- **Gotcha:** `notFound()` in `(site)` pages still returns HTTP **200** because `(site)/loading.tsx` streams the shell first. Fix properly in Phase 2 (static params / no streaming for unknown slugs).
- **Next (awaiting go):** Phase 1 (middleware only on /admin,/account,/dashboard; /s/*/practice as next.config redirect; vercel.json regions sin1; noindex on param URLs), then Phase 2 caching. Check Firewall > Bot Management in a day to confirm bot traffic dropped, and Supabase egress stays under 5 GB before Dec 18.

### 2026-11-30 — BMS Sem 3 Content Run (Antigravity)
- **Done (11 of 16 BMS Sem 3 subjects live on `paperwise.two19labs.in`):**
  - Created `content/subjects/bms/sem3.json` for all 16 BMS Sem 3 subjects (downloaded & extracted missing `GBM DSE1-3` syllabi from `academicaffairs.du.ac.in`).
  - Deleted empty seeded placeholders for `bms-introduction-to-business-analytics` and `bms-macroeconomics`.
  - Imported & verified live:
    - DSCs: `Introduction to Business Analytics` (1 paper, 14/0), `Macroeconomics` (6 papers: 2 UGCF + 4 CBCS, 64/0), `Organisational Behaviour` (2 papers, 22/3; #5359 missing middle page(s) in source PDF).
    - GEs: `Finance for Non-Finance Executives` (1 paper, 12/0), `Wealth Management` (2 papers, 29/0), `Fundamentals of Marketing Management` (4 unique papers, 63/0; skipped dup & Hindi scan), `Dynamics of Start Ups` (3 papers, 41/0; skipped 2 miscategorized Economics of Start Ups files #4697).
    - Marketing DSEs: `Retail Management` (3 unique papers, 38/0), `Marketing of Services` (2 papers, 20/5; long Dr. Beckett & Jet Airways textbook cases condensed in review), `E-Commerce` (2 papers, 26/0).
    - Finance DSEs: `Project Appraisal, Financing and Control` (3 papers, 38/0).
- **Gotchas / Notes:**
  - Use `node scripts/to-sql.mjs ... > file.sql` (not `npm run content:sql`) so the `.sql` file has no leading npm banner lines.
  - PowerShell `npm` is blocked by execution policy; use `npm.cmd`.
- **Next:**
  - Remaining 5 BMS Sem 3 DSEs: `Insurance` (2 unique papers), `Financial Planning` (1 BMS paper #9864; #11211 is SEC), `Global Marketing` (2 unique papers), `Geopolitics and International Trade` (1 paper), `International Trade and Documentation` (1 paper). Then BMS Sem 5.

### 2026-11-30 — Logo prompt for ChatGPT (Claude Code)
- Wrote a detailed ChatGPT image-gen prompt for a PaperWise logo in the Two19 family (Archivo ExtraBold sentence-case wordmark, blue #0f3ffe square-full-stop motif, flat page/sheet icon, ink #1a1a19, paper #f6f6f4). Given in chat only; no files changed.
- Current logo lives in `src/components/Wordmark.tsx` (inline SVG page mark + "Paper**wise**"). When the user picks a generated concept, redraw it as SVG there and update the favicon.

### 2026-11-30 — Official logo applied (Claude Code)
- User supplied the official logo (blue page icon with folded corner + two white bars; wordmark "Paper" ink + "Wise" blue, capital W). Original saved at `public/brand/paperwise-logo.png`.
- `src/components/Wordmark.tsx`: vector redraw. `LogoMark` (SVG, viewBox 0 0 198 213), `LogoType` (Archivo 900, tracking -0.03em, font-stretch 104%, which needs `axes: ["wdth"]` on Archivo in layout.tsx), `Logo` lockup with sizes sm/md/lg and `href={null}` for a non-link. Used in AppShell, AuthShell, admin layout and the print page.
- Icons/meta: `src/app/icon.svg` (favicon), `apple-icon.png`, `opengraph-image.png` + `twitter-image.png` (1200x630), `manifest.ts`; `metadataBase` set in layout. PNGs were cut from the official image with PowerShell System.Drawing (no Python here).
- `public/brand/`: paperwise-logo.png (original), paperwise-logo-tight.png (cropped), paperwise-logo-email.png (360px, shown at 180), paperwise-mark.svg.
- Email templates in `supabase/templates/` use an <img> of `https://paperwise.two19labs.in/brand/paperwise-logo-email.png`. All 5 were re-applied in Supabase Auth > Emails (body + PaperWise subjects) on 2026-11-30 by patching the monaco model via JS and clicking Save changes. Template URL slugs: confirm-sign-up, magic-link-or-otp, change-email-address, reset-password, reauthentication.
- Brand spelling confirmed by user: **PaperWise** (capital W). All UI copy, titles, emails and docs renamed (the applied init migration comment left as is).

### 2026-11-30 — Analyzer rebuilt as an instant client app (Afterboards filter bar)
- **Why:** each click was a server round trip (force-dynamic page + catalog/session/questions/marks/solutions queries), so filters lagged by seconds.
- **Now:** `src/app/(site)/analyzer/page.tsx` only sends a compact catalog + (on deep links) the subject bundle. `src/components/analyzer/AnalyzerClient.tsx` holds all state, filters in memory, and syncs the URL with `history.replaceState` (no navigation). Subject data comes from `loadBundle()` in `src/lib/analyzer.ts` (one round of parallel queries using `!inner` embeds for topics, question_topics, solutions, marks; works with server or browser client), cached per subject and prefetched on subject hover.
- **Afterboards behaviour copied:** picker reveals step by step (College → Degree → Semester → Subject), then collapses to the subject + "Change". Papers card = fold titled with the subject: **NEP (UGCF) / CBCS (old) checkboxes**, Select All, 2-col paper grid. Picking a subject in-app starts with NO papers ticked ("Choose the papers…" empty state); deep links without `paper` select all papers. Questions card folds start closed (Units, Marks 3-col, Question type, Bookmarks, Attempt, Saved filters); ticking a unit reveals its topics (filter `topic=<ids>`). "Filters applied!" toast. Native checkboxes with blue accent.
- **URL params:** subject | college/programme/sem (before a subject), scheme (absent=NEP, cbcs, all, none), paper (absent=all, `none`, or ids), unit (numbers), topic (ids), marks, type, mine, search, view=list, i, dist, dsort. `view=practice` from old links is dropped.
- Removed unused `KeyNav.tsx` and `analyzer/SearchBox.tsx` (keyboard + search now live in AnalyzerClient). MarkButtons got an optional `onChange` so the number strip colours update live.
- Added `src/app/(site)/loading.tsx` skeleton so sidebar navigation responds immediately; `@keyframes fadein` in globals.css.
