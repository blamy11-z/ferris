import { density, fixedPart, flattenLight, likeness, peak, without } from "./unroll.js";

const VIEW = 0.55, FOCUS = 0.2, BANDS = 4;

/**
 * Follows the turning can and grows a grey strip as it goes. Each new frame is laid on the part of the strip
 * that is already there, and its angle, height and tilt are corrected before it is added. Where the strip is
 * still empty (print that is only just coming round) the previous frame stands in for it.
 */
export class Follower {
  /** `some`: a few frames from the turn, used to learn what never moves (shadows, edges, glare). `turns`: room to keep each way. */
  constructor(g, w, h, some, { speed = 0, turns = 1.6 } = {}) {
    this.g = g; this.w = w; this.h = h; const k = (this.scale = density(g));
    this.h0 = (g.top - g.y0) / k; this.h1 = (g.bottom - g.y0) / k;
    this.rows = Math.round((this.h1 - this.h0) * k); this.cols = Math.round(2 * VIEW * k); this.tall = Math.floor(this.rows / BANDS); this.light = Math.round(0.14 * k);
    this.zero = Math.ceil(turns * 2 * Math.PI * k); this.wide = this.zero * 2;
    this.sum = new Float32Array(this.wide * this.rows); this.weight = new Float32Array(this.wide * this.rows);
    this.fixed = fixedPart(some.map((f) => flattenLight(this.sample(f, { lift: 0, roll: 0 }), this.cols, this.rows, this.light)));
    this.at = { angle: 0, lift: 0, roll: 0 }; this.speed = speed; this.count = 0; this.before = null;
  }
  /** The part of a grey frame that faces the camera, flattened. Along one column the picture position is a straight line, so it is stepped, not recomputed. */
  sample(img, pose) {
    const { g, w, h, cols, rows, scale, h0 } = this, F = g.R * Math.sqrt(g.d * g.d - 1), f = new Float32Array(cols * rows), sin = Math.sin(pose.roll), cos = Math.cos(pose.roll);
    for (let c = 0; c < cols; c++) {
      const p = -VIEW + (c + 0.5) / scale, q = F / (g.d - Math.cos(p)), X = q * Math.sin(p), Y = q * (h0 + 0.5 / scale - pose.lift), dx = (-q / scale) * sin, dy = (q / scale) * cos;
      let x = g.cx + X * cos - Y * sin, y = g.y0 + X * sin + Y * cos;
      for (let k = c, end = rows * cols; k < end; k += cols, x += dx, y += dy) {
        if (x < 0 || y < 0 || x >= w - 1 || y >= h - 1) { f[k] = -1; continue; }
        const x0 = x | 0, y0 = y | 0, a = x - x0, b = y - y0, j = y0 * w + x0, up = img[j] + (img[j + 1] - img[j]) * a, low = img[j + w] + (img[j + w + 1] - img[j + w]) * a;
        f[k] = up + (low - up) * b;
      }
    }
    return f;
  }
  print(img, pose) { return without(flattenLight(this.sample(img, pose), this.cols, this.rows, this.light), this.fixed); }
  start(angle) { return this.zero + (angle - VIEW) * this.scale; }

