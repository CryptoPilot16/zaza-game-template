// ui.js: the one look every screen shares, built from the ui kit (wood and parchment) and the icons kit:
// a panel, a dark inset, a button, a bar, an icon tile, a slot, a tooltip, and text that fits or wraps.
// Design it here once; hud.js, cards.js and panels.js only place these pieces.

function txt(s, x, y, size, col, align, o) { return ZS.text(s, x, y, Object.assign({ size: size || 16, color: col || "#fff", align: align || "left" }, o || {})); }
function textW(s, size) { const c = ZS.ctx; c.save(); c.globalAlpha = 0; const w = ZS.text(s, 0, -200, { size, shadow: false }); c.restore(); return w; }
function fitTxt(s, x, y, maxW, size, col, align, o) { while (size > 10 && textW(s, size) > maxW) size--; return txt(s, x, y, size, col, align, o); }
function wrapTxt(s, maxW, size) {
  const out = []; let cur = "";
  for (const w of String(s).split(" ")) { const t = cur ? cur + " " + w : w; if (cur && textW(t, size) > maxW) { out.push(cur); cur = w; } else cur = t; }
  if (cur) out.push(cur);
  return out;
}
function drawWrapped(s, x, y, maxW, size, col, align, lineH) {
  const lines = wrapTxt(s, maxW, size);
  lines.forEach((l, i) => txt(l, x, y + i * (lineH || size), size, col, align));
  return lines.length * (lineH || size);
}

