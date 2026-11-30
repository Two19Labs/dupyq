// Prints the text layer of a PDF (empty output means it's a pure scan).
import fs from "node:fs";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
const data = new Uint8Array(fs.readFileSync(process.argv[2]));
const doc = await getDocument({ data, verbosity: 0 }).promise;
let out = "";
for (let i = 1; i <= doc.numPages; i++) {
  const page = await doc.getPage(i);
  const tc = await page.getTextContent();
  let line = "", lastY = null;
  for (const it of tc.items) {
    const y = Math.round(it.transform[5]);
    if (lastY !== null && Math.abs(y - lastY) > 3) { out += line.trimEnd() + "\n"; line = ""; }
    line += it.str + (it.hasEOL ? "" : "");
    lastY = y;
  }
  out += line.trimEnd() + `\n--- page ${i}/${doc.numPages} ---\n`;
}
process.stdout.write(out);
