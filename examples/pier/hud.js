// hud.js: everything on top in screen space: the top bar (purse, clock, goal), the depth gauge, the catch on the line,
// the shop of 3 upgrades between casts, banners, and the sunset card.
let banner = null;

function say(text, sub, time = 1.8, color = GOLD) { banner = { text, sub, t: time, max: time, color }; }
function fmtN(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ","); }
// The width a text would have, without drawing it (it goes off the canvas, fully see-through).
function textW(str, size) { return ZS.text(str, 0, -200, { size, shadow: false, color: "rgba(0,0,0,0)" }); }
function fmtClock(s) { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); }

// The 3 shop cards along the bottom (screen space).
function shopRects() { return UPGRADES.map((u, i) => ({ x: 7 + i * 117, y: 520, w: 112, h: 112 })); }
function shopHit(px, py) { return shopRects().findIndex((r) => px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h); }

function drawTopBar(ctx, t) {
  ctx.fillStyle = INK; ctx.fillRect(0, 0, ZS.W, HUD_H);
  // goal progress along the bar's bottom edge
  ctx.fillStyle = "rgba(255,255,255,.12)"; ctx.fillRect(0, HUD_H, ZS.W, 3);
  ctx.fillStyle = coins >= GOAL ? GREEN : GOLD; ctx.fillRect(0, HUD_H, ZS.W * Math.min(1, coins / GOAL), 3);
  // purse
  coinIcon(ctx, 17, 17, 8 + purseBump * 2.5);
  ZS.text(fmtN(shown), 31, 4, { size: 26, color: WHITE });
  // the clock: time left today (gold in the golden hour)
  const left = DAY_SECS - dayT, golden = left <= GOLDEN_SECS;
  ctx.fillStyle = golden ? "#ff9a4a" : "#ffe08a"; ctx.beginPath(); ctx.arc(ZS.W / 2 - 30, 17, 6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 1.5;
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + t * 0.5; ctx.beginPath(); ctx.moveTo(ZS.W / 2 - 30 + Math.cos(a) * 8, 17 + Math.sin(a) * 8); ctx.lineTo(ZS.W / 2 - 30 + Math.cos(a) * 10, 17 + Math.sin(a) * 10); ctx.stroke(); }
  ZS.text(fmtClock(left), ZS.W / 2 - 18, 4, { size: 26, color: golden ? GOLD : WHITE });
  // goal
  const gw = ZS.text(fmtN(GOAL), ZS.W - 8, 4, { size: 26, align: "right", color: WHITE });
  ZS.text(coins >= GOAL ? "GOAL MET" : "GOAL", ZS.W - 14 - gw, 9, { size: 16, align: "right", color: GOLD });
}

// The depth gauge on the right edge while the hook is down.
function drawGauge(ctx) {
  if (hook.mode === "rest" && camY < 20) return;
  const x = ZS.W - 9, y0 = 56, y1 = 520, k = (y1 - y0) / SEA_FLOOR, a = Math.min(1, camY / 60 + (hook.mode !== "rest" ? 1 : 0));
  ctx.save(); ctx.globalAlpha = a;
  ctx.fillStyle = "rgba(6,18,38,.55)"; rrect(ctx, x - 4, y0 - 4, 8, y1 - y0 + 8, 4); ctx.fill();
  ctx.fillStyle = "rgba(120,190,255,.35)"; ctx.fillRect(x - 1, y0, 2, lineReach() * k);
  ctx.fillStyle = "#ff8a7a"; ctx.fillRect(x - 5, y0 + lineReach() * k - 1, 10, 2);         // end of the line
  ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(x, y1, 3, 0, Math.PI * 2); ctx.fill();      // the Kingfin lives down there
  const hy = y0 + ZS.clamp(hook.y, 0, SEA_FLOOR) * k;
  ctx.fillStyle = WHITE; ctx.beginPath(); ctx.moveTo(x - 5, hy); ctx.lineTo(x - 11, hy - 5); ctx.lineTo(x - 11, hy + 5); ctx.closePath(); ctx.fill();
  ZS.text(Math.round(Math.max(0, hook.y) / 10) + " m", x - 14, hy - 9, { size: 16, align: "right", color: WHITE });
  ctx.restore();
}

// What is on the line right now: slots and its value (it fades in as the shop slides away).
function drawCatchPanel(ctx, a) {
  if (hook.mode === "rest" || a <= 0.01) return;
  const cap = hookCap(), n = hook.catch.length, w = 84 + cap * 12 + 58, x = 8, y = ZS.H - 38;
  ctx.save(); ctx.globalAlpha = a;
  ctx.fillStyle = INK; rrect(ctx, x, y, w, 30, 9); ctx.fill();
  ZS.text("CATCH", x + 9, y + 5, { size: 20, color: GOLD });
  for (let i = 0; i < cap; i++) {
    const c = hook.catch[i], cx = x + 70 + i * 12, cy = y + 15;
    ctx.fillStyle = !c ? "rgba(255,255,255,.18)" : c.junk ? "#8d99a3" : c.golden ? GOLD : "#8fe3ff";
    ctx.beginPath(); ctx.arc(cx, cy, 4.5, 0, Math.PI * 2); ctx.fill();
  }
  const v = catchValue();
  ZS.text(v ? "+" + v : n >= cap ? "FULL" : "", x + w - 9, y + 4, { size: 22, align: "right", color: v ? GREEN : GOLD });
  ctx.restore();
}

