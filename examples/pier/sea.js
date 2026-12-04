// sea.js: the scenery, drawn in world space (water line = y 0): sky, sun, clouds, gulls, the willow and pier, the water,
// light rays, rock ledges, the sandy floor with swaying seaweed, drifting specks, and the dark of the deep.
let clouds, gulls, ledges, floorBits, farBits, snow, waterGrad = null, raysT = 0;
const TILE = 48; // kit terrain tiles (64 px) drawn at 0.75

function seaInit() {
  clouds = [0, 1, 2, 3].map((i) => ({ x: i * 110 + ZS.rand(0, 60), y: ZS.rand(-128, -84), s: ZS.rand(0.7, 1.2), v: ZS.rand(4, 9) }));
  gulls = [0, 1].map(() => ({ x: ZS.rand(0, 360), y: ZS.rand(-120, -70), v: ZS.rand(14, 24), ph: ZS.rand(0, 6) }));
  // Rock ledges that jut out of the side walls on the way down, each with seaweed on top.
  ledges = [{ side: 1, y: 560 }, { side: -1, y: 900 }, { side: 1, y: 1250 }, { side: -1, y: 1590 }].map((l, i) => ({
    ...l, top: ["a", "b", "c", "d"].map((k) => `fish/terrain_dirt_top_${k}.png`)[i],
    weeds: [0, 1].map((j) => ({ art: ZS.pick(["fish/seaweed_green_a.png", "fish/seaweed_green_c.png", "fish/seaweed_pink_b.png", "fish/seaweed_orange_b.png", "fish/seaweed_grass_b.png"]), dx: 28 + j * 44, s: ZS.rand(0.6, 0.85), ph: ZS.rand(0, 6) })),
    rock: ZS.pick(["fish/rock_a.png", "fish/rock_b.png"]),
  }));
  // The sea floor: rocks and seaweed (sorted so the nearer, lower ones draw last).
  const weeds = ["fish/seaweed_green_a.png", "fish/seaweed_green_b.png", "fish/seaweed_green_c.png", "fish/seaweed_green_d.png", "fish/seaweed_pink_a.png", "fish/seaweed_pink_c.png",
    "fish/seaweed_orange_a.png", "fish/seaweed_orange_b.png", "fish/seaweed_grass_a.png", "fish/seaweed_grass_b.png"];
  floorBits = [];
  for (let x = 10; x < 360; x += ZS.rand(26, 44)) floorBits.push({ art: ZS.pick(weeds), x, y: SEA_FLOOR + ZS.rand(8, 22), s: ZS.rand(0.7, 1.1), ph: ZS.rand(0, 6), sway: true });
  for (const x of [40, 150, 290]) floorBits.push({ art: ZS.pick(["fish/rock_a.png", "fish/rock_b.png"]), x: x + ZS.rand(-20, 20), y: SEA_FLOOR + 20, s: ZS.rand(0.8, 1.15), sway: false });
  floorBits.sort((a, b) => a.y - b.y);
  // Pale silhouettes behind the floor (they move slower than the camera: depth).
  farBits = [];
  for (let x = 0; x < 380; x += ZS.rand(30, 56)) farBits.push({ art: ZS.pick(["fish/background_seaweed_a.png", "fish/background_seaweed_c.png", "fish/background_seaweed_f.png", "fish/background_seaweed_g.png", "fish/background_rock_a.png", "fish/background_rock_b.png"]), x, s: ZS.rand(0.8, 1.3) });
  // Specks drifting in the water.
  snow = Array.from({ length: 46 }, () => ({ x: ZS.rand(0, 360), y: ZS.rand(0, 640), v: ZS.rand(4, 12), r: ZS.rand(0.6, 1.6) }));
}

function seaUpdate(dt) {
  raysT += dt;
  for (const c of clouds) { c.x += c.v * dt; if (c.x > 420) c.x = -80; }
  for (const g of gulls) { g.x += g.v * dt; if (g.x > 400) { g.x = -40; g.y = ZS.rand(-120, -70); } }
  for (const s of snow) { s.y += s.v * dt; s.x += Math.sin(raysT * 0.7 + s.y * 0.02) * 3 * dt; if (s.y > 640) s.y -= 640; }
}

