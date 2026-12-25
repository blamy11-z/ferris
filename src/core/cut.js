/**
 * One whole turn of the label, cut where nothing is printed, so no line starts in the middle.
 * `strip` is a painted Strip, `turn` the measured angle of a full turn (0 if the can was not turned all the way).
 * `strip.top` and `strip.bottom` are the rows between which things were seen to move; more than that is painted.
 */
export function cutLabel(strip, turn) {
  const { cols, scale, sum, weight, seen } = strip, { top, bottom } = rowsOf(strip); let a = 0, b = cols - 1;
  while (a < b && seen[a] < 0.6) a++; while (b > a && seen[b] < 0.6) b--;
  // How much print stands in each column: change from pixel to pixel, up and down and sideways, away from the rims.
  const ink = new Float32Array(cols), tall = bottom - top + 1, r0 = top + Math.round(tall * 0.08), r1 = top + Math.round(tall * 0.92), at = (r, c) => { const i = r * cols + c; return weight[i] > 1e-6 ? sum[i * 3 + 1] / weight[i] : 0; };
  for (let c = a; c <= b; c++) { let s = 0; for (let r = r0 + 2; r < r1; r += 2) { const q = at(r, c), v = Math.abs(q - at(r - 2, c)), u = c > a + 1 ? Math.abs(q - at(r, c - 2)) : 0; if (v > 12) s += v; if (u > 12) s += u; } ink[c] = s; }
  const quiet = (from, to, wrap) => { // middle of the longest stretch without print
    const n = to - from, list = []; for (let i = 0; i < n; i++) list.push(ink[from + i]); const cutoff = [...list].sort((x, y) => x - y)[Math.floor(n * 0.08)] * 1.6 + 60;
    let best = 0, mid = 0, run = 0; for (let i = 0; i < n * (wrap ? 2 : 1); i++) { run = list[i % n] <= cutoff ? run + 1 : 0; if (run > best && run <= n) { best = run; mid = i - run / 2; } }
    return { col: from + (Math.round(mid) % n), wide: best };
  };
  let full = Math.round(turn * scale), join = 1; const whole = full > 0 && b - a >= full;
  if (!whole) return { ...upright(strip, Array.from({ length: b - a + 1 }, (_, i) => a + i)), whole: false, degrees: Math.round((((b - a) / scale) * 180) / Math.PI) };
  // Both ends of the strip show the same print. Change over from the first lap to the second where it is empty.
  const change = b - a > full ? quiet(a, Math.max(a + 2, b - full), false).col : a, lap = (c) => (c >= change + full ? c - full : c); let paper = sheet(strip, change, full);
  // On a bottle the join often falls on the bare plastic between the ends of the paper. Then there is nothing to mend.
  if (!paper || paper.from + paper.wide > change + full) { ({ strip, full, join } = meet(strip, change, full, a, b)); if (paper) paper = sheet(strip, change, full); }
  if (paper) return { ...pick(strip, Array.from({ length: paper.wide }, (_, i) => lap(paper.from + i)), paper.top, paper.bottom), whole: true, degrees: 360, paper: Math.round(((paper.wide / scale) * 180) / Math.PI), join: seam((change - paper.from + 2 * full) % full, paper.wide, join) };
  const start = quiet(change, change + full, true).col;
  return { ...upright(strip, Array.from({ length: full }, (_, i) => lap(start + i))), whole: true, degrees: 360, join: seam((change - start + 2 * full) % full, full, join) };
}
const rowsOf = ({ rows, top = 0, bottom = rows - 1 }) => ({ top, bottom });
/** Without the edge of a paper to go by: the rows that moved, and on from there for as long as the print goes on, so that no line is cut along its middle. */
function upright(strip, list) {
  const { rows, cols, scale, sum, weight } = strip, v = (r, c) => { const i = r * cols + c; return weight[i] > 1e-6 ? sum[i * 3 + 1] / weight[i] : -1; }, few = list.filter((_, i) => i % 3 === 0 && i + 2 < list.length), calm = Math.max(2, Math.round(scale * 0.03));
  const printed = (r) => { let n = 0, m = 0; for (let k = 1; k < few.length; k++) { const p = v(r, few[k - 1]), q = v(r, few[k]); if (p < 0 || q < 0) continue; m++; if (Math.abs(p - q) > 26) n++; } return m > few.length * 0.5 && n > m * 0.012; };
  const go = (from, way) => { let edge = from, quiet = 0; for (let r = from; r >= 0 && r < rows && quiet < calm; r += way) { if (printed(r)) { edge = r; quiet = 0; } else quiet++; } return edge === from ? from : Math.max(0, Math.min(rows - 1, edge + way * calm)); };
  const { top, bottom } = rowsOf(strip); return pick(strip, list, go(top, -1), go(bottom, 1));
}
/** Where the end of the lap meets its start, and how alike the two are there. Null when that place is not on the label. */
const seam = (x, wide, like) => (x < wide ? { x, like } : null);
/**
 * The end of the lap has to meet its start. The turn as a whole is known, but right at the join the same print can still
 * stand a little to the side, higher or lower than one lap before, and then a digit is printed twice or cut in half.
 * So the join is measured once more in the full picture. Sideways the lap is made that much longer or shorter; up and
 * down the step is eased out over a short way on both sides.
 */
