// fx.js: particles, bubbles, pop-up numbers, coins that fly to the purse, fish that get away, screen shake and flashes.
let parts, bubbles, popups, flyCoins, escapees, shakeT, shakeA, flashA, flashCol, purseBump;

function fxReset() {
  parts = []; bubbles = []; popups = []; flyCoins = []; escapees = [];
  shakeT = 0; shakeA = 0; flashA = 0; flashCol = "255,255,255"; purseBump = 0;
}

// Sparks in world space (x, y = world px).
function burst(x, y, n, cols, speed = 120, grav = 0) {
  for (let i = 0; i < n; i++) {
    const a = ZS.rand(0, Math.PI * 2), s = ZS.rand(speed * 0.25, speed), life = ZS.rand(0.35, 0.8);
    parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, grav, life, max: life, size: ZS.rand(2, 4.5), c: ZS.pick(cols) });
  }
}
// A splash at the water line.
function splash(x, n = 14) {
  for (let i = 0; i < n; i++) {
    const life = ZS.rand(0.4, 0.8);
    parts.push({ x: x + ZS.rand(-6, 6), y: -2, vx: ZS.rand(-70, 70), vy: ZS.rand(-170, -60), grav: 420, life, max: life, size: ZS.rand(2, 4), c: ZS.pick(["#ffffff", "#cfefff", "#9fdcf2"]) });
  }
}
// Kit bubbles that rise and pop at the water line.
function bubble(x, y, big = false) {
  if (bubbles.length > 90) return;
  bubbles.push({ x, y, vy: ZS.rand(-62, -32), ph: ZS.rand(0, 6), s: big ? ZS.rand(0.45, 0.7) : ZS.rand(0.22, 0.42), art: big ? "fish/bubble_c.png" : ZS.pick(["fish/bubble_a.png", "fish/bubble_b.png"]) });
}
// Floating text in world space.
function popup(x, y, text, color = WHITE, size = 18, life = 1.1) { popups.push({ x, y, text, color, size, life, max: life }); }
// A coin that flies from world (x, y) to the purse in the HUD, worth `value` when it lands.
function flyCoin(sx, sy, delay = 0) { flyCoins.push({ x: sx, y: sy, x0: sx, y0: sy, t: -delay }); }
// A fish that got away: swims off and fades.
function escape(f, x, y) { escapees.push({ art: f.art, x, y, vx: ZS.rand(-1, 1) < 0 ? -110 : 110, vy: ZS.rand(30, 70), scale: f.scale, life: 1.2 }); }

function addShake(a, t) { shakeA = Math.max(shakeA, a); shakeT = Math.max(shakeT, t); }
function flash(a, col = "255,255,255") { flashA = Math.max(flashA, a); flashCol = col; }
function shakeOffset() { return shakeT > 0 ? [ZS.rand(-shakeA, shakeA), ZS.rand(-shakeA, shakeA)] : [0, 0]; }

function fxUpdate(dt) {
  for (const p of parts) { p.vy += p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 1 - 2 * dt; p.life -= dt; }
  parts = parts.filter((p) => p.life > 0);
  for (const b of bubbles) { b.y += b.vy * dt; b.x += Math.sin(ZS.t * 3 + b.ph) * 14 * dt; }
  bubbles = bubbles.filter((b) => b.y > 4);
  for (const p of popups) { p.y -= 34 * dt; p.life -= dt; }
  popups = popups.filter((p) => p.life > 0);
  for (const e of escapees) { e.x += e.vx * dt; e.y += e.vy * dt; e.life -= dt; }
  escapees = escapees.filter((e) => e.life > 0);
  for (const c of flyCoins) {
    c.t += dt * 1.6;
    if (c.t >= 1) { c.done = true; purseBump = 1; }
  }
  flyCoins = flyCoins.filter((c) => !c.done);
  shakeT = Math.max(0, shakeT - dt); if (shakeT <= 0) shakeA = 0;
  flashA = Math.max(0, flashA - dt * 2.4);
  purseBump = Math.max(0, purseBump - dt * 4);
}

// World-space effects (drawn inside the camera transform).
function fxDrawWorld(ctx) {
  for (const b of bubbles) {
    const a = Math.min(1, b.y / 30) * 0.85;
    if (!ZS.sprite(b.art, b.x, b.y, { scale: b.s, alpha: a })) { ctx.strokeStyle = "rgba(255,255,255,.6)"; ctx.beginPath(); ctx.arc(b.x, b.y, 3, 0, 6.3); ctx.stroke(); }
  }
  for (const e of escapees) ZS.sprite(e.art, e.x, e.y, { scale: e.scale, flip: e.vx < 0, alpha: Math.min(1, e.life), rot: Math.sin(ZS.t * 14) * 0.15 });
  ctx.save();
  for (const p of parts) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.c;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size / 2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}
// Pop-up numbers and words (world space, drawn over the boat).
function fxDrawPopups(ctx) {
  for (const p of popups) {
    const k = p.life / p.max, s = p.size * (k > 0.85 ? 1 + (k - 0.85) * 3 : 1);
    ctx.save(); ctx.globalAlpha = Math.min(1, k * 2.5);
    const half = textW(p.text, Math.round(s)) / 2 + 4;
    ZS.text(p.text, ZS.clamp(p.x, half, ZS.W - half), p.y, { size: Math.round(s), align: "center", color: p.color });
    ctx.restore();
  }
}

// Screen-space effects: the flying coins (from where the haul is, to the purse at top left) and the flash.
function fxDrawScreen(ctx, camToScreenY) {
  for (const c of flyCoins) {
    if (c.t < 0) continue;
    const k = c.t * c.t * (3 - 2 * c.t), sx = ZS.lerp(c.x0, 22, k), sy = ZS.lerp(camToScreenY(c.y0), 17, k) - Math.sin(k * Math.PI) * 50;
    coinIcon(ctx, sx, sy, 6);
  }
  if (flashA > 0) { ctx.fillStyle = `rgba(${flashCol},${Math.min(0.6, flashA)})`; ctx.fillRect(0, 0, ZS.W, ZS.H); }
}
