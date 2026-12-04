// hud.js: what floats over the battle: lives, gold and the wave count (top left), speed and pause (top right),
// the two power buttons (bottom left), the next wave's preview with its clock and the call button (bottom right),
// a boss's health bar, the wave banner and the one line of advice at the bottom.

const HUD = {
  stats: { x: 4, y: 4, w: 232, h: 30 },
  speed: { x: 556, y: 4, w: 38, h: 40 }, pause: { x: 598, y: 4, w: 38, h: 40 },
  pow: [{ x: 6, y: 310, w: 46, h: 46 }, { x: 56, y: 310, w: 46, h: 46 }],
  wave: { x: 428, y: 308, w: 208, h: 48 }, call: { x: 590, y: 311, w: 42, h: 42 },
  goldShown: 0, goldPulse: 0, livesPulse: 0, lastLives: 0, lastGold: 0,
};

function toggleSpeed() { B.speed = B.speed === 1 ? 2 : 1; snd("click", 0.2); }
function wavePreviewHint() {
  const n = B.wave + 1; if (n > waveCount()) return;
  hint("Wave " + n + ": " + waveList(n).map(([k, c]) => c + " " + ENEMIES[k].name + (c > 1 && !ENEMIES[k].boss ? "s" : "")).join(", ") + ".", 6);
}
// taps and keys on the HUD. Returns true when the HUD used the tap.
function hudInput() {
  if (tapped(HUD.speed) || ZS.pressed("f")) { toggleSpeed(); return true; }
  if (tapped(HUD.pause) || (ZS.pressed("pause") && !RING.pad && B.aim < 0)) { openCard("pause"); return true; }
  for (let i = 0; i < POWERS.length; i++) if (tapped(HUD.pow[i]) || ZS.pressed(POWERS[i].key)) { closeRing(); aimPower(i); return true; }
  if (tapped(HUD.call) || ZS.pressed("n") || (ZS.pressed("enter") && !RING.pad && B.aim < 0)) { if (!callWave()) snd("click", 0.1); return true; }
  if (tapped(HUD.wave)) { wavePreviewHint(); return true; }
  if (tapped(HUD.stats)) return true;
  return false;
}
function hudTick(dt) {
  HUD.goldShown += (B.gold - HUD.goldShown) * Math.min(1, dt * 12);
  if (Math.abs(B.gold - HUD.goldShown) < 0.6) HUD.goldShown = B.gold;
  if (B.gold > HUD.lastGold) HUD.goldPulse = 1;
  if (B.lives < HUD.lastLives) HUD.livesPulse = 1;
  HUD.lastGold = B.gold; HUD.lastLives = B.lives;
  HUD.goldPulse = Math.max(0, HUD.goldPulse - dt * 4); HUD.livesPulse = Math.max(0, HUD.livesPulse - dt * 2.5);
  if (B.hintLine) { B.hintLine.t -= dt; if (B.hintLine.t <= 0) B.hintLine = null; }
}

