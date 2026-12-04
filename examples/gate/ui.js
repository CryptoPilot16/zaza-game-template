// ui.js: the one look every screen shares, built from the ui kit (wood panels, buttons, bars) and the icons kit:
// a panel, an inset, a long button, a square button, a bar, coloured icons, stars, text that fits. Also the
// pointer helpers (what counts as a tap) so every button works by touch, mouse and keys alike.

const COL = { gold: "#ffd23f", white: "#ffffff", green: "#8be36b", red: "#ff6b5a", dim: "#d9c7a6", ink: "#2a1c10", blue: "#8fd6ff" };
const IN = { tap: false, used: false, sx: 0, sy: 0, moved: 0, keys: false };

// call once at the start of every frame
function readInput() {
  const P = ZS.pointer;
  IN.used = false;
  if (P.pressed) { IN.sx = P.x; IN.sy = P.y; IN.moved = 0; IN.keys = false; }
  if (P.down || P.released) IN.moved = Math.max(IN.moved, Math.hypot(P.x - IN.sx, P.y - IN.sy));
  IN.tap = P.released && IN.moved < 14;
}
const inRect = (b, x, y) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
// was this rectangle tapped this frame? (a tap is used once: the first button that asks gets it)
function tapped(b) {
  if (!IN.tap || IN.used || !inRect(b, ZS.pointer.x, ZS.pointer.y) || !inRect(b, IN.sx, IN.sy)) return false;
  IN.used = true; return true;
}
const heldOn = (b) => ZS.pointer.down && inRect(b, ZS.pointer.x, ZS.pointer.y) && inRect(b, IN.sx, IN.sy);
const keyGo = () => ZS.pressed(" ") || ZS.pressed("enter");
const keyBack = () => ZS.pressed("escape") || ZS.pressed("backspace");
function anyKey(list) { for (const k of list) if (ZS.pressed(k)) return true; return false; }

// ---- text
function textW(s, size) { const c = ZS.ctx; c.save(); c.font = size + "px 'Jersey 10', monospace"; const w = c.measureText(String(s)).width; c.restore(); return w; }
function fitText(s, x, y, maxW, o) {
  let size = o.size || 16;
  while (size > 10 && textW(s, size) > maxW) size--;
  return ZS.text(s, x, y, Object.assign({}, o, { size }));
}
function wrapText(s, maxW, size) {
  const out = []; let cur = "";
  for (const w of String(s).split(" ")) { const t = cur ? cur + " " + w : w; if (cur && textW(t, size) > maxW) { out.push(cur); cur = w; } else cur = t; }
  if (cur) out.push(cur);
  return out;
}
function rr(ctx, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.arcTo(x + w, y, x + w, y + r, r); ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r); ctx.lineTo(x + r, y + h); ctx.arcTo(x, y + h, x, y + h - r, r); ctx.lineTo(x, y + r); ctx.arcTo(x, y, x + r, y, r); ctx.closePath();
}

