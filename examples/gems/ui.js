// ui.js: the one look every screen shares, designed once and reused: the wooden panel, the pill button, the round
// wooden button, the bar, the dark strip for a line of text, plus the pointer helpers (what was pressed, what counts
// as a tap) and lists of buttons that work by tap AND by keys (arrows move the focus, Space or Enter presses).

const WOOD = { edge: "#2b160a", dark: "#5a3418", mid: "#7c4a22", light: "#a8703a", shine: "#d9a05a", inset: "#3a2010" };
const IN = { pressed: false, released: false, tap: false, sx: 0, sy: 0, moved: 0, cell: null, swiped: false, used: false };

// call once at the start of every frame
function readInput() {
  const P = ZS.pointer;
  IN.pressed = P.pressed; IN.released = P.released; IN.used = false;
  if (P.pressed) { IN.sx = P.x; IN.sy = P.y; IN.moved = 0; }
  if (P.down || P.released) IN.moved = Math.max(IN.moved, Math.hypot(P.x - IN.sx, P.y - IN.sy));
  IN.tap = P.released && IN.moved < 12;
}
const inRect = (b, x, y) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
function tapped(b) { return IN.tap && !IN.used && inRect(b, ZS.pointer.x, ZS.pointer.y) && inRect(b, IN.sx, IN.sy); }
function heldOn(b) { return ZS.pointer.down && inRect(b, ZS.pointer.x, ZS.pointer.y) && inRect(b, IN.sx, IN.sy); }
const pressKey = () => ZS.pressed(" ") || ZS.pressed("z") || ZS.pressed("j") || ZS.pressed("enter");
function textWidth(s, size) { const c = ZS.ctx; c.save(); c.globalAlpha = 0; const w = ZS.text(s, 0, -100, { size, shadow: false }); c.restore(); return w; }
// draws text no wider than maxW: the size steps down until it fits
function fitText(s, x, y, maxW, o) {
  let size = o.size || 16;
  while (size > 10 && textWidth(s, size) > maxW) size--;
  return ZS.text(s, x, y, Object.assign({}, o, { size }));
}
// splits a line into at most "lines" lines that fit maxW
function wrapText(s, maxW, size) {
  const words = String(s).split(" "), out = []; let cur = "";
  for (const w of words) { const t = cur ? cur + " " + w : w; if (cur && textWidth(t, size) > maxW) { out.push(cur); cur = w; } else cur = t; }
  if (cur) out.push(cur);
  return out;
}

