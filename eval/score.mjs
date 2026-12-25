// Words of the known text that were read correctly and in order, line by line.
// A line with wide gaps ("Qty 90   Refills 4   Discard after ...") may come out as up to three pieces. They count together only if every word in them belongs to that line.
export const words = (t) => t.toLowerCase().replace(/[^a-z0-9%./ ]+/g, " ").replace(/[.]+(?= |$)/g, "").split(/\s+/).filter(Boolean);
export function lcs(a, b) { const d = new Array(b.length + 1).fill(0); for (const x of a) { let p = 0; for (let j = 1; j <= b.length; j++) { const o = d[j]; d[j] = x === b[j - 1] ? p + 1 : Math.max(d[j], d[j - 1]); p = o; } } return d[b.length]; }
export const pieces = (read, t) => read.flatMap((l, i) => { const own = (x) => x && lcs(t, x) === x.length, out = [l]; if (own(l) && own(read[i + 1])) { out.push([...l, ...read[i + 1]]); if (own(read[i + 2])) out.push([...l, ...read[i + 1], ...read[i + 2]]); } return out; });
export function score(truthLines, text) {
  const read = text.split("\n").map(words).filter((l) => l.length); let hit = 0, all = 0; const missed = [];
  for (const line of truthLines) { const t = words(line); const best = pieces(read, t).reduce((m, l) => Math.max(m, lcs(t, l)), 0); hit += best; all += t.length; if (best < t.length) missed.push(line); }
  return { hit, all, missed };
}
