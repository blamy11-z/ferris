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
  const change = b - a > full ? quiet(a, Math.max(a + 2, b - full), false).col : a, start = quiet(change, change + full, true).col;
  return { ...pick(strip, Array.from({ length: full }, (_, i) => { const c = start + i; return c >= change + full ? c - full : c; })), whole: true, degrees: 360 };
}
function pick(strip, list) {
  const { cols, rows, sum, weight } = strip, w = list.length, data = new Uint8ClampedArray(w * rows * 4);
  for (let r = 0; r < rows; r++) for (let x = 0; x < w; x++) {
    const i = r * cols + list[x], o = (r * w + x) * 4, k = weight[i]; data[o + 3] = 255;
    if (k > 1e-6) { data[o] = sum[i * 3] / k; data[o + 1] = sum[i * 3 + 1] / k; data[o + 2] = sum[i * 3 + 2] / k; }
  }
  return { data, width: w, height: rows };
}
