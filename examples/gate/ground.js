// ground.js: paints a map. The ground and the road are laid once from the td kit's tiles into a kept picture
// (the road's soft edges and bends are picked by looking at each square's neighbours), with spots, soft light and
// tree shadows on top. Each frame then adds what moves: the pads, the swaying trees, the gate and the arrows that
// show where the next wave comes from.

const SCENE = { key: "", decor: [], pic: {}, gateShake: 0, gateFlash: 0 };

// a small random-number maker with a seed, so a map's scenery is the same every time
function seeded(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// Which tile, and which quarter of it, shows in one quarter of a square beside the road. v, h: is the square
// above/below and left/right road? d: the diagonal one. v2, h2: the squares on the two opposite sides.
function quarterTile(top, left, v, h, d, v2, h2) {
  const inner = (vTop, hLeft) => "inner_" + (vTop ? "s" : "n") + (hLeft ? "e" : "w");
  if (v && h) return inner(top, left);
  if (v) return h2 ? inner(top, !left) : top ? "s" : "n";
  if (h) return v2 ? inner(!top, left) : left ? "e" : "w";
  if (d) return (top ? "s" : "n") + (left ? "e" : "w");
  return v2 && h2 ? inner(!top, !left) : "";
}

// The scenery of a map: where each tree, bush and rock stands. Nothing lands on the road, a pad or the gate.
function makeDecor(m) {
  const rnd = seeded(m.seed * 7919), list = [], sizes = { tree_big: [0.5, 0.64, 15], tree_round: [0.46, 0.58, 13], bush_small: [0.5, 0.75, 6], plant_leaves: [0.4, 0.55, 5], plant_star: [0.4, 0.55, 6], rock_1: [0.45, 0.7, 7], rock_2: [0.45, 0.7, 8], rock_3: [0.45, 0.7, 7] };
  for (const art of Object.keys(m.decor)) for (let n = 0; n < m.decor[art]; n++) {
    const z = sizes[art] || [0.5, 0.6, 8];
    for (let tries = 0; tries < 60; tries++) {
      const x = 6 + rnd() * (W - 12), y = 6 + rnd() * (H - 12), s = lerp(z[0], z[1], rnd()), r = z[2] * s / 0.5;
      if (roadDist(m, x, y) < 26 + r) continue;
      if (m.pad.some((p) => Math.hypot(p.x - x, p.y - y) < 20 + r)) continue;
      if (x > m.gate.x - 30 && Math.abs(y - m.gate.y) < 52) continue;
      if (list.some((o) => Math.hypot(o.x - x, o.y - y) < (o.r + r) * 0.8)) continue;
      list.push({ art, x, y, s, r, rot: art.startsWith("tree") ? 0 : rnd() * TAU, ph: rnd() * TAU, tree: art.startsWith("tree") });
      break;
    }
  }
  return list.sort((a, b) => a.y - b.y);
}

// The kept picture of a map's ground (640 x 360). Returns null until the tiles have loaded.
function groundPic(mi) {
  if (SCENE.pic[mi]) return SCENE.pic[mi];
  const m = MAPS[mi], pre = "td/" + m.road + "_on_" + m.ground + "_";
  const parts = ["c", "n", "s", "e", "w", "nw", "ne", "sw", "se", "inner_nw", "inner_ne", "inner_sw", "inner_se"];
  const need = [("td/" + m.ground + ".png")].concat(parts.map((p) => pre + p + ".png"), m.spots.map((s) => "td/" + s + "_on_" + m.ground + "_dot.png"));
  for (const p of need) if (!kitReady(p)) return null;
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d"), rnd = seeded(m.seed), half = TILE / 2;
  const R = (cc, rr2) => isRoad(m, cc, rr2), padAt = (cc, rr2) => m.pad.some((p) => p.c === cc && p.r === rr2);
  for (let r = -1; r <= ROWS; r++) for (let cc = 0; cc < COLS; cc++) {
    const x = cc * TILE, y = OY + r * TILE;
    if (R(cc, r)) { g.drawImage(ZS.img(pre + "c.png"), x, y, TILE, TILE); continue; }
    let near = false;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (R(cc + i, r + j)) near = true;
    if (!near) { // open ground: plain, and now and then a spot of another ground
      const spot = !padAt(cc, r) && rnd() < 0.085 ? m.spots[(rnd() * m.spots.length) | 0] : null;
      g.drawImage(ZS.img(spot ? "td/" + spot + "_on_" + m.ground + "_dot.png" : "td/" + m.ground + ".png"), x, y, TILE, TILE);
      continue;
    }
    for (let qy = 0; qy < 2; qy++) for (let qx = 0; qx < 2; qx++) {
      const top = qy === 0, left = qx === 0, dv = top ? -1 : 1, dh = left ? -1 : 1;
      const part = quarterTile(top, left, R(cc, r + dv), R(cc + dh, r), R(cc + dh, r + dv), R(cc, r - dv), R(cc - dh, r));
      g.drawImage(ZS.img(part ? pre + part + ".png" : "td/" + m.ground + ".png"), qx * 32, qy * 32, 32, 32, x + qx * half, y + qy * half, half, half);
    }
  }
  // soft light and dark patches so the ground is not one flat colour
  for (let i = 0; i < 26; i++) {
    const x = rnd() * W, y = rnd() * H, r = 40 + rnd() * 70, lightUp = rnd() < 0.5;
    const gr = g.createRadialGradient(x, y, 2, x, y, r);
    gr.addColorStop(0, lightUp ? "rgba(255,255,220,0.09)" : "rgba(0,30,40,0.09)"); gr.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // the yard behind the gate: a slab of concrete to the map's edge
  const gt = m.gate;
  g.fillStyle = "rgba(0,0,0,0.2)"; rr(g, gt.x - 6, gt.y - 40, W - gt.x + 20, 86, 8); g.fill();
  g.fillStyle = "#6f8489"; rr(g, gt.x - 8, gt.y - 43, W - gt.x + 20, 86, 8); g.fill();
  g.fillStyle = "#93a6ab"; rr(g, gt.x - 6, gt.y - 41, W - gt.x + 20, 80, 7); g.fill();
  g.strokeStyle = "rgba(60,80,86,0.35)"; g.lineWidth = 1;
  for (let yy = gt.y - 28; yy < gt.y + 36; yy += 14) { g.beginPath(); g.moveTo(gt.x - 2, yy + 0.5); g.lineTo(W, yy + 0.5); g.stroke(); }
  // the wall the gate sits in, and the command bunker behind it
  g.fillStyle = "#4d5f66"; g.fillRect(gt.x - 5, gt.y - 43, 10, 86);
  g.fillStyle = "#b9c8cc"; for (let yy = gt.y - 41; yy < gt.y + 40; yy += 9) g.fillRect(gt.x - 4, yy, 8, 6);
  g.fillStyle = "rgba(0,0,0,0.22)"; rr(g, gt.x + 13, gt.y - 10, 20, 26, 4); g.fill();
  g.fillStyle = "#4a6b52"; rr(g, gt.x + 11, gt.y - 13, 20, 26, 4); g.fill();
  g.fillStyle = "#6f9478"; rr(g, gt.x + 13, gt.y - 11, 16, 22, 3); g.fill();
  g.fillStyle = "#3d5a45"; g.fillRect(gt.x + 15, gt.y - 3, 12, 2); g.fillRect(gt.x + 15, gt.y + 2, 12, 2);
  // shadows of the scenery
  SCENE.decorOf = SCENE.decorOf || {}; SCENE.decorOf[mi] = makeDecor(m);
  for (const d of SCENE.decorOf[mi]) { g.fillStyle = d.tree ? "rgba(0,40,20,0.3)" : "rgba(0,0,0,0.2)"; g.beginPath(); g.ellipse(d.x + d.r * 0.35, d.y + d.r * 0.45, d.r * 1.05, d.r * 0.95, 0, 0, TAU); g.fill(); }
  // a soft dark edge all round
  const vg = g.createRadialGradient(W / 2, H / 2, H * 0.55, W / 2, H / 2, W * 0.62);
  vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,10,20,0.3)");
  g.fillStyle = vg; g.fillRect(0, 0, W, H);
  SCENE.pic[mi] = c;
  return c;
}

const GROUND_COL = { grass: "#2ecc71", sand: "#ecdcb9", stone: "#8ba5a7", dirt: "#bb8044" };
function drawGround(ctx, mi) {
  const pic = groundPic(mi);
  if (pic) ctx.drawImage(pic, 0, 0);
  else { ctx.fillStyle = GROUND_COL[MAPS[mi].ground] || "#2ecc71"; ctx.fillRect(0, 0, W, H); }
}
// an empty pad: a marked plate that glows a little so it reads as "build here"
function drawPad(ctx, p, lit) {
  const t = ZS.t, a = 0.5 + 0.12 * Math.sin(t * 2.4 + p.i);
  ctx.fillStyle = "rgba(30,40,45,0.34)"; rr(ctx, p.x - 13, p.y - 13, 26, 26, 5); ctx.fill();
  ctx.strokeStyle = "rgba(30,40,45,0.45)"; ctx.lineWidth = 3.5; rr(ctx, p.x - 12.5, p.y - 12.5, 25, 25, 5); ctx.stroke();
  ctx.strokeStyle = lit ? "rgba(255,210,63,0.95)" : "rgba(255,255,255," + a.toFixed(3) + ")"; ctx.lineWidth = lit ? 2 : 1.5;
  rr(ctx, p.x - 12.5, p.y - 12.5, 25, 25, 5); ctx.stroke();
  ctx.fillStyle = lit ? "rgba(255,210,63,0.95)" : "rgba(255,255,255," + (a * 0.9).toFixed(3) + ")";
  ctx.fillRect(p.x - 4.5, p.y - 1, 9, 2); ctx.fillRect(p.x - 1, p.y - 4.5, 2, 9);
}
function drawDecor(ctx, mi) {
  const list = (SCENE.decorOf && SCENE.decorOf[mi]) || [], t = ZS.t;
  for (const d of list) {
    const sway = d.tree ? Math.sin(t * 1.3 + d.ph) : 0;
    ZS.sprite("td/" + d.art + ".png", d.x + sway * 0.6, d.y, { scale: d.s * (1 + sway * 0.012), rot: d.tree ? sway * 0.03 : d.rot });
  }
}
// The gate at the road's end: two pillars, a striped door between them, a flag. It jolts and glows red when hit.
function drawGate(ctx, m, lives, livesMax) {
  const g = m.gate, t = ZS.t, sh = SCENE.gateShake, ox = sh > 0 ? Math.sin(t * 70) * sh * 3 : 0, x = g.x + ox, y = g.y;
  ctx.fillStyle = "rgba(0,0,0,0.25)"; ctx.fillRect(x - 3, y - 24, 12, 52);
  ctx.fillStyle = "#39424e"; ctx.fillRect(x - 6, y - 26, 12, 52);
  ctx.save(); ctx.beginPath(); ctx.rect(x - 5, y - 25, 10, 50); ctx.clip();
  ctx.fillStyle = "#ffc93d"; ctx.fillRect(x - 5, y - 25, 10, 50);
  ctx.fillStyle = "#2b2f36";
  for (let i = -3; i < 6; i++) { ctx.beginPath(); ctx.moveTo(x - 5, y - 25 + i * 12); ctx.lineTo(x + 5, y - 31 + i * 12); ctx.lineTo(x + 5, y - 25 + i * 12); ctx.lineTo(x - 5, y - 19 + i * 12); ctx.closePath(); ctx.fill(); }
  ctx.restore();
  if (SCENE.gateFlash > 0) { ctx.fillStyle = "rgba(255,60,40," + Math.min(0.7, SCENE.gateFlash * 2).toFixed(3) + ")"; ctx.fillRect(x - 6, y - 26, 12, 52); }
  for (const dy of [-34, 34]) {
    ctx.fillStyle = "rgba(0,0,0,0.25)"; rr(ctx, x - 11, y + dy - 9, 26, 24, 4); ctx.fill();
    if (!ZS.sprite("td/tower_base_square.png", x, y + dy, { scale: 0.54 })) { ctx.fillStyle = "#93a6ab"; ctx.fillRect(x - 12, y + dy - 12, 24, 24); }
  }
  // the bunker's light blinks, faster when the gate is nearly lost
  const low = lives / livesMax <= 0.35, blink = Math.sin(t * (low ? 12 : 3)) > 0;
  ctx.fillStyle = blink ? (low ? "#ff5a48" : "#8be36b") : "#2c3a30"; ctx.beginPath(); ctx.arc(g.x + 21, y - 8, 2.2, 0, TAU); ctx.fill();
  if (blink) { ctx.fillStyle = low ? "rgba(255,90,72,0.25)" : "rgba(139,227,107,0.22)"; ctx.beginPath(); ctx.arc(g.x + 21, y - 8, 5, 0, TAU); ctx.fill(); }
  // the flag on the upper pillar
  const fx = x, fy = y - 34;
  ctx.strokeStyle = "#3a2a1a"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(fx, fy + 2); ctx.lineTo(fx, fy - 20); ctx.stroke();
  ctx.fillStyle = lives / livesMax > 0.35 ? "#e84d3d" : "#ff9a3d"; ctx.beginPath(); ctx.moveTo(fx, fy - 20);
  for (let i = 0; i <= 6; i++) ctx.lineTo(fx + i * 2.6, fy - 20 + Math.sin(t * 5 + i * 0.9) * 1.6 * (i / 6));
  for (let i = 6; i >= 0; i--) ctx.lineTo(fx + i * 2.6, fy - 11 + Math.sin(t * 5 + i * 0.9) * 1.6 * (i / 6));
  ctx.closePath(); ctx.fill();
}
// arrows running along the first squares of a lane: "they come from here"
function drawEntry(ctx, lane, strength) {
  if (strength <= 0) return;
  const p = { x: 0, y: 0, ang: 0, nx: 0, ny: 0 }, t = ZS.t;
  for (let i = 0; i < 4; i++) {
    const d = 40 + ((t * 30 + i * 22) % 88);
    lanePos(lane, d, p);
    const a = strength * (1 - Math.abs(((t * 30 + i * 22) % 88) / 88 - 0.5) * 2);
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.ang); ctx.globalAlpha = clamp(a, 0, 1);
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3; ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.beginPath(); ctx.moveTo(-4, -7); ctx.lineTo(3, 0); ctx.lineTo(-4, 7); ctx.stroke();
    ctx.restore();
  }
}
