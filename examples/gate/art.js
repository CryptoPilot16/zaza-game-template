// art.js: how the towers and the enemies are drawn. Towers are a base from the td kit with a turret on top that
// turns to aim; the Chiller's crystal and the Spark Coil are drawn with shapes because the kit has no turret for
// them. Enemies are the kit's soldiers, tanks and planes with tints, sizes, shields and marks that tell the kinds
// apart. The same tower drawing is used small on the build ring's buttons.

const BASES = { gun: "tower_base_square", cannon: "tower_base_octagon", frost: "tower_base_cut", coil: "tower_base_diamond", rocket: "tower_base_square" };
const TOWER_COL = { gun: "#d8dde6", cannon: "#6fd08a", frost: "#8fd6ff", coil: "#c9a8ff", rocket: "#ff9c7a" };

// a kept, tinted copy of a kit picture, drawn turned (for hit flashes, chill and ghosts)
function drawTint(ctx, path, color, alpha, x, y, scale, rot) {
  const c = tinted(path, color);
  if (!c || alpha <= 0.01) return;
  ctx.save(); ctx.translate(Math.round(x), Math.round(y)); if (rot) ctx.rotate(rot);
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.drawImage(c, -c.width * scale / 2, -c.height * scale / 2, c.width * scale, c.height * scale);
  ctx.restore();
}

