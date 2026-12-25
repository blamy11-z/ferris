// node eval/read.mjs CANS OUT RESULT id...   reads each label three ways: best single frame, unrolled, and the flat original
import { readFileSync, writeFileSync } from "node:fs"; import { join } from "node:path"; import { createWorker } from "tesseract.js";
import { spawnSync } from "node:child_process"; import { score } from "./score.mjs";
const [cans, out, result, ...ids] = process.argv.slice(2), truth = Object.fromEntries(JSON.parse(readFileSync(join(cans, "truth.json"))).map((r) => [r.id, r]));
const w = await createWorker("eng", 1, { langPath: "node_modules/@tesseract.js-data/eng/4.0.0_best_int", cacheMethod: "none", gzip: true });
const look = "format=gray,normalize=blackpt=black:whitept=white:smoothing=0,scale=iw*1.5:-1:flags=lanczos"; // the same for photo, strip and flat label
const read = async (img) => (await w.recognize(img)).data.text, rows = [];
// Every word with how sure the reader is of it (0-100).
const sure = (d) => d.blocks.flatMap((b) => b.paragraphs.flatMap((p) => p.lines.map((l) => l.words.map((x) => [x.text, Math.round(x.confidence)]))));
const png = (args) => spawnSync("ffmpeg", ["-v", "error", ...args, "-f", "image2pipe", "-c:v", "png", "-"], { maxBuffer: 1e9 }).stdout;
for (const id of ids) {
  const t = truth[id], flat = score(t.lines, await read(png(["-i", join(cans, id + "-flat.png"), "-vf", look]))), { data } = await w.recognize(png(["-i", join(out, id + ".png"), "-vf", look]), {}, { text: true, blocks: true }), ours = score(t.lines, data.text);
  // The usual way gets every chance: 12 photos all the way around. `photo` is the single best one,
  // `album` takes every line from whichever of the 12 photos read it best.
  if (process.env.QUICK) { rows.push({ id, words: ours.all, unrolled: ours.hit, flat: flat.hit, lines: sure(data) }); continue; }
  const shots = []; for (let k = 0; k < 12; k++) shots.push(await read(png(["-ss", String(k * 0.9), "-i", join(cans, id + ".mp4"), "-frames:v", "1", "-vf", look])));
  const photo = Math.max(...shots.map((x) => score(t.lines, x).hit)), album = score(t.lines, shots.join("\n")).hit;
  rows.push({ id, words: ours.all, photo, album, unrolled: ours.hit, flat: flat.hit, arc: t.textArcDeg, glare: t.glare, missed: ours.missed, lines: sure(data) });
}
writeFileSync(result, JSON.stringify(rows)); await w.terminate();
