// roomview.js: how a room looks. The floor, walls and rock are painted once into a picture of the room ("bake":
// the right wall and rock tile for every cell, shadows under walls, banners and pillars, the land's colour), then
// each frame adds doors, spikes and fire jets, torches, the stairs, and last the darkness with its pools of light.

const LANDS = [
  { name: "The Old Cellars", tint: null, dark: "12,7,20" },
  { name: "The Drowned Vaults", tint: "#a9c4e8", dark: "5,10,26" },
  { name: "The Ember Halls", tint: "#f0a892", dark: "22,5,8" },
  { name: "The Deep", tint: "#b8a4dc", dark: "9,4,22" },
];
const landOf = (f) => LANDS[Math.min(LANDS.length - 1, Math.floor((f - 1) / 5))];
const LIGHTS = [];                       // filled while a frame is drawn: { x, y, r, a, warm }
function addLight(x, y, r, a, warm) { if (LIGHTS.length < 90) LIGHTS.push({ x, y, r, a: a == null ? 1 : a, warm: warm || 0 }); }

// which rock tile a cell gets, from which of its sides are open (floor or a wall front)
function roofTile(room, c, r, rng) {
  const g = room.g, rock = (x, y) => x < 0 || y < 0 || x >= GW || y >= GH || g[y][x] === 1;
  const top = (x, y) => rock(x, y) && rock(x, y + 1);        // rock seen from above (not a wall front)
  const o = (dx, dy) => !top(c + dx, r + dy);
  const n = o(0, -1), e = o(1, 0), s = o(0, 1), w = o(-1, 0);
  if (n && w) return "roof_corner_nw"; if (n && e) return "roof_corner_ne"; if (s && w) return "roof_corner_sw"; if (s && e) return "roof_corner_se";
  if (n) return "roof_edge_n"; if (s) return "roof_edge_s"; if (e) return "roof_edge_e"; if (w) return "roof_edge_w";
  if (o(-1, -1)) return "roof_inner_nw"; if (o(1, -1)) return "roof_inner_ne"; if (o(-1, 1)) return "roof_inner_sw"; if (o(1, 1)) return "roof_inner_se";
  const v = rng(); return v < 0.06 ? "roof_holes" : v < 0.14 ? "roof_rubble" : "roof";
}
// every tile a room is painted from (loaded together at the start)
const BAKE_DUNGEON = ["floor", "floor_pebbles", "floor_slabs", "floor_shadow_top", "floor_shadow_top_pebbles", "wall", "wall_left_end", "wall_right_end", "wall_narrow", "wall_banner", "wall_grate", "wall_alcove", "wall_gargoyle", "pillar_top", "pillar_mid", "pillar_base", "roof", "roof_holes", "roof_rubble",
  "roof_edge_n", "roof_edge_e", "roof_edge_s", "roof_edge_w", "roof_corner_nw", "roof_corner_ne", "roof_corner_sw", "roof_corner_se", "roof_inner_nw", "roof_inner_ne", "roof_inner_sw", "roof_inner_se", "rail_h", "grave_mound"];
