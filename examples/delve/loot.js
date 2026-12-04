// loot.js: what lies in a room and what the hero can use there: coins, hearts, keys and potions, gear and its
// rarities, chests (one free, one that wants a key), the shop's goods, the shrine's offer, and "ACT": the one
// thing the hero can use right now (the prompt button, E or Enter, or a tap on the thing itself).

const ACT = { on: false, label: "", fn: null, x: 0, y: 0, cost: 0 };

function gearText(it) { const n = it.flat ? Math.round(it.v) : Math.round(it.v * 100); return it.word.startsWith("less") ? n + "% " + it.word : "+" + n + (it.flat ? " " : "% ") + it.word; }
function rollGear(minR, rng) {
  rng = rng || Math.random;
  const f = R.floor, v = rng() + f * 0.012;
  const r = Math.max(minR | 0, v > 1.02 ? 3 : v > 0.9 ? 2 : v > 0.6 ? 1 : 0), k = pickOf(GEAR, rng);
  return { slot: k.slot, name: (r ? RARITY[r].name + " " : "") + (r ? k.name.toLowerCase() : k.name), sprite: k.sprite, r, k: k.k, v: k.flat ? Math.round(k.v * GEAR_MULT[r]) : Math.round(k.v * GEAR_MULT[r] * 100) / 100, word: k.word, flat: !!k.flat };
}
function equip(it) {
  const old = R.gear[it.slot], before = H.maxHp;
  R.gear[it.slot] = it; calcStats();
  if (H.maxHp > before) H.hp += H.maxHp - before;
  popText(H.x, H.y - 34, it.name, RARITY[it.r].col, 18); snd("powerup", 0.2); ring(H.x, H.y - 8, 8, 40, 0.4, "255,255,255", 4);
  return old;
}

// ---- things on the floor
function dropItem(k, x, y, o) {
  const a = rnd(0, TAU), sp = rnd(30, 80);
  const it = Object.assign({ k, x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.7, z: 1, vz: rnd(120, 200), t: 0, v: 1, ph: rnd(0, 6) }, o || {});
  RM.items.push(it); return it;
}
function dropCoins(x, y, total, spread) {
  total = Math.max(1, Math.round(total));
  const n = Math.min(14, total), each = Math.floor(total / n); let rest = total - each * n;
  for (let i = 0; i < n; i++) { const it = dropItem("coin", x, y, { v: each + (rest-- > 0 ? 1 : 0) }); if (spread) { it.vx *= spread / 40; it.vy *= spread / 40; } }
}
function gainCoins(v) {
  R.coinFrac += v * (1 + H.S.coinPct); const got = Math.floor(R.coinFrac); R.coinFrac -= got;
  R.coins += got; R.earned += got; return got;
}
function itemsUpdate(dt) {
  const reach = FEEL.pickup + H.S.magnet * 45, calm = aliveCount() === 0;
  for (const it of RM.items) {
    it.t += dt;
    if (it.z > 0 || it.vz) {
      it.vz -= 520 * dt; it.z += it.vz * dt; it.x = clamp(it.x + it.vx * dt, 40, 600); it.y = clamp(it.y + it.vy * dt, 64, 300);
      if (it.z <= 0) { it.z = 0; it.vz = it.vz < -90 ? -it.vz * 0.4 : 0; it.vx *= 0.5; it.vy *= 0.5; if (!it.vz && it.k !== "coin" && solidCell(cellC(it.x), cellR(it.y), "mon")) { const p = freeSpot(it.x, it.y, 8, "mon"); it.x = p.x; it.y = p.y; } }
    }
    if (it.t < 0.4 || it.k === "gear" || it.k === "shop" || H.dead) continue;
    const d = dist(it.x, it.y, H.x, H.y) || 1;
    if (it.k === "coin" && (d < reach || (calm && it.t > 0.7))) { const sp = Math.min(d, (calm ? 420 : 300) * dt); it.x += ((H.x - it.x) / d) * sp; it.y += ((H.y - it.y) / d) * sp; }
    if (d > 15) continue;
    if (it.k === "coin") { const got = gainCoins(it.v); if (got) popText(H.x + rnd(-8, 8), H.y - 26, "+" + got, COL.green, 14); snd("coin", 0.1, 0.05); it.dead = true; }
    else if (it.k === "heart") { if (H.hp < H.maxHp) { healHero(FEEL.heartHeal); snd("powerup", 0.15); it.dead = true; } }
    else if (it.k === "key") { R.keys++; popText(H.x, H.y - 30, "+1 key", COL.gold); snd("coin", 0.2); it.dead = true; }
    else if (it.k === "potion") { if (R.potions < FEEL.potionMax) { R.potions++; popText(H.x, H.y - 30, "+1 potion", "#ff9a9a"); snd("coin", 0.2); it.dead = true; } }
  }
  prune(RM.items);
}

