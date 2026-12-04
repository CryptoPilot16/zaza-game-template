// enemies.js: the monsters alive in the room (MON). Making one, how each kind moves and attacks (AI: one small
// function per "ai" word of the monster table), taking damage, dying and what it leaves, and drawing them.
// A new behaviour = one more function in AI and its word on a monster's line in monsters.js.

const MON = [];
const MQ = { pending: 0 };          // monsters whose warning ring is still on the floor

function makeMonster(id, x, y, o) {
  o = o || {};
  const k = MONSTER[id] || MONSTER.rat, f = R.floor;
  const m = { k, id: k.id, x, y, r: k.r, hp: 1, maxHp: 1, dmg: k.dmg * FLOOR.dmgMul(f), speed: k.speed, fly: !!k.fly, face: 1, flashT: 0, kx: 0, ky: 0,
    st: "idle", stT: rnd(0.3, 1.2), t2: rnd(1, 3), burn: 0, burnDps: 0, burnT: 0, slow: 0, stun: 0, spawn: 0.18, dead: false, hidden: false, elite: null, z: 0,
    ph: rnd(0, 6), touchT: 0, boss: false, scale: k.scale || 2, hx: 1, hy: 0, orb: Math.random() < 0.5 ? 1 : -1, sa: 0, open: false, alpha: 1, eT: 2, owner: o.owner || null, noCoins: !!o.noCoins, age: 0 };
  let hp = k.hp * FLOOR.hpMul(f);
  if (o.elite) { m.elite = o.elite; hp *= o.elite.hp; if (o.elite.speed) m.speed *= o.elite.speed; m.dmg *= 1.25; }
  m.hp = m.maxHp = Math.round(hp);
  if (k.ai === "mimic") { m.st = "sleep"; m.hidden = true; m.spawn = 0; }
  return m;
}
// a warning ring first, then the monster
function spawnMonster(id, x, y, o) {
  MQ.pending++;
  tele("spawn", { x, y }, (o && o.fast) ? 0.45 : 0.75, () => { MQ.pending--; const p = freeSpot(x, y, (MONSTER[id] || MONSTER.rat).r, "mon"); MON.push(makeMonster(id, p.x, p.y, o)); puff(p.x, p.y, 8, ["#ff6a5a", "#5a2a3a"], { speed: 80, life: 0.35 }); });
}
const aliveCount = () => { let n = Math.max(0, MQ.pending); for (const m of MON) if (!m.dead && !(m.k.ai === "mimic" && m.st === "sleep")) n++; return n; };

function walk(m, d, speed, dt) { if (Math.abs(d.x) > 0.15) m.face = d.x > 0 ? 1 : -1; return moveBody(m, d.x * speed * dt, d.y * speed * dt, "mon"); }
function toHero(m) { if (m.fly) { const d = dist(m.x, m.y, H.x, H.y) || 1; return { x: (H.x - m.x) / d, y: (H.y - m.y) / d }; } return flowDir(m.x, m.y, H.x, H.y); }
const away = (m) => { const d = dist(m.x, m.y, H.x, H.y) || 1; return { x: (m.x - H.x) / d, y: (m.y - H.y) / d }; };
const sees = (m) => clearLine(m.x, m.y, H.x, H.y);

