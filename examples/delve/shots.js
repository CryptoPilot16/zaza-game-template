// shots.js: everything that flies or lies on the floor in a fight. The hero's shots and what the powers do to them
// (side by side, fans, piercing, ricochet, wall bounce, fire, frost, chain lightning, bursts), the things that fight
// beside the hero (orbiting blades, the lantern bat, the storm rune, fire left by a roll, the dwarf's keg), the
// monsters' bullets, and the warnings on the floor ("TELE": a circle or a line that fills up before it strikes).

const SHOTS = [], EB = [], PATCHES = [], TELE = [], LATER = [], KEGS = [];
const AUX = { ang: 0, petX: 320, petY: 180, petT: 0, stormT: 2, cut: new Map() };
// speed, size, and what is special about each hero's shot
const SHOT = {
  wave: { speed: 300, r: 13, all: true },
  arrow: { speed: 520, r: 5 },
  bolt: { speed: 290, r: 7, home: 3.2, burst: 0.6 },
  axe: { speed: 340, r: 10, all: true, back: true },
  pet: { speed: 320, r: 5 },
};
function fightReset() { SHOTS.length = EB.length = PATCHES.length = TELE.length = LATER.length = KEGS.length = 0; AUX.cut.clear(); AUX.petX = H.x; AUX.petY = H.y - 20; }

function spawnShot(x, y, ang, o) {
  o = o || {};
  const S = H.S, type = o.type || HEROES[R.hero].shot, k = SHOT[type], sp = k.speed * (1 + S.rangePct * 0.5);
  SHOTS.push({ type, x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, ang, sp, r: k.r * (1 + S.rangePct * 0.4) * (o.small ? 0.8 : 1), dmg: o.dmg || heroDamage(), life: (o.range || H.range) / sp,
    pierce: S.pierce + (o.pierce || 0), all: !!k.all, ric: S.ricochet, wb: S.wallBounce, hit: new Set(), t: 0, out: true, dead: false, plain: !!o.plain });
}
function fireShots(aim) {
  const S = H.S, n = 1 + S.multi;
  const half = { dmg: heroDamage() * FEEL.extraShot, small: true };          // every extra shot forward hits for half
  const mk = (a, off, o) => spawnShot(H.x + Math.cos(a) * 8 - Math.sin(a) * off, H.y + Math.sin(a) * 8 + Math.cos(a) * off, a, o);
  for (let i = 0; i < n; i++) mk(aim, (i - (n - 1) / 2) * 10, i === Math.floor((n - 1) / 2) ? null : half);
  for (let j = 1; j <= S.fan / 2; j++) { mk(aim + 0.32 * j, 0, half); mk(aim - 0.32 * j, 0, half); }
  for (let j = 0; j < S.back; j++) mk(aim + Math.PI + (j ? 0.3 : 0), 0);
  snd("shoot", 0.1, 0.09);
}
function propAt(c, r) { return RM.props.find((p) => !p.gone && p.c === c && p.r === r); }
function breakProp(p) {
  if (!p || p.gone || !p.breaks) return;
  p.gone = true; RM.sol[p.r][p.c] = 0;
  puff(p.x, p.y - 10, 12, ["#8a5a34", "#b98552", "#5a3a22"], { speed: 110, life: 0.5, g: 260, up: 60 }); snd("hit", 0.2); shake(1.5);
  if (Math.random() < 0.4) dropCoins(p.x, p.y - 6, 1 + Math.floor(Math.random() * 3));
  else if (Math.random() < 0.06) dropItem("heart", p.x, p.y - 6);
}