// ---- chests
function addChest(c, r, o) { const ch = Object.assign({ c, r, x: c * T + 16, y: r * T + OY + 26, open: false, locked: false, kind: "gear", t: 0 }, o || {}); RM.chests.push(ch); RM.sol[r][c] = 2; return ch; }
function openChest(ch) {
  if (ch.open) return;
  if (ch.locked) { if (R.keys < 1) { if (!ch.told || ZS.t - ch.told > 2) { toast("Locked. It wants a key."); ch.told = ZS.t; snd("click", 0.2); } return; } R.keys--; popText(ch.x, ch.y - 34, "-1 key", COL.gold); }
  ch.open = true; ch.t = 0; R.chests++;
  snd("powerup", 0.25); shake(2); ring(ch.x, ch.y - 12, 6, 44, 0.4, "255,220,120", 5); puff(ch.x, ch.y - 14, 18, ["#ffd23f", "#fff", "#ffb13b"], { speed: 150, life: 0.6, up: 80, g: 240, glow: true });
  const mul = (1 + H.S.chestPct) * FLOOR.coinMul(R.floor);
  dropCoins(ch.x, ch.y + 8, (ch.locked ? 26 : 14) * mul * rnd(0.8, 1.2), 60);
  if (ch.kind === "power") { R.cardsDue = { minR: 1, why: "The chest held a power" }; }
  else { const g = dropItem("gear", ch.x, ch.y + 10, { gear: rollGear(ch.locked ? 1 : 0) }); g.vx = 0; g.vy = 60; }
  if (ch.locked) dropItem("potion", ch.x, ch.y + 8);
}

// ---- the shop and the shrine: set up when their room is first built
function stockShop(room, rng) {
  const f = R.floor, up = 1 + SHOP.perFloor * (f - 1), price = (p) => Math.round(p * up);
  const pw = rollPowers(1, 1, rng)[0] || rollPowers(1, 0, rng)[0], g = rollGear(1, rng);
  const goods = [
    { what: "potion", name: "Potion", text: "Heals " + FEEL.potionHeal + " when you drink it", sprite: "dungeon/potion_round_red.png", price: price(SHOP.potion) },
    { what: "heal", name: "Healing draught", text: "Heals you fully, now", sprite: "dungeon/potion_round_green.png", price: price(SHOP.heal) },
    pw ? { what: "power", name: pw.name, text: powerText(pw, (R.powers[pw.id] | 0) + 1), power: pw.id, price: price(SHOP.power * (pw.r === 2 ? 1.5 : 1)) } : { what: "key", name: "Key", text: "Opens a locked chest", sprite: "town/key.png", price: price(SHOP.key) },
    { what: "gear", name: g.name, text: gearText(g), sprite: g.sprite, gear: g, price: price(SHOP.gear[g.r]) },
  ];
  if (pw && rng() < 0.5) goods[0] = { what: "key", name: "Key", text: "Opens a locked chest", sprite: "town/key.png", price: price(SHOP.key) };
  goods.forEach((s, i) => { const c = [4, 8, 11, 15][i]; room.items.push(Object.assign({ k: "shop", x: c * T + 16, y: 6 * T + OY + 8, z: 0, vz: 0, vx: 0, vy: 0, t: 1, ph: i * 1.3 }, s)); });
  room.keeper = { x: 320, y: 4 * T + OY, sprite: "dungeon/woman_grey_hair.png" };
}
function buyGood(it) {
  if (R.coins < it.price) { toast("Not enough coins"); snd("click", 0.2); return; }
  if (it.what === "potion" && R.potions >= FEEL.potionMax) { toast("You can't carry more potions"); return; }
  R.coins -= it.price; it.dead = true; snd("coin", 0.25); popText(it.x, it.y - 30, "-" + it.price, COL.gold); puff(it.x, it.y - 10, 10, ["#ffd23f", "#fff"], { speed: 90, glow: true });
  if (it.what === "potion") R.potions++;
  else if (it.what === "key") R.keys++;
  else if (it.what === "heal") healHero(9999);
  else if (it.what === "power") { givePower(it.power); toast("New power: " + it.name, RARITY[POWER[it.power].r].col); }
  else if (it.what === "gear") { const old = equip(it.gear); if (old) { const d = dropItem("gear", it.x, it.y + 6, { gear: old }); d.vx = 0; d.vy = 0; } }
  prune(RM.items);
}
function takeGear(it) {
  const old = equip(it.gear); it.dead = true; prune(RM.items);
  if (old) { const d = dropItem("gear", it.x, it.y, { gear: old }); d.vx = 0; d.vy = 0; }
}

