// fx.js: everything that only looks and sounds good: sparks and smoke, blast rings, lightning, pop-up numbers,
// burn marks on the ground, the screen shake, and the sound helper. Nothing in here changes the battle.

const FX = { parts: [], rings: [], pops: [], bolts: [], decals: [], shake: 0, sndT: {} };

function fxReset() { FX.parts.length = 0; FX.rings.length = 0; FX.pops.length = 0; FX.bolts.length = 0; FX.decals.length = 0; FX.shake = 0; }
// a sound, but never the same one twice within "gap" seconds (forty hits in a frame should not roar)
function snd(name, vol, gap) {
  const t = ZS.t, last = FX.sndT[name];
  if (last != null && t >= last && t - last < (gap || 0.06)) return;
  FX.sndT[name] = t; ZS.sound(name, vol == null ? 0.2 : vol);
}
function fxShake(n) { FX.shake = Math.min(7, Math.max(FX.shake, n)); }
function fxPart(x, y, vx, vy, life, size, color, o) {
  if (FX.parts.length > 420) FX.parts.shift();
  FX.parts.push({ x, y, vx, vy, life, max: life, size, color, grow: (o && o.grow) || 0, drag: (o && o.drag) || 0, glow: !!(o && o.glow) });
}
function fxBurst(x, y, n, color, speed, size, life) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, v = (speed || 60) * (0.35 + Math.random() * 0.65);
    fxPart(x, y, Math.cos(a) * v, Math.sin(a) * v, (life || 0.4) * (0.6 + Math.random() * 0.6), (size || 2) * (0.6 + Math.random() * 0.7), color, { drag: 3 });
  }
}
function fxSmoke(x, y, n, color) {
  for (let i = 0; i < n; i++) fxPart(x + ZS.rand(-4, 4), y + ZS.rand(-4, 4), ZS.rand(-10, 10), ZS.rand(-22, -6), ZS.rand(0.4, 0.9), ZS.rand(2.5, 5), color || "rgba(70,70,70,0.5)", { grow: 7, drag: 1 });
}
function fxRing(x, y, r0, r1, life, color, width, fill) {
  if (FX.rings.length > 90) FX.rings.shift();
  FX.rings.push({ x, y, r0, r1, life, max: life, color, width: width || 2, fill: fill || null });
}
function fxPop(x, y, text, color, size) {
  if (FX.pops.length > 60) FX.pops.shift();
  FX.pops.push({ x: x + ZS.rand(-4, 4), y, text: String(text), color: color || COL.white, size: size || 13, life: 0.9, max: 0.9 });
}
// a jagged lightning line through a list of points (straight: a tracer instead)
function fxBolt(pts, color, width, life, straight) {
  const segs = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i], b = pts[i + 1], n = Math.max(2, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 12)), line = [{ x: a.x, y: a.y }];
    for (let k = 1; k < n && !straight; k++) line.push({ x: lerp(a.x, b.x, k / n) + ZS.rand(-5, 5), y: lerp(a.y, b.y, k / n) + ZS.rand(-5, 5) });
    line.push({ x: b.x, y: b.y }); segs.push(line);
  }
  if (FX.bolts.length > 40) FX.bolts.shift();
  FX.bolts.push({ segs, color: color || "#bfe9ff", width: width || 2, life: life || 0.16, max: life || 0.16 });
}
// a mark left on the ground: "crater" or "scorch" from the td kit, fading over a while
function fxDecal(x, y, art, scale) {
  if (FX.decals.length > 26) FX.decals.shift();
  FX.decals.push({ x, y, art, scale: scale || 0.4, rot: Math.random() * TAU, life: 9, max: 9 });
}
function fxExplode(x, y, r, big) {
  fxRing(x, y, r * 0.25, r, 0.28, "rgba(255,214,120,0.9)", 3, "rgba(255,170,60,0.28)");
  fxRing(x, y, 2, r * 0.6, 0.18, "rgba(255,255,255,0.9)", 2);
  fxBurst(x, y, big ? 16 : 9, "#ffb347", r * 3.2, 2.6, 0.38);
  fxBurst(x, y, big ? 8 : 4, "#fff3c4", r * 2, 1.8, 0.25);
  fxSmoke(x, y, big ? 7 : 3);
  if (big) fxShake(3);
}

function fxUpdate(dt) {
  FX.shake = Math.max(0, FX.shake - dt * 18);
  for (let i = FX.parts.length - 1; i >= 0; i--) {
    const p = FX.parts[i]; p.life -= dt;
    if (p.life <= 0) { FX.parts.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt; p.size += p.grow * dt;
    if (p.drag) { const k = Math.max(0, 1 - p.drag * dt); p.vx *= k; p.vy *= k; }
  }
  for (const list of [FX.rings, FX.pops, FX.bolts, FX.decals]) for (let i = list.length - 1; i >= 0; i--) { list[i].life -= dt; if (list[i].life <= 0) list.splice(i, 1); }
  for (const p of FX.pops) p.y -= 22 * dt;
}

function fxDrawDecals(ctx) {
  for (const d of FX.decals) ZS.sprite("td/" + d.art + ".png", d.x, d.y, { scale: d.scale, rot: d.rot, alpha: Math.min(0.55, d.life / d.max * 1.6) });
}
function fxDraw(ctx) {
  for (const r of FX.rings) {
    const t = 1 - r.life / r.max, rad = lerp(r.r0, r.r1, 1 - (1 - t) * (1 - t));
    ctx.globalAlpha = clamp(r.life / r.max, 0, 1);
    ctx.beginPath(); ctx.arc(r.x, r.y, Math.max(0.5, rad), 0, TAU);
    if (r.fill) { ctx.fillStyle = r.fill; ctx.fill(); }
    ctx.strokeStyle = r.color; ctx.lineWidth = r.width; ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (const p of FX.parts) {
    ctx.globalAlpha = clamp(p.life / p.max * 1.4, 0, 1);
    ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.4, p.size), 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  for (const b of FX.bolts) {
    const a = clamp(b.life / b.max, 0, 1);
    for (const pass of [[b.width + 4, 0.25 * a, b.color], [b.width, a, "#ffffff"]]) {
      ctx.globalAlpha = pass[1]; ctx.strokeStyle = pass[2]; ctx.lineWidth = pass[0];
      for (const line of b.segs) { ctx.beginPath(); ctx.moveTo(line[0].x, line[0].y); for (let i = 1; i < line.length; i++) ctx.lineTo(line[i].x, line[i].y); ctx.stroke(); }
    }
  }
  ctx.globalAlpha = 1;
}
function fxDrawPops(ctx) {
  for (const p of FX.pops) {
    const t = 1 - p.life / p.max, s = p.size * (t < 0.15 ? 0.6 + t / 0.15 * 0.5 : 1.1 - Math.min(0.1, (t - 0.15) * 0.5));
    ctx.globalAlpha = clamp(p.life / p.max * 2.2, 0, 1);
    ZS.text(p.text, p.x, p.y, { size: Math.round(s), align: "center", baseline: "middle", color: p.color });
  }
  ctx.globalAlpha = 1;
}
