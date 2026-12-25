// TAIL=14 FAR=10.5 node eval/live.mjs OUTDIR video...   the way of the page: pictures come one by one, and it stops by itself soon after the first print has come round again
import { mkdirSync, writeFileSync } from "node:fs"; import { basename, join } from "node:path"; import { readVideo, savePng } from "./lib.mjs"; import { Live } from "../src/core/live.js";
const [out, ...videos] = process.argv.slice(2), tail = +(process.env.TAIL || 14), far = +(process.env.FAR || 10.5), rate = +(process.env.RATE || 15); mkdirSync(out, { recursive: true });
for (const v of videos) {
  const id = basename(v).replace(/\.\w+$/, ""), { frames, W, H } = readVideo(v, { fps: 0, turn: "", size: 900 }), live = new Live(W, H, { most: 240, tail, far }); let n = 0; for (const f of frames) { if (live.add(f, (n++ * 1000) / rate).phase === "closed") break; }
  const r = live.finish(), l = r.label; savePng(join(out, id + ".png"), l); writeFileSync(join(out, id + ".json"), JSON.stringify({ id, frames: n, of: frames.length, closed: r.closed, torn: r.torn, degrees: r.degrees, turnDeg: +r.scan.turnDeg.toFixed(1), loopScore: +r.scan.loop.score.toFixed(3), paper: !!l.paper, join: l.join ?? null })); console.log(id, "pictures", n, "of", frames.length, r.closed ? "whole" : r.torn ? "TORN" : `PART ${Math.round(r.degrees)}`, "turn", r.scan.turnDeg.toFixed(1), "loop", r.scan.loop.score.toFixed(2));
}
