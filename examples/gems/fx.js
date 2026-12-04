// fx.js: everything that makes the board feel alive and is gone a moment later: jewel shards, sparkles, the sweep of
// a line blast, the ring of a bomb, zaps from a rainbow jewel, pieces flying to the goal bar, pop-up numbers, praise
// words, the screen shake, and the sounds (with a little chime that climbs as cascades chain).

const FX = { parts: [], pops: [], flies: [], shakeAmt: 0, sx: 0, sy: 0, flash: 0, banner: null, praise: null, lastSnd: {}, ac: null };

function fxReset() { FX.parts.length = 0; FX.pops.length = 0; FX.flies.length = 0; FX.shakeAmt = 0; FX.sx = FX.sy = 0; FX.flash = 0; FX.banner = null; FX.praise = null; }
function fxPart(p) { if (FX.parts.length < 420) FX.parts.push(p); }

// ---- makers
function fxShards(x, y, color, n) { // little cut pieces in the jewel's colours
  const j = JEWELS[color] || JEWELS[0];
  for (let i = 0; i < (n || 6); i++) {
    const a = Math.random() * Math.PI * 2, v = 60 + Math.random() * 130;
    fxPart({ type: "shard", x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, g: 520, life: 0.45 + Math.random() * 0.3, t: 0, size: 3 + Math.random() * 4, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 16, col: i % 3 === 0 ? j.light : i % 3 === 1 ? j.base : j.dark });
  }
  fxSparkle(x, y, 2, "#ffffff");
}
function fxSparkle(x, y, n, col, spread) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = 20 + Math.random() * (spread || 70);
    fxPart({ type: "spark", x: x + Math.cos(a) * 4, y: y + Math.sin(a) * 4, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 0, life: 0.35 + Math.random() * 0.35, t: 0, size: 3 + Math.random() * 4, rot: 0, vr: 0, col: col || "#ffffff" });
  }
}
function fxChunks(x, y, cols, n) { // square bits: ice, wood, stone
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = 50 + Math.random() * 120;
    fxPart({ type: "chunk", x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, g: 620, life: 0.5 + Math.random() * 0.3, t: 0, size: 3 + Math.random() * 5, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 14, col: cols[i % cols.length] });
  }
}
function fxBeam(x, y, horiz, col) { fxPart({ type: "beam", x, y, horiz, life: 0.36, t: 0, col: col || "#ffffff" }); }
function fxRing(x, y, rad, col) { fxPart({ type: "ring", x, y, rad, life: 0.42, t: 0, col: col || "#ffffff" }); }
function fxZap(x0, y0, x1, y1, col) { fxPart({ type: "zap", x: x0, y: y0, x1, y1, life: 0.28, t: 0, col: col || "#ffffff", seed: Math.random() * 100 }); }
function fxPop(text, x, y, col, size) { if (FX.pops.length < 40) FX.pops.push({ text: String(text), x: clamp(x, 30, ZS.W - 30), y, t: 0, life: 0.95, col: col || "#ffffff", size: size || 20 }); }
function fxFly(img, x0, y0, x1, y1, size, done) { if (FX.flies.length < 30) FX.flies.push({ img, x0, y0, x1, y1, t: 0, life: 0.55 + Math.random() * 0.15, size: size || 30, done, bend: (Math.random() - 0.5) * 120 }); }
function fxBanner(text, sub, secs) { FX.banner = { text, sub: sub || "", t: 0, life: secs || 1.4 }; }
function fxPraise(text, size) { FX.praise = { text, t: 0, life: 1, size: size || 32 }; } // one word at a time, never two on top of each other
function fxShake(a) { FX.shakeAmt = Math.max(FX.shakeAmt, a); }
function fxConfetti(n) {
  for (let i = 0; i < n; i++) {
    const j = JEWELS[i % JEWELS.length];
    fxPart({ type: "chunk", x: Math.random() * ZS.W, y: -10 - Math.random() * 60, vx: (Math.random() - 0.5) * 60, vy: 80 + Math.random() * 120, g: 60, life: 2.2 + Math.random(), t: 0, size: 4 + Math.random() * 4, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 10, col: i % 2 ? j.base : j.light });
  }
}