// One tower. kind: an entry of TOWERS. tier 0..2, spec -1 | 0 | 1. k: size (1 on the map). o: { ang, recoil, glow,
// loaded, time, jam }.
function drawTowerArt(ctx, kind, tier, spec, x, y, k, o) {
  o = o || {};
  const id = kind.id, time = o.time == null ? ZS.t : o.time, ang = (o.ang == null ? -Math.PI / 2 : o.ang) + Math.PI / 2;
  const rec = (o.recoil || 0) * 3 * k, glow = o.glow || 0, grow = spec >= 0 ? 0.08 : tier * 0.03;
  drawTint(ctx, "td/" + BASES[id] + ".png", "#000000", 0.28, x + 2 * k, y + 3 * k, (0.6 + grow) * k, 0); // its shadow
  if (!ZS.sprite("td/" + BASES[id] + ".png", x, y, { scale: (0.6 + grow) * k })) { ctx.fillStyle = "#93a6ab"; rr(ctx, x - 13 * k, y - 13 * k, 26 * k, 26 * k, 4 * k); ctx.fill(); }
  if (spec >= 0) { ctx.strokeStyle = TOWER_COL[id]; ctx.globalAlpha = 0.75; ctx.lineWidth = 1.5 * k; rr(ctx, x - 11 * k, y - 11 * k, 22 * k, 22 * k, 4 * k); ctx.stroke(); ctx.globalAlpha = 1; }
  const tx = x - Math.sin(ang) * rec, ty = y + Math.cos(ang) * rec; // the turret kicks back along its barrel
  if (id === "gun") {
    const art = spec === 0 ? "turret_red_double" : tier >= 2 || spec === 1 ? "turret_grey_twin" : "turret_grey_single";
    if (spec === 1) { // the Marksman's long barrel
      ctx.save(); ctx.translate(tx, ty); ctx.rotate(ang);
      ctx.fillStyle = "#3c4654"; ctx.fillRect(-1.5 * k, -23 * k, 3 * k, 14 * k); ctx.fillStyle = "#8fd6ff"; ctx.fillRect(-2.5 * k, -24 * k, 5 * k, 2.5 * k);
      ctx.restore();
    }
    ZS.sprite("td/" + art + ".png", tx, ty, { scale: (0.46 + tier * 0.035 + (spec >= 0 ? 0.1 : 0)) * k, rot: ang });
    if (glow > 0.05) ZS.sprite("td/sparkle.png", tx + Math.sin(ang) * 15 * k, ty - Math.cos(ang) * 15 * k, { scale: 0.3 * k * (0.6 + glow), alpha: glow, rot: time * 9 });
  } else if (id === "cannon") {
    const s = (0.44 + tier * 0.04 + (spec === 0 ? 0.18 : spec === 1 ? 0.1 : 0)) * k;
    ZS.sprite("td/turret_green_cannon.png", tx, ty, { scale: s, rot: ang });
    if (spec === 1) { ctx.save(); ctx.translate(tx, ty); ctx.rotate(ang); ctx.fillStyle = "#ff8a2a"; ctx.fillRect(-2.6 * k, -15 * k, 5.2 * k, 2 * k); ctx.fillRect(-2.6 * k, -11 * k, 5.2 * k, 2 * k); ctx.restore(); }
    if (spec === 0) { ctx.save(); ctx.translate(tx, ty); ctx.rotate(ang); ctx.fillStyle = "#2c4a38"; ctx.fillRect(-3.6 * k, -19 * k, 7.2 * k, 2.6 * k); ctx.restore(); }
    if (glow > 0.05) ZS.sprite("td/flame_small.png", tx + Math.sin(ang) * 19 * k, ty - Math.cos(ang) * 19 * k, { scale: 0.45 * k, alpha: glow, rot: ang });
  } else if (id === "rocket") {
    const art = spec === 1 ? "launcher_big" : tier >= 2 || spec === 0 ? "launcher_twin" : "launcher_small";
    ZS.sprite("td/" + art + (o.loaded === false ? "_empty" : "_loaded") + ".png", tx, ty, { scale: (0.46 + tier * 0.04 + (spec >= 0 ? 0.12 : 0)) * k, rot: ang });
  } else if (id === "frost") drawCrystal(ctx, x, y, k, tier, spec, time, glow);
  else drawCoil(ctx, x, y, k, tier, spec, time, glow);
  if (o.jam > 0) { // jammed by the Iron Mule: sparks and a wrench
    ctx.fillStyle = "rgba(20,20,30,0.45)"; ctx.beginPath(); ctx.arc(x, y, 13 * k, 0, TAU); ctx.fill();
    uiIcon("wrench", x, y, 14 * k, "#ffd23f", 0.7 + 0.3 * Math.sin(time * 12));
  }
}
function drawCrystal(ctx, x, y, k, tier, spec, time, glow) {
  const r = (7.5 + tier * 1.1 + (spec >= 0 ? 2 : 0)) * k, c1 = spec === 1 ? "#ffd9f4" : "#e9f9ff", c2 = spec === 1 ? "#ff8fd0" : spec === 0 ? "#3f9bff" : "#6cc8ff";
  ctx.save(); ctx.translate(x, y);
  const halo = ctx.createRadialGradient(0, 0, 1, 0, 0, r * 1.9);
  halo.addColorStop(0, "rgba(160,225,255," + (0.35 + glow * 0.5).toFixed(3) + ")"); halo.addColorStop(1, "rgba(160,225,255,0)");
  ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(0, 0, r * 1.9, 0, TAU); ctx.fill();
  ctx.rotate(time * 0.7);
  ctx.strokeStyle = c1; ctx.lineCap = "round"; ctx.lineWidth = 1.7 * k;
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -r);
    ctx.moveTo(0, -r * 0.6); ctx.lineTo(-r * 0.24, -r * 0.84); ctx.moveTo(0, -r * 0.6); ctx.lineTo(r * 0.24, -r * 0.84); ctx.stroke();
  }
  ctx.fillStyle = c2; ctx.beginPath();
  for (let i = 0; i < 6; i++) ctx.lineTo(Math.cos(i * Math.PI / 3) * r * 0.42, Math.sin(i * Math.PI / 3) * r * 0.42);
  ctx.closePath(); ctx.fill(); ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1 * k; ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.85)"; ctx.beginPath(); ctx.arc(-r * 0.1, -r * 0.1, r * 0.13, 0, TAU); ctx.fill();
  ctx.restore();
}
function drawCoil(ctx, x, y, k, tier, spec, time, glow) {
  const r = (8.5 + tier * 0.8 + (spec >= 0 ? 1.6 : 0)) * k, core = spec === 1 ? "#fff3a8" : spec === 0 ? "#c9a8ff" : "#bfe9ff";
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = "#2b2f44"; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
  ctx.strokeStyle = "#c98a3a"; ctx.lineWidth = 2 * k; ctx.beginPath(); ctx.arc(0, 0, r * 0.78, 0, TAU); ctx.stroke();
  ctx.strokeStyle = "#f0c070"; ctx.lineWidth = 1.4 * k; ctx.beginPath(); ctx.arc(0, 0, r * 0.5, 0, TAU); ctx.stroke();
  const n = 3 + tier + (spec === 0 ? 2 : 0), pulse = 0.5 + 0.5 * Math.sin(time * 7);
  for (let i = 0; i < n; i++) { // the little spheres on its rim, and a spark jumping to one of them
    const a = time * 0.9 + i * TAU / n, px = Math.cos(a) * r * 0.78, py = Math.sin(a) * r * 0.78;
    ctx.fillStyle = "#e8eefc"; ctx.beginPath(); ctx.arc(px, py, 1.6 * k, 0, TAU); ctx.fill();
    if (((time * 6 + i * 1.7) | 0) % n === 0) { ctx.strokeStyle = "rgba(200,235,255,0.9)"; ctx.lineWidth = 1 * k; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(px * 0.5 + Math.sin(time * 40 + i) * 2 * k, py * 0.5 + Math.cos(time * 33 + i) * 2 * k); ctx.lineTo(px, py); ctx.stroke(); }
  }
  const g = ctx.createRadialGradient(0, 0, 0.5, 0, 0, r * (0.75 + glow * 0.8));
  g.addColorStop(0, "#ffffff"); g.addColorStop(0.3, core); g.addColorStop(1, "rgba(160,200,255,0)");
  ctx.globalAlpha = 0.65 + 0.35 * pulse; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r * (0.75 + glow * 0.8), 0, TAU); ctx.fill();
  ctx.globalAlpha = 1; ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(0, 0, (spec === 1 ? 3.2 : 2.3) * k, 0, TAU); ctx.fill();
  ctx.restore();
}
// the small marks under a tower: one to three chevrons for its tier, a star once it is specialised
function drawTierMarks(ctx, x, y, tier, spec) {
  if (spec >= 0) { uiStar(x, y, 4.6, true); return; }
  for (let i = 0; i <= tier; i++) {
    const px = x + (i - tier / 2) * 5;
    ctx.fillStyle = "#2a1c10"; ctx.beginPath(); ctx.arc(px, y, 2.6, 0, TAU); ctx.fill();
    ctx.fillStyle = COL.gold; ctx.beginPath(); ctx.arc(px, y, 1.7, 0, TAU); ctx.fill();
  }
}

