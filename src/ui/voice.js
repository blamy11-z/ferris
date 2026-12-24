// The voice. A label holds a name and a medicine, so nothing that is read aloud may leave the device.
// Sentences known beforehand are recordings. For the rest a voice model (Kokoro) runs in the page on a computer, and is fetched only when it is needed.
// A phone speaks with its own voice, which saves a large download.
// Voices of the browser that may send the words to a server are never used, and with no voice known to be safe nothing is said.
const has = "speechSynthesis" in globalThis, good = /natural|premium|enhanced|samantha|ava|allison|zoe|evan|aria|jenny|guy/i, base = import.meta.env?.BASE_URL ?? "./"; let list = [];
const refresh = () => (list = has ? speechSynthesis.getVoices() : []); if (has) { refresh(); speechSynthesis.addEventListener?.("voiceschanged", refresh); }
/** The best English voice that runs on this device, or null. */
export const pick = (voices = list) => { const own = voices.filter((v) => v.localService === true && /^en([-_]|$)/i.test(v.lang)); return own.find((v) => good.test(v.name) && /US/i.test(v.lang)) ?? own.find((v) => good.test(v.name)) ?? own.find((v) => /US/i.test(v.lang)) ?? own[0] ?? null; };

const phone = () => globalThis.matchMedia?.("(pointer: coarse)").matches || globalThis.navigator?.connection?.saveData === true;
let model = null, state = "idle", part = 0, told = () => {}, ctx = null, clips = {}, jobs = [], now = null, count = 0; const waits = new Map(), ready = []; // state: idle, loading, ready, failed
export const voiceState = () => ({ own: state === "ready", loading: state === "loading", part }); export const onVoice = (f) => (told = f);
const modelOk = () => typeof Worker !== "undefined" && !phone() && state !== "failed";
const taped = (text) => !!clips[text] && typeof AudioContext !== "undefined";
export const canSpeak = (text) => { if (!list.length) refresh(); return taped(text) || modelOk() || !!pick(); };
/** Call this from a click: a browser lets a page make sound only after one. With `ahead` the voice is fetched now, because it will be needed. */
export function wakeVoice(ahead = false) {
  if (typeof AudioContext !== "undefined") { ctx ??= new AudioContext(); ctx.resume().catch(() => {}); }
  if (!modelOk()) { if (has && pick()) { const u = new SpeechSynthesisUtterance(" "); u.volume = 0; u.voice = pick(); speechSynthesis.speak(u); } return; } if (ahead) load();
}
function load() {
  if (state !== "idle" || !modelOk()) return; state = "loading"; told(); model = new Worker(new URL("../voice.worker.js", import.meta.url), { type: "module" }); const lost = () => { state = "failed"; model?.terminate(); model = null; for (const f of ready.splice(0)) f(); for (const f of waits.values()) f(null); waits.clear(); told(); };
  model.onerror = lost; model.onmessage = ({ data }) => { if (data.type === "loading") { part = data.part; told(); } if (data.type === "ready") { state = "ready"; for (const f of ready.splice(0)) f(); told(); } if (data.type === "failed") lost(); if (data.type === "said") { waits.get(data.id)?.(data.sound && { sound: data.sound, rate: data.rate }); waits.delete(data.id); } };
  model.postMessage({ type: "load", base: new URL(base + "voice/", location.href).href });
}
const recorded = globalThis.document ? fetch(base + "say/clips.json").then((r) => (r.ok ? r.json() : {})).then((c) => (clips = c)).catch(() => {}) : null;
async function sound(text) { // a recorded sentence, or one the model says now; null means neither
  await recorded; if (!ctx) return null; if (clips[text]) try { return await ctx.decodeAudioData(await (await fetch(base + "say/" + clips[text])).arrayBuffer()); } catch {} // a recording that does not open is said live
  load(); if (state === "loading") await new Promise((r) => ready.push(r)); if (state !== "ready") return null;
  const id = ++count, r = await new Promise((done) => { waits.set(id, done); model.postMessage({ type: "say", id, text }); }); if (!r) return null; const b = ctx.createBuffer(1, r.sound.length, r.rate); b.copyToChannel(r.sound, 0); return b;
}
export function hush() { if (now) { now.dead = true; try { now.node?.stop(); } catch {} } for (const j of jobs) j.dead = true; jobs = []; now = null; if (has) speechSynthesis.cancel(); }
/** Says one sentence after the ones already waiting. Returns false, and says nothing, when there is no voice on this device. */
export function speak(text, { onstart, onend, onfail } = {}) { if (!canSpeak(text)) return false; jobs.push({ text, onstart, onend, onfail }); if (!now) next(); return true; }
async function next() {
  const j = (now = jobs.shift() ?? null); if (!j) return; j.sound ??= sound(j.text); const b = await j.sound; if (j.dead) return; const over = () => { if (j.dead) return; j.onend?.(); if (now === j) next(); };
  for (const q of jobs.slice(0, 2)) q.sound ??= sound(q.text); // the next two are made while this one is heard
  if (b) { const n = (j.node = ctx.createBufferSource()); n.buffer = b; n.connect(ctx.destination); n.onended = over; j.onstart?.(); n.start(); return; }
  const v = pick(); if (!v) { j.onfail?.(); return over(); } const u = new SpeechSynthesisUtterance(j.text); u.voice = v; u.lang = v.lang; u.rate = 0.95; u.onstart = () => j.dead || j.onstart?.(); u.onend = over; u.onerror = over; speechSynthesis.speak(u);
}
