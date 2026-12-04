// floor.js: the dungeon's shape. makeFloor builds one floor from a seed (a small map of rooms: start, fights, a
// treasure room, a shop, sometimes a shrine or a trap room, the stairs or a boss). buildRoom turns a room's layout
// (rooms.json) into cells, props, hazards and torches. Also here: what is solid, moving a body without entering
// walls, and the "flow" map monsters follow to reach the hero around obstacles.

const MAPW = 5, MAPH = 4;
const DIRS = [{ k: "n", dx: 0, dy: -1, o: "s" }, { k: "e", dx: 1, dy: 0, o: "w" }, { k: "s", dx: 0, dy: 1, o: "n" }, { k: "w", dx: -1, dy: 0, o: "e" }];
const DOOR_CELLS = { n: [[9, 1], [10, 1]], s: [[9, 10], [10, 10]], w: [[0, 5], [0, 6]], e: [[19, 5], [19, 6]] };
const FIGHTS = { fight: 1, exit: 1, boss: 1 };
let FL = null, RM = null;          // the floor and the room the hero is in

function makeFloor(f, seed) {
  for (let i = 0; i < 60; i++) { const fl = tryFloor(f, seeded(seed + f * 7919 + i * 104729)); if (fl) return fl; }
  return tryFloor(f, seeded(1), true);
}
function tryFloor(f, rng, straight) {
  const boss = f % BOSS_EVERY === 0, types = ["start"];
  for (let i = 0; i < (boss ? 0 : FLOOR.fights(f)); i++) types.push("fight");
  types.push(boss ? "boss" : "exit");
  const used = new Map(), rooms = [];
  const add = (type, gx, gy) => { const r = { i: rooms.length, type, gx, gy, doors: { n: -1, e: -1, s: -1, w: -1 }, seed: Math.floor(rng() * 1e9), cleared: !FIGHTS[type], seen: false, visited: false, fi: 0 }; rooms.push(r); used.set(gx + "," + gy, r.i); return r; };
  const free = (x, y) => x >= 0 && y >= 0 && x < MAPW && y < MAPH && !used.has(x + "," + y);
  const link = (a, b, d) => { a.doors[d.k] = b.i; b.doors[d.o] = a.i; };
  let x = straight ? 0 : Math.floor(rng() * MAPW), y = straight ? 0 : Math.floor(rng() * MAPH), prev = null, fi = 0;
  for (let i = 0; i < types.length; i++) {
    if (prev) {
      const opts = DIRS.filter((d) => free(prev.gx + d.dx, prev.gy + d.dy) && (!straight || d.k === "e"));
      if (!opts.length) return null;
      const d = pickOf(opts, rng); x = prev.gx + d.dx; y = prev.gy + d.dy;
      const r = add(types[i], x, y); link(prev, r, d); prev = r;
    } else prev = add(types[i], x, y);
    if (FIGHTS[prev.type]) prev.fi = fi++;
  }
  // side rooms hang off the way as dead ends
  const sides = ["treasure"];
  if (f >= 2) sides.push("shop");
  if (f >= 2 && !boss && rng() < 0.7) sides.push(rng() < 0.5 ? "shrine" : "trap");
  const main = rooms.length;
  for (const t of sides) {
    const c = [];
    for (let i = 0; i < main - 1; i++) for (const d of DIRS) if (free(rooms[i].gx + d.dx, rooms[i].gy + d.dy)) c.push([rooms[i], d]);
    if (!c.length) continue;
    const [from, d] = pickOf(c, rng);
    link(from, add(t, from.gx + d.dx, from.gy + d.dy), d);
  }
  return { f, rooms, boss };
}

// ---- one room: cells, props, hazards
const PROP = {
  b: { k: "barrel", sprite: "dungeon/barrel.png", solid: true, breaks: true },
  t: { k: "table", sprite: "dungeon/table.png", solid: true },
  o: { k: "stool", sprite: "dungeon/stool.png", solid: true },
  g: { k: "grave", sprite: "dungeon/gravestone.png", solid: true },
  x: { k: "grave", sprite: "dungeon/gravestone_cross.png", solid: true },
  k: { k: "cart", sprite: "dungeon/minecart_side.png", solid: true, under: "dungeon/rail_h.png" },
};
const KEEP_FREE = [[9, 2], [10, 2], [9, 3], [10, 3], [9, 9], [10, 9], [9, 8], [10, 8], [1, 5], [1, 6], [2, 5], [2, 6], [18, 5], [18, 6], [17, 5], [17, 6]];

