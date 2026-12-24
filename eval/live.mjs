// node eval/live.mjs video...   feeds each video to the live version, picture by picture, and prints what a person would see
import { basename } from "node:path"; import { readVideo } from "./lib.mjs"; import { Live } from "../src/core/live.js";
for (const v of process.argv.slice(2)) {
  const { frames, W, H } = readVideo(v), live = new Live(W, H); let found = 0, worst = 0, sum = 0, n = 0, closed = 0, findMs = 0; const said = {};
  for (const f of frames) { const t = performance.now(), had = !!live.follower, s = live.add(f), ms = performance.now() - t; if (!had && live.follower) { found = s.count; findMs = ms; } else { worst = Math.max(worst, ms); sum += ms; n++; } if (s.say) said[s.say] = (said[s.say] ?? 0) + 1; if (s.phase === "closed" && !closed) closed = s.count; }
  const t = performance.now(), r = live.finish(); console.log(basename(v), "found at", found, `(${findMs | 0} ms)`, "closed at", closed, "of", frames.length, "each", (sum / n).toFixed(1), "worst", worst | 0, "finish", (performance.now() - t) | 0, "whole", r.closed, JSON.stringify(said));
}
