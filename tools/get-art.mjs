// node tools/get-art.mjs: copies the art kit pictures your games use ("farm/barn.png") into kits/, so the game has every
// picture it draws. The "Put the game online" workflow runs it before each deploy; run it yourself to play on your computer.
// Only names listed in kits/manifest.json are fetched. A name built while the game runs ("space/meteor_" + size + ".png")
// brings in that whole kit. The pictures stay out of git (.gitignore), so the repo stays small.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from "node:fs";
import path from "node:path";

const BASE = process.env.ART_KITS_URL || "https://zazaworld.fun/studio/kits/";
const SAFE = /^[A-Za-z0-9][A-Za-z0-9_.-]*\.(png|jpg|jpeg|webp|gif)$/;
const kits = JSON.parse(readFileSync("kits/manifest.json", "utf8")).kits;

// every game here: this folder and each examples/<name>/ with a game.json
const games = [".", ...(existsSync("examples") ? readdirSync("examples").map((d) => path.join("examples", d)) : [])].filter((d) => existsSync(path.join(d, "game.json")));
const code = games.flatMap((d) => readdirSync(d).filter((f) => f.endsWith(".js") && f !== "zs-runtime.js").map((f) => readFileSync(path.join(d, f), "utf8"))).join("\n");

const want = new Map(); // kit -> Set of file names
for (const [k, kit] of Object.entries(kits)) {
  const all = [...code.matchAll(new RegExp(`["'\`]${k.replace(/[-]/g, "\\-")}/([^"'\`]*)`, "g"))].map((m) => m[1]);
  if (!all.length) continue;
  const named = all.filter((f) => Object.hasOwn(kit.files, f));
  const list = named.length < all.length ? Object.keys(kit.files) : named; // built at run time: the whole kit
  want.set(k, new Set(list.filter((f) => SAFE.test(f))));
}

const jobs = [];
for (const [k, files] of want) for (const f of files) if (!existsSync(path.join("kits", k, f))) jobs.push([k, f]);
console.log(`Art: ${[...want.values()].reduce((n, s) => n + s.size, 0)} pictures from ${want.size} kit${want.size === 1 ? "" : "s"}${want.size ? ` (${[...want.keys()].join(", ")})` : ""}, ${jobs.length} to fetch.`);

let failed = 0;
async function one([k, f]) {
  for (let tries = 0; tries < 3; tries++) {
    try {
      const r = await fetch(BASE + k + "/" + encodeURIComponent(f), { signal: AbortSignal.timeout(20_000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      mkdirSync(path.join("kits", k), { recursive: true });
      writeFileSync(path.join("kits", k, f), Buffer.from(await r.arrayBuffer()));
      return;
    } catch (e) {
      if (tries === 2) { failed++; console.log(`✗ ${k}/${f}: ${e.message}`); }
    }
  }
}
const queue = jobs.slice();
await Promise.all(Array.from({ length: 6 }, async () => { while (queue.length) await one(queue.shift()); }));
if (failed) { console.log(`${failed} picture${failed === 1 ? "" : "s"} couldn't be fetched. Try again in a minute.`); process.exit(1); }
console.log("Art ready.");
