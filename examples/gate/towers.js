// towers.js: building, upgrading, specialising and selling towers, how a tower picks its target (first, strong
// or close), and how each of the five kinds fires. The numbers come from TOWERS in data.js; the permanent upgrades
// from the tree are added here (damage, range, cheaper upgrades).

// the numbers a tower fights with right now
function towerStats(t) {
  const base = t.spec >= 0 ? t.def.specs[t.spec] : t.def.tiers[t.tier];
  const st = Object.assign({}, base);
  st.dmg = base.dmg * (1 + perk("barrels")); st.range = base.range * (1 + perk("sights"));
  return st;
}
const buildCost = (def) => def.tiers[0].cost;
const stepCost = (cost) => Math.round(cost * (1 - perk("crews")));
// what the next step costs: { cost, tier } or { specs: [cost, cost] } at tier 3, or null when it is finished
function nextStep(t) {
  if (t.spec >= 0) return null;
  if (t.tier < t.def.tiers.length - 1) return { cost: stepCost(t.def.tiers[t.tier + 1].cost) };
  return { specs: t.def.specs.map((s) => stepCost(s.cost)) };
}
const sellValue = (t) => Math.round(t.spent * (perk("salvage") || RULES.sellBack));
const towerName = (t) => (t.spec >= 0 ? t.def.specs[t.spec].name : t.def.name);

function buildTower(pad, ki, free) {
  const def = TOWERS[ki];
  if (!def || !pad || pad.tower || B.over) return null;
  if (!free && !spend(buildCost(def))) return null;
  const t = { def, ki, pad, x: pad.x, y: pad.y, tier: 0, spec: -1, st: null, cd: 0.3, ang: -Math.PI / 2, recoil: 0, glow: 0, mode: 0, spent: buildCost(def), spin: 0, pulses: 0, jam: 0, loaded: true, born: 0, shots: 0 };
  t.st = towerStats(t); pad.tower = t; B.towers.push(t);
  B.towers.sort((a, b) => a.y - b.y);
  fxRing(t.x, t.y, 6, 26, 0.3, "rgba(255,255,255,0.9)", 2); fxBurst(t.x, t.y + 6, 8, "#d8c9a8", 60, 2, 0.35); snd("click", 0.25);
  return t;
}
// which: undefined for the next tier, 0 or 1 for a specialisation
function upgradeTower(t, which, free) {
  const step = nextStep(t); if (!step || B.over) return false;
  if (step.specs) {
    if (which !== 0 && which !== 1) return false;
    if (!free && !spend(step.specs[which])) return false;
    t.spec = which; t.spent += free ? t.def.specs[which].cost : step.specs[which];
  } else {
    if (!free && !spend(step.cost)) return false;
    t.tier++; t.spent += free ? t.def.tiers[t.tier].cost : step.cost;
  }
  t.st = towerStats(t); t.born = 0; t.spin = 0;
  fxRing(t.x, t.y, 8, 34, 0.4, "rgba(255,210,63,0.95)", 3); fxBurst(t.x, t.y, 12, "#ffd23f", 80, 2, 0.45); snd("powerup", 0.22, 0.1);
  return true;
}
function sellTower(t) {
  const i = B.towers.indexOf(t); if (i < 0) return 0;
  const back = sellValue(t);
  B.towers.splice(i, 1); t.pad.tower = null; B.gold += back;
  fxPop(t.x, t.y - 16, "+" + back, COL.green, 15); fxSmoke(t.x, t.y, 6, "rgba(200,190,170,0.6)"); snd("coin", 0.22);
  return back;
}

