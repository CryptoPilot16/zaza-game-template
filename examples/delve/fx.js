// fx.js: everything that only makes the game feel good: square pixel particles, rings, lightning, pop-up numbers,
// marks on the floor, screen shake, flashes, the big banner ("Floor 3"), and sounds that never pile up.

const FX = { parts: [], texts: [], rings: [], bolts: [], marks: [], shake: 0, flash: 0, flashCol: "255,255,255", hurt: 0, slow: 0, banner: null, toast: null, sndT: {} };

function fxReset() { FX.parts.length = FX.texts.length = FX.rings.length = FX.bolts.length = FX.marks.length = 0; FX.shake = FX.flash = FX.hurt = FX.slow = 0; }
function snd(name, vol, gap) {
  const now = ZS.t; if (now - (FX.sndT[name] || -9) < (gap || 0.06)) return;
  FX.sndT[name] = now; ZS.sound(name, vol == null ? 0.2 : vol);
}
const shake = (a) => { FX.shake = Math.min(9, Math.max(FX.shake, a)); };
function flash(a, col) { FX.flash = Math.max(FX.flash, a); FX.flashCol = col || "255,255,255"; }

// a burst of n square bits. o: speed, life, size, g (gravity), glow, up (throw them upward), spread (angle), ang
function puff(x, y, n, col, o) {
  o = o || {};
  if (FX.parts.length > 420) n = Math.ceil(n / 3);
  for (let i = 0; i < n; i++) {
    const a = o.ang != null ? o.ang + rnd(-1, 1) * (o.spread == null ? 0.5 : o.spread) : rnd(0, TAU), sp = (o.speed || 70) * rnd(0.35, 1);
    FX.parts.push({ x: x + rnd(-2, 2), y: y + rnd(-2, 2), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (o.up || 0), t: 0, max: (o.life || 0.45) * rnd(0.6, 1.2),
      col: Array.isArray(col) ? col[i % col.length] : col, size: o.size || (Math.random() < 0.4 ? 3 : 2), g: o.g == null ? 0 : o.g, glow: !!o.glow, drag: o.drag == null ? 2.5 : o.drag });
  }
}
function popText(x, y, s, col, size) {
  if (FX.texts.length > 40) FX.texts.shift();
  FX.texts.push({ x: x + rnd(-6, 6), y, s: String(s), col: col || "#fff", size: size || 16, t: 0, max: 0.75, vx: rnd(-12, 12) });
}
function ring(x, y, r0, r1, life, col, w) { FX.rings.push({ x, y, r0, r1, t: 0, max: life || 0.35, col: col || "255,255,255", w: w || 3 }); }
function bolt(x1, y1, x2, y2, col) {
  const pts = [[x1, y1]], n = Math.max(2, Math.round(dist(x1, y1, x2, y2) / 14));
  for (let i = 1; i < n; i++) { const t = i / n; pts.push([lerp(x1, x2, t) + rnd(-7, 7), lerp(y1, y2, t) + rnd(-7, 7)]); }
  pts.push([x2, y2]);
  FX.bolts.push({ pts, t: 0, max: 0.18, col: col || "#fff3a0" });
}
function mark(x, y, r, col, life) { if (FX.marks.length > 30) FX.marks.shift(); FX.marks.push({ x, y, r, col: col || "20,8,12", t: 0, max: life || 9 }); }
function banner(title, sub, col) { FX.banner = { title, sub: sub || "", t: 0, max: 2.4, col: col || COL.gold }; }
function toast(s, col) { FX.toast = { s, t: 0, max: 2.6, col: col || "#fff" }; }

