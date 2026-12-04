// enemies.js: the enemies on the field: letting one out, walking it down its lane (or flying it straight to the
// gate), slows, freezes, burns and shields, how a hit is worked out (armour stops bullets, insulation stops
// energy), what happens when one dies (gold, Carriers splitting) and the three bosses' tricks.

const TMP = { x: 0, y: 0, ang: 0, nx: 0, ny: 0 };

function spawnEnemy(kind, laneIdx, d0, wave) {
  const def = ENEMIES[kind]; if (!def || !B.map) return null;
  laneIdx = clamp(laneIdx | 0, 0, B.map.lane.length - 1);
  const path = def.fly ? B.map.air[laneIdx] : B.map.lane[laneIdx], mul = waveHp(Math.max(1, wave || B.wave || 1));
  const e = {
    id: ++B.ids, kind, def, lane: laneIdx, path, d: d0 || 0, off: def.boss ? 0 : ZS.rand(-9, 9), rad: enemyRad(def),
    hp: Math.round(def.hp * mul), max: Math.round(def.hp * mul), shield: 0, shieldMax: 0, shieldT: 0,
    slow: 0, slowT: 0, stun: 0, iced: false, brittle: 0, brittleT: 0, burn: 0, burnT: 0, burnTick: 0, reveal: 0, flash: 0,
    wob: ZS.rand(TAU), x: 0, y: 0, ang: 0, tang: null, alive: true, wave: wave || B.wave, trickT: 4, healT: ZS.rand(0, 1), speedMul: 1,
  };
  if (def.shield) { e.shieldMax = Math.round(def.shield * mul); e.shield = e.shieldMax; }
  lanePos(path, e.d, TMP); e.x = TMP.x + TMP.nx * e.off; e.y = TMP.y + TMP.ny * e.off; e.ang = TMP.ang;
  B.enemies.push(e);
  if (def.boss) { fxShake(4); snd("explode", 0.2, 0.5); }
  return e;
}
// how far an enemy still has to go to the gate, in pixels
const toGo = (e) => e.path.len - e.d;

// Deal damage. dtype: "bullet" | "blast" | "energy" | "fire". o: { pierce, shieldx, tower (a tower's hit: it can
// be a lucky one), big (always show the number) }. Returns the health taken.
function hurt(e, dmg, dtype, o) {
  if (!e.alive || !(dmg > 0)) return 0;
  o = o || {};
  if (dtype === "bullet" && e.def.armor && !o.pierce) dmg *= 1 - e.def.armor;
  if (dtype === "energy" && e.def.resist) dmg *= 1 - e.def.resist;
  if (e.brittleT > 0) dmg *= 1 + e.brittle;
  let lucky = false;
  if (o.tower && has("crit") && Math.random() < perk("crit")) { dmg *= 2; lucky = true; }
  if (o.crit) { dmg *= 2.5; lucky = true; }
  if (e.shield > 0) {
    const k = o.shieldx || 1;
    e.shield -= dmg * k; e.shieldT = 0;
    if (e.shield > 0) { e.flash = Math.max(e.flash, 0.05); return 0; }
    dmg = -e.shield / k; e.shield = 0;
    fxRing(e.x, e.y, e.rad, e.rad + 14, 0.3, "rgba(190,235,255,0.9)", 2); fxBurst(e.x, e.y, 8, "#bfeaff", 80, 1.8, 0.3); snd("hit", 0.15);
  }
  dmg = Math.min(dmg, e.hp);
  e.hp -= dmg; e.flash = 0.12;
  if (lucky || o.big) fxPop(e.x, e.y - e.rad - 6, Math.round(dmg) + (lucky ? "!" : ""), lucky ? COL.gold : COL.white, lucky ? 15 : 13);
  if (e.hp <= 0.5) killEnemy(e);
  return dmg;
}
function slowEnemy(e, amount, secs) {
  if (!e.alive) return;
  if (e.def.resist) amount *= 1 - e.def.resist;
  if (e.def.boss) amount *= 0.5;
  if (amount >= e.slow || e.slowT <= 0) e.slow = amount;
  e.slowT = Math.max(e.slowT, secs);
}
function stunEnemy(e, secs, iced) {
  if (!e.alive) return;
  if (e.def.boss) secs *= 0.4;
  if (secs > e.stun) { e.stun = secs; e.iced = !!iced; }
}
function burnEnemy(e, dps, secs) { if (!e.alive) return; e.burn = Math.max(e.burn, dps); e.burnT = Math.max(e.burnT, secs); }