// ---- what can be used right now
function findAct() {
  ACT.on = false; ACT.fn = null; ACT.item = null;
  if (H.dead || R.state !== "play") return;
  let best = 44, pick = null;
  for (const it of RM.items) { if (it.k !== "gear" && it.k !== "shop") continue; if (it.t < 0.5) continue; const d = dist(it.x, it.y, H.x, H.y); if (d < best) { best = d; pick = it; } }
  if (pick) { ACT.on = true; ACT.item = pick; ACT.x = pick.x; ACT.y = pick.y; ACT.cost = pick.k === "shop" ? pick.price : 0; ACT.label = pick.k === "shop" ? "Buy" : "Take"; ACT.fn = () => (pick.k === "shop" ? buyGood(pick) : takeGear(pick)); return; }
  const al = RM.altar;
  if (al && !al.used && dist(al.x, al.y, H.x, H.y) < 50) {
    ACT.on = true; ACT.x = al.x; ACT.y = al.y; ACT.cost = 0; ACT.label = "Offer 20 health";
    ACT.fn = () => { if (H.hp <= 21) { toast("You are too weak for that"); return; } H.hp -= 20; al.used = true; popText(H.x, H.y - 30, "-20", COL.red, 20); flash(0.3, "255,120,60"); snd("hurt", 0.2); ring(al.x, al.y - 10, 8, 80, 0.6, "255,140,60", 6); R.cardsDue = { minR: 1, why: "The ember font answers" }; };
  }
}
function lootUpdate(dt) {
  itemsUpdate(dt);
  for (const ch of RM.chests) { ch.t += dt; if (!ch.open && !H.dead && dist(ch.x, ch.y - 8, H.x, H.y) < 30) openChest(ch); }
  findAct();
  BTN.act.on = ACT.on;
  if (ACT.on && ACT.fn) {
    const tapIt = IN.tap && dist(ZS.pointer.x, ZS.pointer.y, ACT.x, ACT.y - 12) < 26;
    if (IN.act || tapIt) { IN.dodge = false; IN.rollTo = null; ACT.fn(); }
  }
}

