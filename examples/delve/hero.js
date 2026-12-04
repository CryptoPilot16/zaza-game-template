// hero.js: the hero. calcStats adds up everything that changes the hero (the smith's upgrades, the well's blessing,
// the run's powers and gear) into H.S and the numbers used in a fight. heroUpdate walks, rolls, picks the nearest
// monster and attacks it while the hero stands still, and uses the special and potions. Also: taking damage,
// healing, the four specials and drawing the hero with the weapon in hand.

const H = { x: 320, y: 200, r: 9, hp: 100, maxHp: 100, face: 1, aim: 0, atkT: 0, swing: 0, moving: false, stillT: 0, walkT: 0,
  dodge: 0, ddx: 1, ddy: 0, charges: 1, chargeT: 0, safe: 0, spT: 0, spMax: 9, ward: 0, lust: 0, lustT: 0, dead: false, spin: 0,
  dmg: 10, rate: 1, speed: 100, range: 150, S: {}, target: null, hitDodge: null, trailT: 0 };

function calcStats() {
  const h = HEROES[R.hero] || HEROES[0], up = SAVE.up;
  const S = { hpAdd: 0, hpMul: 1, dmgPct: 0, ratePct: 0, speedPct: 0, crit: 0.05, critMul: 1.6, rangePct: 0, multi: 0, fan: 0, back: 0, pierce: 0, ricochet: 0,
    wallBounce: 0, burn: 0, frost: 0, chain: 0, blast: 0, orbit: 0, pet: 0, storm: 0, trail: 0, armor: 0, lifesteal: 0, shield: 0, dodges: 1, thorns: 0,
    magnet: 0, coinPct: 0, chestPct: 0, specialPct: 0, dodgeStrike: 0, lastStand: 0, bloodlust: 0, giant: 0, revive: 0, stand: 0, healPct: 0 };
  S.hpAdd += 12 * up.vigor; S.dmgPct += 0.06 * up.might; S.ratePct += 0.04 * up.haste; S.speedPct += 0.03 * up.fleet; S.crit += 0.03 * up.focus;
  S.armor += 0.04 * up.guard; S.coinPct += 0.1 * up.greed; S.healPct += 0.12 * up.mending;
  if (R.bless === "hearty") S.hpAdd += 30;
  if (R.bless === "swift") { S.speedPct += 0.1; S.dodges += 1; }
  if (R.bless === "phoenix") S.revive += 1;
  for (const p of POWERS) { const n = R.powers[p.id] | 0; if (n) p.mod(S, n); }
  for (const s of SLOTS) { const it = R.gear[s]; if (it && S[it.k] != null) S[it.k] += it.v; }
  S.armor = Math.min(0.65, S.armor);
  H.S = S;
  H.maxHp = Math.max(20, Math.round((h.hp + S.hpAdd) * S.hpMul)); H.hp = Math.min(H.hp, H.maxHp);
  H.dmg = h.dmg * (1 + S.dmgPct); H.rate = h.rate * (1 + S.ratePct); H.speed = h.speed * (1 + S.speedPct); H.range = h.range * (1 + S.rangePct);
  H.spMax = h.specialCd * Math.max(0.35, 1 - S.specialPct);
}
// the damage of one hit right now (standing firm, last stand)
function heroDamage() {
  const S = H.S; let d = H.dmg;
  if (S.stand && H.stillT > 1) d *= 1 + S.stand;
  if (S.lastStand && H.hp < H.maxHp / 3) d *= 1.6;
  return d;
}
function healHero(n) {
  if (H.dead) return;
  n = Math.round(n * (1 + (H.S.healPct || 0)));
  const got = Math.min(H.maxHp - H.hp, n); H.hp += got;
  if (got > 0) { popText(H.x, H.y - 30, "+" + got, "#ffb3c6", 18); puff(H.x, H.y - 12, 8, ["#ff8fae", "#ffe0ea"], { up: 40, speed: 40, life: 0.6, glow: true }); }
}
// dmg is already scaled for the floor. Returns true if it hurt.
function hurtHero(dmg, fromX, fromY) {
  if (H.dead || H.safe > 0 || R.state !== "play") return false;
  if (H.ward > 0) { H.ward--; H.safe = 0.6; ring(H.x, H.y - 8, 10, 34, 0.35, "120,180,255", 4); snd("click", 0.25); popText(H.x, H.y - 30, "Blocked", "#9fc8ff"); return false; }
  dmg = Math.max(1, Math.round(dmg * (1 - H.S.armor)));
  H.hp -= dmg; H.safe = FEEL.hurtSafe; R.hits++;
  popText(H.x, H.y - 30, "-" + dmg, COL.red, 20); shake(5); FX.hurt = 0.55; snd("hurt", 0.25);
  puff(H.x, H.y - 10, 10, ["#ff6a5a", "#ffd0c0"], { speed: 90 });
  if (fromX != null) { const d = dist(H.x, H.y, fromX, fromY) || 1; moveBody(H, ((H.x - fromX) / d) * 8, ((H.y - fromY) / d) * 8, "hero"); }
  if (H.hp <= 0) {
    if (H.S.revive - R.revived > 0) { R.revived++; H.hp = Math.round(H.maxHp / 2); H.safe = 2; flash(0.6, "255,230,150"); ring(H.x, H.y, 10, 120, 0.6, "255,220,120", 6); banner("Second breath", "You stand up again"); clearBullets(H.x, H.y, 400); snd("powerup", 0.3); }
    else { H.hp = 0; H.dead = true; heroDied(); }
  }
  return true;
}

