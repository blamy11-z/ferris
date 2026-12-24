import { createWorker } from "tesseract.js";
import { read } from "../core/read.js";
import { share } from "../core/share.js";
// Tesseract, served from this site: no picture and no word leaves the device. A computer gets several readers, a phone gets one.
const base = new URL(import.meta.env.BASE_URL + "reader/", location.href).href, many = matchMedia("(pointer: coarse)").matches || (navigator.deviceMemory ?? 8) < 4 ? 1 : Math.max(1, Math.min(3, (navigator.hardwareConcurrency ?? 2) >> 2)); let ready;
const one = () => createWorker("eng", 1, { workerPath: base + "worker.min.js", corePath: base, langPath: base, gzip: true, workerBlobURL: false }).then(async (w) => { await w.setParameters({ debug_file: "/dev/null" }); return w; }); // its notes to itself do not belong in the console
export const wake = () => (ready ??= one().then(async (first) => share([first, ...(await Promise.all(Array.from({ length: many - 1 }, one)))], see)).catch((e) => { ready = null; throw e; }));
async function see(w, p, block) { const c = document.createElement("canvas"); c.width = p.width; c.height = p.height; c.getContext("2d").putImageData(new ImageData(p.data, p.width, p.height), 0, 0); await w.setParameters({ tessedit_pageseg_mode: block ? "6" : "3" }); return (await w.recognize(c, {}, { blocks: true })).data; }
export async function readLabel(label) { return read(label, await wake()); }
