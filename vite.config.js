import { defineConfig } from "vite"; import figures from "./scripts/figures.js";
// The voice model uses several processor cores, and a browser allows that only on a page that is closed off from others.
const headers = { "Cross-Origin-Opener-Policy": "same-origin", "Cross-Origin-Embedder-Policy": "require-corp" };
export default defineConfig({ base: "./", plugins: [figures], preview: { headers }, optimizeDeps: { exclude: ["kokoro-js", "@huggingface/transformers", "onnxruntime-web", "phonemizer"] }, server: { headers, watch: { ignored: ["**/design/**", "**/testdata/**"] } }, worker: { format: "es" }, build: { target: "es2022", assetsInlineLimit: 0, chunkSizeWarningLimit: 900 } });