function nearestMonster(x, y, range, skip) {
  let best = null, bd = 1e9;
  for (const m of MON) {
    if (m.dead || m.spawn > 0 || m.hidden || (skip && skip.has(m))) continue;
    let d = dist(x, y, m.x, m.y) - m.r; if (d > range) continue;
    if (!m.fly && !clearLine(x, y, m.x, m.y)) d += 400;      // one behind a wall only if nothing else
    if (d < bd) { bd = d; best = m; }
  }
  return best;
}

function heroUpdate(dt) {
  const S = H.S;
  H.safe = Math.max(0, H.safe - dt); H.swing = Math.max(0, H.swing - dt); H.spT = Math.max(0, H.spT - dt); H.spin = Math.max(0, H.spin - dt);
  if (H.lustT > 0) { H.lustT -= dt; if (H.lustT <= 0) H.lust = 0; }
  if (H.charges < S.dodges) { H.chargeT -= dt; if (H.chargeT <= 0) { H.charges++; H.chargeT = FEEL.dodgeCd; } }
  // the roll: towards the tap, else the way you walk, else away from the nearest monster
  if (IN.dodge && H.dodge <= 0 && H.charges > 0) {
    let dx = IN.mx, dy = IN.my;
    if (IN.rollTo) { dx = IN.rollTo.x - H.x; dy = IN.rollTo.y - H.y; }
    else if (!dx && !dy) { const m = nearestMonster(H.x, H.y, 200); if (m) { dx = H.x - m.x; dy = H.y - m.y; } else dx = H.face; }
    const d = Math.hypot(dx, dy) || 1; H.ddx = dx / d; H.ddy = dy / d;
    H.dodge = FEEL.dodgeTime; if (H.charges >= S.dodges) H.chargeT = FEEL.dodgeCd; H.charges--;
    H.safe = Math.max(H.safe, FEEL.dodgeTime + 0.1); H.hitDodge = new Set(); R.rolled = true;
    snd("jump", 0.14); puff(H.x, H.y + 4, 6, "#c8b49a", { speed: 50, life: 0.35 });
  }
  let vx, vy;
  if (H.dodge > 0) {
    H.dodge -= dt; vx = H.ddx * FEEL.dodgeSpeed; vy = H.ddy * FEEL.dodgeSpeed;
    H.trailT -= dt;
    if (H.trailT <= 0) { H.trailT = 0.035; GHOSTS.push({ x: H.x, y: H.y, t: 0, flip: H.face < 0, rot: (1 - H.dodge / FEEL.dodgeTime) * TAU * H.face }); if (S.trail) addPatch(H.x, H.y, 15, 2.6, S.trail * 14 + H.dmg * 0.3); }
    if (S.dodgeStrike) for (const m of MON) if (!m.dead && m.spawn <= 0 && !m.hidden && !H.hitDodge.has(m) && dist(H.x, H.y, m.x, m.y) < m.r + 16) { H.hitDodge.add(m); damageMonster(m, heroDamage() * 1.5 * S.dodgeStrike, false, Math.atan2(H.ddy, H.ddx), true); }
  } else {
    const sp = H.speed * (S.lastStand && H.hp < H.maxHp / 3 ? 1.2 : 1);
    vx = IN.mx * sp; vy = IN.my * sp;
  }
  const wasX = H.x, wasY = H.y;
  moveBody(H, vx * dt, vy * dt, "hero");
  if (H.dodge <= 0 && H.x === wasX && H.y === wasY && (vx !== 0) !== (vy !== 0)) cornerSlide(vx, vy, dt);
  H.moving = H.dodge > 0 || Math.abs(IN.mx) + Math.abs(IN.my) > 0.1;
  if (H.moving) { H.stillT = 0; H.walkT += dt; if (H.dodge <= 0 && Math.abs(IN.mx) > 0.1) H.face = IN.mx > 0 ? 1 : -1; if (H.dodge <= 0) { H.aimMove = Math.atan2(IN.my, IN.mx); R.walked += dt; } }
  else H.stillT += dt;
  // aim at the nearest monster; attack it while standing still
  H.atkT -= dt;
  const m = nearestMonster(H.x, H.y, H.range + 14);
  H.target = m;
  if (m) { const a = Math.atan2(m.y - H.y, m.x - H.x); H.aim += angDiff(a, H.aim) * Math.min(1, dt * 18); if (!H.moving) H.face = m.x >= H.x ? 1 : -1; }
  else if (H.moving && H.dodge <= 0) H.aim += angDiff(H.aimMove || 0, H.aim) * Math.min(1, dt * 12);
  if (m && !H.moving && H.atkT <= 0) {
    fireShots(Math.atan2(m.y - H.y, m.x - H.x));
    H.atkT = 1 / (H.rate * (1 + H.lust)); H.swing = 0.16; R.shots++;
  }
  if (IN.special && H.spT <= 0) doSpecial();
  if (IN.potion && R.potions > 0 && H.hp < H.maxHp) { R.potions--; healHero(FEEL.potionHeal); snd("powerup", 0.2); }
  if (S.lastStand && H.hp < H.maxHp / 3 && Math.random() < dt * 14) puff(H.x, H.y - 10, 1, "#ff6a3c", { up: 40, speed: 20, glow: true, life: 0.5 });
}

