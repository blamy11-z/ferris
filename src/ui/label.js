// The label of a medicine that does not exist, drawn flat the way the pharmacy prints it.
// One unit is the radius of the bottle, 700 px here. Type sizes follow the averages Shrank and others measured on
// 85 real labels in 2007: pharmacy name 13.6 point, instructions 9.3, drug name 8.9, warning stickers 6.5.
export const U = 700, LONG = 6.0, TALL = 1.72, PT = U / 54; // a bottle one and a half inches wide: its radius is 54 points
export const LINES = {
  shop: "Alder Street Pharmacy", street: "214 Alder St, Dayton, OH 45402", phone: "(937) 555-0142", rx: "Rx 4471902", doctor: "Dr. R. Pruitt", who: "JOAN WHITAKER",
  sig: ["TAKE 2 TABLETS BY MOUTH", "TWICE DAILY WITH FOOD"], drug: "SORVELIN 10 MG TABLET", foot: ["Qty 120", "Refills 2", "Filled 12/02/26", "Discard after 12/02/27"],
  side: ["This medicine is a white,", "oblong tablet with a line", "across the middle.", "Store at room temperature", "and away from light."],
  warn: [["MAY CAUSE DROWSINESS.", "USE CARE WHEN DRIVING."], ["DO NOT TAKE", "WITH ASPIRIN."], ["DO NOT CRUSH", "OR CHEW."]],
};
export const INK = "#14201c", GREEN = "#0b4638", PAPER = "#ffffff", STICKERS = [["#ffd21f", "#14201c"], ["#c8202b", "#ffffff"], ["#1f5fbf", "#ffffff"]];
const face = (w, px) => `${w} ${px}px "Arimo Variable", Arimo, Arial, sans-serif`;
export async function drawLabel() {
  await Promise.all([400, 700].map((w) => document.fonts.load(face(w, 90), "Ag2")));
  const c = document.createElement("canvas"); c.width = Math.round(LONG * U); c.height = Math.round(TALL * U); const g = c.getContext("2d"), W = c.width, H = c.height;
  const t = (s, x, y, w, px, fill = INK, track = 0) => { g.font = face(w, px); g.fillStyle = fill; g.letterSpacing = track + "px"; g.fillText(s, x, y); return x + g.measureText(s).width; };
  g.fillStyle = PAPER; g.fillRect(0, 0, W, H); g.fillStyle = GREEN; g.fillRect(0, 0, W, 34); g.fillRect(0, H - 34, W, 34);
  const x = 92; let y = 216; t(LINES.shop, x, y, 700, 13.6 * PT, GREEN, -3); y += 92; t(`${LINES.street}   ${LINES.phone}`, x, y, 400, 5.4 * PT);
  y += 122; let e = t(LINES.rx, x, y, 700, 8 * PT); t(LINES.doctor, e + 70, y, 400, 7 * PT); y += 116; t(LINES.who, x, y, 700, 8 * PT);
  y += 160; for (const s of LINES.sig) { t(s, x, y, 700, 9.3 * PT); y += 138; } y += 22; t(LINES.drug, x, y, 700, 8.9 * PT); y += 104; e = x; for (const s of LINES.foot) e = t(s, e, y, 400, 5.2 * PT) + 52;
  const m = 2222; y = 170; for (const s of LINES.side) { t(s, m, y, 400, 5.4 * PT); y += 90; }
  let at = m, k = 61; while (at < m + 640) { k = (k * 48271) % 2147483647; const b = 5 + (k % 4) * 5; g.fillStyle = INK; g.fillRect(at, 720, b, 250); at += b + 6 + ((k >> 4) % 4) * 5; } t("0 4471902 6", m + 130, 1040, 400, 5 * PT, INK, 4);
  const s0 = 3120, sw = W - s0 - 60, sh = 338, px = 6.5 * PT; LINES.warn.forEach((rows, i) => { const top = 62 + i * (sh + 30), [ground, on] = STICKERS[i]; g.fillStyle = ground; g.fillRect(s0, top, sw, sh); rows.forEach((r, j) => t(r, s0 + 52, top + sh / 2 + px * 0.36 + (j - (rows.length - 1) / 2) * px * 1.28, 700, px * (i ? 1.12 : 0.82), on)); });
  return c;
}