  /** `gap`: time since the picture before, in usual steps. A camera that skipped some pictures has turned further than one step. */
  add(img, gap = 1) {
    const { cols, rows, tall, scale, sum, weight, wide } = this, first = this.count === 0;
    let at = { angle: this.at.angle + this.speed * gap, lift: this.at.lift * 0.99, roll: this.at.roll * 0.85 }, fit = first ? 1 : 0, sureOf = 0;
    for (let turn = 0; turn < 2 && !first; turn++) {
      const f = this.print(img, at), begin = this.start(at.angle), c0 = Math.round(begin), off = begin - c0, m = new Float32Array(cols * rows), slip = c0 - this.before.start;
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const x = c0 + c, o = r * wide + x, k = r * cols + c, q = c + slip;
        if (x >= 0 && x < wide && weight[o] > 0.05) m[k] = sum[o] / weight[o]; else if (q >= 0 && q < cols) m[k] = this.before.f[r * cols + q]; else f[k] = 0;
      }
      let sw = 0, sx = 0, sy = 0, sr = 0, srr = 0, sxr = 0, good = 0; const near = turn ? 2 : this.count < 5 ? 8 : 6;
      for (let b = 0; b < BANDS; b++) {
        const A = m.subarray(b * tall * cols, (b + 1) * tall * cols), B = f.subarray(b * tall * cols, (b + 1) * tall * cols), v = (x, y) => likeness(A, B, cols, tall, x, y, 2); let best = -2, bx = 0, by = 0;
        for (let again = 0; again < 2; again++) {
          for (let dx = -near; dx <= near; dx++) { const s = v(dx, by); if (s > best) { best = s; bx = dx; } }
          for (let dy = -2; dy <= 2; dy++) { const s = v(bx, dy); if (s > best) { best = s; by = dy; } }
        }
        // A band votes only if its print says where it is: sliding it a little must make the match clearly worse.
        const sure = best - Math.max(v(bx - 5, by), v(bx + 5, by)); fit = Math.max(fit, best);
        if (best < 0.5 || sure < 0.12) continue;
        const X = bx + peak(v(bx - 1, by), best, v(bx + 1, by)) - off, Y = by + peak(v(bx, by - 1), best, v(bx, by + 1)), k = best * sure, mid = this.h0 + ((b + 0.5) * tall) / scale;
        sw += k; sx += k * X; sy += k * Y; sr += k * mid; srr += k * mid * mid; sxr += k * X * mid; good++; sureOf = Math.max(sureOf, sure);
      }
      if (!good) break;
      // Tilt is held close to zero (a ridge of 0.15) so that two bands that disagree cannot swing the label round.
      const cx = sx / sw, cr = sr / sw, tilt = good > 1 ? (sxr / sw - cx * cr) / (srr / sw - cr * cr + 0.15) : 0;
      const next = at.angle + (cx - tilt * cr) / scale, change = Math.abs(next - this.at.angle - this.speed * gap);
      if (this.count > 5 && change > (0.014 + 0.4 * Math.abs(this.speed)) * Math.max(1, gap)) { sureOf = 0; break; } // a hand does not stop dead between two frames
      at = { angle: next, lift: at.lift + sy / sw / scale, roll: Math.max(-0.045, Math.min(0.045, at.roll + tilt / scale)) };
    }
    const held = first || sureOf > 0; // false over a blank stretch: the can is assumed to keep its speed
    if (held && !first) this.speed = 0.5 * this.speed + (0.5 * (at.angle - this.at.angle)) / gap;
    this.at = at; this.count++; this.paint(this.print(img, at), at);
    return { ...at, fit, held };
  }
  /** Goes back to an earlier frame, to follow the turn the other way from there. */
  rewind(img, pose, speed) { this.at = { angle: pose.angle, lift: pose.lift, roll: pose.roll }; this.speed = speed; this.before = { f: this.print(img, this.at), start: Math.round(this.start(pose.angle)) }; }
  /** How much print this frame shows. */
  richness(img) { const f = this.print(img, { lift: 0, roll: 0 }); let s = 0; for (let i = 0; i < f.length; i += 3) s += Math.min(60, Math.abs(f[i])); return s; }
  paint(f, at) {
    const { cols, rows, scale, sum, weight, wide } = this, begin = this.start(at.angle); this.before = { f, start: Math.round(begin) };
    for (let c = 1; c < cols - 1; c++) {
      const x = Math.ceil(begin) + c, from = x - begin, k = from | 0, a = from - k; if (x < 0 || x >= wide || k + 1 >= cols) continue;
      const n = Math.exp(-(((-VIEW + (from + 0.5) / scale) / FOCUS) ** 2));
      for (let r = 0; r < rows; r++) { const o = r * wide + x; sum[o] += (f[r * cols + k] * (1 - a) + f[r * cols + k + 1] * a) * n; weight[o] += n; }
    }
  }
  /** Compares the start of the strip with its end: after a full turn the same print comes round again. */
  loop() {
    const { rows, scale, sum, weight, wide } = this, seen = (x) => weight[(rows >> 1) * wide + x] > 0.4; let a = 0, b = wide - 1; while (a < b && !seen(a)) a++; while (b > a && !seen(b)) b--;
    const full = 2 * Math.PI * scale; let best = { score: -1, turn: 0 }; if (b - a < full * 0.8) return { ...best, from: a, to: b };
    const long = b - a, base = new Float32Array(long * rows); for (let r = 0; r < rows; r++) for (let c = 0; c < long; c++) { const i = r * wide + a + c; base[r * long + c] = weight[i] > 1e-3 ? sum[i] / weight[i] : 0; }
    /** Likeness of the first n columns with the n columns that start `gap` later, the later ones slid up or down by dy. */
    const like = (gap, n, dy, step) => {
      let sa = 0, sb = 0, sab = 0, saa = 0, sbb = 0, m = 0;
      for (let r = Math.max(0, -dy), end = Math.min(rows, rows - dy); r < end; r += step) { let i = (r + dy) * long, j = r * long + gap; for (const stop = i + n; i < stop; i++, j++) { const x = base[i], y = base[j]; sa += x; sb += y; sab += x * y; saa += x * x; sbb += y * y; } m += n; }
      const va = saa - (sa * sa) / m, vb = sbb - (sb * sb) / m; return va > 1e-3 && vb > 1e-3 ? (sab - (sa * sb) / m) / Math.sqrt(va * vb) : -1;
    };
    const first = Math.round(full * 0.76), last = Math.min(Math.round(full * 1.3), Math.floor(long - 0.2 * scale)), found = [], most = Math.round(1.1 * scale);
    for (let gap = first; gap <= last; gap++) {
      const n = Math.min(long - gap, most); let s = -1; for (let dy = -12; dy <= 12; dy += 2) s = Math.max(s, like(gap, n, dy, 3));
      found.push(s * Math.min(1, 0.45 + (0.55 * n) / (0.6 * scale))); // a longer overlap is better proof
    }
    // Only a true peak counts: a best value at the very edge of the search is a coincidence, not a full turn.
    for (let i = 2; i < found.length - 2; i++) if (found[i] > best.score && found[i] >= found[i - 1] && found[i] >= found[i + 1] && found[i] - Math.min(...found.slice(Math.max(0, i - 8), i + 9)) > 0.15) best = { score: found[i], turn: (first + i) / scale };
    if (best.score > 0) { // how much higher or lower the print sits one turn later
      const gap = Math.round(best.turn * scale), n = Math.min(long - gap, most); let top = -2, at = 0; for (let dy = -14; dy <= 14; dy++) { const s = like(gap, n, dy, 2); if (s > top) { top = s; at = dy; } }
      best.lift = (at + peak(like(gap, n, at - 1, 2), top, like(gap, n, at + 1, 2))) / scale;
    }
    return { ...best, from: a, to: b };
  }
}
