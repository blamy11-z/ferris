import test from "node:test"; import assert from "node:assert/strict"; import { inReadme, table } from "../eval/numbers.mjs"; import { cases, tests } from "../scripts/figures.js";
test("the README says what the saved results say", () => assert.ok(inReadme().includes(table()), "run: node eval/numbers.mjs --write"));
test("the page and the README count the same words", () => { const page = tests() + cases(), [, right, all] = /One turn, laid flat by Ferris\*\* \| ([\d,]+) of ([\d,]+)/.exec(table()); assert.ok(page.includes(`${right} of ${all} printed words`)); });