// The shop between casts and the "hold to cast" prompt.
function drawShop(ctx, t, a) {
  if (a <= 0.01) return;
  ctx.save(); ctx.globalAlpha = a;
  const pulse = 0.7 + Math.sin(t * 4) * 0.3, oy = (1 - a) * 60;
  ZS.text("HOLD TO CAST", ZS.W / 2, 414 + oy, { size: 36, align: "center", color: `rgba(255,255,255,${pulse})` });
  const lines = !casts ? ["Hold Space / touch: the hook sinks", "Let go to reel up. Steer into fish!"]
    : lv.line === 5 ? ["Let go to reel up, steer into fish", "Line 6 reaches the Golden Kingfin!"] : ["Let go to reel up, steer into fish"];
  const pw = Math.max(...lines.map((l) => textW(l, 20))) + 28, ph = lines.length * 22 + 10, py = 456 + oy;
  ctx.fillStyle = "rgba(6,18,38,.62)"; rrect(ctx, (ZS.W - pw) / 2, py, pw, ph, 12); ctx.fill();
  lines.forEach((l, i) => ZS.text(l, ZS.W / 2, py + 5 + i * 22, { size: 20, align: "center", color: i === 1 && lv.line === 5 && casts ? GOLD : "#e4f3ff" }));
  shopRects().forEach((r, i) => {
    const u = UPGRADES[i], lvl = lv[u.id], cost = upCost(u, lvl), can = cost != null && coins >= cost, y = r.y + oy, hot = shopFlash[i] || 0;
    ctx.fillStyle = "rgba(0,0,0,.3)"; rrect(ctx, r.x + 2, y + 4, r.w, r.h, 12); ctx.fill();
    const g = ctx.createLinearGradient(0, y, 0, y + r.h);
    g.addColorStop(0, "rgba(22,52,92,.96)"); g.addColorStop(1, "rgba(8,22,46,.96)");
    ctx.fillStyle = hot > 0.02 ? `rgba(255,214,90,${0.3 + hot * 0.5})` : hot < -0.02 ? `rgba(200,60,60,${0.55 - hot})` : g;
    rrect(ctx, r.x, y, r.w, r.h, 12); ctx.fill();
    ctx.strokeStyle = can ? GOLD : "rgba(255,255,255,.25)"; ctx.lineWidth = can ? 2 : 1; rrect(ctx, r.x + 0.5, y + 0.5, r.w - 1, r.h - 1, 12); ctx.stroke();
    // key badge, name, icon
    ctx.fillStyle = "rgba(255,255,255,.16)"; rrect(ctx, r.x + 8, y + 9, 20, 20, 5); ctx.fill();
    ZS.text(u.key, r.x + 18, y + 9, { size: 18, align: "center", color: WHITE, shadow: false });
    ZS.text(u.name, r.x + 34, y + 6, { size: 24, color: GOLD });
    drawUpIcon(ctx, u.id, r.x + r.w - 19, y + 19, t);
    // level pips
    for (let k = 0; k < u.levels.length; k++) { ctx.fillStyle = k < lvl ? "#8fe3ff" : "rgba(255,255,255,.18)"; rrect(ctx, r.x + 9 + k * 16, y + 38, 13, 5, 2); ctx.fill(); }
    // now -> next
    const now = u.show(upValue(u, lvl));
    const val = cost == null ? String(now) : `${now} > ${u.show(upValue(u, lvl + 1))}`, vw = textW(val, 22), uw = textW(u.unit.trim(), 16), vx = r.x + (r.w - vw - 4 - uw) / 2;
    ZS.text(val, vx, y + 47, { size: 22, color: WHITE });
    ZS.text(u.unit.trim(), vx + vw + 4, y + 53, { size: 16, color: "#9fd2f5" });
    // price
    if (cost == null) ZS.text("MAX", r.x + r.w / 2, y + 76, { size: 28, align: "center", color: GOLD });
    else {
      const pw2 = textW(fmtN(cost), 28) + 20, px = r.x + (r.w - pw2) / 2;
      coinIcon(ctx, px + 7, y + 92, 7.5);
      ZS.text(fmtN(cost), px + 20, y + 76, { size: 28, color: can ? WHITE : "rgba(255,255,255,.4)" });
    }
  });
  ctx.restore();
}
function drawUpIcon(ctx, id, x, y, t) {
  ctx.save(); ctx.translate(x, y); ctx.lineWidth = 2;
  if (id === "line") { // a spool of line
    ctx.fillStyle = "#c98b4f"; ctx.fillRect(-8, -7, 16, 3); ctx.fillRect(-8, 4, 16, 3);
    ctx.fillStyle = "#e9f4ff"; ctx.fillRect(-6, -4, 12, 8); ctx.strokeStyle = "#9ab"; ctx.lineWidth = 1;
    for (let i = -3; i <= 3; i += 2) { ctx.beginPath(); ctx.moveTo(-6, i); ctx.lineTo(6, i); ctx.stroke(); }
  } else if (id === "hook") {
    ctx.strokeStyle = "#dfe7ef"; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(3, -8); ctx.lineTo(3, 3); ctx.arc(-1, 3, 4, 0, Math.PI); ctx.lineTo(-5, 0); ctx.stroke();
  } else { // a reel that spins
    ctx.fillStyle = "#9aa6b2"; ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#2a2f36"; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(t * 3) * 7, Math.sin(t * 3) * 7); ctx.stroke();
  }
  ctx.restore();
}

