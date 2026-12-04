// cards.js: the cards that open over the dungeon: the choice of three powers after a cleared room, the pause
// card with the whole build (Esc), the card after the last boss, and the results of a run. One is open at a
// time (CARD.type); each works by tap and by keys, and closes by its own button or Esc where that makes sense.

const CARD = { type: null, t: 0, sel: 0, list: [], why: "", minR: 0, data: null, picked: -1, pickT: 0, btns: [] };

function openPowerCards(minR, why) {
  const list = rollPowers(3, minR);
  if (!list.length) { const got = gainCoins(25); toast("Every power is yours: +" + got + " coins", COL.green); return; }
  Object.assign(CARD, { type: "powers", t: 0, sel: 1 % list.length, list, why: why || "", minR: minR | 0, picked: -1, pickT: 0 });
  snd("powerup", 0.2);
}
function openResults(data) { Object.assign(CARD, { type: "results", t: 0, sel: 0, data }); }
function openPause() { Object.assign(CARD, { type: "pause", t: 0, sel: -1 }); snd("click", 0.2); }
function openVictory() { Object.assign(CARD, { type: "victory", t: 0, sel: 0 }); snd("win", 0.3); }
function closeCard() { CARD.type = null; IN.stick.on = false; }

const PC = { w: 176, h: 214, y: 78, gap: 12 };
const pcRect = (i, n) => ({ x: ZS.W / 2 - (n * PC.w + (n - 1) * PC.gap) / 2 + i * (PC.w + PC.gap), y: PC.y, w: PC.w, h: PC.h });
const REROLL = { x: 245, y: 304, w: 150, h: 32 };

function cardUpdate(dt) {
  const c = CARD; c.t += dt;
  if (c.type === "powers") {
    const n = c.list.length;
    if (c.picked >= 0) { c.pickT += dt; if (c.pickT > 0.32) { const p = c.list[c.picked]; closeCard(); givePower(p.id); toast(p.name + (R.powers[p.id] > 1 ? " x" + R.powers[p.id] : ""), RARITY[p.r].col); } return; }
    if (c.t < 0.25) return;
    if (ZS.pressed("left")) { c.sel = (c.sel + n - 1) % n; snd("click", 0.1); }
    if (ZS.pressed("right")) { c.sel = (c.sel + 1) % n; snd("click", 0.1); }
    let pick = -1;
    if (keyOk()) pick = c.sel;
    for (let i = 0; i < n; i++) { if (ZS.pressed(String(i + 1))) pick = i; if (tapped(pcRect(i, n))) pick = i; }
    if (ZS.bot && c.t > FEEL.botPick) pick = Math.floor(Math.random() * n);
    if (R.rerolls > 0 && (tapped(REROLL) || ZS.pressed("r"))) { R.rerolls--; c.list = rollPowers(3, c.minR); c.t = 0.1; c.sel = 1 % Math.max(1, c.list.length); snd("jump", 0.15); if (!c.list.length) closeCard(); return; }
    if (pick >= 0) { c.picked = pick; c.sel = pick; c.pickT = 0; snd("powerup", 0.3); flash(0.2, "255,230,160"); }
  } else if (c.type === "results") {
    const b = { x: 240, y: 296, w: 160, h: 36 };
    if (c.t > 0.8 && (tapped(b) || keyOk() || (ZS.bot && c.t > 1.2))) { closeCard(); if (ZS.bot) botRun(); else openVillage(); }
  } else if (c.type === "pause") {
    const [resume, quit] = pauseBtns();
    if (IN.pause && c.t > 0.15 || tapped(resume) || tapped(PAUSE_X) || ZS.pressed("enter")) { closeCard(); return; }
    if (tapped(quit) || ZS.pressed("g")) { closeCard(); endRun(false); return; }
    if (ZS.bot && c.t > 1) { closeCard(); return; }
    R.order.forEach((id, i) => { if (tapped(pauseIcon(i))) c.sel = i; });
    if (ZS.pressed("right")) c.sel = Math.min(R.order.length - 1, c.sel + 1);
    if (ZS.pressed("left")) c.sel = Math.max(0, c.sel - 1);
  } else if (c.type === "victory") {
    const [deeper, home] = victoryBtns();
    if (ZS.pressed("left") || ZS.pressed("right")) c.sel = 1 - c.sel;
    if (c.t < 0.6) return;
    if (tapped(deeper) || (keyOk() && c.sel === 0) || (ZS.bot && c.t > 1)) { closeCard(); R.endless = true; R.fadeDir = 1; R.fadeFn = () => enterFloor(R.floor + 1); }
    else if (tapped(home) || (keyOk() && c.sel === 1)) { closeCard(); endRun(true); }
  }
}
const PAUSE_X = { x: 571, y: 23, w: 30, h: 30 };
const pauseBtns = () => [{ x: 348, y: 296, w: 116, h: 34, label: "Back", kind: "main" }, { x: 472, y: 296, w: 116, h: 34, label: "Give up", kind: "plain" }];
const pauseIcon = (i) => ({ x: 234 + (i % 11) * 32, y: 82 + Math.floor(i / 11) * 32, w: 28, h: 28 });
const victoryBtns = () => [{ x: 170, y: 250, w: 140, h: 38, label: "Go deeper", kind: "main" }, { x: 330, y: 250, w: 140, h: 38, label: "Go home", kind: "plain" }];