// ---- the pieces of the look
function uiPanel(ctx, x, y, w, h, o) {
  const r = (o && o.r) || 12;
  ctx.fillStyle = "rgba(0,0,0,0.35)"; rr(ctx, x, y + 4, w, h, r); ctx.fill();
  ctx.fillStyle = WOOD.edge; rr(ctx, x, y, w, h, r); ctx.fill();
  const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, WOOD.light); g.addColorStop(0.12, WOOD.mid); g.addColorStop(1, WOOD.dark);
  ctx.fillStyle = g; rr(ctx, x + 2, y + 2, w - 4, h - 4, r - 2); ctx.fill();
  // planks: faint lines along the wood
  ctx.save(); rr(ctx, x + 2, y + 2, w - 4, h - 4, r - 2); ctx.clip();
  ctx.strokeStyle = "rgba(43,22,10,0.22)"; ctx.lineWidth = 1;
  for (let py = y + 22; py < y + h - 6; py += 26) { ctx.beginPath(); ctx.moveTo(x, py + 0.5); ctx.lineTo(x + w, py + 0.5); ctx.stroke(); }
  ctx.strokeStyle = "rgba(255,220,160,0.16)"; ctx.lineWidth = 2; rr(ctx, x + 4, y + 4, w - 8, h - 8, r - 4); ctx.stroke();
  ctx.restore();
  if (o && o.nails) { ctx.fillStyle = WOOD.edge; for (const [nx, ny] of [[x + 9, y + 9], [x + w - 9, y + 9], [x + 9, y + h - 9], [x + w - 9, y + h - 9]]) { ctx.beginPath(); ctx.arc(nx, ny, 2.2, 0, Math.PI * 2); ctx.fill(); } }
}
function uiInset(ctx, x, y, w, h, r) { // a darker hollow inside a panel
  ctx.fillStyle = WOOD.edge; rr(ctx, x, y, w, h, r || 8); ctx.fill();
  ctx.fillStyle = WOOD.inset; rr(ctx, x + 1.5, y + 2.5, w - 3, h - 4, (r || 8) - 1); ctx.fill();
}
// a pill button. b: { x, y, w, h, label, kind: "main" | "plain" | "off", icon, count }
function uiButton(ctx, b, focus) {
  const down = heldOn(b) && b.kind !== "off", y = b.y + (down ? 2 : 0), r = Math.min(12, b.h / 2);
  const cols = b.kind === "main" ? ["#ffcf5a", "#f08a1c", "#a8500a"] : b.kind === "off" ? ["#7a6a5c", "#5c5048", "#3a322c"] : ["#c08a50", "#8a5a2c", "#5a3418"];
  if (!down) { ctx.fillStyle = "rgba(0,0,0,0.4)"; rr(ctx, b.x, b.y + 3, b.w, b.h, r); ctx.fill(); }
  ctx.fillStyle = WOOD.edge; rr(ctx, b.x, y, b.w, b.h, r); ctx.fill();
  const g = ctx.createLinearGradient(0, y, 0, y + b.h); g.addColorStop(0, cols[0]); g.addColorStop(0.55, cols[1]); g.addColorStop(1, cols[2]);
  ctx.fillStyle = g; rr(ctx, b.x + 2, y + 2, b.w - 4, b.h - 4, r - 2); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.22)"; rr(ctx, b.x + 5, y + 4, b.w - 10, b.h * 0.3, r - 4); ctx.fill();
  if (focus) { ctx.lineWidth = 2; ctx.strokeStyle = "#ffffff"; rr(ctx, b.x - 2, y - 2, b.w + 4, b.h + 4, r + 2); ctx.stroke(); }
  let tx = b.x + b.w / 2;
  if (b.icon) { const tw = textWidth(b.label, b.size || 20); put(ctx, b.icon, tx - tw / 2 - 12, y + b.h / 2, 24); tx += 12; }
  fitText(b.label, tx, y + b.h / 2 - 1, b.w - (b.icon ? 44 : 14), { size: b.size || 20, align: "center", baseline: "middle", color: b.kind === "off" ? "#b8aca0" : "#ffffff", shadowColor: "rgba(60,25,0,0.8)" });
}
// a round wooden button with a picture on it. b: { x, y, r } (centre), o: { icon, count, lit, off, label }
function uiRound(ctx, b, o) {
  const down = ZS.pointer.down && Math.hypot(ZS.pointer.x - b.x, ZS.pointer.y - b.y) <= b.r && Math.hypot(IN.sx - b.x, IN.sy - b.y) <= b.r && !o.off;
  const y = b.y + (down ? 2 : 0);
  if (!down) { ctx.fillStyle = "rgba(0,0,0,0.4)"; ctx.beginPath(); ctx.arc(b.x, b.y + 3, b.r, 0, Math.PI * 2); ctx.fill(); }
  if (o.lit) { ctx.fillStyle = "rgba(255,240,160," + (0.45 + 0.25 * Math.sin(ZS.t * 8)).toFixed(3) + ")"; ctx.beginPath(); ctx.arc(b.x, y, b.r + 5, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = WOOD.edge; ctx.beginPath(); ctx.arc(b.x, y, b.r, 0, Math.PI * 2); ctx.fill();
  const g = ctx.createLinearGradient(0, y - b.r, 0, y + b.r); g.addColorStop(0, o.off ? "#7a6a5c" : WOOD.shine); g.addColorStop(1, o.off ? "#3a322c" : WOOD.dark);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(b.x, y, b.r - 2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = o.off ? "#4a4038" : WOOD.mid; ctx.beginPath(); ctx.arc(b.x, y, b.r - 6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(43,22,10,0.35)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(b.x, y, b.r - 6, 0, Math.PI * 2); ctx.stroke();
  if (o.icon) put(ctx, o.icon, b.x, y, b.r * 1.25, { alpha: o.off ? 0.45 : 1 });
  if (o.label) ZS.text(o.label, b.x, y - 1, { size: o.size || 20, align: "center", baseline: "middle" });
  if (o.count != null) { // how many are left, in a small badge
    const bx = b.x + b.r * 0.72, by = y + b.r * 0.66;
    ctx.fillStyle = WOOD.edge; ctx.beginPath(); ctx.arc(bx, by, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = o.count > 0 ? "#d8362c" : "#5c5048"; ctx.beginPath(); ctx.arc(bx, by, 8, 0, Math.PI * 2); ctx.fill();
    ZS.text(String(o.count), bx, by - 1, { size: 16, align: "center", baseline: "middle" });
  }
}
function tappedRound(b) { return IN.tap && !IN.used && Math.hypot(ZS.pointer.x - b.x, ZS.pointer.y - b.y) <= b.r + 3 && Math.hypot(IN.sx - b.x, IN.sy - b.y) <= b.r + 3; }
function uiBar(ctx, x, y, w, h, frac, cols) {
  uiInset(ctx, x, y, w, h, h / 2);
  const fw = Math.max(0, (w - 4) * clamp(frac, 0, 1));
  if (fw > 3) {
    const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, cols[0]); g.addColorStop(1, cols[1]);
    ctx.fillStyle = g; rr(ctx, x + 2, y + 3, fw, h - 5, (h - 5) / 2); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.35)"; rr(ctx, x + 4, y + 4, Math.max(0, fw - 4), (h - 5) * 0.35, 2); ctx.fill();
  }
}
function uiStrip(ctx, x, y, w, h) { ctx.fillStyle = "rgba(20,10,4,0.72)"; rr(ctx, x, y, w, h, h / 2); ctx.fill(); ctx.strokeStyle = "rgba(255,220,160,0.25)"; ctx.lineWidth = 1; rr(ctx, x + 0.5, y + 0.5, w - 1, h - 1, h / 2); ctx.stroke(); }
// a small "done" tick drawn with lines (the font has no tick)
function uiTick(ctx, x, y, s) {
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  for (const [w, col] of [[s * 0.42, "#1c3a10"], [s * 0.22, "#8cf06a"]]) { ctx.lineWidth = w; ctx.strokeStyle = col; ctx.beginPath(); ctx.moveTo(x - s * 0.45, y); ctx.lineTo(x - s * 0.1, y + s * 0.35); ctx.lineTo(x + s * 0.5, y - s * 0.4); ctx.stroke(); }
}
// the close button of a card: a red round ✕, drawn with lines
function uiClose(ctx, b) {
  const down = ZS.pointer.down && Math.hypot(ZS.pointer.x - b.x, ZS.pointer.y - b.y) <= b.r;
  ctx.fillStyle = WOOD.edge; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = down ? "#a8261e" : "#d8362c"; ctx.beginPath(); ctx.arc(b.x, b.y, b.r - 2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.25)"; ctx.beginPath(); ctx.arc(b.x, b.y - 3, b.r - 6, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3; ctx.lineCap = "round"; const s = b.r * 0.36;
  ctx.beginPath(); ctx.moveTo(b.x - s, b.y - s); ctx.lineTo(b.x + s, b.y + s); ctx.moveTo(b.x + s, b.y - s); ctx.lineTo(b.x - s, b.y + s); ctx.stroke();
}
// three stars in a row, "n" of them lit; "pop" (0..3) lets them appear one by one on the win card
function uiStars(ctx, x, y, size, n, pop, gap) {
  for (let i = 0; i < 3; i++) {
    const on = i < n && (pop == null || pop > i), k = on && pop != null ? backOut(clamp(pop - i, 0, 1)) : 1;
    const sx = x + (i - 1) * (gap || size * 0.9), sy = y - (i === 1 ? size * 0.12 : 0);
    put(ctx, ART.starOff, sx, sy, size);
    if (on) put(ctx, ART.star, sx, sy, size * (0.4 + 0.6 * k), { rot: (1 - k) * -1.2 });
  }
}
