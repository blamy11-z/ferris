import { defineConfig } from "vite"; import figures from "./scripts/figures.js";
export default defineConfig({ base: "./", plugins: [figures], server: { watch: { ignored: ["**/design/**", "**/testdata/**"] } }, worker: { format: "es" }, build: { target: "es2022", assetsInlineLimit: 0, chunkSizeWarningLimit: 900 } });
