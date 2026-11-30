// Downloads the PDFs listed in content/inventory/dupyq.tsv into content/raw-pdfs/ (gitignored).
// Usage: node scripts/download-pdfs.mjs <programme> [semesters e.g. 1,3]
import fs from "node:fs";
import path from "node:path";

const [prog, semArg] = process.argv.slice(2);
const sems = semArg ? semArg.split(",") : null;
const rows = fs.readFileSync("content/inventory/dupyq.tsv", "utf8").trim().split("\n").slice(1).map((l) => l.split("\t"));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const want = rows.filter(([p, s]) => (!prog || p === prog) && (!sems || sems.includes(s)));
const seen = new Set();
let ok = 0, skip = 0, bad = 0;
for (const [p, s, , slug, year, , drive] of want) {
  if (!drive || seen.has(drive)) continue;
  seen.add(drive);
  const dir = path.join("content/raw-pdfs", p, `sem${s}`, slug);
  const file = path.join(dir, `${year}-${drive.slice(0, 8)}.pdf`);
  if (fs.existsSync(file)) { skip++; continue; }
  fs.mkdirSync(dir, { recursive: true });
  try {
    const r = await fetch(`https://drive.usercontent.google.com/download?id=${drive}&export=download&confirm=t`);
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.subarray(0, 4).toString() !== "%PDF") { bad++; console.error("not a pdf:", p, s, slug, year, drive); continue; }
    fs.writeFileSync(file, buf);
    ok++;
  } catch (e) { bad++; console.error("failed:", drive, e.message); }
  await sleep(800);
}
console.error(`downloaded ${ok}, already had ${skip}, failed ${bad}`);