export function meet(strip, join, full, a, b, most = 40) {
  const { cols, rows, scale, sum, weight } = strip, { top, bottom } = rowsOf(strip), r0 = top + Math.round((bottom - top + 1) * 0.08), r1 = top + (bottom - top + 1) * 0.92, W = Math.round(scale * 0.25), L = Math.round(scale * 0.6), side = Math.round(scale * 0.12), v = (r, c) => { const i = r * cols + c; return r >= 0 && r < rows && c >= 0 && c < cols && weight[i] > 1e-6 ? sum[i * 3 + 1] / weight[i] : -1; };
  // How alike the print is on both laps when the later one is taken dx further on and dy lower. Light may differ, print may not.
  const like = (dx, dy, step) => { let n = 0, sp = 0, sq = 0, pp = 0, qq = 0, pq = 0; for (let c = Math.max(a + 2, join - W); c < Math.min(b - full - 2 - Math.max(0, dx), join + W); c += step) for (let r = r0; r < r1; r += step) { const p = v(r, c), q = v(r + dy, c + full + dx); if (p < 0 || q < 0) continue; n++; sp += p; sq += q; pp += p * p; qq += q * q; pq += p * q; } const x = pp - (sp * sp) / n, y = qq - (sq * sq) / n; return n > 200 && x > n * 9 && y > n * 9 ? (pq - (sp * sq) / n) / Math.sqrt(x * y) : -1; };
  const here = like(0, 0, 2); let best = here, dx = 0, dy = 0; const look = (x0, x1, y0, y1, by, step) => { for (let x = x0; x <= x1; x += by) for (let y = y0; y <= y1; y += by) { const s = like(x, y, step); if (s > best) { best = s; dx = x; dy = y; } } };
  look(-side, side, -most, most, 3, 4); best = like(dx, dy, 2); look(dx - 3, dx + 3, dy - 3, dy + 3, 1, 2);
  if (!(best > here + 0.02) || Math.abs(dx) >= side || Math.abs(dy) >= most) dx = dy = 0;
  const out = { strip, full: full + dx, join: Math.max(here, dx || dy ? best : -1) }; if (!dy) return out; full += dx;
  const to = { ...strip, sum: sum.slice(), weight: weight.slice() }, move = (c, k) => { if (c < 0 || c >= cols || !k) return; const lo = Math.floor(k), t = k - lo; for (let r = 0; r < rows; r++) { const i = r * cols + c, p = (r + lo) * cols + c, q = p + cols; if (r + lo < 0 || r + lo + 1 >= rows) continue; const e = 1 - t; to.weight[i] = weight[p] * e + weight[q] * t; for (let h = 0; h < 3; h++) to.sum[i * 3 + h] = sum[p * 3 + h] * e + sum[q * 3 + h] * t; } };
  for (let k = 0; k < L; k++) { const part = (dy / 2) * (1 - (k + 0.5) / L); move(join + full - 1 - k, part); move(join + k, -part); }
  return { ...out, strip: to };
}
/**
 * A pill bottle: the paper label stops short of a full circle and amber plastic shows in between. Then nothing has to be
 * guessed, the label starts where the paper starts. Returns null for a can, whose label goes all the way round.
 */
