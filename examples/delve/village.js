// village.js: the village between runs, built from the town kit: a walkable green with the smith (upgrades), the
// hero hall (heroes), the wishing well (a blessing), the board of best runs and the Deep Gate (walk in to start a
// run). VMAP is the map; SPOTS are the places that open a panel (walk up and press E, or tap them).

const VMAP = [
  "FFFFFFFKKKKKKFFFFFFF",
  "FFFFFF.KKAAKK.FFFFFF",
  "FF.....KKGGKK......F",
  "F........dd........F",
  "F........dd........F",
  "F........dd........F",
  "F.dddddddddddddddd.F",
  "F.dddddddddddddddd.F",
  "F........dd........F",
  "F........dd........F",
  "FF.......dd.......FF",
  "FFFFFFFFFddFFFFFFFFF",
];
const V = { t: 0, room: null, bake: null, npcs: [], fade: 0, fadeDir: 0, spot: null, things: [], seenGate: false };
const SPOTS = [
  { id: "smith", name: "Smith", icon: "wrench", x: 4 * T + 16, y: 6 * T + OY + 14, tap: { x: 96, y: 84, w: 130, h: 100 }, lx: 4 * T + 16, ly: 78 },
  { id: "hall", name: "Hero hall", icon: "character", x: 15 * T + 16, y: 6 * T + OY + 14, tap: { x: 416, y: 84, w: 160, h: 100 }, lx: 15 * T + 16, ly: 78 },
  { id: "well", name: "Wishing well", icon: "star", x: 5 * T + 16, y: 9 * T + OY + 20, tap: { x: 150, y: 232, w: 52, h: 76 }, lx: 5 * T + 16, ly: 232 },
  { id: "board", name: "Best runs", icon: "trophy", x: 13 * T + 16, y: 9 * T + OY + 20, tap: { x: 414, y: 248, w: 44, h: 50 }, lx: 13 * T + 16, ly: 246 },
];
// things that stand in the village: [picture, column, row, solid, scale-height in tiles]
const VTHINGS = [
  ["town/well.png", 5, 9, true], ["town/sign.png", 13, 9, true], ["dungeon/anvil.png", 6, 5, true], ["dungeon/barrel.png", 2, 5, true], ["town/target.png", 17, 9, true],
  ["town/log.png", 2, 9, false], ["town/pot.png", 12, 5, true], ["town/wheelbarrow.png", 7, 4, true], ["town/beehive.png", 17, 2, true], ["town/bush.png", 2, 2, true], ["town/bush.png", 16, 10, true],
  ["town/tree_tall_green.png", 1, 4, true], ["town/tree_tall_autumn.png", 18, 5, true], ["town/tree_tall_green.png", 3, 10, true], ["town/tree_tall_autumn.png", 7, 10, true], ["town/tree_tall_green.png", 12, 10, true],
  ["town/mushrooms.png", 18, 9, false], ["town/plant_curly.png", 6, 8, false], ["town/plant_curly.png", 14, 2, false], ["town/bucket_water.png", 6, 9, false],
];