// Can this tower shoot at this enemy at all?
function canHit(t, e, range) {
  if (!e.alive || (e.def.fly ? !t.def.air : !t.def.ground)) return false;
  const d = Math.hypot(e.x - t.x, e.y - t.y);
  if (d > (range || t.st.range) + e.rad * 0.4) return false;
  // a Ghost is only seen up close, unless something has revealed it
  if (e.def.stealth && e.reveal <= 0 && !t.st.detect && d > Math.max(46, t.st.range * 0.45)) return false;
  return true;
}
function pickTarget(t, skip) {
  let best = null, bv = -1e9;
  const mode = TARGETING[t.mode][0];
  for (const e of B.enemies) {
    if (!canHit(t, e) || (skip && skip.includes(e))) continue;
    const v = mode === "first" ? -toGo(e) : mode === "strong" ? e.hp + e.shield : -Math.hypot(e.x - t.x, e.y - t.y);
    if (v > bv) { bv = v; best = e; }
  }
  return best;
}
function aimAt(t, x, y, dt) {
  const want = Math.atan2(y - t.y, x - t.x); let da = want - t.ang;
  while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU;
  t.ang += da * Math.min(1, dt * 14);
  return Math.abs(da) < 0.5;
}

function towersTick(dt) {
  for (const t of B.towers) {
    t.born = Math.min(1, t.born + dt * 4); t.recoil = Math.max(0, t.recoil - dt * 6); t.glow = Math.max(0, t.glow - dt * 5);
    t.cd -= dt;
    if (t.jam > 0) { t.jam -= dt; if (Math.random() < dt * 9) fxPart(t.x + ZS.rand(-8, 8), t.y + ZS.rand(-8, 8), ZS.rand(-20, 20), ZS.rand(-30, 0), 0.25, 1.4, "#ffe680", {}); continue; }
    const id = t.def.id, st = t.st;
    if (id === "frost") { if (t.cd <= 0 && B.enemies.some((e) => canHit(t, e))) { firePulse(t); t.cd = st.rate; } continue; }
    const e = pickTarget(t);
    if (!e) { // nothing in reach: the turret looks about
      t.spin = Math.max(0, t.spin - dt * 0.6); t.ang += Math.sin(B.time * 0.7 + t.x * 0.13) * dt * 0.5;
      if (id === "rocket" && t.cd <= st.rate * 0.4) t.loaded = true;
      continue;
    }
    const onAim = id === "coil" ? true : aimAt(t, e.x, e.y, dt);
    if (id === "rocket" && t.cd <= st.rate * 0.4) t.loaded = true;
    if (st.spin) t.spin = Math.min(1, t.spin + dt / st.spin);
    if (t.cd > 0 || !onAim) continue;
    t.cd = st.spin ? st.rate / lerp(0.3, 1, t.spin) : st.rate;
    t.recoil = 1; t.glow = 1; t.shots++;
    if (id === "gun") fireGun(t, e);
    else if (id === "cannon") fireCannon(t, e);
    else if (id === "coil") fireCoil(t, e);
    else fireRocket(t, e);
  }
}
const muzzle = (t, len) => ({ x: t.x + Math.cos(t.ang) * len, y: t.y + Math.sin(t.ang) * len });

