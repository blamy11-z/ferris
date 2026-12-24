// Unrolls the label of a can, jar or bottle that is turned once in front of a camera.
//
// The can is a cylinder of radius 1 whose axis is vertical, `d` radii away from the camera.
// A point at angle p from the camera and height h is seen at
//     x = cx + F sin p / (d - cos p),   y = y0 + F h / (d - cos p),   F = R sqrt(d^2 - 1)
// where R is the half width of the can in the picture. With the right cx, R, d and y0, turning
// the can is a plain sideways slide of the flattened picture. So the geometry is found by looking
// for the values that make the slide fit best. No markers, no edge detection, no known can size.

export const VIEW = Math.PI / 3; // how far round the can one frame is trusted for tracking

/** Angle p on the can -> picture position, for a geometry. */
export function project(g, p, h) {
  const F = g.R * Math.sqrt(g.d * g.d - 1), z = g.d - Math.cos(p);
  return [g.cx + (F * Math.sin(p)) / z, g.y0 + (F * h) / z];
}

/** Picture pixels per radian at the middle of the can. */
export const density = (g) => g.R * Math.sqrt((g.d + 1) / (g.d - 1));

function bilinear(img, W, H, x, y) {
  if (x < 0 || y < 0 || x >= W - 1 || y >= H - 1) return -1;
  const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0, i = y0 * W + x0;
  if (img[i] < 0 || img[i + 1] < 0 || img[i + W] < 0 || img[i + W + 1] < 0) return -1;
  return (img[i] * (1 - fx) + img[i + 1] * fx) * (1 - fy) + (img[i + W] * (1 - fx) + img[i + W + 1] * fx) * fy;
}

/** Flattens one grey frame: columns are equal steps of angle in [-view, view], rows equal steps of height in [h0, h1]. */
export function flatten(img, W, H, g, cols, rows, h0, h1, view = VIEW) {
  const out = new Float32Array(cols * rows), F = g.R * Math.sqrt(g.d * g.d - 1);
  for (let c = 0; c < cols; c++) {
    const p = -view + (2 * view * (c + 0.5)) / cols, k = F / (g.d - Math.cos(p)), x = g.cx + k * Math.sin(p);
    for (let r = 0; r < rows; r++) out[r * cols + c] = bilinear(img, W, H, x, g.y0 + k * (h0 + ((h1 - h0) * (r + 0.5)) / rows));
  }
  return out;
}

/** Removes slow shading along each row, so the light on the can does not look like print. */
export function flattenLight(a, cols, rows, reach) {
  const out = new Float32Array(a.length), sum = new Float64Array(cols + 1), cnt = new Float64Array(cols + 1);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) { const v = a[r * cols + c], ok = v >= 0; sum[c + 1] = sum[c] + (ok ? v : 0); cnt[c + 1] = cnt[c] + (ok ? 1 : 0); }
    for (let c = 0; c < cols; c++) {
      const v = a[r * cols + c], lo = Math.max(0, c - reach), hi = Math.min(cols, c + reach + 1), n = cnt[hi] - cnt[lo];
      out[r * cols + c] = v >= 0 && n ? v - (sum[hi] - sum[lo]) / n : 0;
    }
  }
  return out;
}

/** The part of the flattened picture that never moves (edges of the label, shadows, glare): the mean over many frames. */
export function fixedPart(flats) { const m = new Float32Array(flats[0].length); for (const f of flats) for (let i = 0; i < m.length; i++) m[i] += f[i] / flats.length; return m; }
export function without(f, fixed) { const o = new Float32Array(f.length); for (let i = 0; i < o.length; i++) o[i] = f[i] - fixed[i]; return o; }

/** Likeness (-1..1) of two flattened frames when b is slid by (dx, dy). */
export function likeness(a, b, cols, rows, dx, dy = 0, step = 1) {
  let sa = 0, sb = 0, sab = 0, saa = 0, sbb = 0, n = 0;
  const c0 = Math.max(0, -dx), c1 = Math.min(cols, cols - dx), r0 = Math.max(0, -dy), r1 = Math.min(rows, rows - dy);
  for (let r = r0; r < r1; r += step) for (let c = c0; c < c1; c++) {
    const x = a[(r + dy) * cols + c + dx], y = b[r * cols + c];
    sa += x; sb += y; sab += x * y; saa += x * x; sbb += y * y; n++;
  }
  if (n < 50) return -1;
  const va = saa - (sa * sa) / n, vb = sbb - (sb * sb) / n;
  return va > 1e-3 && vb > 1e-3 ? (sab - (sa * sb) / n) / Math.sqrt(va * vb) : -1;
}

