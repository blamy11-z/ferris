// The voice. Some voices a browser offers send the words to a server; those are never used, because a label holds a name and a medicine.
const good = /natural|premium|enhanced|samantha|ava|allison|zoe|evan|aria|jenny|guy/i; let list = [];
const refresh = () => (list = "speechSynthesis" in window ? speechSynthesis.getVoices() : []);
if ("speechSynthesis" in window) { refresh(); speechSynthesis.addEventListener?.("voiceschanged", refresh); }
const pick = () => { const own = list.filter((v) => v.localService && /^en([-_]|$)/i.test(v.lang)); return own.find((v) => good.test(v.name) && /US/i.test(v.lang)) ?? own.find((v) => good.test(v.name)) ?? own.find((v) => /US/i.test(v.lang)) ?? own[0] ?? null; };
export const canSpeak = () => "speechSynthesis" in window && (!list.length || !!pick());
export function hush() { if ("speechSynthesis" in window) speechSynthesis.cancel(); }
/** Says one sentence after the ones already waiting. */
export function speak(text, { rate = 0.95, onstart, onend } = {}) { const u = new SpeechSynthesisUtterance(text), v = pick(); if (v) u.voice = v; u.lang = "en-US"; u.rate = rate; u.onstart = onstart ?? null; u.onend = onend ?? null; speechSynthesis.speak(u); }
