// main.js: Willow Pier. One day of fishing: cast, sink, reel up through the fish, sell the haul, upgrade, beat the goal
// by sunset. The round's state machine (ready -> dive -> tally -> ... -> over), the camera, and the drawing order.
let state, coins, shown, lv, dayT, camY, stats, casts, tally, overT, newBest, shopA, shopFlash, shoalT, goldenSaid, sunsetSaid;


ZS.load(FISH_KINDS.map((k) => k.art).concat(["fish/fish_grey_long_b.png", "fish/bubble_a.png", "fish/bubble_b.png", "fish/bubble_c.png", "fish/terrain_sand_top_a.png", "fish/terrain_dirt_top_a.png"]));

ZS.start(() => {
  // Bests kept between visits: ZS.saved is ready when this runs (not while the file is still loading); copied into ZS.store once.
  const kept = ZS.saved || {};
  for (const k of ["best", "days", "kingfins"]) if (ZS.store[k] == null && kept[k] != null) ZS.store[k] = kept[k];
  state = "ready"; coins = 0; shown = 0; lv = { line: 1, hook: 1, reel: 1 }; dayT = 0; camY = 0;
  stats = { fish: 0, hauls: 0, best: null, golden: 0 }; casts = 0; tally = null; overT = 0; newBest = false;
  shopA = 1; shopFlash = [0, 0, 0]; shoalT = 24; goldenSaid = false; sunsetSaid = false; banner = null;
  fxReset(); seaInit(); lifeInit(); hookReset();
});

const dayProgress = () => Math.min(1, dayT / DAY_SECS);
const timeLeft = () => DAY_SECS - dayT;
const holdDown = () => ZS.down("a") || ZS.down("down") || ZS.down("start") || ZS.pointer.down;
const castPressed = () => ZS.pressed("a") || ZS.pressed("down") || ZS.pressed("start");

function buy(i) {
  const u = UPGRADES[i], lvl = lv[u.id], cost = upCost(u, lvl), r = shopRects()[i];
  if (cost == null) { ZS.sound("click"); return; }
  if (coins < cost) { ZS.sound("click"); shopFlash[i] = -0.3; popup(r.x + r.w / 2, camY + r.y - SURF_Y - 4, "Need " + fmtN(cost - coins) + " more", "#ffb0a0", 16, 0.9); return; }
  coins -= cost; lv[u.id]++; shopFlash[i] = 1;
  ZS.sound("powerup");
  burst(r.x + r.w / 2, camY + r.y - SURF_Y + 20, 16, ["#ffd23f", "#fff3b0", "#8fe3ff"], 130);
  popup(r.x + r.w / 2, camY + r.y - SURF_Y - 4, u.name + " " + lv[u.id] + "!", GOLD, 20);
}

// The haul is sold one catch at a time: each pops a number and sends coins flying to the purse.
function startTally() {
  stats.hauls++;
  tally = { items: hook.catch.slice(), i: 0, t: 0.25, total: 0, mult: timeLeft() <= GOLDEN_SECS ? 1.5 : 1, full: hook.catch.length >= hookCap(), end: 0 };
  hook.catch = [];
  if (!tally.items.length) { popup(BOAT_X, -78, "No bites...", "#cfe8ff", 18); tally.end = 0.6; }
}
function tallyUpdate(dt) {
  if (tally.end > 0) { tally.end -= dt; if (tally.end <= 0) { tally = null; state = timeLeft() <= 0 ? endDay() : "ready"; } return; }
  tally.t -= dt;
  if (tally.t > 0) return;
  if (tally.i < tally.items.length) {
    const c = tally.items[tally.i++], val = c.junk ? 0 : Math.round(c.value * tally.mult), x = BOAT_X + ZS.rand(-30, 30);
    tally.t = 0.17;
    if (c.junk) { popup(x, -70, "Junk", "#b8c4cc", 16, 0.8); ZS.sound("step"); return; }
    coins += val; tally.total += val; stats.fish++;
    if (!stats.best || val > stats.best.value) stats.best = { name: c.name, value: val };
    if (c.golden) stats.golden++;
    popup(x, -70, `${c.name} +${val}`, GREEN, c.golden ? 22 : 17);
    for (let k = 0; k < Math.min(5, Math.ceil(val / 12)); k++) flyCoin(BOAT_X + ZS.rand(-14, 14), -30, k * 0.06);
    burst(BOAT_X, -20, 6, ["#ffd23f", "#fff3b0"], 90, 300);
    ZS.sound("coin");
    return;
  }
  // all sold: the full-line bonus, then the haul's total
  if (tally.full && tally.total > 0) {
    const bonus = Math.round(tally.total * FULL_BONUS);
    coins += bonus; tally.total += bonus;
    popup(BOAT_X, -96, "Full line +" + bonus, GOLD, 20, 1.3);
  }
  if (tally.total > 0) { say("HAUL +" + fmtN(tally.total), tally.mult > 1 ? "Golden hour x1.5" : null, 1.3, GREEN); ZS.sound("win"); addShake(2, 0.15); }
  tally.end = 0.8;
}

