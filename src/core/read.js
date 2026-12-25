// From the flat label to words a person can hear in the right order.
//
// First look: the whole strip, large and small, only to find out where the panels are. The reader (Tesseract) likes to
// run a line on across two panels, and such a line says something the label does not say.
// Second look: every panel on its own, at the size its print is read best.
// Third look: rows of letters that no word has covered. The reader can drop the second line of a warning without a trace.
// A word that both looks agree on is trusted. Where they differ, the word is marked and a person is asked to check it.

/** Grey, without rules and bar codes, at full contrast. */
export function clean({ data, width: W, height: H }) {
  const g = new Float32Array(W * H); for (let i = 0; i < g.length; i++) g[i] = data[i * 4] * 0.299 + data[i * 4 + 1] * 0.587 + data[i * 4 + 2] * 0.114;
  unrule(g, W, H); const count = new Uint32Array(256), cut = g.length * 0.002; for (const v of g) count[Math.max(0, Math.min(255, v | 0))]++;
  let lo = 0, hi = 255; for (let s = 0; lo < 254 && (s += count[lo]) < cut; ) lo++; for (let s = 0; hi > lo + 1 && (s += count[hi]) < cut; ) hi--;
  for (let i = 0; i < g.length; i++) g[i] = ((g[i] - lo) * 255) / (hi - lo); return { g, W, H };
}
/** The same label with the colour of the paper taken away, so that white on red and black on yellow both turn into black on
 *  white. The reader takes a coloured sticker for a picture and skips it, and the stickers carry the warnings. */
export function flatten({ data, width: W, height: H }) {
  const g = new Float32Array(W * H); for (let i = 0; i < g.length; i++) g[i] = data[i * 4] * 0.299 + data[i * 4 + 1] * 0.587 + data[i * 4 + 2] * 0.114; const tone = paper(g, W, H, 4, 6);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) g[y * W + x] = Math.max(0, Math.abs(g[y * W + x] - tone(x, y)) - 8);
  // Small grey print is as much print as large black print: the strongest ink nearby counts as black. Below 60 it is dirt and stays faint.
  const most = darkest(g, W, H, 8, 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) g[y * W + x] = 255 - Math.min(255, (g[y * W + x] * 255) / Math.max(60, most(x, y) * 0.8));
  return { g: trim(unrule(g, W, H), W, H, tone, 4), W, H };
}
/** Wipes what is left of the edges of stickers: dark shapes that lie along the line where the colour of the paper changes. Beside a letter they read as quote marks. */
function trim(g, W, H, tone, C) {
  const w = Math.ceil(W / C), h = Math.ceil(H / C), band = new Uint8Array(w * h), seen = new Uint8Array(W * H), B = 3, at = (x, y) => tone(x * C, y * C);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if ((x + 1 < w && Math.abs(at(x, y) - at(x + 1, y)) > 24) || (y + 1 < h && Math.abs(at(x, y) - at(x, y + 1)) > 24)) for (let q = Math.max(0, y - B); q <= Math.min(h - 1, y + B); q++) for (let p = Math.max(0, x - B); p <= Math.min(w - 1, x + B); p++) band[q * w + p] = 1;
  const inside = (k) => band[(((k / W) | 0) / C | 0) * w + (((k % W) / C) | 0)];
  for (let i = 0; i < g.length; i++) if (!seen[i] && g[i] < 170 && inside(i)) { const part = shape(g, W, H, i, 170, seen); if (part.filter(inside).length > part.length * 0.75) for (const k of part) g[k] = 255; }
  return g;
}
/** One dark shape: every point darker than `than` that hangs together with point `i`. */
function shape(g, W, H, i, than, seen) {
  const part = [i]; seen[i] = 1; for (let a = 0; a < part.length; a++) { const x = part[a] % W, y = (part[a] / W) | 0; for (let q = Math.max(0, y - 1); q <= Math.min(H - 1, y + 1); q++) for (let p = Math.max(0, x - 1); p <= Math.min(W - 1, x + 1); p++) { const n = q * W + p; if (!seen[n] && g[n] < than) { seen[n] = 1; part.push(n); } } } return part;
}
/** The strongest ink within R squares of C x C pixels around every spot. */
function darkest(g, W, H, C, R) {
  const w = Math.ceil(W / C), h = Math.ceil(H / C), top = new Float32Array(w * h), row = new Float32Array(w * h), out = new Float32Array(w * h); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = ((y / C) | 0) * w + ((x / C) | 0); if (g[y * W + x] > top[k]) top[k] = g[y * W + x]; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let p = Math.max(0, x - R); p <= Math.min(w - 1, x + R); p++) row[y * w + x] = Math.max(row[y * w + x], top[y * w + p]); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let q = Math.max(0, y - 1); q <= Math.min(h - 1, y + 1); q++) out[y * w + x] = Math.max(out[y * w + x], row[q * w + x]);
  return (x, y) => out[((y / C) | 0) * w + ((x / C) | 0)];
}
/** A piece of the clean label, resized: what the reader gets. Same code in the browser and in the tests. */
export function piece({ g, W, H }, by, box = { x0: 0, y0: 0, x1: W, y1: H }) {
  const x0 = Math.max(0, Math.floor(box.x0)), y0 = Math.max(0, Math.floor(box.y0)), x1 = Math.min(W, Math.ceil(box.x1)), y1 = Math.min(H, Math.ceil(box.y1)), cw = x1 - x0, ch = y1 - y0, part = new Float32Array(cw * ch); for (let y = 0; y < ch; y++) part.set(g.subarray((y0 + y) * W + x0, (y0 + y) * W + x1), y * cw);
  const w = Math.max(8, Math.round(cw * by)), h = Math.max(8, Math.round(ch * by)), full = stretch(stretch(part, cw, ch, w, false), w, ch, h, true), data = new Uint8ClampedArray(w * h * 4); for (let i = 0; i < w * h; i++) { data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = full[i]; data[i * 4 + 3] = 255; }
  return { data, width: w, height: h, x0, y0, by };
}
/** The tone of the paper behind every spot of the label: the one tone seen most often around it, on a map with one point for C x C pixels. A middle value will not do,
 * because large bold print covers half of the paper and the middle is then a grey that is printed nowhere. Single pixels are
 * counted and not averages, for the same reason. The edge of a sticker stays sharp. */