const AI = {
  chase(m, dt) { const d = toHero(m), w = Math.sin(m.age * 5 + m.ph) * 0.4; walk(m, { x: d.x - d.y * w, y: d.y + d.x * w }, m.speed, dt); },
  hop(m, dt) {
    m.stT -= dt;
    if (m.st === "hop") { walk(m, { x: m.hx, y: m.hy }, m.speed, dt); m.z = Math.sin((1 - m.stT / 0.36) * Math.PI) * 7 * m.scale; if (m.stT <= 0) { m.st = "idle"; m.stT = rnd(0.3, 0.75); m.z = 0; puff(m.x, m.y + 5, 3, "#c8b49a", { speed: 30, life: 0.25 }); } }
    else if (m.stT <= 0) { const d = toHero(m); m.hx = d.x; m.hy = d.y; m.st = "hop"; m.stT = 0.36; }
  },
  swoop(m, dt) {
    m.stT -= dt;
    if (m.st === "dive") { walk(m, { x: m.hx, y: m.hy }, 240, dt); if (m.stT <= 0) { m.st = "idle"; m.stT = rnd(1.1, 2.1); } return; }
    if (m.st === "wind") { if (m.stT <= 0) { const d = toHero(m); m.hx = d.x; m.hy = d.y; m.st = "dive"; m.stT = 0.6; } return; }
    const a = Math.atan2(m.y - H.y, m.x - H.x) + m.orb * 0.5, tx = H.x + Math.cos(a) * 95, ty = H.y + Math.sin(a) * 78, d = dist(m.x, m.y, tx, ty) || 1;
    walk(m, { x: (tx - m.x) / d, y: (ty - m.y) / d }, m.speed, dt);
    if (m.stT <= 0) { m.st = "wind"; m.stT = 0.35; }
  },
  shoot(m, dt) {
    m.stT -= dt;
    const d = dist(m.x, m.y, H.x, H.y), see = sees(m);
    if (m.st === "aim") {
      if (m.stT <= 0) { const a = Math.atan2(H.y - m.y, H.x - m.x), n = R.floor >= 6 ? 3 : 1; for (let i = 0; i < n; i++) ebul(m.x, m.y, a + (i - (n - 1) / 2) * 0.24, 130, m.dmg, { col: "#b6ff5a" }); snd("shoot", 0.08); m.st = "idle"; m.stT = rnd(1.5, 2.3); }
      return;
    }
    if (d < 100) walk(m, away(m), m.speed, dt); else if (d > 215 || !see) walk(m, toHero(m), m.speed, dt); else { const w = away(m); walk(m, { x: -w.y * m.orb, y: w.x * m.orb }, m.speed * 0.6, dt); }
    if (m.stT <= 0 && d < 300 && see) { m.st = "aim"; m.stT = 0.45; }
  },
  charge(m, dt) {
    m.stT -= dt;
    if (m.st === "wind") { if (m.stT <= 0) { m.st = "run"; m.stT = 0.75; snd("jump", 0.1); } return; }
    if (m.st === "run") {
      const hit = walk(m, { x: m.hx, y: m.hy }, 330, dt);
      if (Math.random() < 0.5) puff(m.x, m.y + 5, 1, "#c8b49a", { speed: 20, life: 0.3 });
      if (hit) { m.st = "idle"; m.stun = 0.8; m.stT = 0.8; shake(3); puff(m.x, m.y, 8, "#e8dcc8", { speed: 90 }); snd("hit", 0.2); } else if (m.stT <= 0) { m.st = "idle"; m.stT = rnd(0.8, 1.4); }
      return;
    }
    walk(m, toHero(m), m.speed, dt);
    if (m.stT <= 0 && dist(m.x, m.y, H.x, H.y) < 240 && sees(m)) { const d = dist(m.x, m.y, H.x, H.y) || 1; m.hx = (H.x - m.x) / d; m.hy = (H.y - m.y) / d; m.st = "wind"; m.stT = 0.6; tele("line", { x: m.x, y: m.y + 3, x2: m.x + m.hx * 250, y2: m.y + 3 + m.hy * 250, w: 22 }, 0.6); }
  },
  slam(m, dt) {
    m.stT -= dt; m.t2 -= dt;
    if (m.st === "wind") {
      if (m.stT <= 0) {
        ring(m.x, m.y, 10, 64, 0.35, "255,200,140", 6); shake(5); mark(m.x, m.y + 4, 40); snd("explode", 0.2); puff(m.x, m.y + 4, 14, "#c8b49a", { speed: 150, life: 0.4 });
        if (dist(m.x, m.y, H.x, H.y) < 62 + H.r) hurtHero(m.dmg * 1.3, m.x, m.y);
        if (R.floor >= 9) ebRing(m.x, m.y, 8, 110, m.dmg * 0.6, rnd(0, 1), { col: "#ffb13b" });
        m.st = "idle"; m.stT = 1.2;
      }
      return;
    }
    const d = dist(m.x, m.y, H.x, H.y);
    walk(m, toHero(m), m.speed, dt);
    if (d < 58 && m.stT <= 0) { m.st = "wind"; m.stT = 0.7; tele("circle", { x: m.x, y: m.y + 4, r: 62 }, 0.7); }
    else if (d > 140 && m.t2 <= 0 && sees(m)) { m.t2 = 3.2; ebul(m.x, m.y, Math.atan2(H.y - m.y, H.x - m.x), 150, m.dmg, { r: 8, col: "#c9b49c" }); snd("shoot", 0.1); }
  },
  phase(m, dt) {
    m.stT -= dt;
    if (m.st === "idle") { walk(m, toHero(m), m.speed, dt); m.alpha = 1; if (m.stT <= 0) { m.st = "out"; m.stT = 0.5; } }
    else if (m.st === "out") { m.alpha = Math.max(0.1, m.stT / 0.5); if (m.stT <= 0) { m.hidden = true; m.st = "gone"; m.stT = 0.6; m.alpha = 0; } }
    else if (m.st === "gone") { if (m.stT <= 0) { const a = rnd(0, TAU); m.x = clamp(H.x + Math.cos(a) * 74, 44, 596); m.y = clamp(H.y + Math.sin(a) * 60, 66, 296); m.st = "in"; m.stT = 0.6; } }
    else if (m.st === "in") { m.alpha = 0.15 + 0.5 * (1 - m.stT / 0.6); m.face = H.x > m.x ? 1 : -1; if (m.stT <= 0) { m.hidden = false; m.alpha = 1; const d = toHero(m); m.hx = d.x; m.hy = d.y; m.st = "lunge"; m.stT = 0.45; snd("jump", 0.08); } }
    else { walk(m, { x: m.hx, y: m.hy }, 215, dt); if (m.stT <= 0) { m.st = "idle"; m.stT = rnd(1.6, 2.4); } }
  },
  summon(m, dt) {
    m.stT -= dt; m.t2 -= dt;
    if (m.st === "cast") {
      if (Math.random() < 0.4) puff(m.x + rnd(-12, 12), m.y + 4, 1, "#c486ff", { up: 60, speed: 8, life: 0.5, glow: true });
      if (m.stT <= 0) { let n = 0; for (const o of MON) if (!o.dead && o.owner === m) n++; if (n < 4) for (let i = 0; i < 2; i++) { const p = freeSpot(m.x + rnd(-30, 30), m.y + rnd(-26, 26), 8, "mon"); spawnMonster(R.floor >= 10 ? "bat" : m.k.calls, p.x, p.y, { owner: m, noCoins: true, fast: true }); } m.st = "idle"; m.stT = 4.6; }
      return;
    }
    const d = dist(m.x, m.y, H.x, H.y);
    if (d < 125) walk(m, away(m), m.speed, dt); else if (d > 250 || !sees(m)) walk(m, toHero(m), m.speed, dt);
    if (m.t2 <= 0 && d < 320 && sees(m)) { m.t2 = 2.8; ebul(m.x, m.y, Math.atan2(H.y - m.y, H.x - m.x), 86, m.dmg, { home: 1.5, col: "#c486ff", r: 6, life: 5 }); snd("shoot", 0.08); }
    if (m.stT <= 0) { m.st = "cast"; m.stT = 1; }
  },
  guard(m, dt) {
    m.stT -= dt;
    const a = Math.atan2(H.y - m.y, H.x - m.x);
    if (m.st === "wind") { m.open = true; if (m.stT <= 0) { m.st = "thrust"; m.stT = 0.22; } return; }
    if (m.st === "thrust") { walk(m, { x: m.hx, y: m.hy }, 270, dt); if (m.stT <= 0) { m.st = "idle"; m.stT = 1; } return; }
    m.open = m.stT > 0.55;        // just after a thrust the shield is still down
    m.sa += clamp(angDiff(a, m.sa), -2.3 * dt, 2.3 * dt);
    walk(m, toHero(m), m.speed, dt);
    if (dist(m.x, m.y, H.x, H.y) < 48 && m.stT <= 0) { m.st = "wind"; m.stT = 0.45; m.hx = Math.cos(a); m.hy = Math.sin(a); }
  },
  bomber(m, dt) {
    if (m.st === "fuse") { m.stT -= dt; if (m.stT <= 0) { m.noCoins = true; explode(m.x, m.y, 54, m.dmg * 2, m.dmg); killMonster(m); } return; }
    walk(m, toHero(m), m.speed, dt);
    if (dist(m.x, m.y, H.x, H.y) < 42) { m.st = "fuse"; m.stT = 0.7; tele("circle", { x: m.x, y: m.y + 4, r: 54 }, 0.7); snd("click", 0.2); }
  },
  mimic(m, dt) {
    if (m.st === "sleep") { if (dist(m.x, m.y, H.x, H.y) < 52) wakeMimic(m); return; }
    AI.hop(m, dt);
  },
};
function wakeMimic(m) { if (m.st !== "sleep") return; m.st = "idle"; m.stT = 0.45; m.hidden = false; popText(m.x, m.y - 30, "Mimic!", COL.red, 20); snd("hurt", 0.2); shake(3); puff(m.x, m.y - 8, 10, "#b98552", { speed: 100 }); if (RM && !RM.cleared) RM.locked = true; }

