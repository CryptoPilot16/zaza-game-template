// main.js: ties it together. Which screen is up (a battle, the map screen, the upgrade tree), starting a battle,
// the frame loop (input first, then the battle's ticks, once or twice for double speed) and the drawing order.
// Also the first-battle advice lines, and what the playtest bots see: a battle already at wave 12 with towers up.

const G = { screen: "battle", sawSave: false, aim: { x: W / 2, y: H / 2 }, tips: {} };

function beginBattle(mi, hard) {
  G.screen = "battle"; G.tips = {};
  startBattle(mi, hard);
  RING.pad = null; RING.sel = -1; RING.cur = 0;
  HUD.goldShown = B.gold; HUD.lastGold = B.gold; HUD.lastLives = B.lives; HUD.goldPulse = 0; HUD.livesPulse = 0;
  if (ZS.bot) botScene();
  else if (isNew()) hint("Tap a marked pad to build a tower. The first wave is on its way.", 12);
  else hint(B.map.name + (hard ? ", hard mode" : "") + ". Build, then call the wave.", 5);
}

// The bots' picture should sell the game: map 1 at wave 12, a good spread of upgraded towers, a road full of enemies.
// [pad, tower, tier, specialisation] for each tower; BOT_HP makes the scene's enemies tough enough to fill the road.
const BOT_TOWERS = [[0, 0, 2, -1], [3, 2, 1, -1], [4, 3, 1, -1], [6, 0, 2, 0], [7, 1, 2, 1], [8, 4, 1, -1], [10, 2, 0, -1], [11, 3, 2, -1], [12, 1, 1, -1], [14, 4, 0, -1], [15, 0, 2, 1]];
const BOT_MIX = ["grunt", "heavy", "grunt", "runner", "visor", "shield", "grunt", "medic", "ghost", "grunt", "carrier", "heavy", "grunt", "tank", "grunt", "visor"], BOT_HP = 3.6;
function botScene() {
  for (const [pi, ki, tier, spec] of BOT_TOWERS) {
    const t = buildTower(B.map.pad[pi], ki, true); if (!t) continue;
    for (let i = 0; i < tier; i++) upgradeTower(t, undefined, true);
    if (spec >= 0) upgradeTower(t, spec, true);
    t.born = 1; t.ang = ZS.rand(TAU);
  }
  fxReset();
  B.gold = 265; B.lives = B.livesMax - 3; B.wave = 12; B.left[12] = 0; B.time = 0; B.nextIn = 30;
  const len = B.map.lane[0].len, put = (kind, d) => { const e = spawnEnemy(kind, 0, d, 12); if (!e) return; B.left[12]++; e.max = Math.round(e.max * BOT_HP); e.hp = e.max; e.shield = e.shieldMax = Math.round(e.shieldMax * BOT_HP); };
  // slow, tough ones lead (they reach the gate's corner as the playtest ends), the mix follows
  for (let d = len - 250, i = 0; d > len - 420; d -= 34, i++) put(["heavy", "tank", "heavy", "carrier", "heavy"][i % 5], d);
  for (let d = len - 430, i = 0; d > 20; d -= 24, i++) put(BOT_MIX[i % BOT_MIX.length] === "runner" && d > len - 800 ? "grunt" : BOT_MIX[i % BOT_MIX.length], d + ZS.rand(-7, 7));
  for (const d of [40, 150, 240]) put("plane", d);
  // more keep coming for the whole playtest
  for (let i = 0; i < 40; i++) { B.spawns.push({ t: 0.3 + i * 0.5, kind: BOT_MIX[(i * 5 + 3) % BOT_MIX.length], lane: 0, wave: 12 }); B.left[12]++; }
  B.pow[0].cd = 0; B.pow[1].cd = 9;
  HUD.goldShown = B.gold; HUD.lastGold = B.gold; HUD.lastLives = B.lives;
}