function paper(g, W, H, C, R) {
  const w = Math.ceil(W / C), h = Math.ceil(H / C), tone = new Float32Array(w * h), N = 64, bins = new Int32Array(N + 2), bin = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) bin[y * w + x] = 1 + Math.max(0, Math.min(N - 1, (g[Math.min(H - 1, y * C + (C >> 1)) * W + Math.min(W - 1, x * C + (C >> 1))] / 4) | 0));
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - R), y1 = Math.min(h - 1, y + R), column = (x, by) => { if (x >= 0 && x < w) for (let q = y0; q <= y1; q++) bins[bin[q * w + x]] += by; }; bins.fill(0); for (let x = 0; x < R; x++) column(x, 1);
    for (let x = 0; x < w; x++) { column(x + R, 1); column(x - R - 1, -1); let most = -1, at = 1; for (let b = 1; b <= N; b++) { const s = bins[b - 1] + 2 * bins[b] + bins[b + 1]; if (s > most) { most = s; at = b; } } tone[y * w + x] = at * 4 - 2; }
  }
  // An island of another colour that is smaller than any sticker is the inside of a thick letter: it takes the colour of what lies around it.
  const area = new Int32Array(w * h).fill(-1), around = (k) => [k % w ? k - 1 : -1, (k + 1) % w ? k + 1 : -1, k - w, k + w].filter((n) => n >= 0 && n < w * h); let edge = [];
  for (let i = 0; i < area.length; i++) if (area[i] < 0) { const part = [i]; area[i] = 0; for (let a = 0; a < part.length; a++) for (const n of around(part[a])) if (area[n] < 0 && Math.abs(tone[n] - tone[part[a]]) <= 24) { area[n] = 0; part.push(n); } if (part.length * C * C >= 3600) { for (const k of part) area[k] = 1; edge = edge.concat(part.filter((k) => around(k).some((n) => area[n] !== 1))); } }
  for (let a = 0; a < edge.length; a++) for (const n of around(edge[a])) if (area[n] === 0) { area[n] = 1; tone[n] = tone[edge[a]]; edge.push(n); }
  return (x, y) => tone[((y / C) | 0) * w + ((x / C) | 0)];
}
const marks = (g, W, H, base) => { const ink = new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) ink[y * W + x] = Math.abs(g[y * W + x] - base(x, y)) > 45 ? 1 : 0; return ink; };
/** Paints over long straight strokes: boxes, underlines and bar codes. The reader takes a boxed warning for a picture and skips it. */
export function unrule(g, W, H, long = 62) {
  const base = paper(g, W, H, 4, 10), ink = marks(g, W, H, base), hit = new Float32Array(W * H).fill(-1);
  // The strip can lean a little, so a stroke may step one pixel aside as it goes.
  // Small blurred letters run together into a line as well. But a rule is equally thick and equally dark all the way, a word is not.
  const even = (o, from, to) => { const v = []; for (let x = from + 3; x < to - 3; x++) v.push(g[o * W + x]); const tone = middle(v), off = Math.max(10, Math.abs(tone - base((from + to) >> 1, o)) * 0.25); if (v.filter((q) => Math.abs(q - tone) <= off).length < v.length * 0.8) return false; const t = []; for (let x = from; x < to; x += 2) { let n = 0; for (let y = o; y >= 0 && o - y < 40 && ink[y * W + x]; y--) n++; for (let y = o + 1; y < H && y - o < 40 && ink[y * W + x]; y++) n++; t.push(n); } const m = middle(t), d = Math.max(2, m * 0.2); return t.filter((n) => Math.abs(n - m) <= d).length > t.length * 0.8; };
  // What is painted over takes the tone of the paper past the nearer end of the stroke: inside a bar code black is the commonest tone.
  const past = (o, k, from, to, len, step, side) => { const a = from - 12, b = to + 11, near = k - from < to - k ? a : b, end = near >= 0 && near < len ? near : near === a && b < len ? b : near === b && a >= 0 ? a : k, i = o * side.by + end * step; return base(i % W, (i / W) | 0); };
  const wipe = (o, from, k, len, step, side) => { for (let q = from; q < k; q++) hit[o * side.by + q * step] = past(o, q, from, k, len, step, side); }, stood = [];
  const trace = (len, step, side) => { for (let o = 0; o < side.n; o++) { let from = -1; for (let k = 0; k <= len; k++) { const i = o * side.by + k * step, on = k < len && (ink[i] || (o > 0 && ink[i - side.by]) || (o < side.n - 1 && ink[i + side.by])) && (ink[i] || from >= 0); if (on && from < 0) from = k; if (!on && from >= 0) { if (k - from >= long) { if (step !== 1) stood.push({ o, from, to: k }); else if (even(o, from, k)) wipe(o, from, k, len, step, side); } from = -1; } } } };
  trace(W, 1, { n: H, by: W }); trace(H, W, { n: W, by: 1 });
  // An upright stroke can be the stem of a letter in a big headline: "Cedar" without the stem of its d is "Cecar". The bars of a bar code stand in a crowd, stems do not. The side of a sticker has paper of one tone on its left and of another on its right.
  const strokes = []; for (const s of stood) { const e = strokes.find((q) => q.last.o === s.o - 1 && Math.min(q.last.to, s.to) - Math.max(q.last.from, s.from) > (s.to - s.from) * 0.5); if (e) { e.last = s; e.all.push(s); } else strokes.push({ first: s, last: s, all: [s] }); }
  const border = (s) => { const at = [s.first, s.last].map((q, i) => ({ x: q.o + (i ? 14 : -14), y: (q.from + q.to) >> 1 })); return at.every((q) => q.x >= 0 && q.x < W) && Math.abs(base(at[0].x, at[0].y) - base(at[1].x, at[1].y)) > 24; };
  for (const s of strokes) { const tall = Math.max(...s.all.map((q) => q.to - q.from)), crowd = strokes.filter((q) => Math.abs(q.first.o - s.first.o) < long * 1.4 && Math.min(q.first.to, s.first.to) - Math.max(q.first.from, s.first.from) > tall * 0.6).length; if (tall > long * 2.2 || crowd >= 8 || border(s)) for (const q of s.all) wipe(q.o, q.from, q.to, H, W, { n: W, by: 1 }); }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (hit[y * W + x] >= 0) for (let q = -2; q <= 2; q++) for (let p = -2; p <= 2; p++) { const X = x + p, Y = y + q; if (X >= 0 && Y >= 0 && X < W && Y < H) g[Y * W + X] = hit[y * W + x]; }
  return g;
}
/** One-way resize with a cubic kernel, widened when shrinking so that thin strokes do not vanish. */
function stretch(a, W, H, n, down) {
  const from = down ? H : W, k = from / n, r = Math.max(1, k), out = new Float32Array(down ? W * n : n * H), cubic = (x) => { x = Math.abs(x); return x < 1 ? 1.5 * x * x * x - 2.5 * x * x + 1 : x < 2 ? -0.5 * x * x * x + 2.5 * x * x - 4 * x + 2 : 0; };
  for (let i = 0; i < n; i++) {
    const at = (i + 0.5) * k - 0.5, i0 = Math.ceil(at - 2 * r), i1 = Math.floor(at + 2 * r), t = []; let s = 0; for (let j = i0; j <= i1; j++) { const v = cubic((j - at) / r); t.push(v); s += v; }
    for (let q = 0, m = down ? W : H; q < m; q++) { let v = 0; for (let j = i0; j <= i1; j++) { const p = Math.max(0, Math.min(from - 1, j)); v += t[j - i0] * a[down ? p * W + q : q * W + p]; } out[down ? i * W + q : q * n + i] = v / s; }
  }
  return out;
}

