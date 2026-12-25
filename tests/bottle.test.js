import test from "node:test"; import assert from "node:assert/strict"; import { cutLabel, meet, sheet } from "../src/core/cut.js"; import { flatten, groups, panels, text, unrule } from "../src/core/read.js"; import { share } from "../src/core/share.js";
const W = (text, x, y, h = 24, line = 0) => ({ text, conf: 96, line, x0: x, x1: x + text.length * h * 0.5, y0: y, y1: y + h, sure: true });
const row = (t, x, y, h, line) => { let at = x; return t.split(" ").map((s) => { const w = W(s, at, y, h, line); at = w.x1 + h * 0.3; return w; }); };
const one = (...ws) => panels(ws, 900)[0].lines[0].words;

/** A painted strip: white paper with dark strokes, bare amber plastic between its two ends, a little more than one turn. */
function bottle({ scale = 60, gap = 60, lap = 70, step = 0, rows = 120 } = {}) {
  const full = Math.round(2 * Math.PI * scale), cols = full + lap, sum = new Float32Array(cols * rows * 3), weight = new Float32Array(cols * rows).fill(1), seen = new Float32Array(cols).fill(1);
  for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) { const u = (c + 40) % full, q = r - (c >= full ? step : 0), plastic = u >= full - gap || r < 6 || r >= rows - 6, stroke = u % 23 < 4 && q > 30 && q < 80 && (q >> 3) % 2 === 0, v = plastic ? [190, 100, 25] : stroke ? [30, 30, 30] : [245, 246, 244]; for (let k = 0; k < 3; k++) sum[(r * cols + c) * 3 + k] = v[k]; }
  return { strip: { cols, rows, scale, sum, weight, seen, zero: 0 }, full, cols };
}
test("the label starts and ends where the paper does", () => { const { strip, full } = bottle(), l = cutLabel(strip, full / strip.scale); assert.ok(Math.abs(l.width - (full - 60)) <= 3, `${l.width}`); assert.ok(Math.abs(l.height - 108) <= 2, `${l.height}`); assert.ok(l.paper > 290 && l.paper < 310); assert.ok(l.data[0] > 200 && l.data[2] > 200, "first corner is paper"); });
test("a can, whose label goes all the way round, is not taken for a bottle", () => { const { strip, full } = bottle({ gap: 0 }); assert.equal(sheet(strip, 0, full), null); });
test("a step at the join is measured and eased out", () => {
  const { strip, full, cols } = bottle({ step: 8, lap: 90 }), join = 40;
  // How high the strokes stand on average in the columns [from, to): the same on both sides of a good join.
  const height = (s, from, to) => { let n = 0, m = 0; for (let c = from; c < to; c++) for (let r = 10; r < 110; r++) if (s.sum[(r * s.cols + c) * 3] < 100) { n += r; m++; } return n / m; }, gap = (s) => height(s, join + full - 23, join + full) - height(s, join, join + 23);
  const { strip: out, full: lap } = meet(strip, join, full, 0, cols - 1), was = Math.abs(height(strip, full + 2, full + 48) - height(strip, 2, 48)); assert.ok(Math.abs(was - 8) < 0.6, `made with a step of ${was}`);
  assert.ok(Math.abs(gap(out)) < Math.abs(gap(strip)) * 0.4, `${gap(strip)} -> ${gap(out)}`); const level = bottle({ lap: 90 }).strip, same = meet(level, join, full, 0, cols - 1); assert.equal(lap, full, "nothing to mend sideways"); assert.ok(same.strip === level && same.full === full, "a level strip is left alone");
});
test("a lap measured a little too long or too short is mended at the join, so that no digit is printed twice", () => {
  // Print that never repeats, laid down with a true lap of `real` columns, while the tracker says 600.
  const said = 600, rows = 120, scale = said / (2 * Math.PI), dark = (u, r) => Math.sin(u * 0.31) + Math.sin(u * 0.083 + (r >> 4) * 1.7) > 0.6;
  for (const real of [594, 600, 607]) {
    const cols = said + 90, sum = new Float32Array(cols * rows * 3), weight = new Float32Array(cols * rows).fill(1); for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) sum.fill(dark(c % real, r) ? 30 : 240, (r * cols + c) * 3, (r * cols + c) * 3 + 3);
    const out = meet({ cols, rows, scale, sum, weight }, 40, said, 0, cols - 1); assert.equal(out.full, real); assert.ok(out.join > 0.95, `alike ${out.join}`);
  }
});
test("white on red and black on yellow both become black on white", () => {
  const w = 320, h = 120, data = new Uint8ClampedArray(w * h * 4).fill(255); const box = (x0, y0, x1, y1, c) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) data.set([...c, 255], (y * w + x) * 4); };
  box(10, 10, 150, 110, [206, 40, 46]); box(60, 50, 66, 74, [255, 255, 255]); box(170, 10, 310, 110, [250, 214, 40]); box(230, 50, 236, 74, [20, 20, 20]); const { g } = flatten({ data, width: w, height: h }), at = (x, y) => g[y * w + x];
  for (const x of [62, 232]) assert.ok(at(x, 60) < 90, `print ${at(x, 60)}`); for (const x of [40, 110, 200, 280]) assert.ok(at(x, 60) > 230, `paper ${at(x, 60)}`);
});
test("a small word whose letters run together is not mistaken for a rule", () => {
  const w = 300, h = 100, g = new Float32Array(w * h).fill(240); for (let x = 60; x < 160; x++) { const tall = x % 9 < 3 ? 12 : 3; for (let y = 50 - tall; y < 52; y++) g[y * w + x] = 30; } const before = g.slice(); unrule(g, w, h); assert.deepEqual(g, before);
});
test("5 MG that comes out as SMG is marked, and so is a unit without its number", () => { assert.equal(one(W("ZANTROLINE", 40, 40), W("SMG", 180, 40), W("TABLET", 240, 40))[1].sure, false); const [, s, mg] = one(W("ZANTROLINE", 40, 40), W("S", 180, 40), W("MG", 212, 40)); assert.deepEqual([s?.sure, (mg ?? s).sure], [false, false]); });
test("90 that comes out as go is marked, plain short words are not", () => { assert.equal(one(W("Qty", 40, 40), W("go", 90, 40), W("Refills", 130, 40))[1].sure, false); assert.equal(one(W("PULSE", 40, 40), W("IS", 110, 40), W("UNDER", 144, 40))[1].sure, true); });
test("a bottle label is read column by column from the edge of the paper", () => {
  const list = [...row("Pine Pharmacy", 30, 20, 40, 0), ...row("TAKE 1 TABLET", 30, 90, 30, 1), ...row("Store at room temperature", 520, 30, 18, 2), ...row("DO NOT DRIVE", 900, 40, 24, 3), ...row("AVOID ALCOHOL", 900, 240, 24, 4)];
  assert.equal(text({ panels: panels(list, 1300, true) }).replace(/\n+/g, " | "), "Pine Pharmacy | TAKE 1 TABLET | Store at room temperature | DO NOT DRIVE | AVOID ALCOHOL");
});
test("a warning on two lines stays one warning, and the sticker under it stays its own", () => {
  const list = [...row("DO NOT TAKE", 900, 40, 24, 1), ...row("WITH ASPIRIN.", 900, 76, 24, 2), ...row("DO NOT CRUSH", 900, 160, 24, 3), ...row("OR CHEW.", 900, 196, 24, 4)], all = panels(list, 1300, true).flatMap((p) => groups(p)).map((g) => g.flatMap((l) => l.words).map((w) => w.text).join(" "));
  assert.deepEqual(all, ["DO NOT TAKE WITH ASPIRIN.", "DO NOT CRUSH OR CHEW."]);
});
test("shared jobs never overlap on one worker, and answers keep their order", async () => {
  const busy = new Set(), see = share(["a", "b"], async (w, n) => { assert.ok(!busy.has(w)); busy.add(w); await new Promise((r) => setTimeout(r, 6 - n)); busy.delete(w); if (n === 3) throw new Error("no"); return n * 2; });
  const all = await Promise.allSettled([1, 2, 3, 4, 5].map((n) => see(n))); assert.deepEqual(all.map((x) => x.value ?? x.reason.message), [2, 4, "no", 8, 10]);
});
