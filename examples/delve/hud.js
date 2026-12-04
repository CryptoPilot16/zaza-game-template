// hud.js: what sits on top of the dungeon while you play: health, coins and keys (top left), the floor and a
// boss's health (top middle), the minimap and pause (top right), gear and the build's power icons (bottom left),
// the round buttons for touch (bottom right: potion, special, roll), the prompt button, the drag stick and the
// one-line hint. The buttons' places are BTN in util.js.

BTN.pause = { x: 518, y: 22, r: 14 }; BTN.potion = { x: 490, y: 336, r: 19 }; BTN.special = { x: 541, y: 330, r: 24 }; BTN.dodge = { x: 600, y: 320, r: 30 };
BTN.act = { x: 296, y: 320, w: 164, h: 34, on: false };
const SPECIAL_ICON = { whirl: "arrow_rotate", volley: "bow", nova: "hexagon_outline", keg: "exploding" };
const ROOM_ICON = { boss: "skull", exit: "arrow_down", treasure: "lock_closed", shop: "cart", shrine: "fire", trap: "warning" };

// a part of the HUD goes faint while the hero stands under it
const hudAlpha = (x, y, w, h) => (R.state === "play" && H.x > x - 12 && H.x < x + w + 12 && H.y > y - 5 && H.y < y + h + 27 ? 0.3 : 1);

function roundBtn(ctx, b, icon, frac, col, label, count) {
  const base = ctx.globalAlpha;
  const down = ZS.pointer.down && inCircle(b, ZS.pointer.x, ZS.pointer.y), ready2 = frac >= 1;
  ctx.fillStyle = "rgba(10,5,10,0.5)"; ctx.beginPath(); ctx.arc(b.x, b.y + 2, b.r + 2, 0, TAU); ctx.fill();
  ctx.fillStyle = "#2a1a14"; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.fill();
  ctx.fillStyle = ready2 ? col : "#4a3a34"; ctx.globalAlpha = base * (down ? 1 : 0.88); ctx.beginPath(); ctx.arc(b.x, b.y, b.r - 3, 0, TAU); ctx.fill(); ctx.globalAlpha = base;
  ctx.fillStyle = "rgba(255,255,255,0.14)"; ctx.beginPath(); ctx.arc(b.x, b.y - b.r * 0.25, b.r * 0.62, Math.PI, TAU); ctx.fill();
  if (!ready2) { ctx.fillStyle = col; ctx.globalAlpha = base * 0.55; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.arc(b.x, b.y, b.r - 3, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(frac, 0, 1)); ctx.closePath(); ctx.fill(); ctx.globalAlpha = base; }
  else { ctx.strokeStyle = "rgba(255,240,200," + (0.5 + 0.3 * Math.sin(ZS.t * 5)) + ")"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(b.x, b.y, b.r - 1, 0, TAU); ctx.stroke(); }
  drawIcon(ctx, icon, b.x, b.y, b.r * 1.05, "#fff", ready2 ? 1 : 0.5);
  if (count != null) { ctx.fillStyle = "#1a0f0c"; ctx.beginPath(); ctx.arc(b.x + b.r - 4, b.y - b.r + 4, 8, 0, TAU); ctx.fill(); ZS.text(String(count), b.x + b.r - 4, b.y - b.r + 4, { size: 14, color: count ? "#fff" : COL.red, align: "center", baseline: "middle", shadow: false }); }
  if (label && !IN.touch) { const w = textW(label, 12) + 8; ctx.fillStyle = "rgba(16,9,12,0.8)"; rr(ctx, b.x - w / 2, b.y + b.r - 7, w, 12, 4); ctx.fill(); ZS.text(label, b.x, b.y + b.r - 1, { size: 12, color: "#e8dcc8", align: "center", baseline: "middle", shadow: false }); }
}

