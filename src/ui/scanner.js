import { readLabel, wake } from "./reader.js"; import { groups } from "../core/read.js"; import { turns } from "../core/spoken.js"; import { canSpeak, hush, onVoice, speak, voiceState, wakeVoice } from "./voice.js"; import { APART, FLAT, GOT, NO, NOTURN, PART, SEEK, TORN, TROUBLE, UNSURE, MISSING, WORDS, YES } from "./phrases.js";
const $ = (id) => document.getElementById(id), sleep = (ms) => new Promise((r) => setTimeout(r, ms)), small = () => matchMedia("(pointer: coarse)").matches || (navigator.deviceMemory ?? 8) < 4;

/** The scanner: camera, a video file or the sample bottle in; a flat label, large words and a voice out. */
export function scanner() {
  const video = $("view"), stage = $("stage"), strip = $("strip"), say = $("say"), degrees = $("degrees"), out = $("result"), problem = $("problem"); let run = 0, stream = null, worker = null, spoken = "", spokenAt = 0, since = 0, again = -1e9, found = null, whole = null, size = 1;
  const voice = (t, now) => { if (!$("guide").checked) return; if (!now && t === spoken && performance.now() - spokenAt < 6000) return; spoken = t; spokenAt = performance.now(); hush(); speak(t); };
  const tell = (t, aloud = true) => { if (say.textContent !== t) say.textContent = t; if (aloud) voice(t); };
  const show = (name) => { stage.dataset.now = name; for (const b of document.querySelectorAll("[data-start]")) b.disabled = name === "filming" || name === "flattening"; $("stop").hidden = name !== "filming"; if (name === "filming") $("stop").focus({ preventScroll: true }); };
  const into = (e, block = "nearest") => { const b = e.getBoundingClientRect(); if (b.top < 0 || b.bottom > innerHeight) e.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block }); };
  const quiet = () => { hush(); heard(); $("aloud").textContent = "Read it aloud"; $("aloud").dataset.on = ""; mark(null); };
  const close = () => { stream?.getTracks().forEach((t) => t.stop()); stream = null; video.pause(); if (video.srcObject) video.srcObject = null; worker?.terminate(); worker = null; };
  const fail = (kind) => { const [title, text] = TROUBLE[kind]; run++; close(); show("idle"); say.textContent = ""; problem.hidden = false; problem.innerHTML = ""; const h = document.createElement("h3"), p = document.createElement("p"); h.textContent = title; h.tabIndex = -1; p.textContent = text; problem.append(h, p); h.focus({ preventScroll: true }); into(problem, "center"); if ($("guide").checked) { hush(); speak(title); speak(text); } };

  // The sample is fetched whole: many hosts, this one too, cannot send a piece from the middle of a film, and Ferris goes through it picture by picture.
  let film; const sample = () => (film ??= fetch(import.meta.env.BASE_URL + "sample/bottle.mp4").then((r) => { if (!r.ok) throw new Error("no film"); return r.blob(); }).catch((e) => { film = null; throw e; }));
  for (const e of ["pointerenter", "focus"]) document.querySelector('[data-start="sample"]').addEventListener(e, () => sample().catch(() => {}), { once: true });
  async function start(kind, file) {
    const me = ++run; close(); quiet(); problem.hidden = true; out.hidden = true; found = null; since = 0; again = -1e9; strip.width = strip.width; stage.style.setProperty("--p", 0); degrees.textContent = "0"; show("filming"); stage.dataset.kind = kind; stage.dataset.phase = "look"; if ($("guide").checked) wakeVoice(kind !== "sample"); { const b = stage.getBoundingClientRect(); if (b.top < 0 || b.top > innerHeight * 0.35) stage.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); } wake().catch(() => {});
    try {
      if (kind === "camera") {
        if (!navigator.mediaDevices?.getUserMedia) return fail("none");
        tell("Asking for the camera.", false); stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 960 }, frameRate: { ideal: 30 } } }); if (me !== run) return close(); video.srcObject = stream;
      } else { if (kind === "sample") { tell("Getting the sample film.", false); file = await sample(); if (me !== run) return; } video.src = URL.createObjectURL(file); video.playbackRate = 1; }
      video.muted = true; video.playsInline = true; await video.play();
    } catch (e) { if (me !== run) return; return fail(kind === "sample" ? "load" : kind === "file" ? "film" : e.name === "NotAllowedError" ? "denied" : "broken"); }
    if (me !== run) return;
    const cut = Math.min(video.videoWidth, video.videoHeight), S = Math.min(cut, 900), c = document.createElement("canvas"); c.width = c.height = S; const g = c.getContext("2d", { willReadFrequently: true });
    worker = new Worker(new URL("../scan.worker.js", import.meta.url), { type: "module" }); let waiting = 0, sent = 0, over = false, last = -1; const answers = new Promise((done) => { worker.onmessage = ({ data }) => { if (me !== run) return; if (data.type === "status") { waiting--; if (stage.dataset.now === "filming") status(data); if (data.phase === "closed" || data.full) over = true; } if (data.type === "result") done(data); }; worker.onerror = () => { over = true; done({ problem: "load" }); }; });
    worker.postMessage({ type: "start", W: S, H: S, most: small() ? 170 : 240 }); $("stop").onclick = () => (over = true); tell(kind === "camera" ? WORDS.look : SEEK);
    // Goes to a moment of the film and waits until that picture is really on the screen: "seeked" alone can still show the one before.
    // If the browser does not say so in time, the picture is compared with the last one, and an old one gets another moment. A film that stands still is not held up: two waits in a row that change nothing are enough.
    const eye = Object.assign(document.createElement("canvas"), { width: 48, height: 48 }).getContext("2d", { willReadFrequently: true }), glance = () => { eye.drawImage(video, 0, 0, 48, 48); return eye.getImageData(0, 0, 48, 48).data; }; let seen = null, idle = 0; // The first picture is the start of the film and not one that ran by while it was being opened. In the sample every picture has to be the one that was asked for.
    const shown = (t) => new Promise((r) => { let done = false; const end = (at) => { if (!done) { done = true; const now = glance(); idle = seen && now.every((x, i) => x === seen[i]) ? idle + 1 : 0; seen = now; r(at); } };
      const late = (n) => { if (done) return; const now = glance(); if (n && idle < 2 && seen && now.every((x, i) => x === seen[i])) setTimeout(late, 150, n - 1); else end(t); }; if ("requestVideoFrameCallback" in video) { const look = () => video.requestVideoFrameCallback((_, m) => ((sent && kind !== "sample") || Math.abs(m.mediaTime - t) < 0.02 ? end(m.mediaTime) : look())); look(); video.onseeked = () => setTimeout(late, 120, sent ? 8 : 3); } else video.onseeked = () => requestAnimationFrame(() => end(t)); setTimeout(end, 4000, t); video.currentTime = t; });
    const send = (time) => { g.drawImage(video, (video.videoWidth - cut) / 2, (video.videoHeight - cut) / 2, cut, cut, 0, 0, S, S); const { data } = g.getImageData(0, 0, S, S); waiting++; sent++; worker.postMessage({ type: "frame", buffer: data.buffer, time: time * 1000 }, [data.buffer]); };
    if (kind === "camera") { // fifteen pictures a second are enough; while the worker measures the bottle they wait in line, so that none is lost
      const next = () => ("requestVideoFrameCallback" in video ? new Promise((r) => { video.requestVideoFrameCallback((_, m) => r(m.mediaTime)); setTimeout(r, 1000); }) : sleep(8).then(() => video.currentTime));
      while (!over && me === run) { const t = await next(); if (t != null && !over && me === run && t - last >= 0.062 && waiting < 30) { last = t; send(t); } }
    }
    else { // a film is taken picture by picture, so nothing is skipped however slow the device is; the sample has a picture for every step, so it gets the same times and gives the same label on every run
      video.pause(); seen = glance(); const step = Math.min(0.15, Math.max(kind === "sample" ? 1 / 15 : 1 / 30, video.duration / 240)); // a quick turn needs more pictures
      for (let t = 0.001; t < video.duration && !over && me === run; t += step) { const at = await shown(t); if (me !== run) return; if (at > last) { last = at; send(kind === "sample" ? t : at); } while (waiting > 2 && !over && me === run) await sleep(4); }
    }
    if (me !== run) return; show("flattening"); video.pause(); stream?.getTracks().forEach((t) => t.stop()); stream = null; tell(sent > 40 ? GOT : FLAT); worker.postMessage({ type: "finish" }); const r = await answers; if (me !== run) return; close();
    if (r.problem) return fail(r.problem === "short" || r.problem === "load" ? r.problem : "nothing");
    const label = { ...r.label, data: new Uint8ClampedArray(r.label.data) }; strip.width = label.width; strip.height = label.height; strip.getContext("2d").putImageData(new ImageData(label.data, label.width, label.height), 0, 0); degrees.textContent = r.closed ? "360" : String(r.degrees); stage.style.setProperty("--p", r.closed ? 1 : r.degrees / 360);
    tell("Reading the words.", false); let text; try { text = await readLabel(label); } catch { text = null; } if (me !== run) return; show("done"); result(label, text, r);
  }
  function status(s) {
    if (s.phase === "look" && !s.say && stage.dataset.kind === "camera") { // nobody can be asked to turn the bottle for ever
      const now = performance.now(); since ||= now; if (now - since > 45000) return fail("nothing"); if (now - since > 12000) s.say = "noturn"; }
    if (s.turned < +degrees.textContent - 15) again = performance.now(); const measured = performance.now() - again < 2000; // the first guess of the width was off, so the angle jumps
    stage.dataset.phase = s.phase; const over = s.turned >= 360 && s.phase === "turn" && stage.dataset.kind !== "camera"; // a film goes on for a while after 360, and the page says why
    degrees.textContent = String(Math.round(s.turned)); stage.style.setProperty("--p", Math.min(1, s.turned / 360)); tell(over ? "Making sure the whole label is in." : s.say === "noturn" ? NOTURN : measured && s.phase === "turn" ? "Measuring the bottle again. Keep turning." : WORDS[s.say] ?? (s.phase === "look" && stage.dataset.kind !== "camera" ? SEEK : WORDS[s.phase]), s.say !== "still" && !measured && !over);
    if (s.strip) { const { data, width, height } = s.strip; strip.width = width; strip.height = height; strip.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(data), width, height), 0, 0); strip.parentElement.dataset.way = s.way < 0 ? "left" : "right"; if (s.turned > 40) stage.style.setProperty("--long", Math.max(1.5, Math.min(5, (width * 360) / s.turned / height)).toFixed(3)); }
  }

  // The result: the picture of the label stays beside the words, so a person can check one against the other.
  function result(label, text, r) {
    out.hidden = false; const flat = $("flat"); flat.width = label.width; flat.height = label.height; flat.getContext("2d").putImageData(new ImageData(label.data, label.width, label.height), 0, 0); $("sheet").style.setProperty("--ratio", label.width / label.height); $("sheet").dataset.part = r.closed ? "" : "yes"; $("sheet").scrollLeft = 0;
    const box = $("words"); box.innerHTML = ""; found = []; whole = r.closed ? null : r.torn ? TORN : PART; const doubt = text ? text.doubted : 0; $("title").textContent = r.closed ? "Here is the whole label" : r.torn ? "This may not be the whole label" : "Here is part of the label";
    $("summary").textContent = !text ? "The label is flat, but the part that reads the words did not start. Check your connection and scan again." : !text.words ? "The label is flat, but I found no words on it that I can read." : `${r.closed ? `Ferris saw the whole label and read ${text.words} words.` : `${r.torn ? "Ferris could not find where the label starts again, so a part may be missing or shown twice. Scan it once more, a little slower." : `Ferris saw ${r.degrees} of 360 degrees, so part of the label is missing. Scan again and turn the bottle all the way around.`} It read ${text.words} words.`}${doubt ? ` It is not sure about ${doubt === 1 ? "one" : doubt} of them.` : ""}`; say.textContent = "";
    for (const p of text?.panels ?? []) { const block = document.createElement("div"); block.className = "panel"; for (const group of groups(p, 0.8)) for (const l of group) { const line = document.createElement("p"); line.style.setProperty("--long", Math.max(...l.words.map((w) => w.text.length))); for (const w of l.words) { const s = document.createElement("span"); s.textContent = w.text; if (!w.sure) { s.className = "unsure"; const n = document.createElement("span"); n.className = "hear"; n.textContent = " (not sure)"; s.append(n); } line.append(s, " "); found.push({ ...w, el: s, group, far: p.x1, row: line }); } block.append(line); if (l.words.some((w) => !w.sure)) block.append(closeup(flat, l.words)); } box.append(block); }
    $("aloud").disabled = !found.length; $("find").value = ""; $("answer").textContent = ""; out.querySelector("h3").focus({ preventScroll: true }); out.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); if ($("guide").checked && found.length) aloud();
  }
  // Under a line with a doubtful word comes the same line cut out of the label, so the reader can decide.
  function closeup(flat, words) {
    const x = Math.max(0, Math.min(...words.map((w) => w.x0)) - 14), y = Math.max(0, Math.min(...words.map((w) => w.y0)) - 9), w = Math.min(flat.width, Math.max(...words.map((q) => q.x1)) + 14) - x, h = Math.min(flat.height, Math.max(...words.map((q) => q.y1)) + 9) - y;
    const f = document.createElement("figure"), c = document.createElement("canvas"), t = document.createElement("figcaption"); c.width = w; c.height = h; c.getContext("2d").drawImage(flat, x, y, w, h, 0, 0, w, h); c.style.setProperty("--wide", w / h); c.setAttribute("role", "img"); c.setAttribute("aria-label", "This line on the label"); t.textContent = "This line on the label"; f.className = "closeup"; f.append(t, c); return f;
  }
  function mark(list) {
    for (const m of document.querySelectorAll(".mark")) m.remove(); for (const w of found ?? []) w.el.classList.toggle("now", !!list?.includes(w)); if (!list?.length) return; const flat = $("flat"), sheet = $("sheet"), k = flat.clientWidth / flat.width;
    const runs = []; for (const w of [...list].sort((a, b) => found.indexOf(a) - found.indexOf(b))) { const r = runs.at(-1); if (r && r.row === w.row && found.indexOf(w) === r.last + 1) Object.assign(r, { x1: Math.max(r.x1, w.x1), y0: Math.min(r.y0, w.y0), y1: Math.max(r.y1, w.y1), last: r.last + 1 }); else runs.push({ row: w.row, x0: w.x0, x1: w.x1, y0: w.y0, y1: w.y1, last: found.indexOf(w) }); }
    // lines of one phrase that stand under each other share a frame
    const boxes = []; for (const r of runs) { const b = boxes.at(-1), tall = r.y1 - r.y0; if (b && r.y0 > b.y0 && r.y0 - b.y1 < tall * 0.9 && Math.min(b.x1, r.x1) - Math.max(b.x0, r.x0) > 0.5 * Math.min(b.x1 - b.x0, r.x1 - r.x0)) { b.x0 = Math.min(b.x0, r.x0); b.x1 = Math.max(b.x1, r.x1); b.y1 = Math.max(b.y1, r.y1); } else boxes.push({ ...r }); }
    for (const w of boxes) { // the frame keeps off the lines above and below
      const m = document.createElement("i"), mid = (w.y0 + w.y1) / 2, near = found.filter((q) => !list.includes(q) && q.x1 > w.x0 - 6 && q.x0 < w.x1 + 6), over = Math.max(-99, ...near.filter((q) => (q.y0 + q.y1) / 2 < w.y0).map((q) => q.y1)), under = Math.min(1e6, ...near.filter((q) => (q.y0 + q.y1) / 2 > w.y1).map((q) => q.y0));
      const top = Math.min(Math.max((w.y0 - 1) * k, over * k + 4), (w.y0 * 0.7 + mid * 0.3) * k), end = Math.max(Math.min((w.y1 + 1) * k, under * k - 4), (w.y1 * 0.7 + mid * 0.3) * k); m.className = "mark"; m.style.cssText = `left:${(w.x0 - 6) * k}px;top:${top}px;width:${(w.x1 - w.x0 + 12) * k}px;height:${end - top}px`; $("paper").append(m); }
    const x = list[0].x0 * k; if (x < sheet.scrollLeft + 20 || list[0].x1 * k > sheet.scrollLeft + sheet.clientWidth - 20) sheet.scrollTo({ left: Math.max(0, x - sheet.clientWidth * 0.3), behavior: "smooth" });
  }
  // Lines that belong together are said in one breath, and its words light up on the label while they are said.
  function aloud() {
    if ($("aloud").dataset.on) return quiet(); if (!found?.length) return; const rows = turns(found);
    if (!rows.every((r) => canSpeak(r.text))) { $("answer").textContent = NOVOICE; return; }
    wakeVoice(); hush(); $("aloud").dataset.on = "1"; $("aloud").textContent = "Stop reading";
    if (whole) speak(whole, { onstart: heard }); rows.forEach(({ list, text }, i) => { speak(text, { onfail: () => { quiet(); $("answer").textContent = "The voice did not load. You can still read the words in large print."; }, onstart: () => { heard(); mark(list); }, onend: i === rows.length - 1 ? () => $("aloud").dataset.on && quiet() : null }); });
    clearTimeout(slow); slow = setTimeout(wait, 700);
  }
  const NOVOICE = "This device has no English voice. You can still read the words in large print.";
  // Silence is explained: until the first word is heard the page says what it is waiting for.
  let slow = 0; const heard = () => { clearTimeout(slow); if ($("answer").dataset.wait) { $("answer").textContent = ""; $("answer").dataset.wait = ""; } };
  const wait = () => { if (!$("aloud").dataset.on || document.querySelector(".words .now")) return; const v = voiceState(), t = v.loading && v.part < 1 ? `Downloading the voice, ${Math.floor(v.part * 10) * 10}%. You can read the words below.` : "Getting the voice ready. You can read the words below."; $("answer").dataset.wait = "1"; if ($("answer").textContent !== t) $("answer").textContent = t; }; onVoice(wait);
  const bare = (t) => t.toLowerCase().replace(/[^a-z0-9.]+/g, "").replace(/\.$/, "");
  // The words one after another. An initial may stand between them, so "dr pruitt" finds "Dr. R. Pruitt".
  function search(list, want) {
    const hits = new Set(); for (let i = 0; i < list.length; i++) { const run = []; for (let j = i; j < list.length && run.length < want.length; j++) { if (bare(list[j].text).startsWith(want[run.length])) run.push(list[j]); else if (!run.length || !/^[A-Z]\.?$/.test(list[j].text)) break; } if (run.length === want.length) run.forEach((w) => hits.add(w)); }
    return hits;
  }
  // The answer is the whole warning, in the order it would be read: how to take the medicine first, the address last.
  function find(e) {
    e.preventDefault(); if (!found) return; quiet(); const q = $("find").value.trim(), want = q.split(/\s+/).map(bare).filter(Boolean), answer = $("answer"); if (!want.length) { answer.textContent = "Type a word first, for example aspirin."; $("find").focus(); return; }
    const hits = search(found, want), all = turns(found); let apart = false;
    if (!hits.size && want.length > 1) for (const r of all) { const near = want.map((t) => r.list.find((w) => bare(w.text).startsWith(t))); if (near.every(Boolean)) { apart = true; near.forEach((w) => hits.add(w)); } }
    const rows = all.filter((r) => r.list.some((w) => hits.has(w))), printed = (r) => r.list.map((w) => (w.sure ? w.text : `${w.text} (not sure)`)).join(" "), miss = whole ? MISSING : found.some((w) => !w.sure) ? UNSURE : NO;
    answer.replaceChildren(); const line = (t) => { const p = document.createElement("p"); p.textContent = t; answer.append(p); }; if (rows.length) { line(apart ? APART : `Yes, “${q}” is on this label.`); rows.forEach((r) => line(printed(r))); } else line(miss.replace("it", `“${q}”`));
    into(answer);    mark([...hits]); if (!$("guide").checked) return; wakeVoice(); hush(); speak(apart ? APART : rows.length ? YES : miss); rows.slice(0, 5).forEach((r) => speak(r.text));
  }

  addEventListener("keydown", (e) => { if (e.key !== "Escape") return; if (stage.dataset.now === "filming") $("stop").click(); else if ($("aloud").dataset.on) quiet(); else hush(); });
  for (const b of document.querySelectorAll("[data-start]")) b.addEventListener("click", () => (b.dataset.start === "file" ? $("file").click() : start(b.dataset.start)));
  $("file").addEventListener("change", (e) => { const f = e.target.files[0]; e.target.value = ""; if (f) start("file", f); }); $("aloud").addEventListener("click", aloud); $("finder").addEventListener("submit", find); $("guide").addEventListener("change", (e) => { e.target.dataset.touched = "1"; if (!e.target.checked) hush(); });
  $("bigger").addEventListener("click", () => { size = size >= 2 ? 1 : size + 0.5; out.style.setProperty("--size", size); $("bigger").textContent = size >= 2 ? "Normal words" : "Bigger words"; }); $("save").addEventListener("click", () => $("flat").toBlob((b) => { const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "label.png"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }));
  $("again").addEventListener("click", () => { quiet(); out.hidden = true; show("idle"); $("scan").scrollIntoView(); document.querySelector("[data-start]").focus({ preventScroll: true }); }); addEventListener("pagehide", () => { quiet(); close(); }); addEventListener("resize", () => found && mark(found.filter((w) => w.el.classList.contains("now")))); show("idle");
}
