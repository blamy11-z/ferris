// Puts the text reader (Tesseract, Apache-2.0) next to the page, so that nothing is fetched from anyone else.
import { cpSync, mkdirSync } from "node:fs"; const to = "public/reader/"; mkdirSync(to, { recursive: true });
cpSync("node_modules/tesseract.js/dist/worker.min.js", to + "worker.min.js"); for (const v of ["", "-simd", "-relaxedsimd"]) cpSync(`node_modules/tesseract.js-core/tesseract-core${v}-lstm.wasm.js`, `${to}tesseract-core${v}-lstm.wasm.js`);
cpSync("node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz", to + "eng.traineddata.gz");