/** How the reader should look at a picture: a single letter, one block of print, or a whole page (Tesseract's page segmentation modes). */
export const mode = (one) => (one === "letter" ? "10" : one ? "6" : "3");
// A bare upright stroke after a word is a 1. In some typefaces the reader takes it for a bar or a capital I, and "take tablet" must never come out of "take 1 tablet". It is always marked.
const stroke = (w, i, row) => { const e = row[i - 1], h = w.y1 - w.y0; return /^[|!Il\]\[]$/.test(w.text) && e && letters(e.text) > 1 && w.x0 - e.x1 < h * 1.2 && h > (e.y1 - e.y0) * 0.55 ? { ...w, text: "1", conf: Math.min(w.conf, 55) } : w; };
// The reader can draw the box of a word over the digit that follows it, and the digit would then pass for the same print read twice. One reading never sees one place twice, so the word ends where the digit starts.
const part = (w, i, row) => { const n = row[i + 1]; return n && n.x0 < w.x1 && n.x0 > (w.x0 + w.x1) / 2 ? { ...w, x1: n.x0 - 1 } : w; };
/** Tesseract's answer -> plain words with boxes in label pixels. The same print found twice counts once. */
export function words(data, at) {
  const all = (data.blocks ?? []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines)).flatMap((l, line) => l.words.map((w) => ({ text: w.text.trim(), conf: w.confidence, line, x0: at.x0 + w.bbox.x0 / at.by, y0: at.y0 + w.bbox.y0 / at.by, x1: at.x0 + w.bbox.x1 / at.by, y1: at.y0 + w.bbox.y1 / at.by })).map(stroke).map(part)).filter((w) => letters(w.text) && letters(w.text) >= w.text.length * 0.5);
  return all.filter((w, i) => !all.some((o, j) => j !== i && over(o, w) > 0.55 && (o.conf > w.conf || (o.conf === w.conf && j < i))));
}

