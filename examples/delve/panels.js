// panels.js: the village's four windows: the smith (10 upgrades x 5 ranks, kept for good), the hero hall (unlock
// and pick a hero), the wishing well (one blessing for the next run) and the board of best runs. Each closes by
// its ✕ and by Esc; arrows move the gold frame, Space or Enter uses it, a tap does both.

const PANEL = { type: null, t: 0, sel: 0, pop: -1, popT: 0 };
const PX = 50, PY = 24, PW = 540, PH = 312;
const P_CLOSE = { x: PX + PW - 34, y: PY + 6, w: 30, h: 30 };

function openPanel(type) { Object.assign(PANEL, { type, t: 0, sel: type === "hall" ? SAVE.hero : type === "well" ? Math.max(0, BLESSINGS.findIndex((b) => b.id === SAVE.bless)) : 0, pop: -1 }); snd("click", 0.2); IN.stick.on = false; }
function closePanel() { PANEL.type = null; saveGame(); snd("click", 0.15); }
const smithCell = (i) => ({ x: PX + 12 + (i % 2) * 260, y: PY + 52 + Math.floor(i / 2) * 50, w: 256, h: 46 });
const hallCell = (i) => ({ x: PX + 12 + i * 130, y: PY + 52, w: 126, h: 248 });
const wellCell = (i) => ({ x: PX + 12 + (i % 2) * 260, y: PY + 66 + Math.floor(i / 2) * 78, w: 256, h: 72 });
const nope = (s) => { toast(s); snd("click", 0.2); };

function panelUpdate(dt) {
  const p = PANEL; p.t += dt; p.popT += dt;
  if (IN.pause || ZS.pressed("escape") || tapped(P_CLOSE)) { closePanel(); return; }
  const grid = (n, cols) => {
    if (ZS.pressed("left")) p.sel = Math.max(0, p.sel - 1); if (ZS.pressed("right")) p.sel = Math.min(n - 1, p.sel + 1);
    if (ZS.pressed("up")) p.sel = Math.max(0, p.sel - cols); if (ZS.pressed("down")) p.sel = Math.min(n - 1, p.sel + cols);
  };
  let use = -1;
  if (p.type === "smith") {
    grid(UPGRADES.length, 2);
    UPGRADES.forEach((u, i) => { if (tapped(smithCell(i))) { p.sel = i; use = i; } });
    if (keyOk() && p.t > 0.2) use = p.sel;
    if (use >= 0) {
      const u = UPGRADES[use], cost = upCost(u);
      if (SAVE.up[u.id] >= COST_STEP.length) nope(u.name + " is as good as it gets");
      else if (SAVE.coins < cost) nope("Not enough coins. Bring more back from the dungeon");
      else { SAVE.coins -= cost; SAVE.up[u.id]++; p.pop = use; p.popT = 0; saveGame(); calcStats(); snd("powerup", 0.25); const c = smithCell(use); puff(c.x + 24, c.y + 23, 14, ["#ffd23f", "#fff"], { speed: 120, life: 0.5, glow: true }); }
    }
  } else if (p.type === "hall") {
    grid(HEROES.length, 1);
    HEROES.forEach((h, i) => { if (tapped(hallCell(i))) { p.sel = i; use = i; } });
    if (keyOk() && p.t > 0.2) use = p.sel;
    if (use >= 0) {
      const h = HEROES[use];
      if (SAVE.heroes.includes(h.id)) { if (SAVE.hero !== use) { SAVE.hero = use; R.hero = use; calcStats(); H.hp = H.maxHp; snd("powerup", 0.2); p.pop = use; p.popT = 0; saveGame(); } }
      else if (SAVE.coins < h.cost) nope("The " + h.name + " joins for " + h.cost + " coins");
      else { SAVE.coins -= h.cost; SAVE.heroes.push(h.id); SAVE.hero = use; R.hero = use; calcStats(); H.hp = H.maxHp; p.pop = use; p.popT = 0; saveGame(); snd("win", 0.3); flash(0.3, "255,230,160"); const c = hallCell(use); puff(c.x + 63, c.y + 70, 26, ["#ffd23f", "#fff", "#ffb13b"], { speed: 170, life: 0.7, glow: true }); }
    }
  } else if (p.type === "well") {
    grid(BLESSINGS.length, 2);
    BLESSINGS.forEach((b, i) => { if (tapped(wellCell(i))) { p.sel = i; use = i; } });
    if (keyOk() && p.t > 0.2) use = p.sel;
    if (use >= 0) {
      const b = BLESSINGS[use];
      if (b.floor > SAVE.best) nope("Reach floor " + b.floor + " to make this wish");
      else if (SAVE.bless !== b.id) { SAVE.bless = b.id; R.bless = b.id; calcStats(); H.hp = H.maxHp; p.pop = use; p.popT = 0; saveGame(); snd("coin", 0.25); const c = wellCell(use); puff(c.x + 30, c.y + 36, 14, ["#9fd8ff", "#fff"], { speed: 110, life: 0.5, glow: true }); }
    }
  } else if (keyOk() && p.t > 0.2) closePanel();
}