function openVillage() {
  G.screen = "village"; PANEL.type = null; CARD.type = null; R.on = false; R.state = "village";
  R.hero = SAVE.hero; R.bless = SAVE.bless; R.powers = {}; R.order = []; R.gear = {}; calcStats();
  Object.assign(H, { x: 320, y: 4 * T + OY + 4, dead: false, dodge: 0, safe: 0, target: null, moving: false, hp: H.maxHp, aim: Math.PI / 2, face: 1, ward: 0, stillT: 0, spin: 0, swing: 0 });
  fxReset(); IN.stick.on = false;
  if (!V.room) buildVillage();
  RM = V.room; BTN.act.x = 238; V.fade = 1; V.fadeDir = -1; V.t = 0;
}
function buildVillage() {
  const sol = VMAP.map((row) => row.split("").map((ch) => ("FKA".includes(ch) ? 1 : 0)));
  for (let r = 3; r <= 5; r++) { for (let c = 3; c <= 5; c++) sol[r][c] = 1; for (let c = 13; c <= 17; c++) sol[r][c] = 1; }
  V.things = VTHINGS.map(([sprite, c, r, solid]) => { if (solid) sol[r][c] = 1; return { sprite, x: c * T + 16, y: r * T + OY + 30 }; });
  for (const [c, r] of [[7, 5], [8, 3], [6, 10]]) sol[r][c] = 1;        // the smith, the guard and the well keeper stand firm
  V.room = { sol, locked: false, doors: {}, props: [], haz: [], items: [], chests: [], torches: [] };
  V.npcs = [
    { sprite: "dungeon/blacksmith.png", x: 7 * T + 6, y: 5 * T + OY + 28, work: true, face: -1 },
    { sprite: "dungeon/soldier.png", x: 8 * T + 16, y: 3 * T + OY + 14, face: 1 },
    { sprite: "dungeon/princess.png", x: 100, y: 222, path: [[80, 222], [300, 226], [300, 300], [330, 226], [540, 222]], i: 0, wait: 1 },
    { sprite: "dungeon/man_tan.png", x: 500, y: 200, path: [[540, 200], [340, 204], [330, 110], [300, 204], [90, 200]], i: 0, wait: 3 },
    { sprite: "dungeon/woman_grey_hair.png", x: 6 * T + 16, y: 10 * T + OY + 6, face: -1 },
  ];
}
const BAKE_TOWN = ["grass", "grass_tufts", "grass_flowers", "dirt", "dirt_n", "dirt_e", "dirt_s", "dirt_w", "dirt_nw", "dirt_ne", "dirt_sw", "dirt_se", "dirt_inner_nw", "dirt_inner_ne", "dirt_inner_sw", "dirt_inner_se", "cobbles",
  "forest_green_nw", "forest_green_n", "forest_green_ne", "forest_green_w", "forest_green_c", "forest_green_e", "forest_green_sw", "forest_green_s", "forest_green_se", "castle_top_sw", "castle_top_s", "castle_top_se", "castle_wall", "castle_wall_slit",
  "castle_gate_open_left", "castle_gate_open_right", "castle_gate_post_left", "castle_gate_post_right", "house_stone", "roof_red_top_left", "roof_red_top", "roof_red_top_right", "roof_red_chimney", "roof_red_bottom_left", "roof_red_bottom", "roof_red_bottom_right", "roof_red_gable", "wall_wood_left", "wall_wood_right", "wall_wood_window", "wall_wood_door"];