function shotHit(s, m) {
  const S = H.S; s.hit.add(m);
  const crit = Math.random() < S.crit, dmg = s.dmg * (crit ? S.critMul : 1);
  if (damageMonster(m, dmg, crit, s.ang, false, 1) === "block") { if (!s.all) s.dead = true; return; }
  if (!s.plain) {
    if (S.burn) { m.burn = 3; m.burnDps = Math.max(m.burnDps, S.burn * 6 + H.dmg * 0.14 * S.burn); }
    if (S.frost) m.slow = Math.max(m.slow, 1.5 * S.frost);
    if (S.chain) {
      let from = m; const seen = new Set([m]);
      for (let i = 0; i < S.chain * 2; i++) { const n = nearestMonster(from.x, from.y, 115, seen); if (!n) break; seen.add(n); bolt(from.x, from.y - 8, n.x, n.y - 8); damageMonster(n, dmg * 0.45, false, 0, true, 0); from = n; }
      if (seen.size > 1) snd("hit", 0.1, 0.1);
    }
  }
  const burst = (s.plain ? 0 : S.blast * 0.4) + (SHOT[s.type].burst || 0);
  if (burst) {
    ring(m.x, m.y - 8, 6, 34, 0.25, s.type === "bolt" ? "210,150,255" : "255,170,80", 4);
    for (const o of MON) if (o !== m && !o.dead && o.spawn <= 0 && !o.hidden && dist(o.x, o.y, m.x, m.y) < 38 + o.r) damageMonster(o, dmg * burst, false, s.ang, true, 0.4);
  }
  if (s.all) return;
  if (s.ric > 0) { const n = nearestMonster(m.x, m.y, 170, s.hit); if (n) { s.ric--; s.ang = Math.atan2(n.y - m.y, n.x - m.x); s.vx = Math.cos(s.ang) * s.sp; s.vy = Math.sin(s.ang) * s.sp; s.life += 0.3; puff(m.x, m.y - 8, 4, "#fff", { speed: 60, glow: true }); return; } }
  if (s.pierce > 0) { s.pierce--; return; }
  s.dead = true;
}
function shotsUpdate(dt) {
  for (const s of SHOTS) {
    s.t += dt;
    const k = SHOT[s.type];
    if (k.back) {
      if (s.out && s.t > s.life) { s.out = false; s.hit = new Set(); }
      if (!s.out) { const d = dist(s.x, s.y, H.x, H.y) || 1; s.vx = ((H.x - s.x) / d) * s.sp * 1.2; s.vy = ((H.y - s.y) / d) * s.sp * 1.2; if (d < 14 || s.t > s.life * 2 + 2) { s.dead = true; continue; } }
    } else if (s.t > s.life) { s.dead = true; puff(s.x, s.y - 8, 2, "#fff", { speed: 30, life: 0.2 }); continue; }
    if (k.home) { const m = nearestMonster(s.x, s.y, 130, s.hit); if (m) { s.ang += clamp(angDiff(Math.atan2(m.y - s.y, m.x - s.x), s.ang), -k.home * dt, k.home * dt); s.vx = Math.cos(s.ang) * s.sp; s.vy = Math.sin(s.ang) * s.sp; } }
    const nx = s.x + s.vx * dt, ny = s.y + s.vy * dt;
    if (solidCell(cellC(nx), cellR(ny), "shot") && !(k.back && !s.out)) {
      breakProp(propAt(cellC(nx), cellR(ny)));
      if (k.back) { s.out = false; s.hit = new Set(); continue; }
      if (s.wb > 0) {
        s.wb--; s.hit = new Set();
        if (solidCell(cellC(nx), cellR(s.y), "shot")) s.vx = -s.vx; else if (solidCell(cellC(s.x), cellR(ny), "shot")) s.vy = -s.vy; else { s.vx = -s.vx; s.vy = -s.vy; }
        s.ang = Math.atan2(s.vy, s.vx); s.life += 0.25; puff(s.x, s.y - 8, 3, "#fff", { speed: 50, glow: true }); continue;
      }
      s.dead = true; puff(s.x, s.y - 8, 4, s.type === "bolt" ? "#d6a0ff" : "#ffe9b0", { speed: 60, life: 0.25, glow: true }); continue;
    }
    s.x = nx; s.y = ny;
    if (k.back) s.ang += dt * 16;
    for (const m of MON) { if (m.dead || m.spawn > 0 || m.hidden || s.hit.has(m) || dist(s.x, s.y, m.x, m.y) > m.r + s.r) continue; shotHit(s, m); if (s.dead) break; }
  }
  prune(SHOTS);
  for (const l of LATER) { l.t -= dt; if (l.t <= 0) { l.dead = true; l.fn(); } }
  prune(LATER);
}
function prune(arr) { let n = 0; for (const e of arr) if (!e.dead) arr[n++] = e; arr.length = n; }