function drawPanel(ctx) {
  const p = PANEL; if (!p.type) return;
  const k = easeOut(Math.min(1, p.t * 5));
  dim(ctx, 0.55 * k);
  ctx.save(); ctx.translate(0, (1 - k) * 24); ctx.globalAlpha = k;
  uiPanel(ctx, PX, PY, PW, PH);
  const title = { smith: "The smith", hall: "Hero hall", well: "Wishing well", board: "Best runs" }[p.type];
  txt(title, PX + 18, PY + 10, 32, COL.gold);
  uiClose(ctx, P_CLOSE.x + 15, P_CLOSE.y + 15);
  if (p.type !== "board") { uiPlate(ctx, PX + PW - 150, PY + 10, 106, 24, 12); uiCoins(ctx, SAVE.coins, PX + PW - 97, PY + 12, 20, "#fff", "center"); }
  const hot = (c, i) => { if (p.sel === i) { ctx.strokeStyle = COL.gold; ctx.lineWidth = 2; rr(ctx, c.x - 1, c.y - 1, c.w + 2, c.h + 2, 7); ctx.stroke(); } if (p.pop === i && p.popT < 0.35) { ctx.fillStyle = "rgba(255,240,180," + (0.5 - p.popT * 1.4) + ")"; rr(ctx, c.x, c.y, c.w, c.h, 6); ctx.fill(); } };
  if (p.type === "smith") {
    txt("Upgrades last for good", PX + 180, PY + 22, 14, "#e8dcc8");
    UPGRADES.forEach((u, i) => {
      const c = smithCell(i), rank = SAVE.up[u.id], max = rank >= COST_STEP.length, cost = upCost(u), can = !max && SAVE.coins >= cost;
      uiInset(ctx, c.x, c.y, c.w, c.h); hot(c, i);
      iconTile(ctx, u.icon, c.x + 6, c.y + 6, 34, u.col, max ? COL.gold : null);
      txt(u.name, c.x + 48, c.y + 3, 20, "#fff");
      fitTxt(u.text.replace("{n}", u.per * Math.min(COST_STEP.length, rank + (max ? 0 : 1))), c.x + 48, c.y + 25, 132, 14, max ? COL.gold : "#e8dcc8");
      const b = { x: c.x + c.w - 68, y: c.y + 4, w: 62, h: 28, kind: max ? "off" : can ? "main" : "plain", label: max ? "Max" : "" };
      uiButton(ctx, b);
      if (!max) uiCoins(ctx, cost, b.x + b.w / 2, b.y + 4, 16, can ? "#3a2414" : "#ff9a8a", "center");
      for (let j = 0; j < COST_STEP.length; j++) { ctx.fillStyle = "#1a0f0c"; ctx.fillRect(b.x + 4 + j * 11, c.y + 34, 9, 8); ctx.fillStyle = j < rank ? COL.gold : "#4a3a30"; ctx.fillRect(b.x + 5 + j * 11, c.y + 35, 7, 6); }
    });
  } else if (p.type === "hall") {
    HEROES.forEach((h, i) => {
      const c = hallCell(i), has = SAVE.heroes.includes(h.id), on = SAVE.hero === i;
      uiInset(ctx, c.x, c.y, c.w, c.h); hot(c, i);
      ctx.fillStyle = on ? "rgba(255,210,63,0.16)" : "rgba(0,0,0,0.2)"; rr(ctx, c.x + 8, c.y + 8, c.w - 16, 76, 6); ctx.fill();
      shadow(ctx, c.x + c.w / 2, c.y + 76, 20, 0.3);
      blit(ctx, h.sprite, c.x + c.w / 2 - 8, c.y + 78 - (on ? Math.abs(Math.sin(ZS.t * 4)) * 3 : 0), { scale: 4, tint: has ? null : "rgba(30,34,50,0.8)" });
      blit(ctx, h.weapon, c.x + c.w / 2 + 34, c.y + 50, { center: true, scale: 2, rot: 0.4, tint: has ? null : "rgba(30,34,50,0.8)" });
      txt(h.name, c.x + c.w / 2, c.y + 88, 24, COL.gold, "center");
      drawIcon(ctx, "suit_hearts", c.x + 22, c.y + 122, 12, "#ff7a6a"); txt(String(h.hp), c.x + 31, c.y + 114, 16, "#fff");
      drawIcon(ctx, "sword", c.x + 74, c.y + 122, 12, "#e8c890"); txt(String(h.dmg), c.x + 83, c.y + 114, 16, "#fff");
      const hh = drawWrapped(h.about, c.x + c.w / 2, c.y + 134, c.w - 14, 14, "#e8dcc8", "center", 13);
      txt(h.specialName, c.x + c.w / 2, c.y + 138 + hh, 16, COL.ember, "center");
      const b = { x: c.x + 10, y: c.y + c.h - 40, w: c.w - 20, h: 32, kind: on ? "off" : has || SAVE.coins >= h.cost ? "main" : "plain", label: on ? "Picked" : has ? "Pick" : "" };
      uiButton(ctx, b);
      if (!has) uiCoins(ctx, h.cost, b.x + b.w / 2, b.y + 6, 16, SAVE.coins >= h.cost ? "#3a2414" : "#ff9a8a", "center");
    });
  } else if (p.type === "well") {
    txt("One wish for your next run. Deeper floors open more.", PX + 18, PY + 44, 16, "#e8dcc8");
    BLESSINGS.forEach((b, i) => {
      const c = wellCell(i), open = b.floor <= SAVE.best, on = SAVE.bless === b.id;
      uiInset(ctx, c.x, c.y, c.w, c.h, on ? 0.8 : 0.6); hot(c, i);
      ctx.save(); if (!open) ctx.globalAlpha *= 0.5;
      iconTile(ctx, open ? b.icon : "lock_closed", c.x + 10, c.y + 14, 44, open ? b.col : "#5a524c", on ? COL.gold : null);
      txt(b.name, c.x + 64, c.y + 8, 20, on ? COL.gold : "#fff");
      drawWrapped(open ? b.text : "Reach floor " + b.floor + " to make this wish.", c.x + 64, c.y + 31, c.w - 100, 14, "#e8dcc8", "left", 14);
      ctx.restore();
      if (on) { ctx.fillStyle = COL.gold; ctx.beginPath(); ctx.arc(c.x + c.w - 20, c.y + 20, 11, 0, TAU); ctx.fill(); drawIcon(ctx, "checkmark", c.x + c.w - 20, c.y + 20, 14, "#3a2414"); }
    });
  } else {
    uiInset(ctx, PX + 14, PY + 52, 270, 246); uiInset(ctx, PX + 294, PY + 52, 232, 246);
    txt("Top delvers", PX + 26, PY + 58, 20, COL.gold);
    const list = Array.isArray(ZS.scores) ? ZS.scores.slice(0, 9) : [];
    if (!list.length) drawWrapped("No runs on the board yet. Yours could be the first.", PX + 26, PY + 90, 240, 16, COL.dim, "left", 17);
    list.forEach((e, i) => { const y = PY + 84 + i * 23, me = e.name === ZS.player; txt(String(i + 1), PX + 40, y, 18, i < 3 ? COL.gold : COL.dim, "right"); fitTxt(String(e.name || "?"), PX + 50, y, 140, 18, me ? COL.gold : "#fff"); txt(String(e.score), PX + 272, y, 18, "#fff", "right"); });
    txt("Your runs", PX + 306, PY + 58, 20, COL.gold);
    [["flag_triangle", "Best floor", SAVE.best], ["trophy", "Best score", SAVE.bestScore], ["door", "Runs", SAVE.runs], ["crown_a", "Dungeon beaten", SAVE.wins], ["skull", "Monsters slain", SAVE.kills]].forEach((r, i) => { const y = PY + 88 + i * 26; drawIcon(ctx, r[0], PX + 316, y + 9, 15, "#e8c890"); txt(r[1], PX + 330, y, 18, "#fff4dc"); txt(String(r[2]), PX + 514, y, 18, "#fff", "right"); });
    drawWrapped("The score of a run is the floor you reached x 1000, plus the monsters you slew.", PX + 306, PY + 232, 212, 14, COL.dim, "left", 14);
  }
  ctx.restore();
}