function fireGun(t, e) {
  const st = t.st, m = muzzle(t, 15);
  if (t.spec === 1) { // the Marksman: no bullet to wait for, a line and a hit
    const crit = Math.random() < (st.crit || 0);
    fxBolt([m, { x: e.x, y: e.y }], "#fff3a8", 1.5, 0.14, true);
    fxBurst(e.x, e.y, 5, "#fff3a8", 70, 1.6, 0.25);
    hurt(e, st.dmg, "bullet", { pierce: true, tower: true, crit, big: true });
    snd("shoot", 0.22, 0.08);
  } else {
    const side = t.tier >= 2 || t.spec === 0 ? (t.shots % 2 ? 3 : -3) : 0; // twin barrels take turns
    B.shots.push({ type: "bullet", x: m.x - Math.sin(t.ang) * side, y: m.y + Math.cos(t.ang) * side, e, tx: e.x, ty: e.y, speed: 460, dmg: st.dmg, hot: t.spec === 0 });
    snd("shoot", 0.1, 0.07);
  }
}
function fireCannon(t, e) {
  const st = t.st, m = muzzle(t, 16), air = 0.5 + Math.hypot(e.x - t.x, e.y - t.y) / 420;
  // lead the target: aim where it will be when the shell lands
  let tx = e.x, ty = e.y;
  if (e.stun <= 0) { lanePos(e.path, e.d + e.def.speed * (1 - e.slow) * air * 0.9, TMP); tx = TMP.x + TMP.nx * e.off; ty = TMP.y + TMP.ny * e.off; }
  B.shots.push({ type: "shell", x: m.x, y: m.y, x0: m.x, y0: m.y, x1: tx, y1: ty, t: 0, dur: air, dmg: st.dmg, splash: st.splash, stun: st.stun || 0, fire: st.fire || null, big: t.spec === 0 });
  fxSmoke(m.x, m.y, 2); snd("explode", 0.1, 0.12);
}
function firePulse(t) {
  const st = t.st; t.pulses++; t.glow = 1;
  const freeze = st.freeze && t.pulses % st.every === 0;
  fxRing(t.x, t.y, 8, st.range, 0.45, freeze ? "rgba(255,255,255,0.95)" : "rgba(160,225,255,0.85)", freeze ? 4 : 2.5, "rgba(140,210,255,0.10)");
  for (const e of B.enemies) {
    if (!e.alive || Math.hypot(e.x - t.x, e.y - t.y) > st.range + e.rad * 0.4) continue;
    e.reveal = Math.max(e.reveal, 2.5);
    slowEnemy(e, st.slow, st.slowT);
    if (st.brittle) { e.brittle = st.brittle; e.brittleT = st.slowT; }
    if (freeze) stunEnemy(e, st.freeze * (e.def.resist ? 0.4 : 1), true);
    hurt(e, st.dmg, "energy", { tower: true });
  }
  snd("jump", 0.07, 0.2);
}
function fireCoil(t, e) {
  const st = t.st, pts = [{ x: t.x, y: t.y - 2 }], hit = [];
  let cur = e, dmg = st.dmg;
  for (let n = 0; n < st.chain && cur; n++) {
    hit.push(cur); pts.push({ x: cur.x, y: cur.y });
    cur.reveal = Math.max(cur.reveal, 2.5);
    if (st.stun) stunEnemy(cur, st.stun, false);
    const from = cur;
    hurt(cur, dmg, "energy", { tower: true, shieldx: st.shieldx, big: t.spec === 1 });
    fxBurst(from.x, from.y, 3, "#bfe9ff", 60, 1.5, 0.2);
    dmg *= st.fall;
    // the bolt jumps to the nearest enemy it has not touched yet
    let next = null, nd = 64;
    for (const o of B.enemies) { if (!o.alive || hit.includes(o)) continue; const d = Math.hypot(o.x - from.x, o.y - from.y); if (d < nd) { nd = d; next = o; } }
    cur = next;
  }
  fxBolt(pts, t.spec === 1 ? "#fff3a8" : t.spec === 0 ? "#c9a8ff" : "#9fd8ff", t.spec === 1 ? 3.5 : 2, t.spec === 1 ? 0.24 : 0.16);
  snd("hit", 0.14, 0.09);
}
function fireRocket(t, e) {
  const st = t.st, targets = [e];
  if (st.salvo) { // one rocket each for up to four targets; with fewer in range they double up
    while (targets.length < st.salvo) { const o = pickTarget(t, targets); if (!o) break; targets.push(o); }
    for (let i = 0, n = targets.length; targets.length < st.salvo; i++) targets.push(targets[i % n]);
  }
  else if (st.twin) targets.push(e);
  const n = targets.length;
  targets.forEach((tg, i) => {
    const side = n > 1 ? (i - (n - 1) / 2) * (st.salvo ? 5 : 7) : 0, a = t.ang + (n > 1 ? (i - (n - 1) / 2) * 0.35 : 0);
    B.shots.push({ type: "rocket", x: t.x + Math.cos(t.ang) * 10 - Math.sin(t.ang) * side, y: t.y + Math.sin(t.ang) * 10 + Math.cos(t.ang) * side, ang: a, e: tg, tx: tg.x, ty: tg.y, v: 70, life: 5,
      dmg: st.twin && !st.salvo ? st.dmg / 2 : st.dmg, splash: st.splash, airx: st.airx || 1, bossx: st.bossx || 1, big: t.spec === 1, puff: 0 });
  });
  t.loaded = false; fxSmoke(t.x - Math.cos(t.ang) * 8, t.y - Math.sin(t.ang) * 8, 3); snd("jump", 0.12, 0.1);
}
