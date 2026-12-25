import { drawLabel, LONG, TALL } from "./label.js";

// The bottle was path traced once (design/model). The page puts the printed label on it, turns it and peels it.
const D = 22, EYE = 1.5, VIEW = 3.96, MID = 1.72, LOW = 0.32, RAD = 1.006, C = Math.PI * 2, NEAR = D / (D - RAD), FRAMES = 72, base = import.meta.env.BASE_URL + "bottle/";
export const span = LONG, ROUND = C;
const image = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
let kit, spin; const turns = new Array(FRAMES).fill(null);
export function load() { return (kit ??= Promise.all([image(base + "bare.webp"), fetch(base + "paper.json").then((r) => r.json()), drawLabel()]).then(([bare, paper, label]) => ({ bare, paper, front: paper[64], label, sizes: new Map() }))); }
/** The other 71 views of the bottle. They are only needed once it turns. */
export function loadTurn() { return (spin ??= Promise.all(turns.map((_, i) => image(`${base}turn-${String(i).padStart(3, "0")}.webp`).then(async (im) => { await im.decode?.().catch(() => {}); turns[i] = im; }).catch(() => null)))); }

/** The label at the exact size it is shown, so its small print stays sharp. */
function sized(k, h) { h = Math.max(8, Math.round(h)); if (!k.sizes.has(h)) { let from = k.label; while (from.height > h * 2.2) from = shrink(from, from.width >> 1, from.height >> 1); k.sizes.set(h, shrink(from, Math.round((LONG / TALL) * h), h)); if (k.sizes.size > 6) k.sizes.delete(k.sizes.keys().next().value); } return k.sizes.get(h); }
function shrink(from, w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(from, 0, 0, w, h); return c; }

/**
 * g: 2D context in device pixels. x: middle of the bottle, floor: where it stands, r: its radius.
 * front: which part of the label faces the viewer (radians from its left edge); rest: the same for the still picture.
 * peel: how much of the label has come off and lies flat to the left; null keeps it all on.
 */
export function paint(g, k, { x, floor, r, front, peel = null, rest = 0, label = true }) {
  const h = VIEW * r, w = (952 / 1400) * h, top = floor - h * ((MID + VIEW / 2) / VIEW), turn = ((((front - rest) / C) % 1) + 1) % 1, f = Math.round(turn * FRAMES) % FRAMES;
  g.imageSmoothingQuality = "high"; g.drawImage(k.bare, x - w / 2, top, w, h);
  // Cap, glass edge, base and shadow stay the same all the way around, so they come from the large picture. Only the tablets behind the glass change.
  if (f && turns[f]) { const at = (v) => top + ((MID + VIEW / 2 - v) / VIEW) * h; g.save(); g.beginPath(); g.rect(x - 0.955 * r, at(2.42), 1.91 * r, at(0.17) - at(2.42)); g.clip(); g.drawImage(turns[f], x - w / 2, top, w, h); g.restore(); }
  if (label) {
    const px = RAD * r, tex = sized(k, TALL * r * NEAR), s = tex.width / LONG, end = Math.PI / 2 - Math.asin(1 / D), Y = (v, z) => floor - (EYE + ((v - EYE) * D) / (D - z)) * r;
    for (let c = Math.ceil(-px); c < px; c++) {
      let a = 0; for (let i = 0; i < 4; i++) a = Math.asin(Math.max(-1, Math.min(1, ((c + 0.5) / px) * (1 - (RAD * Math.cos(a)) / D)))); if (Math.abs(a) > end) continue;
      let u = front + a * RAD; if (peel != null) { if ((a < 0 && u >= 0) || u >= C) continue; if (u < 0) u += C; } else u = ((u % C) + C) % C;
      if (u >= LONG - 0.002) continue; const z = RAD * Math.cos(a), y0 = Y(LOW + TALL, z), y1 = Y(LOW, z), sw = Math.max(1, Math.min(tex.width - u * s, s / (px * Math.max(0.06, Math.cos(a)))));
      g.drawImage(tex, u * s, 0, sw, tex.height, Math.round(x + c), y0, 1.6, y1 - y0); const lit = k.paper[Math.round((Math.sin(a) * 0.5 + 0.5) * 128)]; g.fillStyle = `rgba(20,16,10,${Math.max(0, 1 - lit / k.front).toFixed(3)})`; g.fillRect(Math.round(x + c), y0, 1, y1 - y0);
    }
  }
  if (peel != null && peel > 0) sheet(g, k, { x, floor, r, peel: Math.min(peel, LONG), past: Math.max(0, peel - LONG) });
}
/** The part that has come off: flat, facing the reader, still touching the front of the bottle. */
function sheet(g, k, { x, floor, r, peel, past }) {
  const s = r * NEAR, y0 = floor - (EYE + (LOW + TALL - EYE) * NEAR) * r, hgt = Math.round(TALL * s), tex = sized(k, hgt), w = Math.min(tex.width, (peel * tex.width) / LONG), left = x - past * s - w, low = floor - r * 0.02; if (w < 1) return;
  g.save(); g.filter = `blur(${r * 0.07}px)`; g.fillStyle = "rgba(30,34,30,.16)"; g.fillRect(left + r * 0.1, low - r * 0.03, Math.max(0, w - r * 0.35), r * 0.07); g.restore();
  g.save(); g.shadowColor = "rgba(20,26,22,.30)"; g.shadowBlur = r * 0.09; g.shadowOffsetY = r * 0.035; g.fillStyle = "#fff"; g.fillRect(left, y0, w, hgt); g.restore();
  g.drawImage(tex, 0, 0, w, tex.height, left, y0, w, hgt);
  const curl = Math.min(r * 0.42, w), e = g.createLinearGradient(left, 0, left + curl, 0); e.addColorStop(0, "rgba(20,26,22,.13)"); e.addColorStop(0.3, "rgba(20,26,22,.03)"); e.addColorStop(0.55, "rgba(20,26,22,0)"); g.fillStyle = e; g.fillRect(left, y0, curl, hgt); // the loose end lifts a little
}