function killEnemy(e) {
  if (!e.alive) return;
  e.alive = false;
  const def = e.def, gold = Math.max(1, Math.round(def.gold * (1 + perk("bounty"))));
  addGold(gold); B.stats.kills++;
  fxPop(e.x, e.y - e.rad - 2, "+" + gold, COL.green, def.boss ? 20 : 13);
  if (def.boss) {
    for (let i = 0; i < 5; i++) fxExplode(e.x + ZS.rand(-22, 22), e.y + ZS.rand(-18, 18), 30 + i * 4, true);
    fxDecal(e.x, e.y, "scorch", 0.9); fxShake(7); snd("explode", 0.35, 0.2);
    B.note = { text: def.name + " destroyed!", t: 3 };
  } else if (!def.art.startsWith("enemy")) {
    fxExplode(e.x, e.y, e.rad * 1.1, e.rad > 18); if (!def.fly) fxDecal(e.x, e.y, "scorch", 0.4 + e.rad / 60); snd("explode", 0.18, 0.1);
  } else {
    fxBurst(e.x, e.y, 7, def.tint || "#d9e2c0", 70, 2, 0.35); fxSmoke(e.x, e.y, 2, "rgba(230,230,220,0.5)"); snd("hit", 0.12, 0.05);
  }
  if (def.split) { // a Carrier lets its Runners out where it stood
    for (let i = 0; i < def.split[1]; i++) { const c = spawnEnemy(def.split[0], e.lane, Math.max(0, e.d - i * 9), e.wave); if (c) { B.left[e.wave] = (B.left[e.wave] || 0) + 1; c.x = e.x; c.y = e.y; } }
    fxRing(e.x, e.y, 4, 26, 0.3, "rgba(255,255,255,0.8)", 2);
  }
  waveMinus(e.wave);
}