function fxUpdate(dt) {
  FX.shake = Math.max(0, FX.shake - dt * 22); FX.flash = Math.max(0, FX.flash - dt * 3.2); FX.hurt = Math.max(0, FX.hurt - dt * 2.2); FX.slow = Math.max(0, FX.slow - dt);
  let w = 0;
  for (const p of FX.parts) {
    p.t += dt; if (p.t >= p.max) continue;
    p.vy += p.g * dt; const k = Math.max(0, 1 - (p.drag || 0) * dt); p.vx *= k; p.vy *= p.g ? 1 : k;
    p.x += p.vx * dt; p.y += p.vy * dt; FX.parts[w++] = p;
  }
  FX.parts.length = w;
  const age = (arr) => { let n = 0; for (const e of arr) { e.t += dt; if (e.t < e.max) arr[n++] = e; } arr.length = n; };
  for (const t of FX.texts) { t.y -= (46 - t.t * 50) * dt; t.x += t.vx * dt; }
  age(FX.texts); age(FX.rings); age(FX.bolts); age(FX.marks);
  if (FX.banner) { FX.banner.t += dt; if (FX.banner.t >= FX.banner.max) FX.banner = null; }
  if (FX.toast) { FX.toast.t += dt; if (FX.toast.t >= FX.toast.max) FX.toast = null; }
}
// scorch and stains on the floor, under everything that stands
function drawMarks(ctx) {
  for (const m of FX.marks) {
    const a = Math.min(1, (m.max - m.t) / 2) * 0.26;
    ctx.fillStyle = "rgba(" + m.col + "," + a + ")"; ctx.beginPath(); ctx.ellipse(m.x, m.y, m.r, m.r * 0.6, 0, 0, TAU); ctx.fill();
  }
}
// particles, rings and lightning: drawn after the darkness so they glow
function drawFx(ctx) {
  for (const r of FX.rings) {
    const k = r.t / r.max, rad = lerp(r.r0, r.r1, easeOut(k));
    ctx.strokeStyle = "rgba(" + r.col + "," + (1 - k) + ")"; ctx.lineWidth = r.w * (1 - k * 0.6);
    ctx.beginPath(); ctx.ellipse(r.x, r.y, rad, rad * 0.8, 0, 0, TAU); ctx.stroke();
  }
  ctx.save(); ctx.globalCompositeOperation = "lighter";
  for (const p of FX.parts) if (p.glow) { const k = 1 - p.t / p.max; ctx.globalAlpha = k; ctx.fillStyle = p.col; const s = p.size + 2; ctx.fillRect(Math.round(p.x - s / 2), Math.round(p.y - s / 2), s, s); }
  ctx.restore();
  for (const p of FX.parts) { const k = 1 - p.t / p.max; ctx.globalAlpha = Math.min(1, k * 2); ctx.fillStyle = p.col; ctx.fillRect(Math.round(p.x - p.size / 2), Math.round(p.y - p.size / 2), p.size, p.size); }
  ctx.globalAlpha = 1;
  for (const b of FX.bolts) {
    const k = 1 - b.t / b.max;
    for (const [lw, col, a] of [[5, b.col, 0.35 * k], [2, "#ffffff", k]]) {
      ctx.globalAlpha = a; ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath();
      b.pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
}
function drawTexts(ctx) {
  for (const t of FX.texts) {
    const k = t.t / t.max, pop = t.t < 0.1 ? 1 + (0.1 - t.t) * 5 : 1;
    ctx.save(); ctx.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1;
    ZS.text(t.s, t.x, t.y, { size: Math.round(t.size * pop), color: t.col, align: "center", baseline: "middle" });
    ctx.restore();
  }
}
// the screen-wide things: a hit's white flash, the red edge when hurt, the banner and the toast line
function drawOverlays(ctx) {
  if (FX.flash > 0) { ctx.fillStyle = "rgba(" + FX.flashCol + "," + Math.min(0.6, FX.flash) + ")"; ctx.fillRect(0, 0, ZS.W, ZS.H); }
  if (FX.hurt > 0) {
    const g = ctx.createRadialGradient(ZS.W / 2, ZS.H / 2, 120, ZS.W / 2, ZS.H / 2, 380);
    g.addColorStop(0, "rgba(200,20,20,0)"); g.addColorStop(1, "rgba(200,20,20," + Math.min(0.6, FX.hurt) + ")"); ctx.fillStyle = g; ctx.fillRect(0, 0, ZS.W, ZS.H);
  }
  const b = FX.banner;
  if (b) {
    const a = Math.min(1, b.t / 0.3, (b.max - b.t) / 0.5), slide = (1 - easeOut(Math.min(1, b.t / 0.35))) * 30;
    ctx.save(); ctx.globalAlpha = a;
    const g = ctx.createLinearGradient(0, 0, ZS.W, 0); g.addColorStop(0, "rgba(10,5,12,0)"); g.addColorStop(0.3, "rgba(10,5,12,0.78)"); g.addColorStop(0.7, "rgba(10,5,12,0.78)"); g.addColorStop(1, "rgba(10,5,12,0)");
    ctx.fillStyle = g; ctx.fillRect(0, 92, ZS.W, b.sub ? 62 : 46);
    ctx.fillStyle = "rgba(255,210,63,0.5)"; ctx.fillRect(170, 93, 300, 1); ctx.fillRect(170, (b.sub ? 152 : 136), 300, 1);
    ZS.text(b.title, ZS.W / 2 - slide, 96, { size: 40, color: b.col, align: "center" });
    if (b.sub) ZS.text(b.sub, ZS.W / 2 + slide, 132, { size: 16, color: "#e8dcc8", align: "center" });
    ctx.restore();
  }
}
function drawToast(ctx) {
  const t = FX.toast; if (!t) return;
  const a = Math.min(1, t.t / 0.2, (t.max - t.t) / 0.4), w = textW(t.s, 16) + 24;
  ctx.save(); ctx.globalAlpha = a;
  uiPlate(ctx, ZS.W / 2 - w / 2, 58, w, 22, 11);
  txt(t.s, ZS.W / 2, 61, 16, t.col, "center");
  ctx.restore();
}