// a power is being aimed: a tap on the map drops it there; arrows move the circle and Space drops it
function aimInput(dt) {
  const P = ZS.pointer, v = 190 * dt;
  if (ZS.down("left")) { G.aim.x -= v; IN.keys = true; } if (ZS.down("right")) { G.aim.x += v; IN.keys = true; }
  if (ZS.down("up")) { G.aim.y -= v; IN.keys = true; } if (ZS.down("down")) { G.aim.y += v; IN.keys = true; }
  G.aim.x = clamp(G.aim.x, 10, W - 10); G.aim.y = clamp(G.aim.y, 10, H - 10);
  if (keyBack() || ZS.pressed("b")) { B.aim = -1; return; }
  if (keyGo()) { usePower(B.aim, G.aim.x, G.aim.y); return; }
  if (IN.tap && !IN.used) { IN.used = true; usePower(B.aim, P.x, P.y); }
}
// advice that turns up once, when it is useful
function tipsTick() {
  if (ZS.bot || B.hintLine || B.over) return;
  const T = G.tips, first = isNew();
  if (!T.up && first && B.wave >= 2 && B.towers.length && B.towers.every((t) => t.tier === 0) && B.gold >= 60) { T.up = true; hint("Tap a tower to upgrade it. A strong tower beats two weak ones.", 7); }
  else if (!T.pow && first && B.wave >= 4 && B.enemies.length > 6) { T.pow = true; hint("Bottom left are your Air Strike and Cryo Bomb: tap one, then tap the map.", 8); }
  else if (!T.spec && first && B.towers.some((t) => t.tier === 2 && t.spec < 0) && B.gold >= 200) { T.spec = true; hint("A tier 3 tower can specialise: tap it and pick one of two paths.", 8); }
  else if (!T.call && first && B.wave >= 3 && canCall() && B.nextIn > 6 && !B.enemies.length) { T.call = true; hint("The road is clear: tap the arrow to call the next wave for bonus gold.", 7); }
}

ZS.start(() => {
  prepMaps();
  SAVE.loaded = false; SAVE.wrote = false; loadGame(); G.sawSave = !!ZS.saved;
  fxReset();
  if (ZS.bot || isNew()) beginBattle(0, false); // a first visit starts playing at once
  else openMapScreen();
});

function update(dt) {
  readInput();
  if (anyKey(["left", "right", "up", "down", " ", "enter"])) IN.keys = true;
  // a save that arrives a moment late (a slow page) is still used, as long as nothing was done yet
  if (!G.sawSave && !SAVE.wrote && ZS.saved && !ZS.bot && G.screen === "battle" && B.wave === 0 && !B.towers.length) { G.sawSave = true; SAVE.loaded = false; loadGame(); if (!isNew()) openMapScreen(); }
  if (G.screen === "map") { mapScreenTick(dt); fxUpdate(dt); return; }
  if (G.screen === "tree") { treeTick(dt); fxUpdate(dt); return; }
  hudTick(dt);
  if (B.card) { cardTick(dt); if (B.card && B.card.type !== "pause") fxUpdate(dt); return; }
  if (B.over) { B.endT += dt; if (B.endT > 1.4) openCard(B.over); }
  else if (!hudInput()) { if (B.aim >= 0) aimInput(dt); else ringInput(dt); }
  if (B.card || G.screen !== "battle") return;
  for (let i = 0; i < B.speed; i++) battleTick(dt);
  fxUpdate(dt * B.speed);
  tipsTick();
}

function draw(ctx) {
  ctx.clearRect(0, 0, W, H);
  if (G.screen === "map") { drawMapScreen(ctx); fxDraw(ctx); return; }
  if (G.screen === "tree") { drawTree(ctx); fxDraw(ctx); return; }
  drawBattle(ctx);
  drawHud(ctx);
  drawRing(ctx);
  if (B.card) { drawCard(ctx); if (B.card.type !== "pause") { fxDraw(ctx); } }
}
ZS.loop(update, draw);
