import { calibrate, density, findMoving } from "./unroll.js";
import { Follower } from "./follow.js";
import { change, changing, coarse, grey, lively, moving, only, scan, scaled, STEP } from "./scan.js";
import { cutLabel } from "./cut.js";
import { Strip } from "./strip.js";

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
  constructor(W, H, { least = 20, most = 260, again = [45, 80, 115], tail = 14, far = 10.5 } = {}) {
    this.W = W; this.H = H; this.by = Math.max(1, Math.round(Math.max(W, H) / 450)); this.w = (W / this.by) | 0; this.h = (H / this.by) | 0;
    this.least = least; this.most = most; this.again = [...again]; this.tail = tail; this.far = far; this.frames = []; this.small = []; this.poses = []; this.phase = "look"; this.follower = null; this.tried = 0; this.speeds = []; this.times = []; this.thin = 0; this.changes = []; this.rough = []; this.before = null; this.idle = 0; this.rest = 0; this.waited = 0; this.clock = 0;
  }
  /** Steps between picture i and the one before it. */
  gap(i) { return i ? Math.max(0.2, Math.min(24, (this.times[i] - this.times[i - 1]) / STEP)) : 1; }
  /** Once the bottle is found, only the strip of the picture that faces the camera is kept, with room to spare. A phone could not hold a few hundred whole pictures. */
  trim(from = 0) {
    const g = scaled(this.g, this.by), tall = g.bottom - g.top, x = Math.max(0, Math.floor(g.cx - g.R * 0.66)), y = Math.max(0, Math.floor(g.top - tall * 0.22)), w = Math.min(this.W, Math.ceil(g.cx + g.R * 0.66)) - x, h = Math.min(this.H, Math.ceil(g.bottom + tall * 0.22)) - y;
    for (let i = from; i < this.frames.length; i++) { const f = this.frames[i]; if (f.data) continue; const data = new Uint8ClampedArray(w * h * 4); for (let r = 0; r < h; r++) data.set(f.subarray(((y + r) * this.W + x) * 4, ((y + r) * this.W + x + w) * 4), r * w * 4); this.frames[i] = { data, x, y, w, h }; }
  }
  /** A slow hand needs more room: every second picture goes, and from then on half as many are taken. */
  halve() {
    const keep = (_, i) => i % 2 === 0; this.shown = Math.ceil((this.shown ?? 0) / 2); this.tried >>= 1; this.thin++;
    for (const k of ["frames", "small", "rough", "times"]) this[k] = this[k].filter(keep); if (this.follower) this.poses = this.poses.filter(keep);
  }
  /** rgba: one picture, W x H. time: when it was taken, in milliseconds. Returns what a screen or a voice needs to know. */
  add(rgba, time = this.times.length ? this.times.at(-1) + STEP : 0) {
    if (this.phase === "closed") return this.status(); const lapse = time - this.clock; this.clock = time; time -= this.idle; if (this.thin && time - this.times.at(-1) < STEP * (2 ** this.thin - 0.5)) return this.status();
    const s = grey(rgba, this.W, this.H, this.by), c = coarse(s, this.w, this.h), last = this.rough.at(-1); if (this.before) { this.changes.push(change(this.before, c)); if (this.changes.length > 120) this.changes.shift(); } this.before = c; this.light = mean(s);
    if (this.changes.length > 12 && change(last, c) < lively(this.changes)) { this.rest++; this.waited += lapse; return this.status(); } // the bottle stands still: no new picture
    if (this.rest > 7) { this.idle += this.waited; time -= this.waited; } this.rest = 0; this.waited = 0; // after a real stop the turn goes on where it was; after a hiccup of the camera it has gone on in the meantime
    if (this.frames.length >= this.most && !this.ends) { if (this.thin > 1) return this.status(); this.halve(); }
    this.frames.push(rgba); this.small.push(s); this.rough.push(c); this.times.push(time);
    if (this.follower) { this.follow(s); if (this.small.length >= this.again[0]) { this.again.shift(); this.find(); } if (this.small.length >= 45) this.trim(this.small.length === 45 ? 0 : this.frames.length - 1); this.watch(); }
    else if (this.small.length >= this.least && this.small.length - this.tried >= 6) this.find();
    return this.status();
  }
  /** Drops the pictures from before the turn began. */
  wake() {
    const keep = moving(this.rough); if (keep.length === this.small.length) return; let t = 0; const times = keep.map((i, k) => (k ? (t += this.times[i] - this.times[i - 1]) : 0)), gone = this.times.at(-1) - this.times[0] - t;
    this.idle += gone; const first = this.times[0]; this.times = times.map((x) => x + first); for (const k of ["frames", "small", "rough"]) this[k] = keep.map((i) => this[k][i]); this.tried = Math.min(this.tried, this.small.length);
  }
  /** Measures the can from the pictures so far. Done again as the turn goes on: more of the turn gives a better measure. */
  find() {
    if (!this.follower) this.wake(); if (this.small.length < this.least) return; this.tried = this.small.length; const n = this.small.length, some = this.small.filter((_, i) => i % Math.ceil(n / 14) === 0), guess = findMoving(some, this.w, this.h);
    if (!(guess.R > this.w * 0.08) || guess.bottom - guess.top < this.h * 0.12) return;
    const mask = changing(some, this.w, this.h, 8, n < 40 ? 4 : 6), live = this.small.map((f) => only(f, mask)), gap = Math.max(1, Math.round(n / 50) + (n < 40 ? 1 : 0)), at = [0.1, 0.3, 0.5, 0.7, 0.95].map((q) => Math.floor(q * (n - gap - 1)));
    const g = calibrate(at.map((i) => [live[i], live[i + gap]]), live.filter((_, i) => i % Math.ceil(n / 24) === 0), this.w, this.h, guess);
    if (g.fit < 0.35 || Math.abs(g.step) < 0.004) return; // nothing that turns
    const next = new Follower(g, this.w, this.h, this.small.filter((_, i) => i % Math.ceil(n / 30) === 0), { speed: g.step / gap / this.gap(n >> 1) }), poses = this.small.map((f, i) => next.add(f, this.gap(i))), good = (list) => list.reduce((x, p) => x + (p.held ? p.fit : 0), 0) / list.length;
    if (this.follower && good(poses) < good(this.poses)) return; // the first measure was the better one
    this.g = g; this.phase = "turn"; this.follower = next; this.poses = poses; this.speeds = poses.slice(-9).map((p, i, l) => (i ? Math.abs(p.angle - l[i - 1].angle) / this.gap(n - l.length + i) : 0)).slice(1);
  }
  follow(s) { const gap = this.gap(this.times.length - 1), p = this.follower.add(s, gap), before = this.poses.at(-1); this.poses.push(p); if (before) { this.speeds.push(Math.abs(p.angle - before.angle) / gap); if (this.speeds.length > 8) this.speeds.shift(); } }
  watch() {
    if (this.ends) { if (this.frames.length >= this.ends) this.phase = "closed"; return; } // a little more than one turn, so that both ends of the label can be laid over each other
    const a = this.poses.map((p) => p.angle), span = Math.max(...a) - Math.min(...a);
    if (span > this.far) { this.phase = "closed"; return; } // well past a full turn: nothing new will come. While it turns a bottle can be measured up to 40% too fast, so the limit is not a tight one
    if (span < 5.2 || this.poses.length % 4) return; const loop = this.follower.loop(); if (loop.score > 0.62) { this.loop ??= loop; this.ends ??= this.frames.length + this.tail; }
  }
  status() {
    const p = this.poses.at(-1), a = this.poses.map((q) => q.angle), span = a.length ? Math.max(...a) - Math.min(...a) : 0, held = this.poses.slice(-8), speed = this.speeds.length ? this.speeds.reduce((x, y) => x + y, 0) / this.speeds.length : 0;
    let say = null; if (this.light < 35) say = "dark"; else if (this.phase === "turn" && this.rest > 7) say = "still"; else if (this.phase === "turn" && held.length === 8 && held.filter((q) => q.held).length < 3) say = "lost"; else if (this.phase === "turn" && speed > 0.13) say = "fast"; else if (this.phase === "turn" && this.speeds.length === 8 && speed < 0.004) say = "still";
    return { phase: this.phase, say, angle: p ? deg(p.angle) : 0, way: a.length > 1 ? Math.sign(p.angle - a[0]) : 0, turned: Math.min(360, deg(span)), full: this.thin > 1 && this.frames.length >= this.most, count: this.frames.length };
  }
  /** The label so far, in colour, as an RGBA picture with a clear background where nothing has been seen. */
  preview() {
    if (!this.g || !this.poses.length) return null;
    if (this.shownFor !== this.g) { const m = scaled(this.g, this.by), more = (m.bottom - m.top) * 0.09, g = { ...m, top: m.top - more, bottom: m.bottom + more }; this.shownFor = this.g; // the first guess of where the print ends is a tight one
      this.shown = 0; this.strip = new Strip(g, this.W, this.H, { scale: Math.min(density(g), 125), turns: 2.6 }); }
    for (; this.shown < this.poses.length; this.shown++) { const p = this.poses[this.shown]; if (p.held !== false) this.strip.paint(this.frames[this.shown], p.angle, p.lift, p.roll); }
    const [x0, x1] = this.strip.range(); return x1 > x0 ? this.strip.image(x0, x1) : null;
  }
  finish() {
    const { times, small } = this, r = settle(scan(this.frames, this.W, this.H, { times, small })); if (r.closed || !this.g) return r;
    const second = settle(scan(this.frames, this.W, this.H, { times, small, guess: scaled(this.g, this.by) })); return second.closed || second.degrees > r.degrees * 1.15 ? second : r;
  }
}

/** One finished label, and whether the whole way round was seen. `torn`: it was turned far enough, but the place where it starts again was not found. */
export function settle(r) {
  const label = cutLabel(r.strip, r.loop.score > 0.5 && Math.abs(r.turnDeg - 360) < 12 ? r.loop.turn : 0), closed = label.whole;
  return { label, closed, torn: !closed && label.degrees > 345, degrees: Math.min(360, label.degrees), held: r.held, scan: r };
}
const mean = (a) => { let s = 0; for (let i = 0; i < a.length; i += 7) s += a[i]; return s / Math.ceil(a.length / 7); };

