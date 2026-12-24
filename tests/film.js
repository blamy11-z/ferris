import { project } from "../src/core/unroll.js";
/** A small drawn can with a made-up pattern on it, turned `turn` degrees in front of a still room. Seeded, so every run is the same. */
export function film({ W = 360, H = 360, R = 118, d = 6.3, turn = 400, frames = 90, seed = 7 } = {}) {
  let s = seed; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32), LW = 1400, LH = 420, label = new Uint8Array(LW * LH).fill(225);
  const box = (x, y, w, h, v) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) label[j * LW + (i % LW)] = v; };
  for (let line = 0; line < 9; line++) { let x = 0; while (x < LW) { const w = 10 + ((rnd() * 46) | 0); if (rnd() > 0.3) box(x, 24 + line * 44, w, 20, 30 + ((rnd() * 60) | 0)); x += w + 8 + ((rnd() * 16) | 0); } }
  const room = new Uint8Array(W * H); for (let y = 0; y < H; y += 12) for (let x = 0; x < W; x += 12) { const v = 70 + rnd() * 70; for (let j = 0; j < 12; j++) for (let i = 0; i < 12; i++) room[(y + j) * W + x + i] = v; }
  const g = { cx: W / 2, R, d, y0: H / 2 }, F = R * Math.sqrt(d * d - 1), S = LW / (2 * Math.PI), out = [];
  for (let t = 0; t < frames; t++) {
    const px = new Uint8Array(W * H * 4), at = ((turn * Math.PI) / 180) * (t / (frames - 1)); g.cx = W / 2 + 2 * Math.sin(t * 0.13);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const u = (x - g.cx) / F, q = (u * d) / Math.sqrt(1 + u * u), o = (y * W + x) * 4; let v = room[y * W + x];
      if (Math.abs(q) < 0.999) { const p = Math.asin(q) - Math.atan(u), h = ((y - g.y0) * (d - Math.cos(p))) / F, ly = Math.round(h * S + LH / 2); if (ly >= 0 && ly < LH) v = label[ly * LW + (((Math.round((p + at) * S) % LW) + LW) % LW)] * (0.55 + 0.45 * Math.cos(p)); else if (Math.abs(h) < LH / 2 / S + 0.12) v = 150 * Math.cos(p); }
      px[o] = px[o + 1] = px[o + 2] = v; px[o + 3] = 255;
    }
    out.push(px);
  }
  return { frames: out, W, H };
}
