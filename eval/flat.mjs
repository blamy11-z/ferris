// node eval/flat.mjs CANS id...   which words are missed when the flat original is read, to see what the reader itself costs
import { readFileSync } from "node:fs"; import { join } from "node:path"; import { spawnSync } from "node:child_process"; import { createWorker } from "tesseract.js"; import { mode, read, text } from "../src/core/read.js"; import { share } from "../src/core/share.js"; import { score } from "./score.mjs";
const [cans, ...ids] = process.argv.slice(2), truth = Object.fromEntries(JSON.parse(readFileSync(join(cans, "truth.json"))).map((r) => [r.id, r]));
const w = await createWorker("eng", 1, { langPath: "node_modules/@tesseract.js-data/eng/4.0.0_best_int", cacheMethod: "none", gzip: true });
const png = ({ data, width, height }) => spawnSync("ffmpeg", ["-v", "error", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${width}x${height}`, "-i", "-", "-frames:v", "1", "-f", "image2pipe", "-c:v", "png", "-"], { input: Buffer.from(data.buffer, data.byteOffset, data.byteLength), maxBuffer: 1e9 }).stdout;
const see = share([w], async (w, p, one) => { await w.setParameters({ tessedit_pageseg_mode: mode(one) }); return (await w.recognize(png(p), {}, { blocks: true })).data; });
for (const id of ids) {
  const flat = join(cans, id + "-flat.png"), [width, height] = spawnSync("ffprobe", ["-v", "error", "-show_entries", "stream=width,height", "-of", "csv=p=0", flat]).stdout.toString().trim().split(",").map(Number), b = spawnSync("ffmpeg", ["-v", "error", "-i", flat, "-f", "rawvideo", "-pix_fmt", "rgba", "-"], { maxBuffer: 1e9 }).stdout;
  const said = text(await read({ data: new Uint8ClampedArray(b), width, height }, see)), s = score(truth[id].lines, said); console.log(id, `${width}x${height}`, `${s.hit}/${s.all}`, JSON.stringify(s.missed), "|", said.replace(/\n+/g, " / ").slice(0, 700));
}
await w.terminate();
