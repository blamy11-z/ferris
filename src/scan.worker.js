import { Live } from "./core/live.js";
// Everything about the picture happens here, on this device. The page sends frames and gets back how far the turn has come.
let live, last = 0;
onmessage = ({ data }) => {
  if (data.type === "start") { live = new Live(data.W, data.H, data.most ? { most: data.most } : {}); last = 0; return postMessage({ type: "ready" }); }
  if (!live) return;
  if (data.type === "frame") {
    const s = live.add(new Uint8ClampedArray(data.buffer), data.time); let strip = null;
    if (live.phase !== "look" && live.frames.length - last >= 3) { last = live.frames.length; const p = live.preview(); if (p && p.width > 2) strip = { data: p.data.buffer, width: p.width, height: p.height }; }
    postMessage({ type: "status", ...s, strip }, strip ? [strip.data] : []);
  }
  if (data.type === "finish") {
    const n = live.frames.length; if (n < 20) return postMessage({ type: "result", problem: "short" });
    try { const r = live.finish(), l = r.label; live = null; if (!(l.width > 40) || (r.degrees < 60 && !r.closed) || r.held < 0.35) return postMessage({ type: "result", problem: "nothing" }); postMessage({ type: "result", closed: r.closed, torn: r.torn, degrees: r.degrees, label: { data: l.data.buffer, width: l.width, height: l.height, paper: !!l.paper, whole: r.closed, join: l.join ?? null } }, [l.data.buffer]); }
    catch (e) { live = null; postMessage({ type: "result", problem: "nothing", detail: String(e) }); }
  }
};