function buildRoom(room, f, plain) {
  const rng = seeded(room.seed), lays = ZS.data["rooms.json"] || {};
  const list = (!plain && (lays[room.type === "exit" ? "fight" : room.type] || lays.fight)) || [];
  const empty = ["..................", "..................", "..................", "..................", "..................", "..................", "..................", ".................."];
  const lay = list.length ? pickOf(list, rng) : empty, flip = rng() < 0.5;
  const g = [], sol = [];
  for (let r = 0; r < GH; r++) { g.push(new Array(GW).fill(1)); sol.push(new Array(GW).fill(1)); }
  for (let r = 2; r <= 9; r++) for (let c = 1; c <= 18; c++) g[r][c] = 0;
  room.g = g; room.sol = sol; room.props = []; room.haz = []; room.decals = []; room.torches = []; room.items = room.items || []; room.bake = null;
  const keep = new Set(KEEP_FREE.map((p) => p[0] + "," + p[1]));
  const mid = room.type === "exit" || room.type === "boss" ? 1 : room.type === "treasure" || room.type === "shrine" || room.type === "trap" ? 0 : -1;   // the stairs, a chest or the font stand in the middle
  if (mid >= 0) for (let c = 8; c <= 11; c++) for (let r = 5 - mid; r <= 6 + mid; r++) keep.add(c + "," + r);
  const swap = { ">": "<", "<": ">" };
  for (let iy = 0; iy < 8; iy++) for (let ix = 0; ix < 18; ix++) {
    let ch = String((lay[iy] || "")[flip ? 17 - ix : ix] || ".");
    if (flip && swap[ch]) ch = swap[ch];
    const c = ix + 1, r = iy + 2;
    if (ch === "." || keep.has(c + "," + r)) continue;
    if (ch === "#") g[r][c] = 1;
    else if (PROP[ch]) room.props.push(Object.assign({ c, r, x: c * T + 16, y: r * T + OY + 26, gone: false, ph: rng() * 6 }, PROP[ch]));
    else if (ch === "m") room.decals.push({ sprite: "dungeon/grave_mound.png", c, r });
    else if (ch === "=") room.decals.push({ sprite: "dungeon/rail_h.png", c, r });
    else if (ch === "s") room.haz.push({ k: "spike", c, r, ph: (c + r) * 0.35 });
    else if (">v<^".includes(ch)) room.haz.push({ k: "jet", c, r, dir: ">v<^".indexOf(ch), ph: (c * 0.7 + r) % 3 });
  }
  // doors: the north one sits in the wall, the others are gaps in the rock
  for (const k of ["s", "w", "e"]) if (room.doors[k] >= 0) { for (const [c, r] of DOOR_CELLS[k]) g[r][c] = 0; if (k === "s") { g[11][9] = 0; g[11][10] = 0; } }
  for (let r = 0; r < GH; r++) for (let c = 0; c < GW; c++) sol[r][c] = g[r][c] ? 1 : 0;
  for (const p of room.props) if (p.solid) sol[p.r][p.c] = 2;
  for (const d of DIRS) if (room.doors[d.k] >= 0) for (const [c, r] of DOOR_CELLS[d.k]) sol[r][c] = 3;
  sol[11][9] = g[11][9] ? 1 : 3; sol[11][10] = g[11][10] ? 1 : 3;
  // every door must be reachable from every other: if a layout breaks that, the room is built plain
  if (!plain && !roomJoined(room)) return buildRoom(room, f, true);
  // torches along the north wall and on the front of rock blocks
  for (const c of [3, 7, 12, 16]) if (g[1][c] && !g[2][c]) room.torches.push({ x: c * T + 16, y: 1 * T + OY + 14, ph: rng() * 9 });
  for (let r = 3; r <= 8; r++) for (let c = 2; c <= 17; c++) if (g[r][c] && !g[r + 1][c] && g[r][c - 1] && !g[r + 1][c - 1] && rng() < 0.5 && !room.torches.some((t) => Math.abs(t.x - (c * T)) < 40 && Math.abs(t.y - (r * T + OY + 14)) < 8)) room.torches.push({ x: c * T, y: r * T + OY + 14, ph: rng() * 9 });
  room.built = true;
  return room;
}
function roomJoined(room) {
  const seen = floodFrom(room, 9, 2);                 // from the cell under the north door, which is always free
  for (const [c, r] of [[9, 2], [9, 9], [1, 5], [18, 5]]) if (!seen[r * GW + c]) return false;
  let open = 0, got = 0;
  for (let r = 2; r <= 9; r++) for (let c = 1; c <= 18; c++) if (room.sol[r][c] === 0) { open++; if (seen[r * GW + c]) got++; }
  return got >= open * 0.9;
}
function floodFrom(room, c0, r0) {
  const seen = new Uint8Array(GW * GH), q = [[c0, r0]]; seen[r0 * GW + c0] = 1;
  while (q.length) { const [c, r] = q.pop(); for (const d of DIRS) { const x = c + d.dx, y = r + d.dy; if (x < 1 || y < 2 || x > 18 || y > 9 || seen[y * GW + x] || room.sol[y][x] !== 0) continue; seen[y * GW + x] = 1; q.push([x, y]); } }
  return seen;
}

