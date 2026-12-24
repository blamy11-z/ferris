// The numbers on the page come out of results/, so the page cannot say anything the tests did not.
import { readFileSync, existsSync } from "node:fs"; const load = (f) => JSON.parse(readFileSync(new URL("../results/" + f, import.meta.url))), sum = (r, k) => r.reduce((s, x) => s + x[k], 0), n = (x) => x.toLocaleString("en-US"), esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;");
export function tests() {
  const us = load("vials-words-real.json"), them = load("vials-photos.json"), all = sum(us, "words"), pc = (x) => Math.round((100 * x) / all), bar = (name, x, own) => `<div${own ? ' class="us"' : ""}><dt>${name}</dt><dd><i style="--v:${(x / all).toFixed(4)}"></i><b>${pc(x)}%</b></dd></div>`;
  const small = load("vials-words.json"), miss = sum(us, "wrong"), loose = us.reduce((s, r) => s + r.wrongUnmarked.length, 0);
  return `<section class="tests" id="tests"><div class="wrap">
  <h2>One turn read ${pc(sum(us, "read"))}% of the words</h2>
  <p class="big">The share of ${n(all)} printed words that came out right, on ${us.length} pill bottles Ferris had not seen while it was being built.</p>
  <dl class="bars">${bar("Best single still", sum(them, "photo"))}${bar("12 stills, read one by one", sum(them, "album"))}${bar("The whole turn, laid flat", sum(us, "read"), true)}</dl>
  <p class="small">The bottles are computer-drawn films with shake, glare and noise. Their print has the average sizes measured on real pharmacy labels. The stills come from the same films and went through the same reader, so a sharper photo could do better than these. On print half that size Ferris read ${Math.round((100 * sum(small, "read")) / sum(small, "words"))}%. It has not been tested on patients.</p>
</div></section>`;
}
export function cases() {
  const f = load("doubts.json"), us = load("vials-words-real.json"), said = sum(us, "said"), marked = sum(us, "doubted"), wrong = sum(us, "wrong"), loose = us.reduce((s, r) => s + r.wrongUnmarked.length, 0);
  return `<section class="wrap doubt" id="doubt">
  <h2>If a word is unclear, Ferris says so</h2>
  <div class="cases"><p class="over" aria-hidden="true"><span>On the label</span><span>What Ferris read</span></p>${f.map((c) => `<figure><img src="/doubt/${c.file}" width="${c.w}" height="${c.h}" style="--w:${(c.w / Math.max(...f.map((x) => x.w))).toFixed(3)}" alt="On the label: ${esc(c.printed)}"><figcaption><span class="hear">Ferris read: </span>${c.line.map((w) => (w.sure ? esc(w.text) : `<span class="unsure">${esc(w.text)}<span class="hear"> (not sure)</span></span>`)).join(" ")}</figcaption></figure>`).join("")}</div>
  <p class="big">In the test below it read out ${n(said)} words, marked ${marked} of them as unsure and got ${wrong} wrong. ${loose === 0 ? "Every wrong word was one it had marked." : `${loose === 1 ? "One wrong word was" : `${loose} wrong words were`} not marked, so compare what you hear with the picture.`}</p>
</section>`;
}
const has = (...f) => f.every((x) => existsSync(new URL("../results/" + x, import.meta.url)));
export default { name: "figures", transformIndexHtml: { order: "pre", handler: (html) => html.replace("<!-- tests -->", () => (has("vials-words-real.json", "vials-photos.json", "vials-words.json") ? tests() : "")).replace("<!-- cases -->", () => (has("doubts.json", "vials-words-real.json") ? cases() : "")) } };
