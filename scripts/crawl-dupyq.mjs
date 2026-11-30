// Builds content/inventory/dupyq.tsv: every past paper dupyq lists for our degrees and semesters.
// Polite: one request at a time with a pause. Usage: node scripts/crawl-dupyq.mjs
import fs from "node:fs";

const BASE = "https://www.dupyq.online";
const PROGS = {
  bms: "bachelor-of-management-studies",
  "bba-fia": "bachelor-of-business-administration-financial-investment-analysis",
  "bcom-hons": "bcom-hons",
  "ba-economics-hons": "ba-hons-economics",
};
const SEMS = (process.argv[2] ?? "1,3,5,7").split(",").map(Number);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(path) {
  for (let i = 0; i < 3; i++) {
    const r = await fetch(BASE + path, { headers: { "user-agent": "Mozilla/5.0 (paperwise-catalog)" } });
    if (r.ok) return r.text();
    await sleep(2000);
  }
  throw new Error("failed " + path);
}
const hrefs = (html) => [...html.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => [m[1], m[2].replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim()]);

const rows = [["programme", "semester", "subject", "subject_slug", "year", "code", "drive_id", "dupyq_paper"].join("\t")];
for (const [prog, slug] of Object.entries(PROGS)) {
  for (const sem of SEMS) {
    const html = await get(`/papers/${slug}/semester-${sem}`);
    const subs = new Map();
    for (const [h, t] of hrefs(html)) {
      if (new RegExp(`^/papers/${slug}/[^/]+$`).test(h) && !h.includes("semester-") && /\d+ papers?$/.test(t)) subs.set(h, t.replace(/\s*\d+ papers?$/, "").trim());
    }
    console.error(`${prog} sem ${sem}: ${subs.size} subjects`);
    for (const [h, name] of subs) {
      await sleep(300);
      const links = hrefs(await get(h));
      for (let i = 0; i < links.length; i++) {
        const [ph, txt] = links[i];
        if (!ph.startsWith("/paper/") || !/^\d{4}$/.test(txt)) continue;
        let code = "", drive = "";
        for (let j = i + 1; j < Math.min(i + 8, links.length); j++) {
          const hj = links[j][0];
          if (!code && hj.startsWith("/paper-code/")) code = hj.split("/").pop();
          const m = hj.match(/drive\.google\.com\/file\/d\/([^/?"]+)/);
          if (m) { drive = m[1]; break; }
        }
        rows.push([prog, sem, name, h.split("/").pop(), txt, code, drive, ph.split("/").pop()].join("\t"));
      }
    }
  }
}
const uniq = [...new Set(rows)];
fs.mkdirSync("content/inventory", { recursive: true });
fs.writeFileSync("content/inventory/dupyq.tsv", uniq.join("\n") + "\n");
console.error(`saved ${uniq.length - 1} rows`);