// ---- what is solid. who: "hero" passes open doors, "mon" never does, "shot" is stopped by everything solid
const cellC = (x) => Math.floor(x / T), cellR = (y) => Math.floor((y - OY) / T);
function solidCell(c, r, who) {
  if (c < 0 || r < 0 || c >= GW || r >= GH) return true;
  const s = RM.sol[r][c];
  if (s === 0) return false;
  if (s === 3) return who !== "hero" || RM.locked;
  return true;
}
function boxHits(x, y, hw, hh, who) {
  const c0 = cellC(x - hw), c1 = cellC(x + hw), r0 = cellR(y - hh), r1 = cellR(y + hh);
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (solidCell(c, r, who)) return true;
  return false;
}
// moves e by dx,dy, one axis at a time, stopping at walls. Returns true if a wall was touched.
function moveBody(e, dx, dy, who) {
  const hw = e.r * 0.78, hh = e.r * 0.6; let hit = false;
  if (e.fly) { e.x = clamp(e.x + dx, 40, 600); e.y = clamp(e.y + dy, 62, 300); return e.x <= 40 || e.x >= 600 || e.y <= 62 || e.y >= 300; }
  const step = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 8));
  for (let i = 0; i < step; i++) {
    if (dx) { if (!boxHits(e.x + dx / step, e.y, hw, hh, who)) e.x += dx / step; else hit = true; }
    if (dy) { if (!boxHits(e.x, e.y + dy / step, hw, hh, who)) e.y += dy / step; else hit = true; }
  }
  return hit;
}
// a free spot for something of radius rad, near x,y if it can (a monster pushed into a wall goes here)
function freeSpot(x, y, rad, who) {
  if (!boxHits(x, y, rad * 0.78, rad * 0.6, who)) return { x, y };
  for (let d = 1; d < 12; d++) for (let a = 0; a < 8; a++) { const px = x + Math.cos(a * 0.785) * d * 12, py = y + Math.sin(a * 0.785) * d * 12; if (px > 36 && px < 604 && py > 58 && py < 304 && !boxHits(px, py, rad * 0.78, rad * 0.6, who)) return { x: px, y: py }; }
  return { x: 320, y: 180 };
}
// a clear line between two points (for aiming and for monsters that shoot)
function clearLine(x1, y1, x2, y2) {
  const d = dist(x1, y1, x2, y2), n = Math.ceil(d / 10);
  for (let i = 1; i < n; i++) { const t = i / n; if (solidCell(cellC(lerp(x1, x2, t)), cellR(lerp(y1, y2, t)), "shot")) return false; }
  return true;
}

// ---- the flow map: steps to the hero from every cell a walker can stand on (-1: can't reach)
const FLOW = new Int16Array(GW * GH);
function updateFlow(hx, hy) {
  FLOW.fill(-1);
  let c0 = clamp(cellC(hx), 1, 18), r0 = clamp(cellR(hy), 2, 9);
  if (RM.sol[r0][c0] !== 0) { const p = freeSpot(hx, hy, 6, "mon"); c0 = clamp(cellC(p.x), 1, 18); r0 = clamp(cellR(p.y), 2, 9); }
  const q = [c0 + r0 * GW]; FLOW[q[0]] = 0;
  for (let i = 0; i < q.length; i++) {
    const c = q[i] % GW, r = (q[i] - c) / GW, d = FLOW[q[i]] + 1;
    for (const k of DIRS) { const x = c + k.dx, y = r + k.dy; if (x < 1 || y < 2 || x > 18 || y > 9 || RM.sol[y][x] !== 0 || FLOW[y * GW + x] >= 0) continue; FLOW[y * GW + x] = d; q.push(y * GW + x); }
  }
}
// the direction a walker at x,y should take to come closer to the hero (a unit vector)
function flowDir(x, y, tx, ty) {
  const c = cellC(x), r = cellR(y), here = c >= 0 && r >= 0 && c < GW && r < GH ? FLOW[r * GW + c] : -1;
  if (here <= 1 || clearLine(x, y, tx, ty)) { const d = dist(x, y, tx, ty) || 1; return { x: (tx - x) / d, y: (ty - y) / d }; }
  let best = here, bx = 0, by = 0;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy) continue;
    const x2 = c + dx, y2 = r + dy; if (x2 < 1 || y2 < 2 || x2 > 18 || y2 > 9) continue;
    const v = FLOW[y2 * GW + x2]; if (v < 0 || v >= best) continue;
    if (dx && dy && (RM.sol[r][x2] !== 0 || RM.sol[y2][c] !== 0)) continue;   // no cutting corners
    best = v; bx = x2; by = y2;
  }
  if (best === here) { const d = dist(x, y, tx, ty) || 1; return { x: (tx - x) / d, y: (ty - y) / d }; }
  const gx = bx * T + 16, gy = by * T + OY + 16, d = dist(x, y, gx, gy) || 1;
  return { x: (gx - x) / d, y: (gy - y) / d };
}
// free cells a monster may appear on: reachable, and not on top of the hero
function spawnCells(hx, hy, minD) {
  const out = [];
  for (let r = 2; r <= 9; r++) for (let c = 1; c <= 18; c++) {
    if (RM.sol[r][c] !== 0 || FLOW[r * GW + c] < 0) continue;
    const x = c * T + 16, y = r * T + OY + 16;
    if (dist(x, y, hx, hy) >= (minD || 110) && !RM.haz.some((h) => h.c === c && h.r === r)) out.push({ x, y });
  }
  return out;
}
