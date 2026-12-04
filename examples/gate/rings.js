// rings.js: how the player builds. Tap an empty pad and a ring of the five towers opens round it; tap a tower
// and its ring offers the upgrade (or the two specialisations), the targeting choice and selling. The first tap
// on a button shows what it does (with the reach drawn on the map), the second tap does it. Keys: arrows move
// a cursor from pad to pad, Space opens the ring, arrows pick a button, Space presses it, 1-5 pick a tower.

const RING = { pad: null, sel: -1, t: 0, cx: 0, cy: 0, btns: [], cur: 0, life: 0, shake: 0, armed: false };

function openRing(pad, byKeys) {
  RING.pad = pad; RING.sel = byKeys ? 0 : -1; RING.t = 0; RING.life = 0; RING.shake = 0; RING.armed = false;
  RING.cx = clamp(pad.x, 64, W - 64); RING.cy = clamp(pad.y, 74, 252);
  RING.cur = pad.i; B.aim = -1;
  layoutRing(); snd("click", 0.15);
}
function closeRing() { RING.pad = null; RING.sel = -1; }
// works out the ring's buttons for the pad it is on
function layoutRing() {
  const pad = RING.pad, t = pad.tower, list = [];
  const at = (deg, o) => { const a = deg * Math.PI / 180; list.push(Object.assign({ x: RING.cx + Math.cos(a) * 46, y: RING.cy + Math.sin(a) * 46 }, o)); };
  if (!t) TOWERS.forEach((def, i) => at(-90 + i * 72, { kind: "build", i, cost: buildCost(def) }));
  else {
    const step = nextStep(t);
    if (step && step.specs) { at(-140, { kind: "spec", i: 0, cost: step.specs[0] }); at(-40, { kind: "spec", i: 1, cost: step.specs[1] }); at(40, { kind: "mode" }); at(140, { kind: "sell", cost: sellValue(t) }); }
    else if (step) { at(-90, { kind: "up", cost: step.cost }); at(30, { kind: "mode" }); at(150, { kind: "sell", cost: sellValue(t) }); }
    else { at(-30, { kind: "mode" }); at(-150, { kind: "sell", cost: sellValue(t) }); }
  }
  RING.btns = list;
}
// press a ring button: the first press picks it, the second does it (targeting changes at once)
function ringPress(i) {
  const b = RING.btns[i], pad = RING.pad, t = pad && pad.tower;
  if (!b) return;
  if (b.kind === "mode") { t.mode = (t.mode + 1) % TARGETING.length; RING.sel = i; snd("click", 0.2); return; }
  if (RING.sel !== i) { RING.sel = i; RING.armed = false; snd("click", 0.15); return; }
  if (b.kind === "sell") { // selling always asks twice, and the playtest bots never sell
    if (!RING.armed) { RING.armed = true; snd("click", 0.15); return; }
    if (!ZS.bot) sellTower(t);
    closeRing(); return;
  }
  if (B.gold < b.cost) { RING.shake = 0.3; snd("hurt", 0.12, 0.2); hint("Not enough gold yet.", 2); return; }
  if (b.kind === "build") { if (buildTower(pad, b.i)) { closeRing(); if (B.wave === 0 && B.towers.length === 1 && !ZS.bot) hint("Good. Build more, then tap the arrow to call the first wave.", 6); } }
  else if (upgradeTower(t, b.kind === "spec" ? b.i : undefined)) closeRing();
}
function padAtPoint(x, y) {
  let best = null, bd = 19;
  for (const p of B.map.pad) { const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = p; } }
  return best;
}
// the cursor jumps to the nearest pad in a direction
function moveCursor(dx, dy) {
  const pads = B.map.pad, from = pads[RING.cur] || pads[0]; let best = -1, bv = 1e9;
  pads.forEach((p, i) => {
    const ax = p.x - from.x, ay = p.y - from.y, along = ax * dx + ay * dy, side = Math.abs(ax * dy - ay * dx);
    if (along < 8) return;
    const v = along + side * 2.2;
    if (v < bv) { bv = v; best = i; }
  });
  if (best >= 0) RING.cur = best;
}
// taps and keys for the pads and the ring. Returns true when it used the input.
function ringInput(dt) {
  const P = ZS.pointer;
  RING.t = Math.min(1, RING.t + dt * 7); RING.shake = Math.max(0, RING.shake - dt);
  if (RING.pad) {
    RING.life += dt;
    if (ZS.bot && RING.life > 1.3) { closeRing(); return false; }
    for (let i = 0; i < RING.btns.length; i++) { const b = RING.btns[i]; if (tapped({ x: b.x - 21, y: b.y - 21, w: 42, h: 46 })) { ringPress(i); return true; } }
    const n = RING.btns.length;
    if (ZS.pressed("left") || ZS.pressed("up")) { RING.sel = (Math.max(0, RING.sel) + n - 1) % n; RING.armed = false; IN.keys = true; snd("click", 0.1); return true; }
    if (ZS.pressed("right") || ZS.pressed("down")) { RING.sel = (RING.sel + 1) % n; RING.armed = false; IN.keys = true; snd("click", 0.1); return true; }
    if (keyGo()) { IN.keys = true; if (RING.sel < 0) RING.sel = 0; else ringPress(RING.sel); return true; } // with keys a button is already picked
    if (!RING.pad.tower) for (let i = 0; i < TOWERS.length; i++) if (ZS.pressed(TOWERS[i].key)) { ringPress(i); return true; }
    if (ZS.pressed("t") && RING.pad.tower) { const k = RING.btns.findIndex((b) => b.kind === "mode"); if (k >= 0) ringPress(k); return true; }
    if (keyBack() || ZS.pressed("b")) { closeRing(); return true; }
    if (IN.tap && !IN.used) { // a tap off the ring closes it, or moves it to another pad
      const p = padAtPoint(P.x, P.y); IN.used = true;
      if (p && p !== RING.pad) openRing(p); else closeRing();
      return true;
    }
    return false;
  }
  if (IN.tap && !IN.used) { const p = padAtPoint(P.x, P.y); if (p) { IN.used = true; openRing(p); return true; } }
  const mv = ZS.pressed("left") ? [-1, 0] : ZS.pressed("right") ? [1, 0] : ZS.pressed("up") ? [0, -1] : ZS.pressed("down") ? [0, 1] : null;
  if (mv) { IN.keys = true; moveCursor(mv[0], mv[1]); return true; }
  if (ZS.pressed(" ")) { IN.keys = true; const p = B.map.pad[RING.cur]; if (p) openRing(p, true); return true; }
  for (let i = 0; i < TOWERS.length; i++) if (ZS.pressed(TOWERS[i].key)) { const p = B.map.pad[RING.cur]; if (p && !p.tower) { IN.keys = true; openRing(p, true); RING.sel = i; } return true; }
  return false;
}

