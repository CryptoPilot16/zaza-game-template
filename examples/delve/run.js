// run.js: one run through the dungeon. Starting it, going from room to room and floor to floor, filling a fight
// room with waves of monsters, locking and opening the doors, what a cleared room gives, spikes and fire jets,
// dying, and banking the coins at the end. R holds everything about the run (it is not saved: a run is short).

const R = { on: false, state: "play", hero: 0, bless: "none", floor: 1, seed: 1, coins: 0, coinFrac: 0, earned: 0, keys: 0, potions: 1, powers: {}, order: [], gear: {},
  kills: 0, rooms: 0, time: 0, hits: 0, revived: 0, rerolls: 0, cardsDue: null, cardT: 0, fade: 0, fadeDir: 0, fadeFn: null, chests: 0, bosses: 0, dealt: 0, shots: 0,
  specials: 0, walked: 0, rolled: false, endless: false, deadT: 0, flowT: 0, hint: "", first: false };

function startRun(o) {
  o = o || {};
  Object.assign(R, { on: true, state: "play", hero: clamp(SAVE.hero | 0, 0, HEROES.length - 1), bless: SAVE.bless || "none", floor: o.floor || 1, seed: o.seed || Math.floor(Math.random() * 1e9),
    coins: 12 * SAVE.up.supplies, coinFrac: 0, earned: 0, keys: 0, potions: 1, powers: {}, order: [], gear: {}, kills: 0, rooms: 0, time: 0, hits: 0, revived: 0,
    rerolls: SAVE.up.insight, cardsDue: null, cardT: 0, fade: 1, fadeDir: -1, fadeFn: null, chests: 0, bosses: 0, dealt: 0, shots: 0, specials: 0, walked: 0, rolled: false,
    endless: false, deadT: 0, first: SAVE.runs === 0 });
  if (R.bless === "purse") { R.coins += 40; R.keys += 1; }
  H.dead = false; H.hp = 9999; H.safe = 1; H.spT = 0; H.dodge = 0; H.lust = 0; H.charges = 1; H.atkT = 0.3; H.ward = 0;
  calcStats(); H.hp = H.maxHp;
  for (const id of o.powers || []) givePower(id);
  if (R.bless === "gift") { const p = rollPowers(1, 1)[0]; if (p) givePower(p.id); }
  H.hp = H.maxHp; H.charges = H.S.dodges;
  fxReset(); CARD.type = null; BTN.act.x = 296;
  enterFloor(R.floor);
}
function enterFloor(f) {
  R.floor = f; FL = makeFloor(f, R.seed);
  enterRoom(FL.rooms[0], null);
  banner("Floor " + f, landOf(f).name + (FL.boss ? " · a boss waits here" : ""));
}
function enterRoom(room, from) {
  RM = room;
  if (!room.built) { room.items = []; room.chests = []; buildRoom(room, R.floor); setupRoom(room); }
  room.visited = room.seen = true;
  for (const d of DIRS) if (room.doors[d.k] >= 0) FL.rooms[room.doors[d.k]].seen = true;
  MON.length = 0; MQ.pending = 0; BEAMS.length = 0; GHOSTS.length = 0; fightReset(); FX.marks.length = 0;
  const at = { n: [320, 9 * T + OY + 14], s: [320, 2 * T + OY + 12], w: [18 * T + 8, 180], e: [T + 24, 180] }[from] || [320, 7 * T + OY + 16];
  const spot = freeSpot(at[0], at[1], H.r + 2, "mon");      // never inside a rock or a barrel
  H.x = spot.x; H.y = spot.y; AUX.petX = H.x; AUX.petY = H.y - 20;
  H.ward = H.S.shield | 0; room.t = 0; room.fightT = 0; room.gate = 0; room.locked = false;
  if (room.type === "exit" && room.cleared) room.stairs = true;
  updateFlow(H.x, H.y);
  if (!room.cleared && FIGHTS[room.type]) startFight(room);
  if (room.mimic && !room.mimicDone) { const m = makeMonster("mimic", room.mimic.x, room.mimic.y, {}); MON.push(m); }
  if (room.type === "shop" && !room.told) { room.told = true; toast("Coins you spend here are not banked"); }
  if (room.type === "trap" && !room.told) { room.told = true; toast("Mind the spikes. The chest holds a power"); }
}
// what a room holds besides its layout, set once
function setupRoom(room) {
  const rng = seeded(room.seed + 5);
  if (room.type === "treasure") {
    addChest(8, 5);
    if (R.floor >= 3 && rng() < 0.25) room.mimic = { x: 11 * T + 16, y: 5 * T + OY + 18 }; else addChest(11, 5, { locked: true });
  } else if (room.type === "trap") addChest(9, 5, { kind: "power" });
  else if (room.type === "shop") { stockShop(room, rng); for (const it of room.items) if (it.k === "shop") room.sol[6][cellC(it.x)] = 2; }
  else if (room.type === "shrine") { room.altar = { x: 320, y: 5 * T + OY + 22, used: false }; room.sol[5][9] = 2; room.sol[5][10] = 2; }
}

