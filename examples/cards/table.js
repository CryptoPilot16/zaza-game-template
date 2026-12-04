// table.js: drawing the table: the room, the felt (its colour is the room's), the padded rail, the printing, the shoe,
// the dealer's chip tray, the discard pile, the betting circles, the cards (sliding and flipping) and the chips.
const ARC = { x: 320, y: -700, r: 1000 };  // the felt's curved front edge is part of this circle
const SHOE = { x: 570, y: 84 }, DISCARD = { x: 590, y: 138 }, TRAY = { x: 97, y: 48 }, PURSE = { x: 18, y: 13 };
const CARD_W = 60, CARD_H = 87;              // kit cards are 20x29 inside a 32x32 image: drawn 3x, crisp
const CHIP_COL = { 1: ["#ece8dc", "#a39d8e"], 5: ["#d9488f", "#8e2a5c"], 10: ["#2f6fd6", "#1b437f"], 25: ["#2e9e5b", "#1b5e36"], 50: ["#d23c3c", "#7f2020"], 100: ["#2b2b2b", "#0c0c0c"] };
let printCache = null;

function rrect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
// y of the felt's front edge at x (the rail runs along it).
const edgeY = (x) => ARC.y + Math.sqrt(ARC.r * ARC.r - (x - ARC.x) * (x - ARC.x));

function drawRoomAndFelt(ctx, room, t) {
  ctx.fillStyle = "#21150d"; ctx.fillRect(0, 0, ZS.W, ZS.H);
  // wood grain under the rail
  ctx.strokeStyle = "rgba(255,200,140,.05)"; ctx.lineWidth = 1;
  for (let y = 230; y < ZS.H; y += 7) { ctx.beginPath(); ctx.moveTo(0, y); ctx.bezierCurveTo(200, y + 4, 420, y - 4, 640, y + 2); ctx.stroke(); }
  // the felt, lit from above
  const a1 = Math.atan2(edgeY(ZS.W) - ARC.y, ZS.W - ARC.x), a2 = Math.atan2(edgeY(0) - ARC.y, 0 - ARC.x);
  const g = ctx.createRadialGradient(320, 120, 30, 320, 150, 520);
  g.addColorStop(0, room.felt[0]); g.addColorStop(0.5, room.felt[1]); g.addColorStop(1, room.felt[2]);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(ZS.W, 0); ctx.lineTo(ZS.W, edgeY(ZS.W)); ctx.arc(ARC.x, ARC.y, ARC.r, a1, a2, false); ctx.closePath(); ctx.fill();
  // a soft lamp light that breathes a little
  const lg = ctx.createRadialGradient(320, 130, 10, 320, 130, 300);
  lg.addColorStop(0, `rgba(255,240,200,${0.1 + Math.sin(t * 0.8) * 0.015})`); lg.addColorStop(1, "rgba(255,240,200,0)");
  ctx.fillStyle = lg; ctx.fillRect(0, 0, ZS.W, 330);
  // the rail: a wood strip, then the padded leather, with a shine along its top (and two printed lines inside it)
  const ar = (r, w, col) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(ARC.x, ARC.y, r, a1 - 0.05, a2 + 0.05, false); ctx.stroke(); };
  ar(ARC.r - 18, 1.5, "rgba(255,214,90,.28)");
  ar(ARC.r - 23, 1, "rgba(255,214,90,.16)");
  ar(ARC.r + 1, 4, "#b98450");
  ar(ARC.r + 13, 22, "#4b2a18");
  ar(ARC.r + 6, 3, "rgba(255,190,130,.25)");
  ar(ARC.r + 24, 2, "#160c06");
}

// The table's printed words, along the curve (each letter turned to follow it).
function drawPrinting(ctx, room) {
  if (!printCache || ZS.t - printCache.t > 1) {
    const w = (s, size) => [...s].map((ch) => ZS.text(ch, 0, -200, { size, shadow: false, color: "rgba(0,0,0,0)" }));
    printCache = { t: ZS.t, lines: [["BLACKJACK PAYS 3 TO 2", 20, 842], ["DEALER DRAWS TO 16 AND STANDS ON ALL 17s", 14, 858]].map(([s, size, r]) => ({ s, size, r, w: w(s, size) })) };
  }
  ctx.save(); ctx.globalAlpha = 0.5;
  for (const L of printCache.lines) {
    const gap = L.size * 0.12, span = (L.w.reduce((a, b) => a + b, 0) + gap * L.s.length) / L.r;
    let acc = 0;
    [...L.s].forEach((ch, i) => {
      const th = Math.PI / 2 + span / 2 - (acc + L.w[i] / 2) / L.r;
      acc += L.w[i] + gap;
      ctx.save(); ctx.translate(ARC.x + Math.cos(th) * L.r, ARC.y + Math.sin(th) * L.r); ctx.rotate(th - Math.PI / 2);
      ZS.text(ch, 0, 0, { size: L.size, align: "center", baseline: "middle", color: room.ink, shadow: false });
      ctx.restore();
    });
  }
  ctx.restore();
}