// walking straight into the corner of a wall or a barrel slides the hero around it
function cornerSlide(vx, vy, dt) {
  const hw = H.r * 0.78, hh = H.r * 0.6, sx = Math.sign(vx) * 2, sy = Math.sign(vy) * 2;
  for (let k = 2; k <= 10; k += 2) for (const s of [-1, 1]) {
    const ox = vy ? s * k : 0, oy = vx ? s * k : 0;
    if (boxHits(H.x + ox + sx, H.y + oy + sy, hw, hh, "hero") || boxHits(H.x + ox, H.y + oy, hw, hh, "hero")) continue;
    moveBody(H, Math.sign(ox) * H.speed * 0.7 * dt, Math.sign(oy) * H.speed * 0.7 * dt, "hero"); return;
  }
}

function doSpecial() {
  const h = HEROES[R.hero], d = heroDamage(); H.spT = H.spMax; R.specials++;
  if (h.special === "whirl") {
    H.spin = 0.45; H.safe = Math.max(H.safe, 0.6); snd("explode", 0.2); shake(4);
    ring(H.x, H.y - 6, 14, 78, 0.35, "255,240,200", 6); puff(H.x, H.y - 8, 18, ["#fff", "#ffd23f"], { speed: 190, life: 0.3, glow: true });
    for (const m of MON) if (!m.dead && m.spawn <= 0 && !m.hidden && dist(H.x, H.y, m.x, m.y) < 78 + m.r) damageMonster(m, d * 3, false, Math.atan2(m.y - H.y, m.x - H.x), true, 2);
    clearBullets(H.x, H.y, 86);
  } else if (h.special === "volley") {
    snd("shoot", 0.25);
    const a0 = H.target ? H.aim : null;
    for (let w = 0; w < 2; w++) for (let i = 0; i < 9; i++) LATER.push({ t: w * 0.14, fn: () => spawnShot(H.x, H.y, a0 == null ? (i / 9) * TAU + w * 0.35 : a0 + (i - 4) * 0.13 + (w ? 0.065 : 0), { dmg: d * 1.2, pierce: 1 }) });
  } else if (h.special === "nova") {
    snd("powerup", 0.25); flash(0.25, "150,210,255"); ring(H.x, H.y - 6, 12, 150, 0.5, "150,220,255", 7); ring(H.x, H.y - 6, 8, 110, 0.4, "255,255,255", 3);
    puff(H.x, H.y - 8, 26, ["#bfe9ff", "#fff"], { speed: 220, life: 0.5, glow: true });
    for (const m of MON) if (!m.dead && m.spawn <= 0 && !m.hidden && dist(H.x, H.y, m.x, m.y) < 150 + m.r) { damageMonster(m, d * 1.8, false, Math.atan2(m.y - H.y, m.x - H.x), true, 1); m.stun = Math.max(m.stun, m.boss ? 0.8 : 2.5); m.slow = Math.max(m.slow, 4); }
    clearBullets(H.x, H.y, 160);
  } else if (h.special === "keg") {
    const m = H.target, tx = m ? m.x : H.x + Math.cos(H.aim) * 110, ty = m ? m.y : H.y + Math.sin(H.aim) * 110;
    snd("jump", 0.2);
    KEGS.push({ x: H.x, y: H.y, sx: H.x, sy: H.y, tx: clamp(tx, 44, 596), ty: clamp(ty, 66, 296), t: 0, fly: 0.45, fuse: 0.5, dmg: d * 5 });
  }
}