// In a number the point, comma, slash and dash carry meaning: 2.5 is not 25, 1/2 is not 12. In a word they do not.
const bareword = (t) => (/\d/.test(t) ? t.toLowerCase().replace(/^[^a-z0-9.]+|[^a-z0-9%]+$/g, "").replace(/[^a-z0-9%.,/-]+/g, "") : t.toLowerCase().replace(/[^a-z0-9%]+/g, "")), digit = (t) => /\d/.test(t), letters = (t) => (t.match(/[A-Za-z0-9%]/g) ?? []).length;
const over = (a, b) => { const x = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), y = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0); return x > 0 && y > 0 ? (x * y) / Math.min((a.x1 - a.x0) * (a.y1 - a.y0), (b.x1 - b.x0) * (b.y1 - b.y0)) : 0; };
const middle = (list) => [...list].sort((a, b) => a - b)[list.length >> 1];

/** One list of words out of the two readings. `sure` is false where a person should look for themselves. */
export function agree(large, small) {
  const out = [], used = new Set();
  for (const s of small) {
    const parts = large.filter((l) => over(l, s) > 0.5 && !used.has(l)); if (!parts.length) { if (digit(s.text) ? s.conf >= 40 : s.conf >= 85 && letters(s.text) > 1) out.push({ ...s, line: null, sure: false }); continue; }
    const joined = parts.map((p) => p.text).join(""), low = Math.min(...parts.map((p) => p.conf)), same = bareword(joined) === bareword(s.text);
    // A big word that fell to pieces in the large reading is whole in the small one.
    if (parts.length > 1 && s.conf >= 70 && (same || s.conf > low)) { for (const p of parts) used.add(p); out.push({ ...s, line: parts[0].line, conf: Math.max(s.conf, low), sure: same || s.conf >= 90 }); continue; }
    if (parts.length === 1) { const l = parts[0]; used.add(l); const best = !same && s.conf > l.conf + 25 ? s : l; out.push({ ...best, line: l.line, conf: same ? Math.max(l.conf, s.conf) : best.conf, sure: same ? Math.max(l.conf, s.conf) >= 60 : best.conf >= 92 && letters(best.text) > 2 && !/\d/.test(best.text) && !/\d/.test(s.text) }); }
  }
  for (const l of large) if (!used.has(l) && !out.some((o) => over(o, l) > 0.5)) out.push({ ...l, sure: l.conf >= 92 && letters(l.text) > 2 && !/\d/.test(l.text) });
  return out;
}

