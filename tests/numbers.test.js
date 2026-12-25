import test from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs"; import { inReadme, table } from "../eval/numbers.mjs"; import { cases, tests } from "../scripts/figures.js"; import { spoken } from "../src/core/spoken.js";
test("the README says what the saved results say", () => assert.ok(inReadme().includes(table()), "run: node eval/numbers.mjs --write"));
test("the page and the README count the same words", () => { const page = tests() + cases(), [, right, all] = /One turn, laid flat by Ferris\*\* \| ([\d,]+) of ([\d,]+)/.exec(table()); assert.ok(page.includes(`${right} of ${all} printed words`)); });
const file = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8").replace(/\s+/g, " "), rows = (f) => JSON.parse(file("results/" + f)), word = (n) => ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"][n] ?? String(n);
test("the films of glass vials failed as often as the README, the page and JUDGES.md say", () => {
  const all = rows("museum.json"), failed = all.filter((r) => !r.whole).length; assert.equal(failed, all.length);
  assert.ok(file("README.md").includes(`failed on all ${all.length} museum films`)); assert.ok(file("index.html").includes(`On ${all.length} museum films of glass jars it failed every time`)); assert.ok(file("JUDGES.md").includes(`failed on ${failed} of ${all.length} museum films`));
});
test("the films from YouTube came out as the README and the page say", () => {
  const all = rows("youtube.json"), whole = all.filter((r) => r.whole).length, part = all.length - whole; assert.ok(file("README.md").includes(`I tried ${all.length} from YouTube`)); assert.ok(file("README.md").includes(`${whole} labels came out whole. On ${part === 1 ? "one can" : `the other ${part}`} Ferris said that part of the label was missing`));
  assert.ok(tests().replace(/\s+/g, " ").includes(`I also tried ${all.length} films from YouTube`));
});
test("the README says how the sets before this one came out", () => {
  const sum = (f, k) => rows(f).reduce((s, r) => s + r[k], 0).toLocaleString("en-US"), third = "vials-earlier-set.json", fourth = "vials-earlier-direct.json", page = "vials-earlier-page.json";
  assert.ok(file("README.md").includes(`came out at ${sum(third, "read")} of ${sum(third, "words")} words`)); assert.equal(rows(third).reduce((s, r) => s + r.wrongUnmarked.length, 0), 2);
  assert.ok(file("README.md").includes(`came out at ${sum(fourth, "read")} of ${sum(fourth, "words")} when`)); assert.ok(file("README.md").includes(`and at ${sum(page, "read")} on the page`)); assert.equal(rows(page).filter((r) => !r.whole).length, 1);
  const fifth = "vials-earlier-fifth.json"; assert.ok(file("README.md").includes(`came out at ${sum(fifth, "read")} of ${sum(fifth, "words")} on the page`)); assert.equal(rows(fifth).reduce((s, r) => s + r.wrongUnmarked.length, 0), 6);
});
test("JUDGES.md says how many wrong words were spoken without a warning", () => { const loose = rows("vials-words-real.json").reduce((s, r) => s + r.wrongUnmarked.length, 0); assert.match(file("JUDGES.md"), new RegExp(`- ${word(loose)} wrong words? in the test (was|were) spoken without a warning`)); });
test("the examples of doubtful words are quoted the way Ferris says them", () => { const bare = (t) => t.replace(/,/g, ""); for (const d of rows("doubts.json")) assert.equal(bare(d.heard), bare(spoken(d.line.map((w) => (w.sure ? w.text : `${w.text}, not sure,`)).join(" "))), d.id); });
