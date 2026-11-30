// Renders PDF pages to PNG. Usage: node render.mjs <pdf> <outdir> [scale]
import fs from "node:fs";
import path from "node:path";
import { createCanvas } from "@napi-rs/canvas";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
const [pdf, outDir, scaleArg] = process.argv.slice(2);
const scale = Number(scaleArg) || 1.6;
fs.mkdirSync(outDir, { recursive: true });
const doc = await getDocument({ data: new Uint8Array(fs.readFileSync(pdf)), verbosity: 0 }).promise;
for (let i = 1; i <= doc.numPages; i++) {
  const page = await doc.getPage(i);
  const vp = page.getViewport({ scale });
  const canvas = createCanvas(Math.ceil(vp.width), Math.ceil(vp.height));
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport: vp }).promise;
  const out = path.join(outDir, `p${i}.png`);
  fs.writeFileSync(out, canvas.toBuffer("image/png"));
  console.log(out);
}
