// node eval/films.mjs RESULT film.mp4 ...   films of real things, taken the way the page takes a chosen video. Writes whether the circle was closed. FLATS=dir keeps the flat labels, TURN=transpose=1 is for things filmed lying down.
import { spawnSync } from "node:child_process"; import { writeFileSync } from "node:fs"; import { basename, join } from "node:path"; import { savePng } from "./lib.mjs"; import { Live } from "../src/core/live.js";
const [result, ...films] = process.argv.slice(2), { FLATS, TURN } = process.env, rows = [];
for (const film of films) {
  const { streams: [s], format } = JSON.parse(spawnSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height:format=duration", "-of", "json", film]).stdout), cut = Math.min(s.width, s.height), S = Math.min(cut, 900), step = Math.min(0.15, Math.max(1 / 30, format.duration / 240));
  const out = spawnSync("ffmpeg", ["-v", "error", "-threads", "1", "-i", film, "-vf", `${TURN ? TURN + "," : ""}crop=${cut}:${cut},fps=${1 / step},scale=${S}:${S}`, "-f", "rawvideo", "-pix_fmt", "rgba", "-"], { maxBuffer: 3e9 }).stdout, n = S * S * 4, live = new Live(S, S, { most: 240 }), id = basename(film).replace(/\.\w+$/, "");
  for (let i = 0; (i + 1) * n <= out.length && live.phase !== "closed"; i++) if (live.add(new Uint8ClampedArray(out.buffer, out.byteOffset + i * n, n).slice(), i * step * 1000).full) break;
  let row = { id, whole: false, degrees: 0 }; try { const r = live.finish(); if (r.degrees >= 60 && r.held >= 0.35) row = { id, whole: r.closed, degrees: r.degrees, turn: +r.scan.turnDeg.toFixed(1) }; if (FLATS) savePng(join(FLATS, id + ".png"), r.label); } catch {} rows.push(row); console.log(JSON.stringify(row));
}
writeFileSync(result, JSON.stringify(rows, null, 1));