function bakeRoom(room, f) {
  for (const n of BAKE_DUNGEON) if (!ready("dungeon/" + n + ".png")) return false;
  const cv = document.createElement("canvas"); cv.width = GW * T; cv.height = GH * T;
  const x = cv.getContext("2d"); x.imageSmoothingEnabled = false;
  const rng = seeded(room.seed + 77), g = room.g;
  const put = (n, c, r) => x.drawImage(ZS.img("dungeon/" + n + ".png"), c * T, r * T, T, T);
  const rock = (c, r) => c < 0 || r < 0 || c >= GW || r >= GH || g[r][c] === 1;
  // paved patches
  const slabs = new Set();
  for (let i = 0; i < 3; i++) { const c0 = 2 + Math.floor(rng() * 14), r0 = 3 + Math.floor(rng() * 5), w = 2 + Math.floor(rng() * 3), h = 1 + Math.floor(rng() * 2); for (let r = r0; r < r0 + h; r++) for (let c = c0; c < c0 + w; c++) slabs.add(c + "," + r); }
  for (let r = 0; r < GH; r++) for (let c = 0; c < GW; c++) {
    if (g[r][c]) continue;
    const under = rock(c, r - 1), v = rng();
    put(under ? (v < 0.2 ? "floor_shadow_top_pebbles" : "floor_shadow_top") : slabs.has(c + "," + r) ? "floor_slabs" : v < 0.1 ? "floor_pebbles" : "floor", c, r);
  }
  for (const d of room.decals) put(d.sprite.split("/")[1].replace(".png", ""), d.c, d.r);
  // soft shadows where the floor meets rock
  for (let r = 0; r < GH; r++) for (let c = 0; c < GW; c++) {
    if (g[r][c]) continue;
    const sh = (x0, y0, x1, y1, a) => { const gr = x.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, "rgba(40,10,24," + a + ")"); gr.addColorStop(1, "rgba(40,10,24,0)"); x.fillStyle = gr; x.fillRect(c * T, r * T, T, T); };
    if (rock(c, r - 1)) sh(0, r * T, 0, r * T + 20, 0.4);
    if (rock(c - 1, r)) sh(c * T, 0, c * T + 10, 0, 0.3);
    if (rock(c + 1, r)) sh(c * T + T, 0, c * T + T - 10, 0, 0.3);
    if (rock(c, r + 1)) sh(0, r * T + T, 0, r * T + T - 7, 0.22);
    if (rng() < 0.07) { x.fillStyle = "rgba(90,40,30,0.12)"; x.fillRect(c * T + Math.floor(rng() * 20), r * T + Math.floor(rng() * 20), 6 + Math.floor(rng() * 8), 4 + Math.floor(rng() * 6)); }
  }
  // wall fronts, then the rock on top
  const deco = room.type === "boss" || room.type === "treasure" ? { 5: "wall_banner", 14: "wall_banner" } : room.type === "shrine" ? { 6: "wall_gargoyle", 13: "wall_gargoyle" } : room.type === "shop" ? { 6: "wall_banner", 13: "wall_banner" } : {};
  const pillars = room.type === "boss" ? [2, 17] : rng() < 0.6 ? [5, 14] : [];
  for (let r = 0; r < GH; r++) for (let c = 0; c < GW; c++) {
    if (!g[r][c]) continue;
    if (!rock(c, r + 1)) {
      const l = !rock(c - 1, r), rt = !rock(c + 1, r), v = rng();
      let n = l && rt ? "wall_narrow" : l ? "wall_left_end" : rt ? "wall_right_end" : "wall";
      if (n === "wall" && r === 1) n = deco[c] || (v < 0.07 ? "wall_grate" : v < 0.13 ? "wall_alcove" : v < 0.17 && !deco[5] ? "wall_banner" : "wall");
      put(n, c, r);
    } else put(roofTile(room, c, r, rng), c, r);
  }
  for (const c of pillars) if (rock(c, 1) && !rock(c, 2) && !deco[c] && !room.torches.some((t) => Math.abs(t.x - c * T - 16) < 30)) { put("pillar_top", c, 0); put("pillar_mid", c, 1); put("pillar_base", c, 2); }
  const land = landOf(f);
  if (land.tint) { x.globalCompositeOperation = "multiply"; x.fillStyle = land.tint; x.fillRect(0, 0, cv.width, cv.height); x.globalCompositeOperation = "source-over"; }
  room.bake = cv; return true;
}