// a boss that touches the hero throws them clear of it, never into a wall
function shoveHero(m) {
  const a0 = Math.atan2(H.y - m.y, H.x - m.x), far = m.r + H.r + 18;
  for (const da of [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8, 2.4, -2.4, Math.PI]) {
    const tx = m.x + Math.cos(a0 + da) * far, ty = m.y + Math.sin(a0 + da) * far;
    if (tx < 40 || tx > 600 || ty < 62 || ty > 300 || boxHits(tx, ty, H.r * 0.78, H.r * 0.6, "hero")) continue;
    GHOSTS.push({ x: H.x, y: H.y, t: 0, flip: H.face < 0, rot: 0 }); moveBody(H, tx - H.x, ty - H.y, "hero"); return;
  }
}

function monstersUpdate(dt) {
  for (const m of MON) {
    if (m.dead) continue;
    m.flashT -= dt; m.touchT -= dt; m.age += dt;
    if (m.spawn > 0) { m.spawn -= dt; continue; }
    if (m.burn > 0) {
      m.burn -= dt; m.burnT -= dt;
      if (m.burnT <= 0) { m.burnT = 0.5; damageMonster(m, m.burnDps * 0.5, false, 0, true, 0, "#ffb13b"); if (m.dead) continue; }
      if (Math.random() < dt * 12) puff(m.x + rnd(-m.r, m.r), m.y - rnd(4, 18), 1, pickOf(["#ffb13b", "#e8552a"]), { up: 40, speed: 10, life: 0.4, glow: true });
    }
    if (Math.abs(m.kx) + Math.abs(m.ky) > 2) { moveBody(m, m.kx * dt, m.ky * dt, "mon"); const k = Math.max(0, 1 - dt * 9); m.kx *= k; m.ky *= k; }
    if (m.stun > 0) { m.stun -= dt; continue; }
    let edt = dt; if (m.slow > 0) { m.slow -= dt; edt = dt * (m.boss ? 0.85 : 0.55); }
    if (m.boss) bossUpdate(m, edt); else (AI[m.k.ai] || AI.chase)(m, edt);
    if (m.dead) continue;
    if (m.elite && m.elite.ring) { m.eT -= edt; if (m.eT <= 0) { m.eT = m.elite.ring; ebRing(m.x, m.y, 6, 105, m.dmg * 0.6, rnd(0, 1), { col: "#ff8a3c" }); ring(m.x, m.y - 6, 4, 22, 0.25, "255,140,60", 3); } }
    if (!m.hidden && m.z < 12 && dist(m.x, m.y, H.x, H.y) < m.r + H.r - 3) {
      const hurt = hurtHero(m.dmg, m.x, m.y);
      if (hurt && m.boss && !H.dead) shoveHero(m);
      if (H.S.thorns && m.touchT <= 0) { m.touchT = 0.5; damageMonster(m, H.S.thorns * 15 + H.dmg * 0.3, false, Math.atan2(m.y - H.y, m.x - H.x), true, 1.5); }
    }
    if (!m.fly && !m.boss && !m.dead && boxHits(m.x, m.y, 2, 2, "mon")) { const p = freeSpot(m.x, m.y, m.r, "mon"); m.x = p.x; m.y = p.y; }
  }
  // keep them from standing in each other
  for (let i = 0; i < MON.length; i++) for (let j = i + 1; j < MON.length; j++) {
    const a = MON[i], b = MON[j]; if (a.dead || b.dead || a.boss || b.boss || a.spawn > 0 || b.spawn > 0 || a.fly !== b.fly || a.st === "sleep" || b.st === "sleep") continue;
    const d = dist(a.x, a.y, b.x, b.y), min = (a.r + b.r) * 0.8;
    if (d < min && d > 0.01) { const p = ((min - d) / d) * 0.5 * Math.min(1, dt * 10); const px = (a.x - b.x) * p, py = (a.y - b.y) * p; moveBody(a, px, py, "mon"); moveBody(b, -px, -py, "mon"); }
  }
  prune(MON);
}