/** Letters that stand closer than any space belong to one word; a number stuck to a word does not. */
function tidy(row, h) {
  const out = []; for (const w of row) { const e = out.at(-1); if (e && w.x0 < e.x1 - h * 0.35) { if (letters(w.text) > letters(e.text)) out[out.length - 1] = { ...w, sure: false }; else e.sure = false; continue; } // the same print, read twice
    if (e && w.x0 - e.x1 < h * 0.09 && /[A-Za-z0-9]$/.test(e.text) && /^[A-Za-z0-9]/.test(w.text)) { e.text += w.text; e.x1 = w.x1; e.y0 = Math.min(e.y0, w.y0); e.y1 = Math.max(e.y1, w.y1); e.conf = Math.min(e.conf, w.conf); e.sure = e.sure && w.sure && e.conf >= 85; } else { const close = e && w.x0 - e.x1 < h * 0.2 && /[a-z]$/.test(e.text) && /^[a-z]/.test(w.text); if (close) e.sure = false; /* no space is that narrow: one word in two pieces */ out.push(close ? { ...w, sure: false } : { ...w }); } }
  for (const w of out) w.text = w.text.replace(/^([A-Za-z]{2,})(\d)/, "$1 $2");
  // "5 MG" can come out as "SMG" or "S MG". A dose without a clear number in front of it is never passed on as certain.
  out.forEach((w, i) => { if (/[[\]{}|_~]|[a-z][:;][a-z]/i.test(w.text) || /^[b-z][.,]?$/.test(w.text) || /^(qty|rx)[a-z]/i.test(w.text)) w.sure = false; /* no label prints these: it is the edge of a sticker, half a letter, a piece of a word, or "Qty 90" read as "Qtygo" */ if (/^[oOlISsBgqzZ]{1,3}[.,]?$/.test(w.text) && !/^(I|IS|SO|GO|so|ill)[.,]?$/.test(w.text)) w.sure = false; /* "90" in some faces looks just like "go" */ if (/^[SOQDIlBZGTE|!]{1,4}(MG|MCG|ML)[.,]?$/.test(w.text)) w.sure = false; if (/^(MG|MCG|ML)[.,]?$/i.test(w.text) && !/\d$/.test(out[i - 1]?.text ?? "")) { w.sure = false; if (out[i - 1]) out[i - 1].sure = false; } }); return out;
}