// How big an enemy is on screen (its radius in pixels), from its picture and size.
function enemyRad(def) { return (def.art.startsWith("enemy") ? 12 : def.art.startsWith("tank") ? 25 : 27) * def.size; }

// One enemy on the field. e: see enemies.js. hidden: a Ghost nobody sees yet.
function drawEnemy(ctx, e) {
  const def = e.def, path = "td/" + def.art + ".png", s = def.size, soldier = def.art.startsWith("enemy");
  const frozen = e.stun > 0 && e.iced, step = soldier && !e.stun ? Math.sin(e.wob) : 0;
  let x = e.x, y = e.y, alpha = 1;
  if (def.stealth && e.reveal <= 0) alpha = 0.4;
  if (def.fly) { // a plane: its shadow on the ground, the plane above it, banking a little
    ZS.sprite("td/" + def.shadow + ".png", x - 9 * s - 4, y + 12 * s + 4, { scale: s, rot: e.ang, alpha: 0.5 });
    y += Math.sin(e.wob * 0.5) * 1.5;
  } else {
    ctx.fillStyle = "rgba(0,0,0,0.22)"; ctx.beginPath(); ctx.ellipse(x + 1, y + 2 + e.rad * 0.25, e.rad * 0.95, e.rad * 0.75, 0, 0, TAU); ctx.fill();
    x += -Math.sin(e.ang) * step * 0.9; y += Math.cos(e.ang) * step * 0.9;
  }
  const sc = s * (1 + (soldier ? step * 0.035 : 0));
  if (!ZS.sprite(path, x, y, { scale: sc, rot: e.ang, alpha })) { ctx.fillStyle = "#c33"; ctx.beginPath(); ctx.arc(x, y, e.rad * 0.7, 0, TAU); ctx.fill(); }
  if (def.tint) drawTint(ctx, path, def.tint, 0.6 * alpha, x, y, sc, e.ang);
  if (def.turret) ZS.sprite("td/" + def.turret + ".png", x, y, { scale: s, rot: e.tang == null ? e.ang : e.tang, alpha });
  if (def.crate) { // the Carrier's load: crates strapped on its back
    ctx.save(); ctx.translate(x, y); ctx.rotate(e.ang);
    for (const [cx, cy] of [[-6, -4], [-6, 4], [3, 0]]) { ctx.fillStyle = "#7a5230"; ctx.fillRect(cx - 4, cy - 3.5, 8, 7); ctx.strokeStyle = "#4a2f18"; ctx.lineWidth = 1; ctx.strokeRect(cx - 3.5, cy - 3, 7, 6); }
    ctx.restore();
  }
  if (def.heal) { // the Medic's white pack with a red cross, and its healing ring
    ctx.save(); ctx.translate(x, y); ctx.rotate(e.ang);
    ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(-3, 0, 4.6, 0, TAU); ctx.fill();
    ctx.fillStyle = "#e33d3d"; ctx.fillRect(-4.2, -3.2, 2.4, 6.4); ctx.fillRect(-6.2, -1.2, 6.4, 2.4);
    ctx.restore();
    const hp = (e.healT || 0) / def.heal.every;
    ctx.strokeStyle = "rgba(120,240,140," + (0.5 * (1 - hp)).toFixed(3) + ")"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, 6 + def.heal.r * hp, 0, TAU); ctx.stroke();
  }
  if (def.armor && soldier) { // the Ironclad's steel plate in front
    ctx.save(); ctx.translate(x, y); ctx.rotate(e.ang);
    ctx.strokeStyle = "#dfe6ee"; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(0, 0, e.rad * 0.92, -0.95, 0.95); ctx.stroke();
    ctx.strokeStyle = "#5a6470"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(0, 0, e.rad * 0.92 + 1.6, -0.95, 0.95); ctx.stroke();
    ctx.restore();
  }
  if (def.resist && soldier) { ctx.strokeStyle = "rgba(255,210,63,0.85)"; ctx.lineWidth = 1.2; ctx.setLineDash([2, 2]); ctx.beginPath(); ctx.arc(x, y, e.rad * 0.95, 0, TAU); ctx.stroke(); ctx.setLineDash([]); }
  // what is happening to it: chilled blue, frozen in ice, burning, flashing white when hit
  if (e.slowT > 0 && !frozen) drawTint(ctx, path, "#4aa8ff", (def.boss ? 0.2 : 0.45) * alpha, x, y, sc, e.ang);
  if (frozen) {
    drawTint(ctx, path, "#bfeaff", 0.75, x, y, sc, e.ang);
    ctx.fillStyle = "rgba(190,235,255,0.35)"; ctx.strokeStyle = "rgba(255,255,255,0.8)"; ctx.lineWidth = 1;
    ctx.beginPath(); for (let i = 0; i < 6; i++) ctx.lineTo(x + Math.cos(i * Math.PI / 3 + 0.5) * (e.rad + 2), y + Math.sin(i * Math.PI / 3 + 0.5) * (e.rad + 2)); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  if (e.flash > 0) drawTint(ctx, path, "#ffffff", Math.min(0.6, e.flash * 5), x, y, sc, e.ang);
  if (e.burnT > 0) ZS.sprite("td/flame_small.png", x + Math.sin(e.wob * 3) * 2, y - e.rad * 0.4, { scale: 0.32 + 0.05 * Math.sin(e.wob * 5), alpha: 0.9 });
  if (e.shield > 0) { // the bubble
    const f = e.shield / e.shieldMax, r = e.rad + 4 + Math.sin(e.wob * 0.7);
    ctx.fillStyle = "rgba(110,200,255," + (0.1 + 0.14 * f).toFixed(3) + ")"; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = "rgba(190,235,255," + (0.45 + 0.5 * f).toFixed(3) + ")"; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.7)"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(x, y, r - 2.5, -2.4, -1.5); ctx.stroke();
  }
  if (e.stun > 0 && !frozen) for (let i = 0; i < 3; i++) { const a = e.wob * 1.5 + i * TAU / 3; ctx.fillStyle = COL.gold; ctx.beginPath(); ctx.arc(x + Math.cos(a) * e.rad * 0.8, y - e.rad * 0.7 + Math.sin(a) * 2.5, 1.6, 0, TAU); ctx.fill(); }
}
// The health bar over an enemy (only once it is hurt), with a thin blue line for a shield.
function drawEnemyBar(ctx, e) {
  if (e.def.boss || (e.hp >= e.max && !(e.shieldMax && e.shield < e.shieldMax))) return;
  const w = Math.round(clamp(e.rad * 1.5, 12, 34)), x = Math.round(e.x - w / 2), y = Math.round(e.y - e.rad - 6), f = clamp(e.hp / e.max, 0, 1);
  ctx.fillStyle = "rgba(20,12,6,0.8)"; ctx.fillRect(x - 1, y - 1, w + 2, 4);
  ctx.fillStyle = f > 0.55 ? "#6bd24e" : f > 0.25 ? "#ffc93d" : "#ff5a48"; ctx.fillRect(x, y, Math.max(1, Math.round(w * f)), 2);
  if (e.shieldMax && e.shield > 0) { ctx.fillStyle = "#8fd6ff"; ctx.fillRect(x, y - 2, Math.round(w * clamp(e.shield / e.shieldMax, 0, 1)), 1); }
}
// A small picture of an enemy kind for the wave preview and the cards, facing right.
function drawEnemyIcon(ctx, kind, x, y, size) {
  const def = ENEMIES[kind]; if (!def) return;
  const path = "td/" + def.art + ".png", soldier = def.art.startsWith("enemy"), sc = size / (soldier ? 26 : 50);
  ZS.sprite(path, x, y, { scale: sc });
  if (def.tint) drawTint(ctx, path, def.tint, 0.6, x, y, sc, 0);
  if (def.turret) ZS.sprite("td/" + def.turret + ".png", x, y, { scale: sc });
  if (def.heal) { ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(x - size * 0.14, y, size * 0.2, 0, TAU); ctx.fill(); ctx.fillStyle = "#e33d3d"; ctx.fillRect(x - size * 0.19, y - size * 0.14, size * 0.1, size * 0.28); ctx.fillRect(x - size * 0.28, y - size * 0.05, size * 0.28, size * 0.1); }
  if (def.shield && !def.boss) { ctx.strokeStyle = "rgba(190,235,255,0.95)"; ctx.fillStyle = "rgba(110,200,255,0.25)"; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.arc(x, y, size * 0.52, 0, TAU); ctx.fill(); ctx.stroke(); }
  if (def.armor && soldier) { ctx.strokeStyle = "#dfe6ee"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, size * 0.46, -0.95, 0.95); ctx.stroke(); }
  if (def.resist && soldier) { ctx.strokeStyle = "rgba(255,210,63,0.9)"; ctx.lineWidth = 1.2; ctx.setLineDash([2, 2]); ctx.beginPath(); ctx.arc(x, y, size * 0.48, 0, TAU); ctx.stroke(); ctx.setLineDash([]); }
  if (def.crate) { ctx.fillStyle = "#7a5230"; ctx.fillRect(x - size * 0.3, y - size * 0.16, size * 0.3, size * 0.32); ctx.strokeStyle = "#4a2f18"; ctx.lineWidth = 1; ctx.strokeRect(x - size * 0.3 + 0.5, y - size * 0.16 + 0.5, size * 0.3 - 1, size * 0.32 - 1); }
  if (def.boss) uiIcon("crown_a", x, y - size * 0.55, size * 0.45, COL.gold);
}
