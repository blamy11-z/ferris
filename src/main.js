import { hero } from "./ui/hero.js"; import { sight } from "./ui/sight.js"; import { turning } from "./ui/turning.js"; import { closing } from "./ui/close.js"; import { scanner } from "./ui/scanner.js";
const $ = (id) => document.getElementById(id); document.documentElement.classList.add("js");
scanner(); hero($("roll")); sight(); turning($("turning")); closing($("bare"));
