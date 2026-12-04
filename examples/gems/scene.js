// scene.js: the land behind the board. Each of the four lands has a sky, a sun or moon, three rows of hills with
// trees, and a ground with small things on it (painted once per land into an off-screen canvas), plus a few things
// that move on top: clouds, and motes that fit the land (pollen, falling leaves, snow, twinkling stars).

const SCENE = { cache: [], motes: [], land: -1 };

function treeShape(g, kind, x, y, s, cols, trunk) {
  g.fillStyle = "rgba(0,0,0,0.18)"; g.beginPath(); g.ellipse(x, y, s * 0.5, s * 0.12, 0, 0, Math.PI * 2); g.fill();
  if (kind === "stars") { // a crystal spire
    g.fillStyle = cols[1]; g.beginPath(); g.moveTo(x - s * 0.22, y); g.lineTo(x, y - s * 1.5); g.lineTo(x + s * 0.22, y); g.closePath(); g.fill();
    g.fillStyle = cols[0]; g.beginPath(); g.moveTo(x - s * 0.22, y); g.lineTo(x, y - s * 1.5); g.lineTo(x - s * 0.02, y); g.closePath(); g.fill();
    g.fillStyle = cols[1]; g.beginPath(); g.moveTo(x + s * 0.1, y); g.lineTo(x + s * 0.32, y - s * 0.8); g.lineTo(x + s * 0.44, y); g.closePath(); g.fill();
    return;
  }
  g.fillStyle = trunk; g.fillRect(x - s * 0.07, y - s * 0.45, s * 0.14, s * 0.47);
  if (kind === "snow") { // a pine with snow on its branches
    for (let i = 0; i < 3; i++) {
      const w = s * (0.5 - i * 0.12), top = y - s * (0.75 + i * 0.32), bot = y - s * (0.25 + i * 0.3);
      g.fillStyle = cols[1]; g.beginPath(); g.moveTo(x - w, bot); g.lineTo(x, top); g.lineTo(x + w, bot); g.closePath(); g.fill();
      g.fillStyle = cols[0]; g.beginPath(); g.moveTo(x - w, bot); g.lineTo(x, top); g.lineTo(x - w * 0.1, bot); g.closePath(); g.fill();
      g.fillStyle = "#ffffff"; g.beginPath(); g.moveTo(x - w * 0.5, top + (bot - top) * 0.5); g.lineTo(x, top); g.lineTo(x + w * 0.5, top + (bot - top) * 0.5); g.quadraticCurveTo(x, top + (bot - top) * 0.3, x - w * 0.5, top + (bot - top) * 0.5); g.fill();
    }
    return;
  }
  // a round leafy tree: three blobs, the lit one on top
  g.fillStyle = cols[1]; g.beginPath(); g.arc(x - s * 0.22, y - s * 0.62, s * 0.3, 0, Math.PI * 2); g.arc(x + s * 0.24, y - s * 0.6, s * 0.32, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(x, y - s * 0.86, s * 0.38, 0, Math.PI * 2); g.fill();
  g.fillStyle = cols[0]; g.beginPath(); g.arc(x - s * 0.06, y - s * 0.92, s * 0.3, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(x - s * 0.26, y - s * 0.68, s * 0.2, 0, Math.PI * 2); g.fill();
  g.fillStyle = "rgba(255,255,255,0.18)"; g.beginPath(); g.arc(x - s * 0.14, y - s * 1.0, s * 0.13, 0, Math.PI * 2); g.fill();
}

function buildScene(li) {
  const land = LANDS[li] || LANDS[0], W = ZS.W, H = ZS.H, cv = mkCanvas(W, H), g = cv.getContext("2d"), rnd = seeded(li * 7 + 3);
  const sky = g.createLinearGradient(0, 0, 0, H * 0.75); sky.addColorStop(0, land.sky[0]); sky.addColorStop(1, land.sky[1]);
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  if (land.deco === "stars") { g.fillStyle = "#ffffff"; for (let i = 0; i < 90; i++) { g.globalAlpha = 0.3 + rnd() * 0.7; g.fillRect(rnd() * W, rnd() * 420, rnd() < 0.2 ? 2 : 1, rnd() < 0.2 ? 2 : 1); } g.globalAlpha = 1; }
  // the sun or the moon, with a soft glow
  const sx = 286, sy = 150, night = land.deco === "stars";
  const glow = g.createRadialGradient(sx, sy, 6, sx, sy, 110); glow.addColorStop(0, night ? "rgba(220,210,255,0.6)" : "rgba(255,250,210,0.85)"); glow.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = glow; g.fillRect(sx - 110, sy - 110, 220, 220);
  g.fillStyle = night ? "#f2ecff" : "#fffbe0"; g.beginPath(); g.arc(sx, sy, 24, 0, Math.PI * 2); g.fill();
  if (night) { g.fillStyle = land.sky[0]; g.globalAlpha = 0.85; g.beginPath(); g.arc(sx + 10, sy - 6, 20, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1; }
  // three rows of hills, each with trees standing on it
  for (let k = 0; k < 3; k++) {
    const base = 330 + k * 70, amp = 26 - k * 5, f = 0.012 + k * 0.004, ph = rnd() * 6;
    const yAt = (x) => base + Math.sin(x * f + ph) * amp + Math.sin(x * f * 2.3 + ph * 2) * amp * 0.35;
    g.fillStyle = land.hills[k]; g.beginPath(); g.moveTo(0, H);
    for (let x = 0; x <= W; x += 6) g.lineTo(x, yAt(x));
    g.lineTo(W, H); g.closePath(); g.fill();
    const n = k === 2 ? 0 : 4 + k * 2; // the front hill stays clear: it meets the board's bottom edge
    for (let i = 0; i < n; i++) { const x = (i + 0.2 + rnd() * 0.6) * (W / n), s = 30 + k * 12 + rnd() * 10; treeShape(g, land.deco, x, yAt(x) + 4, s, [mix(land.tree[0], land.hills[k], 0.35 - k * 0.15), mix(land.tree[1], land.hills[k], 0.35 - k * 0.15)], land.trunk); }
  }
  // the ground in front
  const gy = 492, gr = g.createLinearGradient(0, gy, 0, H); gr.addColorStop(0, land.ground[0]); gr.addColorStop(1, land.ground[1]);
  g.fillStyle = gr; g.beginPath(); g.moveTo(0, H); g.lineTo(0, gy + 8);
  for (let x = 0; x <= W; x += 8) g.lineTo(x, gy + Math.sin(x * 0.03) * 5);
  g.lineTo(W, H); g.closePath(); g.fill();
  g.fillStyle = "rgba(255,255,255,0.1)"; g.beginPath(); g.ellipse(W / 2, 540, 190, 40, 0, 0, Math.PI * 2); g.fill();
  for (let i = 0; i < 46; i++) { // small things on the ground
    const x = rnd() * W, y = gy + 14 + rnd() * (H - gy - 18), q = rnd();
    if (land.deco === "glade") { if (q < 0.5) { g.strokeStyle = mix(land.ground[0], "#ffffff", 0.25); g.lineWidth = 1.5; g.beginPath(); g.moveTo(x - 3, y); g.lineTo(x - 4, y - 6); g.moveTo(x, y); g.lineTo(x, y - 8); g.moveTo(x + 3, y); g.lineTo(x + 5, y - 6); g.stroke(); } else { g.fillStyle = q < 0.7 ? "#ffffff" : q < 0.85 ? "#ffd23f" : "#ff8fb0"; for (let a = 0; a < 5; a++) { g.beginPath(); g.arc(x + Math.cos(a * 1.257) * 2.6, y + Math.sin(a * 1.257) * 2.6, 1.8, 0, Math.PI * 2); g.fill(); } g.fillStyle = "#f09a10"; g.beginPath(); g.arc(x, y, 1.4, 0, Math.PI * 2); g.fill(); } }
    else if (land.deco === "autumn") { g.fillStyle = q < 0.4 ? "#e2572a" : q < 0.7 ? "#ffb52e" : "#a8341c"; g.beginPath(); g.ellipse(x, y, 4, 2.2, rnd() * 3, 0, Math.PI * 2); g.fill(); if (q > 0.9) { g.fillStyle = "#f6e2b0"; g.fillRect(x - 1.5, y - 7, 3, 6); g.fillStyle = "#d8362c"; g.beginPath(); g.arc(x, y - 7, 5, Math.PI, 0); g.fill(); } }
    else if (land.deco === "snow") { g.fillStyle = "rgba(255,255,255,0.8)"; g.beginPath(); g.ellipse(x, y, 7 + q * 8, 3, 0, 0, Math.PI * 2); g.fill(); }
    else { g.fillStyle = q < 0.5 ? "#7fe0e8" : "#e2b4ff"; g.globalAlpha = 0.8; g.beginPath(); g.moveTo(x, y - 7 - q * 5); g.lineTo(x + 3, y); g.lineTo(x - 3, y); g.closePath(); g.fill(); g.globalAlpha = 1; }
  }
  // bushes in the bottom corners
  for (const [bx, s] of [[18, 26], [52, 18], [W - 20, 28], [W - 58, 17]]) {
    g.fillStyle = mix(land.tree[1], "#000000", 0.15); g.beginPath(); g.arc(bx, H - 2, s, 0, Math.PI * 2); g.fill();
    g.fillStyle = land.tree[1]; g.beginPath(); g.arc(bx - 3, H - 6, s * 0.8, 0, Math.PI * 2); g.fill();
    g.fillStyle = land.tree[0]; g.beginPath(); g.arc(bx - 6, H - 11, s * 0.5, 0, Math.PI * 2); g.fill();
  }
  // a soft dark edge all round, so the board and the bars stand out
  const vg = g.createRadialGradient(W / 2, H / 2, 180, W / 2, H / 2, 420); vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,10,0.35)");
  g.fillStyle = vg; g.fillRect(0, 0, W, H);
  return cv;
}

function sceneFor(li) {
  if (SCENE.land === li) return;
  SCENE.land = li; SCENE.motes.length = 0;
  for (let i = 0; i < 26; i++) SCENE.motes.push({ x: Math.random() * ZS.W, y: Math.random() * ZS.H, s: Math.random(), ph: Math.random() * 6 });
}
function drawScene(ctx, li, dim) {
  li = clamp(li | 0, 0, LANDS.length - 1); sceneFor(li);
  const land = LANDS[li], t = ZS.t, dt = ZS.dt || 0.016;
  ctx.drawImage(SCENE.cache[li] || (SCENE.cache[li] = buildScene(li)), 0, 0);
  // clouds drift across the sky
  ctx.fillStyle = land.deco === "stars" ? "rgba(160,140,220,0.18)" : "rgba(255,255,255,0.5)";
  for (let i = 0; i < 4; i++) {
    const x = ((t * (5 + i * 2) + i * 130) % (ZS.W + 160)) - 80, y = 130 + i * 52;
    ctx.beginPath(); ctx.ellipse(x, y, 34, 10, 0, 0, Math.PI * 2); ctx.ellipse(x + 20, y - 7, 22, 10, 0, 0, Math.PI * 2); ctx.ellipse(x - 22, y - 4, 18, 8, 0, 0, Math.PI * 2); ctx.fill();
  }
  if (dim) { ctx.fillStyle = "rgba(8,6,20," + dim + ")"; ctx.fillRect(0, 0, ZS.W, ZS.H); }
  drawMotes(ctx, land);
}
// the small things in the air of a land: pollen, falling leaves, snow, twinkling stars (the map uses them too)
function drawMotes(ctx, land) {
  const t = ZS.t, dt = ZS.dt || 0.016;
  if (!SCENE.motes.length) for (let i = 0; i < 26; i++) SCENE.motes.push({ x: Math.random() * ZS.W, y: Math.random() * ZS.H, s: Math.random(), ph: Math.random() * 6 });
  for (const m of SCENE.motes) {
    if (land.deco === "glade") { m.y -= (6 + m.s * 8) * dt; m.x += Math.sin(t + m.ph) * 8 * dt; ctx.fillStyle = "rgba(255,250,190," + (0.35 + 0.3 * Math.sin(t * 2 + m.ph)).toFixed(3) + ")"; ctx.beginPath(); ctx.arc(m.x, m.y, 1.2 + m.s * 1.4, 0, Math.PI * 2); ctx.fill(); }
    else if (land.deco === "autumn") { m.y += (22 + m.s * 26) * dt; m.x += Math.sin(t * 1.5 + m.ph) * 26 * dt; ctx.save(); ctx.translate(m.x, m.y); ctx.rotate(t * 2 + m.ph); ctx.fillStyle = m.s < 0.5 ? "#e2572a" : "#ffb52e"; ctx.beginPath(); ctx.ellipse(0, 0, 4, 2, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
    else if (land.deco === "snow") { m.y += (26 + m.s * 30) * dt; m.x += Math.sin(t + m.ph) * 14 * dt; ctx.fillStyle = "rgba(255,255,255,0.85)"; ctx.beginPath(); ctx.arc(m.x, m.y, 1 + m.s * 1.6, 0, Math.PI * 2); ctx.fill(); }
    else { const a = 0.5 + 0.5 * Math.sin(t * (1.5 + m.s * 2) + m.ph); ctx.globalAlpha = a; ctx.fillStyle = "#ffffff"; starPath(ctx, m.x, m.y * 0.7, 1.5 + m.s * 3, 0.8, 4, 0); ctx.fill(); ctx.globalAlpha = 1; }
    if (m.y < -8) { m.y = ZS.H + 6; m.x = Math.random() * ZS.W; } else if (m.y > ZS.H + 8) { m.y = -6; m.x = Math.random() * ZS.W; }
    if (m.x < -10) m.x = ZS.W + 8; else if (m.x > ZS.W + 10) m.x = -8;
  }
}