// ---- fights
function startFight(room) {
  const f = R.floor, rng = seeded(room.seed + 11);
  room.wave = 0; room.waves = [];
  if (room.type === "boss") { const b = makeBoss(f); MON.push(b); banner(b.def.name, "Floor " + f, COL.red); return; }
  const nW = FLOOR.waves(f) + (ZS.bot ? 3 : 0), pool = MONSTERS.filter((m) => m.from <= f);
  let total = FLOOR.budget(f, room.fi) * (room.type === "exit" ? 1.15 : 1);
  let eliteLeft = f >= 2 && (room.type === "exit" || rng() < FLOOR.eliteChance(f)) ? 1 : 0;
  for (let w = 0; w < nW; w++) {
    let b = total * (w ? 0.9 : 1); const wave = [], count = {};
    for (let guard = 0; b > 0.4 && wave.length < 14 && guard < 60; guard++) {
      const ok = pool.filter((m) => m.cost <= b + 0.6 && (!m.most || (count[m.id] | 0) < m.most));
      if (!ok.length) break;
      // newer kinds a little more often than rats
      const m = ok[Math.floor(Math.pow(rng(), 0.8) * ok.length)];
      const e = { id: m.id, elite: null };
      if (eliteLeft && w === nW - 1 && m.cost >= 1.5 && m.ai !== "bomber") { e.elite = pickOf(ELITES, rng); eliteLeft = 0; b -= m.cost; }
      wave.push(e); count[m.id] = (count[m.id] | 0) + 1; b -= m.cost;
    }
    if (wave.length) room.waves.push(wave);
  }
  spawnWave(room);
}
function spawnWave(room) {
  const wave = room.waves[room.wave++]; if (!wave) return;
  let cells = shuffled(spawnCells(H.x, H.y, 120)); if (!cells.length) cells = shuffled(spawnCells(H.x, H.y, 40)); if (!cells.length) cells = [{ x: 320, y: 120 }];
  wave.forEach((e, i) => { const c = cells[i % cells.length]; LATER.push({ t: i * 0.07, fn: () => spawnMonster(e.id, c.x + rnd(-5, 5), c.y + rnd(-4, 4), { elite: e.elite }) }); MQ.pending++; LATER.push({ t: i * 0.07 + 0.01, fn: () => { MQ.pending--; } }); });
  if (room.wave > 1) toast("More are coming", COL.red);
}
function roomCleared() {
  const room = RM; room.cleared = true; R.rooms++;
  snd("win", 0.2);
  for (const b of EB) puff(b.x, b.y - 8, 2, "#fff", { speed: 40, glow: true }); EB.length = 0; TELE.length = 0;
  R.cardsDue = { minR: room.type === "boss" ? 1 : 0, why: room.type === "boss" ? "The boss's power is yours" : "Room cleared" }; R.cardT = 0;
  if (room.type === "boss") { const g = dropItem("gear", 320, 200, { gear: rollGear(1) }); g.vx = g.vy = 0; }
  if (room.type === "exit" || room.type === "boss") { room.stairs = true; room.stairsT = 0; }
  if (ZS.bot && room.type !== "boss") LATER.push({ t: 2.2, fn: () => { if (RM === room && R.state === "play") { room.cleared = false; room.stairs = false; startFight(room); } } });
}
function hazardsUpdate() {
  if (H.dead || H.dodge > 0) return;
  const mul = FLOOR.dmgMul(R.floor);
  for (const h of RM.haz) {
    if (hazState(h, RM.t).st !== 2) continue;
    const cx = h.c * T + 16, cy = h.r * T + OY + 16;
    if (h.k === "spike") { if (Math.abs(H.x - cx) < 14 && Math.abs(H.y - cy) < 14) hurtHero(9 * mul, cx, cy); }
    else { const [dx, dy] = JET_DIR[h.dir], x0 = cx + dx * 58, y0 = cy + dy * 58; if (Math.abs(H.x - x0) < (dx ? 50 : 12) && Math.abs(H.y - y0) < (dy ? 50 : 12)) hurtHero(11 * mul, cx, cy); }
  }
}

