// node eval/photos.mjs CANS RESULT id...   the same reader the page uses, on 12 ordinary photos taken all the way around, and on the flat original
import { readFileSync, writeFileSync } from "node:fs"; import { join } from "node:path"; import { spawnSync } from "node:child_process"; import { createWorker } from "tesseract.js"; import { mode, read, text } from "../src/core/read.js"; import { share } from "../src/core/share.js"; import { score } from "./score.mjs";
const [cans, result, ...ids] = process.argv.slice(2), truth = Object.fromEntries(JSON.parse(readFileSync(join(cans, "truth.json"))).map((r) => [r.id, r]));
const w = await createWorker("eng", 1, { langPath: "node_modules/@tesseract.js-data/eng/4.0.0_best_int", cacheMethod: "none", gzip: true }), rows = [];
const png = ({ data, width, height }) => spawnSync("ffmpeg", ["-v", "error", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${width}x${height}`, "-i", "-", "-frames:v", "1", "-f", "image2pipe", "-c:v", "png", "-"], { input: Buffer.from(data.buffer, data.byteOffset, data.byteLength), maxBuffer: 1e9 }).stdout;
const see = share([w], async (w, p, one) => { await w.setParameters({ tessedit_pageseg_mode: mode(one) }); return (await w.recognize(png(p), {}, { blocks: true })).data; });
const grab = (args, width, height) => { const b = spawnSync("ffmpeg", ["-v", "error", ...args, "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgba", "-"], { maxBuffer: 1e9 }).stdout; return { data: new Uint8ClampedArray(b), width, height: height ?? b.length / 4 / width }; };
for (const id of ids) {
  const t = truth[id], file = join(cans, id + ".mp4"), flat = join(cans, id + "-flat.png"), wide = +spawnSync("ffprobe", ["-v", "error", "-show_entries", "stream=width", "-of", "csv=p=0", flat]).stdout.toString().trim();
  const shots = []; for (let k = 0; k < 12; k++) shots.push(text(await read(grab(["-ss", String(k * 0.9), "-i", file], 900), see))); // eleven seconds, a little more than one turn
  const best = Math.max(...shots.map((x) => score(t.lines, x).hit)), all = score(t.lines, shots.join("\n")); rows.push({ id, words: all.all, photo: best, album: all.hit, flat: score(t.lines, text(await read(grab(["-i", flat], wide), see))).hit });
}
writeFileSync(result, JSON.stringify(rows)); await w.terminate();