// ---- hazards: where a spike or a jet is in its cycle. st 0 = safe, 1 = about to strike, 2 = strikes
function hazState(h, t) {
  if (h.k === "spike") { const p = (t + h.ph) % 3.2; return p < 1.7 ? { st: 0, k: p / 1.7 } : p < 2.3 ? { st: 1, k: (p - 1.7) / 0.6 } : { st: 2, k: (p - 2.3) / 0.9 }; }
  const p = (t + h.ph) % 4.2; return p < 2.5 ? { st: 0, k: p / 2.5 } : p < 3.2 ? { st: 1, k: (p - 2.5) / 0.7 } : { st: 2, k: (p - 3.2) / 1.0 };
}
const JET_DIR = [[1, 0], [0, 1], [-1, 0], [0, -1]];
function drawHazards(ctx, room, t) {
  for (const h of room.haz) {
    const s = hazState(h, t), x = h.c * T, y = h.r * T + OY;
    if (h.k === "spike") {
      const up = s.st === 2 ? 1 : s.st === 1 ? 0.45 : 0.12;
      ctx.fillStyle = "rgba(30,14,20,0.55)"; ctx.fillRect(x + 3, y + 3, T - 6, T - 6);
      blit(ctx, "dungeon/spike_trap.png", x + 16 + (s.st === 1 ? Math.sin(t * 60) : 0), y + 16, { center: true, alpha: 0.3 + up * 0.7 });
      if (s.st === 2) { ctx.fillStyle = "rgba(255,255,255," + (0.35 * (1 - s.k)) + ")"; ctx.fillRect(x + 4, y + 4, T - 8, T - 8); }
      if (s.st === 1) { ctx.strokeStyle = "rgba(255,90,60," + (0.5 + 0.4 * Math.sin(t * 30)) + ")"; ctx.lineWidth = 2; ctx.strokeRect(x + 3, y + 3, T - 6, T - 6); }
    } else {
      const [dx, dy] = JET_DIR[h.dir], cx = x + 16, cy = y + 16;
      ctx.fillStyle = "#241620"; rr(ctx, x + 5, y + 5, 22, 22, 4); ctx.fill();
      ctx.fillStyle = "#5a4a58"; rr(ctx, x + 7, y + 7, 18, 18, 3); ctx.fill();
      ctx.fillStyle = s.st ? "#ff8a3c" : "#1a0f14"; ctx.fillRect(cx - 5 + dx * 4, cy - 5 + dy * 4, 10, 10);
      if (s.st === 1) { ctx.fillStyle = "rgba(255,90,40," + (0.12 + 0.1 * Math.sin(t * 40)) + ")"; ctx.fillRect(cx + (dx > 0 ? 12 : dx < 0 ? -12 - 96 : -11), cy + (dy > 0 ? 12 : dy < 0 ? -12 - 96 : -11), dx ? 96 : 22, dy ? 96 : 22); }
      if (s.st === 2) {
        for (let i = 0; i < 14; i++) {
          const k = ((t * 3.2 + i / 14) % 1), d = 14 + k * 92, wob = Math.sin(t * 25 + i * 2.3) * (3 + k * 5), sz = 10 - k * 6;
          ctx.fillStyle = k < 0.3 ? "#fff3b0" : k < 0.65 ? "#ffb13b" : "#e8552a";
          ctx.fillRect(Math.round(cx + dx * d + dy * wob - sz / 2), Math.round(cy + dy * d + dx * wob - sz / 2), sz, sz);
        }
        addLight(cx + dx * 60, cy + dy * 60, 80, 0.8, 0.5);
      }
    }
  }
}