function runUpdate(dt) {
  if (FX.slow > 0) dt *= 0.35;
  const room = RM;
  if (R.fade > 0 || R.fadeDir) {            // walking through a door or down the stairs
    R.fade = clamp(R.fade + R.fadeDir * dt * 6, 0, 1);
    if (R.fade >= 1 && R.fadeDir > 0) { R.fadeDir = -1; const fn = R.fadeFn; R.fadeFn = null; if (fn) fn(); return; }
    if (R.fade <= 0) R.fadeDir = 0;
    if (R.fadeDir > 0) return;
  }
  if (R.state === "dead") { R.deadT += dt; fxUpdateWorld(dt); if (R.deadT > 1.5) endRun(); return; }
  R.time += dt; room.t += dt;
  heroUpdate(dt);
  R.flowT -= dt; if (R.flowT <= 0) { R.flowT = 0.2; updateFlow(H.x, H.y); }
  monstersUpdate(dt); shotsUpdate(dt); auxUpdate(dt); ebUpdate(dt); beamsUpdate(dt); hazardsUpdate(); lootUpdate(dt);
  if (MQ.pending > 0 && !LATER.length && !TELE.some((t) => t.kind === "spawn")) MQ.pending = 0;      // nothing is on its way any more
  const alive = aliveCount(), fight = !room.cleared && FIGHTS[room.type];
  if (fight) {
    room.fightT += dt;
    if (room.wave < room.waves.length && alive <= 1 && room.fightT > 1) spawnWave(room);
    else if (alive === 0 && room.wave >= room.waves.length && room.fightT > 0.5) roomCleared();
    if (room.fightT > FLOOR.giveUpTime && room.type !== "boss") for (const m of MON) if (!m.dead && m.spawn <= 0) { m.hidden = false; damageMonster(m, m.maxHp * dt, false, 0, true, 0, "#b9ad9c"); }
  }
  if (room.mimic && !room.mimicDone && !MON.some((m) => m.id === "mimic" && !m.dead)) room.mimicDone = true;
  room.locked = !!fight || alive > 0;
  const want = room.locked ? 1 : 0; if (room.gate !== want) { if (Math.abs(room.gate - want) > 0.9) snd(want ? "hit" : "click", 0.2); room.gate = clamp(room.gate + (want ? 1 : -1) * dt * 5, 0, 1); }
  if (room.stairs) room.stairsT = Math.min(1, (room.stairsT || 0) + dt * 2);
  if (R.state !== "play" || H.dead) return;
  if (R.cardsDue) { R.cardT += dt; if (R.cardT > FEEL.cardDelay && FX.slow <= 0) { const c = R.cardsDue; R.cardsDue = null; openPowerCards(c.minR, c.why); } return; }
  if (!room.locked) {
    let go = null;
    if (room.doors.n >= 0 && H.y < T + OY + 24 && Math.abs(H.x - 320) < 30) go = "n";
    else if (room.doors.s >= 0 && H.y > 10 * T + OY + 12) go = "s";
    else if (room.doors.w >= 0 && H.x < 18) go = "w";
    else if (room.doors.e >= 0 && H.x > 622) go = "e";
    if (go) { const next = FL.rooms[room.doors[go]]; R.fadeDir = 1; R.fadeFn = () => enterRoom(next, go); snd("step", 0.3); return; }
  }
  if (room.stairs && room.stairsT >= 1 && dist(H.x, H.y, STAIRS.x, STAIRS.y) < 22) {
    if (R.floor === FLOORS && !R.endless) { openVictory(); return; }
    R.fadeDir = 1; R.fadeFn = () => enterFloor(R.floor + 1); snd("powerup", 0.2);
  }
}
function fxUpdateWorld(dt) { shotsUpdate(dt); ebUpdate(dt); }
function heroDied() {
  R.state = "dead"; R.deadT = 0; FX.slow = 1.2; shake(9); flash(0.5, "255,60,40"); snd("lose", 0.3);
  puff(H.x, H.y - 8, 30, ["#ff6a5a", "#fff", "#5a2a3a"], { speed: 200, life: 0.8 });
}
// the run is over (fallen, given up, or gone home after the last boss): bank the coins and show the card
function endRun(won) {
  if (!R.on) return;
  R.on = false; R.state = "results";
  const floor = R.floor, score = floor * 1000 + R.kills, wasBest = SAVE.best;
  SAVE.coins += R.coins; SAVE.runs++; SAVE.kills += R.kills; SAVE.best = Math.max(SAVE.best, floor); if (won) SAVE.wins++;
  const newScore = score > SAVE.bestScore; if (newScore) SAVE.bestScore = score;
  saveGame();
  if (newScore) ZS.submitScore(score);
  openResults({ won: !!won, floor, rooms: R.rooms, kills: R.kills, time: R.time, coins: R.coins, score, newBest: floor > wasBest, newScore, powers: R.order.length });
}

