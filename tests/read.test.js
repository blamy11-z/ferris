import test from "node:test"; import assert from "node:assert/strict"; import { frayed, cuts, agree, check, clean, panels, piece, read, text, unrule, words } from "../src/core/read.js";
const W = (text, x, y, h = 24, conf = 96, line = 0) => ({ text, conf, line, x0: x, x1: x + text.length * h * 0.5, y0: y, y1: y + h, sure: true });
const row = (t, x, y, h, line) => { let at = x; return t.split(" ").map((s) => { const w = W(s, at, y, h, 96, line); at = w.x1 + h * 0.3; return w; }); };

test("a line that runs across two panels is cut, and the name is said first", () => {
  const list = [...row("Do not take aspirin with this medicine", 200, 170, 24, 0), ...row("WARFARIN 5 MG", 900, 165, 48, 0), ...row("Report any bleeding right away", 200, 212, 24, 1)], p = panels(list, 1400);
  assert.equal(text({ panels: p }), "WARFARIN 5 MG\n\nDo not take aspirin with this medicine\nReport any bleeding right away");
});
test("after the front the label is read round the can to the right", () => { const p = panels([...row("Left panel text", 100, 100, 20, 0), ...row("FRONT", 600, 100, 60, 1), ...row("Right panel text", 1000, 100, 20, 2)], 1400); assert.deepEqual(p.map((q) => q.lines[0].words[0].text), ["FRONT", "Right", "Left"]); });
test("a big word that fell to pieces is put together again", () => { const small = [W("WARFARIN", 100, 100, 40)], large = [{ ...W("WARF", 100, 100, 40), conf: 91 }, { ...W("ARIN", 180, 100, 40), conf: 92 }], [w, ...rest] = agree(large, small); assert.equal(w.text, "WARFARIN"); assert.equal(rest.length, 0); assert.ok(w.sure); });
test("a number the two looks disagree on is marked, however sure each of them is", () => { const [w] = check([W("75", 10, 10)], [W("76", 10, 10)]); assert.equal(w.sure, false); });
test("a number both looks read the same, but faintly, is marked too", () => { const [w] = check([{ ...W("75", 10, 10), conf: 70 }], [W("75", 10, 10)]); assert.equal(w.sure, false); });
test("a word both looks agree on is trusted", () => { const [w] = check([{ ...W("tablet", 10, 10), conf: 70 }], [W("tablet", 10, 10)]); assert.equal(w.sure, true); });
test("scraps of drawings and bar codes are not read out", () => assert.equal(panels([{ ...W("OA", 10, 10), conf: 33 }, { ...W("0", 60, 10), conf: 40 }], 500).length, 0));
test("the same print found twice counts once", () => { const box = { x0: 0, y0: 0, x1: 40, y1: 20 }, d = { blocks: [{ paragraphs: [{ lines: [{ words: [{ text: "chili,", confidence: 90, bbox: box }] }, { words: [{ text: "chili,", confidence: 80, bbox: box }] }] }] }] }; assert.equal(words(d, { x0: 0, y0: 0, by: 1 }).length, 1); });
test("a long rule is painted over, a letter is left alone", () => { const w = 300, h = 120, g = new Float32Array(w * h).fill(230); for (let x = 20; x < 280; x++) for (let y = 60; y < 63; y++) g[y * w + x] = 20; for (let y = 80; y < 110; y++) for (let x = 100; x < 105; x++) g[y * w + x] = 20; unrule(g, w, h); assert.ok(g[61 * w + 150] > 200); assert.ok(g[95 * w + 102] < 40); });
test("white print on a dark label is cleaned the same way", () => { const w = 200, h = 80, data = new Uint8Array(w * h * 4).fill(30); for (let y = 30; y < 50; y++) for (let x = 60; x < 66; x++) data.fill(250, (y * w + x) * 4, (y * w + x) * 4 + 3); const p = piece(clean({ data, width: w, height: h }), 2); assert.equal(p.width, 400); assert.ok(p.data[(80 * 400 + 126) * 4] > 200 && p.data[(20 * 400 + 20) * 4] < 60); });
test("an empty label says nothing and does not fail", async () => { const r = await read({ data: new Uint8Array(200 * 80 * 4).fill(255), width: 200, height: 80 }, async () => ({ blocks: [] })); assert.deepEqual([r.words, r.panels.length], [0, 0]); });
test("2.5 and 25 are not the same dose, 1/2 is not 12", () => { for (const [a, b] of [["2.5", "25"], ["1/2", "12"], ["1,000", "1000"], ["5-10", "510"]]) { assert.equal(check([W(a, 10, 10)], [W(b, 10, 10)])[0].sure, false, `${a} ${b}`); assert.equal(agree([W(a, 10, 10)], [W(b, 10, 10)])[0].sure, false, `${a} ${b}`); } assert.equal(check([W("2.5", 10, 10)], [W("2.5", 10, 10)])[0].sure, true); });
test("a digit only one look found is kept and marked, never dropped in silence", () => {
  const a = check([W("Take", 10, 10), W("tablet", 120, 10)], [W("Take", 10, 10), { ...W("1", 80, 10), conf: 65 }, W("tablet", 120, 10)]).find((w) => w.text === "1"); assert.ok(a); assert.equal(a.sure, false);
  const b = agree([W("Take", 10, 10)], [W("Take", 10, 10), { ...W("2", 80, 10), conf: 50 }]).find((w) => w.text === "2"); assert.ok(b); assert.equal(b.sure, false);
});
test("a doubtful number stays doubtful when it is joined to its unit", () => { const n = { ...W("10", 100, 100, 24), sure: false }, u = { ...W("mg", 124.5, 100, 24), x0: n.x1 + 0.5, x1: n.x1 + 24 }, [p] = panels([W("Take", 40, 100, 24), n, u], 500), w = p.lines[0].words.find((q) => q.text.startsWith("10")); assert.equal(w.text, "10mg"); assert.equal(w.sure, false); });
test("a line whose words were found in different looks is still one line, in the printed order", () => { // the sample bottle once said "cause drowsiness, use care ... may ... when driving"
  const at = (t, x0, x1, y, line) => ({ text: t, conf: 95, line, x0, x1, y0: y, y1: y + 17, sure: true });
  const p = panels([at("CAUSE", 1071, 1147, 49, 1), at("DROWSINESS.", 1155, 1309, 49, 1), at("USE", 1018, 1061, 83, 2), at("CARE", 1069, 1130, 83, 2), at("MAY", 1017, 1063, 49, 3), at("WHEN", 1138, 1203, 84, 4), at("DRIVING.", 1212, 1308, 84, 4)], 1347, 30);
  assert.equal(p.length, 1); assert.deepEqual(p[0].lines.map((l) => l.words.map((w) => w.text).join(" ")), ["MAY CAUSE DROWSINESS.", "USE CARE WHEN DRIVING."]); });