// nine slices of a ui kit picture, so its border stays crisp at any size (c = corner in the picture's pixels)
function nine(ctx, path, x, y, w, h, c, s) {
  const im = ready(path); if (!im) return false;
  const W0 = im.naturalWidth, H0 = im.naturalHeight; s = s || 1;
  const d = c * s, xs = [0, c, W0 - c], ws = [c, W0 - 2 * c, c], ys = [0, c, H0 - c], hs = [c, H0 - 2 * c, c];
  const dx = [x, x + d, x + w - d], dw = [d, w - 2 * d, d], dy = [y, y + d, y + h - d], dh = [d, h - 2 * d, d];
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) if (dw[i] > 0 && dh[j] > 0) ctx.drawImage(im, xs[i], ys[j], ws[i], hs[j], Math.round(dx[i]), Math.round(dy[j]), Math.round(dw[i]), Math.round(dh[j]));
  return true;
}
// a window: wood frame, soft shadow under it
function uiPanel(ctx, x, y, w, h, kind) {
  x = Math.round(x); y = Math.round(y);
  ctx.fillStyle = "rgba(0,0,0,0.4)"; rr(ctx, x + 2, y + 5, w, h, 10); ctx.fill();
  if (!nine(ctx, "ui/panel_" + (kind || "brown") + ".png", x, y, w, h, 14, 1)) { ctx.fillStyle = "#8a6238"; rr(ctx, x, y, w, h, 8); ctx.fill(); }
}
// a darker hollow inside a window, for lists and numbers
function uiInset(ctx, x, y, w, h, a) {
  ctx.fillStyle = "rgba(38,22,14," + (a == null ? 0.62 : a) + ")"; rr(ctx, x, y, w, h, 6); ctx.fill();
  ctx.strokeStyle = "rgba(255,220,170,0.14)"; ctx.lineWidth = 1; rr(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 6); ctx.stroke();
}
// the dark glass plate the HUD sits on
function uiPlate(ctx, x, y, w, h, r) {
  ctx.fillStyle = "rgba(16,9,12,0.72)"; rr(ctx, x, y, w, h, r == null ? 8 : r); ctx.fill();
  ctx.strokeStyle = "rgba(255,210,150,0.22)"; ctx.lineWidth = 1; rr(ctx, x + 0.5, y + 0.5, w - 1, h - 1, r == null ? 8 : r); ctx.stroke();
}
// b: { x, y, w, h, label, kind: "main" | "plain" | "off", icon, sub }
function uiButton(ctx, b, focus) {
  const off = b.kind === "off", down = !off && heldOn(b);
  const skin = off ? "grey" : b.kind === "main" ? "beige" : "brown";
  const y = b.y + (down ? 2 : 0);
  ctx.save();
  if (off) ctx.globalAlpha = 0.75;
  if (!nine(ctx, "ui/button_long_" + skin + (down ? "_pressed" : "") + ".png", b.x, y, b.w, b.h - (down ? 2 : 0), 8, 1)) { ctx.fillStyle = "#9a7048"; rr(ctx, b.x, y, b.w, b.h, 6); ctx.fill(); }
  ctx.restore();
  const col = off ? "#5a5650" : b.kind === "main" ? "#3a2414" : "#fff4dc", size = b.size || (b.h >= 34 ? 20 : 16);
  let tx = b.x + b.w / 2;
  const cy = y + (b.h - 4) / 2;
  if (b.icon) { const iw = Math.min(18, b.h - 12), lw = b.label ? textW(b.label, size) : 0; drawIcon(ctx, b.icon, tx - lw / 2 - (b.label ? 4 : 0), cy, iw, col); tx += iw / 2 + 2; }
  if (b.label) ZS.text(b.label, tx, cy, { size, color: col, align: "center", baseline: "middle", shadow: b.kind !== "main" && !off });
  if (focus && !off) { ctx.strokeStyle = COL.gold; ctx.lineWidth = 2; rr(ctx, b.x - 2, y - 2, b.w + 4, b.h + 2, 8); ctx.stroke(); }
}
// the small round ✕ in a window's corner; returns its rectangle
function uiClose(ctx, x, y) {
  const b = { x: x - 15, y: y - 15, w: 30, h: 30 };
  ctx.fillStyle = "#3a2010"; ctx.beginPath(); ctx.arc(x, y, 13, 0, TAU); ctx.fill();
  ctx.fillStyle = heldOn(b) ? "#a8402c" : "#c8553a"; ctx.beginPath(); ctx.arc(x, y, 11, 0, TAU); ctx.fill();
  drawIcon(ctx, "cross", x, y, 12, "#fff");
  return b;
}
// a bar from the ui kit's pieces: colour = red | green | blue | yellow
function uiBar(ctx, x, y, w, frac, colour, h) {
  h = h || 14; const s = h / 18, cap = Math.round(9 * s);
  const part = (skin, wide) => {
    if (wide < cap * 2) return;
    const a = ready("ui/bar_" + skin + "_horizontal_left.png"), m = ready("ui/bar_" + skin + "_horizontal_mid.png"), z = ready("ui/bar_" + skin + "_horizontal_right.png");
    if (!a || !m || !z) { ctx.fillStyle = skin === "back" ? "#2a1a14" : "#d4552a"; rr(ctx, x, y, wide, h, h / 2); ctx.fill(); return; }
    ctx.drawImage(a, x, y, cap, h); ctx.drawImage(m, x + cap, y, wide - cap * 2, h); ctx.drawImage(z, x + wide - cap, y, cap, h);
  };
  ctx.save(); ctx.imageSmoothingEnabled = true;
  part("back", w);
  part(colour || "red", Math.round(Math.max(0, Math.min(1, frac)) * w));
  ctx.restore();
}