function drawBanner(ctx) {
  if (!banner) return;
  const k = banner.t / banner.max, a = Math.min(1, banner.t * 3, (1 - k) * 8), s = 1 + Math.max(0, k - 0.85) * 2;
  ctx.save(); ctx.globalAlpha = Math.max(0, a);
  const w = 300, y = 214;
  ctx.fillStyle = "rgba(6,18,38,.6)"; rrect(ctx, (ZS.W - w) / 2, y - 8, w, banner.sub ? 70 : 48, 12); ctx.fill();
  ZS.text(banner.text, ZS.W / 2, y, { size: Math.round(30 * s), align: "center", color: banner.color });
  if (banner.sub) ZS.text(banner.sub, ZS.W / 2, y + 36, { size: 18, align: "center", color: WHITE });
  ctx.restore();
}

// The best scores on this game's board (the row with your name in gold); returns the height it took.
function drawBoard(ctx, x, y, w, rows) {
  const list = (ZS.scores || []).slice(0, rows);
  if (!list.length) return 0;
  ZS.text("TOP SCORES", x + w / 2, y, { size: 18, align: "center", color: GOLD });
  list.forEach((e, i) => {
    const me = e.name === ZS.player, yy = y + 22 + i * 20, col = me ? GOLD : "#cfe8ff";
    ZS.text(`${i + 1}.`, x, yy, { size: 18, color: col });
    ZS.text(String(e.name).slice(0, 14), x + 24, yy, { size: 18, color: col });
    ZS.text(fmtN(e.score), x + w, yy, { size: 18, align: "right", color: me ? GOLD : WHITE });
  });
  return 22 + list.length * 20;
}

function drawOver(ctx, t) {
  const a = Math.min(1, overT * 3);
  ctx.save(); ctx.globalAlpha = a;
  ctx.fillStyle = "rgba(4,10,26,.55)"; ctx.fillRect(0, 0, ZS.W, ZS.H);
  const rows = Math.min(3, (ZS.scores || []).length), x = 26, h = 316 + (rows ? 30 + rows * 20 : 0), y = Math.round((ZS.H - h) / 2) + 10, w = ZS.W - 52, cx = ZS.W / 2;
  ctx.fillStyle = "rgba(10,26,52,.95)"; rrect(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2; rrect(ctx, x + 1, y + 1, w - 2, h - 2, 16); ctx.stroke();
  ZS.text("SUNSET", cx, y + 14, { size: 40, align: "center", color: GOLD });
  const cw = textW(fmtN(coins), 44);
  coinIcon(ctx, cx - cw / 2 - 10, y + 87, 11);
  ZS.text(fmtN(coins), cx + 10, y + 64, { size: 44, align: "center", color: WHITE });
  const beat = coins >= GOAL;
  ZS.text(beat ? "Goal beaten!" : "Short of the goal by " + fmtN(GOAL - coins), cx, y + 116, { size: 22, align: "center", color: beat ? GOLD : "#ff9f8f" });
  ZS.text(`${stats.fish} fish in ${stats.hauls} hauls`, cx, y + 150, { size: 18, align: "center", color: "#cfe8ff" });
  ZS.text(stats.best ? `Best catch: ${stats.best.name} (${stats.best.value})` : "Not a single bite today", cx, y + 172, { size: 18, align: "center", color: "#cfe8ff" });
  if (stats.golden) ZS.text("You landed the Golden Kingfin!", cx, y + 194, { size: 18, align: "center", color: GOLD });
  ZS.text(newBest ? "New best day!" : "Best day " + fmtN(ZS.store.best || 0), cx, y + 224, { size: 22, align: "center", color: newBest ? GOLD : WHITE });
  const bh = rows ? drawBoard(ctx, x + 40, y + 258, w - 80, rows) + 8 : 0;
  if (overT > 0.8) ZS.text("Enter or tap: fish another day", cx, y + 268 + bh, { size: 20, align: "center", color: `rgba(255,255,255,${0.6 + Math.sin(t * 4) * 0.4})` });
  ctx.restore();
}

function hudDraw(ctx, t) {
  drawGauge(ctx);
  drawCatchPanel(ctx, 1 - shopA);
  drawShop(ctx, t, shopA);
  drawBanner(ctx);
  drawTopBar(ctx, t);
  if (state === "over") drawOver(ctx, t);
}