/** Words -> lines -> panels, name of the product first, then round the can to the right. */
export function panels(list, width, paper = false) {
  const lines = [], add = (l, w) => { l.words.push(w); l.h = middle(l.words.map((q) => q.y1 - q.y0)); l.x0 = Math.min(l.x0, w.x0); l.x1 = Math.max(l.x1, w.x1); l.y0 = Math.min(l.y0, w.y0); l.y1 = Math.max(l.y1, w.y1); }, start = (w) => { const l = { words: [], x0: w.x0, x1: w.x1, y0: w.y0, y1: w.y1 }; add(l, w); lines.push(l); };
  // The reader finds lines well but runs them on across panels: cut wherever the gap is wider than any space between words.
  const own = new Map(); for (const w of [...list].sort((a, b) => a.x0 - b.x0)) if (w.line != null) own.set(w.line, [...(own.get(w.line) ?? []), w]);
  for (const row of own.values()) row.forEach((w, i) => { const e = row[i - 1], l = lines.at(-1); if (!e || w.x0 - e.x1 > Math.min(w.y1 - w.y0, e.y1 - e.y0) * 1.7 || Math.max(w.y1 - w.y0, l.h) > Math.min(w.y1 - w.y0, l.h) * 2.2 + 6) start(w); else add(l, w); });
  for (const w of list.filter((q) => q.line == null)) { const h = w.y1 - w.y0, mid = (w.y0 + w.y1) / 2, l = lines.find((q) => Math.abs((q.y0 + q.y1) / 2 - mid) < q.h * 0.4 && w.x0 - q.x1 < q.h * 1.2 && q.x0 - w.x1 < q.h * 1.2); if (l) { add(l, w); l.words.sort((a, b) => a.x0 - b.x0); } else if (h > 8) start(w); }
  // One line can be found in halves by two different looks. Standing in one row with no more than a space between them, the halves are one line.
  for (let i = 0; i < lines.length; i++) for (let j = 0; j < lines.length; j++) { const l = lines[i], m = lines[j]; if (i === j || !l || !m) continue; const h = Math.min(l.h, m.h), gap = m.x0 - l.x1; if (Math.max(l.h, m.h) > h * 1.4 || Math.abs((l.y0 + l.y1 - m.y0 - m.y1) / 2) > h * 0.35 || gap < -h * 0.2 || gap > h * 0.8) continue; for (const w of m.words) add(l, w); l.words.sort((a, b) => a.x0 - b.x0); lines.splice(j, 1); i = -1; break; }
  for (const l of lines) l.words = tidy(l.words, l.h);
  // Bars, drawings and dirt read as short, doubtful scraps; a line made only of those is not print.
  const print = lines.filter((l) => { const n = l.words.reduce((s, w) => s + letters(w.text), 0), c = l.words.reduce((s, w) => s + w.conf * letters(w.text), 0) / n; return c >= 55 && (n >= 3 || l.words.some((w) => w.kept) || (c >= 88 && l.words.length > 1)); });
  print.sort((a, b) => a.y0 - b.y0); const rows = []; for (const l of print) { // pieces of one row go from left to right, even if one of them stands a pixel higher
    const off = (e) => Math.min(...e.map((m) => Math.abs((l.y0 + l.y1 - m.y0 - m.y1) / 2) / Math.min(l.h, m.h))), near = rows.filter((e) => off(e) < 0.35 && !e.some((m) => Math.min(l.x1, m.x1) > Math.max(l.x0, m.x0) + 3)).sort((e, f) => off(e) - off(f))[0]; if (near) near.push(l); else rows.push([l]); }
  const out = []; for (const l of rows.flatMap((q) => q.sort((a, b) => a.x0 - b.x0))) {
    let home = null; for (const p of out) { const e = p.lines.at(-1), x = Math.min(l.x1, p.x1) - Math.max(l.x0, p.x0), gap = l.y0 - e.y1, size = Math.max(l.h, e.h); if (x > Math.min(l.x1 - l.x0, p.x1 - p.x0) * 0.4 && gap < size * 2.6 && (gap > -size * 0.6 || (l.x0 >= e.x1 && Math.abs(l.y0 + l.y1 - e.y0 - e.y1) < size * 0.7)) && (!home || x > home.x)) home = { p, x }; }
    if (home) { const p = home.p; p.lines.push(l); p.x0 = Math.min(p.x0, l.x0); p.x1 = Math.max(p.x1, l.x1); p.y1 = Math.max(p.y1, l.y1); } else out.push({ lines: [l], x0: l.x0, x1: l.x1, y0: l.y0, y1: l.y1 });
  }
  if (!out.length) return [];
  if (paper) { // the edge of the paper is known, so the label is read like a page: column after column, from the left
    const columns = []; for (const p of out.sort((a, b) => a.x0 - b.x0)) { const c = columns.find((q) => Math.min(q.x1, p.x1) - Math.max(q.x0, p.x0) > (p.x1 - p.x0) * 0.5 || (Math.abs(q.x0 - p.x0) < 40)); if (c) { c.list.push(p); c.x1 = Math.max(c.x1, p.x1); } else columns.push({ x0: p.x0, x1: p.x1, list: [p] }); }
    return columns.flatMap((c) => c.list.sort((a, b) => a.y0 - b.y0)).map((p, i) => ({ ...p, front: i === 0 }));
  }
  const big = (p) => Math.max(...p.lines.map((l) => l.h * Math.min(1, l.words.reduce((s, w) => s + letters(w.text), 0) / 5))), front = out.reduce((a, b) => (big(b) > big(a) ? b : a)), way = (p) => { const d = (p.x0 + p.x1) / 2 - (front.x0 + front.x1) / 2; return Math.min(p.x1, front.x1) - Math.max(p.x0, front.x0) > (p.x1 - p.x0) * 0.5 ? 0 : d < 0 ? d + width : d; };
  return out.map((p) => ({ ...p, front: p === front })).sort((a, b) => (a.front ? -1 : b.front ? 1 : way(a) - way(b) || a.y0 - b.y0));
}

/** Second look against the first: same word, trusted; different or seen once, marked. */
export function check(second, first) {
  const seen = new Set(), out = second.map((w) => {
    const parts = first.filter((f) => over(f, w) > 0.5); for (const p of parts) seen.add(p); const joined = parts.sort((a, b) => a.x0 - b.x0).map((p) => p.text).join(""), same = parts.length && bareword(joined) === bareword(w.text), number = /\d/.test(w.text) || /\d/.test(joined);
    if (same) return { ...w, conf: Math.max(w.conf, ...parts.map((p) => p.conf)), sure: number ? Math.min(w.conf, ...parts.map((p) => p.conf)) >= 80 : Math.max(w.conf, ...parts.map((p) => p.conf)) >= 60 }; // a wrong number is worse than a wrong word
    const f = parts.length === 1 && parts[0].conf > w.conf + 25 ? { ...parts[0], line: w.line } : w; return { ...f, sure: !number && f.conf >= 92 && letters(f.text) > 2 };
  });
  for (const f of first) if (!seen.has(f) && (digit(f.text) ? f.conf >= 40 : f.conf >= 85 && letters(f.text) > 1)) out.push({ ...f, line: null, sure: false });
  return out;
}