// ---- sounds: the runtime's own, never the same one twice within a few frames
function fxSnd(name, vol, gap) {
  const now = ZS.t, last = FX.lastSnd[name];
  if (last != null && now - last < (gap || 0.05) && now >= last) return;
  FX.lastSnd[name] = now;
  ZS.sound(name, vol == null ? 0.2 : vol);
}
// A soft note that climbs with each cascade (step 0, 1, 2 ...). Falls back to the runtime's coin sound.
function fxChime(step) {
  if (ZS.bot) return;
  const now = ZS.t; if (FX.lastSnd.chime != null && now - FX.lastSnd.chime < 0.04 && now >= FX.lastSnd.chime) return;
  FX.lastSnd.chime = now;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { ZS.sound("coin", 0.12); return; }
    FX.ac = FX.ac || new AC();
    if (FX.ac.state === "suspended") FX.ac.resume();
    const scale = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28];
    const f = 523.25 * Math.pow(2, scale[clamp(step | 0, 0, scale.length - 1)] / 12);
    const t = FX.ac.currentTime, o = FX.ac.createOscillator(), o2 = FX.ac.createOscillator(), g = FX.ac.createGain();
    o.type = "triangle"; o.frequency.setValueAtTime(f, t); o2.type = "sine"; o2.frequency.setValueAtTime(f * 2, t);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.14, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    o.connect(g); o2.connect(g); g.connect(FX.ac.destination); o.start(t); o2.start(t); o.stop(t + 0.32); o2.stop(t + 0.32);
  } catch (e) { /* no sound is fine */ }
}

// ---- update and draw
function fxUpdate(dt) {
  for (let i = FX.parts.length - 1; i >= 0; i--) {
    const p = FX.parts[i]; p.t += dt;
    if (p.t >= p.life) { FX.parts.splice(i, 1); continue; }
    if (p.vx != null) { p.vy += (p.g || 0) * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += (p.vr || 0) * dt; }
  }
  for (let i = FX.pops.length - 1; i >= 0; i--) { const p = FX.pops[i]; p.t += dt; if (p.t >= p.life) FX.pops.splice(i, 1); }
  for (let i = FX.flies.length - 1; i >= 0; i--) { const f = FX.flies[i]; f.t += dt; if (f.t >= f.life) { FX.flies.splice(i, 1); if (f.done) f.done(); } }
  if (FX.praise) { FX.praise.t += dt; if (FX.praise.t >= FX.praise.life) FX.praise = null; }
  if (FX.banner) { FX.banner.t += dt; if (FX.banner.t >= FX.banner.life) FX.banner = null; }
  FX.shakeAmt = Math.max(0, FX.shakeAmt - dt * 26);
  FX.sx = FX.shakeAmt ? (Math.random() - 0.5) * 2 * FX.shakeAmt : 0; FX.sy = FX.shakeAmt ? (Math.random() - 0.5) * 2 * FX.shakeAmt : 0;
  FX.flash = Math.max(0, FX.flash - dt * 3);
}

