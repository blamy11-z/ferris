// The numbers on the page come out of results/, so the page cannot say anything the tests did not.
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs"; const load = (f) => JSON.parse(readFileSync(new URL("../results/" + f, import.meta.url))), sum = (r, k) => r.reduce((s, x) => s + x[k], 0), n = (x) => x.toLocaleString("en-US"), esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;");
export function tests() {
  const us = load("vials-words-real.json"), them = load("vials-photos.json"), all = sum(us, "words"), pc = (x, of = all) => ((100 * x) / of).toFixed(1), bar = (name, x, own) => `<div${own ? ' class="us"' : ""}><dt>${name}</dt><dd><i style="--v:${(x / all).toFixed(4)}"></i><b>${pc(x)}%</b></dd></div>`;
  const small = load("vials-words.json"), tube = load("youtube.json"), digits = load("vials-doses.json"), miss = sum(us, "wrong"), loose = us.reduce((s, r) => s + r.wrongUnmarked.length, 0);
  return `<section class="tests" id="tests"><div class="wrap">
  <h2>One turn read ${pc(sum(us, "read"))}% of the words</h2>
  <p class="big">${n(sum(us, "read"))} of ${n(all)} printed words came out right${digits.lost.length ? "" : `, and so did all ${digits.numbers} numbers`}. The test was ${us.length} computer-drawn bottles it had never seen: 8 labels, 3 films of each. Three earlier sets showed me faults that I then fixed, so they don’t count.</p>
  <dl class="bars">${bar("Best single still", sum(them, "photo"))}${bar("12 stills, read one by one", sum(them, "album"))}${bar("The whole turn, laid flat", sum(us, "read"), true)}</dl>
  <p class="small">The films have shake, glare and noise. Their print has the average sizes measured on real pharmacy labels. The stills come from the same films and went through the same reader, so a sharper photo could do better than these. On ${small.length} earlier bottles with print half that size, which I also used for tuning, Ferris read ${pc(sum(small, "read"), sum(small, "words"))}%. I also tried ${tube.length} films from YouTube, ${tube.filter((r) => /can/.test(r.shows)).length} drink cans and a jar of capsules. ${tube.filter((r) => r.whole).length} labels came out whole, and Ferris said that part of the other ${tube.filter((r) => !r.whole).length} was missing. It has not been tested on patients.</p>
</div></section>`;
}
export function cases() {
  const f = load("doubts.json"), us = load("vials-words-real.json"), said = sum(us, "said"), wrong = sum(us, "wrong"), loose = us.reduce((s, r) => s + r.wrongUnmarked.length, 0);
  return `<section class="wrap doubt" id="doubt">
  <h2>Ferris says which words it doubts</h2>
  <div class="cases"><p class="over" aria-hidden="true"><span>On the label</span><span>What you hear</span></p>${f.map((c) => `<figure><img src="/doubt/${c.file}" width="${c.w}" height="${c.h}" style="--w:${(c.w / Math.max(...f.map((x) => x.w))).toFixed(3)}" alt="On the label: ${esc(c.printed)}"><figcaption><span class="hear">You hear: </span>“${c.line.map((w, i) => esc(i ? w.text : w.text[0] + w.text.slice(1).toLowerCase()).replace(/^[A-Z]{2,}$/, (t) => t.toLowerCase()) + (w.sure ? "" : `, <mark>not sure</mark>${i < c.line.length - 1 ? "," : ""}`)).join(" ")}”<small>${c.why}</small></figcaption></figure>`).join("")}</div>
  <p class="big">In the test below Ferris spoke ${n(said)} words and got ${wrong === 1 ? "one" : wrong} of them wrong. ${loose === 0 ? `It had marked ${wrong === 1 ? "that one, the last example here" : "every one of those"}. It can still miss a mistake, so compare what you hear with the picture.` : `It had marked ${wrong - loose} of those ${wrong} as unsure and missed ${loose}, so compare what you hear with the picture.`}</p>
</section>`;
}
// What the browser fetches for the voice: the model, the speaker and the program that runs them, to the next ten megabytes.
const voiceSize = () => { const dir = new URL("../public/voice/", import.meta.url); return String(Math.ceil(readdirSync(dir).reduce((s, f) => s + statSync(new URL(f, dir)).size, 0) / 1e7) * 10); };
const has = (...f) => f.every((x) => existsSync(new URL("../results/" + x, import.meta.url)));
export default { name: "figures", transformIndexHtml: { order: "pre", handler: (html) => html.replace("<!-- voice -->", voiceSize).replace("<!-- tests -->", () => (has("vials-words-real.json", "vials-photos.json", "vials-words.json", "vials-doses.json", "youtube.json") ? tests() : "")).replace("<!-- cases -->", () => (has("doubts.json", "vials-words-real.json") ? cases() : "")) } };
