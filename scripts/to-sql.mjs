// Turns content JSON files into one SQL script for the Supabase SQL editor.
// Usage: node scripts/to-sql.mjs <file-or-dir> [...] > out.sql
import fs from "node:fs";
import path from "node:path";

const files = [];
const walk = (p) => {
  if (fs.statSync(p).isDirectory()) for (const f of fs.readdirSync(p).sort()) walk(path.join(p, f));
  else if (p.endsWith(".json")) files.push(p);
};
for (const a of process.argv.slice(2)) walk(a);

const subjects = [], papers = [];
for (const f of files) {
  const data = JSON.parse(fs.readFileSync(f, "utf8"));
  for (const item of Array.isArray(data) ? data : [data]) (item.kind === "subject" ? subjects : papers).push(item);
}
// Dollar-quoting avoids any escaping problems with quotes in question text.
const lit = (o) => `$pw$${JSON.stringify(o)}$pw$::jsonb`;
const lines = [
  ...subjects.map((s) => `select public.import_subject(${lit(s)});`),
  ...papers.map((p) => `select public.import_paper(${lit(p)});`),
];
process.stdout.write(lines.join("\n") + "\n");
console.error(`${subjects.length} subjects, ${papers.length} papers, ${files.length} files`);