// The shoe at top right (it empties as the cards go), the discard pile under it, the dealer's chip tray at top left.
function drawFixtures(ctx, t) {
  // tray: rolls of chips standing in their slots
  ctx.fillStyle = "rgba(0,0,0,.3)"; rrect(ctx, 14, 32, 170, 38, 6); ctx.fill();
  ctx.fillStyle = "#3a2516"; rrect(ctx, 12, 29, 170, 38, 6); ctx.fill();
  ctx.fillStyle = "#140c07"; rrect(ctx, 17, 33, 160, 30, 4); ctx.fill();
  [100, 100, 50, 50, 25, 25, 25, 10, 10, 10].forEach((v, i) => {
    const x = 20 + i * 15.6, [c1, c2] = CHIP_COL[v], h = 24 - (i * 7 % 5);
    for (let y = 0; y < h; y += 3) { ctx.fillStyle = (y / 3) % 2 ? c2 : c1; ctx.fillRect(x, 60 - y - 3, 13, 3); }
    ctx.fillStyle = "rgba(255,255,255,.18)"; ctx.fillRect(x, 60 - h, 13, 1);
  });
  // discard pile in its holder
  ctx.fillStyle = "rgba(0,0,0,.28)"; rrect(ctx, 556, 116, 68, 46, 7); ctx.fill();
  ctx.strokeStyle = "rgba(255,214,90,.3)"; ctx.lineWidth = 1; rrect(ctx, 556.5, 116.5, 67, 45, 7); ctx.stroke();
  const n = Math.min(12, Math.ceil(discards / 8));
  ctx.imageSmoothingEnabled = false;
  for (let i = 0; i < n; i++) ZS.sprite("cards/card_back.png", DISCARD.x - i * 0.3, DISCARD.y - i * 1.3, { frame: [6, 2, 20, 29], w: 30, h: 44, rot: 1.5 + (i % 3) * 0.05 });
  ctx.imageSmoothingEnabled = true;
  // the shoe: a wooden box, the cards standing inside it (fewer as the shoe empties), a smoked mouth with the next card
  const sx = 546, sy = 30, sw = 84, sh = 74;
  ctx.fillStyle = "rgba(0,0,0,.35)"; rrect(ctx, sx + 3, sy + 5, sw, sh, 9); ctx.fill();
  const g = ctx.createLinearGradient(0, sy, 0, sy + sh);
  g.addColorStop(0, "#6b4528"); g.addColorStop(1, "#2c1a0e");
  ctx.fillStyle = g; rrect(ctx, sx, sy, sw, sh, 9); ctx.fill();
  ctx.strokeStyle = "rgba(214,170,96,.85)"; ctx.lineWidth = 1.5; rrect(ctx, sx + 3, sy + 3, sw - 6, sh - 6, 7); ctx.stroke();
  ctx.fillStyle = "#120a05"; rrect(ctx, sx + 10, sy + 9, sw - 20, 24, 4); ctx.fill();
  const fill = shoe.length / (DECKS * 52), left = Math.max(2, Math.round((sw - 26) * fill));
  for (let x = 0; x < left; x += 2) { ctx.fillStyle = (x / 2) % 2 ? "#cfc8b6" : "#f1ece0"; ctx.fillRect(sx + sw - 13 - x, sy + 12, 2, 18); }
  ctx.fillStyle = "rgba(20,12,8,.9)"; ctx.beginPath(); ctx.moveTo(sx + 6, sy + 40); ctx.lineTo(sx + 52, sy + 40); ctx.lineTo(sx + 46, sy + sh - 6); ctx.lineTo(sx + 6, sy + sh - 6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#c9d6ea"; rrect(ctx, sx + 12, sy + 48, 30, 14, 2); ctx.fill();
  ctx.strokeStyle = "#7f97bb"; ctx.lineWidth = 1; rrect(ctx, sx + 14.5, sy + 50.5, 25, 9, 1); ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,.12)"; ctx.fillRect(sx + 8, sy + 41, 40, 3);
}

