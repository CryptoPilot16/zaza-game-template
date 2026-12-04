// util.js: small tools everything else uses: maths, a seeded random (the same seed builds the same dungeon),
// drawing a kit picture with its feet at a point (also recoloured or flashing white), and the input of one frame:
// keys, the drag stick, taps and the on-canvas buttons, read once per frame into IN.

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
const rnd = (a, b) => a + Math.random() * (b - a);
const easeOut = (t) => 1 - (1 - t) * (1 - t) * (1 - t);
const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
function seeded(seed) { // mulberry32
  let a = seed >>> 0;
  return function () { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const pickOf = (arr, rng) => arr[Math.floor((rng || Math.random)() * arr.length) % arr.length];
function shuffled(arr, rng) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor((rng || Math.random)() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// ---- pictures
function ready(path) { const im = ZS.img(path); return im && im.complete && im.naturalWidth > 0 ? im : null; }
const TINTS = new Map();
// a recoloured copy of a kit picture (made once): col is painted over its pixels
function tinted(path, col) {
  const key = path + "|" + col;
  let c = TINTS.get(key); if (c) return c;
  const im = ready(path); if (!im) return null;
  c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight;
  const x = c.getContext("2d");
  x.drawImage(im, 0, 0); x.globalCompositeOperation = "source-atop"; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height);
  TINTS.set(key, c); return c;
}
// Draws a kit picture standing on x,y (o.center: centred there). o: scale (2), flip, rot, alpha, tint, sx, sy (stretch).
function blit(ctx, path, x, y, o) {
  o = o || {};
  const src = o.tint ? tinted(path, o.tint) : ready(path); if (!src) return false;
  const s = o.scale || 2, w = (src.naturalWidth || src.width) * s * (o.sx || 1), h = (src.naturalHeight || src.height) * s * (o.sy || 1);
  ctx.save(); ctx.translate(Math.round(x), Math.round(y));
  if (o.rot) { if (!o.center) ctx.translate(0, -h / 2); ctx.rotate(o.rot); if (!o.center) ctx.translate(0, h / 2); }
  if (o.flip) ctx.scale(-1, 1);
  if (o.alpha != null) ctx.globalAlpha *= clamp(o.alpha, 0, 1);
  ctx.drawImage(src, -w / 2, o.center ? -h / 2 : -h, w, h);
  ctx.restore();
  return true;
}
function shadow(ctx, x, y, w, a) {
  ctx.fillStyle = "rgba(20,8,12," + (a == null ? 0.35 : a) + ")";
  ctx.beginPath(); ctx.ellipse(x, y, w, w * 0.42, 0, 0, TAU); ctx.fill();
}
function rr(ctx, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r); ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h); ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r); ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
}

// ---- input. IN is filled by readInput(play) at the start of every frame.
// play = true: the hero is walking (stick, dodge, special ...). play = false: a card or panel is open (taps only).
const IN = { mx: 0, my: 0, dodge: false, special: false, potion: false, act: false, pause: false, rollTo: null,
  tap: false, used: false, sx: 0, sy: 0, moved: 0, downT: 9, wasDown: false, btn: false, keys: false, touch: false,
  stick: { on: false, ox: 0, oy: 0, x: 0, y: 0, ghost: 0, lx: 0, ly: 0 } };
// the round buttons on the right (hud.js draws them); act is the wide prompt button in the middle
const BTN = {
  dodge: { x: 598, y: 318, r: 30 }, special: { x: 540, y: 330, r: 24 }, potion: { x: 606, y: 262, r: 20 },
  pause: { x: 620, y: 62, r: 14 }, act: { x: 240, y: 262, w: 160, h: 36, on: false },
};
const inCircle = (b, x, y) => Math.hypot(x - b.x, y - b.y) <= b.r + 4;
const inRect = (b, x, y) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
const keyOk = () => ZS.pressed(" ") || ZS.pressed("z") || ZS.pressed("j") || ZS.pressed("enter") || ZS.pressed("e");

