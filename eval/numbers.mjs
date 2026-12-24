// node eval/numbers.mjs [--write]   adds up the saved results into the table of the README. --write puts it there; without it the table is only printed.
import { readFileSync, writeFileSync } from "node:fs"; const at = (f) => new URL("../" + f, import.meta.url), load = (f) => JSON.parse(readFileSync(at("results/" + f))), sum = (r, k) => r.reduce((s, x) => s + x[k], 0), n = (x) => x.toLocaleString("en-US");
export function table() {
  const turn = load("vials-words-real.json"), photo = load("vials-photos.json"), small = load("vials-words.json"), all = sum(turn, "words"), row = (name, got, of = all) => `| ${name} | ${n(got)} of ${n(of)} | ${((100 * got) / of).toFixed(1)}% |`, wrong = sum(turn, "wrong"), loose = turn.reduce((s, r) => s + r.wrongUnmarked.length, 0);
  return `| ${turn.length} drawn bottles Ferris had never seen | Words read correctly | |
|---|---|---|
${row("The best single still of each film", sum(photo, "photo"))}
${row("12 stills all the way round, read one by one", sum(photo, "album"))}
${row("**One turn, laid flat by Ferris**", sum(turn, "read"))}
${row("The flat drawing itself, as a ceiling for the text reader", sum(photo, "flat"))}
${row("One turn, print at half the size", sum(small, "read"), sum(small, "words"))}

Ferris spoke ${n(sum(turn, "said"))} words from these labels and marked ${sum(turn, "doubted")} of them as unsure. ${wrong} were wrong: ${wrong - loose} of those were marked, ${loose} were not.`;
}
const mark = /(<!-- numbers -->\n)[\s\S]*?(\n<!-- \/numbers -->)/; export const inReadme = () => mark.exec(readFileSync(at("README.md"), "utf8").replace(/\r\n/g, "\n"))?.[0];
if (process.argv[1]?.endsWith("numbers.mjs")) { const t = table(); console.log(t); if (process.argv.includes("--write")) { const s = readFileSync(at("README.md"), "utf8").replace(/\r\n/g, "\n"); if (!mark.test(s)) throw new Error("the README has no place for the numbers"); writeFileSync(at("README.md"), s.replace(mark, (_, a, b) => a + t + b)); } }
