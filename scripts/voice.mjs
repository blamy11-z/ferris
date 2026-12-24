// Puts the voice next to the page, so that a label is never sent to anyone to be read aloud. Kokoro-82M (Apache-2.0), ONNX files by onnx-community.
// The model comes once from Hugging Face, is checked against its published SHA-256 and is cut into parts, because hosts refuse files over 25 MB.
import { cpSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs"; import { createHash } from "node:crypto";
const from = "https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main/", to = "public/voice/", PART = 24_000_000; mkdirSync(to, { recursive: true });
for (const f of ["config.json", "tokenizer.json", "tokenizer_config.json"]) if (!existsSync(to + f)) { const r = await fetch(from + f); if (!r.ok) throw new Error(f + " " + r.status); writeFileSync(to + f, Buffer.from(await r.arrayBuffer())); }
if (!existsSync(to + "model.json")) {
  const url = from + "onnx/model_quantized.onnx", head = await fetch(url, { method: "HEAD", redirect: "manual" }), sha = (head.headers.get("x-linked-etag") ?? "").replace(/"/g, ""), r = await fetch(url); if (!r.ok) throw new Error("model " + r.status);
  const all = Buffer.from(await r.arrayBuffer()), got = createHash("sha256").update(all).digest("hex"); if (got !== sha) throw new Error(`the model is damaged: ${got}, expected ${sha}`); const parts = [];
  for (let i = 0; i * PART < all.length; i++) { const name = `model-${i}.bin`; writeFileSync(to + name, all.subarray(i * PART, (i + 1) * PART)); parts.push(name); } writeFileSync(to + "model.json", JSON.stringify({ size: all.length, sha256: got, parts }));
}
cpSync("node_modules/kokoro-js/voices/af_heart.bin", to + "af_heart.bin"); for (const f of ["ort-wasm-simd-threaded.jsep.mjs", "ort-wasm-simd-threaded.jsep.wasm"]) cpSync("node_modules/@huggingface/transformers/dist/" + f, to + f);
const m = JSON.parse(readFileSync(to + "model.json")); console.log("voice ready:", (m.size / 1e6).toFixed(1), "MB in", m.parts.length, "parts, sha256", m.sha256.slice(0, 12), "largest file", (statSync(to + "model-0.bin").size / 1e6).toFixed(1), "MB");
