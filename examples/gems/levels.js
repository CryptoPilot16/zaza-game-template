// levels.js: reads levels.json and makes every level ready to play. A level in the file needs very little: anything
// left out (the board, the moves, the colours, the goal, the star scores, the name) gets a sane default here.
//
// A level in levels.json:
//   { "name": "...", "hint": "one line under the board", "colors": 4-6, "moves": 20,
//     "goal": { "score": 5000 } | { "collect": { "r": 20, "b": 20 } } | { "ice": true } | { "crates": true } | { "drops": 3 }
//             (several at once is fine: { "ice": true, "collect": { "g": 15 } }),
//     "stars": [score for 1 star, for 2, for 3],
//     "board": [ "........", ... ]   up to 9 rows of up to 8 letters:
//        .  a jewel (any colour)      _  no cell (a hole)        r o y g b p  a jewel of that colour
//        i  a jewel on thin ice       I  a jewel on thick ice    c  a crate    C  a strong crate (two hits)
//        x  a chained jewel           S  stone                   D  a golden acorn
//        -  a row blast   |  a column blast   *  a bomb   @  a rainbow jewel
//     "ice": [ "..11..", ... ]  optional: ice under ANY piece of the board, 1 = thin, 2 = thick }

const LEVELS = [];
const DEFAULT_SHAPES = [
  ["........", "........", "........", "........", "........", "........", "........", "........"],
  ["__....__", "_......_", "........", "........", "........", "........", "........", "_......_", "__....__"],
  ["........", "........", "_......_", "__....__", "__....__", "_......_", "........", "........"],
  ["__....__", "__....__", "........", "........", "........", "........", "........", "__....__", "__....__"],
];
const BOARD_CHARS = "._roygbpiIcCxSD-|*@ ";

function buildLevels() {
  const file = ZS.data["levels.json"], raw = file && Array.isArray(file.levels) ? file.levels : [];
  LEVELS.length = 0;
  for (let i = 0; i < raw.length; i++) LEVELS.push(fillLevel(raw[i] && typeof raw[i] === "object" ? raw[i] : {}, i));
  if (!LEVELS.length) LEVELS.push(fillLevel({}, 0));
}

function fillLevel(L, i) {
  const lv = { n: i + 1, name: String(L.name || "Level " + (i + 1)), hint: String(L.hint || ""), land: Math.min(LANDS.length - 1, Math.floor(i / 10)) };
  lv.colors = clamp(Math.round(+L.colors) || (i < 4 ? 4 : i < 22 ? 5 : 6), 3, JEWELS.length);
  // the board: clean it (unknown letters become jewels), or pick a default shape
  let rows = Array.isArray(L.board) ? L.board.filter((s) => typeof s === "string").slice(0, ROWS).map((s) => s.slice(0, COLS)) : [];
  if (rows.length < 3) rows = DEFAULT_SHAPES[i % DEFAULT_SHAPES.length].slice();
  const wide = Math.max(3, ...rows.map((s) => s.length));
  rows = rows.map((s) => s.padEnd(wide, "_").split("").map((ch) => (BOARD_CHARS.includes(ch) ? (ch === " " ? "_" : ch) : ".")).join(""));
  lv.ice = Array.isArray(L.ice) ? L.ice.map(String) : null;
  // the goals, as a list
  const G = L.goal && typeof L.goal === "object" ? L.goal : {}, goals = [];
  if (G.collect && typeof G.collect === "object") for (const k of Object.keys(G.collect)) {
    const c = JEWELS.findIndex((j) => j.key === k), need = Math.round(+G.collect[k]) || 0;
    if (c >= 0 && c < lv.colors && need > 0 && goals.length < 3) goals.push({ type: "collect", color: c, need });
  }
  if (G.ice) goals.push({ type: "ice", need: 0 });
  if (G.crates) goals.push({ type: "crates", need: 0 });
  if (+G.drops > 0) goals.push({ type: "drops", need: Math.min(12, Math.round(+G.drops)) });
  // an acorn can never get past a stone, so a level that brings acorns down has crates where its stones were
  if (goals.some((g) => g.type === "drops")) rows = rows.map((s) => s.replace(/S/g, "c"));
  lv.board = rows;
  let cells = 0; for (const s of rows) for (const ch of s) if (ch !== "_") cells++;
  lv.moves = clamp(Math.round(+L.moves) || Math.round(12 + cells / 5), 3, 99);
  const per = lv.colors <= 4 ? 300 : lv.colors === 5 ? 230 : 180, base = Math.round(lv.moves * per / 100) * 100;
  const st = Array.isArray(L.stars) ? L.stars.map((v) => Math.round(+v) || 0) : [];
  lv.stars = [st[0] > 0 ? st[0] : base, 0, 0];
  lv.stars[1] = st[1] > lv.stars[0] ? st[1] : Math.round(lv.stars[0] * 1.6 / 100) * 100;
  lv.stars[2] = st[2] > lv.stars[1] ? st[2] : Math.round(lv.stars[0] * 2.3 / 100) * 100;
  if (+G.score > 0) goals.push({ type: "score", need: Math.round(+G.score) });
  if (!goals.length) goals.push({ type: "score", need: lv.stars[0] });
  lv.goals = goals.slice(0, 3);
  return lv;
}

// What a goal shows in the goal bar: its picture.
function goalIcon(g) {
  if (g.type === "collect") return ART.gems[g.color];
  if (g.type === "ice") return ART.ice[1];
  if (g.type === "crates") return ART.crate[0];
  if (g.type === "drops") return ART.acorn;
  return ART.star;
}
// ... and in words, for the level card.
function goalWords(g) {
  if (g.type === "collect") return "Collect " + g.need + " " + JEWELS[g.color].name;
  if (g.type === "ice") return "Break all the ice";
  if (g.type === "crates") return "Break all the crates";
  if (g.type === "drops") return "Bring down " + g.need + (g.need === 1 ? " acorn" : " acorns");
  return "Score " + fmt(g.need);
}