function drawSnow(ctx, x, y, r, color) {
  ctx.strokeStyle = color; ctx.lineWidth = Math.max(1.5, r * 0.17); ctx.lineCap = "round";
  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI / 3 + Math.PI / 6, cx = Math.cos(a) * r, cy = Math.sin(a) * r;
    ctx.beginPath(); ctx.moveTo(x - cx, y - cy); ctx.lineTo(x + cx, y + cy); ctx.stroke();
    for (const s of [-1, 1]) for (const tw of [-0.6, 0.6]) { ctx.beginPath(); ctx.moveTo(x + s * cx * 0.62, y + s * cy * 0.62); ctx.lineTo(x + s * (cx * 0.62 + Math.cos(a + tw) * r * 0.32), y + s * (cy * 0.62 + Math.sin(a + tw) * r * 0.32)); ctx.stroke(); }
  }
}
function drawHud(ctx) {
  // ---- lives, gold, wave
  const s = HUD.stats;
  uiPlaque(s.x, s.y, s.w, s.h);
  const cy = s.y + s.h / 2, lp = HUD.livesPulse, gp = HUD.goldPulse;
  uiIcon("suit_hearts", s.x + 18, cy, 15 + lp * 5, "#ff5a48");
  ZS.text(B.lives, s.x + 30, cy, { size: 18, baseline: "middle", color: lp > 0.1 ? COL.red : COL.white });
  uiCoin(s.x + 72, cy, 15 + gp * 3);
  ZS.text(Math.round(HUD.goldShown), s.x + 84, cy, { size: 18, baseline: "middle", color: gp > 0.1 ? COL.green : COL.white });
  uiIcon("flag_triangle", s.x + 142, cy, 15, COL.gold);
  ZS.text("Wave", s.x + 153, cy, { size: 15, baseline: "middle", color: COL.gold });
  ZS.text(Math.max(1, B.wave) + "/" + waveCount(), s.x + 185, cy, { size: 17, baseline: "middle" });
  if (B.hard) { uiIcon("skull", s.x + s.w + 12, cy, 16, "#ff6b5a"); }
  // ---- speed and pause
  const sy = uiSquare(HUD.speed, { kind: B.speed === 2 ? "beige" : "brown" });
  ZS.text("x" + B.speed, HUD.speed.x + HUD.speed.w / 2, sy, { size: 18, align: "center", baseline: "middle", color: B.speed === 2 ? COL.ink : COL.white, shadow: B.speed !== 2 });
  uiSquare(HUD.pause, { icon: "pause" });
  // ---- the two powers
  POWERS.forEach((p, i) => {
    const b = HUD.pow[i], cd = B.pow[i] ? B.pow[i].cd : 0, ready = cd <= 0, aiming = B.aim === i;
    const by = uiSquare(b, { kind: aiming ? "beige" : p.id === "cryo" ? "blue" : "brown", off: false, lit: ready && !aiming && B.enemies.length > 12 }), bx = b.x + b.w / 2;
    if (p.id === "strike") uiIcon("exploding", bx, by, 26, aiming ? "#c2452d" : "#ffe9c4"); else drawSnow(ctx, bx, by, 11, aiming ? "#2a6db0" : "#e9f9ff");
    if (!ready) { // a dark wedge that shrinks as the power comes back
      const f = clamp(cd / powerCool(p), 0, 1);
      ctx.save(); rr(ctx, b.x + 2, b.y + 2, b.w - 4, b.h - 7, 6); ctx.clip();
      ctx.fillStyle = "rgba(20,12,6,0.72)"; ctx.beginPath(); ctx.moveTo(bx, by); ctx.arc(bx, by, 40, -Math.PI / 2, -Math.PI / 2 + f * TAU); ctx.closePath(); ctx.fill(); ctx.restore();
      ZS.text(Math.ceil(cd), bx, by, { size: 18, align: "center", baseline: "middle" });
    }
    ZS.text(p.key.toUpperCase(), b.x + 5, b.y + 3, { size: 11, color: "rgba(255,255,255,0.7)" });
  });
  // ---- the next wave
  const w = HUD.wave, n = B.wave + 1, last = n > waveCount(), can = canCall();
  uiPlaque(w.x, w.y, w.w, w.h);
  if (last) {
    ZS.text("Final wave", w.x + 12, w.y + 9, { size: 16, color: COL.gold });
    ZS.text(B.enemies.length + B.spawns.length + " left", w.x + 12, w.y + 26, { size: 14 });
  } else {
    const tw = ZS.text("Next " + n, w.x + 10, w.y + 6, { size: 15, color: COL.gold });
    const boss = B.enemies.some((e) => e.def.boss) && B.nextIn < 6;
    if (B.spawns.length) ZS.text("on its way", w.x + 16 + tw, w.y + 7, { size: 13, color: COL.dim });
    else if (boss) ZS.text("after the boss", w.x + 16 + tw, w.y + 7, { size: 13, color: COL.dim });
    else ZS.text("in " + Math.ceil(Math.max(0, B.nextIn)) + " s", w.x + 16 + tw, w.y + 7, { size: 13 });
    const list = waveList(n), room = w.w - 62, step = Math.min(36, room / Math.max(1, list.length));
    list.forEach(([kind, cnt], i) => {
      const ix = w.x + 18 + i * step, iy = w.y + 33;
      drawEnemyIcon(ctx, kind, ix, iy, 15);
      ZS.text(cnt, ix + 9, iy + 1, { size: 13, baseline: "middle" });
    });
  }
  if (!last) {
    const cyb = uiSquare(HUD.call, { off: !can, kind: "beige", lit: can && B.wave === 0 }), cxb = HUD.call.x + HUD.call.w / 2;
    uiIcon("forward", cxb + 1, cyb - (can && B.wave > 0 ? 5 : 0), 20, can ? COL.ink : "#8d8d8d");
    if (can && B.wave > 0) ZS.text("+" + Math.ceil(Math.max(0, B.nextIn)) * RULES.earlyGold, cxb, cyb + 10, { size: 12, align: "center", baseline: "middle", color: "#1f6b12", shadow: false });
  }
  // ---- a boss on the field: its name and health across the top
  const boss = B.enemies.find((e) => e.def.boss && e.alive);
  if (boss) {
    const bx = 250, bw = 292, by = 6;
    uiPlaque(bx, by, bw, 28);
    uiIcon("skull", bx + 15, by + 14, 15, "#ff6b5a");
    ZS.text(boss.def.name, bx + 26, by + 14, { size: 15, baseline: "middle", color: COL.gold });
    const x0 = bx + 26 + textW(boss.def.name, 15) + 8, wBar = bx + bw - 10 - x0;
    uiBar(x0, by + 9, wBar, 10, boss.hp / boss.max, "red");
    if (boss.shieldMax && boss.shield > 0) { ctx.fillStyle = "#8fd6ff"; rr(ctx, x0, by + 20, wBar * clamp(boss.shield / boss.shieldMax, 0, 1), 3, 1.5); ctx.fill(); }
  }
  // ---- the banner of a new wave, the note of a cleared one, and the advice line
  if (B.banner) {
    const a = clamp(Math.min(B.banner.t * 2, (1.8 - B.banner.t) * 5), 0, 1);
    ctx.globalAlpha = a;
    ZS.text(B.banner.text, W / 2, 108 - (1 - a) * 8, { size: 44, align: "center", baseline: "middle", color: COL.gold, shadowColor: "rgba(40,20,0,0.85)" });
    ctx.globalAlpha = 1;
  }
  if (B.note && !boss) {
    const a = clamp(Math.min(B.note.t * 2, 1), 0, 1), tw = textW(B.note.text, 15) + 24;
    ctx.globalAlpha = a; ctx.fillStyle = "rgba(20,12,6,0.72)"; rr(ctx, W / 2 - tw / 2 + 60, 8, tw, 22, 11); ctx.fill();
    ZS.text(B.note.text, W / 2 + 60, 19, { size: 15, align: "center", baseline: "middle", color: COL.green }); ctx.globalAlpha = 1;
  }
  if (B.hintLine && !RING.pad) {
    const a = clamp(Math.min(B.hintLine.t * 2, 1), 0, 1), lines = wrapText(B.hintLine.text, 296, 14), hh = lines.length * 15 + 10, y0 = 354 - hh;
    ctx.globalAlpha = a; ctx.fillStyle = "rgba(20,12,6,0.74)"; rr(ctx, 110, y0, 312, hh, 9); ctx.fill();
    lines.forEach((l, i) => ZS.text(l, 266, y0 + 6 + i * 15, { size: 14, align: "center" })); ctx.globalAlpha = 1;
  }
}
