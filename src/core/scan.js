import { calibrate, density, findMoving, rescale } from "./unroll.js";
import { FAINT, Follower } from "./follow.js";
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
/** A grey picture as the averages of its 4 x 4 blocks: the grain of a camera evens out, the print does not. */
export function coarse(img, w, h, n = 4) {
  const W = (w / n) | 0, H = (h / n) | 0, o = new Float32Array(W * H); for (let y = 0; y < H * n; y++) for (let x = 0, r = ((y / n) | 0) * W; x < W * n; x++) o[r + ((x / n) | 0)] += img[y * w + x]; for (let i = 0; i < o.length; i++) o[i] /= n * n; return o;
}
/** How different two pictures are. */
export const change = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / a.length; };
/** What counts as movement: a part of what the livelier pictures of the turn show. */
export const lively = (changes) => 0.3 * ([...changes].sort((a, b) => b - a)[changes.length >> 2] ?? 0);
/**
 * People hold the bottle still before they turn it, and again when they stop. A label that stands still looks like part of
 * the room, so pictures in which nothing has moved on are left out. Takes `coarse` pictures, returns the numbers to keep.
 */
export function moving(small) {
  const least = lively(small.slice(1).map((s, i) => change(small[i], s))), keep = [0]; for (let i = 1; i < small.length; i++) if (change(small[keep.at(-1)], small[i]) >= least) keep.push(i);
  return keep;
}
/** Hides (-1) every pixel that belongs to the room. */
export function only(img, mask) { const o = new Float32Array(img); for (let i = 0; i < o.length; i++) if (!mask[i]) o[i] = -1; return o; }

/** Steps between pictures from their times in milliseconds: 1 is the usual fifteenth of a second. Without times every step is 1. */
export const steps = (times, n) => Array.from({ length: n }, (_, i) => (times && i ? Math.max(0.2, Math.min(24, (times[i] - times[i - 1]) / STEP)) : 1));
export const STEP = 1000 / 15;
const SPARE = 0.16;
const usual = (list) => [...list].sort((a, b) => a - b)[list.length >> 1];

/** Whole recorded turn -> flat label. `frames` are RGBA pictures; `times`, if known, is when each was taken. */
export function scan(frames, W, H, opts = {}) {
  const by = Math.max(1, Math.round(Math.max(W, H) / 450)), small = opts.small ?? frames.map((f) => grey(f, W, H, by)), w = (W / by) | 0, h = (H / by) | 0;
  const every = Math.max(1, Math.floor(small.length / 14)), some = small.filter((_, i) => i % every === 0);
  const guess = opts.guess ? scaled(opts.guess, 1 / by) : findMoving(some, w, h);
  const mask = changing(some, w, h), live = small.map((f) => only(f, mask));
  const gap = Math.max(1, Math.round(small.length / 50)), at = [0.12, 0.3, 0.48, 0.66, 0.84].map((q) => Math.floor(q * (small.length - gap - 1)));
  const pace = steps(opts.times, small.length);
  let g = calibrate(at.map((i) => [live[i], live[i + gap]]), live.filter((_, i) => i % Math.ceil(live.length / 24) === 0), w, h, guess), poses, loop, best = null;
  const sample = small.filter((_, i) => i % Math.ceil(small.length / 50) === 0);
  const follow = (g, pass) => {
    const f = new Follower(g, w, h, sample, { speed: g.step / gap / usual(pace) }), poses = new Array(small.length);
    // Begin where there is plenty of print to hold on to, follow to the end, then go back for the frames before it.
    let begin = 0, most = 0; for (let i = 0; i < small.length * 0.25; i += 2) { const v = f.richness(small[i]); if (v > most * 1.05) { most = v; begin = i; } }
    for (let i = begin; i < small.length; i++) poses[i] = f.add(small[i], pace[i]);
    if (begin) { const next = Math.min(begin + 3, small.length - 1); f.rewind(small[begin], poses[begin], -(poses[next].angle - poses[begin].angle) / pace.slice(begin + 1, next + 1).reduce((a, b) => a + b, 0)); for (let i = begin - 1; i >= 0; i--) poses[i] = f.add(small[i], pace[i + 1]); }
    const loop = f.loop(); opts.log?.({ pass, d: g.d, R: g.R, density: density(g), turn: (loop.turn * 180) / Math.PI, score: loop.score, fit: poses.reduce((a, p) => a + p.fit, 0) / poses.length, span: ((poses.at(-1).angle - poses[0].angle) * 180) / Math.PI, begin, step: g.step });
    return { g, poses, loop };
  };
  for (let pass = 0; pass < 4; pass++) {
    const now = follow(g, pass), { loop } = now;
    // One whole turn must measure 360 degrees. If it does not, the can is wider or narrower than thought.
    const off = loop.turn / (2 * Math.PI), miss = loop.score > 0.3 ? Math.abs(off - 1) + (loop.score < 0.5 ? 0.1 : 0) : 1;
    if (!best || miss < best.miss) best = { miss, ...now };
    if (loop.score <= 0.3 || miss < 0.012) break;
    g = rescale(g, off);
  }
  ({ g, poses, loop } = best);
  // The hand drifts up or down during the turn. The label must meet itself at the same height, so the drift is spread out evenly.
  if (loop.score >= 0.5) poses = poses.map((p) => ({ ...p, lift: p.lift + (loop.lift * p.angle) / loop.turn }));
  const G = scaled(g, by), angles = poses.map((p) => p.angle), span = Math.max(...angles) - Math.min(...angles);
  // Where the movement ends is not where the label ends: a short name on top moves little. So more is painted, and cutLabel finds the edge.
  const more = (G.bottom - G.top) * SPARE, strip = new Strip({ ...G, top: G.top - more, bottom: G.bottom + more }, W, H, { turns: (2 * span) / (2 * Math.PI) + 0.4 }); strip.top = Math.round((more / (G.bottom - G.top + 2 * more)) * strip.rows); strip.bottom = strip.rows - 1 - strip.top; poses.forEach((p, i) => strip.paint(frames[i], p.angle, p.lift, p.roll, p.held ? 1 : FAINT));
  return { g: G, guess: scaled(guess, by), poses, loop, strip, spanDeg: (span * 180) / Math.PI, turnDeg: (loop.turn * 180) / Math.PI, held: poses.filter((p) => p.held).length / poses.length };
}