// ---- drawing
const GHOSTS = [];          // faint copies left behind by a roll
function drawHeroShadow(ctx) { shadow(ctx, H.x, H.y + 6, 9); }
function drawHero(ctx) {
  const h = HEROES[R.hero] || HEROES[0], t = ZS.t;
  if (H.dead) { blit(ctx, h.sprite, H.x, H.y + 8, { rot: Math.PI / 2 * H.face, alpha: 0.9, tint: "rgba(60,20,30,0.5)" }); return; }
  const blink = H.safe > 0 && H.dodge <= 0 && Math.floor(t * 18) % 2 === 0;
  const bob = H.moving ? Math.abs(Math.sin(H.walkT * 13)) * 2 : Math.sin(t * 3) * 0.6, fy = H.y + 8 - bob;
  const rollK = H.dodge > 0 ? 1 - H.dodge / FEEL.dodgeTime : 0;
  const rot = H.dodge > 0 ? rollK * TAU * H.face : H.spin > 0 ? (1 - H.spin / 0.45) * TAU * 2 : 0;
  const hop = H.dodge > 0 ? Math.sin(rollK * Math.PI) * 7 : 0;
  const behind = Math.sin(H.aim) < -0.3;
  if (behind && H.dodge <= 0) drawWeapon(ctx, h, fy);
  blit(ctx, h.sprite, H.x, fy - hop, { flip: H.face < 0, rot, alpha: blink ? 0.45 : 1 });
  if (!behind && H.dodge <= 0) drawWeapon(ctx, h, fy);
  if (H.ward > 0) { ctx.strokeStyle = "rgba(140,190,255," + (0.5 + 0.2 * Math.sin(t * 5)) + ")"; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(H.x, H.y - 8, 17, 19, 0, 0, TAU); ctx.stroke(); ctx.fillStyle = "rgba(140,190,255,0.1)"; ctx.fill(); }
  if (H.S.stand && H.stillT > 1) { ctx.strokeStyle = "rgba(255,210,63,0.55)"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(H.x, H.y + 6, 13 + Math.sin(t * 6), 6, 0, 0, TAU); ctx.stroke(); }
}
function drawWeapon(ctx, h, fy) {
  const sw = H.swing > 0 ? H.swing / 0.16 : 0, armed = !!H.target || sw > 0 || H.spin > 0;
  const a = armed ? H.aim : -Math.PI / 2 + H.face * 0.7;          // at rest the weapon points up
  if (h.shot === "wave" || h.shot === "axe") {
    if (h.shot === "axe" && sw > 0.3) return;                      // the axe is in the air
    const d = H.spin > 0 ? a + (1 - H.spin / 0.45) * TAU * 2 : a + (sw > 0 ? (0.5 - sw) * 2.4 : 0);
    const hx = H.x + Math.cos(d) * 6 + (armed ? 0 : H.face * 5), hy = fy - 11 + Math.sin(d) * 4;
    blit(ctx, h.weapon, hx + Math.cos(d) * 12, hy + Math.sin(d) * 12, { center: true, rot: d + Math.PI / 2 });
  } else if (h.shot === "arrow") blit(ctx, h.weapon, H.x + Math.cos(a) * (10 - sw * 3), fy - 12 + Math.sin(a) * (7 - sw * 2), { center: true, rot: armed ? a : 0, flip: !armed && H.face < 0 });
  else {
    const tx = H.x + H.face * 10, ty = fy - 15;
    blit(ctx, h.weapon, tx, ty, { center: true, rot: H.face * (0.25 + sw * 0.5) });
    ctx.fillStyle = "rgba(210,150,255," + Math.min(1, 0.5 + 0.3 * Math.sin(ZS.t * 8) + sw * 0.4) + ")"; ctx.beginPath(); ctx.arc(tx + H.face * 4, ty - 14, 4 + sw * 3, 0, TAU); ctx.fill();
    addLight(tx, ty - 12, 34, 0.5, 0);
  }
}
function drawGhosts(ctx, dt) {
  const h = HEROES[R.hero] || HEROES[0]; let n = 0;
  for (const g of GHOSTS) { g.t += dt; if (g.t > 0.22) continue; blit(ctx, h.sprite, g.x, g.y + 8, { flip: g.flip, rot: g.rot, alpha: 0.4 * (1 - g.t / 0.22), tint: "rgba(255,240,200,0.8)" }); GHOSTS[n++] = g; }
  GHOSTS.length = n;
}
