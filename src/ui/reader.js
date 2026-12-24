import { createWorker } from "tesseract.js";
import { read } from "../core/read.js";
// Tesseract, served from this site: no picture and no word leaves the device.
const base = new URL(import.meta.env.BASE_URL + "reader/", location.href).href; let ready;
export const wake = () => (ready ??= createWorker("eng", 1, { workerPath: base + "worker.min.js", corePath: base, langPath: base, gzip: true, workerBlobURL: false }).catch((e) => { ready = null; throw e; }));
export async function readLabel(label, tell = () => {}) {
  const w = await wake(); let n = 0;
  return read(label, async (p, one) => { tell(++n); const c = document.createElement("canvas"); c.width = p.width; c.height = p.height; c.getContext("2d").putImageData(new ImageData(p.data, p.width, p.height), 0, 0); await w.setParameters({ tessedit_pageseg_mode: one ? "6" : "3" }); return (await w.recognize(c, {}, { blocks: true })).data; });
}