export function sheet(strip, a, full) {
  const { cols, rows, sum, weight, scale } = strip, raw = (r, c) => { const i = r * cols + c, k = weight[i]; return k > 1e-6 ? [sum[i * 3] / k, sum[i * 3 + 1] / k, sum[i * 3 + 2] / k] : null; };
  // Lamps are yellow and cameras differ. The brightest quarter of the strip is taken for paper, and all colours are measured against it.
  const all = []; for (let r = Math.round(rows * 0.2); r < rows * 0.8; r += 6) for (let i = 0; i < full; i += 6) { const v = raw(r, a + i); if (v) all.push(v); } if (!all.length) return null; const light = (v) => v[0] + v[1] + v[2], bright = all.sort((p, q) => light(q) - light(p)).slice(0, Math.ceil(all.length / 4)), usual = [0, 1, 2].map((k) => bright.map((v) => v[k]).sort((p, q) => p - q)[bright.length >> 1]), most = Math.max(...usual), up = Math.max(1, Math.min(2.5, 235 / most)), gain = usual.map((v) => up * Math.min(1.7, most / Math.max(1, v)));
  const px = (r, c) => { const v = raw(r, c); return v && v.map((q, k) => Math.min(255, q * gain[k])); };
  const amber = ([r, g, b]) => r - b > 55 && b < r * 0.62 && g < r * 0.8 && g > r * (r > 170 ? 0.32 : 0.2), pale = ([r, g, b]) => Math.min(r, g, b) > 105 && Math.max(r, g, b) - Math.min(r, g, b) < 55;
  const share = (of, test, near) => { let n = 0, m = 0; for (const q of of) { const v = near(q); if (v) { m++; if (test(v)) n++; } } return m ? n / m : 0; }, list = (from, to, step) => { const o = []; for (let i = from; i < to; i += step) o.push(i); return o; };
  const mid = list(Math.round(rows * 0.25), Math.round(rows * 0.75), 4), bare = new Uint8Array(full); for (let i = 0; i < full; i++) bare[i] = share(mid, amber, (r) => px(r, a + i)) > 0.7 && share(mid, pale, (r) => px(r, a + i)) < 0.06 ? 1 : 0; // yellow, orange and red stickers come close to the colour of the plastic, but there is paper between them
  let best = 0, end = 0, run = 0, miss = 0; for (let i = 0; i < full * 2; i++) { if (bare[i % full]) { run += miss + 1; miss = 0; if (run > best && run <= full) { best = run; end = i % full; } } else if (++miss > scale * 0.03) { run = 0; miss = 0; } }
  if (best < scale * 0.12 || best > full * 0.45) return null; const from = a + ((end + 1) % full), wide = full - best, on = list(0, wide, 6).map((i) => { const c = from + i; return c >= a + full ? c - full : c; });
  if (share(on, (v) => v > 0.4, (c) => share(mid, pale, (r) => px(r, c)) || 0.001) < 0.4) return null; // the rest has to look like paper
  const solid = (r) => share(on, (v) => !amber(v), (c) => px(r, c)) > 0.3; let top = rows >> 1, bottom = top; while (top > 0 && solid(top - 1)) top--; while (bottom < rows - 1 && solid(bottom + 1)) bottom++; // from the middle out, up to the plastic. An orange sticker has the colour of the plastic too, but it never takes the whole row
  return { from, wide, top, bottom };
}
function pick(strip, list, top, bottom) {
  const { cols, sum, weight } = strip, rows = bottom - top + 1, w = list.length, data = new Uint8ClampedArray(w * rows * 4);
  for (let r = 0; r < rows; r++) for (let x = 0; x < w; x++) {
    const i = (r + top) * cols + list[x], o = (r * w + x) * 4, k = weight[i]; data[o + 3] = 255;
    if (k > 1e-6) { data[o] = sum[i * 3] / k; data[o + 1] = sum[i * 3 + 1] / k; data[o + 2] = sum[i * 3 + 2] / k; }
  }
  return { data, width: w, height: rows };
}
