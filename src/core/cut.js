/**
 * One whole turn of the label, cut where nothing is printed, so no line starts in the middle.
 * `strip` is a painted Strip, `turn` the measured angle of a full turn (0 if the can was not turned all the way).
 */
export function cutLabel(strip, turn) {
  const { cols, rows, scale, sum, weight, seen } = strip; let a = 0, b = cols - 1;
  while (a < b && seen[a] < 0.6) a++; while (b > a && seen[b] < 0.6) b--;
  // How much print stands in each column: change from pixel to pixel up and down it, away from the rims.
  const ink = new Float32Array(cols), r0 = Math.round(rows * 0.08), r1 = Math.round(rows * 0.92), at = (r, c) => { const i = r * cols + c; return weight[i] > 1e-6 ? sum[i * 3 + 1] / weight[i] : 0; };
  for (let c = a; c <= b; c++) { let s = 0; for (let r = r0 + 2; r < r1; r += 2) { const v = Math.abs(at(r, c) - at(r - 2, c)); if (v > 12) s += v; } ink[c] = s; }
  const quiet = (from, to, wrap) => { // middle of the longest stretch without print
    const n = to - from, list = []; for (let i = 0; i < n; i++) list.push(ink[from + i]); const cutoff = [...list].sort((x, y) => x - y)[Math.floor(n * 0.08)] * 1.6 + 60;
    let best = 0, mid = 0, run = 0; for (let i = 0; i < n * (wrap ? 2 : 1); i++) { run = list[i % n] <= cutoff ? run + 1 : 0; if (run > best && run <= n) { best = run; mid = i - run / 2; } }
    return { col: from + (Math.round(mid) % n), wide: best };
  };
  const full = Math.round(turn * scale), whole = full > 0 && b - a >= full;
  if (!whole) return { ...pick(strip, Array.from({ length: b - a + 1 }, (_, i) => a + i)), whole: false, degrees: Math.round((((b - a) / scale) * 180) / Math.PI) };
  // Both ends of the strip show the same print. Change over from the first lap to the second where it is empty.
  const change = b - a > full ? quiet(a, Math.max(a + 2, b - full), false).col : a, lap = (c) => (c >= change + full ? c - full : c); let paper = sheet(strip, change, full);
  // On a bottle the join often falls on the bare plastic between the ends of the paper. Then there is nothing to mend.
  if (!paper || paper.from + paper.wide > change + full) { strip = meet(strip, change, full, a, b); if (paper) paper = sheet(strip, change, full); }
  if (paper) return { ...pick(strip, Array.from({ length: paper.wide }, (_, i) => lap(paper.from + i)), paper.top, paper.bottom), whole: true, degrees: 360, paper: Math.round(((paper.wide / scale) * 180) / Math.PI) };
  const start = quiet(change, change + full, true).col;
  return { ...pick(strip, Array.from({ length: full }, (_, i) => lap(start + i))), whole: true, degrees: 360 };
}
/**
 * A hand shakes, so after one lap the same print can stand a little higher or lower than before, and the join gets a
 * step in it. The step is measured at the join and eased out over a short way on both sides of it.
 */