// ang = the way the hit travels. direct = it can't be blocked by a shield. Returns "block" if a shield stopped it.
function damageMonster(m, dmg, crit, ang, direct, knock, col) {
  if (m.dead || m.spawn > 0 || (m.hidden && m.st !== "sleep")) return false;
  if (m.st === "sleep") wakeMimic(m);
  if (!direct && m.k.ai === "guard" && !m.open && m.stun <= 0 && Math.abs(angDiff(m.sa, ang + Math.PI)) < 1.15) {
    puff(m.x + Math.cos(m.sa) * 10, m.y - 10 + Math.sin(m.sa) * 6, 4, "#dfe6f5", { speed: 90, life: 0.2, glow: true }); snd("click", 0.15, 0.08); m.flashT = 0.04;
    if (Math.random() < 0.25) popText(m.x, m.y - 32, "Blocked", "#b9c4d8", 14);
    return "block";
  }
  if (m.inv) return false;
  if (m.boss || m.elite) dmg *= 1 + H.S.giant;
  dmg = Math.max(1, Math.round(dmg));
  m.hp -= dmg; R.dealt += dmg;
  if (!m.boss) m.flashT = 0.09; else if (m.flashT < -0.22) m.flashT = 0.07;      // a boss under steady fire blinks, it does not stay white
  if (col) { if (Math.random() < 0.6) popText(m.x, m.y - m.r * 2 - 8, dmg, col, 13); }
  else popText(m.x, m.y - m.r * 2 - 8, crit ? dmg + "!" : dmg, crit ? COL.gold : "#fff", crit ? 22 : 15);
  if (knock && !m.boss && !(m.elite && m.elite.heavy)) { m.kx += Math.cos(ang) * 95 * knock; m.ky += Math.sin(ang) * 95 * knock; }
  if (!col) { puff(m.x, m.y - 8, crit ? 6 : 3, "#fff", { ang, spread: 0.7, speed: 120, life: 0.22 }); snd("hit", crit ? 0.16 : 0.09, 0.05); if (crit) shake(2); }
  if (m.hp <= 0) killMonster(m);
  return true;
}
function killMonster(m) {
  if (m.dead) return; m.dead = true; R.kills++;
  const k = m.k, S = H.S, big = m.boss || m.elite || m.scale > 2;
  puff(m.x, m.y - 8, big ? 26 : 12, [k.col || "#fff", "#fff", "#5a2a3a"], { speed: big ? 190 : 120, life: 0.5, g: 200, up: 50 });
  ring(m.x, m.y - 6, 4, big ? 44 : 22, 0.3, "255,255,255", 3); mark(m.x, m.y + 4, m.r + 4, "60,10,30", 14);
  snd(big ? "explode" : "hit", big ? 0.2 : 0.16, 0.04); shake(big ? 4 : 1.5);
  if (!m.noCoins && k.coins) dropCoins(m.x, m.y, Math.max(1, Math.round(k.coins * FLOOR.coinMul(R.floor) * (m.elite ? 3 : 1) * rnd(0.7, 1.3))));
  if (!m.noCoins && !m.boss) { const v = Math.random(); if (v < (m.elite ? 0.3 : 0.035)) dropItem("heart", m.x, m.y); else if (v > (m.elite ? 0.9 : 0.985)) dropItem(Math.random() < 0.5 ? "key" : "potion", m.x, m.y); }
  if (m.id === "mimic") { dropItem("potion", m.x - 10, m.y); dropItem("key", m.x + 10, m.y); }
  if (S.lifesteal) healHero(S.lifesteal);
  if (S.bloodlust) { H.lust = Math.min(8 * S.bloodlust, H.lust + S.bloodlust); H.lustT = 4; }
  if (k.split) for (let i = 0; i < 2; i++) { const p = freeSpot(m.x + (i ? 12 : -12), m.y + rnd(-6, 6), 9, "mon"), c = makeMonster(k.split, p.x, p.y, {}); c.kx = (i ? 1 : -1) * 120; MON.push(c); }
  if (m.boss) bossDied(m);
}