function dim(ctx, a) { ctx.fillStyle = "rgba(8,4,12," + a + ")"; ctx.fillRect(0, 0, ZS.W, ZS.H); }
function cardDraw(ctx) {
  const c = CARD; if (!c.type) return;
  if (c.type === "powers") drawPowerCards(ctx);
  else if (c.type === "results") drawResults(ctx);
  else if (c.type === "pause") drawPause(ctx);
  else if (c.type === "victory") {
    dim(ctx, 0.7 * Math.min(1, c.t * 3));
    uiPanel(ctx, 140, 70, 360, 240);
    txt("The Ember Warden is gone", 320, 88, 32, COL.gold, "center");
    drawWrapped("You reached the bottom of Emberdeep. Go home with your coins, or go deeper: the dungeon has no end, and the bosses come back stronger.", 320, 132, 310, 16, "#fff4dc", "center", 17);
    uiCoins(ctx, R.coins, 320, 216, 20, "#fff", "center");
    victoryBtns().forEach((b, i) => uiButton(ctx, b, IN.keys && c.sel === i));
  }
}
function drawPowerCards(ctx) {
  const c = CARD, n = c.list.length, t = c.t;
  dim(ctx, 0.66 * Math.min(1, t * 4));
  txt("Choose a power", 320, 22, 40, COL.gold, "center");
  txt(c.why, 320, 58, 16, "#e8dcc8", "center");
  for (let i = 0; i < n; i++) {
    const p = c.list[i], b = pcRect(i, n), rar = RARITY[p.r], have = R.powers[p.id] | 0;
    const k = easeOut(clamp((t - i * 0.07) / 0.3, 0, 1)), hot = (c.picked < 0 && (IN.keys ? c.sel === i : inRect(b, ZS.pointer.x, ZS.pointer.y))) || c.picked === i;
    const y = b.y + (1 - k) * 60 - (hot ? 6 : 0);
    ctx.save(); ctx.globalAlpha = k * (c.picked >= 0 && c.picked !== i ? Math.max(0.15, 1 - c.pickT * 5) : 1);
    if (hot) { ctx.fillStyle = rar.col; ctx.globalAlpha *= 0.35; rr(ctx, b.x - 5, y - 5, b.w + 10, b.h + 10, 14); ctx.fill(); ctx.globalAlpha = k; }
    uiPanel(ctx, b.x, y, b.w, b.h);
    ctx.fillStyle = rar.dark; rr(ctx, b.x + 10, y + 10, b.w - 20, 74, 8); ctx.fill();
    ctx.strokeStyle = rar.col; ctx.lineWidth = 2; rr(ctx, b.x + 10, y + 10, b.w - 20, 74, 8); ctx.stroke();
    iconTile(ctx, p.icon, b.x + b.w / 2 - 26, y + 21 + Math.sin(ZS.t * 3 + i) * 1.5, 52, p.col, rar.col);
    fitTxt(p.name, b.x + b.w / 2, y + 90, b.w - 20, 24, COL.gold, "center");
    txt(rar.name + (p.max > 1 ? "  ·  " + (have + 1) + " of " + p.max : ""), b.x + b.w / 2, y + 114, 14, rar.col, "center");
    drawWrapped(powerText(p, have + 1), b.x + b.w / 2, y + 136, b.w - 26, 16, "#fff", "center", 16);
    if (have > 0) txt("Yours already. It grows.", b.x + b.w / 2, y + b.h - 34, 14, COL.dim, "center");
    if (!IN.touch) { ctx.fillStyle = "rgba(38,22,14,0.7)"; ctx.beginPath(); ctx.arc(b.x + b.w / 2, y + b.h - 2, 11, 0, TAU); ctx.fill(); ZS.text(String(i + 1), b.x + b.w / 2, y + b.h - 2, { size: 16, color: "#fff4dc", align: "center", baseline: "middle" }); }
    if (c.picked === i) { ctx.fillStyle = "rgba(255,255,255," + Math.max(0, 0.6 - c.pickT * 2.5) + ")"; rr(ctx, b.x, y, b.w, b.h, 12); ctx.fill(); }
    ctx.restore();
  }
  if (R.rerolls > 0 && c.picked < 0) uiButton(ctx, Object.assign({ label: "New cards (" + R.rerolls + ")", kind: "plain", icon: "arrow_rotate", size: 16 }, REROLL));
}
function drawResults(ctx) {
  const c = CARD, d = c.data, k = easeOut(Math.min(1, c.t * 2.5));
  dim(ctx, 0.72 * Math.min(1, c.t * 2));
  const x = 170, y = 20 + (1 - k) * 30, w = 300, h = 322;
  ctx.save(); ctx.globalAlpha = k;
  uiPanel(ctx, x, y, w, h);
  txt(d.won ? "Emberdeep is beaten" : "You fell", 320, y + 14, 32, d.won ? COL.gold : "#ffb0a0", "center");
  const best = d.newBest && c.t > 1.2;
  txt(best ? "A new best floor!" : landOf(d.floor).name, 320, y + 46, best && c.t < 1.4 ? 18 : 16, best ? COL.gold : "#e8dcc8", "center");
  uiInset(ctx, x + 18, y + 68, w - 36, 118);
  const m = Math.floor(d.time / 60), s = Math.floor(d.time % 60);
  const rows = [["flag_triangle", "Floor reached", d.floor], ["door", "Rooms cleared", d.rooms], ["skull", "Monsters slain", d.kills], ["hourglass", "Time", m + ":" + (s < 10 ? "0" : "") + s], ["star", "Powers taken", d.powers]];
  rows.forEach((r, i) => {
    const ry = y + 74 + i * 22, on = c.t > 0.3 + i * 0.12;
    if (!on) return;
    drawIcon(ctx, r[0], x + 36, ry + 9, 15, "#e8c890"); txt(r[1], x + 52, ry, 18, "#fff4dc"); txt(String(r[2]), x + w - 30, ry, 18, "#fff", "right");
  });
  const shown = Math.round(d.coins * clamp((c.t - 0.9) / 0.8, 0, 1));
  txt("Coins banked", 320, y + 192, 16, COL.gold, "center");
  uiCoins(ctx, "+" + shown, 320, y + 208, 32, COL.green, "center");
  txt("Score " + d.score + (d.newScore ? "  ·  your best yet" : ""), 320, y + 246, 16, d.newScore ? COL.gold : COL.dim, "center");
  ctx.restore();
  if (c.t > 0.8) uiButton(ctx, { x: 240, y: 296, w: 160, h: 36, label: "To the village", kind: "main" }, IN.keys);
}
function drawPause(ctx) {
  const c = CARD, h = HEROES[R.hero], S = H.S;
  dim(ctx, 0.7);
  uiPanel(ctx, 40, 24, 560, 316);
  txt("Your build", 60, 36, 32, COL.gold);
  txt("Floor " + R.floor + "  ·  " + landOf(R.floor).name, 580 - 40, 46, 16, "#e8dcc8", "right");
  uiClose(ctx, PAUSE_X.x + 15, PAUSE_X.y + 15);
  // the hero and the numbers
  uiInset(ctx, 56, 74, 162, 256);
  blit(ctx, h.sprite, 96, 132, { scale: 3 }); txt(h.name, 126, 88, 24, COL.gold); txt(h.specialName, 126, 110, 14, COL.dim);
  const stats = [["Health", Math.ceil(H.hp) + " / " + H.maxHp], ["Damage", Math.round(H.dmg)], ["Attacks a second", (Math.round(H.rate * 10) / 10)], ["Critical hits", Math.round(S.crit * 100) + "%"], ["Move speed", Math.round(H.speed)], ["Damage taken", "-" + Math.round(S.armor * 100) + "%"]];
  stats.forEach((s, i) => { txt(s[0], 66, 142 + i * 17, 16, "#e8dcc8"); txt(String(s[1]), 208, 142 + i * 17, 16, "#fff", "right"); });
  SLOTS.forEach((s, i) => { const it = R.gear[s]; uiSlot(ctx, 66, 250 + i * 26, 22, it && it.sprite, it && it.r, "shield"); txt(it ? gearText(it) : SLOT_NAME[s] + ": none", 94, 253 + i * 26, 14, it ? RARITY[it.r].col : COL.dim); });
  // the powers
  uiInset(ctx, 226, 74, 362, 150);
  if (!R.order.length) txt("No powers yet. Clear a room to pick one.", 407, 140, 16, COL.dim, "center");
  R.order.forEach((id, i) => { const p = POWER[id], b = pauseIcon(i); iconTile(ctx, p.icon, b.x, b.y, 28, p.col, RARITY[p.r].col, R.powers[id]); if (c.sel === i) { ctx.strokeStyle = COL.gold; ctx.lineWidth = 2; rr(ctx, b.x - 2, b.y - 2, 32, 32, 7); ctx.stroke(); } });
  uiInset(ctx, 226, 230, 362, 58);
  const sp = POWER[R.order[c.sel]];
  if (sp) { txt(sp.name + (sp.max > 1 ? "  " + R.powers[sp.id] + " of " + sp.max : ""), 236, 236, 20, RARITY[sp.r].col); fitTxt(powerText(sp, R.powers[sp.id]), 236, 260, 344, 16, "#fff"); }
  else { txt(h.specialName + " (special)", 236, 236, 20, COL.gold); fitTxt(h.specialAbout, 236, 260, 344, 16, "#fff"); }
  uiCoins(ctx, R.coins, 236, 294, 20, "#fff"); txt("banked at the end", 236, 316, 14, COL.dim);
  pauseBtns().forEach((b) => uiButton(ctx, b));
}
