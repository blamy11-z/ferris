// The voice. Some voices a browser offers send the words to a server; those are never used, because a label holds a name and a medicine.
// Silence is the safe side: with no voice known to run on this device, nothing is said, not even with the browser's own default.
const good = /natural|premium|enhanced|samantha|ava|allison|zoe|evan|aria|jenny|guy/i, has = "speechSynthesis" in globalThis; let list = [];
const refresh = () => (list = has ? speechSynthesis.getVoices() : []);
if (has) { refresh(); speechSynthesis.addEventListener?.("voiceschanged", refresh); }
/** The best English voice that runs on this device, or null. */
export const pick = (voices = list) => { const own = voices.filter((v) => v.localService === true && /^en([-_]|$)/i.test(v.lang)); return own.find((v) => good.test(v.name) && /US/i.test(v.lang)) ?? own.find((v) => good.test(v.name)) ?? own.find((v) => /US/i.test(v.lang)) ?? own[0] ?? null; };
export const canSpeak = () => { if (!list.length) refresh(); return !!pick(); };
export function hush() { if (has) speechSynthesis.cancel(); }
/** Says one sentence after the ones already waiting. Returns false, and says nothing, when there is no voice on this device. */
export function speak(text, { rate = 0.95, onstart, onend } = {}) {
  if (!canSpeak()) return false;
  const u = new SpeechSynthesisUtterance(text), v = pick(); u.voice = v; u.lang = v.lang; u.rate = rate; u.onstart = onstart ?? null; u.onend = onend ?? null; speechSynthesis.speak(u); return true;
}