// ---- what fights beside the hero
function auxUpdate(dt) {
  const S = H.S, d = heroDamage();
  AUX.ang += dt * 3.4;
  for (const [m, t] of AUX.cut) { if (t - dt <= 0 || m.dead) AUX.cut.delete(m); else AUX.cut.set(m, t - dt); }
  for (let i = 0; i < S.orbit; i++) {
    const a = AUX.ang + (i / S.orbit) * TAU, bx = H.x + Math.cos(a) * 36, by = H.y + Math.sin(a) * 30;
    for (const m of MON) if (!m.dead && m.spawn <= 0 && !m.hidden && !AUX.cut.has(m) && dist(bx, by, m.x, m.y) < m.r + 9) { AUX.cut.set(m, 0.4); damageMonster(m, d * 0.6, false, a + Math.PI / 2, true, 0.6); }
    for (const b of EB) if (!b.dead && b.r < 7 && dist(bx, by, b.x, b.y) < b.r + 8) { b.dead = true; puff(b.x, b.y - 8, 3, b.col, { speed: 50, glow: true }); }
  }
  if (S.pet) {
    const tx = H.x - H.face * 20, ty = H.y - 26 + Math.sin(ZS.t * 4) * 4;
    AUX.petX += (tx - AUX.petX) * Math.min(1, dt * 4); AUX.petY += (ty - AUX.petY) * Math.min(1, dt * 4);
    AUX.petT -= dt;
    if (AUX.petT <= 0) { const m = nearestMonster(AUX.petX, AUX.petY + 20, 230); if (m) { AUX.petT = 1.15 / S.pet; spawnShot(AUX.petX, AUX.petY + 18, Math.atan2(m.y - AUX.petY - 18, m.x - AUX.petX), { type: "pet", dmg: d * 0.5, range: 240, plain: true }); } }
  }
  if (S.storm && MON.length) {
    AUX.stormT -= dt;
    if (AUX.stormT <= 0) {
      const live = MON.filter((m) => !m.dead && m.spawn <= 0 && !m.hidden);
      if (live.length) { const m = pickOf(live); AUX.stormT = 3.4 - 0.6 * S.storm; bolt(m.x + rnd(-30, 30), -10, m.x, m.y - 8, "#bfe0ff"); flash(0.12, "190,220,255"); ring(m.x, m.y, 4, 30, 0.3, "190,220,255", 4); snd("explode", 0.12, 0.2); damageMonster(m, d * 1.6, false, 0, true, 0.5); m.stun = Math.max(m.stun, m.boss ? 0 : 0.35); }
    }
  }
  // fire on the floor
  for (const p of PATCHES) {
    p.t += dt; p.tick -= dt; if (p.t >= p.max) { p.dead = true; continue; }
    if (p.tick <= 0) { p.tick = 0.3; for (const m of MON) if (!m.dead && m.spawn <= 0 && !m.fly && dist(p.x, p.y, m.x, m.y) < p.r + m.r) { damageMonster(m, p.dps * 0.3, false, 0, true, 0); m.burn = Math.max(m.burn, 0.6); } }
    if (Math.random() < dt * 9) puff(p.x + rnd(-p.r, p.r) * 0.7, p.y + rnd(-4, 4), 1, pickOf(["#ffb13b", "#e8552a", "#fff3b0"]), { up: 46, speed: 12, life: 0.45, glow: true });
  }
  prune(PATCHES);
  // the dwarf's kegs
  for (const k of KEGS) {
    k.t += dt;
    if (k.t < k.fly) { const u = k.t / k.fly; k.x = lerp(k.sx, k.tx, u); k.y = lerp(k.sy, k.ty, u); k.z = Math.sin(u * Math.PI) * 46; }
    else { k.z = 0; if (k.t >= k.fly + k.fuse) { k.dead = true; explode(k.x, k.y, 84, k.dmg, 0); } }
  }
  prune(KEGS);
}
function addPatch(x, y, r, life, dps) { if (PATCHES.length < 40) PATCHES.push({ x, y, r, t: 0, max: life, dps, tick: 0 }); }
// a blast: hurts monsters by dmg, the hero by heroDmg (0 = the hero's own blast), breaks barrels and bullets
function explode(x, y, r, dmg, heroDmg) {
  ring(x, y - 6, 8, r, 0.4, "255,200,120", 8); ring(x, y - 6, 4, r * 0.7, 0.3, "255,255,255", 4);
  puff(x, y - 8, 30, ["#fff3b0", "#ffb13b", "#e8552a", "#5a4a48"], { speed: 240, life: 0.6, glow: true }); mark(x, y, r * 0.55, "20,8,12", 12);
  shake(7); flash(0.2, "255,220,160"); snd("explode", 0.3);
  if (dmg) for (const m of MON) if (!m.dead && m.spawn <= 0 && !m.hidden && dist(x, y, m.x, m.y) < r + m.r) damageMonster(m, dmg, false, Math.atan2(m.y - y, m.x - x), true, 2);
  if (heroDmg && dist(x, y, H.x, H.y) < r + H.r - 6) hurtHero(heroDmg, x, y);
  for (const p of RM.props) if (!p.gone && p.breaks && dist(x, y, p.x, p.y - 10) < r) breakProp(p);
  if (!heroDmg) clearBullets(x, y, r);
}

