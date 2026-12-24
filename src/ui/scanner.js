import { readLabel, wake } from "./reader.js"; import { groups } from "../core/read.js"; import { canSpeak, hush, speak } from "./voice.js";
const $ = (id) => document.getElementById(id), sleep = (ms) => new Promise((r) => setTimeout(r, ms)), small = () => matchMedia("(pointer: coarse)").matches || (navigator.deviceMemory ?? 8) < 4;
const WORDS = { look: "Hold the bottle inside the frame and turn it slowly.", turn: "Keep turning.", lost: "I lost the print for a moment. Turn more slowly.", fast: "Too fast. Turn more slowly.", still: "Keep turning.", dark: "It is too dark to see the label. Move closer to a lamp.", closed: "That is one full turn. You can stop." };

/** The scanner: camera, a video file or the sample bottle in; a flat label, large words and a voice out. */
export function scanner() {
  const video = $("view"), stage = $("stage"), strip = $("strip"), say = $("say"), degrees = $("degrees"), out = $("result"), problem = $("problem"); let run = 0, stream = null, worker = null, spoken = "", spokenAt = 0, found = null, size = 1;
  const voice = (t, now) => { if (!$("guide").checked || !canSpeak()) return; if (!now && t === spoken && performance.now() - spokenAt < 6000) return; spoken = t; spokenAt = performance.now(); hush(); speak(t); };
  const tell = (t, aloud = true) => { if (say.textContent !== t) say.textContent = t; if (aloud) voice(t); };
  const show = (name) => { stage.dataset.now = name; for (const b of document.querySelectorAll("[data-start]")) b.disabled = name === "filming" || name === "flattening"; $("stop").hidden = name !== "filming"; };
  const quiet = () => { hush(); $("aloud").textContent = "Read it aloud"; $("aloud").dataset.on = ""; mark(null); };
  const close = () => { stream?.getTracks().forEach((t) => t.stop()); stream = null; video.pause(); if (video.srcObject) video.srcObject = null; worker?.terminate(); worker = null; };
  const fail = (title, text) => { run++; close(); show("idle"); say.textContent = ""; problem.hidden = false; problem.innerHTML = ""; const h = document.createElement("h3"), p = document.createElement("p"); h.textContent = title; p.textContent = text; problem.append(h, p); voice(title + " " + text, true); };

  async function start(kind, file) {
    const me = ++run; close(); quiet(); problem.hidden = true; out.hidden = true; found = null; strip.width = strip.width; stage.style.setProperty("--p", 0); degrees.textContent = "0"; show("filming"); stage.dataset.kind = kind; stage.dataset.phase = "look"; { const b = stage.getBoundingClientRect(); if (b.top < 0 || b.top > innerHeight * 0.35) stage.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); } wake().catch(() => {});
    try {
      if (kind === "camera") {
        if (!navigator.mediaDevices?.getUserMedia) return fail("This browser gives no camera.", "Film one slow turn with your phone and choose the video here.");
        tell("Asking for the camera.", false); stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 960 }, frameRate: { ideal: 30 } } }); if (me !== run) return close(); video.srcObject = stream;
      } else { video.src = kind === "sample" ? import.meta.env.BASE_URL + "sample/bottle.mp4" : URL.createObjectURL(file); video.playbackRate = 1; }
      video.muted = true; video.playsInline = true; await video.play();
    } catch (e) { if (me !== run) return; return kind === "camera" ? fail(e.name === "NotAllowedError" ? "The camera is switched off for this page." : "I could not open a camera.", "Allow the camera in your browser settings, or film one slow turn with your phone and choose the video here.") : fail("This video will not open.", "Try an MP4 or MOV file straight from your phone."); }
    if (me !== run) return;
    const cut = Math.min(video.videoWidth, video.videoHeight), S = Math.min(cut, 900), c = document.createElement("canvas"); c.width = c.height = S; const g = c.getContext("2d", { willReadFrequently: true });
    worker = new Worker(new URL("../scan.worker.js", import.meta.url), { type: "module" }); let waiting = 0, sent = 0, over = false, last = -1; const answers = new Promise((done) => { worker.onmessage = ({ data }) => { if (me !== run) return; if (data.type === "status") { waiting--; if (stage.dataset.now === "filming") status(data); if (data.phase === "closed" || data.full) over = true; } if (data.type === "result") done(data); }; worker.onerror = () => done({ problem: "nothing" }); });
    worker.postMessage({ type: "start", W: S, H: S, most: small() ? 170 : 240 }); $("stop").onclick = () => (over = true); tell(kind === "camera" ? WORDS.look : "Looking for the bottle.");
    // Goes to a moment of the film and waits until that picture is really on the screen: "seeked" alone can still show the one before.
    const shown = (t) => new Promise((r) => { let done = false; const end = (at) => { if (!done) { done = true; r(at); } }; if ("requestVideoFrameCallback" in video) { video.requestVideoFrameCallback((_, m) => end(m.mediaTime)); video.onseeked = () => setTimeout(end, 400, t); } else video.onseeked = () => requestAnimationFrame(() => end(t)); setTimeout(end, 4000, t); video.currentTime = t; });
    const send = (time) => { g.drawImage(video, (video.videoWidth - cut) / 2, (video.videoHeight - cut) / 2, cut, cut, 0, 0, S, S); const { data } = g.getImageData(0, 0, S, S); waiting++; sent++; worker.postMessage({ type: "frame", buffer: data.buffer, time: time * 1000 }, [data.buffer]); };
    if (kind === "camera") { // fifteen pictures a second are enough; while the worker measures the bottle they wait in line, so that none is lost
      const next = () => ("requestVideoFrameCallback" in video ? new Promise((r) => { video.requestVideoFrameCallback((_, m) => r(m.mediaTime)); setTimeout(r, 1000); }) : sleep(8).then(() => video.currentTime));
      while (!over && me === run) { const t = await next(); if (t != null && !over && me === run && t - last >= 0.062 && waiting < 30) { last = t; send(t); } }
    }
    else { // a film is taken picture by picture, so nothing is skipped however slow the device is
      video.pause(); const step = Math.min(0.15, Math.max(1 / 15, video.duration / 240)); for (let t = 0.001; t < video.duration && !over && me === run; t += step) { const at = await shown(t); if (me !== run) return; if (at > last) { last = at; send(at); } while (waiting > 2 && me === run) await sleep(4); }
    }
    if (me !== run) return; show("flattening"); video.pause(); stream?.getTracks().forEach((t) => t.stop()); stream = null; tell(sent > 40 ? "Got it. Laying the label flat." : "Laying the label flat."); worker.postMessage({ type: "finish" }); const r = await answers; if (me !== run) return; close();
    if (r.problem === "short") return fail("That was too short.", "Turn the bottle all the way round, about ten seconds for one full turn.");
    if (r.problem) return fail("I could not follow the label.", "Hold the bottle upright, fill about half the picture with it, and turn it slowly in one place. Clear glass with print on the inside does not work yet.");
    const label = { data: new Uint8ClampedArray(r.label.data), width: r.label.width, height: r.label.height, paper: r.label.paper }; strip.width = label.width; strip.height = label.height; strip.getContext("2d").putImageData(new ImageData(label.data, label.width, label.height), 0, 0); degrees.textContent = r.closed ? "360" : String(r.degrees); stage.style.setProperty("--p", r.closed ? 1 : r.degrees / 360);
    tell("Reading the words.", false); let text; try { text = await readLabel(label); } catch { text = null; } if (me !== run) return; show("done"); result(label, text, r);
  }
  function status(s) {
    stage.dataset.phase = s.phase;
    degrees.textContent = String(Math.round(s.turned)); stage.style.setProperty("--p", Math.min(1, s.turned / 360)); tell(WORDS[s.say] ?? (s.phase === "look" && stage.dataset.kind !== "camera" ? "Looking for the bottle." : WORDS[s.phase]), s.say !== "still");
    if (s.strip) { const { data, width, height } = s.strip; strip.width = width; strip.height = height; strip.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(data), width, height), 0, 0); strip.parentElement.dataset.way = s.way < 0 ? "left" : "right"; if (s.turned > 40) stage.style.setProperty("--long", Math.max(1.5, Math.min(5, (width * 360) / s.turned / height)).toFixed(3)); }
  }

  // The result: the picture of the label stays beside the words, so a person can check one against the other.
  function result(label, text, r) {
    out.hidden = false; const flat = $("flat"); flat.width = label.width; flat.height = label.height; flat.getContext("2d").putImageData(new ImageData(label.data, label.width, label.height), 0, 0); $("sheet").style.setProperty("--ratio", label.width / label.height); $("sheet").scrollLeft = 0;
    const box = $("words"); box.innerHTML = ""; found = []; const doubt = text ? text.doubted : 0;
    $("summary").textContent = !text || !text.words ? "The label is flat, but I found no words on it that I can read." : `${r.closed ? `Ferris saw the whole label and read ${text.words} words.` : `You turned ${r.degrees} degrees, so part of the label is missing. Ferris read ${text.words} words.`}${doubt ? ` It is not sure about ${doubt} of them.` : ""}`; say.textContent = "";
    for (const p of text?.panels ?? []) { const block = document.createElement("div"); block.className = "panel"; const wide = groups(p); for (const group of groups(p, 0.8)) for (const l of group) { const line = document.createElement("p"); for (const w of l.words) { const s = document.createElement("span"); s.textContent = w.text; if (!w.sure) { s.className = "unsure"; const n = document.createElement("span"); n.className = "hear"; n.textContent = " (not sure)"; s.append(n); } line.append(s, " "); found.push({ ...w, el: s, group, around: wide.find((q) => q.includes(l)), far: p.x1 }); } block.append(line); if (l.words.some((w) => !w.sure)) block.append(closeup(flat, l.words)); } box.append(block); }
    $("aloud").disabled = !found.length; $("find").value = ""; $("answer").textContent = ""; out.querySelector("h3").focus({ preventScroll: true }); out.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); if ($("guide").checked && canSpeak()) aloud();
  }
  // Under a line with a doubtful word comes the same line cut out of the label, so the reader can decide.
  function closeup(flat, words) {
    const x = Math.max(0, Math.min(...words.map((w) => w.x0)) - 14), y = Math.max(0, Math.min(...words.map((w) => w.y0)) - 9), w = Math.min(flat.width, Math.max(...words.map((q) => q.x1)) + 14) - x, h = Math.min(flat.height, Math.max(...words.map((q) => q.y1)) + 9) - y;
    const f = document.createElement("figure"), c = document.createElement("canvas"), t = document.createElement("figcaption"); c.width = w; c.height = h; c.getContext("2d").drawImage(flat, x, y, w, h, 0, 0, w, h); c.style.setProperty("--wide", w / h); c.setAttribute("role", "img"); c.setAttribute("aria-label", "This line on the label"); t.textContent = "This line on the label"; f.className = "closeup"; f.append(t, c); return f;
  }
  function mark(list) {
    for (const m of document.querySelectorAll(".mark")) m.remove(); for (const w of found ?? []) w.el.classList.toggle("now", !!list?.includes(w)); if (!list?.length) return; const flat = $("flat"), sheet = $("sheet"), k = flat.clientWidth / flat.width;
    for (const w of list) { const m = document.createElement("i"); m.className = "mark"; m.style.cssText = `left:${(w.x0 - 6) * k}px;top:${(w.y0 - 5) * k}px;width:${(w.x1 - w.x0 + 12) * k}px;height:${(w.y1 - w.y0 + 10) * k}px`; $("paper").append(m); }
    const x = list[0].x0 * k; if (x < sheet.scrollLeft + 20 || list[0].x1 * k > sheet.scrollLeft + sheet.clientWidth - 20) sheet.scrollTo({ left: Math.max(0, x - sheet.clientWidth * 0.3), behavior: "smooth" });
  }
  // Lines that belong together are said in one breath, and its words light up on the label while they are said.
  function aloud() {
    if ($("aloud").dataset.on) return quiet(); if (!found?.length) return; if (!canSpeak()) { $("answer").textContent = "This browser has no voice. The words are below in large print."; return; }
    hush(); $("aloud").dataset.on = "1"; $("aloud").textContent = "Stop reading"; const rows = []; for (const w of found) { if (rows.at(-1)?.group !== w.group) rows.push({ group: w.group, list: [] }); rows.at(-1).list.push(w); }
    rows.forEach(({ list }, i) => { const said = list.map((w, j) => { const next = list[j + 1], ends = next && next.el.parentElement !== w.el.parentElement && w.x1 + (next.x1 - next.x0) < w.far - 8; return (w.sure ? w.text : `${w.text}, not sure,`) + (ends && !/[.,;:]$/.test(w.text) ? "," : ""); }).join(" ").replace(/\bMG\b/g, "milligrams").replace(/\bQty\b/gi, "quantity").toLowerCase(); speak(said, { onstart: () => mark(list), onend: i === rows.length - 1 ? () => $("aloud").dataset.on && quiet() : null }); });
  }
  const bare = (t) => t.toLowerCase().replace(/[^a-z0-9.]+/g, "").replace(/\.$/, "");
  function find(e) {
    e.preventDefault(); const q = $("find").value.trim(), want = q.split(/\s+/).map(bare).filter(Boolean); if (!want.length || !found) return; quiet(); const hits = []; for (let i = 0; i <= found.length - want.length; i++) if (want.every((t, j) => bare(found[i + j].text).startsWith(t))) hits.push(found.slice(i, i + want.length)); const doubt = found.filter((w) => !w.sure).length;
    const t = hits.length ? `“${q}” is on this label${hits.length > 1 ? `, ${hits.length} times` : ""}. It says: ${[...new Set(hits.map((h) => whole(h[0])))].join(" It also says: ")}` : `I did not find “${q}”.${doubt ? ` But ${doubt} ${doubt === 1 ? "word is" : "words are"} marked as unsure, so look at the label too.` : " Look at the label too, because I can misread."}`; $("answer").textContent = t; mark(hits.flat()); if ($("guide").checked) voice(t, true);
  }
  const whole = (w) => found.filter((o) => o.around === w.around).map((o) => (o.sure ? o.text : `${o.text} (not sure)`)).join(" ");

  for (const b of document.querySelectorAll("[data-start]")) b.addEventListener("click", () => (b.dataset.start === "file" ? $("file").click() : start(b.dataset.start)));
  $("file").addEventListener("change", (e) => { const f = e.target.files[0]; e.target.value = ""; if (f) start("file", f); }); $("aloud").addEventListener("click", aloud); $("finder").addEventListener("submit", find); $("guide").addEventListener("change", (e) => { e.target.dataset.touched = "1"; if (!e.target.checked) hush(); });
  $("bigger").addEventListener("click", () => { size = size >= 2 ? 1 : size + 0.5; out.style.setProperty("--size", size); $("bigger").textContent = size >= 2 ? "Normal words" : "Bigger words"; }); $("save").addEventListener("click", () => $("flat").toBlob((b) => { const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "label.png"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }));
  $("again").addEventListener("click", () => { quiet(); out.hidden = true; show("idle"); $("scan").scrollIntoView(); document.querySelector("[data-start]").focus({ preventScroll: true }); }); addEventListener("pagehide", () => { quiet(); close(); }); addEventListener("resize", () => found && mark(found.filter((w) => w.el.classList.contains("now")))); show("idle");
}