function drawBetCircle(ctx, x, y, room, label = true) {
  ctx.strokeStyle = "rgba(255,214,90,.55)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, 27, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = "rgba(255,214,90,.2)"; ctx.beginPath(); ctx.arc(x, y, 22, 0, Math.PI * 2); ctx.stroke();
  if (label) ZS.text("BET", x, y, { size: 16, align: "center", baseline: "middle", color: room.ink, shadow: false });
}

// One table card: it slides toward its spot, and flips (squashes to nothing and back, lifted a little).
function drawCard(ctx, c) {
  const f = c.flipT < 1 ? c.flipT : 1, squash = Math.abs(Math.cos(f * Math.PI)), lift = Math.sin(f * Math.PI) * 6;
  const sc = c.s || 1, showFace = f < 0.5 ? c.from : c.face, w = Math.max(1, CARD_W * squash * sc), H = CARD_H * sc;
  ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.rot);
  ctx.fillStyle = "rgba(0,0,0,.28)"; rrect(ctx, -w / 2 + 3 + lift * 0.3, -H / 2 + 4 + lift * 0.4, w, H, 6); ctx.fill();
  ctx.restore();
  ctx.imageSmoothingEnabled = false;
  const ok = ZS.sprite(showFace ? cardArt(c.c) : "cards/card_back.png", c.x, c.y - lift, { frame: [6, 2, 20, 29], w, h: H, rot: c.rot });
  ctx.imageSmoothingEnabled = true;
  if (!ok) { // until the art is in: a plain card
    ctx.save(); ctx.translate(c.x, c.y - lift); ctx.rotate(c.rot);
    ctx.fillStyle = showFace ? "#f4f6fa" : "#8fb0dc"; rrect(ctx, -w / 2, -H / 2, w, H, 5); ctx.fill();
    if (showFace && w > 30) ZS.text(c.c.rank.replace(/^0/, ""), 0, -10, { size: 24, align: "center", color: c.c.suit === "hearts" || c.c.suit === "diamonds" ? "#d23c3c" : "#222", shadow: false });
    ctx.restore();
  }
}

// Chips: a flat one (buttons) and a stack seen at an angle (bets, payouts).
function chipList(v) {
  const out = [];
  for (const d of [100, 50, 25, 10, 5, 1]) while (v >= d && out.length < 12) { out.push(d); v -= d; }
  return out;
}
function drawChip(ctx, x, y, r, value, alpha = 1) {
  const [c1, c2] = CHIP_COL[value] || CHIP_COL[10];
  ctx.save(); ctx.globalAlpha = alpha;
  ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.beginPath(); ctx.arc(x + 1.5, y + 2.5, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = c1; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = value === 100 ? GOLD : "#f6f2e8"; ctx.lineWidth = r * 0.28;
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + 0.26; ctx.beginPath(); ctx.arc(x, y, r * 0.86, a, a + 0.32); ctx.stroke(); }
  ctx.fillStyle = c2; ctx.beginPath(); ctx.arc(x, y, r * 0.62, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,.5)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, r * 0.62, 0, Math.PI * 2); ctx.stroke();
  ZS.text(String(value), x, y + 1, { size: Math.round(r * 0.95), align: "center", baseline: "middle", color: WHITE, shadow: false });
  ctx.restore();
}
function drawStack(ctx, x, y, value, r = 13) {
  const list = chipList(value), ry = r * 0.5;
  ctx.fillStyle = "rgba(0,0,0,.3)"; ctx.beginPath(); ctx.ellipse(x + 2, y + 3, r + 1, ry + 1, 0, 0, Math.PI * 2); ctx.fill();
  list.forEach((v, i) => {
    const [c1, c2] = CHIP_COL[v], cy = y - i * 3.2;
    ctx.fillStyle = c2; ctx.beginPath(); ctx.ellipse(x, cy + 2, r, ry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = c1; ctx.beginPath(); ctx.ellipse(x, cy, r, ry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = v === 100 ? GOLD : "rgba(255,255,255,.85)"; ctx.lineWidth = 2;
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.4; ctx.beginPath(); ctx.ellipse(x, cy, r * 0.84, ry * 0.84, 0, a, a + 0.45); ctx.stroke(); }
  });
}