/** Sub-step position of a peak from three neighbouring values. */
export const peak = (l, m, r) => { const q = l - 2 * m + r; return q < -1e-9 ? Math.max(-0.5, Math.min(0.5, (0.5 * (l - r)) / q)) : 0; };

/** Best slide between two flattened frames. */
export function slide(a, b, cols, rows, from, to, upDown = 1, step = 2, least = 0) {
  let best = -2, bx = 0, by = 0;
  for (let dy = -upDown; dy <= upDown; dy++) for (let dx = from; dx <= to; dx++) {
    if (Math.abs(dx) < least) continue;
    const s = likeness(a, b, cols, rows, dx, dy, step);
    if (s > best) { best = s; bx = dx; by = dy; }
  }
  const at = (dx, dy) => likeness(a, b, cols, rows, dx, dy, step);
  return { dx: bx + peak(at(bx - 1, by), best, at(bx + 1, by)), dy: by + peak(at(bx, by - 1), best, at(bx, by + 1)), score: best };
}

/** The same can with a different number of pixels per radian. Its outline (R) is known well, its distance (d) is not, so d gives way first. */
export function rescale(g, by) {
  const want = (density(g) * by) / g.R, ratio = Math.max(1.075, Math.min(1.42, want)), d = (ratio * ratio + 1) / (ratio * ratio - 1);
  return { ...g, d, R: (g.R * want) / ratio };
}

/** Where things move between frames: a first guess at the can when nobody lined it up. */
export function findMoving(frames, W, H) {
  const col = new Float64Array(W), row = new Float64Array(H);
  for (let k = 1; k < frames.length; k++) {
    const a = frames[k - 1], b = frames[k];
    for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x++) { const v = Math.abs(a[y * W + x] - b[y * W + x]); if (v > 14) { col[x] += v; row[y] += v; } }
  }
  const span = (v) => {
    const s = [...v].sort((p, q) => p - q), floor = s[(s.length * 0.1) | 0], top = s[(s.length * 0.9) | 0], cut = floor + (top - floor) * 0.18;
    let lo = 0, hi = v.length - 1; const ok = (i) => v[i] > cut && v[Math.min(i + 2, v.length - 1)] > cut;
    while (lo < hi && !ok(lo)) lo++; while (hi > lo && !(v[hi] > cut && v[Math.max(hi - 2, 0)] > cut)) hi--;
    return [lo, hi];
  };
  const [x0, x1] = span(col), [t, b] = span(row);
  return { cx: (x0 + x1) / 2, R: (x1 - x0) / 2, top: t, bottom: b };
}

/**
 * Finds the geometry from motion alone.
 * `pairs` are [frameA, frameB] a few degrees apart, `some` are frames from the whole turn; `guess` has cx, R, top, bottom in pixels.
 */
export function calibrate(pairs, some, W, H, guess) {
  const cols = 84, rows = 60; let moves = [];
  const score = (g) => {
    const s = density(g), h0 = (guess.top - g.y0) / s, h1 = (guess.bottom - g.y0) / s; let sum = 0; moves = [];
    const look = (f) => flattenLight(flatten(f, W, H, g, cols, rows, h0, h1), cols, rows, 12), fixed = fixedPart(some.map(look));
    for (const [a, b] of pairs) {
      const A = without(look(a), fixed), B = without(look(b), fixed);
      // The can is turning, so "nothing moved" is never the answer: that would be its outline or the room.
      const m = slide(A, B, cols, rows, -16, 16, 1, 2, 2); sum += m.score; moves.push(m);
    }
    return sum / pairs.length - 0.006 * Math.abs(g.d - 6.5); // a phone is held some 6 radii away; stray from that only for a reason
  };
  let g = { cx: guess.cx, R: guess.R, d: 6, y0: (guess.top + guess.bottom) / 2 }, best = score(g);
  const tall = guess.bottom - guess.top;
  for (const f of [1, 0.5, 0.25]) for (const [key, by] of [["R", guess.R * 0.1], ["cx", guess.R * 0.08], ["y0", tall * 0.16], ["R", guess.R * 0.05], ["d", 2]]) {
    for (const sign of [1, -1]) for (let go = 0; go < 4; go++) {
      const t = { ...g, [key]: g[key] + sign * by * f };
      if (t.d < 2.5 || t.d > 14 || t.R < 8 || t.R > guess.R * 1.25 || t.R < guess.R * 0.75) break;
      const s = score(t); if (s <= best + 1e-5) break; best = s; g = t;
    }
  }
  score(g); const step = moves.filter((m) => m.score > 0.4).map((m) => (m.dx * 2 * VIEW) / cols).sort((a, b) => a - b);
  return { ...g, top: guess.top, bottom: guess.bottom, fit: best, step: step.length ? step[step.length >> 1] : 0 }; // step: turn between the two frames of a pair
}
