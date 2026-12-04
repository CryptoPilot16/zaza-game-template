// fx.js: chips that slide across the table, sparkles, pop-up numbers, screen shake and a soft flash.
let flights, sparks, pops, shakeT, shakeA, flashA, flashCol, hudBump;

function fxReset() { flights = []; sparks = []; pops = []; shakeT = 0; shakeA = 0; flashA = 0; flashCol = "255,255,255"; hudBump = 0; }

// A stack of chips worth `value` slides from (x0, y0) to (x1, y1); done() runs when it lands.
function flyChips(value, x0, y0, x1, y1, delay = 0, done = null) {
  if (value <= 0) { if (done) done(); return; }
  flights.push({ value, x0, y0, x1, y1, t: -delay, dur: 0.42, done });
}
function sparkle(x, y, n, cols = ["#ffd23f", "#fff3b0", "#ffffff"], speed = 140) {
  for (let i = 0; i < n; i++) {
    const a = ZS.rand(0, Math.PI * 2), s = ZS.rand(speed * 0.3, speed), life = ZS.rand(0.4, 0.9);
    sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, life, max: life, size: ZS.rand(2, 4), c: ZS.pick(cols) });
  }
}
function pop(x, y, text, color = WHITE, size = 22) { pops.push({ x, y, text, color, size, life: 1.3, max: 1.3 }); }
function addShake(a, t) { shakeA = Math.max(shakeA, a); shakeT = Math.max(shakeT, t); }
function flash(a, col = "255,255,255") { flashA = Math.max(flashA, a); flashCol = col; }
function shakeOffset() { return shakeT > 0 ? [ZS.rand(-shakeA, shakeA), ZS.rand(-shakeA, shakeA)] : [0, 0]; }

function fxUpdate(dt) {
  for (const f of flights) {
    f.t += dt / f.dur;
    if (f.t >= 1 && !f.landed) { f.landed = true; ZS.sound("step"); if (f.done) f.done(); }
  }
  flights = flights.filter((f) => !f.landed);
  for (const s of sparks) { s.vy += 260 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt; }
  sparks = sparks.filter((s) => s.life > 0);
  for (const p of pops) { p.y -= 26 * dt; p.life -= dt; }
  pops = pops.filter((p) => p.life > 0);
  shakeT = Math.max(0, shakeT - dt); if (shakeT <= 0) shakeA = 0;
  flashA = Math.max(0, flashA - dt * 2.5);
  hudBump = Math.max(0, hudBump - dt * 4);
}

function fxDraw(ctx) {
  for (const f of flights) {
    // a flight that waits for its turn sits at its start
    const k = 1 - Math.pow(1 - ZS.clamp(f.t, 0, 1), 3), x = ZS.lerp(f.x0, f.x1, k), y = ZS.lerp(f.y0, f.y1, k) - Math.sin(k * Math.PI) * 18;
    drawStack(ctx, x, y, f.value, 11);
  }
  ctx.save();
  for (const s of sparks) {
    ctx.globalAlpha = Math.max(0, s.life / s.max); ctx.fillStyle = s.c;
    ctx.beginPath(); ctx.arc(s.x, s.y, s.size / 2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  for (const p of pops) {
    const k = p.life / p.max, s = p.size * (k > 0.85 ? 1 + (k - 0.85) * 2.5 : 1);
    ctx.save(); ctx.globalAlpha = Math.min(1, k * 3);
    ZS.text(p.text, p.x, p.y, { size: Math.round(s), align: "center", color: p.color });
    ctx.restore();
  }
}
function flashDraw(ctx) { if (flashA > 0) { ctx.fillStyle = `rgba(${flashCol},${Math.min(0.5, flashA)})`; ctx.fillRect(0, 0, ZS.W, ZS.H); } }
