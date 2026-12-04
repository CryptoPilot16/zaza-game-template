// map.js: the level map. A winding path of level buttons climbs through the four lands (the ground, the trees and the
// path are painted once into one tall off-screen canvas). Drag to scroll, tap a level to open its card; arrows and
// Space work too. Finished levels show their stars, the next one pulses, the rest wear a lock.

const MAP = { bg: null, h: 0, step: 82, first: 150, scroll: 0, vel: 0, drag: false, dragY: 0, dragScroll: 0, sel: 0, goTo: null, t: 0, nudge: -1, nudgeT: 0,
  play: { x: 126, y: 592, w: 108, h: 40 }, top: { x: 328, y: 612, r: 20 }, note: null };

const nodeX = (i) => 180 + Math.sin(i * 0.82 + 0.4) * 96 + Math.sin(i * 2.1) * 12;
const nodeY = (i) => MAP.first + i * MAP.step;                 // height above the bottom of the map
const landStart = (k) => (k <= 0 ? 0 : MAP.first + (k * 10 - 0.5) * MAP.step);
const screenY = (wy) => ZS.H - (wy - MAP.scroll);
function pathX(wy) { // where the path is at a height (between two level buttons)
  const f = clamp((wy - MAP.first) / MAP.step, 0, LEVELS.length - 1), i = Math.floor(f), k = easeInOut(f - i);
  return lerp(nodeX(i), nodeX(Math.min(LEVELS.length - 1, i + 1)), k);
}

