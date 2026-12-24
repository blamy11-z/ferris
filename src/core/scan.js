import { calibrate, findMoving, rescale } from "./unroll.js";
import { Follower } from "./follow.js";
import { Strip } from "./strip.js";

export function grey(rgba, W, H, by = 1) {
  const w = (W / by) | 0, h = (H / by) | 0, out = new Float32Array(w * h), n = by * by;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0;
    for (let j = 0; j < by; j++) for (let i = 0; i < by; i++) { const o = ((y * by + j) * W + x * by + i) * 4; s += rgba[o] * 0.299 + rgba[o + 1] * 0.587 + rgba[o + 2] * 0.114; }
    out[y * w + x] = s / n;
  }
  return out;
}
export const scaled = (g, k) => ({ ...g, cx: g.cx * k, R: g.R * k, y0: g.y0 * k, top: g.top * k, bottom: g.bottom * k });

/** Blocks of the picture where something changed during the turn. The room and the table never change; the label does. */
export function changing(some, w, h, block = 8, least = 6) {
  const n = some.length, bw = Math.ceil(w / block), bh = Math.ceil(h / block), hot = new Uint8Array(bw * bh);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; let s = 0, q = 0; for (let k = 0; k < n; k++) { const v = some[k][i]; s += v; q += v * v; }
    if (q / n - (s / n) ** 2 > least * least) hot[((y / block) | 0) * bw + ((x / block) | 0)]++;
  }
  const out = new Uint8Array(w * h), on = (i, j) => i >= 0 && j >= 0 && i < bw && j < bh && hot[j * bw + i] > 4;
  for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) {
    let near = false; for (let q = -1; q <= 1 && !near; q++) for (let p = -1; p <= 1; p++) if (on(i + p, j + q)) { near = true; break; }
    if (near) for (let y = j * block; y < Math.min(h, (j + 1) * block); y++) out.fill(1, y * w + i * block, y * w + Math.min(w, (i + 1) * block));
  }
  return out;
}
/** Hides (-1) every pixel that belongs to the room. */
export function only(img, mask) { const o = new Float32Array(img); for (let i = 0; i < o.length; i++) if (!mask[i]) o[i] = -1; return o; }

/** Whole recorded turn -> flat label. `frames` are RGBA pictures. */
export function scan(frames, W, H, opts = {}) {
  const by = Math.max(1, Math.round(Math.max(W, H) / 450)), small = frames.map((f) => grey(f, W, H, by)), w = (W / by) | 0, h = (H / by) | 0;
  const every = Math.max(1, Math.floor(small.length / 14)), some = small.filter((_, i) => i % every === 0);
  const guess = opts.guess ? scaled(opts.guess, 1 / by) : findMoving(some, w, h);
  const mask = changing(some, w, h), live = small.map((f) => only(f, mask));
  const gap = Math.max(1, Math.round(small.length / 50)), at = [0.12, 0.3, 0.48, 0.66, 0.84].map((q) => Math.floor(q * (small.length - gap - 1)));
  let g = calibrate(at.map((i) => [live[i], live[i + gap]]), live.filter((_, i) => i % Math.ceil(live.length / 24) === 0), w, h, guess), poses, loop;
  const sample = small.filter((_, i) => i % Math.ceil(small.length / 50) === 0);
  for (let pass = 0; pass < 4; pass++) {
    const f = new Follower(g, w, h, sample, { speed: g.step / gap }); poses = small.map((img) => f.add(img)); loop = f.loop();
    // One whole turn must measure 360 degrees. If it does not, the can is wider or narrower than thought.
    const off = loop.turn / (2 * Math.PI); if (loop.score < 0.5 || Math.abs(off - 1) < 0.012) break;
    g = rescale(g, off);
  }
  const G = scaled(g, by), angles = poses.map((p) => p.angle), span = Math.max(...angles) - Math.min(...angles);
  const strip = new Strip(G, W, H, { turns: (2 * span) / (2 * Math.PI) + 0.4 }); poses.forEach((p, i) => strip.paint(frames[i], p.angle, p.lift, p.roll));
  return { g: G, guess: scaled(guess, by), poses, loop, strip, spanDeg: (span * 180) / Math.PI, turnDeg: (loop.turn * 180) / Math.PI, held: poses.filter((p) => p.held).length / poses.length };
}
