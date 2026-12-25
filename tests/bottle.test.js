import test from "node:test"; import assert from "node:assert/strict"; import { cutLabel, meet, sheet } from "../src/core/cut.js"; import { clean, flatten, groups, panels, read, text, unread, unrule, words } from "../src/core/read.js"; import { share } from "../src/core/share.js";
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
test("an orange sticker over half of the label is not taken for bare plastic", () => {
  const { strip, full } = bottle(); for (let c = 0; c < strip.cols; c++) for (let r = 8; r < 40; r++) { const u = (c + 40) % full; if (u > full * 0.35 && u < full - 70) [250, 145, 40].forEach((v, h) => (strip.sum[(r * strip.cols + c) * 3 + h] = v)); }
  const l = cutLabel(strip, full / strip.scale); assert.ok(Math.abs(l.height - 108) <= 3, `${l.height}`);
});
test("a line that stands across the edge of what was seen to move is kept whole", () => {
  const cols = 460, rows = 160, sum = new Float32Array(cols * rows * 3), line = (r) => (r >= 20 && r < 44) || (r >= 70 && r < 90); for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) sum.fill(line(r) && c % 14 < 6 ? 25 : 235, (r * cols + c) * 3, (r * cols + c) * 3 + 3);
  const strip = { cols, rows, scale: 60, sum, weight: new Float32Array(cols * rows).fill(1), seen: new Float32Array(cols).fill(1), top: 32, bottom: 120 }, l = cutLabel(strip, 0); assert.ok(l.height >= 120 - 20 && l.height <= 120 - 10, `${l.height}`); // from just above row 20 to row 120
});
test("large bold print is not painted over as if it were a ruled line", () => {
  // Strokes as soft as a camera makes them: half of the paper between the lines is covered, and the middle tone is a grey.
  const width = 640, height = 260, data = new Uint8ClampedArray(width * height * 4).fill(255), row = (y) => [40, 90, 140].some((t) => y >= t && y < t + 40), at = (x) => 137 - 118 * Math.cos((x / 17) * 2 * Math.PI); for (let y = 0; y < height; y++) for (let x = 30; x < 600; x++) if (row(y)) data.fill(at(x), (y * width + x) * 4, (y * width + x) * 4 + 3);
  const { g } = clean({ data, width, height }); let lost = 0, all = 0; for (let y = 0; y < height; y++) for (let x = 34; x < 596; x++) if (row(y) && at(x) < 40) { all++; if (g[y * width + x] > 90) lost++; } assert.ok(lost < all * 0.01, `${lost} of ${all} dark points were lost`);
});
test("small grey print comes out as black as large black print", () => {
  const width = 500, height = 200, data = new Uint8ClampedArray(width * height * 4).fill(255), put = (x0, y0, w, h, v) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) data.fill(v, (y * width + x) * 4, (y * width + x) * 4 + 3); };
  for (let i = 0; i < 9; i++) { put(40 + i * 40, 30, 12, 34, 15); put(40 + i * 14, 140, 3, 12, 160); } const { g } = flatten({ data, width, height }); assert.ok(g[146 * width + 55] < 30, `grey print is ${g[146 * width + 55]}`); assert.ok(g[45 * width + 45] < 30); assert.ok(g[100 * width + 250] > 250, "paper stays white");
});
test("a second line that the reader dropped is found again, and read", async () => {
  const width = 600, height = 200, data = new Uint8ClampedArray(width * height * 4).fill(255), row = (y, n) => { for (let i = 0; i < n; i++) for (let b = y; b < y + 26; b++) data.fill(0, (b * width + 60 + i * 24) * 4, (b * width + 74 + i * 24) * 4), [...Array(14)].forEach((_, k) => (data[(b * width + 60 + i * 24 + k) * 4 + 3] = 255)); }; row(50, 9); row(92, 7);
  const label = { data, width, height, paper: 400 }, first = { text: "IMPAIR", conf: 95, x0: 58, y0: 48, x1: 270, y1: 78 }, rows = unread(flatten(label), [first]); assert.equal(rows.length, 1); assert.equal(rows[0].n, 7); assert.ok(Math.abs(rows[0].y0 - 92) <= 2);
  // A reader that never sees the second line unless it is shown that line alone.
  const see = async (p) => { const word = (text, x0, y0, x1, y1) => ({ text, confidence: 95, bbox: { x0: (x0 - p.x0) * p.by, y0: (y0 - p.y0) * p.by, x1: (x1 - p.x0) * p.by, y1: (y1 - p.y0) * p.by } }), w = p.y0 > 80 ? word("DRIVING", 60, 92, 218, 118) : word("IMPAIR", 60, 50, 266, 76); return { blocks: [{ paragraphs: [{ lines: [{ words: [w] }] }] }] }; };
  assert.match(text(await read(label, see)), /IMPAIR\nDRIVING/);
});
test("pieces of one row are said from left to right, whatever stands beside them", () => {
  const L = (line, t, x0, y0, y1) => t.split(" ").map((s, i) => ({ text: s, conf: 95, line, x0: x0 + i * 75, x1: x0 + i * 75 + 60, y0, y1, sure: true })), list = [...L(1, "TAKE ONE TABLET BY MOUTH EVERY MORNING WITH FOOD", 30, 395, 430), ...L(2, "DO NOT TAKE", 1130, 446, 470), ...L(3, "Discard after 06/04/2027", 480, 453.5, 480.6), ...L(4, "Qty 90 Refills 1", 30, 454.5, 482.4)];
  assert.equal(panels(list, 1500, 310)[0].lines.map((l) => l.words[0].text).join(" "), "TAKE Qty Discard"); assert.equal(panels(list, 1500, 310).length, 2);
});
test("the number of tablets never goes missing without a word", async () => {
  const box = (text, x0, x1, y0 = 10, y1 = 40, confidence = 95) => ({ text, confidence, bbox: { x0, y0, x1, y1 } }), read1 = (...ws) => words({ blocks: [{ paragraphs: [{ lines: [{ words: ws }] }] }] }, { x0: 0, y0: 0, by: 1 });
  // A 1 without serifs is a bare stroke. The reader calls it a bar or a capital I.
  for (const t of ["|", "I", "l", "!"]) { const w = read1(box("TAKE", 0, 90), box(t, 105, 109), box("TABLET", 125, 250)); assert.deepEqual(w.map((q) => q.text), ["TAKE", "1", "TABLET"], t); assert.ok(w[1].conf < 60); }
  assert.deepEqual(read1(box("|", 0, 4), box("DO", 20, 60), box("NOT", 75, 140)).map((q) => q.text), ["DO", "NOT"], "the edge of a sticker in front of a line is not a number");
  // The box of "Refills" drawn over the 4 that follows it.
  assert.deepEqual(read1(box("Refills", 0, 110), box("4", 99, 112)).map((q) => q.text), ["Refills", "4"]);
  // Print with a digit that the reader leaves out of every page, and names only when it sees it alone; and one that it cannot name at all.
  const width = 640, height = 160, data = new Uint8ClampedArray(width * height * 4).fill(255), put = (x0, x1) => { for (let y = 50; y < 80; y++) for (let x = x0; x < x1; x++) data.fill(0, (y * width + x) * 4, (y * width + x) * 4 + 3); }; for (let i = 0; i < 4; i++) put(40 + i * 24, 58 + i * 24); put(150, 168); for (let i = 0; i < 6; i++) put(190 + i * 24, 208 + i * 24);
  const see = (digit) => async (p, one) => { const at = (text, x0, x1) => ({ text, confidence: 95, bbox: { x0: (x0 - p.x0) * p.by, y0: (50 - p.y0) * p.by, x1: (x1 - p.x0) * p.by, y1: (80 - p.y0) * p.by } }), ws = one === "letter" ? (digit ? [at(digit, 150, 168)] : []) : [at("TAKE", 40, 130), at("TABLET", 190, 328)]; return { blocks: [{ paragraphs: [{ lines: [{ words: ws }] }] }] }; };
  const said = async (digit) => (await read({ data, width, height, paper: 330 }, see(digit))).panels.flatMap((p) => p.lines.flatMap((l) => l.words)).map((w) => w.text + (w.sure ? "" : "?")).join(" ");
  assert.equal(await said("2"), "TAKE 2? TABLET"); assert.equal(await said(""), "TAKE? TABLET?");
});