test("two stickers side by side are not run together", () => { const at = (t, x0, x1, y, line) => ({ text: t, conf: 95, line, x0, x1, y0: y, y1: y + 17, sure: true });
  assert.equal(panels([at("TAKE", 0, 60, 50, 1), at("WITH", 68, 120, 50, 1), at("FOOD", 128, 190, 50, 1), at("SHAKE", 225, 300, 50, 2), at("WELL", 308, 370, 50, 2)], 1347, 30).length, 2); });
test("a word at the end of a label that was not turned all the way round is never passed off as certain", () => {
  const w = (x0, x1, text = "TABLETS", conf = 96) => ({ text, conf, x0, x1, y0: 100, y1: 140 }), part = cuts({ width: 1000, whole: false }), all = cuts({ width: 1000, whole: true, join: { x: 500, like: 0.99 } }), torn = cuts({ width: 1000, whole: true, join: { x: 500, like: 0.7 } }), fair = cuts({ width: 1000, whole: true, join: { x: 500, like: 0.9 } });
  assert.ok(!fair(w(450, 550)), "a long clear word"); assert.ok(fair(w(450, 550, "120")) && fair(w(450, 550, "MG")) && fair(w(450, 550, "TABLETS", 80)), "a number, a short word, a word read badly"); assert.ok(!fair(w(100, 200, "120")));
  assert.deepEqual([w(4, 90), w(300, 420), w(900, 995)].map(part), [true, false, true]); assert.deepEqual([w(4, 90), w(480, 560), w(900, 995)].map(all), [false, false, false]);
  assert.deepEqual([w(480, 560), w(560, 640)].map(torn), [true, false], "a word across a join that does not fit well is doubted, its neighbour is not");
});
test("a word with a piece of a letter left over beside it is never passed off as certain", () => {
  const W = 300, H = 60, g = new Float32Array(W * H).fill(230), bar = (x0, x1) => { for (let y = 15; y < 45; y++) for (let x = x0; x < x1; x++) g[y * W + x] = 30; }, w = { x0: 100, x1: 200, y0: 15, y1: 45 }; for (let x = 100; x < 200; x += 12) bar(x, x + 6);
  assert.equal(frayed({ g, W, H }, w, [w]), false); for (let y = 0; y < H; y++) for (let x = 0; x < 98; x++) g[y * W + x] = 120; assert.equal(frayed({ g, W, H }, w, [w]), false, "a change of light is not print");
  for (let y = 15; y < 45; y++) for (let x = 91; x < 96; x++) g[y * W + x] = 30 + (y % 9 > 4 ? 90 : 0); assert.equal(frayed({ g, W, H }, w, [w]), true, "the end of a letter"); const e = { x0: 60, x1: 97, y0: 15, y1: 45 }; assert.equal(frayed({ g, W, H }, w, [w, e]), false, "the next word");
});