function endDay() {
  overT = 0; banner = null;
  newBest = coins > (ZS.store.best || 0);
  ZS.store.best = Math.max(ZS.store.best || 0, coins);
  ZS.store.days = (ZS.store.days || 0) + 1;
  ZS.store.kingfins = (ZS.store.kingfins || 0) + stats.golden;
  ZS.save({ best: ZS.store.best, days: ZS.store.days, kingfins: ZS.store.kingfins });
  ZS.submitScore(coins); // the board ranks coins at sunset
  ZS.sound(coins >= GOAL ? "win" : "lose");
  if (coins >= GOAL) burst(ZS.W / 2, camY - 20, 40, ["#ffd23f", "#fff3b0", "#7dff8a", "#8fe3ff"], 220, 200);
  return "over";
}

ZS.loop((dt) => {
  seaUpdate(dt); fxUpdate(dt); lifeUpdate(dt, hook);
  if (banner) { banner.t -= dt; if (banner.t <= 0) banner = null; }
  shown += (coins - shown) * Math.min(1, dt * 8); if (Math.abs(coins - shown) < 0.5) shown = coins;
  for (let i = 0; i < 3; i++) shopFlash[i] += (0 - shopFlash[i]) * Math.min(1, dt * 5);
  shopA += ((state === "ready" ? 1 : 0) - shopA) * Math.min(1, dt * (state === "ready" ? 8 : 16));

  if (state === "over") {
    overT += dt;
    camY += (0 - camY) * Math.min(1, dt * 3);
    if (ZS.bot && overT > 1) ZS.restart();
    else if (overT > 0.8 && (ZS.pressed("start") || ZS.pressed("a") || ZS.pointer.pressed)) { ZS.sound("click"); ZS.restart(); }
    return;
  }

  // the day goes by
  dayT = Math.min(DAY_SECS, dayT + dt);
  if (!goldenSaid && timeLeft() <= GOLDEN_SECS) { goldenSaid = true; say("GOLDEN HOUR", "Every fish pays x1.5 till sunset", 2.4); ZS.sound("powerup"); }
  shoalT -= dt;
  if (shoalT <= 0 && timeLeft() > 12) {
    shoalT = ZS.rand(32, 46);
    const s = startShoal(lineReach());
    say("A SHOAL!", `${s.kind.name} passing at ${Math.round(s.depth / 10)} m`, 2.2, "#8fe3ff");
  }

  if (state === "ready") {
    hookUpdate(dt, false, ZS.t);
    if (timeLeft() <= 0) { state = endDay(); return; }
    for (let i = 0; i < 3; i++) if (ZS.pressed(UPGRADES[i].key)) buy(i);
    if (ZS.pointer.pressed) {
      const i = shopHit(ZS.pointer.x, ZS.pointer.y);
      if (i >= 0) { buy(i); return; }
    }
    if (castPressed() || ZS.pointer.pressed) { state = "dive"; casts++; hookCast(); }
  } else if (state === "dive") {
    if (timeLeft() <= 0 && hook.mode === "sink") { hook.mode = "reel"; if (!sunsetSaid) { sunsetSaid = true; say("SUNSET", "Reel in your last haul", 1.8); } }
    if (hookUpdate(dt, holdDown() && timeLeft() > 0, ZS.t) === "landed") { state = "tally"; startTally(); }
  } else if (state === "tally") {
    hookUpdate(dt, false, ZS.t);
    tallyUpdate(dt);
  }

  // the camera follows the hook: below it while sinking, above it while reeling (to see the fish coming)
  const maxCam = SEA_FLOOR + 100 - (ZS.H - SURF_Y);
  const target = state !== "dive" ? 0 : hook.mode === "sink" ? hook.y - 120 : hook.y - 330;
  camY += (ZS.clamp(target, 0, maxCam) - camY) * Math.min(1, dt * 4);
}, (ctx) => {
  const t = ZS.t, [sx, sy] = shakeOffset();
  ctx.fillStyle = "#05132a"; ctx.fillRect(0, 0, ZS.W, ZS.H);
  ctx.save(); ctx.translate(sx, SURF_Y - camY + sy);
  drawSky(ctx, dayProgress(), t);
  drawShore(ctx, t);
  drawWater(ctx, t);
  drawLedges(ctx, t);
  drawFloor(ctx, t);
  lifeDraw(ctx, t);
  drawSnow(ctx);
  drawLine(ctx, t);
  drawHook(ctx, t);
  fxDrawWorld(ctx);
  drawDark(ctx, hook.x, hook.y);
  drawHookGlow(ctx, t);
  drawBoat(ctx, t);
  drawSurface(ctx, t);
  fxDrawPopups(ctx);
  ctx.restore();
  hudDraw(ctx, t);
  fxDrawScreen(ctx, (wy) => SURF_Y - camY + wy);
});