function bakeVillage() {
  for (const n of BAKE_TOWN) if (!ready("town/" + n + ".png")) return false;
  const cv = document.createElement("canvas"); cv.width = GW * T; cv.height = GH * T;
  const x = cv.getContext("2d"); x.imageSmoothingEnabled = false;
  const rng = seeded(4242), at = (c, r) => (r < 0 || c < 0 || r >= GH || c >= GW ? "F" : VMAP[r][c]);
  const put = (n, c, r, w, h) => x.drawImage(ZS.img("town/" + n + ".png"), c * T, r * T, (w || 1) * T, (h || 1) * T);
  const edge = (c, r, ch, base, inner) => {
    const is = (dx, dy) => { const v = at(c + dx, r + dy); return v === ch || (ch === "d" && v === "G"); }, n = is(0, -1), e = is(1, 0), s = is(0, 1), w = is(-1, 0);
    if (!n && !w) return base + "_nw"; if (!n && !e) return base + "_ne"; if (!s && !w) return base + "_sw"; if (!s && !e) return base + "_se";
    if (!n) return base + "_n"; if (!s) return base + "_s"; if (!w) return base + "_w"; if (!e) return base + "_e";
    if (inner) { if (!is(-1, -1)) return inner + "_nw"; if (!is(1, -1)) return inner + "_ne"; if (!is(-1, 1)) return inner + "_sw"; if (!is(1, 1)) return inner + "_se"; }
    return inner ? base : base + "_c";
  };
  for (let r = 0; r < GH; r++) for (let c = 0; c < GW; c++) {
    const ch = at(c, r), v = rng();
    put(v < 0.14 ? "grass_tufts" : v < 0.2 && ch === "." ? "grass_flowers" : "grass", c, r);
    if (ch === "d") put(edge(c, r, "d", "dirt", "dirt_inner"), c, r);
    else if (ch === "F") put(edge(c, r, "F", "forest_green"), c, r);
  }
  for (const [c, r] of [[4, 8], [4, 9], [11, 9], [12, 9], [12, 8]]) put("cobbles", c, r);
  // the Deep Gate: a castle wall with a dark arch
  x.fillStyle = "#0c0612"; x.fillRect(9 * T, T, 2 * T, 2 * T);
  const g = x.createLinearGradient(0, T, 0, 3 * T); g.addColorStop(0, "rgba(255,90,30,0)"); g.addColorStop(1, "rgba(255,110,40,0.55)"); x.fillStyle = g; x.fillRect(9 * T, T, 2 * T, 2 * T);
  for (let c = 7; c <= 12; c++) {
    put(c === 7 ? "castle_top_sw" : c === 12 ? "castle_top_se" : "castle_top_s", c, 0);
    if (c === 9 || c === 10) { put("castle_gate_open_" + (c === 9 ? "left" : "right"), c, 1); put("castle_gate_post_" + (c === 9 ? "left" : "right"), c, 2); }
    else { put(c === 8 || c === 11 ? "castle_wall_slit" : "castle_wall", c, 1); put("castle_wall", c, 2); }
  }
  // shadows under the buildings, then the smith's house and the hero hall
  x.fillStyle = "rgba(20,40,20,0.3)"; x.fillRect(3 * T + 4, 6 * T - 2, 3 * T, 7); x.fillRect(13 * T + 4, 6 * T - 2, 5 * T, 7); x.fillRect(7 * T + 4, 3 * T - 2, 6 * T, 6);
  put("house_stone", 3, 3, 3, 3);
  ["roof_red_top_left", "roof_red_top", "roof_red_chimney", "roof_red_top", "roof_red_top_right"].forEach((n, i) => put(n, 13 + i, 3));
  ["roof_red_bottom_left", "roof_red_bottom", "roof_red_gable", "roof_red_bottom", "roof_red_bottom_right"].forEach((n, i) => put(n, 13 + i, 4));
  ["wall_wood_left", "wall_wood_window", "wall_wood_door", "wall_wood_window", "wall_wood_right"].forEach((n, i) => put(n, 13 + i, 5));
  V.bake = cv; return true;
}

