import { load } from "./bottle.js"; import { LONG, PT, U } from "./label.js";
// How far print blurs at 12 inches. Someone with 20/N sees strokes of N/20 minutes of arc; at 12 inches one minute is a
// quarter of a point. A Gaussian of 0.78 strokes leaves about 5 % of the contrast in a stroke pattern of that size.
export const LEVELS = [["20/20", 1], ["20/40", 2], ["20/70", 3.5], ["20/200", 10]], blurPoints = (arc) => (arc <= 1 ? 0 : 0.78 * arc * 0.2515);
export async function sight() {
  const box = document.getElementById("blur"), c = document.getElementById("sight"), r = document.getElementById("eyes"), out = document.getElementById("acuity"), { label } = await load(), g = c.getContext("2d");
  const fit = () => { const w = c.clientWidth, d = Math.min(2, devicePixelRatio || 1); c.width = Math.round(w * d); c.height = Math.round((c.width * label.height) / label.width); g.imageSmoothingQuality = "high"; let from = label; while (from.width > c.width * 2) { const h = document.createElement("canvas"); h.width = from.width >> 1; h.height = from.height >> 1; const q = h.getContext("2d"); q.imageSmoothingQuality = "high"; q.drawImage(from, 0, 0, h.width, h.height); from = h; } g.drawImage(from, 0, 0, c.width, c.height); set(); };
  const set = () => { const [name, arc] = LEVELS[+r.value]; out.textContent = name; r.setAttribute("aria-valuetext", name); box.style.setProperty("--blur", (blurPoints(arc) * PT * (c.clientWidth / (LONG * U))).toFixed(2)); };
  r.addEventListener("input", set); addEventListener("resize", fit); fit();
}
