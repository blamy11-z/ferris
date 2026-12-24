// node eval/unroll.mjs OUTDIR video...   unrolls each video, writes <name>.png and <name>.json
import { mkdirSync, writeFileSync } from "node:fs"; import { basename, join } from "node:path";
import { readVideo, savePng } from "./lib.mjs"; import { scan } from "../src/core/scan.js"; import { cutLabel } from "../src/core/cut.js";
const [out, ...videos] = process.argv.slice(2), { FPS, TURN, SIZE } = process.env; mkdirSync(out, { recursive: true });
for (const v of videos) {
  const id = basename(v).replace(/\.\w+$/, ""), { frames, W, H } = readVideo(v, { fps: +(FPS || 0), turn: TURN || "", size: +(SIZE || 900) }), t = performance.now(), r = scan(frames, W, H);
  const [a, b] = r.strip.range(), closed = r.loop.score > 0.5 && Math.abs(r.turnDeg - 360) < 12, label = cutLabel(r.strip, closed ? r.loop.turn : 0);
  savePng(join(out, id + ".png"), label); 
  const f = (x, n = 2) => +x.toFixed(n);
  writeFileSync(join(out, id + ".json"), JSON.stringify({ id, W, H, frames: frames.length, cx: f(r.g.cx, 1), R: f(r.g.R, 1), d: f(r.g.d), y0: f(r.g.y0, 1), fit: f(r.g.fit, 3), held: f(r.held, 3), turnDeg: f(r.turnDeg, 1), loopScore: f(r.loop.score, 3), closed, range: [f(a, 4), f(b, 4)], scale: f(r.strip.scale, 3), ms: Math.round(performance.now() - t) }));
  console.log(id, "guess", r.guess.cx.toFixed(0), r.guess.R.toFixed(0), "->", r.g.cx.toFixed(0), r.g.R.toFixed(0), "d", r.g.d.toFixed(1), "fit", r.g.fit.toFixed(2), "held", r.held.toFixed(2), "span", r.spanDeg.toFixed(0), "turn", r.turnDeg.toFixed(1), "loop", r.loop.score.toFixed(2), Math.round(performance.now() - t) + "ms");
}