function fxDraw(ctx) { // particles, over the pieces
  for (const p of FX.parts) {
    const k = p.t / p.life;
    if (p.type === "shard" || p.type === "chunk") {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1; ctx.fillStyle = p.col;
      if (p.type === "shard") { ctx.beginPath(); ctx.moveTo(0, -p.size); ctx.lineTo(p.size * 0.7, p.size * 0.6); ctx.lineTo(-p.size * 0.7, p.size * 0.4); ctx.closePath(); ctx.fill(); }
      else ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.8);
      ctx.restore();
    } else if (p.type === "spark") {
      const s = p.size * (1 - k) * (0.7 + 0.3 * Math.sin(p.t * 30));
      ctx.globalAlpha = 1 - k * k; ctx.fillStyle = p.col; starPath(ctx, p.x, p.y, s, s * 0.28, 4, 0); ctx.fill(); ctx.globalAlpha = 1;
    } else if (p.type === "beam") {
      // a bright bar that shoots out both ways and thins away
      // (it stops at the edge of the board)
      const reach = easeOut(k * 1.6) * 400, th = (1 - k) * 15 + 1;
      const a = p.horiz ? p.x - B.ox + 7 : p.y - B.oy + 7, b = p.horiz ? B.ox + B.cols * CELL + 7 - p.x : B.oy + B.rows * CELL + 7 - p.y;
      const ra = Math.max(0, Math.min(reach, a)), rb = Math.max(0, Math.min(reach, b));
      ctx.save(); ctx.translate(p.x, p.y); if (!p.horiz) ctx.rotate(Math.PI / 2);
      ctx.globalAlpha = (1 - k) * 0.5; ctx.fillStyle = p.col; ctx.fillRect(-ra, -th, ra + rb, th * 2);
      ctx.globalAlpha = 1 - k; ctx.fillStyle = "#ffffff"; ctx.fillRect(-ra, -th * 0.4, ra + rb, th * 0.8);
      for (const [s, r] of [[-1, ra], [1, rb]]) if (r >= reach) { ctx.beginPath(); ctx.moveTo(s * (r + 12), 0); ctx.lineTo(s * (r - 6), -th - 4); ctx.lineTo(s * (r - 6), th + 4); ctx.closePath(); ctx.fill(); }
      ctx.restore(); ctx.globalAlpha = 1;
    } else if (p.type === "ring") {
      const r = easeOut(k) * p.rad;
      ctx.globalAlpha = (1 - k) * 0.35; ctx.fillStyle = p.col; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1 - k; ctx.lineWidth = 8 * (1 - k) + 1; ctx.strokeStyle = "#ffffff"; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1;
    } else if (p.type === "zap") {
      ctx.globalAlpha = 1 - k; ctx.lineCap = "round"; ctx.lineJoin = "round";
      for (const [w, col] of [[6, p.col], [2.5, "#ffffff"]]) {
        ctx.lineWidth = w; ctx.strokeStyle = col; ctx.beginPath(); ctx.moveTo(p.x, p.y);
        for (let i = 1; i < 5; i++) { const q = i / 5, wob = Math.sin(p.seed + i * 2.3 + p.t * 40) * 7; ctx.lineTo(lerp(p.x, p.x1, q) + wob, lerp(p.y, p.y1, q) - wob); }
        ctx.lineTo(p.x1, p.y1); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  }
  for (const f of FX.flies) {
    const k = easeInOut(f.t / f.life), x = lerp(f.x0, f.x1, k) + Math.sin(k * Math.PI) * f.bend, y = lerp(f.y0, f.y1, k) - Math.sin(k * Math.PI) * 30;
    put(ctx, f.img, x, y, f.size * (1 - k * 0.35), { rot: k * 4 });
  }
}

function fxDrawTop(ctx) { // numbers and words, over everything on the board
  for (const p of FX.pops) {
    const k = p.t / p.life, s = p.size * (k < 0.15 ? 0.6 + backOut(k / 0.15) * 0.4 : 1);
    ctx.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1;
    ZS.text(p.text, p.x, p.y - k * 34, { size: Math.round(s), align: "center", baseline: "middle", color: p.col, shadowColor: "rgba(20,10,0,0.9)" });
    ctx.globalAlpha = 1;
  }
  const pr = FX.praise;
  if (pr) { // a gold word with a dark edge, popping in over the top of the board
    const k = pr.t / pr.life, sc = k < 0.18 ? backOut(k / 0.18) : 1, x = ZS.W / 2, y = B.oy + 30 - k * 10;
    ctx.save(); ctx.globalAlpha = k > 0.75 ? (1 - k) / 0.25 : 1; ctx.translate(x, y); ctx.scale(sc, sc); ctx.rotate(-0.04);
    for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-2, -2], [2, 2], [-2, 2], [2, -2], [0, 4]]) ZS.text(pr.text, dx, dy, { size: pr.size, align: "center", baseline: "middle", color: "#3a1c04", shadow: false });
    ZS.text(pr.text, 0, 0, { size: pr.size, align: "center", baseline: "middle", color: "#ffd23f", shadow: false });
    ctx.restore();
  }
  const b = FX.banner;
  if (b) {
    const k = b.t / b.life, inK = backOut(Math.min(1, b.t / 0.25)), a = k > 0.8 ? (1 - k) / 0.2 : 1, y = BOARD_Y + ROWS * CELL / 2;
    ctx.save(); ctx.globalAlpha = a; ctx.translate(ZS.W / 2, y); ctx.scale(inK, inK);
    const h = b.sub ? 74 : 54;
    ctx.fillStyle = "rgba(20,10,4,0.82)"; rr(ctx, -150, -h / 2, 300, h, 14); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = "#ffd23f"; rr(ctx, -147, -h / 2 + 3, 294, h - 6, 11); ctx.stroke();
    ZS.text(b.text, 0, b.sub ? -13 : 0, { size: 34, align: "center", baseline: "middle", color: "#ffd23f" });
    if (b.sub) ZS.text(b.sub, 0, 18, { size: 18, align: "center", baseline: "middle", color: "#ffffff" });
    ctx.restore();
  }
  if (FX.flash > 0) { ctx.fillStyle = "rgba(255,255,255," + (FX.flash * 0.5).toFixed(3) + ")"; ctx.fillRect(0, 0, ZS.W, ZS.H); }
}
