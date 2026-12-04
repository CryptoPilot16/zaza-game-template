// mapscreen.js: the screen between battles: the three maps as cards with a small picture of each, the stars won
// on them (normal and hard), Play and Hard buttons, the way into the upgrade tree and the score board.

const MS = { sel: 0, btn: 0, t: 0, msg: null };

function openMapScreen() {
  G.screen = "map"; MS.t = 0; MS.msg = null; B.card = null; closeRing();
  let last = 0; for (let i = 0; i < MAPS.length; i++) if (mapOpen(i)) last = i;
  MS.sel = clamp(SAVE.stars[last] > 0 ? last : last, 0, MAPS.length - 1); MS.btn = 0;
}
const mapCard = (i) => ({ x: 16 + i * 206, y: 52, w: 196, h: 238 });
function mapButtons(i) {
  const c = mapCard(i);
  return [{ x: c.x + 10, y: c.y + 192, w: 86, h: 38, label: "Play", icon: "forward", kind: "beige", off: !mapOpen(i) },
    { x: c.x + 100, y: c.y + 192, w: 86, h: 38, label: "Hard", icon: "skull", off: !hardOpen(i) }];
}
const TREE_BTN = { x: 494, y: 8, w: 130, h: 38, label: "Upgrades", icon: "star" };