// ---- drawing the room and everything in it
function runDraw(ctx) {
  const room = RM, t = ZS.t; if (!room) return;
  ctx.fillStyle = "#1a0c12"; ctx.fillRect(0, 0, ZS.W, ZS.H);
  ctx.save();
  if (FX.shake > 0.2) ctx.translate(Math.round(rnd(-1, 1) * FX.shake), Math.round(rnd(-1, 1) * FX.shake));
  if (!room.bake) bakeRoom(room, R.floor);
  if (room.bake) ctx.drawImage(room.bake, 0, OY);
  drawHazards(ctx, room, room.t); drawDoors(ctx, room); drawStairs(ctx, room, t); drawMarks(ctx); drawGround(ctx); drawTorches(ctx, room, t);
  const list = [];
  for (const p of room.props) if (!p.gone) list.push({ y: p.y, fn: () => { if (p.under) blit(ctx, p.under, p.x, p.y + 6, {}); shadow(ctx, p.x, p.y + 2, 11, 0.3); blit(ctx, p.sprite, p.x, p.y + 5, {}); } });
  drawLoot(ctx, list); drawMonsters(ctx, list); drawAux(ctx, list);
  list.push({ y: H.y + 5, fn: () => { drawHeroShadow(ctx); drawHero(ctx); } });
  list.sort((a, b) => a.y - b.y);
  for (const e of list) e.fn();
  drawGhosts(ctx, ZS.dt);
  addLight(H.x, H.y - 8, 128, 1, 0.1); shotLights();
  drawLighting(ctx, R.floor, FEEL.light);
  drawDoorArrows(ctx, room, t); drawBeams(ctx); drawShots(ctx); drawFx(ctx); drawTexts(ctx); drawActTip(ctx);
  ctx.restore();
  if (R.fade > 0) { ctx.fillStyle = "rgba(6,3,10," + R.fade + ")"; ctx.fillRect(0, 0, ZS.W, ZS.H); }
}

// one short line of help at a time, for a player's first runs
function runHint() {
  if (SAVE.runs > 1 || CARD.type) return "";
  const fight = !RM.cleared && FIGHTS[RM.type];
  if (R.walked < 0.7 && R.rooms === 0) return IN.touch ? "Drag anywhere to walk" : "Walk with the arrow keys or WASD. On a phone: drag";
  if (fight && R.shots < 4) return "Stand still to attack the nearest monster";
  if (fight && !R.rolled && R.time > 12) return IN.touch ? "Tap to roll out of danger" : "Space: roll out of danger";
  if (fight && R.specials === 0 && H.spT <= 0 && R.rooms >= 1) return IN.touch ? "The sword button: your special" : "X: your special";
  if (!fight && RM.stairs) return "Take the stairs down";
  if (!fight && R.rooms < 3 && FL.rooms.some((r) => !r.visited)) return "Walk through an open door";
  return "";
}