// ---- drawing
function drawRange(ctx, x, y, r, color, dash) {
  ctx.fillStyle = color.replace("A", "0.10"); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.strokeStyle = color.replace("A", "0.9"); ctx.lineWidth = 1.5;
  if (dash) { ctx.setLineDash([5, 4]); ctx.lineDashOffset = -ZS.t * 14; }
  ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0;
}
// the reach circles of the open ring go under the towers and enemies
function drawRingUnder(ctx) {
  const pad = RING.pad; if (!pad) return;
  const t = pad.tower, b = RING.btns[RING.sel];
  if (t) {
    drawRange(ctx, t.x, t.y, t.st.range, "rgba(255,255,255,A)");
    const nxt = b && b.kind === "up" ? t.def.tiers[t.tier + 1] : b && b.kind === "spec" ? t.def.specs[b.i] : null;
    if (nxt && nxt.range !== t.def.tiers[t.tier].range) drawRange(ctx, t.x, t.y, nxt.range * (1 + perk("sights")), "rgba(255,210,63,A)", true);
  } else if (b && b.kind === "build") drawRange(ctx, pad.x, pad.y, TOWERS[b.i].tiers[0].range * (1 + perk("sights")), "rgba(255,255,255,A)", true);
}
function priceTag(ctx, x, y, cost, ok, plus) {
  const s = (plus ? "+" : "") + cost, w = textW(s, 13) + 17;
  ctx.fillStyle = "rgba(20,12,6,0.88)"; rr(ctx, x - w / 2, y - 7, w, 14, 7); ctx.fill();
  uiCoin(x - w / 2 + 7, y, 9);
  ZS.text(s, x - w / 2 + 13, y, { size: 13, baseline: "middle", color: plus ? COL.green : ok ? COL.white : COL.red, shadow: false });
}
function drawRing(ctx) {
  const pad = RING.pad;
  if (!pad) { // the keyboard cursor
    if (IN.keys && B.map.pad[RING.cur] && !B.over) { const p = B.map.pad[RING.cur], q = 15 + Math.sin(ZS.t * 6); ctx.strokeStyle = COL.gold; ctx.lineWidth = 2; for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { ctx.beginPath(); ctx.moveTo(p.x + sx * q, p.y + sy * (q - 6)); ctx.lineTo(p.x + sx * q, p.y + sy * q); ctx.lineTo(p.x + sx * (q - 6), p.y + sy * q); ctx.stroke(); } }
    return;
  }
  const t = pad.tower, k = 1 - Math.pow(1 - RING.t, 3);
  ctx.strokeStyle = "rgba(255,255,255,0.35)"; ctx.lineWidth = 12 * k; ctx.beginPath(); ctx.arc(RING.cx, RING.cy, 46 * k, 0, TAU); ctx.stroke();
  ctx.strokeStyle = "rgba(40,24,10,0.55)"; ctx.lineWidth = 9 * k; ctx.beginPath(); ctx.arc(RING.cx, RING.cy, 46 * k, 0, TAU); ctx.stroke();
  RING.btns.forEach((b, i) => {
    const sel = RING.sel === i, ok = b.kind === "mode" || b.kind === "sell" || B.gold >= b.cost;
    const sx = sel && RING.shake > 0 ? Math.sin(ZS.t * 60) * 3 : 0;
    const x = lerp(RING.cx, b.x, k) + sx, y = lerp(RING.cy, b.y, k), down = heldOn({ x: b.x - 21, y: b.y - 21, w: 42, h: 46 }) ? 2 : 0;
    if (sel) { ctx.fillStyle = "rgba(255,210,63," + (0.55 + 0.25 * Math.sin(ZS.t * 7)).toFixed(3) + ")"; ctx.beginPath(); ctx.arc(x, y, 24 * k, 0, TAU); ctx.fill(); }
    if (!ZS.sprite("ui/button_round_" + (b.kind === "sell" ? "grey" : b.kind === "mode" ? "blue" : ok ? "beige" : "brown") + ".png", x, y + 1 + down, { scale: 1.14 * k })) { ctx.fillStyle = "#c9b48a"; ctx.beginPath(); ctx.arc(x, y, 20 * k, 0, TAU); ctx.fill(); }
    const iy = y - 1 + down;
    ctx.globalAlpha = ok ? 1 : 0.55;
    if (b.kind === "build") drawTowerArt(ctx, TOWERS[b.i], 0, -1, x, iy, 0.72 * k, { ang: -Math.PI / 2 });
    else if (b.kind === "spec") drawTowerArt(ctx, t.def, 2, b.i, x, iy, 0.66 * k, { ang: -Math.PI / 2 });
    else if (b.kind === "up") uiIcon("arrow_up", x, iy, 22 * k, "#2c7a1e");
    else if (b.kind === "sell") uiIcon("dollar", x, iy, 20 * k, "#5a4a2a");
    else uiIcon("target", x, iy, 20 * k, COL.white);
    ctx.globalAlpha = 1;
    if (k > 0.8) {
      if (b.kind === "mode") { const s = TARGETING[t.mode][1], w = textW(s, 13) + 10; ctx.fillStyle = "rgba(20,12,6,0.88)"; rr(ctx, x - w / 2, y + 15, w, 14, 7); ctx.fill(); ZS.text(s, x, y + 22, { size: 13, align: "center", baseline: "middle", shadow: false }); }
      else priceTag(ctx, x, y + 22, b.cost, ok, b.kind === "sell");
      if (b.kind === "build") ZS.text(TOWERS[b.i].key, x - 15, y - 21, { size: 11, color: "rgba(255,255,255,0.85)" });
    }
  });
  drawRingInfo(ctx);
}
const fmtRate = (r) => (r >= 1 ? (Math.round(r * 10) / 10) + " s" : (Math.round(10 / r) / 10) + "/s");
function statLine(a, b) {
  const one = (label, f) => { const x = f(a), y = b ? f(b) : x; return label + " " + x + (y !== x ? " > " + y : ""); };
  const list = [one("Damage", (s) => Math.round(s.dmg * (1 + perk("barrels")))), one(a.rate >= 1 ? "Every" : "Rate", (s) => fmtRate(s.rate)), one("Reach", (s) => Math.round(s.range * (1 + perk("sights"))))];
  const s = b || a;
  if (s.splash) list.push("Blast " + s.splash);
  if (s.slow) list.push("Slow " + Math.round(s.slow * 100) + "%");
  if (s.chain > 1) list.push("Jumps " + s.chain);
  return list.join("   ");
}
// the plaque that says what the picked button does
function drawRingInfo(ctx) {
  const pad = RING.pad, t = pad.tower, b = RING.btns[RING.sel], w = 314, h = 56, x = 109, y = RING.cy > 170 ? 38 : 300;
  let title = "", right = "", l1 = "", l2 = "", rightCol = COL.white;
  if (!t) {
    if (b) { const d = TOWERS[b.i]; title = d.name; right = (B.gold >= b.cost ? "Tap again to build" : "Not enough gold"); rightCol = B.gold >= b.cost ? COL.green : COL.red; l1 = d.says; l2 = statLine(d.tiers[0]); }
    else { title = "Build a tower"; l1 = "Tap a tower to see what it does, tap it again to build it."; l2 = "Keys 1 to 5 pick one too."; }
  } else {
    const cur = t.spec >= 0 ? t.def.specs[t.spec] : t.def.tiers[t.tier];
    title = towerName(t) + (t.spec >= 0 ? "" : "  tier " + (t.tier + 1));
    if (b && b.kind === "up") { right = B.gold >= b.cost ? "Tap again to upgrade" : "Not enough gold"; rightCol = B.gold >= b.cost ? COL.green : COL.red; l1 = "Upgrade to tier " + (t.tier + 2) + "."; l2 = statLine(cur, t.def.tiers[t.tier + 1]); }
    else if (b && b.kind === "spec") { const sp = t.def.specs[b.i]; title = sp.name; right = B.gold >= b.cost ? "Tap again to choose" : "Not enough gold"; rightCol = B.gold >= b.cost ? COL.green : COL.red; l1 = sp.says; l2 = statLine(cur, sp); }
    else if (b && b.kind === "sell") { right = RING.armed ? "Once more to sell" : "Tap again to sell"; rightCol = COL.gold; l1 = "Sell this tower for " + b.cost + " gold."; l2 = statLine(cur); }
    else if (b && b.kind === "mode") { l1 = "Aims at: " + (t.mode === 0 ? "the enemy nearest the gate." : t.mode === 1 ? "the strongest enemy in reach." : "the enemy closest to the tower."); l2 = statLine(cur); }
    else { l1 = t.spec >= 0 ? t.def.specs[t.spec].says : t.def.says; l2 = statLine(cur); }
  }
  uiPanel(x, y, w, h);
  ZS.text(title, x + 12, y + 7, { size: 17, color: COL.gold });
  if (right) ZS.text(right, x + w - 12, y + 9, { size: 13, align: "right", color: rightCol });
  fitText(l1, x + 12, y + 24, w - 24, { size: 14 });
  fitText(l2, x + 12, y + 38, w - 24, { size: 13, color: COL.dim });
}
