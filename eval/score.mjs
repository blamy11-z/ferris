// Words of the known text that were read correctly and in order, line by line.
export const words = (t) => t.toLowerCase().replace(/[^a-z0-9%./ ]+/g, " ").replace(/[.]+(?= |$)/g, "").split(/\s+/).filter(Boolean);
export function lcs(a, b) { const d = new Array(b.length + 1).fill(0); for (const x of a) { let p = 0; for (let j = 1; j <= b.length; j++) { const o = d[j]; d[j] = x === b[j - 1] ? p + 1 : Math.max(d[j], d[j - 1]); p = o; } } return d[b.length]; }
export function score(truthLines, text) {
  const read = text.split("\n").map(words).filter((l) => l.length); let hit = 0, all = 0; const missed = [];
  for (const line of truthLines) { const t = words(line); const best = read.reduce((m, l) => Math.max(m, lcs(t, l)), 0); hit += best; all += t.length; if (best < t.length) missed.push(line); }
  return { hit, all, missed };
}