// ---- icons: white pictures of the icons kit, drawn small and smooth, made once per size and colour
const ICONS = new Map();
function iconCanvas(name, size, col) {
  const key = name + "|" + size + "|" + col;
  let c = ICONS.get(key); if (c) return c;
  const im = ready("icons/" + name + ".png"); if (!im) return null;
  c = document.createElement("canvas"); c.width = c.height = size;
  const x = c.getContext("2d");
  x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "high";
  x.drawImage(im, 0, 0, size, size);
  if (col && col !== "#fff") { x.globalCompositeOperation = "source-atop"; x.fillStyle = col; x.fillRect(0, 0, size, size); }
  ICONS.set(key, c); return c;
}
function drawIcon(ctx, name, cx, cy, size, col, alpha) {
  const c = iconCanvas(name, Math.round(size), col || "#fff"); if (!c) return false;
  if (alpha != null) { ctx.save(); ctx.globalAlpha *= alpha; }
  ctx.drawImage(c, Math.round(cx - size / 2), Math.round(cy - size / 2), Math.round(size), Math.round(size));
  if (alpha != null) ctx.restore();
  return true;
}
// a square tile with an icon: powers, upgrades, blessings. edge = the frame's colour (a rarity)
function iconTile(ctx, name, x, y, size, col, edge, count) {
  ctx.fillStyle = "#1a0f0c"; rr(ctx, x, y, size, size, size * 0.22); ctx.fill();
  ctx.fillStyle = col || "#6a5a4c"; rr(ctx, x + 1.5, y + 1.5, size - 3, size - 3, size * 0.18); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.16)"; rr(ctx, x + 2.5, y + 2.5, size - 5, size * 0.42, size * 0.16); ctx.fill();
  ctx.fillStyle = "rgba(0,0,0,0.18)"; rr(ctx, x + 2.5, y + size * 0.6, size - 5, size * 0.4 - 2.5, size * 0.16); ctx.fill();
  if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = size > 30 ? 2 : 1.5; rr(ctx, x + 1, y + 1, size - 2, size - 2, size * 0.2); ctx.stroke(); }
  drawIcon(ctx, name, x + size / 2 + 1, y + size / 2 + 1, size * 0.62, "#1a0f0c", 0.5);
  drawIcon(ctx, name, x + size / 2, y + size / 2, size * 0.62, "#fff");
  if (count > 1) { ctx.fillStyle = "#1a0f0c"; ctx.beginPath(); ctx.arc(x + size - 3, y + size - 3, 6.5, 0, TAU); ctx.fill(); ZS.text(String(count), x + size - 3, y + size - 3, { size: 12, color: COL.gold, align: "center", baseline: "middle", shadow: false }); }
}
// a slot for a piece of gear (a kit picture) with its rarity as the frame
function uiSlot(ctx, x, y, size, sprite, rarity, ghostIcon) {
  ctx.fillStyle = "#1a0f0c"; rr(ctx, x, y, size, size, 5); ctx.fill();
  ctx.fillStyle = sprite ? RARITY[rarity | 0].dark : "#3a2a22"; rr(ctx, x + 1.5, y + 1.5, size - 3, size - 3, 4); ctx.fill();
  if (sprite) { ctx.strokeStyle = RARITY[rarity | 0].col; ctx.lineWidth = 1.5; rr(ctx, x + 1, y + 1, size - 2, size - 2, 4); ctx.stroke(); blit(ctx, sprite, x + size / 2, y + size / 2, { center: true, scale: size >= 40 ? 2 : 1 }); }
  else if (ghostIcon) drawIcon(ctx, ghostIcon, x + size / 2, y + size / 2, size * 0.55, "#fff", 0.22);
}
function uiTip(ctx, lines, cx, y, cols) {
  let w = 0; for (const l of lines) w = Math.max(w, textW(l, 16));
  const x = clamp(cx - w / 2 - 8, 4, ZS.W - w - 20), h = lines.length * 15 + 9;
  y = clamp(y - h, 54, ZS.H - h - 4);
  uiPlate(ctx, x, y, w + 16, h, 6);
  lines.forEach((l, i) => txt(l, x + 8 + w / 2, y + 4 + i * 15, 16, (cols && cols[i]) || "#fff", "center"));
}
// a coin count: the town kit's coin and the number
function uiCoins(ctx, n, x, y, size, col, align) {
  const s = String(n), w = textW(s, size || 16), tw = w + 15;
  const x0 = align === "center" ? x - tw / 2 : align === "right" ? x - tw : x;
  blit(ctx, "town/coin.png", x0 + 6, y + (size || 16) / 2 + 1, { center: true, scale: 1 });
  txt(s, x0 + 15, y, size || 16, col || "#fff");
  return tw;
}
