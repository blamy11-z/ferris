import test from "node:test"; import assert from "node:assert/strict";
import { density, project, likeness, slide, rescale, calibrate, findMoving } from "../src/core/unroll.js";
import { scan, grey } from "../src/core/scan.js"; import { settle, Live } from "../src/core/live.js"; import { film } from "./film.js";

test("the middle of the can is where it should be, and nearer print looks wider", () => {
  const g = { cx: 200, R: 100, d: 6, y0: 150 }; assert.deepEqual(project(g, 0, 0), [200, 150]);
  const [a] = project(g, 0.01, 0), [b] = project(g, 0.9, 0), [c] = project(g, 0.91, 0); assert.ok(a - 200 > c - b);
  assert.ok(Math.abs((a - 200) / 0.01 - density(g)) < 0.5);
});
test("rescaling changes the pixels per radian by exactly what was asked", () => { const g = { cx: 0, R: 150, d: 6.5, y0: 0 }; for (const by of [0.9, 1, 1.04]) assert.ok(Math.abs(density(rescale(g, by)) / density(g) - by) < 1e-6); });
test("a slide is found to a part of a pixel, and up and down too", () => {
  const w = 80, h = 40, at = (dx, dy) => Float32Array.from({ length: w * h }, (_, i) => Math.sin(((i % w) + dx) * 0.37) * 50 + Math.cos((((i / w) | 0) + dy) * 0.5 + ((i % w) + dx) * 0.11) * 50);
  const s = slide(at(0, 0), at(3.4, 1), w, h, -8, 8, 2, 1); assert.ok(Math.abs(s.dx - 3.4) < 0.15 && Math.abs(s.dy - 1) < 0.2 && s.score > 0.95, JSON.stringify(s));
});
test("likeness of a picture with itself is 1, and with a blank one it is refused", () => { const a = Float32Array.from({ length: 400 }, (_, i) => (i * 7919) % 101); assert.ok(likeness(a, a, 20, 20, 0) > 0.999); assert.equal(likeness(a, new Float32Array(400), 20, 20, 0), -1); });

const can = film({ turn: 440, frames: 116 });
test("one whole turn closes and measures 360 degrees", () => { const r = settle(scan(can.frames, can.W, can.H)); assert.ok(r.closed, `turn ${r.scan.turnDeg}`); assert.equal(r.degrees, 360); assert.ok(Math.abs(r.label.width / (2 * Math.PI * r.scan.strip.scale) - 1) < 0.04); });
test("half a turn is not passed off as a whole one", () => { const half = film({ turn: 190, frames: 60 }), r = settle(scan(half.frames, half.W, half.H)); assert.equal(r.closed, false); assert.equal(r.torn, false); assert.ok(r.degrees > 120 && r.degrees < 240, String(r.degrees)); });
test("a label that is not called whole is never said to be more than 360 degrees", () => { const strip = { cols: 900, rows: 60, scale: 100, sum: new Float32Array(162000).fill(200), weight: new Float32Array(54000).fill(1), seen: new Float32Array(900).fill(1) }, r = settle({ strip, loop: { score: 0.2, turn: 6 }, turnDeg: 344, held: 1 }); assert.deepEqual([r.closed, r.torn, r.degrees], [false, true, 360]); });
test("the live version finds the can, stops by itself and says nothing was wrong", () => {
  const live = new Live(can.W, can.H); let s; const said = new Set(); for (const f of can.frames) { s = live.add(f); if (s.say) said.add(s.say); if (s.phase === "closed") break; }
  assert.equal(s.phase, "closed"); assert.ok(s.count < 116 && s.turned > 340); assert.ok(!said.has("dark") && !said.has("lost"), [...said].join()); assert.ok(live.preview().width > 100); assert.ok(live.finish().closed);
});
test("a can that is not turned is never called a label", () => { const still = film({ turn: 0, frames: 50 }), live = new Live(still.W, still.H); let s; for (const f of still.frames) s = live.add(f); assert.notEqual(s.phase, "closed"); });
test("a dark room is said out loud", () => { const live = new Live(can.W, can.H); assert.equal(live.add(new Uint8Array(can.W * can.H * 4)).say, "dark"); });
test("a camera that skips pictures is followed by its clock", () => {
  const holes = (i) => (i > 40 && i < 46) || (i > 70 && i < 80) || i % 9 === 4, keep = can.frames.map((_, i) => i).filter((i) => !holes(i)), l = new Live(can.W, can.H); for (const i of keep) if (l.add(can.frames[i], (i * 1000) / 15).phase === "closed") break;
  const r = l.finish(); assert.ok(r.closed, `turn ${r.scan.turnDeg}`); assert.equal(r.degrees, 360); assert.ok(r.held > 0.9, `held ${r.held}`);
});
test("a very slow turn is thinned out, not cut short", () => {
  const slow = film({ turn: 420, frames: 200 }), l = new Live(slow.W, slow.H, { most: 120 }); let s; slow.frames.forEach((f, i) => { if (l.phase !== "closed") s = l.add(f, (i * 1000) / 15); }); assert.equal(l.thin, 1); assert.ok(l.frames.length <= 135, String(l.frames.length)); assert.equal(s.full, false);
  const r = l.finish(); assert.ok(r.closed, `turn ${r.scan.turnDeg}`); assert.equal(r.degrees, 360);
});
test("a hand that waits before the turn, in the middle of it and after it does not smear the label", () => {
  // The same picture again and again, with the grain of a camera on it.
  let seed = 5; const grain = (f) => { const o = new Uint8Array(f); for (let i = 0; i < o.length; i += 4) { seed = (seed * 1664525 + 1013904223) >>> 0; const v = (seed >>> 28) - 8; o[i] = o[i + 1] = o[i + 2] = Math.max(0, Math.min(255, o[i] + v)); } return o; };
  const n = can.frames.length, order = [...Array(25).fill(0), ...Array.from({ length: 45 }, (_, i) => i), ...Array(30).fill(45), ...Array.from({ length: n - 46 }, (_, i) => i + 46)], l = new Live(can.W, can.H), said = new Set();
  order.forEach((k, i) => { if (l.phase !== "closed") { const s = l.add(grain(can.frames[k]), (i * 1000) / 15); if (s.say) said.add(s.say); } });
  const r = l.finish(); assert.ok(r.closed, `turn ${r.scan.turnDeg}`); assert.ok(r.held > 0.9, `held ${r.held}`); assert.ok(said.has("still") && !said.has("lost"), [...said].join());
});
test("a camera that hangs for a moment and then jumps ahead does not double the print", () => {
  const n = can.frames.length, l = new Live(can.W, can.H); let shown = 0; for (let i = 0; i < n && l.phase !== "closed"; i++) { const hang = i % 23 >= 18; if (!hang) shown = i; l.add(can.frames[shown].slice(), (i * 1000) / 15); } // five pictures of every twenty-three never come, the one before is shown instead
  const r = l.finish(); assert.ok(r.closed, `turn ${r.scan.turnDeg}`); assert.ok(r.held > 0.95, `held ${r.held}`); assert.ok(!r.label.join || r.label.join.like > 0.8, JSON.stringify(r.label.join));
});
