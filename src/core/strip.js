import { density } from "./unroll.js";

/** The flat label, painted from many frames. Every column prefers the frame that saw it head-on. */
export class Strip {
  /** `scale`: strip pixels per radian. `turns`: how much room to keep. */
  constructor(g, W, H, { scale = density(g), turns = 1.5, focus = 0.16 } = {}) {
    this.g = g; this.W = W; this.H = H; this.scale = scale; this.focus = focus;
    const s = density(g); this.h0 = (g.top - g.y0) / s; this.h1 = (g.bottom - g.y0) / s;
    this.rows = Math.round((this.h1 - this.h0) * scale); this.cols = Math.round(turns * 2 * Math.PI * scale); this.zero = this.cols >> 1;
    this.sum = new Float32Array(this.cols * this.rows * 3); this.weight = new Float32Array(this.cols * this.rows); this.seen = new Float32Array(this.cols);
  }
  /** `strength`: how much this picture counts. rgba: Uint8 picture, or a piece of it as { data, x, y, w, h }. angle and lift come from the tracker. */
  paint(from0, angle, lift = 0, roll = 0, strength = 1) {
    const piece = from0.data ? from0 : { data: from0, x: 0, y: 0, w: this.W, h: this.H }, rgba = piece.data, W = piece.w, H = piece.h, g = { ...this.g, cx: this.g.cx - piece.x, y0: this.g.y0 - piece.y };
    const { scale, rows, cols, sum, weight, focus } = this, F = g.R * Math.sqrt(g.d * g.d - 1), view = focus * 2.6, sin = Math.sin(roll), cos = Math.cos(roll);
    const from = Math.max(0, Math.ceil(this.zero + (angle - view) * scale)), to = Math.min(cols - 1, Math.floor(this.zero + (angle + view) * scale));
    for (let c = from; c <= to; c++) {
      const p = (c - this.zero) / scale - angle, k = F / (g.d - Math.cos(p)), X = k * Math.sin(p), near = Math.exp(-((p / focus) ** 2));
      if (g.cx + X < 0 || g.cx + X >= W - 1) continue;
      if (near > this.seen[c]) this.seen[c] = near;
      const Y = k * (this.h0 + 0.5 / scale - lift), dx = (-k / scale) * sin, dy = (k / scale) * cos; let x = g.cx + X * cos - Y * sin - dx, y = g.y0 + X * sin + Y * cos - dy;
      for (let r = 0; r < rows; r++) {
        x += dx; y += dy; if (x < 0 || x >= W - 1 || y < 0 || y >= H - 1) continue;
        const x0 = x | 0, fx = x - x0, y0 = y | 0, fy = y - y0, i = (y0 * W + x0) * 4, j = i + W * 4, o = r * cols + c;
        const w00 = (1 - fx) * (1 - fy), w10 = fx * (1 - fy), w01 = (1 - fx) * fy, w11 = fx * fy;
        const R = rgba[i] * w00 + rgba[i + 4] * w10 + rgba[j] * w01 + rgba[j + 4] * w11, G = rgba[i + 1] * w00 + rgba[i + 5] * w10 + rgba[j + 1] * w01 + rgba[j + 5] * w11, B = rgba[i + 2] * w00 + rgba[i + 6] * w10 + rgba[j + 2] * w01 + rgba[j + 6] * w11;
        const low = Math.min(R, G, B); // a glare stays in place while the label moves, so another frame saw this spot without it
        const w = near * strength * (low > 244 ? 0.02 : low > 225 ? 0.25 : 1);
        sum[o * 3] += R * w; sum[o * 3 + 1] += G * w; sum[o * 3 + 2] += B * w; weight[o] += w;
      }
    }
  }
  /** Which part of the turn has been seen, as [from, to] angles. */
  range() { let a = 0, b = this.cols - 1; while (a < b && this.seen[a] < 0.6) a++; while (b > a && this.seen[b] < 0.6) b--; return [(a - this.zero) / this.scale, (b - this.zero) / this.scale]; }
  /** RGBA picture of angles [a, b]. */
  image(a, b) {
    const c0 = Math.max(0, Math.round(this.zero + a * this.scale)), c1 = Math.min(this.cols, Math.round(this.zero + b * this.scale)), w = c1 - c0, out = new Uint8ClampedArray(w * this.rows * 4);
    for (let r = 0; r < this.rows; r++) for (let c = 0; c < w; c++) {
      const i = r * this.cols + c0 + c, o = (r * w + c) * 4, k = this.weight[i];
      if (k > 1e-6) { out[o] = this.sum[i * 3] / k; out[o + 1] = this.sum[i * 3 + 1] / k; out[o + 2] = this.sum[i * 3 + 2] / k; out[o + 3] = 255; }
    }
    return { data: out, width: w, height: this.rows };
  }
}