export function meet(strip, join, full, a, b, most = 40) {
  const { cols, rows, scale, sum, weight } = strip, W = Math.round(scale * 0.25), L = Math.round(scale * 0.6), v = (r, c) => { const i = r * cols + c; return r >= 0 && r < rows && weight[i] > 1e-6 ? sum[i * 3 + 1] / weight[i] : -1; };
  let best = Infinity, here = Infinity, dy = 0; for (let d = -most; d <= most; d++) { let s = 0, n = 0; for (let c = Math.max(a + 2, join - W); c < Math.min(b - full - 2, join + W); c += 2) for (let r = Math.round(rows * 0.1); r < rows * 0.9; r += 2) { const p = v(r, c), q = v(r + d, c + full); if (p >= 0 && q >= 0) { s += Math.abs(p - q); n++; } } const e = n > 400 ? s / n : Infinity; if (d === 0) here = e; if (e < best) { best = e; dy = d; } }
  if (!dy || Math.abs(dy) === most || !(best < here * 0.8)) return strip;
  const to = { ...strip, sum: sum.slice(), weight: weight.slice() }, move = (c, k) => { if (c < 0 || c >= cols || !k) return; const lo = Math.floor(k), t = k - lo; for (let r = 0; r < rows; r++) { const i = r * cols + c, p = (r + lo) * cols + c, q = p + cols; if (r + lo < 0 || r + lo + 1 >= rows) continue; const e = 1 - t; to.weight[i] = weight[p] * e + weight[q] * t; for (let h = 0; h < 3; h++) to.sum[i * 3 + h] = sum[p * 3 + h] * e + sum[q * 3 + h] * t; } };
  for (let k = 0; k < L; k++) { const part = (dy / 2) * (1 - (k + 0.5) / L); move(join + full - 1 - k, part); move(join + k, -part); }
  return to;
}
/**
 * A pill bottle: the paper label stops short of a full circle and amber plastic shows in between. Then nothing has to be
 * guessed, the label starts where the paper starts. Returns null for a can, whose label goes all the way round.
 */
export function sheet(strip, a, full) {
  const { cols, rows, sum, weight, scale } = strip, px = (r, c) => { const i = r * cols + c, k = weight[i]; return k > 1e-6 ? [sum[i * 3] / k, sum[i * 3 + 1] / k, sum[i * 3 + 2] / k] : null; };
  const amber = ([r, g, b]) => r - b > 55 && b < r * 0.62 && g < r * 0.86 && g > r * 0.2, pale = ([r, g, b]) => Math.min(r, g, b) > 105 && Math.max(r, g, b) - Math.min(r, g, b) < 55;
  const share = (of, test, near) => { let n = 0, m = 0; for (const q of of) { const v = near(q); if (v) { m++; if (test(v)) n++; } } return m ? n / m : 0; }, list = (from, to, step) => { const o = []; for (let i = from; i < to; i += step) o.push(i); return o; };
  const mid = list(Math.round(rows * 0.25), Math.round(rows * 0.75), 4), bare = new Uint8Array(full); for (let i = 0; i < full; i++) bare[i] = share(mid, amber, (r) => px(r, a + i)) > 0.7 ? 1 : 0;
  let best = 0, end = 0, run = 0, miss = 0; for (let i = 0; i < full * 2; i++) { if (bare[i % full]) { run += miss + 1; miss = 0; if (run > best && run <= full) { best = run; end = i % full; } } else if (++miss > scale * 0.03) { run = 0; miss = 0; } }
  if (best < scale * 0.12 || best > full * 0.45) return null; const from = a + ((end + 1) % full), wide = full - best, on = list(0, wide, 6).map((i) => { const c = from + i; return c >= a + full ? c - full : c; });
  if (share(on, (v) => v > 0.4, (c) => share(mid, pale, (r) => px(r, c)) || 0.001) < 0.4) return null; // the rest has to look like paper
  const solid = (r) => share(on, (v) => !amber(v), (c) => px(r, c)) > 0.6; let top = rows >> 1, bottom = top; while (top > 0 && solid(top - 1)) top--; while (bottom < rows - 1 && solid(bottom + 1)) bottom++; // from the middle out, up to the plastic
  return { from, wide, top, bottom };
}
function pick(strip, list, top = 0, bottom = strip.rows - 1) {
  const { cols, sum, weight } = strip, rows = bottom - top + 1, w = list.length, data = new Uint8ClampedArray(w * rows * 4);
  for (let r = 0; r < rows; r++) for (let x = 0; x < w; x++) {
    const i = (r + top) * cols + list[x], o = (r * w + x) * 4, k = weight[i]; data[o + 3] = 255;
    if (k > 1e-6) { data[o] = sum[i * 3] / k; data[o + 1] = sum[i * 3 + 1] / k; data[o + 2] = sum[i * 3 + 2] / k; }
  }
  return { data, width: w, height: rows };
}