/** Rows of letters on the flat label that no word in `found` covers: at least three shapes of one height, side by side. With `few` the ones and twos: a digit that was dropped. */
export function unread({ g, W, H }, found, few = false) {
  const seen = new Uint8Array(W * H), parts = [];
  for (let i = 0; i < seen.length; i++) {
    if (seen[i] || g[i] >= 128) continue; const b = { x0: W, y0: H, x1: 0, y1: 0 }; for (const k of shape(g, W, H, i, 128, seen)) { const x = k % W, y = (k / W) | 0; if (x < b.x0) b.x0 = x; if (x >= b.x1) b.x1 = x + 1; if (y < b.y0) b.y0 = y; if (y >= b.y1) b.y1 = y + 1; }
    const w = b.x1 - b.x0, h = b.y1 - b.y0; if (h < 10 || h > H * 0.3 || w < 2 || w > h * 5) continue;
    const x = (b.x0 + b.x1) / 2, y = (b.y0 + b.y1) / 2; if (!found.some((f) => x > f.x0 - 3 && x < f.x1 + 3 && y > f.y0 - 3 && y < f.y1 + 3 && f.y1 - f.y0 < h * 4)) parts.push(b);
  }
  const rows = []; for (const p of parts.sort((a, b) => a.x0 - b.x0)) {
    const h = p.y1 - p.y0, r = rows.find((q) => { const least = Math.min(h, q.h), most = Math.max(h, q.h); return most < least * 1.8 && Math.min(p.y1, q.last.y1) - Math.max(p.y0, q.last.y0) > least * 0.5 && p.x0 - q.x1 < least; });
    if (r) { r.n++; r.last = p; r.x1 = Math.max(r.x1, p.x1); r.y0 = Math.min(r.y0, p.y0); r.y1 = Math.max(r.y1, p.y1); r.h = Math.max(r.h, h); } else rows.push({ ...p, h, n: 1, last: p });
  }
  return rows.filter((q) => (few ? q.n < 3 : q.n >= 3 && q.x1 - q.x0 > q.h * 1.5));
}
/** Words that may have lost a letter: at the ends of a label that was not turned all the way round, and on a join that does not fit well.
 * When the join fits fairly well, a long word that was read clearly is safe; a number never is, because a doubled or lost digit still looks like a number. */
export const cuts = ({ width, whole = true, join }) => (w) => { const room = (w.y1 - w.y0) * 0.6; return (!whole && (w.x0 < room || w.x1 > width - room)) || (!!join && join.like < 0.93 && w.x0 < join.x + 3 && w.x1 > join.x - 3 && (join.like < 0.8 || digit(w.text) || letters(w.text) < 4 || w.conf < 90)); };
/** Whether print stands right beside a word and belongs to no word at all: "INISH" with an F in front of it, wiped out where the light changed.
 *  Every column is looked at from top to bottom, so a change of light from left to right does not count as print. */
