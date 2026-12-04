// ui.js: on-canvas buttons (tap/click or keys, with a keyboard focus), the top bar, the total plaques, the message line,
// and the end-of-table card.
const INK = "rgba(12,8,5,.72)";
// Betting: four chips, CLEAR and DEAL. Playing: HIT, STAND, DOUBLE, SPLIT. (x, y = top-left; chips are circles at cx, cy.)
const BET_BTNS = [
  ...CHIP_VALUES.map((v, i) => ({ id: "chip" + v, chip: v, key: String(i + 1), cx: 192 + i * 44, cy: 342, r: 17 })),
  { id: "clear", label: "CLEAR", key: "C", x: 354, y: 327, w: 76, h: 30, col: ["#7a5536", "#3e2716"] },
  { id: "deal", label: "DEAL", key: "Enter", x: 440, y: 325, w: 110, h: 33, col: ["#ffe27a", "#d99a1e"], dark: true },
];
const PLAY_BTNS = [
  { id: "hit", label: "HIT", key: "H", x: 116, y: 325, w: 96, h: 33, col: ["#4cc778", "#1f7a3e"] },
  { id: "stand", label: "STAND", key: "S", x: 220, y: 325, w: 96, h: 33, col: ["#e8655a", "#9a2a26"] },
  { id: "double", label: "DOUBLE", key: "D", x: 324, y: 325, w: 96, h: 33, col: ["#ffd75a", "#c98a12"], dark: true },
  { id: "split", label: "SPLIT", key: "P", x: 428, y: 325, w: 96, h: 33, col: ["#62a8ee", "#2a5f9e"] },
];
let btnPress = {}; // id -> time left of the pressed squash

function inBtn(b, px, py) { return b.chip ? Math.hypot(px - b.cx, py - b.cy) <= b.r + 4 : px >= b.x - 2 && px <= b.x + b.w + 2 && py >= b.y - 4 && py <= b.y + b.h + 4; }
function btnAt(list, px, py) { return list.find((b) => inBtn(b, px, py)) || null; }
// The width a text will have (measured off the canvas, cached; the cache clears each second in case the font just loaded).
const widths = new Map(); let widthsT = 0;
function textW(str, size) {
  if (ZS.t - widthsT > 1) { widths.clear(); widthsT = ZS.t; }
  const k = size + "|" + str;
  if (!widths.has(k)) widths.set(k, ZS.text(str, 0, -200, { size, shadow: false, color: "rgba(0,0,0,0)" }));
  return widths.get(k);
}

