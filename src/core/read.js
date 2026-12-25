// From the flat label to words a person can hear in the right order.
//
// First look: the whole strip, large and small, only to find out where the panels are. The reader (Tesseract) likes to
// run a line on across two panels, and such a line says something the label does not say.
// Second look: every panel on its own, at the size its print is read best.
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
  const C = 4, w = Math.ceil(W / C), h = Math.ceil(H / C), g = new Float32Array(W * H), low = new Float32Array(w * h), n = new Float32Array(w * h), tone = new Float32Array(w * h), R = 6, bins = new Uint16Array(64);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, v = data[i * 4] * 0.299 + data[i * 4 + 1] * 0.587 + data[i * 4 + 2] * 0.114, k = ((y / C) | 0) * w + ((x / C) | 0); g[i] = v; low[k] += v; n[k]++; } for (let k = 0; k < low.length; k++) low[k] /= n[k];
  // The middle tone of the neighbourhood is the paper: print never covers half of it. The edge of a sticker stays sharp.
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { bins.fill(0); let all = 0; for (let q = Math.max(0, y - R); q <= Math.min(h - 1, y + R); q++) for (let p = Math.max(0, x - R); p <= Math.min(w - 1, x + R); p++) { bins[Math.min(63, low[q * w + p] / 4) | 0]++; all++; } let b = 0, s = bins[0]; while (s * 2 < all) s += bins[++b]; tone[y * w + x] = b * 4 + 2; }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const t = tone[((y / C) | 0) * w + ((x / C) | 0)], d = Math.abs(g[y * W + x] - t) - 8; g[y * W + x] = 255 - Math.max(0, Math.min(255, (d * 255) / Math.max(70, Math.max(t, 255 - t) * 0.75))); }
  return { g: unrule(g, W, H), W, H };
}
/** A piece of the clean label, resized: what the reader gets. Same code in the browser and in the tests. */
export function piece({ g, W, H }, by, box = { x0: 0, y0: 0, x1: W, y1: H }) {
  const x0 = Math.max(0, Math.floor(box.x0)), y0 = Math.max(0, Math.floor(box.y0)), x1 = Math.min(W, Math.ceil(box.x1)), y1 = Math.min(H, Math.ceil(box.y1)), cw = x1 - x0, ch = y1 - y0, part = new Float32Array(cw * ch); for (let y = 0; y < ch; y++) part.set(g.subarray((y0 + y) * W + x0, (y0 + y) * W + x1), y * cw);
  const w = Math.max(8, Math.round(cw * by)), h = Math.max(8, Math.round(ch * by)), full = stretch(stretch(part, cw, ch, w, false), w, ch, h, true), data = new Uint8ClampedArray(w * h * 4); for (let i = 0; i < w * h; i++) { data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = full[i]; data[i * 4 + 3] = 255; }
  return { data, width: w, height: h, x0, y0, by };
}
/** The tone of the paper behind every spot of the label. */
function level(g, W, H) {
  const B = 32, bw = Math.ceil(W / B), bh = Math.ceil(H / B), ground = new Float32Array(bw * bh);
  for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) { const v = []; for (let y = j * B; y < Math.min(H, (j + 1) * B); y += 3) for (let x = i * B; x < Math.min(W, (i + 1) * B); x += 3) v.push(g[y * W + x]); ground[j * bw + i] = middle(v); }
  // A block that is mostly print has the print's own tone in the middle; its neighbours know better.
  const calm = ground.map((_, k) => { const i = k % bw, j = (k / bw) | 0, v = []; for (let q = -1; q <= 1; q++) for (let p = -2; p <= 2; p++) if (i + p >= 0 && i + p < bw && j + q >= 0 && j + q < bh) v.push(ground[(j + q) * bw + i + p]); return middle(v); });
  return (x, y) => calm[((y / B) | 0) * bw + ((x / B) | 0)];
}
const marks = (g, W, H, base) => { const ink = new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) ink[y * W + x] = Math.abs(g[y * W + x] - base(x, y)) > 45 ? 1 : 0; return ink; };
/** Paints over long straight strokes: boxes, underlines and bar codes. The reader takes a boxed warning for a picture and skips it. */
export function unrule(g, W, H, long = 62) {
  const base = level(g, W, H), ink = marks(g, W, H, base), hit = new Uint8Array(W * H);
  // The strip can lean a little, so a stroke may step one pixel aside as it goes.
  // Small blurred letters run together into a line as well. But a rule is equally thick all the way, a word is not.
  const even = (o, from, to) => { const t = []; for (let x = from; x < to; x += 2) { let n = 0; for (let y = o; y >= 0 && o - y < 40 && ink[y * W + x]; y--) n++; for (let y = o + 1; y < H && y - o < 40 && ink[y * W + x]; y++) n++; t.push(n); } const m = middle(t), d = Math.max(2, m * 0.2); return t.filter((n) => Math.abs(n - m) <= d).length > t.length * 0.8; };
  const trace = (len, step, side) => { for (let o = 0; o < side.n; o++) { let from = -1; for (let k = 0; k <= len; k++) { const i = o * side.by + k * step, on = k < len && (ink[i] || (o > 0 && ink[i - side.by]) || (o < side.n - 1 && ink[i + side.by])) && (ink[i] || from >= 0); if (on && from < 0) from = k; if (!on && from >= 0) { if (k - from >= long && (step !== 1 || even(o, from, k))) for (let q = from; q < k; q++) hit[o * side.by + q * step] = 1; from = -1; } } } };
  trace(W, 1, { n: H, by: W }); trace(H, W, { n: W, by: 1 });
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (hit[y * W + x]) for (let q = -2; q <= 2; q++) for (let p = -2; p <= 2; p++) { const X = x + p, Y = y + q; if (X >= 0 && Y >= 0 && X < W && Y < H) g[Y * W + X] = base(X, Y); }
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

/** Tesseract's answer -> plain words with boxes in label pixels. The same print found twice counts once. */
export function words(data, at) {
  const all = (data.blocks ?? []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines)).flatMap((l, line) => l.words.map((w) => ({ text: w.text.trim(), conf: w.confidence, line, x0: at.x0 + w.bbox.x0 / at.by, y0: at.y0 + w.bbox.y0 / at.by, x1: at.x0 + w.bbox.x1 / at.by, y1: at.y0 + w.bbox.y1 / at.by }))).filter((w) => letters(w.text) && letters(w.text) >= w.text.length * 0.5);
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
    if (e && w.x0 - e.x1 < h * 0.09 && /[A-Za-z0-9]$/.test(e.text) && /^[A-Za-z0-9]/.test(w.text)) { e.text += w.text; e.x1 = w.x1; e.y0 = Math.min(e.y0, w.y0); e.y1 = Math.max(e.y1, w.y1); e.conf = Math.min(e.conf, w.conf); e.sure = e.sure && w.sure && e.conf >= 85; } else out.push({ ...w }); }
  for (const w of out) w.text = w.text.replace(/^([A-Za-z]{2,})(\d)/, "$1 $2");
  // "5 MG" can come out as "SMG" or "S MG". A dose without a clear number in front of it is never passed on as certain.
  out.forEach((w, i) => { if (/[[\]{}|_~]/.test(w.text)) w.sure = false; /* no label prints these: it is the edge of a sticker, or half a letter */ if (/^[oOlISsBgqzZ]{1,3}[.,]?$/.test(w.text) && !/^(I|IS|SO|GO|so|ill)[.,]?$/.test(w.text)) w.sure = false; /* "90" in some faces looks just like "go" */ if (/^[SOQDIlBZGTE|!]{1,4}(MG|MCG|ML)[.,]?$/.test(w.text)) w.sure = false; if (/^(MG|MCG|ML)[.,]?$/i.test(w.text) && !/\d$/.test(out[i - 1]?.text ?? "")) { w.sure = false; if (out[i - 1]) out[i - 1].sure = false; } }); return out;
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
  const print = lines.filter((l) => { const n = l.words.reduce((s, w) => s + letters(w.text), 0), c = l.words.reduce((s, w) => s + w.conf * letters(w.text), 0) / n; return c >= 55 && (n >= 3 || (c >= 88 && l.words.length > 1)); });
  const out = []; for (const l of print.sort((a, b) => a.y0 - b.y0)) {
    let home = null; for (const p of out) { const e = p.lines.at(-1), x = Math.min(l.x1, p.x1) - Math.max(l.x0, p.x0), gap = l.y0 - e.y1, size = Math.max(l.h, e.h); if (x > Math.min(l.x1 - l.x0, p.x1 - p.x0) * 0.4 && gap < size * 2.6 && gap > -size * 0.6 && (!home || x > home.x)) home = { p, x }; }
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

/** Words that may have lost a letter: at the ends of a label that was not turned all the way round, and on a join that does not fit well. */
export const cuts = ({ width, whole = true, join }) => (w) => { const room = (w.y1 - w.y0) * 0.6; return (!whole && (w.x0 < room || w.x1 > width - room)) || (!!join && join.like < 0.93 && w.x0 < join.x + 3 && w.x1 > join.x - 3); };
/** `see(picture, one)` hands a picture to the reader; `one` says it holds a single block of print. */
export async function read(label, see) {
  const edge = cuts(label);
  const page = clean(label), look = async (by, box, one, from = page) => { const p = piece(from, by, box); return words(await see(p, one), p); }, even = flatten(label), third = piece(even, Math.min(2.4, 4400 / label.width)), [big, less, colours] = await Promise.all([look(1.5), look(0.75), see(third, false)]), plain = agree(big, less);
  const better = (w) => plain.every((o) => over(o, w) <= 0.3 || w.conf > o.conf + 20), extra = words(colours, third).filter(better).map((w) => ({ ...w, line: `f${w.line}`, sure: false, flat: true })), first = [...plain.filter((o) => !extra.some((w) => over(o, w) > 0.3)), ...extra], rough = panels(first, label.width, label.paper);
  const looked = await Promise.all(rough.map(async (p) => {
    const h = middle(p.lines.flatMap((l) => l.words.map(() => l.h))), pad = h * 0.7, box = { x0: p.x0 - pad, y0: p.y0 - pad, x1: p.x1 + pad, y1: p.y1 + pad }, inside = first.filter((w) => p.lines.some((l) => l.words.some((q) => over(q, w) > 0.5)));
    return check(await look(Math.max(0.5, Math.min(4, 38 / h)), box, true, inside.filter((w) => w.flat).length * 2 > inside.length ? even : page), inside).map((w) => ({ ...w, line: w.line == null ? null : `p-${p.x0 | 0}-${p.y0 | 0}-${w.line}` }));
  })); const done = looked.flat();
  const key = new Map(); for (const w of done) if (w.line != null) { const k = w.line.split("-").slice(1).join("-"); if (!key.has(k)) key.set(k, key.size); w.line = key.get(k); }
  const once = done.filter((w, i) => !done.some((o, j) => j !== i && over(o, w) > 0.55 && (o.conf > w.conf || (o.conf === w.conf && j < i)))), all = panels(once, label.width, label.paper), every = all.flatMap((p) => p.lines.flatMap((l) => l.words)); for (const w of every) if (edge(w)) w.sure = false;
  return { panels: all, words: every.length, doubted: every.filter((w) => !w.sure).length };
}
/** Lines that belong together: the same size and close under each other. A warning on two lines is one warning, and must never be said by half. */
export function groups(panel, loose = 1.1) {
  const out = []; for (const l of panel.lines) { const e = out.at(-1)?.at(-1), h = e && Math.min(e.h, l.h); if (e && l.y0 - e.y1 < h * loose && Math.max(e.h, l.h) < h * 1.4) out.at(-1).push(l); else out.push([l]); }
  return out;
}
export const text = (r) => r.panels.map((p) => p.lines.map((l) => l.words.map((w) => w.text).join(" ")).join("\n")).join("\n\n");