function readInput(play, dt) {
  const P = ZS.pointer, st = IN.stick;
  IN.dodge = IN.special = IN.potion = IN.act = IN.tap = IN.used = false; IN.rollTo = null;
  IN.pause = ZS.pressed("escape") || ZS.pressed("p");
  const kx = (ZS.down("right") ? 1 : 0) - (ZS.down("left") ? 1 : 0), ky = (ZS.down("down") ? 1 : 0) - (ZS.down("up") ? 1 : 0);
  if (kx || ky || keyOk()) { IN.keys = true; IN.touch = false; }
  if (play) {
    if (ZS.pressed(" ") || ZS.pressed("z") || ZS.pressed("j")) IN.dodge = true;
    if (ZS.pressed("x") || ZS.pressed("k") || ZS.pressed("shift")) IN.special = true;
    if (ZS.pressed("q") || ZS.pressed("f")) IN.potion = true;
    if (ZS.pressed("e") || ZS.pressed("enter")) IN.act = true;
  }
  IN.downT += dt;
  if (P.pressed) {
    const second = IN.wasDown && st.on;            // a second finger while the stick is held
    IN.keys = false; IN.touch = true; IN.btn = false;
    if (play) {
      if (inCircle(BTN.dodge, P.x, P.y)) { IN.dodge = true; IN.btn = true; }
      else if (inCircle(BTN.special, P.x, P.y)) { IN.special = true; IN.btn = true; }
      else if (inCircle(BTN.potion, P.x, P.y)) { IN.potion = true; IN.btn = true; }
      else if (inCircle(BTN.pause, P.x, P.y)) { IN.pause = true; IN.btn = true; }
      else if (BTN.act.on && inRect(BTN.act, P.x, P.y)) { IN.act = true; IN.btn = true; }
      else if (second) { IN.dodge = true; IN.rollTo = { x: P.x, y: P.y }; IN.btn = true; }
    }
    if (!IN.btn) { IN.sx = P.x; IN.sy = P.y; IN.moved = 0; IN.downT = 0; if (play) { st.on = true; st.ox = P.x; st.oy = P.y; st.x = st.y = 0; st.ghost = 0; st.lx = P.x; st.ly = P.y; } }
  }
  if (P.down && !IN.btn) IN.moved = Math.max(IN.moved, dist(P.x, P.y, IN.sx, IN.sy));
  if (!play) st.on = false;
  if (st.on) {
    const near = dist(P.x, P.y, st.lx, st.ly) < 90;   // the finger on the stick, not one on a button far away
    if ((P.down || st.ghost > 0) && near && !(IN.btn && P.down)) {
      if (P.x !== st.lx || P.y !== st.ly) st.ghost = st.ghost > 0 ? 1.2 : 0;
      st.lx = P.x; st.ly = P.y; st.x = P.x - st.ox; st.y = P.y - st.oy;
      const d = Math.hypot(st.x, st.y);
      if (d > 44) { st.ox += (st.x / d) * (d - 44); st.oy += (st.y / d) * (d - 44); st.x = P.x - st.ox; st.y = P.y - st.oy; }
    }
    if (st.ghost > 0) { st.ghost -= dt; if (st.ghost <= 0) st.on = false; }
  }
  if (P.released) {
    if (IN.btn) { if (st.on && !near2(P, st)) st.ghost = 1.2; else st.on = false; IN.btn = false; }
    else {
      if (IN.moved < 10 && IN.downT < 0.35) { IN.tap = true; if (play && !st.ghost) { IN.dodge = true; IN.rollTo = { x: P.x, y: P.y }; } }
      st.on = false; st.ghost = 0;
    }
  }
  IN.wasDown = P.down;
  // which way to walk: keys first, else the stick
  IN.mx = kx; IN.my = ky;
  if (!kx && !ky && st.on) { const d = Math.hypot(st.x, st.y); if (d > 9) { const k = Math.min(1, d / 30) / d; IN.mx = st.x * k; IN.my = st.y * k; } }
  const m = Math.hypot(IN.mx, IN.my); if (m > 1) { IN.mx /= m; IN.my /= m; }
}
const near2 = (P, st) => dist(P.x, P.y, st.lx, st.ly) < 60;
// a tap on a rectangle that nothing else has taken this frame
function tapped(b) { if (!IN.tap || IN.used || !inRect(b, ZS.pointer.x, ZS.pointer.y) || !inRect(b, IN.sx, IN.sy)) return false; IN.used = true; return true; }
const heldOn = (b) => ZS.pointer.down && inRect(b, ZS.pointer.x, ZS.pointer.y) && inRect(b, IN.sx, IN.sy);
