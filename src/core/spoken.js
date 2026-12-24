// What is printed on a label is not what a person would say. "MG" is milligrams, "Rx 4471902" is not four million.
const MONTH = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"], digits = (t) => t.replace(/\D/g, "").split("").join(" ");
const UNIT = { mg: "milligrams", mcg: "micrograms", ml: "milliliters", g: "grams", iu: "units", oz: "ounces", hr: "hour", hrs: "hours", tab: "tablet", tabs: "tablets", cap: "capsule", caps: "capsules" };
/** "TAKE 2 TABLETS, 10 MG" -> "take 2 tablets, 10 milligrams". Amounts are never changed, only the way they are said. */
export function spoken(text) {
  return text
    .replace(/\((\d{3})\)\s*(\d{3})[-. ](\d{4})\b/g, (_, a, b, c) => `phone ${digits(a)}, ${digits(b)}, ${digits(c)}`)
    .replace(/\b(0?[1-9]|1[0-2])\/(0?[1-9]|[12]\d|3[01])\/((?:20)?\d\d)\b/g, (_, m, d, y) => `${MONTH[m - 1]} ${+d}, ${y.length === 2 ? "20" + y : y}`)
    .replace(/\bRx\b\.?\s*(#?\s*\d+)?/gi, (_, n) => "prescription" + (n ? ` number ${digits(n)}` : ""))
    .replace(/\bDr\.?(?=\s+[A-Z])/g, "doctor").replace(/\bQty\b\.?/gi, "quantity").replace(/\b(\d+ [A-Z][\w ]*?) St\b\.?/g, "$1 street").replace(/\bOH\b/g, "Ohio")
    .replace(/(\d)\s*(mcg|mg|ml|iu|oz|g|hrs?)\b\.?/gi, (_, n, u) => `${n} ${UNIT[u.toLowerCase()]}`).replace(/\b(tabs?|caps?)\b\.?/gi, (u) => UNIT[u.toLowerCase().replace(".", "")])
    .replace(/\b1 (milligram|microgram|milliliter|gram|unit|ounce)s\b/g, "1 $1")
    .replace(/\b\d(?:[ ]?\d){4,}\b/g, digits) // five figures and more are a number to copy, not an amount
    .replace(/\b[A-Z][A-Z']+\b/g, (w) => w.toLowerCase()).replace(/\s+/g, " ").replace(/,\s*,/g, ",").trim();
}
const LINK = /^(a|an|the|and|or|with|without|by|for|from|in|into|on|to|at|of|if|as|than|before|after|until|while|when|every|each|daily|twice|once|not|do|may|per|your|this|is|are)$/i, end = /[.,;:!?]$/;
/**
 * The words of lines that belong together, as one sentence. A pause goes where the label itself leaves room: at a wide gap, or where a line stops
 * although the next word would have fitted. Never inside a phrase: "do not take, with aspirin" is a different warning.
 * Each word: { text, sure, x0, x1, y0, y1, row: which line it stands on, far: where its column ends }.
 */
export function sentence(list) {
  return spoken(list.map((w, i) => {
    const n = list[i + 1], own = w.sure ? w.text : `${w.text}, not sure,`; if (!n || end.test(own)) return own; const plain = (t) => t.replace(/[^\w']/g, "");
    const room = n.row === w.row ? n.x0 - w.x1 > (w.y1 - w.y0) * 0.95 : w.x1 + (n.x1 - n.x0) < w.far - 8, on = n.row !== w.row && (/^[a-z]/.test(n.text) || LINK.test(plain(n.text)) || LINK.test(plain(w.text))); return room && !on ? own + "," : own;
  }).join(" "));
}
const PAPERS = /\(\d{3}\)\s*\d{3,4}\b|\b\d{3}[-.]\d{3}[-.]\d{4}\b|\bRx\b\W*\d{4}|\b[A-Z]{2} \d{5}\b|^[\d\s-]{6,}$/, OPEN = /\b(call|phone|at|to|or|and|with)[:,]?$/i;
/** Puts the words in the order they are said: as printed, but the address, the phone number and the bare numbers come last, because how to take the medicine matters first. */
export function turns(words) {
  const lines = []; for (const w of words) { if (lines.at(-1)?.row !== w.row) lines.push({ row: w.row, group: w.group, list: [] }); lines.at(-1).list.push(w); }
  const rows = []; lines.forEach((l, i) => { const own = (q) => q.list.map((w) => w.text).join(" "), before = lines[i - 1]; l.last = PAPERS.test(own(l)) && !(before?.group === l.group && OPEN.test(own(before))); const r = rows.at(-1); if (r && r.group === l.group && r.last === l.last) r.list.push(...l.list); else rows.push({ group: l.group, last: l.last, list: [...l.list] }); });
  return [...rows.filter((r) => !r.last), ...rows.filter((r) => r.last)].map(({ list }) => ({ list, text: sentence(list) }));
}