function buildMap() {
  const n = LEVELS.length, W = ZS.W;
  MAP.h = Math.max(ZS.H, MAP.first + (n - 1) * MAP.step + 240);
  const cv = mkCanvas(W, MAP.h), g = cv.getContext("2d"), H = MAP.h, rnd = seeded(11);
  const lands = Math.min(LANDS.length, Math.ceil(n / 10));
  // the ground of each land, blending into the next
  for (let k = 0; k < lands; k++) {
    const y0 = landStart(k), y1 = k === lands - 1 ? H : landStart(k + 1), land = LANDS[k];
    g.fillStyle = land.map[0]; g.fillRect(0, H - y1, W, y1 - y0);
    if (k > 0) { const gr = g.createLinearGradient(0, H - y0 - 60, 0, H - y0 + 60); gr.addColorStop(0, land.map[0]); gr.addColorStop(1, LANDS[k - 1].map[0]); g.fillStyle = gr; g.fillRect(0, H - y0 - 60, W, 120); }
  }
  for (let k = 0; k < lands; k++) { // patches of a second shade
    const y0 = landStart(k), y1 = k === lands - 1 ? H : landStart(k + 1), land = LANDS[k];
    g.fillStyle = land.map[1];
    for (let i = 0; i < 46; i++) { const x = rnd() * W, wy = y0 + 40 + rnd() * (y1 - y0 - 80); g.globalAlpha = 0.5; g.beginPath(); g.ellipse(x, H - wy, 24 + rnd() * 40, 10 + rnd() * 14, 0, 0, Math.PI * 2); g.fill(); }
    g.globalAlpha = 1;
  }
  // the path: a dark edge, the sand, and a row of pale stones along the middle
  for (const [w, shade] of [[30, 0], [22, 1]]) {
    for (let wy = MAP.first - 70; wy < nodeY(n - 1) + 6; wy += 6) {
      const k = clamp(Math.floor((wy - landStart(1) + 10 * MAP.step) / (10 * MAP.step)), 0, lands - 1), land = LANDS[k];
      g.strokeStyle = shade ? land.path : mix(land.map[1], "#000000", 0.4); g.lineWidth = w; g.lineCap = "round";
      g.beginPath(); g.moveTo(pathX(wy), H - wy); g.lineTo(pathX(wy + 7), H - wy - 7); g.stroke();
    }
  }
  g.fillStyle = "rgba(255,255,255,0.4)";
  for (let wy = MAP.first - 60; wy < nodeY(n - 1); wy += 16) { g.beginPath(); g.ellipse(pathX(wy), H - wy, 3.4, 2.4, 0, 0, Math.PI * 2); g.fill(); }
  // trees and small things, never on the path
  for (let k = 0; k < lands; k++) {
    const y0 = landStart(k), y1 = k === lands - 1 ? H : landStart(k + 1), land = LANDS[k], spots = [];
    for (let i = 0; i < 120; i++) { const x = 10 + rnd() * (W - 20), wy = y0 + 30 + rnd() * (y1 - y0 - 40); if (Math.abs(x - pathX(wy)) > 58 && Math.abs(x - pathX(wy + 40)) > 50) spots.push([x, wy, rnd()]); }
    spots.sort((a, b) => b[1] - a[1]);
    for (const [x, wy, q] of spots) {
      const y = H - wy;
      if (q < 0.5) treeShape(g, land.deco, x, y, 30 + q * 36, land.tree, land.trunk);
      else if (q < 0.7) { g.fillStyle = "rgba(0,0,0,0.15)"; g.beginPath(); g.ellipse(x, y + 2, 12, 4, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = land.deco === "snow" ? "#c8dcec" : "#9aa0ae"; g.beginPath(); g.arc(x, y - 3, 8, Math.PI, 0); g.lineTo(x + 10, y + 2); g.lineTo(x - 10, y + 2); g.closePath(); g.fill(); g.fillStyle = "rgba(255,255,255,0.35)"; g.beginPath(); g.arc(x - 3, y - 5, 3, 0, Math.PI * 2); g.fill(); }
      else if (q < 0.85) { g.fillStyle = mix(land.tree[1], "#000000", 0.1); g.beginPath(); g.arc(x, y, 11, Math.PI, 0); g.fill(); g.fillStyle = land.tree[0]; g.beginPath(); g.arc(x - 3, y - 2, 7, Math.PI, 0); g.fill(); }
      else { // a little jewel poking out of the ground: this is Glintwood, after all
        const j = JEWELS[Math.floor(q * 100) % JEWELS.length];
        g.fillStyle = "rgba(0,0,0,0.18)"; g.beginPath(); g.ellipse(x, y + 1, 8, 3, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = j.dark; g.beginPath(); g.moveTo(x - 6, y); g.lineTo(x - 2, y - 13); g.lineTo(x + 5, y - 9); g.lineTo(x + 6, y); g.closePath(); g.fill();
        g.fillStyle = j.base; g.beginPath(); g.moveTo(x - 6, y); g.lineTo(x - 2, y - 13); g.lineTo(x + 1, y); g.closePath(); g.fill();
        g.fillStyle = j.light; g.beginPath(); g.moveTo(x - 4, y - 2); g.lineTo(x - 2, y - 10); g.lineTo(x - 1, y - 2); g.closePath(); g.fill();
      }
    }
  }
  MAP.bg = cv;
}

function openMap() {
  if (!MAP.bg) buildMap();
  G.screen = "map"; G.card = null; G.fade = 1;
  MAP.sel = clamp(SAVE.reached, 0, LEVELS.length - 1);
  if (G.li != null && G.wasLevel) MAP.sel = clamp(G.li, 0, LEVELS.length - 1);
  MAP.scroll = clamp(nodeY(MAP.sel) - 300, 0, MAP.h - ZS.H); MAP.vel = 0; MAP.drag = false; MAP.t = 0;
  if (G.wasLevel && SAVE.reached > G.li) { MAP.goTo = clamp(nodeY(SAVE.reached) - 300, 0, MAP.h - ZS.H); MAP.sel = SAVE.reached; } else MAP.goTo = null;
  if (!SAVE.seenMap) { SAVE.seenMap = true; MAP.note = { text: "Tap a level to play. Drag to look around.", t: 0 }; }
}
function mapNote(text) { MAP.note = { text, t: 0 }; }
function pickLevel(i) {
  if (i > SAVE.reached) { MAP.nudge = i; MAP.nudgeT = 0.4; fxSnd("hurt", 0.07); mapNote("Finish level " + (SAVE.reached + 1) + " first."); return; }
  MAP.sel = i; fxSnd("click", 0.15); openCard("level", { i });
}

function updateMap(dt) {
  const P = ZS.pointer, max = MAP.h - ZS.H;
  MAP.t += dt; if (MAP.nudgeT > 0) MAP.nudgeT -= dt;
  if (MAP.note) { MAP.note.t += dt; if (MAP.note.t > 3.5) MAP.note = null; }
  if (G.card) return;
  // keys: the arrows walk along the path, Space or Enter opens the level
  const step = (ZS.pressed("up") || ZS.pressed("right") ? 1 : 0) - (ZS.pressed("down") || ZS.pressed("left") ? 1 : 0);
  if (step) { MAP.sel = clamp(MAP.sel + step, 0, Math.min(LEVELS.length - 1, SAVE.reached)); MAP.goTo = clamp(nodeY(MAP.sel) - 300, 0, max); fxSnd("click", 0.1); }
  if (pressKey()) { pickLevel(MAP.sel); return; }
  // taps on the bars
  if (tapped(MAP.play)) { IN.used = true; pickLevel(clamp(SAVE.reached, 0, LEVELS.length - 1)); return; }
  if (tappedRound(MAP.top) || ZS.pressed("t")) { IN.used = true; fxSnd("click", 0.15); openCard("scores"); return; }
  // drag to scroll, with a little glide after the finger lifts
  if (IN.pressed && P.y > 60 && P.y < 580) { MAP.drag = true; MAP.dragY = P.y; MAP.dragScroll = MAP.scroll; MAP.vel = 0; MAP.goTo = null; }
  if (MAP.drag && P.down) { const want = MAP.dragScroll + (P.y - MAP.dragY); MAP.vel = (want - MAP.scroll) / Math.max(dt, 0.001); MAP.scroll = want; }
  if (IN.released && MAP.drag) {
    MAP.drag = false;
    if (IN.tap) { // a tap, not a drag: was it on a level?
      MAP.vel = 0;
      for (let i = 0; i < LEVELS.length; i++) if (Math.hypot(P.x - nodeX(i), P.y - screenY(nodeY(i))) < 30) { pickLevel(i); break; }
    }
  }
  if (!MAP.drag) {
    if (MAP.goTo != null) { MAP.scroll += (MAP.goTo - MAP.scroll) * Math.min(1, dt * 5); if (Math.abs(MAP.goTo - MAP.scroll) < 1) MAP.goTo = null; }
    else { MAP.scroll += MAP.vel * dt; MAP.vel *= Math.pow(0.02, dt); if (Math.abs(MAP.vel) < 4) MAP.vel = 0; }
  }
  MAP.scroll = clamp(MAP.scroll, 0, max);
}

function drawMap(ctx) {
  if (!MAP.bg) buildMap();
  const t = ZS.t, W = ZS.W, H = ZS.H, top = Math.round(MAP.h - MAP.scroll - H);
  ctx.drawImage(MAP.bg, 0, top, W, H, 0, 0, W, H);
  // a sign where each land begins
  for (let k = 0; k < LANDS.length; k++) {
    const sy = screenY(landStart(k) + (k ? 6 : 128)); if (sy < -40 || sy > H + 40 || k * 10 >= LEVELS.length) continue;
    const sx = pathX(landStart(k) + (k ? 6 : 128)) > 180 ? 86 : 274;
    ctx.fillStyle = WOOD.edge; ctx.fillRect(sx - 3, sy, 6, 30);
    uiPanel(ctx, sx - 70, sy - 22, 140, 32, { r: 8 });
    fitText(LANDS[k].name, sx, sy - 7, 124, { size: 20, align: "center", baseline: "middle", color: "#ffd23f" });
  }
  // the level buttons
  const cur = clamp(SAVE.reached, 0, LEVELS.length - 1);
  for (let i = 0; i < LEVELS.length; i++) {
    const y = screenY(nodeY(i)); if (y < -50 || y > H + 50) continue;
    let x = nodeX(i); const st = SAVE.stars[i] || 0, open = i <= SAVE.reached, isCur = i === cur && st === 0;
    if (MAP.nudge === i && MAP.nudgeT > 0) x += Math.sin(MAP.nudgeT * 40) * 3;
    ctx.fillStyle = "rgba(0,0,0,0.3)"; ctx.beginPath(); ctx.ellipse(x, y + 16, 24, 9, 0, 0, Math.PI * 2); ctx.fill();
    if (isCur) { const q = (t * 1.2) % 1; ctx.strokeStyle = "rgba(255,255,255," + (1 - q).toFixed(3) + ")"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 24 + q * 16, 0, Math.PI * 2); ctx.stroke(); }
    const r = isCur ? 25 + Math.sin(t * 5) * 1.5 : 22;
    ctx.fillStyle = WOOD.edge; ctx.beginPath(); ctx.arc(x, y + 3, r, 0, Math.PI * 2); ctx.fill(); // the button's side
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    const g = ctx.createLinearGradient(0, y - r, 0, y + r);
    if (!open) { g.addColorStop(0, "#8a8490"); g.addColorStop(1, "#4a4654"); }
    else if (st > 0) { g.addColorStop(0, "#ffe680"); g.addColorStop(1, "#e0860c"); }
    else { g.addColorStop(0, "#fff0b0"); g.addColorStop(1, "#ffa82e"); }
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r - 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = open ? (st > 0 ? "#a8600a" : "#d07a10") : "#3a3644"; ctx.beginPath(); ctx.arc(x, y, r - 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.25)"; ctx.beginPath(); ctx.ellipse(x - r * 0.25, y - r * 0.45, r * 0.4, r * 0.18, -0.5, 0, Math.PI * 2); ctx.fill();
    if (open) ZS.text(String(i + 1), x, y - 1, { size: 24, align: "center", baseline: "middle" });
    else put(ctx, ART.lock, x, y, 24);
    if (st > 0) uiStars(ctx, x, y + 30, 17, st, null, 16);
    if (MAP.sel === i && G.keys) { ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, r + 5, 0, Math.PI * 2); ctx.stroke(); }
    if (isCur) put(ctx, ART.acorn, x, y - 38 + Math.sin(t * 4) * 3, 28); // the golden acorn marks where you are
  }
  drawMotes(ctx, LANDS[LEVELS[clamp(Math.round((MAP.scroll + 300 - MAP.first) / MAP.step), 0, LEVELS.length - 1)].land]);
  // the top bar: the name, the stars, how far the next booster is
  uiPanel(ctx, 4, 4, 352, 54, { nails: true });
  ZS.text("Glintwood", 18, 9, { size: 30, color: "#ffd23f" });
  const total = totalStars(), need = STARS_PER_GIFT - (total % STARS_PER_GIFT);
  ZS.text(total + "/" + LEVELS.length * 3, 342, 9, { size: 24, align: "right" });
  put(ctx, ART.star, 342 - textWidth(total + "/" + LEVELS.length * 3, 24) - 15, 23, 24);
  ZS.text("Next booster in " + need + (need === 1 ? " star" : " stars"), 342, 36, { size: 15, align: "right", color: "#f6e2b0" });
  ZS.text(LANDS[LEVELS[cur].land].name, 20, 37, { size: 15, color: "#f6e2b0" });
  // the bottom bar: the boosters you own, Play, the score board
  uiPanel(ctx, 4, 584, 352, 54, { nails: false });
  BOOSTERS.forEach((b, i) => { const bx = 26 + i * 34; put(ctx, boosterIcon(b.key), bx, 607, 24); ZS.text(String(SAVE.boost[b.key] || 0), bx + 6, 613, { size: 17, color: "#ffffff" }); });
  uiButton(ctx, Object.assign({ label: "Play " + (cur + 1), kind: "main", size: 22 }, MAP.play), false);
  uiRound(ctx, MAP.top, { icon: ART.trophy });
  ZS.text("Top", MAP.top.x - 26, 603, { size: 15, align: "right", color: "#f6e2b0" });
  if (MAP.note) { const a = MAP.note.t > 3 ? (3.5 - MAP.note.t) * 2 : 1; ctx.globalAlpha = clamp(a, 0, 1); uiStrip(ctx, 20, 550, 320, 26); fitText(MAP.note.text, 180, 562, 300, { size: 17, align: "center", baseline: "middle" }); ctx.globalAlpha = 1; }
}