// ---- the monsters' bullets
function ebul(x, y, ang, speed, dmg, o) {
  o = o || {};
  if (EB.length > 260) return;
  EB.push({ x, y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, r: o.r || 5, dmg, t: 0, life: o.life || 7, col: o.col || "#ff5a4a", home: o.home || 0, sp: speed, dead: false });
}
function ebRing(x, y, n, speed, dmg, a0, o) { for (let i = 0; i < n; i++) ebul(x, y, (a0 || 0) + (i / n) * TAU, speed, dmg, o); }
function ebUpdate(dt) {
  for (const b of EB) {
    b.t += dt; if (b.t > b.life) { b.dead = true; continue; }
    if (b.home && b.t < 3.5) { const a = Math.atan2(b.vy, b.vx), na = a + clamp(angDiff(Math.atan2(H.y - b.y, H.x - b.x), a), -b.home * dt, b.home * dt); b.vx = Math.cos(na) * b.sp; b.vy = Math.sin(na) * b.sp; }
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.x < 20 || b.x > 620 || b.y < 30 || b.y > 330 || solidCell(cellC(b.x), cellR(b.y), "shot")) { b.dead = true; puff(b.x, b.y - 8, 3, b.col, { speed: 40, life: 0.25 }); continue; }
    if (!H.dead && H.safe <= 0 && dist(b.x, b.y, H.x, H.y) < H.r + b.r - 3) { hurtHero(b.dmg, b.x - b.vx * 0.1, b.y - b.vy * 0.1); b.dead = true; puff(b.x, b.y - 8, 5, b.col, { speed: 70, glow: true }); }
  }
  prune(EB);
  for (const t of TELE) { t.t += dt; if (t.t >= t.max) { t.dead = true; if (t.fn) t.fn(t); } }
  prune(TELE);
}
function clearBullets(x, y, r) { for (const b of EB) if (dist(b.x, b.y, x, y) < r) { b.dead = true; puff(b.x, b.y - 8, 3, "#fff", { speed: 60, glow: true, life: 0.3 }); } }
// warnings on the floor. kind "circle": x, y, r · "line": x, y to x2, y2, w wide · "spawn": a monster is about to appear
function tele(kind, o, time, fn) { TELE.push(Object.assign({ kind, t: 0, max: time, fn, dead: false }, o)); }