function villageUpdate(dt) {
  V.t += dt;
  if (V.fadeDir) { V.fade = clamp(V.fade + V.fadeDir * dt * 4, 0, 1); if (V.fade >= 1 && V.fadeDir > 0) { V.fadeDir = 0; newRun(); return; } if (V.fade <= 0) V.fadeDir = 0; }
  for (const n of V.npcs) {
    if (!n.path) continue;
    if (n.wait > 0) { n.wait -= dt; n.moving = false; continue; }
    const p = n.path[n.i], d = dist(n.x, n.y, p[0], p[1]);
    if (d < 3) { n.i = (n.i + 1) % n.path.length; if (Math.random() < 0.5) n.wait = rnd(1, 3.5); continue; }
    n.x += ((p[0] - n.x) / d) * 24 * dt; n.y += ((p[1] - n.y) / d) * 24 * dt; n.face = p[0] > n.x ? 1 : -1; n.moving = true;
  }
  if (Math.random() < dt * 5) FX.parts.push({ x: 4 * T + 30 + rnd(-2, 2), y: 3 * T + OY + 4, vx: rnd(-4, 8), vy: rnd(-22, -12), t: 0, max: rnd(1.2, 2), col: "#e8e4dc", size: 3, g: 0, drag: 0.3 });
  if (Math.random() < dt * 7) FX.parts.push({ x: rnd(9 * T + 6, 11 * T - 6), y: 3 * T + OY - 4, vx: rnd(-6, 6), vy: rnd(-34, -16), t: 0, max: rnd(0.6, 1.2), col: pickOf(["#ffb13b", "#e8552a"]), size: 2, g: 0, drag: 0.2, glow: true });
  if (PANEL.type) { panelUpdate(dt); return; }
  if (V.fadeDir > 0) return;
  H.moving = Math.abs(IN.mx) + Math.abs(IN.my) > 0.1;
  if (H.moving) { moveBody(H, IN.mx * 112 * dt, IN.my * 112 * dt, "hero"); H.walkT += dt; if (Math.abs(IN.mx) > 0.1) H.face = IN.mx > 0 ? 1 : -1; H.aim = Math.atan2(IN.my, IN.mx); }
  H.x = clamp(H.x, 40, 600); H.y = clamp(H.y, 40, 336);
  // the nearest place to use, and taps straight on a place
  V.spot = null; let best = 46;
  for (const s of SPOTS) { const d = dist(H.x, H.y, s.x, s.y); if (d < best) { best = d; V.spot = s; } }
  BTN.act.on = !!V.spot;
  let open = V.spot && IN.act ? V.spot : null;
  if (IN.tap) { for (const s of SPOTS) if (inRect(s.tap, ZS.pointer.x, ZS.pointer.y)) open = s; if (inRect({ x: 9 * T - 10, y: 0, w: 84, h: 84 }, ZS.pointer.x, ZS.pointer.y)) { V.fadeDir = 1; snd("powerup", 0.2); } }
  if (open) { openPanel(open.id); return; }
  if (H.y < 2 * T + OY + 24 && Math.abs(H.x - 320) < 30) { V.fadeDir = 1; snd("powerup", 0.2); }
}