// ---- drawing: each monster is one entry in the list of things sorted by y
function drawMonsters(ctx, list) {
  const t = ZS.t;
  for (const m of MON) {
    if (m.dead) continue;
    const k = m.k, sleeping = m.st === "sleep";
    if (m.boss) addLight(m.x, m.y - 30, 150, 0.75, 0.2); else if (!sleeping) addLight(m.x, m.y - 8, m.elite ? 54 : 30 + m.r, m.elite ? 0.6 : 0.4, 0);     // never lost in the dark
    list.push({ y: m.y + m.r * 0.6, fn: () => {
      const feet = m.y + m.r * 0.75, sc = m.scale, half = 8 * sc;
      let alpha = m.alpha * (m.spawn > 0 ? 1 - m.spawn / 0.18 : 1);
      if (m.hidden && !sleeping && m.st !== "in") return;
      if (m.elite) { ctx.strokeStyle = m.elite.col; ctx.lineWidth = 2; ctx.globalAlpha = 0.5 + 0.3 * Math.sin(t * 6 + m.ph); ctx.beginPath(); ctx.ellipse(m.x, feet - 2, m.r + 8 + Math.sin(t * 6 + m.ph) * 2, (m.r + 8) * 0.5, 0, 0, TAU); ctx.stroke(); ctx.globalAlpha = 0.12; ctx.fillStyle = m.elite.col; ctx.fill(); ctx.globalAlpha = 1; }
      if (!m.fly || m.boss) shadow(ctx, m.x, feet - 1, m.r * (1 - m.z / 80), 0.35 * alpha); else shadow(ctx, m.x, feet + 12, m.r * 0.7, 0.2 * alpha);
      let jx = 0, sy = 1 + Math.sin(t * 4 + m.ph) * 0.04, sx = 1;
      if (m.st === "wind" || m.st === "fuse" || m.st === "aim" || m.st === "cast") jx = Math.sin(t * 70) * 1.5;
      if (k.ai === "hop" || k.ai === "mimic" || (m.boss && m.jumpK != null)) { if (m.st === "idle" && m.stT < 0.25) { sy = 0.82; sx = 1.14; } else if (m.z > 2) { sy = 1.12; sx = 0.92; } }
      if (m.fly && !m.boss) sy = 1 + Math.sin(t * 16 + m.ph) * 0.1;
      const lift = m.z + (m.fly && !m.boss ? 12 + Math.sin(t * 5 + m.ph) * 2 : 0);
      const tint = m.flashT > 0 ? (m.boss ? "rgba(255,255,255,0.7)" : "#ffffff") : m.st === "fuse" && Math.floor(t * 16) % 2 ? "rgba(255,60,40,0.7)" : !m.boss && (m.slow > 0 || m.stun > 1) ? "rgba(120,190,255,0.45)" : k.tint;
      const sprite = sleeping ? "dungeon/chest_closed.png" : k.sprite;
      const shield = k.ai === "guard" ? () => blit(ctx, k.carry, m.x + Math.cos(m.sa) * (m.open ? 4 : 10), feet - 12 + Math.sin(m.sa) * 6, { center: true, alpha, rot: m.open ? 0.6 : 0 }) : null;
      if (shield && Math.sin(m.sa) < 0) shield();
      blit(ctx, sprite, m.x + jx, feet - lift, { scale: sc, flip: m.face < 0 && !sleeping, alpha, tint, sx, sy });
      if (shield && Math.sin(m.sa) >= 0) shield();
      if (m.boss && m.def.crown) drawIcon(ctx, "crown_a", m.x + jx, feet - lift - half * 2 * sy + 20 + Math.sin(t * 3) * 1.5, 34, COL.gold);
      if (m.boss && m.slow > 0) for (let i = 0; i < 2; i++) { ctx.fillStyle = "rgba(170,220,255,0.8)"; ctx.fillRect(Math.round(m.x + Math.sin(t * 3 + i * 3) * m.r), Math.round(feet - 20 - ((t * 30 + i * 37) % 60)), 3, 3); }
      if (k.ai === "bomber") blit(ctx, k.carry, m.x + m.face * 9, feet - 14 - lift, { center: true, scale: 1, alpha });
      if (m.st === "aim" || (m.st === "wind" && k.ai === "swoop")) txt("!", m.x, feet - half * 2 - 16 - lift, 20, COL.red, "center");
      if (m.stun > 0 && !m.boss) for (let i = 0; i < 3; i++) { const a = t * 5 + i * 2.1; ctx.fillStyle = COL.gold; ctx.fillRect(Math.round(m.x + Math.cos(a) * 9) - 1, Math.round(feet - half * 2 - 4 + Math.sin(a) * 3), 3, 3); }
      if (!m.boss && !sleeping && (m.hp < m.maxHp || m.elite)) { const w = m.elite ? 26 : 18, x0 = Math.round(m.x - w / 2), y0 = Math.round(feet - half * 2 - 7 - lift); ctx.fillStyle = "#1a0f0c"; ctx.fillRect(x0 - 1, y0 - 1, w + 2, 5); ctx.fillStyle = m.elite ? m.elite.col : "#e8483c"; ctx.fillRect(x0, y0, Math.max(0, Math.round(w * m.hp / m.maxHp)), 3); }
      if (m.elite) txt(m.elite.name, m.x, feet - half * 2 - 22 - lift, 14, m.elite.col, "center");
    } });
  }
}
