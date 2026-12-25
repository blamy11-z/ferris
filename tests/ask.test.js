import test from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
// The search stands inside the scanner, so it is taken out of the file and run on its own.
const code = readFileSync(new URL("../src/ui/scanner.js", import.meta.url), "utf8"), bare = eval(code.match(/const bare = (.*);/)[1]), search = new Function("bare", "return " + code.match(/function search\(list, want\) \{[\s\S]*?\n  \}/)[0])(bare);
const list = "Rx 4471902 Dr. R. Pruitt DO NOT TAKE WITH ASPIRIN. TAKE 2 TABLETS".split(" ").map((text) => ({ text })), find = (q) => [...search(list, q.split(" ").map(bare))].map((w) => w.text).join(" ");
test("a name is found when only its initial stands between the words", () => { assert.equal(find("dr pruitt"), "Dr. Pruitt"); });
test("words one after another are found, wherever they stand", () => { assert.equal(find("with aspirin"), "WITH ASPIRIN."); assert.equal(find("take"), "TAKE TAKE"); assert.equal(find("take 2"), "TAKE 2"); });
test("a word that is left out is not skipped in silence", () => { assert.equal(find("take aspirin"), ""); assert.equal(find("take tablets"), ""); });
