// Puts the voice next to the page, so that a label is never sent to anyone to be read aloud. Kokoro-82M (Apache-2.0), ONNX files by onnx-community.
// One exact version is fetched from Hugging Face, and every file must match the SHA-256 written here, also when it is already on the disk.
// The model is cut into parts, because hosts refuse files over 25 MB.
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"; import { createHash } from "node:crypto";
const from = "https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/1939ad2a8e416c0acfeecc08a694d14ef25f2231/", to = "public/voice/", PART = 24_000_000, MODEL = "onnx/model_quantized.onnx"; mkdirSync(to, { recursive: true });
const SHA = {
  [MODEL]: "fbae9257e1e05ffc727e951ef9b9c98418e6d79f1c9b6b13bd59f5c9028a1478",
  "config.json": "df34b4f930b23447cd4dc410fabfb42eb3f24e803e6c3f97d618fb359380a36f",
  "tokenizer.json": "77a02c8e164413299b4b4c403b14f8e0e1c1b727db4d46a09d6327b861060a34",
  "tokenizer_config.json": "be1cb066d6ef6b074b3f15e6a6dd21ac88ff3cdaedf325f0aaed686c70f75d20",
};
const same = (bytes, f) => createHash("sha256").update(bytes).digest("hex") === SHA[f], get = async (f) => { const r = await fetch(from + f); if (!r.ok) throw new Error(`${f}: ${r.status}`); const b = Buffer.from(await r.arrayBuffer()); if (!same(b, f)) throw new Error(`${f} is not the file this project was tested with`); return b; };
for (const f of ["config.json", "tokenizer.json", "tokenizer_config.json"]) if (!existsSync(to + f) || !same(readFileSync(to + f), f)) writeFileSync(to + f, await get(f));
const parts = [0, 1, 2, 3].map((i) => `model-${i}.bin`), here = () => parts.every((p) => existsSync(to + p)) && Buffer.concat(parts.map((p) => readFileSync(to + p)));
let all = here(); if (!all || !same(all, MODEL)) { all = await get(MODEL); parts.forEach((p, i) => writeFileSync(to + p, all.subarray(i * PART, (i + 1) * PART))); if (!same(here(), MODEL)) throw new Error("the model does not fit its parts"); }
writeFileSync(to + "model.json", JSON.stringify({ size: all.length, sha256: SHA[MODEL], parts }));
cpSync("node_modules/kokoro-js/voices/af_heart.bin", to + "af_heart.bin"); for (const f of ["ort-wasm-simd-threaded.jsep.mjs", "ort-wasm-simd-threaded.jsep.wasm"]) cpSync("node_modules/@huggingface/transformers/dist/" + f, to + f); // these two come with npm, which checks them against package-lock.json
console.log("voice ready:", (all.length / 1e6).toFixed(1), "MB in", parts.length, "parts");