// ---- kit pieces
const kitReady = (p) => { const im = ZS.img(p); return !!(im && im.complete && im.naturalWidth > 0); };
// a kit picture cut into nine so its border stays crisp at any size
function nine(path, x, y, w, h, c, sw, sh) {
  if (!kitReady(path)) return false;
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  const xs = [0, c, sw - c], ws = [c, sw - 2 * c, c], ys = [0, c, sh - c], hs = [c, sh - 2 * c, c];
  const dx = [x, x + c, x + w - c], dw = [c, w - 2 * c, c], dy = [y, y + c, y + h - c], dh = [c, h - 2 * c, c];
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
    if (dw[i] <= 0 || dh[j] <= 0) continue;
    ZS.sprite(path, dx[i], dy[j], { anchor: "topleft", w: dw[i], h: dh[j], frame: [xs[i], ys[j], ws[i], hs[j]] });
  }
  return true;
}
// the wooden window every card and plaque uses. kind: "brown" (default), "beige", "blue"
function uiPanel(x, y, w, h, kind) {
  const ctx = ZS.ctx;
  ctx.fillStyle = "rgba(0,0,0,0.32)"; rr(ctx, x + 1, y + 4, w, h, 9); ctx.fill();
  if (!nine("ui/panel_" + (kind || "brown") + ".png", x, y, w, h, 11, 100, 100)) { ctx.fillStyle = "#93704a"; rr(ctx, x, y, w, h, 8); ctx.fill(); }
}
// a dark hollow inside a panel, for a line of numbers or a picture
function uiInset(x, y, w, h, a) {
  const ctx = ZS.ctx;
  ctx.fillStyle = "rgba(40,24,10," + (a == null ? 0.55 : a) + ")"; rr(ctx, x, y, w, h, 6); ctx.fill();
  ctx.strokeStyle = "rgba(255,225,170,0.22)"; ctx.lineWidth = 1; rr(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 6); ctx.stroke();
}
// a small dark plaque that floats over the map (HUD)
function uiPlaque(x, y, w, h) {
  const ctx = ZS.ctx;
  ctx.fillStyle = "rgba(0,0,0,0.3)"; rr(ctx, x + 1, y + 3, w, h, 8); ctx.fill();
  ctx.fillStyle = "#3d2a1a"; rr(ctx, x, y, w, h, 8); ctx.fill();
  const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, "#8a6238"); g.addColorStop(1, "#6a4726");
  ctx.fillStyle = g; rr(ctx, x + 1.5, y + 1.5, w - 3, h - 3, 7); ctx.fill();
  ctx.fillStyle = "rgba(33,20,9,0.62)"; rr(ctx, x + 4, y + 4, w - 8, h - 8, 5); ctx.fill();
}
// a long button. b: { x, y, w, h, label, icon, kind: "brown" | "beige" | "blue" | "grey", off, size }
function uiButton(b, focus) {
  const ctx = ZS.ctx, kind = b.off ? "grey" : b.kind || "brown", down = heldOn(b) && !b.off;
  const path = "ui/button_long_" + kind + (down ? "_pressed" : "") + ".png", y = b.y + (down ? 3 : 0), h = b.h - (down ? 3 : 0);
  if (!nine(path, b.x, y, b.w, h, 8, 190, down ? 45 : 49)) { ctx.fillStyle = "#8a6238"; rr(ctx, b.x, y, b.w, h, 6); ctx.fill(); }
  if (focus) { ctx.strokeStyle = COL.gold; ctx.lineWidth = 2; rr(ctx, b.x - 2, b.y - 2, b.w + 4, b.h + 4, 8); ctx.stroke(); }
  const dark = kind === "beige" || kind === "grey", size = b.size || 17, cy = y + (h - 4) / 2;
  const color = b.off ? "#8d8d8d" : dark ? COL.ink : COL.white;
  let tx = b.x + b.w / 2;
  if (b.icon) { const tw = textW(b.label || "", size); const ix = b.label ? tx - tw / 2 - 9 : tx; uiIcon(b.icon, ix, cy, 16, color); if (b.label) tx += 9; }
  if (b.label) fitText(b.label, tx, cy, b.w - (b.icon ? 34 : 12), { size, align: "center", baseline: "middle", color, shadow: !dark && !b.off });
}
// a square button with a picture on it. b: { x, y, w, h }, o: { icon, color, off, lit, kind }
function uiSquare(b, o) {
  const ctx = ZS.ctx, kind = o.off ? "grey" : o.kind || "brown", down = heldOn(b) && !o.off;
  const path = "ui/button_square_" + kind + (down ? "_pressed" : "") + ".png", y = b.y + (down ? 3 : 0), h = b.h - (down ? 3 : 0);
  if (o.lit) { ctx.fillStyle = "rgba(255,210,63," + (0.35 + 0.2 * Math.sin(ZS.t * 6)).toFixed(3) + ")"; rr(ctx, b.x - 3, b.y - 3, b.w + 6, b.h + 6, 9); ctx.fill(); }
  if (!nine(path, b.x, y, b.w, h, 9, 45, down ? 45 : 49)) { ctx.fillStyle = "#8a6238"; rr(ctx, b.x, y, b.w, h, 6); ctx.fill(); }
  if (o.focus) { ctx.strokeStyle = COL.gold; ctx.lineWidth = 2; rr(ctx, b.x - 2, b.y - 2, b.w + 4, b.h + 4, 8); ctx.stroke(); }
  if (o.icon) uiIcon(o.icon, b.x + b.w / 2, y + (h - 4) / 2, Math.min(b.w, b.h) * 0.52, o.off ? "#8d8d8d" : o.color || COL.white);
  return y + (h - 4) / 2;
}
// a bar from the ui kit: frac 0..1, colour "green" | "red" | "blue" | "yellow"
function uiBar(x, y, w, h, frac, colour) {
  const ctx = ZS.ctx;
  ctx.fillStyle = "rgba(20,12,6,0.85)"; rr(ctx, x - 1, y - 1, w + 2, h + 2, h / 2 + 1); ctx.fill();
  frac = clamp(frac || 0, 0, 1);
  const fw = Math.max(h, w * frac), p = "ui/bar_" + colour + "_horizontal_";
  if (frac <= 0) return;
  const k = h / 18, cap = 9 * k;
  const a = ZS.sprite(p + "left.png", x, y, { anchor: "topleft", w: cap, h });
  ZS.sprite(p + "mid.png", x + cap - 0.5, y, { anchor: "topleft", w: Math.max(1, fw - 2 * cap + 1), h });
  ZS.sprite(p + "right.png", x + fw - cap, y, { anchor: "topleft", w: cap, h });
  if (!a) { ctx.fillStyle = "#6bd24e"; rr(ctx, x, y, fw, h, h / 2); ctx.fill(); }
}