// ---- doors and the stairs
function drawDoors(ctx, room) {
  const k = room.gate == null ? 1 : room.gate;            // 1 = shut, 0 = open
  if (room.doors.n >= 0) {
    const s = k > 0.6 ? "door_wide_closed" : k > 0.2 ? "door_wide_ajar" : "doorway_wide";
    blit(ctx, "dungeon/" + s + "_left.png", 9 * T + 16, T + OY + 16, { center: true });
    blit(ctx, "dungeon/" + s + "_right.png", 10 * T + 16, T + OY + 16, { center: true });
    if (k <= 0.2) { const gr = ctx.createLinearGradient(0, T + OY, 0, T + OY + 30); gr.addColorStop(0, "rgba(8,4,14,0.95)"); gr.addColorStop(1, "rgba(8,4,14,0)"); ctx.fillStyle = gr; ctx.fillRect(9 * T + 6, T + OY + 6, 52, 22); }
  }
  const bars = (x, y, w, h, vert) => {
    if (k <= 0.02) return;
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    const off = vert ? -(1 - k) * h : 0, offx = vert ? 0 : -(1 - k) * w;
    ctx.fillStyle = "rgba(10,6,14,0.5)"; ctx.fillRect(x + offx, y + off, w, h);
    for (let i = 4; i < (vert ? w : h); i += 9) { ctx.fillStyle = "#2a2430"; ctx.fillRect(vert ? x + i : x + offx, vert ? y + off : y + i, vert ? 5 : w, vert ? h : 5); ctx.fillStyle = "#8d93a6"; ctx.fillRect(vert ? x + i + 1 : x + offx, vert ? y + off : y + i + 1, vert ? 2 : w, vert ? h : 2); }
    ctx.fillStyle = "#2a2430"; if (vert) { ctx.fillRect(x, y + off + 6, w, 4); ctx.fillRect(x, y + off + h - 10, w, 4); } else { ctx.fillRect(x + offx + 6, y, 4, h); ctx.fillRect(x + offx + w - 10, y, 4, h); }
    ctx.restore();
  };
  if (room.doors.s >= 0) bars(9 * T, 10 * T + OY, 64, 30, true);
  if (room.doors.w >= 0) bars(2, 5 * T + OY, 28, 64, false);
  if (room.doors.e >= 0) bars(19 * T + 2, 5 * T + OY, 28, 64, false);
}
// a gold arrow bobs at every open door that leads to a room not yet seen from inside
const DOOR_ARROW = { n: [320, 66, 0, -1, "arrow_up"], s: [320, 292, 0, 1, "arrow_down"], w: [46, 180, -1, 0, "arrow_left"], e: [594, 180, 1, 0, "arrow_right"] };
function drawDoorArrows(ctx, room, t) {
  if (room.locked || room.gate > 0.1) return;
  for (const k in DOOR_ARROW) {
    const to = room.doors[k]; if (to < 0 || FL.rooms[to].visited) continue;
    const [x, y, dx, dy, icon] = DOOR_ARROW[k], b = Math.sin(t * 5) * 3;
    drawIcon(ctx, icon, x + dx * b, y + dy * b, 20, COL.gold, 0.65 + 0.3 * Math.sin(t * 5));
  }
}
const STAIRS = { x: 320, y: 5 * T + OY + 20 };
function drawStairs(ctx, room, t) {
  if (!room.stairs) return;
  const k = clamp(room.stairsT || 0, 0, 1), x = 9 * T, y = 5 * T + OY;
  ctx.save(); ctx.globalAlpha = k;
  ctx.fillStyle = "#3a2a34"; rr(ctx, x - 6, y - 6, 76, 62, 5); ctx.fill();
  ctx.fillStyle = "#0c0612"; ctx.fillRect(x - 2, y - 2, 68, 54);
  blit(ctx, "dungeon/stairs_left.png", x + 16, y + 34, { center: true }); blit(ctx, "dungeon/stairs_right.png", x + 48, y + 34, { center: true });
  blit(ctx, "dungeon/stairs_left.png", x + 16, y + 8, { center: true, alpha: 0.45 }); blit(ctx, "dungeon/stairs_right.png", x + 48, y + 8, { center: true, alpha: 0.45 });
  const gr = ctx.createLinearGradient(0, y - 2, 0, y + 40); gr.addColorStop(0, "rgba(12,6,18,1)"); gr.addColorStop(1, "rgba(12,6,18,0)"); ctx.fillStyle = gr; ctx.fillRect(x - 2, y - 2, 68, 44);
  ctx.strokeStyle = "rgba(255,210,63," + (0.45 + 0.3 * Math.sin(t * 4)) + ")"; ctx.lineWidth = 2; rr(ctx, x - 6, y - 6, 76, 62, 5); ctx.stroke();
  drawIcon(ctx, "arrow_down", x + 32, y - 22 + Math.sin(t * 5) * 3, 18, COL.gold);
  ctx.restore();
  addLight(x + 32, y + 24, 70, 0.7 * k, 0.25);
}