function enemiesTick(dt) {
  const hardSpeed = B.hard ? RULES.hard.speed : 1;
  for (const e of B.enemies) {
    if (!e.alive) continue;
    const def = e.def;
    e.flash = Math.max(0, e.flash - dt); e.reveal = Math.max(0, e.reveal - dt);
    if (e.slowT > 0) { e.slowT -= dt; if (e.slowT <= 0) e.slow = 0; }
    if (e.brittleT > 0) e.brittleT -= dt;
    if (e.burnT > 0) { // fire eats health four times a second, armour or not
      e.burnT -= dt; e.burnTick -= dt;
      if (e.burnTick <= 0) { e.burnTick = 0.25; hurt(e, e.burn * 0.25, "fire"); if (!e.alive) continue; }
      if (e.burnT <= 0) e.burn = 0;
    }
    if (e.shieldMax && def.boss && e.shield < e.shieldMax) { e.shieldT += dt; if (e.shieldT > 6) e.shield = Math.min(e.shieldMax, e.shield + e.shieldMax * 0.2 * dt); }
    if (e.stun > 0) e.stun -= dt;
    else {
      e.d += def.speed * hardSpeed * e.speedMul * (1 - clamp(e.slow, 0, 0.9)) * dt;
      e.wob += dt * (def.fly ? 4 : 6 + def.speed * 0.16) * (1 - e.slow * 0.6);
    }
    lanePos(e.path, e.d, TMP);
    const tx = TMP.x + TMP.nx * e.off, ty = TMP.y + TMP.ny * e.off, k = Math.min(1, dt * 9);
    e.x += (tx - e.x) * k; e.y += (ty - e.y) * k;
    let da = TMP.ang - e.ang; while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU;
    e.ang += da * Math.min(1, dt * 8);
    if (def.heal) healTick(e, dt);
    if (def.trick) trickTick(e, dt);
    if (def.turret && !def.trick) e.tang = e.ang + Math.sin(e.wob * 0.2) * 0.5;
    if (e.d >= e.path.len) { e.alive = false; gateHit(e); waveMinus(e.wave); }
  }
  for (let i = B.enemies.length - 1; i >= 0; i--) if (!B.enemies[i].alive) B.enemies.splice(i, 1);
}
function healTick(e, dt) {
  e.healT += dt;
  if (e.healT < e.def.heal.every) return;
  e.healT = 0;
  for (const o of B.enemies) {
    if (o === e || !o.alive || o.def.boss || o.def.fly || o.hp >= o.max) continue;
    if (Math.hypot(o.x - e.x, o.y - e.y) > e.def.heal.r) continue;
    o.hp = Math.min(o.max, o.hp + o.max * e.def.heal.pct);
    fxPart(o.x, o.y - o.rad, 0, -18, 0.5, 2, "#7dfa8c", {});
  }
}
// What the bosses do besides walking.
function trickTick(e, dt) {
  const trick = e.def.trick;
  e.trickT -= dt;
  if (trick === "jam") { // the Iron Mule shoots the nearest tower: it stops working for a while
    let best = null, bd = 170;
    for (const t of B.towers) { const d = Math.hypot(t.x - e.x, t.y - e.y); if (d < bd) { bd = d; best = t; } }
    if (best) { const want = Math.atan2(best.y - e.y, best.x - e.x); let da = want - (e.tang == null ? e.ang : e.tang); while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU; e.tang = (e.tang == null ? e.ang : e.tang) + da * Math.min(1, dt * 4); }
    if (e.trickT <= 0 && best) { e.trickT = 6.5; B.shots.push({ type: "jam", x: e.x, y: e.y, t: best, speed: 240 }); snd("shoot", 0.2); fxBurst(e.x, e.y, 5, "#ffd23f", 60, 2, 0.25); }
  } else if (trick === "drop") { // the Storm Crow drops soldiers on the road under it
    if (e.trickT <= 0) {
      e.trickT = 5.5;
      const lane = B.map.lane[e.lane], near = laneNearest(lane, e.x, e.y);
      for (let i = 0; i < 3; i++) { const c = spawnEnemy("grunt", e.lane, Math.max(0, near.d - i * 12), e.wave); if (c) { B.left[e.wave] = (B.left[e.wave] || 0) + 1; c.x = e.x; c.y = e.y; } }
      fxRing(e.x, e.y, 6, 30, 0.4, "rgba(255,255,255,0.8)", 2); snd("jump", 0.15);
    }
  } else if (trick === "escort") { // the Warden calls two Ironclads to its side, and hurries when half dead
    e.tang = e.ang + Math.sin(e.wob * 0.3) * 0.8;
    if (e.hp < e.max * 0.5 && e.speedMul === 1) { e.speedMul = 1.5; B.note = { text: "The Warden is furious!", t: 2.5 }; fxRing(e.x, e.y, 10, 60, 0.5, "rgba(255,90,60,0.9)", 3); }
    if (e.trickT <= 0) {
      e.trickT = 8;
      for (let i = 0; i < 2; i++) { const c = spawnEnemy("heavy", e.lane, Math.max(0, e.d - 14 - i * 12), e.wave); if (c) B.left[e.wave] = (B.left[e.wave] || 0) + 1; }
      fxRing(e.x, e.y, 8, 40, 0.4, "rgba(255,210,63,0.8)", 2);
    }
  }
}
// everything within r of a point (for blasts, pulses and powers). air: true = planes too, "only" = planes only
function enemiesNear(x, y, r, air) {
  const out = [];
  for (const e of B.enemies) {
    if (!e.alive || (e.def.fly && !air)) continue;
    if (Math.hypot(e.x - x, e.y - y) <= r + e.rad * 0.5) out.push(e);
  }
  return out;
}
