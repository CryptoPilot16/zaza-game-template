// node tools/check.mjs: quick checks on every game here (this folder and examples/*). The "Put the game online" workflow
// runs them first, so a build that would break never goes online. It checks that game.json reads, that every script in it
// exists and parses, that the data files read and are in index.html's DATA list, and that every kit picture named exactly
// ("farm/barn.png") is in kits/manifest.json. Fix what it lists, then run it again.
import { readFileSync, existsSync, readdirSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";

const kits = JSON.parse(readFileSync("kits/manifest.json", "utf8")).kits;
const games = [".", ...(existsSync("examples") ? readdirSync("examples").map((d) => path.join("examples", d)) : [])].filter((d) => existsSync(path.join(d, "game.json")));
let bad = 0, warn = 0;
const no = (m) => { bad++; console.log("✗ " + m); }, careful = (m) => { warn++; console.log("! " + m); };

for (const dir of games) {
  const at = (f) => (dir === "." ? f : path.join(dir, f));
  let g;
  try { g = JSON.parse(readFileSync(at("game.json"), "utf8")); } catch (e) { no(`${at("game.json")}: ${e.message}`); continue; }
  if (!Array.isArray(g.scripts) || !g.scripts.length) { no(`${at("game.json")} needs "scripts": ["main.js", …] (the files that run, in order)`); continue; }
  if (g.size && !(Array.isArray(g.size) && g.size.length === 2 && g.size.every((n) => Number.isFinite(n) && n > 0))) no(`${at("game.json")}: "size" is [width, height]`);
  let code = "";
  for (const s of g.scripts) {
    if (!existsSync(at(s))) { no(`${at(s)} is in game.json's scripts but isn't here`); continue; }
    const text = readFileSync(at(s), "utf8");
    code += text + "\n";
    try { new vm.Script(text, { filename: at(s) }); } catch (e) { no(`${at(s)}: ${e.message}`); }
    if (/^\s*(import|export)\s/m.test(text)) no(`${at(s)}: games are classic scripts, no import/export`);
  }
  for (const f of readdirSync(dir).filter((f) => f.endsWith(".js") && f !== "zs-runtime.js" && !g.scripts.includes(f))) careful(`${at(f)} isn't in game.json's scripts, so it never runs`);
  const data = readdirSync(dir).filter((f) => f.endsWith(".json") && f !== "game.json" && f !== "package.json" && f !== "package-lock.json");
  for (const f of data) { try { JSON.parse(readFileSync(at(f), "utf8")); } catch (e) { no(`${at(f)}: ${e.message}`); } }
  const html = existsSync(at("index.html")) ? readFileSync(at("index.html"), "utf8") : "";
  if (!html) no(`${at("index.html")} is missing (copy the one from the top folder and set its ROOT)`);
  else {
    let listed = [];
    try { listed = JSON.parse(html.match(/const DATA = (\[[^\]]*\]);/)?.[1] || "[]"); } catch { no(`${at("index.html")}: its DATA list isn't a plain list of file names`); }
    for (const f of data) if (!listed.includes(f)) no(`${at(f)}: add "${f}" to index.html's DATA list, or the game never gets it`);
    for (const f of listed) if (!data.includes(f)) no(`${at("index.html")}: DATA lists "${f}", which isn't here`);
  }
  for (const [k, kit] of Object.entries(kits)) {
    for (const m of code.matchAll(new RegExp(`(["'\`])${k.replace(/[-]/g, "\\-")}/([^"'\`$]*)(["'\`$])`, "g"))) {
      const exact = m[3] === m[1] && /\.(png|jpg|jpeg|webp|gif)$/.test(m[2]);
      if (exact && !Object.hasOwn(kit.files, m[2])) no(`${k}/${m[2]} isn't in the ${k} kit (kits/manifest.json lists its pictures)`);
    }
  }
  for (const m of code.matchAll(/(["'`])my\/([^"'`$]+)\1/g)) if (!existsSync(at(path.join("art", m[2])))) careful(`my/${m[2]}: put that file in ${at("art")}/`);
}
console.log(bad ? `\n${bad} problem${bad === 1 ? "" : "s"} to fix${warn ? `, ${warn} to look at` : ""}.` : `All good: ${games.length} game${games.length === 1 ? "" : "s"} checked${warn ? `, ${warn} thing${warn === 1 ? "" : "s"} to look at` : ""}.`);
process.exit(bad ? 1 : 0);
