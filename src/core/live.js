import { calibrate, findMoving } from "./unroll.js";
import { Follower } from "./follow.js";
import { changing, grey, only, scan, scaled } from "./scan.js";
import { cutLabel } from "./cut.js";

const deg = (r) => (r * 180) / Math.PI;

/**
 * The same unroller, fed one picture at a time while the can is still turning.
 *
 *   look    the first pictures are only collected; nothing has turned far enough to measure
 *   turn    the can has been found, every new picture lengthens the strip
 *   closed  the first print has come round again: stop filming
 *
 * What is shown while filming is a preview. `finish()` goes over all pictures once more with `scan`,
 * which is the version that was measured in results/.
 */
export class Live {
  constructor(W, H, { least = 20, most = 260 } = {}) {
    this.W = W; this.H = H; this.by = Math.max(1, Math.round(Math.max(W, H) / 450)); this.w = (W / this.by) | 0; this.h = (H / this.by) | 0;
    this.least = least; this.most = most; this.frames = []; this.small = []; this.poses = []; this.phase = "look"; this.follower = null; this.moved = 0; this.tried = 0; this.speeds = [];
  }
  /** rgba: one picture, W x H. Returns what a screen or a voice needs to know. */
  add(rgba) {
    if (this.phase === "closed" || this.frames.length >= this.most) return this.status();
    const s = grey(rgba, this.W, this.H, this.by), last = this.small.at(-1); this.frames.push(rgba); this.small.push(s);
    this.light = mean(s); this.moved = last ? 0.7 * this.moved + 0.3 * change(last, s) : 0;
    if (this.follower) { this.follow(s); this.watch(); }
    else if (this.small.length >= this.least && this.small.length - this.tried >= 6) this.find();
    return this.status();
  }
  find() {
    this.tried = this.small.length; const n = this.small.length, some = this.small.filter((_, i) => i % Math.ceil(n / 14) === 0), guess = findMoving(some, this.w, this.h);
    if (!(guess.R > this.w * 0.08) || guess.bottom - guess.top < this.h * 0.12) return;
    const mask = changing(some, this.w, this.h, 8, 4), live = this.small.map((f) => only(f, mask)), gap = Math.max(1, Math.round(n / 14)), at = [0.1, 0.3, 0.5, 0.7, 0.95].map((q) => Math.floor(q * (n - gap - 1)));
    const g = calibrate(at.map((i) => [live[i], live[i + gap]]), live.filter((_, i) => i % Math.ceil(n / 24) === 0), this.w, this.h, guess);
    if (g.fit < 0.35 || Math.abs(g.step) < 0.004) return; // nothing that turns
    this.g = g; this.phase = "turn"; this.follower = new Follower(g, this.w, this.h, this.small.filter((_, i) => i % Math.ceil(n / 24) === 0), { speed: g.step / gap });
    for (const f of this.small) this.follow(f);
  }
  follow(s) { const p = this.follower.add(s), before = this.poses.at(-1); this.poses.push(p); if (before) { this.speeds.push(Math.abs(p.angle - before.angle)); if (this.speeds.length > 8) this.speeds.shift(); } }
  watch() {
    const a = this.poses.map((p) => p.angle), span = Math.max(...a) - Math.min(...a);
    if (span < 5.2 || this.poses.length % 4) return; const loop = this.follower.loop(); if (loop.score > 0.62) { this.loop = loop; this.phase = "closed"; }
  }
  status() {
    const p = this.poses.at(-1), a = this.poses.map((q) => q.angle), span = a.length ? Math.max(...a) - Math.min(...a) : 0, held = this.poses.slice(-8), speed = this.speeds.length ? this.speeds.reduce((x, y) => x + y, 0) / this.speeds.length : 0;
    let say = null; if (this.light < 35) say = "dark"; else if (this.phase === "turn" && held.length === 8 && held.filter((q) => q.held).length < 3) say = "lost"; else if (this.phase === "turn" && speed > 0.13) say = "fast"; else if (this.phase === "turn" && this.speeds.length === 8 && speed < 0.004) say = "still";
    return { phase: this.phase, say, angle: p ? deg(p.angle) : 0, turned: Math.min(360, deg(span)), full: this.frames.length >= this.most, count: this.frames.length };
  }
  /** The grey strip so far, as an RGBA picture with a clear background where nothing has been seen. */
  preview() {
    const f = this.follower; if (!f) return null; const { wide, rows, sum, weight } = f; let a = 0, b = wide - 1; const seen = (x) => weight[(rows >> 1) * wide + x] > 0.05; while (a < b && !seen(a)) a++; while (b > a && !seen(b)) b--;
    const w = b - a + 1, data = new Uint8ClampedArray(w * rows * 4); for (let r = 0; r < rows; r++) for (let c = 0; c < w; c++) { const i = r * wide + a + c, o = (r * w + c) * 4, v = weight[i] > 1e-3 ? 128 + sum[i] / weight[i] : 0; data[o] = data[o + 1] = data[o + 2] = v; data[o + 3] = weight[i] > 1e-3 ? 255 : 0; }
    return { data, width: w, height: rows };
  }
  finish() { return settle(scan(this.frames, this.W, this.H, this.g ? { guess: scaled(this.g, this.by) } : {})); }
}

/** One finished label, and whether the whole way round was seen. */
export function settle(r) {
  const closed = r.loop.score > 0.5 && Math.abs(r.turnDeg - 360) < 12, label = cutLabel(r.strip, closed ? r.loop.turn : 0);
  return { label, closed, degrees: label.degrees, held: r.held, scan: r };
}
const mean = (a) => { let s = 0; for (let i = 0; i < a.length; i += 7) s += a[i]; return s / Math.ceil(a.length / 7); };
const change = (a, b) => { let s = 0; for (let i = 0; i < a.length; i += 5) s += Math.abs(a[i] - b[i]); return s / Math.ceil(a.length / 5); };