// ---- drawing
function drawGround(ctx) {            // under everything that stands: warnings and fire
  const t = ZS.t;
  for (const w of TELE) {
    const k = w.t / w.max;
    if (w.kind === "circle") {
      ctx.fillStyle = "rgba(255,60,40,0.14)"; ctx.beginPath(); ctx.ellipse(w.x, w.y, w.r, w.r * 0.8, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = "rgba(255,70,40,0.3)"; ctx.beginPath(); ctx.ellipse(w.x, w.y, w.r * k, w.r * 0.8 * k, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = "rgba(255,120,80," + (0.6 + 0.3 * Math.sin(t * 20)) + ")"; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(w.x, w.y, w.r, w.r * 0.8, 0, 0, TAU); ctx.stroke();
    } else if (w.kind === "line") {
      const a = Math.atan2(w.y2 - w.y, w.x2 - w.x), len = dist(w.x, w.y, w.x2, w.y2);
      ctx.save(); ctx.translate(w.x, w.y); ctx.rotate(a);
      ctx.fillStyle = "rgba(255,60,40,0.14)"; ctx.fillRect(0, -w.w / 2, len, w.w);
      ctx.fillStyle = "rgba(255,70,40,0.3)"; ctx.fillRect(0, -w.w / 2 * k, len, w.w * k);
      ctx.strokeStyle = "rgba(255,120,80,0.7)"; ctx.lineWidth = 1.5; ctx.strokeRect(0, -w.w / 2, len, w.w);
      ctx.restore();
    } else if (w.kind === "spawn") {
      ctx.strokeStyle = "rgba(255,90,60," + (0.5 + 0.4 * k) + ")"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(w.x, w.y + 4, 14 * (1.4 - k * 0.6), 7 * (1.4 - k * 0.6), 0, 0, TAU); ctx.stroke();
      ctx.fillStyle = "rgba(60,10,30," + (0.3 + 0.4 * k) + ")"; ctx.beginPath(); ctx.ellipse(w.x, w.y + 4, 10 * k + 2, 5 * k + 1, 0, 0, TAU); ctx.fill();
      if (Math.random() < 0.3) puff(w.x + rnd(-8, 8), w.y + 4, 1, "#ff6a5a", { up: 50, speed: 8, life: 0.35, glow: true });
    }
  }
  for (const p of PATCHES) {
    const a = Math.min(1, (p.max - p.t) * 2);
    ctx.fillStyle = "rgba(255,120,30," + 0.28 * a + ")"; ctx.beginPath(); ctx.ellipse(p.x, p.y + 3, p.r, p.r * 0.6, 0, 0, TAU); ctx.fill();
    for (let i = 0; i < 3; i++) { const fx = p.x + Math.sin(i * 2.1 + p.x) * p.r * 0.5, fh = 5 + Math.sin(t * 13 + i * 1.7 + p.y) * 3; ctx.fillStyle = i === 1 ? "#fff3b0" : "#ffb13b"; ctx.globalAlpha = a; ctx.fillRect(Math.round(fx - 2), Math.round(p.y + 3 - fh), 4, Math.round(fh)); ctx.globalAlpha = 1; }
    addLight(p.x, p.y, 44, 0.6 * a, 0.5);
  }
}
function shotLights() {
  for (const s of SHOTS) addLight(s.x, s.y - 8, s.type === "arrow" ? 22 : 34, 0.55, s.type === "pet" ? 0.4 : 0);
  for (const b of EB) addLight(b.x, b.y - 8, 26, 0.6, 0);
  if (H.S.pet) addLight(AUX.petX, AUX.petY, 46, 0.7, 0.6);
}
// after the darkness, so they glow
function drawShots(ctx) {
  const t = ZS.t;
  for (const s of SHOTS) {
    const x = s.x, y = s.y - 8;
    if (s.type === "wave") {
      const a = Math.min(1, (s.life - s.t) * 6 + 0.25);
      ctx.save(); ctx.translate(x - Math.cos(s.ang) * s.r, y - Math.sin(s.ang) * s.r); ctx.rotate(s.ang); ctx.lineCap = "round";
      ctx.globalAlpha = 0.35 * a; ctx.strokeStyle = "#ffd98a"; ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(0, 0, s.r + 2, -1.05, 1.05); ctx.stroke();
      ctx.globalAlpha = a; ctx.strokeStyle = "#fffbe8"; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, s.r + 2, -0.95, 0.95); ctx.stroke();
      ctx.restore();
    } else if (s.type === "arrow") {
      ctx.strokeStyle = "rgba(255,240,200,0.35)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - s.vx * 0.045, y - s.vy * 0.045); ctx.stroke();
      blit(ctx, "town/arrow.png", x, y, { center: true, scale: 1, rot: s.ang + Math.PI / 4 });
    } else if (s.type === "axe") blit(ctx, "dungeon/axe.png", x, y, { center: true, rot: s.ang });
    else {
      const c = s.type === "pet" ? ["255,150,60", "#fff3b0"] : ["200,130,255", "#f4e4ff"];
      ctx.fillStyle = "rgba(" + c[0] + ",0.35)"; ctx.beginPath(); ctx.arc(x, y, s.r + 4, 0, TAU); ctx.fill();
      ctx.fillStyle = "rgba(" + c[0] + ",0.9)"; ctx.beginPath(); ctx.arc(x, y, s.r, 0, TAU); ctx.fill();
      ctx.fillStyle = c[1]; ctx.beginPath(); ctx.arc(x, y, s.r * 0.5, 0, TAU); ctx.fill();
      if (Math.random() < 0.5) FX.parts.push({ x, y, vx: rnd(-10, 10), vy: rnd(-10, 10), t: 0, max: 0.3, col: "rgb(" + c[0] + ")", size: 2, g: 0, glow: true, drag: 1 });
    }
  }
  for (const b of EB) {
    const x = b.x, y = b.y - 8, pulse = 1 + Math.sin(t * 14 + b.x) * 0.12;
    ctx.fillStyle = "rgba(20,4,10,0.55)"; ctx.beginPath(); ctx.arc(x, y, b.r + 3, 0, TAU); ctx.fill();
    ctx.fillStyle = b.col; ctx.beginPath(); ctx.arc(x, y, (b.r + 1) * pulse, 0, TAU); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(x - 1, y - 1, b.r * 0.45, 0, TAU); ctx.fill();
  }
  for (const k of KEGS) {
    blit(ctx, "town/bomb.png", k.x, k.y - 6 - (k.z || 0), { center: true, rot: k.t * 9 });
    if (k.t >= k.fly && Math.floor(k.t * 14) % 2) { ctx.fillStyle = "rgba(255,255,255,0.6)"; ctx.beginPath(); ctx.arc(k.x, k.y - 6, 9, 0, TAU); ctx.fill(); }
  }
}
// things around the hero that stand in the room (sorted with the rest by y)
function drawAux(ctx, list) {
  const S = H.S;
  for (let i = 0; i < S.orbit; i++) {
    const a = AUX.ang + (i / S.orbit) * TAU, bx = H.x + Math.cos(a) * 36, by = H.y + Math.sin(a) * 30;
    list.push({ y: by + 4, fn: () => { ctx.fillStyle = "rgba(255,255,255,0.25)"; ctx.beginPath(); ctx.arc(bx, by - 8, 8, 0, TAU); ctx.fill(); blit(ctx, "dungeon/dagger.png", bx, by - 8, { center: true, rot: a + Math.PI }); } });
  }
  if (S.pet) list.push({ y: H.y + 1, fn: () => { shadow(ctx, AUX.petX, AUX.petY + 30, 5, 0.25); blit(ctx, "dungeon/bat.png", AUX.petX, AUX.petY, { center: true, scale: 1, tint: "rgba(255,190,60,0.55)", sy: 1 + Math.sin(ZS.t * 18) * 0.12 }); } });
}
