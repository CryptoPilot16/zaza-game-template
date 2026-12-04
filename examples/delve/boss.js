// boss.js: the bosses. A boss is a big monster that works through its list of moves (monsters.js, BOSSES), and
// changes to a harder list when its health falls under a mark. Every move warns first: a circle or a line on the
// floor that fills up. BOSS_MOVES holds the moves; a new one = a function here and its word in a boss's list.
// A move gets (boss, mv, dt): mv.t counts its seconds, mv.step is free to use; it returns true when it is over.

const BEAMS = [];     // lines of fire across the room: { x, y, vert, t, max, dmg }

function makeBoss(f) {
  const n = Math.floor(f / BOSS_EVERY) - 1, def = BOSSES[((n % BOSSES.length) + BOSSES.length) % BOSSES.length], loop = Math.floor(n / BOSSES.length);
  const m = makeMonster("rat", 320, 130, {});
  m.k = { id: def.id, name: def.name, sprite: def.sprite, ai: "boss", coins: 0, col: def.col, tint: def.tint || null, r: def.r };
  m.id = def.id; m.def = def; m.boss = true; m.r = def.r; m.scale = def.scale; m.jumpK = 1; m.spawn = 0.4; m.fly = false;
  m.hp = m.maxHp = Math.round(def.hp * Math.pow(18, loop)); m.dmg = def.dmg * (1 + loop * 0.5);     // the endless dungeon: each round of three is far tougher
  m.phase = 0; m.moveI = 0; m.move = null; m.rest = 1.4; m.loop = loop;
  return m;
}
function bossUpdate(m, dt) {
  const ph = m.def.phases; let pi = 0;
  for (let i = 0; i < ph.length; i++) if (m.hp / m.maxHp <= ph[i].under) pi = i;
  if (pi > m.phase) {
    m.phase = pi; m.moveI = 0; m.move = null; m.rest = 1.3; m.z = 0;
    shake(8); flash(0.35, "255,120,80"); ring(m.x, m.y - 20, 20, 260, 0.7, "255,140,90", 8); clearBullets(m.x, m.y, 900); TELE.length = 0; MQ.pending = 0;
    banner(m.def.name, pi === ph.length - 1 ? "is in a rage" : "grows angry", COL.red); snd("lose", 0.25);
  }
  if (m.rest > 0) { m.rest -= dt; if (m.z <= 0) walk(m, toHero(m), 26, dt); return; }
  if (!m.move) { const list = ph[m.phase].moves; m.move = { name: list[m.moveI % list.length], t: 0, step: 0 }; m.moveI++; }
  const fn = BOSS_MOVES[m.move.name] || BOSS_MOVES.rest;
  const done = fn(m, m.move, dt); m.move.t += dt;
  if (done) { m.move = null; m.rest = Math.max(0.25, 0.6 - 0.12 * m.phase); }
}
const bossGun = (m) => ({ x: m.x, y: m.y - 4 });
function hopMove(m, mv, dt, count, dur) {
  const u = mv.t - mv.step * dur;
  if (!mv.j) { mv.j = { sx: m.x, sy: m.y, tx: clamp(H.x, 84, 556), ty: clamp(H.y, 104, 262) }; tele("circle", { x: mv.j.tx, y: mv.j.ty + 6, r: 60 }, dur * 0.8); }
  const a = dur * 0.3, b = dur * 0.8;
  if (u >= a && u < b) { const k = (u - a) / (b - a); m.x = lerp(mv.j.sx, mv.j.tx, k); m.y = lerp(mv.j.sy, mv.j.ty, k); m.z = Math.sin(k * Math.PI) * 76; m.face = mv.j.tx > mv.j.sx ? 1 : -1; }
  else if (u >= b && !mv.j.hit) {
    mv.j.hit = true; m.x = mv.j.tx; m.y = mv.j.ty; m.z = 0;
    ring(m.x, m.y, 16, 74, 0.4, "255,220,160", 8); shake(7); mark(m.x, m.y + 8, 46); snd("explode", 0.25); puff(m.x, m.y + 6, 22, ["#c8b49a", "#fff"], { speed: 190, life: 0.45 });
    if (dist(m.x, m.y, H.x, H.y) < 60 + H.r) hurtHero(m.dmg * 1.4, m.x, m.y);
    ebRing(m.x, m.y, 8 + m.phase * 3, 112, m.dmg * 0.6, rnd(0, 1), { col: m.def.col });
  }
  if (u >= dur) { mv.step++; mv.j = null; }
  return mv.step >= count;
}
const BOSS_MOVES = {
  rest(m, mv) { return mv.t > 1.3; },
  hop(m, mv, dt) { return hopMove(m, mv, dt, 1, 1.15); },
  hop3(m, mv, dt) { return hopMove(m, mv, dt, 3, 0.8); },
  ring(m, mv) {
    if (mv.step === 0 && mv.t > 0.4) { mv.step = 1; const g = bossGun(m); ebRing(g.x, g.y, 14, 115, m.dmg * 0.6, rnd(0, 1), { col: m.def.col, r: 6 }); snd("shoot", 0.2); ring(g.x, g.y - 10, 10, 50, 0.3, "255,200,160", 5); }
    return mv.t > 0.9;
  },
  ring2(m, mv) {
    const g = bossGun(m);
    for (const [i, at] of [[0, 0.35], [1, 0.7], [2, 1.05]]) if (mv.step === i && mv.t > at) { mv.step++; ebRing(g.x, g.y, 16, 100 + i * 22, m.dmg * 0.6, i * 0.2, { col: m.def.col, r: 6 }); snd("shoot", 0.2); ring(g.x, g.y - 10, 10, 50, 0.3, "255,200,160", 5); }
    return mv.t > 1.5;
  },
  spiral(m, mv, dt) {
    mv.acc = (mv.acc || 0) + dt; mv.a = mv.a == null ? rnd(0, TAU) : mv.a;
    while (mv.acc > 0.1) { mv.acc -= 0.1; mv.a += 0.3; const arms = 2 + Math.min(2, m.phase), g = bossGun(m); for (let i = 0; i < arms; i++) ebul(g.x, g.y, mv.a + (i / arms) * TAU, 118, m.dmg * 0.55, { col: m.def.col }); snd("shoot", 0.06, 0.1); }
    return mv.t > 2.6;
  },
  aim(m, mv) {
    for (const [i, at] of [[0, 0.35], [1, 0.8], [2, 1.25]]) if (mv.step === i && mv.t > at) { mv.step++; const g = bossGun(m), a = Math.atan2(H.y - g.y, H.x - g.x); for (let j = -2; j <= 2; j++) ebul(g.x, g.y, a + j * 0.2, 150, m.dmg * 0.6, { col: m.def.col, r: 6 }); snd("shoot", 0.2); }
    return mv.t > 1.6;
  },
  summon(m, mv) {
    if (mv.step === 0 && mv.t > 0.5) {
      mv.step = 1; let n = 0; for (const o of MON) if (!o.dead && !o.boss) n++;
      const want = Math.min(3 + m.phase, 8 - n - MQ.pending);
      for (let i = 0; i < want; i++) { const a = (i / Math.max(1, want)) * TAU + rnd(0, 1), p = freeSpot(clamp(m.x + Math.cos(a) * 80, 50, 590), clamp(m.y + Math.sin(a) * 64, 76, 290), 9, "mon"); spawnMonster(m.def.calls, p.x, p.y, { noCoins: true, fast: true }); }
      ring(m.x, m.y, 20, 90, 0.5, "200,130,255", 5); snd("powerup", 0.15);
    }
    return mv.t > 1.1;
  },
  charge(m, mv, dt) {
    if (mv.step === 0) {
      const d = dist(m.x, m.y, H.x, H.y) || 1; mv.dx = (H.x - m.x) / d; mv.dy = (H.y - m.y) / d; mv.step = 1; m.face = mv.dx > 0 ? 1 : -1;
      let len = 40; while (len < 620 && !solidCell(cellC(m.x + mv.dx * len), cellR(m.y + mv.dy * len), "shot")) len += 16;
      tele("line", { x: m.x, y: m.y + 6, x2: m.x + mv.dx * len, y2: m.y + 6 + mv.dy * len, w: 58 }, 0.75);
    } else if (mv.step === 1 && mv.t > 0.75) { mv.step = 2; mv.run = 0; snd("jump", 0.2); }
    else if (mv.step === 2) {
      mv.run += dt; mv.acc = (mv.acc || 0) + dt;
      const hit = moveBody(m, mv.dx * 440 * dt, mv.dy * 440 * dt, "mon");
      if (mv.acc > 0.07) { mv.acc = 0; puff(m.x, m.y + 10, 3, "#c8b49a", { speed: 60, life: 0.4 }); ebul(m.x, m.y, Math.atan2(mv.dy, mv.dx) + Math.PI / 2, 62, m.dmg * 0.5, { col: m.def.col, life: 3 }); ebul(m.x, m.y, Math.atan2(mv.dy, mv.dx) - Math.PI / 2, 62, m.dmg * 0.5, { col: m.def.col, life: 3 }); }
      if (hit || mv.run > 1.4) { mv.step = 3; mv.end = mv.t; if (hit) { shake(8); snd("explode", 0.25); puff(m.x, m.y, 20, "#e8dcc8", { speed: 170 }); m.stun = 0.7; } }
    }
    return mv.step === 3 && mv.t > mv.end + 0.2;
  },
  meteor(m, mv) {
    if (mv.step === 0) {
      mv.step = 1;
      const n = 5 + m.phase * 2;
      for (let i = 0; i < n; i++) LATER.push({ t: i * 0.16, fn: () => {
        const x = i % 3 === 0 ? H.x : rnd(60, 580), y = i % 3 === 0 ? H.y : rnd(84, 290), dmg = m.dmg;
        tele("circle", { x, y: y + 4, r: 40 }, 0.9, () => { ring(x, y, 6, 44, 0.35, "255,170,90", 7); puff(x, y - 4, 16, ["#fff3b0", "#ffb13b", "#e8552a"], { speed: 150, life: 0.5, glow: true }); mark(x, y + 4, 26); shake(3); snd("explode", 0.14, 0.08); if (dist(x, y, H.x, H.y) < 40 + H.r - 4) hurtHero(dmg, x, y); });
      } });
    }
    return mv.t > 1.9 + m.phase * 0.3;
  },
  jets(m, mv) {
    if (mv.step === 0) {
      mv.step = 1; const n = 2 + m.phase, vert = m.moveI % 2 === 0;
      for (let i = 0; i < n; i++) {
        const p = vert ? (i === 0 ? H.x : rnd(70, 570)) : (i === 0 ? H.y : rnd(84, 290)), dmg = m.dmg;
        tele("line", vert ? { x: p, y: 54, x2: p, y2: 306, w: 34 } : { x: 34, y: p + 4, x2: 606, y2: p + 4, w: 30 }, 0.95, () => { BEAMS.push({ p, vert, t: 0, max: 0.55, dmg }); snd("explode", 0.16, 0.05); shake(3); });
      }
    }
    return mv.t > 1.9;
  },
};
function beamsUpdate(dt) {
  for (const b of BEAMS) {
    b.t += dt; if (b.t >= b.max) { b.dead = true; continue; }
    if (Math.abs((b.vert ? H.x : H.y) - b.p) < 17 + H.r * 0.5) hurtHero(b.dmg, b.vert ? b.p : H.x, b.vert ? H.y : b.p);
  }
  prune(BEAMS);
}
function drawBeams(ctx) {
  for (const b of BEAMS) {
    const a = 1 - b.t / b.max, w = 30 * (0.6 + 0.4 * a);
    for (const [ww, col] of [[w, "rgba(232,85,42," + 0.75 * a + ")"], [w * 0.6, "rgba(255,177,59," + 0.9 * a + ")"], [w * 0.25, "rgba(255,243,176," + a + ")"]]) { ctx.fillStyle = col; if (b.vert) ctx.fillRect(b.p - ww / 2, 52, ww, 256); else ctx.fillRect(32, b.p - 4 - ww / 2, 576, ww); }
    for (let i = 0; i < 3; i++) { const q = rnd(0, 1); puff(b.vert ? b.p + rnd(-12, 12) : 32 + q * 576, b.vert ? 52 + q * 256 : b.p - 4 + rnd(-12, 12), 1, "#ffb13b", { speed: 60, life: 0.3, glow: true }); }
  }
}
function bossDied(m) {
  EB.length = 0; TELE.length = 0; MQ.pending = 0; BEAMS.length = 0;
  for (const o of MON) if (!o.dead && !o.boss) { o.noCoins = true; killMonster(o); }
  FX.slow = 1.2; flash(0.7, "255,240,200"); shake(9);
  for (let i = 0; i < 7; i++) LATER.push({ t: i * 0.14, fn: () => { const x = m.x + rnd(-40, 40), y = m.y + rnd(-50, 10); ring(x, y, 6, 50, 0.4, "255,220,150", 6); puff(x, y, 18, [m.def.col, "#fff", "#ffd23f"], { speed: 220, life: 0.7, glow: true }); snd("explode", 0.2, 0.05); shake(5); } });
  dropCoins(m.x, m.y, Math.round(40 * FLOOR.coinMul(R.floor)), 70);
  dropItem("heart", m.x - 24, m.y + 10); dropItem("heart", m.x + 24, m.y + 10); dropItem("potion", m.x, m.y + 22);
  banner(m.def.name + " falls", "The way down is open", COL.gold);
  R.bosses++;
}