// ---- drawing (each thing goes into the list sorted by y)
function drawLoot(ctx, list) {
  const t = ZS.t;
  for (const it of RM.items) {
    const bobY = it.k === "coin" ? 0 : Math.sin(t * 3 + it.ph) * 2;
    if (it.k === "gear" || it.k === "shop") addLight(it.x, it.y - 12, 40, 0.6, 0);
    list.push({ y: it.y + (it.k === "shop" ? 14 : 0), fn: () => {
      const y = it.y - it.z;
      if (it.k === "shop") { blit(ctx, "dungeon/table.png", it.x, it.y + 18, {}); }
      else shadow(ctx, it.x, it.y + 3, it.k === "coin" ? 4 : 7, 0.3);
      if (it.k === "coin") blit(ctx, "town/coin.png", it.x, y - 2, { center: true, scale: 1, sx: Math.max(0.25, Math.abs(Math.cos(t * 5 + it.ph))) });
      else if (it.k === "heart") drawIcon(ctx, "suit_hearts", it.x, y - 8 + bobY, 14 + Math.sin(t * 6 + it.ph) * 1.5, "#ff5a5a");
      else if (it.k === "key") blit(ctx, "town/key.png", it.x, y - 8 + bobY, { center: true, scale: 1 });
      else if (it.k === "potion") blit(ctx, "dungeon/potion_round_red.png", it.x, y - 8 + bobY, { center: true, scale: 1 });
      else {
        const r = it.gear ? it.gear.r : it.power ? POWER[it.power].r : 0, yy = y - 14 + bobY;
        ctx.fillStyle = RARITY[r].col; ctx.globalAlpha = 0.22 + 0.1 * Math.sin(t * 4 + it.ph); ctx.beginPath(); ctx.arc(it.x, yy, 15, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
        if (it.power) iconTile(ctx, POWER[it.power].icon, it.x - 11, yy - 11, 22, POWER[it.power].col, RARITY[r].col);
        else blit(ctx, it.sprite || it.gear.sprite, it.x, yy, { center: true });
        if (it.k === "shop") { const afford = R.coins >= it.price; uiPlate(ctx, it.x - 20, it.y + 20, 40, 15, 5); uiCoins(ctx, it.price, it.x, it.y + 20, 14, afford ? "#fff" : COL.red, "center"); }
      }
    } });
  }
  for (const ch of RM.chests) list.push({ y: ch.y, fn: () => {
    shadow(ctx, ch.x, ch.y + 1, 12, 0.35);
    const pop = ch.open && ch.t < 0.2 ? 1 + (0.2 - ch.t) * 1.5 : 1;
    blit(ctx, ch.open ? "dungeon/chest_open.png" : "dungeon/chest_closed.png", ch.x, ch.y + 2, { sy: pop, tint: ch.locked && !ch.open ? "rgba(255,200,40,0.35)" : null });
    if (!ch.open) {
      if (ch.locked) drawIcon(ctx, "lock_closed", ch.x, ch.y - 34 + Math.sin(t * 3) * 2, 16, COL.gold);
      if (Math.random() < 0.04) puff(ch.x + rnd(-10, 10), ch.y - rnd(6, 22), 1, "#ffe9a0", { up: 20, speed: 6, life: 0.6, glow: true });
    }
  } });
  for (const ch of RM.chests) if (!ch.open) addLight(ch.x, ch.y - 10, 50, 0.6, 0.2);
  const al = RM.altar;
  if (al) {
    addLight(al.x, al.y - 10, 90, al.used ? 0.4 : 0.9, al.used ? 0 : 0.7);
    list.push({ y: al.y, fn: () => {
      shadow(ctx, al.x, al.y + 2, 14, 0.4);
      blit(ctx, al.used ? "dungeon/basin_empty.png" : "dungeon/basin_slime.png", al.x, al.y + 4, { tint: al.used ? null : "rgba(255,110,20,0.55)" });
      if (!al.used) for (let i = 0; i < 3; i++) { const fh = 7 + Math.sin(t * 12 + i * 2) * 3; ctx.fillStyle = i === 1 ? "#fff3b0" : "#ffb13b"; ctx.fillRect(Math.round(al.x - 7 + i * 5), Math.round(al.y - 16 - fh), 4, Math.round(fh)); }
      if (!al.used && Math.random() < 0.2) puff(al.x + rnd(-6, 6), al.y - 20, 1, "#ffb13b", { up: 50, speed: 8, life: 0.6, glow: true });
    } });
  }
  const kp = RM.keeper;
  if (kp) addLight(kp.x, kp.y - 12, 64, 0.8, 0.25);
  if (kp) list.push({ y: kp.y, fn: () => { shadow(ctx, kp.x, kp.y - 1, 9); blit(ctx, kp.sprite, kp.x, kp.y - Math.abs(Math.sin(t * 2.2)) * 1.5, { flip: H.x < kp.x }); } });
}
// the name and numbers of the thing the hero stands at, above it
function drawActTip(ctx) {
  if (!ACT.on) return;
  const it = ACT.item;
  if (it) {
    const g = it.gear, r = g ? g.r : it.power ? POWER[it.power].r : 0, lines = [it.name || g.name, it.text || gearText(g)], cols = [RARITY[r].col, "#fff"];
    if (g && R.gear[g.slot]) { lines.push("You have: " + gearText(R.gear[g.slot])); cols.push(COL.dim); }
    uiTip(ctx, lines, it.x, Math.min(it.y - 34, Math.abs(H.x - it.x) < 90 ? H.y - 34 : 999), cols);      // above the hero too, never over them
  } else uiTip(ctx, ["The ember font", "20 health for a strong power"], ACT.x, ACT.y - 40, [COL.ember, "#fff"]);
}