function mapScreenTick(dt) {
  MS.t += dt;
  if (MS.msg) { MS.msg.t -= dt; if (MS.msg.t <= 0) MS.msg = null; }
  if (ZS.bot && MS.t > 1) { beginBattle(0, false); return; }
  if (tapped(TREE_BTN) || ZS.pressed("u")) { snd("click", 0.2); openTree(); return; }
  if (ZS.pressed("left")) { MS.sel = (MS.sel + MAPS.length - 1) % MAPS.length; IN.keys = true; }
  if (ZS.pressed("right")) { MS.sel = (MS.sel + 1) % MAPS.length; IN.keys = true; }
  if (ZS.pressed("up") || ZS.pressed("down")) { MS.btn = 1 - MS.btn; IN.keys = true; }
  for (let i = 0; i < MAPS.length; i++) {
    const bs = mapButtons(i);
    for (let k = 0; k < 2; k++) {
      const key = keyGo() && MS.sel === i && MS.btn === k;
      if (!(key || tapped(bs[k]))) continue;
      MS.sel = i; MS.btn = k;
      if (bs[k].off) { MS.msg = { text: k ? "Win " + MAPS[i].name + " once to open its hard mode." : "Win " + MAPS[i - 1].name + " to open this map.", t: 3 }; snd("click", 0.1); }
      else { snd("click", 0.25); beginBattle(i, k === 1); }
      return;
    }
    if (tapped(mapCard(i))) { MS.sel = i; return; }
  }
}
// a small picture of a map: its ground, shrunk, with the pads as dots
function drawMapThumb(ctx, i, x, y, w, h) {
  const pic = groundPic(i), m = MAPS[i];
  ctx.save(); rr(ctx, x, y, w, h, 6); ctx.clip();
  if (pic) ctx.drawImage(pic, 0, 0, W, H, x, y, w, h); else { ctx.fillStyle = GROUND_COL[m.ground]; ctx.fillRect(x, y, w, h); }
  const k = w / W;
  if (m.pad) for (const p of m.pad) { ctx.fillStyle = "rgba(30,40,45,0.5)"; ctx.fillRect(x + p.x * k - 3, y + p.y * k - 3, 6, 6); ctx.fillStyle = "rgba(255,255,255,0.8)"; ctx.fillRect(x + p.x * k - 2, y + p.y * k - 2, 4, 4); }
  for (const d of (SCENE.decorOf && SCENE.decorOf[i]) || []) ZS.sprite("td/" + d.art + ".png", x + d.x * k, y + d.y * k, { scale: d.s * k * 1.25, rot: d.rot });
  ctx.restore();
  ctx.strokeStyle = "rgba(40,24,10,0.9)"; ctx.lineWidth = 2; rr(ctx, x, y, w, h, 6); ctx.stroke();
}
function drawMapScreen(ctx) {
  drawGround(ctx, 0);
  ctx.fillStyle = "rgba(14,22,30,0.62)"; ctx.fillRect(0, 0, W, H);
  ZS.text("Briar Gate", 18, 2, { size: 44, color: COL.gold, shadowColor: "rgba(40,20,0,0.9)" });
  uiButton(Object.assign({ kind: starsFree() > 0 ? "beige" : "brown" }, TREE_BTN));
  const sw = textW(starsFree(), 22);
  ZS.text("to spend", 484, 28, { size: 14, align: "right", baseline: "middle", color: COL.dim });
  ZS.text(starsFree(), 430, 27, { size: 22, align: "right", baseline: "middle" }); uiStar(414 - sw, 26, 12, true);
  for (let i = 0; i < MAPS.length; i++) {
    const c = mapCard(i), m = MAPS[i], open = mapOpen(i), sel = MS.sel === i, lift = sel ? -2 : 0;
    if (sel) { ctx.fillStyle = "rgba(255,210,63," + (0.5 + 0.2 * Math.sin(ZS.t * 4)).toFixed(3) + ")"; rr(ctx, c.x - 3, c.y - 3 + lift, c.w + 6, c.h + 6, 12); ctx.fill(); }
    uiPanel(c.x, c.y + lift, c.w, c.h);
    drawMapThumb(ctx, i, c.x + 10, c.y + 10 + lift, 176, 99);
    ZS.text(m.name, c.x + 12, c.y + 113 + lift, { size: 22, color: COL.gold });
    ZS.text(m.says, c.x + 12, c.y + 136 + lift, { size: 13, color: COL.dim });
    if (open) {
      for (let s = 0; s < 3; s++) uiStar(c.x + 24 + s * 26, c.y + 170 + lift, 11, s < SAVE.stars[i]);
      if (hardOpen(i)) { uiIcon("skull", c.x + 112, c.y + 170 + lift, 15, "#ff8a6a"); for (let s = 0; s < 3; s++) uiStar(c.x + 132 + s * 20, c.y + 170 + lift, 8, s < SAVE.hard[i], "#ff7b5a"); }
      else if (SAVE.best[i] > 0) ZS.text("Best: wave " + SAVE.best[i], c.x + c.w - 12, c.y + 163 + lift, { size: 14, align: "right" });
      else ZS.text("Not played yet", c.x + c.w - 12, c.y + 163 + lift, { size: 13, align: "right", color: COL.dim });
    } else {
      ctx.fillStyle = "rgba(20,14,10,0.6)"; rr(ctx, c.x + 10, c.y + 10 + lift, 176, 99, 6); ctx.fill();
      uiIcon("lock_closed", c.x + c.w / 2, c.y + 58 + lift, 34, COL.white, 0.9);
      ZS.text("Win " + MAPS[i - 1].name + " first", c.x + 12, c.y + 163 + lift, { size: 14, color: COL.dim });
    }
    mapButtons(i).forEach((b, k) => uiButton(b, IN.keys && sel && MS.btn === k));
  }
  // the score board along the bottom
  uiPlaque(16, 298, 608, 54);
  uiIcon("trophy", 36, 325, 22, COL.gold);
  ZS.text("Top scores", 54, 305, { size: 15, color: COL.gold });
  ZS.text("Yours: " + boardScore(), 54, 325, { size: 15 });
  const list = Array.isArray(ZS.scores) ? ZS.scores.slice(0, 6) : [];
  if (!list.length) ZS.text("No scores yet. A star is worth 1000, a hard wave 50.", 180, 316, { size: 14, color: COL.dim });
  list.forEach((s, i) => {
    const x = 176 + Math.floor(i / 2) * 150, y = 306 + (i % 2) * 20;
    ZS.text((i + 1) + ".", x, y, { size: 14, color: COL.gold });
    fitText(String(s.name || "?"), x + 16, y, 84, { size: 14 });
    ZS.text(s.score, x + 140, y, { size: 14, align: "right", color: COL.dim });
  });
  if (MS.msg) { const tw = textW(MS.msg.text, 15) + 28; ctx.fillStyle = "rgba(20,12,6,0.9)"; rr(ctx, W / 2 - tw / 2, 268, tw, 24, 12); ctx.fill(); ZS.text(MS.msg.text, W / 2, 280, { size: 15, align: "center", baseline: "middle" }); }
}