export function frayed({ g, W, H }, w, all) {
  const h = w.y1 - w.y0, y0 = Math.max(0, Math.round(w.y0)), y1 = Math.min(H, Math.round(w.y1)), high = (x) => { let lo = 255, hi = 0; for (let y = y0; y < y1; y++) { const v = g[y * W + x]; if (v < lo) lo = v; if (v > hi) hi = v; } return hi - lo; }, cols = (a, b) => { const o = []; for (let x = Math.max(0, Math.round(a)); x <= Math.min(W - 1, Math.round(b)); x++) o.push(x); return o; };
  const inside = cols(w.x0, w.x1), most = inside.map(high).sort((a, b) => a - b)[Math.floor(inside.length * 0.7)] ?? 0, free = (x) => !all.some((o) => o !== w && x > o.x0 - h * 0.1 && x < o.x1 + h * 0.1 && Math.min(o.y1, w.y1) - Math.max(o.y0, w.y0) > h * 0.3);
  return [cols(w.x0 - h * 0.5, w.x0 - h * 0.1), cols(w.x1 + h * 0.1, w.x1 + h * 0.5)].some((side) => side.filter((x) => free(x) && high(x) > most * 0.5).length >= Math.max(3, h * 0.12)); // the slanting edge of a sticker is one or two points wide, a stroke is wider
}
/** `see(picture, one)` hands a picture to the reader; `one` says it holds a single block of print. */
export async function read(label, see) {
  const page = clean(label), look = async (by, box, one, from = page) => { const p = piece(from, by, box); return words(await see(p, one), p); }, even = flatten(label), edge = cuts(label), third = piece(even, Math.min(2.4, 4400 / label.width)), [big, less, colours] = await Promise.all([look(1.5), look(0.75), see(third, false)]), plain = agree(big, less);
  const better = (w) => plain.every((o) => over(o, w) <= 0.3 || w.conf > o.conf + 20), extra = words(colours, third).filter(better).map((w) => ({ ...w, line: `f${w.line}`, sure: false, flat: true })), first = [...plain.filter((o) => !extra.some((w) => over(o, w) > 0.3)), ...extra], rough = panels(first, label.width, label.paper);
  const looked = await Promise.all(rough.map(async (p) => {
    const h = middle(p.lines.flatMap((l) => l.words.map(() => l.h))), pad = h * 0.7, box = { x0: p.x0 - pad, y0: p.y0 - pad, x1: p.x1 + pad, y1: p.y1 + pad }, inside = first.filter((w) => p.lines.some((l) => l.words.some((q) => over(q, w) > 0.5)));
    return check(await look(Math.max(0.5, Math.min(4, 38 / h)), box, true, label.paper || inside.filter((w) => w.flat).length * 2 > inside.length ? even : page), inside).map((w) => ({ ...w, line: w.line == null ? null : `p-${p.x0 | 0}-${p.y0 | 0}-${w.line}` }));
  })); const done = looked.flat();
  const key = new Map(); for (const w of done) if (w.line != null) { const k = w.line.split("-").slice(1).join("-"); if (!key.has(k)) key.set(k, key.size); w.line = key.get(k); }
  const once = done.filter((w, i) => !done.some((o, j) => j !== i && over(o, w) > 0.55 && (o.conf > w.conf || (o.conf === w.conf && j < i))));
  const lost = unread(even, once).sort((a, b) => b.n - a.n).slice(0, 12); (await Promise.all(lost.map((q) => look(Math.max(0.5, Math.min(4, 38 / q.h)), { x0: q.x0 - q.h * 0.35, y0: q.y0 - q.h * 0.35, x1: q.x1 + q.h * 0.35, y1: q.y1 + q.h * 0.35 }, true, even)))).forEach((list, i) => { for (const w of check(list.filter((w) => w.conf >= 70), [])) if (!once.some((o) => over(o, w) > 0.3)) once.push({ ...w, line: `u${i}-${w.line}` }); });
  // A digit on its own is dropped most easily, and it is the dose. Whatever stands in a row with words and was not read is looked at alone.
  const tall = (w) => w.y1 - w.y0, row = (q, w) => Math.abs((q.y0 + q.y1 - w.y0 - w.y1) / 2) < tall(w) * 0.3 && q.h > tall(w) * 0.5 && q.h < tall(w) * 1.3, single = unread(even, once, true).map((q) => ({ q, left: once.find((w) => row(q, w) && q.x0 > w.x1 - 3 && q.x0 - w.x1 < q.h * 1.3), right: once.find((w) => row(q, w) && w.x0 > q.x1 - 3 && w.x0 - q.x1 < q.h * 0.9),
    above: label.paper && once.find((w) => q.h > tall(w) * 0.7 && q.h < tall(w) * 1.3 && q.y0 - w.y1 > 0 && q.y0 - w.y1 < q.h * 1.6 && Math.abs(q.x0 - w.x0) < q.h * 0.5) })).filter((c) => c.left || ((c.right || c.above) && c.q.x1 - c.q.x0 > c.q.h * 0.3)).slice(0, 12); // "under 50" can have its number alone on the next line
  (await Promise.all(single.map(({ q }) => look(Math.max(0.5, Math.min(4, 38 / q.h)), { x0: q.x0 - q.h * 0.3, y0: q.y0 - q.h * 0.3, x1: q.x1 + q.h * 0.3, y1: q.y1 + q.h * 0.3 }, "letter", even)))).forEach((list, i) => {
    const { q, left, right, above } = single[i], best = list.sort((a, b) => b.conf - a.conf)[0], said = best?.conf >= 40 && letters(best.text) <= 3 ? best.text : q.n === 1 && q.x1 - q.x0 < q.h * 0.4 ? "1" : null;
    if (said) once.push({ text: /^[Il|!]$/.test(said) ? "1" : said, conf: 60, sure: false, line: null, kept: true, x0: q.x0, y0: q.y0, x1: q.x1, y1: q.y1 }); else for (const w of left || right ? [left, right] : [above]) if (w) w.sure = false;
  });
  const all = panels(once, label.width, label.paper), every = all.flatMap((p) => p.lines.flatMap((l) => l.words)); for (const w of every) if (edge(w) || frayed(page, w, every)) w.sure = false;
  return { panels: all, words: every.length, doubted: every.filter((w) => !w.sure).length };
}
/** Lines that belong together: the same size and close under each other. A warning on two lines is one warning, and must never be said by half. */
export function groups(panel, loose = 1.1) {
  const out = []; for (const l of panel.lines) { const e = out.at(-1)?.at(-1), h = e && Math.min(e.h, l.h); if (e && l.y0 - e.y1 < h * loose && Math.max(e.h, l.h) < h * 1.4) out.at(-1).push(l); else out.push([l]); }
  return out;
}
export const text = (r) => r.panels.map((p) => p.lines.map((l) => l.words.map((w) => w.text).join(" ")).join("\n")).join("\n\n");