function villageDraw(ctx) {
  const t = V.t;
  ctx.fillStyle = "#84c669"; ctx.fillRect(0, 0, ZS.W, ZS.H);
  if (!V.bake) bakeVillage();
  if (V.bake) ctx.drawImage(V.bake, 0, OY);
  const list = [];
  for (const th of V.things) list.push({ y: th.y, fn: () => { shadow(ctx, th.x, th.y - 2, 10, 0.22); blit(ctx, th.sprite, th.x, th.y, {}); } });
  for (const n of V.npcs) list.push({ y: n.y + 8, fn: () => {
    shadow(ctx, n.x, n.y + 6, 8, 0.25);
    const hit = n.work ? Math.max(0, Math.sin(t * 5)) : 0;
    blit(ctx, n.sprite, n.x, n.y + 8 - (n.moving ? Math.abs(Math.sin(t * 9 + n.x)) * 2 : Math.sin(t * 2.4 + n.x) * 0.6), { flip: n.face < 0 });
    if (n.work) { blit(ctx, "dungeon/hammer.png", n.x - 12, n.y - 12 + hit * 6, { center: true, rot: -0.6 - hit * 1.2 }); if (hit > 0.97 && Math.random() < 0.6) puff(n.x - 22, n.y - 2, 4, ["#ffd23f", "#fff"], { speed: 70, life: 0.3, up: 30, glow: true }); }
  } });
  // the other heroes wait by the hall: the ones not unlocked yet are shades
  let k = 0;
  HEROES.forEach((h, i) => { if (i === SAVE.hero) return; const x = 14 * T + k * 34, y = 8 * T + OY + 20 + (k % 2) * 8; k++; const has = SAVE.heroes.includes(h.id);
    list.push({ y: y + 8, fn: () => { shadow(ctx, x, y + 6, 8, 0.25); blit(ctx, h.sprite, x, y + 8 - Math.sin(t * 2 + i) * 0.7, { tint: has ? null : "rgba(30,34,50,0.82)" }); if (!has) drawIcon(ctx, "lock_closed", x, y - 30, 12, "#fff", 0.8); } }); });
  list.push({ y: H.y + 5, fn: () => { drawHeroShadow(ctx); drawHero(ctx); } });
  list.sort((a, b) => a.y - b.y);
  for (const e of list) e.fn();
  drawFx(ctx);
  // soft light: brighter in the middle, the gate glows
  const g = ctx.createRadialGradient(320, 190, 120, 320, 190, 420); g.addColorStop(0, "rgba(255,240,200,0.06)"); g.addColorStop(1, "rgba(10,30,40,0.42)"); ctx.fillStyle = g; ctx.fillRect(0, 0, ZS.W, ZS.H);
  const gg = ctx.createRadialGradient(320, 60, 4, 320, 60, 70); gg.addColorStop(0, "rgba(255,120,40," + (0.28 + 0.08 * Math.sin(t * 5)) + ")"); gg.addColorStop(1, "rgba(255,120,40,0)"); ctx.fillStyle = gg; ctx.fillRect(250, 0, 140, 130);
  // name plates
  const plate = (name, icon, x, y, hot) => { const w = textW(name, 16) + 30; uiPlate(ctx, x - w / 2, y - 22, w, 20, 10); drawIcon(ctx, icon, x - w / 2 + 12, y - 12, 12, hot ? COL.gold : "#e8dcc8"); txt(name, x + 8, y - 20, 16, hot ? COL.gold : "#fff", "center"); };
  for (const s of SPOTS) plate(s.name, s.icon, s.lx, s.ly + (V.spot === s ? Math.sin(t * 6) * 1.5 : 0), V.spot === s);
  plate("The Deep Gate", "skull", 320, 30, true);
  drawIcon(ctx, "arrow_up", 320, 112 + Math.sin(t * 5) * 4, 18, COL.gold, 0.9);
  // coins and records
  uiPlate(ctx, 6, 6, 150, 44);
  uiCoins(ctx, SAVE.coins, 16, 9, 24, "#fff"); txt("Best floor " + SAVE.best + "  ·  Runs " + SAVE.runs, 16, 32, 14, "#e8dcc8");
  const h = HEROES[SAVE.hero], b = BLESSINGS.find((x) => x.id === SAVE.bless) || BLESSINGS[0];
  uiPlate(ctx, 484, 6, 150, 44); txt(h.name, 494, 9, 20, COL.gold); txt(b.id === "none" ? "No wish made" : "Wish: " + b.name, 494, 31, 14, "#e8dcc8");
  if (V.spot && !PANEL.type) { const a = BTN.act; uiButton(ctx, { x: a.x, y: a.y, w: a.w, h: a.h, label: V.spot.name, kind: "main", size: 18 }); if (!IN.touch) { ctx.fillStyle = "#3a2414"; rr(ctx, a.x + 6, a.y + 6, 18, 18, 4); ctx.fill(); ZS.text("E", a.x + 15, a.y + 15, { size: 16, color: "#fff4dc", align: "center", baseline: "middle", shadow: false }); } }
  else if (!PANEL.type) { const hint = SAVE.coins >= 30 && SAVE.runs < 3 ? "Spend your coins at the smith, then walk into the gate" : "Walk into the gate to go down"; const w = textW(hint, 16) + 28; uiPlate(ctx, 320 - w / 2, 330, w, 22, 11); txt(hint, 320, 333, 16, "#fff", "center"); }
  const st = IN.stick;
  if (st.on && !PANEL.type) { ctx.fillStyle = "rgba(255,255,255,0.14)"; ctx.beginPath(); ctx.arc(st.ox, st.oy, 40, 0, TAU); ctx.fill(); const d = Math.hypot(st.x, st.y) || 1, q = Math.min(1, 30 / d); ctx.fillStyle = "rgba(255,255,255,0.45)"; ctx.beginPath(); ctx.arc(st.ox + st.x * q, st.oy + st.y * q, 16, 0, TAU); ctx.fill(); }
  drawPanel(ctx);
  if (V.fade > 0) { ctx.fillStyle = "rgba(6,3,10," + V.fade + ")"; ctx.fillRect(0, 0, ZS.W, ZS.H); }
}