// ---------- above the water ----------
function drawSky(ctx, dayP, t) {
  if (camY > SURF_Y + 20) return;
  const top = keyed(SKY_KEYS, dayP, 1), hor = keyed(SKY_KEYS, dayP, 2);
  const g = ctx.createLinearGradient(0, -SURF_Y, 0, 0);
  g.addColorStop(0, rgba(top)); g.addColorStop(1, rgba(hor));
  ctx.fillStyle = g; ctx.fillRect(-10, -SURF_Y - 20, ZS.W + 20, SURF_Y + 30);
  // The sun crosses the sky with the day (it is the clock).
  const sx = 24 + dayP * (ZS.W - 48), sy = -24 - Math.sin(dayP * Math.PI) * 84;
  const sunCol = mixRGB([255, 236, 150], [255, 120, 70], Math.max(0, (dayP - 0.7) / 0.3));
  const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, 46);
  glow.addColorStop(0, rgba(sunCol, 0.55)); glow.addColorStop(1, rgba(sunCol, 0));
  ctx.fillStyle = glow; ctx.fillRect(sx - 46, sy - 46, 92, 92);
  ctx.fillStyle = rgba(sunCol); ctx.beginPath(); ctx.arc(sx, sy, 12 + Math.sin(t * 2) * 0.6, 0, Math.PI * 2); ctx.fill();
  // Clouds and gulls.
  const cloudCol = mixRGB([255, 255, 255], [255, 196, 176], Math.max(0, (dayP - 0.72) / 0.28));
  for (const c of clouds) {
    ctx.fillStyle = rgba(cloudCol, 0.88);
    for (const [dx, dy, r] of [[0, 0, 12], [13, -5, 14], [27, 0, 11], [12, 4, 11]]) { ctx.beginPath(); ctx.arc(c.x + dx * c.s, c.y + dy * c.s, r * c.s, 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.strokeStyle = "rgba(40,50,70,.75)"; ctx.lineWidth = 1.5;
  for (const g2 of gulls) {
    const f = Math.sin(t * 7 + g2.ph) * 4;
    ctx.beginPath(); ctx.moveTo(g2.x - 7, g2.y - f); ctx.quadraticCurveTo(g2.x - 3, g2.y - 4, g2.x, g2.y); ctx.quadraticCurveTo(g2.x + 3, g2.y - 4, g2.x + 7, g2.y - f); ctx.stroke();
  }
  // Far hills, hazy in the sky's colour.
  for (const [k, base, amp, col] of [[0.021, -12, 14, 0.55], [0.034, -4, 8, 0.75]]) {
    ctx.fillStyle = rgba(mixRGB(hor, [60, 112, 104], col));
    ctx.beginPath(); ctx.moveTo(-10, 4);
    for (let x = -10; x <= ZS.W + 10; x += 10) ctx.lineTo(x, base - Math.abs(Math.sin(x * k + base)) * amp - Math.sin(x * k * 2.3) * 3);
    ctx.lineTo(ZS.W + 10, 4); ctx.closePath(); ctx.fill();
  }
}

// The grassy bank, the willow and the wooden pier at the left.
function drawShore(ctx, t) {
  if (camY > SURF_Y + 20) return;
  ctx.fillStyle = "#7a5634"; ctx.beginPath(); ctx.moveTo(-10, 6); ctx.lineTo(-10, -22); ctx.lineTo(46, -20); ctx.quadraticCurveTo(70, -14, 84, 6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#5fae4e"; ctx.beginPath(); ctx.moveTo(-10, -18); ctx.lineTo(-10, -26); ctx.quadraticCurveTo(30, -30, 56, -20); ctx.quadraticCurveTo(40, -17, -10, -18); ctx.fill();
  // Willow trunk and crown.
  ctx.strokeStyle = "#5a3d24"; ctx.lineWidth = 7; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(24, -22); ctx.quadraticCurveTo(18, -60, 30, -94); ctx.stroke();
  ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(27, -70); ctx.quadraticCurveTo(44, -86, 58, -90); ctx.stroke();
  for (const [x, y, rx, ry, c] of [[30, -102, 30, 14, "#3f7f3a"], [52, -94, 22, 11, "#4b8f43"], [14, -94, 18, 10, "#4b8f43"], [36, -110, 18, 9, "#5aa04e"]]) {
    ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Drooping strands that sway in the breeze.
  ctx.lineWidth = 2;
  for (let i = 0; i < 16; i++) {
    const x0 = 2 + i * 4.4, y0 = -98 + Math.abs(i - 7.5) * 1.6, len = 46 + ((i * 37) % 22), sw = Math.sin(t * 1.3 + i * 0.7) * 5;
    ctx.strokeStyle = i % 2 ? "#4f9a45" : "#6bb85a";
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(x0 + sw * 0.4, y0 + len * 0.5, x0 + sw, y0 + len); ctx.stroke();
  }
  ctx.lineCap = "butt";
  // Pier posts (the part above water) and deck.
  ctx.fillStyle = "#6b4a2c";
  for (const x of [56, 92, 128]) ctx.fillRect(x - 3, -14, 6, 16);
  ctx.fillStyle = "#a07447"; ctx.fillRect(36, -18, 100, 6);
  ctx.fillStyle = "#c8955d"; ctx.fillRect(36, -18, 100, 2);
  ctx.strokeStyle = "rgba(60,36,18,.6)"; ctx.lineWidth = 1;
  for (let x = 46; x < 136; x += 10) { ctx.beginPath(); ctx.moveTo(x, -18); ctx.lineTo(x, -12); ctx.stroke(); }
  // A little lantern post at the end of the pier.
  ctx.fillStyle = "#4a3320"; ctx.fillRect(131, -40, 3, 22);
  const lamp = Math.max(0, (dayProgress() - 0.75) / 0.25);
  ctx.fillStyle = `rgba(255,214,120,${0.35 + lamp * 0.65})`; ctx.fillRect(128, -46, 9, 8);
  if (lamp > 0) { const g = ctx.createRadialGradient(132, -42, 2, 132, -42, 26); g.addColorStop(0, `rgba(255,210,120,${lamp * 0.5})`); g.addColorStop(1, "rgba(255,210,120,0)"); ctx.fillStyle = g; ctx.fillRect(104, -70, 56, 56); }
}

// ---------- the water ----------
function drawWater(ctx, t) {
  if (!waterGrad) {
    waterGrad = ctx.createLinearGradient(0, 0, 0, SEA_FLOOR + 60);
    for (const [d, c] of WATER_STOPS) waterGrad.addColorStop(Math.min(1, d / (SEA_FLOOR + 60)), rgba(c));
  }
  const bottom = camY + ZS.H - SURF_Y + 20;
  ctx.fillStyle = waterGrad;
  ctx.beginPath(); ctx.moveTo(-10, wave(-10, t));
  for (let x = 0; x <= ZS.W + 10; x += 12) ctx.lineTo(x, wave(x, t));
  ctx.lineTo(ZS.W + 10, bottom); ctx.lineTo(-10, bottom); ctx.closePath(); ctx.fill();
  // Under-water part of the pier posts, tinted by the water.
  ctx.fillStyle = "rgba(60,80,70,.45)";
  for (const x of [56, 92, 128]) ctx.fillRect(x - 3, 2, 6, 40);
  // Light rays from the surface, swaying.
  if (camY < 700) {
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 5; i++) {
      const x = 30 + i * 74 + Math.sin(raysT * 0.35 + i * 1.7) * 20, w0 = 14 + (i % 3) * 8, w1 = 60 + (i % 2) * 40, len = 420 + (i % 3) * 90;
      const g = ctx.createLinearGradient(0, 0, 0, len);
      const a = 0.09 + Math.sin(raysT * 0.8 + i) * 0.03;
      g.addColorStop(0, `rgba(255,255,230,${a})`); g.addColorStop(1, "rgba(255,255,230,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - w0 / 2, 0); ctx.lineTo(x + w0 / 2, 0); ctx.lineTo(x + w1 / 2 + 50, len); ctx.lineTo(x - w1 / 2 + 50, len); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
}

function drawLedges(ctx, t) {
  for (const l of ledges) {
    if (l.y < camY - SURF_Y - 120 || l.y > camY + ZS.H) continue;
    const x0 = l.side > 0 ? ZS.W - TILE * 2.5 : -TILE * 0.5;
    // A stepped outcrop: 3 tiles on top, 2 under them, 1 against the wall.
    for (let i = 0; i < 3; i++) ZS.sprite(l.top, x0 + i * TILE, l.y, { w: TILE, h: TILE, anchor: "topleft" });
    for (let i = 0; i < 2; i++) ZS.sprite("fish/terrain_dirt_b.png", l.side > 0 ? x0 + TILE * (i + 1) : x0 + TILE * i, l.y + TILE - 1, { w: TILE, h: TILE, anchor: "topleft" });
    ZS.sprite("fish/terrain_dirt_c.png", l.side > 0 ? x0 + TILE * 2 : x0, l.y + TILE * 2 - 2, { w: TILE, h: TILE, anchor: "topleft" });
    const edge = l.side > 0 ? x0 : x0 + TILE * 3;
    ZS.sprite(l.rock, edge + l.side * 34, l.y + 10, { anchor: "feet", scale: 0.55 });
    for (const w of l.weeds) ZS.sprite(w.art, edge + l.side * w.dx, l.y + 12, { anchor: "feet", scale: w.s, rot: Math.sin(t * 1.4 + w.ph) * 0.12 });
  }
}

function drawFloor(ctx, t) {
  if (camY < SEA_FLOOR - ZS.H) return;
  // Pale far silhouettes, slower than the camera.
  const par = (camY - (SEA_FLOOR - 400)) * 0.18;
  ctx.save(); ctx.globalAlpha = 0.28;
  for (let x = 0; x < ZS.W; x += TILE) ZS.sprite("fish/background_terrain_top.png", x, SEA_FLOOR - 34 + par, { w: TILE, h: TILE, anchor: "topleft" });
  for (const b of farBits) ZS.sprite(b.art, b.x, SEA_FLOOR - 28 + par, { anchor: "feet", scale: b.s });
  ctx.restore();
  // Sand: a wavy top row, then plain rows (some with shells and starfish).
  const tops = ["a", "b", "c", "d", "e", "f", "g", "h"], fill = ["a", "b", "a", "c", "b", "a", "d", "b"];
  for (let i = 0; i < 8; i++) {
    ZS.sprite(`fish/terrain_sand_top_${tops[i]}.png`, i * TILE, SEA_FLOOR, { w: TILE, h: TILE, anchor: "topleft" });
    for (let r = 1; r < 4; r++) ZS.sprite(`fish/terrain_sand_${fill[(i + r * 3) % 8]}.png`, i * TILE, SEA_FLOOR + r * TILE - r, { w: TILE, h: TILE, anchor: "topleft" });
  }
  for (const b of floorBits) ZS.sprite(b.art, b.x, b.y, { anchor: "feet", scale: b.s, rot: b.sway ? Math.sin(t * 1.3 + b.ph) * 0.13 : 0 });
}

// Specks in the water, moving with the camera a little slower (depth).
function drawSnow(ctx) {
  ctx.fillStyle = "rgba(220,240,255,.35)";
  const top = Math.max(camY - SURF_Y, 6), span = ZS.H;
  for (const s of snow) {
    let y = ((s.y - camY * 0.65) % span + span) % span + camY - SURF_Y;
    if (y < top) continue;
    ctx.fillRect(s.x, y, s.r, s.r);
  }
}

// The deep gets dark, except around the hook's little light.
function drawDark(ctx, hx, hy) {
  const mid = camY + (ZS.H - SURF_Y) / 2, a = ZS.clamp((mid - 420) / 1300, 0, 0.66);
  if (a <= 0.01) return;
  const top = Math.max(0, camY - SURF_Y), bottom = camY + ZS.H;
  const g = ctx.createRadialGradient(hx, hy, 24, hx, hy, 230);
  g.addColorStop(0, "rgba(2,6,22,0)"); g.addColorStop(1, `rgba(2,6,22,${a})`);
  ctx.fillStyle = g; ctx.fillRect(-10, top, ZS.W + 20, bottom - top);
}

// The bright line along the water's surface (drawn after the boat so it sits in the water).
function drawSurface(ctx, t) {
  if (camY > SURF_Y + 20) return;
  ctx.strokeStyle = "rgba(255,255,255,.75)"; ctx.lineWidth = 2;
  ctx.beginPath(); for (let x = -10; x <= ZS.W + 10; x += 8) x < -5 ? ctx.moveTo(x, wave(x, t)) : ctx.lineTo(x, wave(x, t)); ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,.22)"; ctx.lineWidth = 1;
  ctx.beginPath(); for (let x = -10; x <= ZS.W + 10; x += 8) x < -5 ? ctx.moveTo(x, wave(x + 30, t * 0.8) + 7) : ctx.lineTo(x, wave(x + 30, t * 0.8) + 7); ctx.stroke();
}