function drawHud(ctx) {
  const h = HEROES[R.hero] || HEROES[0], S = H.S, t = ZS.t;
  // health, coins, keys
  ctx.save(); ctx.globalAlpha = hudAlpha(6, 6, 178, 44);
  uiPlate(ctx, 6, 6, 178, 44);
  ctx.fillStyle = "#3a2a22"; ctx.beginPath(); ctx.arc(28, 28, 18, 0, TAU); ctx.fill();
  ctx.strokeStyle = COL.gold; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(28, 28, 18, 0, TAU); ctx.stroke();
  blit(ctx, h.sprite, 28, 43, {});
  const low = H.hp < H.maxHp * 0.3;
  uiBar(ctx, 52, 10, 126, H.hp / H.maxHp, low && Math.floor(t * 4) % 2 ? "yellow" : "red", 16);
  ZS.text(Math.ceil(H.hp) + " / " + H.maxHp, 115, 18, { size: 14, color: "#fff", align: "center", baseline: "middle" });
  let x = 54 + uiCoins(ctx, R.coins, 54, 30, 16, "#fff") + 12;
  blit(ctx, "town/key.png", x + 6, 38, { center: true, scale: 1 }); txt(String(R.keys), x + 15, 30, 16, "#fff");
  if (H.ward > 0) drawIcon(ctx, "shield", 166, 38, 13, "#9fc8ff");
  if (S.revive - R.revived > 0) drawIcon(ctx, "award", 150, 38, 13, COL.gold);
  ctx.restore();
  // the floor, and a boss's health under it
  const fl = "Floor " + R.floor, fw = textW(fl, 20) + 22;
  uiPlate(ctx, 320 - fw / 2, 6, fw, 22, 11); txt(fl, 320, 7, 20, COL.gold, "center");
  const boss = MON.find((m) => m.boss && !m.dead);
  if (boss) {
    uiPlate(ctx, 190, 31, 260, 30, 8);
    txt(boss.def.name, 320, 31, 16, "#ffd0c0", "center");
    uiBar(ctx, 198, 46, 244, boss.hp / boss.maxHp, "red", 12);
    for (const p of boss.def.phases) if (p.under < 1) { ctx.fillStyle = "#1a0f0c"; ctx.fillRect(198 + Math.round(244 * p.under), 46, 2, 12); }
  }
  // minimap
  const mx = 540, my = 6, cw = 17, ch = 12;
  ctx.save(); ctx.globalAlpha = hudAlpha(mx - 40, my, 134, 58);
  uiPlate(ctx, mx, my, 94, 58);
  for (const r of FL.rooms) {
    if (!r.seen) continue;
    const x0 = mx + 5 + r.gx * cw, y0 = my + 5 + r.gy * ch;
    ctx.fillStyle = "rgba(255,230,190,0.5)";
    if (r.doors.e >= 0 && FL.rooms[r.doors.e].seen) ctx.fillRect(x0 + cw - 3, y0 + 4, 3, 2);
    if (r.doors.s >= 0 && FL.rooms[r.doors.s].seen) ctx.fillRect(x0 + 6, y0 + ch - 3, 2, 3);
    ctx.fillStyle = r === RM ? COL.gold : r.visited ? (r.cleared ? "#b9a48c" : "#c8553a") : "#5a4a44";
    ctx.fillRect(x0, y0, cw - 3, ch - 3);
    if (r === RM) { ctx.strokeStyle = "#fff"; ctx.lineWidth = 1; ctx.strokeRect(x0 - 0.5, y0 - 0.5, cw - 2, ch - 2); }
    const ic = ROOM_ICON[r.type]; if (ic && r !== RM) drawIcon(ctx, ic, x0 + (cw - 3) / 2, y0 + (ch - 3) / 2, 9, r.type === "boss" ? "#ff6a5a" : "#1a0f0c");
  }
  roundBtn(ctx, BTN.pause, "pause", 1, "#6a5a4c");
  ctx.restore();
  // gear and the build
  uiPlate(ctx, 6, 328, 76, 28, 6);
  SLOTS.forEach((s, i) => { const it = R.gear[s]; uiSlot(ctx, 9 + i * 24, 331, 22, it && it.sprite, it && it.r, ["sword", "shield", "flask_empty"][i]); });
  R.order.forEach((id, i) => { const p = POWER[id], x = 86 + (i % 13) * 16, y = 341 - Math.floor(i / 13) * 16; iconTile(ctx, p.icon, x, y, 15, p.col, RARITY[p.r].col); if (R.powers[id] > 1) ZS.text(String(R.powers[id]), x + 15, y + 7, { size: 11, color: COL.gold, align: "right" }); });
  // the round buttons
  ctx.save(); ctx.globalAlpha = hudAlpha(468, 296, 172, 64);
  roundBtn(ctx, BTN.potion, "flask_full", R.potions > 0 ? 1 : 0, "#b03c6a", "Q", R.potions);
  roundBtn(ctx, BTN.special, SPECIAL_ICON[h.special] || "star", 1 - H.spT / H.spMax, "#c8742c", "X");
  roundBtn(ctx, BTN.dodge, "arrow_clockwise", H.charges > 0 ? 1 : 1 - H.chargeT / FEEL.dodgeCd, "#3f8f5a", "Space");
  for (let i = 0; i < S.dodges && S.dodges > 1; i++) { ctx.fillStyle = i < H.charges ? "#c8ffc8" : "#2a1a14"; ctx.beginPath(); ctx.arc(BTN.dodge.x - (S.dodges - 1) * 5 + i * 10, BTN.dodge.y - BTN.dodge.r - 5, 3.5, 0, TAU); ctx.fill(); }
  ctx.restore();
  // the prompt
  if (ACT.on) {
    const b = BTN.act;
    uiButton(ctx, { x: b.x, y: b.y, w: b.w, h: b.h, label: ACT.label + (ACT.cost ? " · " + ACT.cost : ""), kind: ACT.cost > R.coins ? "off" : "main", size: 18 });
    if (!IN.touch) { ctx.fillStyle = "#3a2414"; rr(ctx, b.x + 6, b.y + 6, 18, 18, 4); ctx.fill(); ZS.text("E", b.x + 15, b.y + 15, { size: 16, color: "#fff4dc", align: "center", baseline: "middle", shadow: false }); }
  }
  // the stick
  const st = IN.stick;
  if (st.on) {
    ctx.fillStyle = "rgba(255,255,255,0.1)"; ctx.beginPath(); ctx.arc(st.ox, st.oy, 40, 0, TAU); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.3)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(st.ox, st.oy, 40, 0, TAU); ctx.stroke();
    const d = Math.hypot(st.x, st.y) || 1, k = Math.min(1, 30 / d);
    ctx.fillStyle = "rgba(255,255,255,0.4)"; ctx.beginPath(); ctx.arc(st.ox + st.x * k, st.oy + st.y * k, 16, 0, TAU); ctx.fill();
  }
  const hint = runHint();
  if (hint) { const w = textW(hint, 16) + 28; ctx.save(); ctx.globalAlpha = 0.75 + 0.25 * Math.sin(t * 3); uiPlate(ctx, 320 - w / 2, 284, w, 22, 11); ctx.restore(); txt(hint, 320, 287, 16, "#fff", "center"); }
}