// alpha: 1 = ready, lower = waiting for a card (still yours) or not possible now.
function drawButton(ctx, b, alpha, focused, t) {
  const sq = btnPress[b.id] > 0 ? 0.94 : 1;
  ctx.save(); ctx.globalAlpha = alpha;
  if (b.chip) {
    const r = b.r * sq + (focused ? 1 : 0);
    if (focused) { ctx.strokeStyle = `rgba(255,255,255,${0.5 + Math.sin(t * 6) * 0.3})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(b.cx, b.cy, r + 4, 0, Math.PI * 2); ctx.stroke(); }
    drawChip(ctx, b.cx, b.cy + Math.sin(t * 2 + b.chip) * 0.8, r, b.chip);
    ctx.restore(); return;
  }
  const w = b.w * sq, h = b.h * sq, x = b.x + (b.w - w) / 2, y = b.y + (b.h - h) / 2;
  ctx.fillStyle = "rgba(0,0,0,.4)"; rrect(ctx, x + 1, y + 3, w, h, 8); ctx.fill();
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, b.col[0]); g.addColorStop(1, b.col[1]);
  ctx.fillStyle = g; rrect(ctx, x, y, w, h, 8); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.18)"; rrect(ctx, x + 3, y + 2, w - 6, h * 0.38, 6); ctx.fill();
  ctx.strokeStyle = focused ? `rgba(255,255,255,${0.7 + Math.sin(t * 6) * 0.3})` : "rgba(255,240,200,.55)";
  ctx.lineWidth = focused ? 2.5 : 1.2; rrect(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 8); ctx.stroke();
  const lw = textW(b.label, 22), kw = textW(b.key, 13) + 8, total = lw + 6 + kw, lx = x + (w - total) / 2;
  ZS.text(b.label, lx, y + h / 2 + 1, { size: 22, baseline: "middle", color: b.dark ? "#3a2405" : WHITE, shadow: !b.dark });
  ctx.fillStyle = b.dark ? "rgba(60,36,5,.22)" : "rgba(0,0,0,.25)"; rrect(ctx, lx + lw + 6, y + h / 2 - 8, kw, 16, 4); ctx.fill();
  ZS.text(b.key, lx + lw + 6 + kw / 2, y + h / 2 + 1, { size: 13, align: "center", baseline: "middle", color: b.dark ? "#3a2405" : "#fff3dc", shadow: false });
  ctx.restore();
}

function drawTopBar(ctx) {
  ctx.fillStyle = INK; ctx.fillRect(0, 0, ZS.W, 26);
  ctx.fillStyle = "rgba(255,214,90,.35)"; ctx.fillRect(0, 26, ZS.W, 1);
  drawChip(ctx, PURSE.x, PURSE.y, 9 + hudBump * 2, 25);
  ZS.text(fmtN(shown), 32, 2, { size: 24, color: WHITE });
  ZS.text(room.name, 118, 5, { size: 18, color: room.ink });
  ZS.text(`BETS ${room.min}-${room.max}`, 118 + textW(room.name, 18) + 10, 5, { size: 18, color: "rgba(255,255,255,.6)" });
  // the table goal
  const gx = 340, gw = 110, k = Math.min(1, chips / GOAL);
  ZS.text("GOAL", gx - 8, 5, { size: 18, align: "right", color: GOLD });
  ctx.fillStyle = "rgba(255,255,255,.14)"; rrect(ctx, gx, 9, gw, 9, 4); ctx.fill();
  ctx.fillStyle = GOLD; rrect(ctx, gx, 9, Math.max(9, gw * k), 9, 4); ctx.fill();
  ZS.text(fmtN(GOAL), gx + gw + 8, 2, { size: 24, color: WHITE });
  // win streak
  const sw = ZS.text(String(streak), ZS.W - 10, 2, { size: 24, align: "right", color: streak >= 3 ? GOLD : WHITE });
  ZS.text("STREAK", ZS.W - 16 - sw, 5, { size: 18, align: "right", color: GOLD });
  if (streak >= 3) drawFlame(ctx, ZS.W - 22 - sw - textW("STREAK", 18) - 8, 13);
}
function drawFlame(ctx, x, y) {
  const f = Math.sin(ZS.t * 12) * 1.2;
  ctx.fillStyle = "#ff7a2a"; ctx.beginPath(); ctx.moveTo(x, y - 9 - f); ctx.quadraticCurveTo(x + 7, y, x, y + 7); ctx.quadraticCurveTo(x - 7, y, x, y - 9 - f); ctx.fill();
  ctx.fillStyle = "#ffd23f"; ctx.beginPath(); ctx.moveTo(x, y - 3 - f); ctx.quadraticCurveTo(x + 3.5, y + 2, x, y + 6); ctx.quadraticCurveTo(x - 3.5, y + 2, x, y - 3 - f); ctx.fill();
}

// A total in a small plaque beside a hand; kind changes its look.
function drawPlaque(ctx, x, y, text, kind = "") {
  const size = 18, w = textW(text, size) + 16, h = 24;
  const bg = kind === "bust" ? "rgba(150,30,30,.92)" : kind === "bj" ? "rgba(255,210,63,.95)" : "rgba(10,8,6,.75)";
  ctx.fillStyle = "rgba(0,0,0,.3)"; rrect(ctx, x + 1, y + 2, w, h, 7); ctx.fill();
  ctx.fillStyle = bg; rrect(ctx, x, y, w, h, 7); ctx.fill();
  ctx.strokeStyle = kind === "bj" ? "#fff3b0" : "rgba(255,214,90,.6)"; ctx.lineWidth = 1; rrect(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 7); ctx.stroke();
  ZS.text(text, x + w / 2, y + h / 2 + 1, { size, align: "center", baseline: "middle", color: kind === "bj" ? "#3a2405" : WHITE, shadow: kind !== "bj" });
  return w;
}
const RESULT_LOOK = { win: ["WIN", GREEN], bj: ["BLACKJACK", GOLD], push: ["PUSH", WHITE], lose: ["LOSE", "#ff9f94"], bust: ["BUST", "#ff9f94"] };

// The line in the middle of the table that says what happened.
function drawMessage(ctx, t) {
  if (!msg) return;
  const a = Math.min(1, msgT * 5), s = 1 + Math.max(0, 0.12 - msgT) * 2, size = Math.round(20 * s), w = textW(msg, size) + 30;
  ctx.save(); ctx.globalAlpha = a;
  ctx.fillStyle = "rgba(8,6,4,.66)"; rrect(ctx, 320 - w / 2, 166, w, 26, 13); ctx.fill();
  ZS.text(msg, 320, 180, { size, align: "center", baseline: "middle", color: msgCol });
  ctx.restore();
}

// The board's best runs (your own name in gold), in a column at x..x+w.
function drawBoard(ctx, x, y, w, rows) {
  const list = (ZS.scores || []).slice(0, rows);
  ZS.text("TOP SCORES", x + w / 2, y, { size: 18, align: "center", color: GOLD });
  list.forEach((e, i) => {
    const me = e.name === ZS.player, yy = y + 24 + i * 21, col = me ? GOLD : "#e8d8b8";
    ZS.text(`${i + 1}.`, x, yy, { size: 18, color: col });
    ZS.text(String(e.name).slice(0, 10), x + 22, yy, { size: 18, color: col });
    ZS.text(fmtN(e.score), x + w, yy, { size: 18, align: "right", color: me ? GOLD : WHITE });
  });
}

function drawOver(ctx, t) {
  const a = Math.min(1, overT * 3), board = (ZS.scores || []).length > 0, pw = board ? 460 : 340, px = 320 - pw / 2;
  const cx = board ? px + 125 : 320; // with a board, the stats sit in the left column
  ctx.save(); ctx.globalAlpha = a;
  ctx.fillStyle = "rgba(5,3,2,.55)"; ctx.fillRect(0, 0, ZS.W, ZS.H);
  ctx.fillStyle = "rgba(24,16,10,.95)"; rrect(ctx, px, 50, pw, 256, 16); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2; rrect(ctx, px + 1, 51, pw - 2, 254, 16); ctx.stroke();
  ZS.text(won ? "TABLE WON!" : "OUT OF CHIPS", 320, 62, { size: 40, align: "center", color: won ? GOLD : "#ff9f94" });
  ZS.text(won ? `You reached ${fmtN(chips)} chips in ${handsPlayed} hands` : `No chips left after ${handsPlayed} hands`, 320, 108, { size: 18, align: "center", color: WHITE });
  ZS.text(`Hands won ${handsWon}`, cx, 140, { size: 18, align: "center", color: "#e8d8b8" });
  ZS.text(`Best streak ${bestStreak}`, cx, 162, { size: 18, align: "center", color: "#e8d8b8" });
  ZS.text(`Most chips ${fmtN(peak)}`, cx, 184, { size: 18, align: "center", color: "#e8d8b8" });
  ZS.text(newBest ? "New best run!" : `Best run ${fmtN(ZS.store.best || 0)}`, cx, 212, { size: 22, align: "center", color: newBest ? GOLD : WHITE });
  if (ZS.store.tables) ZS.text(`Tables won ${ZS.store.tables}`, cx, 240, { size: 16, align: "center", color: "#e8d8b8" });
  if (board) {
    ctx.fillStyle = "rgba(255,214,90,.25)"; ctx.fillRect(px + 250, 140, 1, 118);
    drawBoard(ctx, px + 270, 138, pw - 292, 5);
  }
  if (overT > 0.8) ZS.text("Enter or tap: a new table", 320, 272, { size: 20, align: "center", color: `rgba(255,255,255,${0.6 + Math.sin(t * 4) * 0.4})` });
  ctx.restore();
}
