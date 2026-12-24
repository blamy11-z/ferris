import { load, loadTurn, paint, span } from "./bottle.js";
const calm = matchMedia("(prefers-reduced-motion: reduce)"), ease = (t) => 1 - Math.pow(1 - t, 3.2);
/** On opening, the bottle turns once and its label comes off to the left. Then it stands still. */
export async function hero(canvas) {
  const g = canvas.getContext("2d"), k = await load(); let W, H, spot, far = span, now = 1;
  const measure = () => {
    const b = canvas.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1), wide = b.width > 760, low = b.height - (wide ? 34 : 26), say = canvas.parentElement.querySelector(".say").getBoundingClientRect().bottom - b.top, head = canvas.parentElement.querySelector("h1").getBoundingClientRect().bottom - b.top;
    const r = wide ? Math.min(b.width * 0.122, (low - head - 8) / 3.62) : Math.min(b.width * 0.215, (low - say - 14) / 3.62); W = canvas.width = Math.round(b.width * d); H = canvas.height = Math.round(b.height * d); const x = b.width - r * (wide ? 1.75 : 1.2); spot = { r: r * d, floor: low * d, x: x * d };
    far = wide ? span * 0.75 : // on a wide screen the last sticker still sits on the glass
      Math.min(span, (x - 14) / (r * 1.048)); // a phone has room for the first half of the label, the half that says what to take
  };
  const draw = (t) => { now = t; const s = far * t; g.clearRect(0, 0, W, H); paint(g, k, { ...spot, front: s, peel: s, rest: far }); };
  measure(); addEventListener("resize", () => { measure(); draw(now); });
  if (calm.matches || new URLSearchParams(location.search).has("still")) return draw(1);
  draw(0.001); await loadTurn(); const t0 = performance.now() + 250, long = 3600, tick = (n) => { const t = Math.max(0, Math.min(1, (n - t0) / long)); draw(Math.max(0.001, ease(t))); if (t < 1) requestAnimationFrame(tick); }; requestAnimationFrame(tick);
}