// ---- torches: a bracket on the wall and a flame of a few flickering squares
function drawTorches(ctx, room, t) {
  for (const tc of room.torches) {
    const f = Math.sin(t * 11 + tc.ph) * 0.5 + Math.sin(t * 17.3 + tc.ph * 2) * 0.5, x = tc.x, y = tc.y;
    ctx.fillStyle = "#2a1c22"; ctx.fillRect(x - 2, y + 2, 4, 9); ctx.fillRect(x - 4, y + 1, 8, 3);
    ctx.fillStyle = "#e8552a"; ctx.fillRect(x - 4, y - 7 - Math.round(f), 8, 8 + Math.round(f));
    ctx.fillStyle = "#ffb13b"; ctx.fillRect(x - 3, y - 5 - Math.round(f * 1.5), 6, 6);
    ctx.fillStyle = "#fff3b0"; ctx.fillRect(x - 1, y - 3, 3, 4);
    ctx.fillStyle = "#e8552a"; ctx.fillRect(x - 1 + Math.round(f * 2), y - 11 - Math.round(f * 2), 2, 3);
    addLight(x, y + 18, 86 + f * 5, 0.9, 0.6);
    if (Math.random() < 0.03) FX.parts.push({ x: x + rnd(-2, 2), y: y - 8, vx: rnd(-6, 6), vy: rnd(-26, -12), t: 0, max: rnd(0.5, 1), col: "#ffb13b", size: 2, g: -10, glow: true });
  }
}

// ---- darkness with holes of light, then a warm glow where fire burns
let LIGHT_CV = null;
function drawLighting(ctx, f, amount) {
  if (!LIGHT_CV) { LIGHT_CV = document.createElement("canvas"); LIGHT_CV.width = ZS.W; LIGHT_CV.height = ZS.H; }
  const x = LIGHT_CV.getContext("2d"), land = landOf(f);
  x.globalCompositeOperation = "source-over"; x.clearRect(0, 0, ZS.W, ZS.H);
  x.fillStyle = "rgba(" + land.dark + "," + amount + ")"; x.fillRect(0, 0, ZS.W, ZS.H);
  x.globalCompositeOperation = "destination-out";
  for (const l of LIGHTS) {
    const gr = x.createRadialGradient(l.x, l.y, l.r * 0.15, l.x, l.y, l.r);
    gr.addColorStop(0, "rgba(0,0,0," + l.a + ")"); gr.addColorStop(1, "rgba(0,0,0,0)");
    x.fillStyle = gr; x.fillRect(l.x - l.r, l.y - l.r, l.r * 2, l.r * 2);
  }
  ctx.drawImage(LIGHT_CV, 0, 0);
  ctx.save(); ctx.globalCompositeOperation = "lighter";
  for (const l of LIGHTS) {
    if (!l.warm) continue;
    const gr = ctx.createRadialGradient(l.x, l.y, 2, l.x, l.y, l.r * 0.8);
    gr.addColorStop(0, "rgba(255,140,50," + (0.2 * l.warm) + ")"); gr.addColorStop(1, "rgba(255,120,40,0)");
    ctx.fillStyle = gr; ctx.fillRect(l.x - l.r, l.y - l.r, l.r * 2, l.r * 2);
  }
  ctx.restore();
  // the far corners stay darkest
  const v = ctx.createRadialGradient(ZS.W / 2, ZS.H / 2, 170, ZS.W / 2, ZS.H / 2, 400);
  v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(4,2,10,0.55)");
  ctx.fillStyle = v; ctx.fillRect(0, 0, ZS.W, ZS.H);
  LIGHTS.length = 0;
}
