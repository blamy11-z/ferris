import test from "node:test"; import assert from "node:assert/strict"; import { canSpeak, pick, speak } from "../src/ui/voice.js";
const v = (name, lang, localService) => ({ name, lang, localService });
test("a voice that sends the words to a server is never picked", () => { assert.equal(pick([v("Google US English", "en-US", false)]), null); assert.equal(pick([v("Google US English", "en-US", false), v("Zira", "en-US", true)]).name, "Zira"); });
test("a voice that does not say where it runs is not trusted", () => { assert.equal(pick([v("Someone", "en-US", undefined)]), null); });
test("a voice of another language does not read an English label", () => { assert.equal(pick([v("Irina", "ru-RU", true), v("Pavel", "ru-RU", true)]), null); });
test("the better voice wins over the first one", () => { assert.equal(pick([v("Fred", "en-US", true), v("Samantha", "en-US", true)]).name, "Samantha"); });
test("with no known voice nothing is said", () => { assert.equal(canSpeak(), false); assert.equal(speak("Joan Whitaker"), false); });
