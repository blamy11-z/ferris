// node eval/doses.mjs CANS OUT [SAVE]   the numbers on each label (the dose, the strength, the dates) that came out wrong or not at all, and whether their line was marked as unsure
import { readFileSync, writeFileSync } from "node:fs"; import { join } from "node:path"; import { spawnSync } from "node:child_process"; import { createWorker } from "tesseract.js"; import { mode, read } from "../src/core/read.js"; import { share } from "../src/core/share.js"; import { readPicture } from "./lib.mjs"; import { words } from "./score.mjs";
const [cans, out, save] = process.argv.slice(2), truth = JSON.parse(readFileSync(join(cans, "truth.json"))), ws = await Promise.all([1, 2, 3].map(() => createWorker("eng", 1, { langPath: "node_modules/@tesseract.js-data/eng/4.0.0_best_int", cacheMethod: "none", gzip: true })));
const png = ({ data, width, height }) => spawnSync("ffmpeg", ["-v", "error", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${width}x${height}`, "-i", "-", "-frames:v", "1", "-f", "image2pipe", "-c:v", "png", "-"], { input: Buffer.from(data.buffer, data.byteOffset, data.byteLength), maxBuffer: 1e9 }).stdout;
const see = share(ws, async (w, p, one) => { await w.setParameters({ tessedit_pageseg_mode: mode(one) }); return (await w.recognize(png(p), {}, { blocks: true })).data; }), result = { numbers: 0, lost: [] };
for (const t of truth) {
  const about = JSON.parse(readFileSync(join(out, t.id + ".json"))), r = await read({ ...readPicture(join(out, t.id + ".png")), paper: about.paper, whole: about.closed, join: about.join }, see);
  // Where a printed line came out as two, both halves count.
  const lines = r.panels.flatMap((p) => p.lines.map((l) => l.words.flatMap((q) => words(q.text).map((text) => ({ text, sure: q.sure }))))), pairs = [...lines, ...lines.slice(1).map((l, i) => [...lines[i], ...l])];
  for (const printed of t.lines) {
    const want = words(printed), numbers = want.filter((q) => /\d/.test(q)); result.numbers += numbers.length; if (!numbers.length) continue; const many = (l, x) => l.filter((y) => y === x).length;
    const best = pairs.map((l) => ({ l, hit: want.filter((x) => l.some((y) => y.text === x)).length })).sort((a, b) => b.hit - a.hit || a.l.length - b.l.length)[0].l, gone = numbers.filter((x) => many(numbers, x) > many(best.map((y) => y.text), x));
    if (gone.length) result.lost.push({ id: t.id, printed, gone, read: best.map((y) => y.text + (y.sure ? "" : "?")).join(" "), marked: best.some((y) => !y.sure) });
  }
}
for (const l of result.lost) console.log(l.marked ? "marked" : "SILENT", l.id, l.printed, "=>", l.read); console.log(result.numbers, "numbers,", result.lost.length, "lines with a wrong or lost one,", result.lost.filter((l) => !l.marked).length, "of them not marked");
if (save) writeFileSync(save, JSON.stringify(result, null, 1)); await Promise.all(ws.map((w) => w.terminate()));