// ---- icons in any colour: the icons kit is white, so a coloured copy is made once and kept
const TINTS = new Map();
function tinted(path, color, alpha) {
  const key = path + "|" + color + "|" + (alpha == null ? 1 : alpha);
  let c = TINTS.get(key);
  if (c) return c;
  if (!kitReady(path)) return null;
  const im = ZS.img(path);
  c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight;
  const g = c.getContext("2d");
  g.drawImage(im, 0, 0);
  g.globalCompositeOperation = "source-atop"; g.globalAlpha = alpha == null ? 1 : alpha; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
  TINTS.set(key, c);
  return c;
}
function uiIcon(name, x, y, size, color, alpha) {
  const path = "icons/" + name + ".png";
  if (!color || color === COL.white) return ZS.sprite(path, x, y, { w: size, h: size, alpha });
  const c = tinted(path, color);
  if (!c) return false;
  const ctx = ZS.ctx;
  ctx.save(); if (alpha != null) ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.drawImage(c, Math.round(x - size / 2), Math.round(y - size / 2), size, size); ctx.restore();
  return true;
}
// a five-point star, drawn (gold when on, a dark hollow when off)
function uiStar(x, y, r, on, color) {
  const ctx = ZS.ctx;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.46 : r; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  ctx.closePath();
  ctx.fillStyle = on ? color || COL.gold : "rgba(30,18,8,0.6)"; ctx.fill();
  ctx.lineWidth = 1.5; ctx.strokeStyle = on ? "#7a4a00" : "rgba(255,225,170,0.25)"; ctx.stroke();
  if (on) { ctx.fillStyle = "rgba(255,255,255,0.45)"; ctx.beginPath(); ctx.arc(x - r * 0.22, y - r * 0.25, r * 0.16, 0, TAU); ctx.fill(); }
}
// the gold coin from the td kit, at a size
function uiCoin(x, y, size) {
  if (!ZS.sprite("td/coin_gold.png", x, y, { scale: size / 20 })) { const ctx = ZS.ctx; ctx.fillStyle = COL.gold; ctx.beginPath(); ctx.arc(x, y, size / 2, 0, TAU); ctx.fill(); }
}
// the small round close button of a card; returns its rectangle
function uiClose(x, y) {
  const b = { x: x - 18, y: y - 18, w: 36, h: 36 };
  if (!ZS.sprite("ui/button_round_brown.png", x, y + (heldOn(b) ? 2 : 0), { scale: 0.8 })) { ZS.ctx.fillStyle = "#6a4726"; ZS.ctx.beginPath(); ZS.ctx.arc(x, y, 13, 0, TAU); ZS.ctx.fill(); }
  uiIcon("cross", x, y - 1 + (heldOn(b) ? 2 : 0), 14);
  return b;
}
// a row of buttons that also works with the arrow keys: returns the index pressed, or -1
function buttonRow(list, st) {
  if (st.i == null || st.i >= list.length) st.i = 0;
  if (ZS.pressed("left") || ZS.pressed("up")) { st.i = (st.i + list.length - 1) % list.length; IN.keys = true; }
  if (ZS.pressed("right") || ZS.pressed("down")) { st.i = (st.i + 1) % list.length; IN.keys = true; }
  for (let i = 0; i < list.length; i++) if (!list[i].off && tapped(list[i])) return i;
  if (keyGo() && list[st.i] && !list[st.i].off) return st.i;
  return -1;
}
