// life.js: the sea's life in world space: fish (each kind at its own depth), passing shoals, jellyfish (they sting the line)
// and junk (it takes a place on the line and pays nothing). Spawning, swimming, hit tests and drawing.
let fishes, jellies, junks, respawns;

function lifeInit() {
  fishes = []; jellies = []; junks = []; respawns = [];
  for (const k of FISH_KINDS) for (let i = 0; i < k.count; i++) fishes.push(makeFish(k, ZS.rand(20, ZS.W - 20)));
  for (let i = 0; i < 11; i++) {
    const y = 340 + 1480 * Math.sqrt(Math.random()); // more of them deeper down
    jellies.push({ x: ZS.rand(30, ZS.W - 30), baseY: y, y, vx: ZS.pick([-1, 1]) * ZS.rand(8, 16), ph: ZS.rand(0, 6), r: ZS.rand(11, 15), hue: ZS.pick(["255,120,220", "190,130,255", "255,150,170"]) });
  }
  for (let i = 0; i < 8; i++) junks.push(makeJunk(ZS.rand(140, SEA_FLOOR - 50)));
}

function makeFish(kind, x) {
  const y = ZS.rand(kind.min, kind.max), dir = x < 0 ? 1 : x > ZS.W ? -1 : ZS.pick([-1, 1]);
  return { kind, x, y, baseY: y, vx: dir * ZS.rand(kind.speed[0], kind.speed[1]), size: kind.golden ? 1 : ZS.rand(0.8, 1.3), ph: ZS.rand(0, 6), flee: 0, puff: 0, shoal: false };
}
function makeJunk(y) {
  const type = ZS.pick(["bones", "bones", "boot", "can"]);
  return { type, art: ZS.pick(BONES), x: ZS.rand(20, ZS.W - 20), baseY: y, y, vx: ZS.rand(-7, 7), ph: ZS.rand(0, 6), rot: ZS.rand(-0.5, 0.5) };
}
// A fish's catch value (kind x size), before the golden-hour bonus.
function fishValue(f) { return Math.max(1, Math.round(f.kind.value * f.size)); }

// A shoal of one kind swims fast across the screen at a depth you can reach. Returns the kind for the banner.
function startShoal(reach) {
  const d = ZS.rand(80, Math.max(120, reach - 40));
  const kinds = FISH_KINDS.filter((k) => !k.golden && !k.eel && d >= k.min && d <= k.max);
  const kind = kinds.length ? kinds[kinds.length - 1] : FISH_KINDS[0], dir = ZS.pick([-1, 1]), n = ZS.randi(9, 13);
  for (let i = 0; i < n; i++) {
    const f = makeFish(kind, dir > 0 ? -40 - i * 24 : ZS.W + 40 + i * 24);
    f.baseY = f.y = d + ZS.rand(-32, 32); f.vx = dir * ZS.rand(88, 104); f.shoal = true;
    fishes.push(f);
  }
  return { kind, depth: d };
}

function lifeUpdate(dt, hook) {
  const t = ZS.t;
  for (const f of fishes) {
    const near = Math.hypot(f.x - hook.x, f.y - hook.y);
    // Fish dart away from a hook falling past them; puffers puff up when it comes close.
    if (hook.mode === "sink" && near < 34 && f.flee <= 0.2 && !f.kind.golden) { f.flee = 0.6; f.vx = Math.sign(f.x - hook.x || 1) * Math.abs(f.vx); }
    // ...but they are curious about a hook on its way up: they turn toward it and rise to meet it.
    if (hook.mode === "reel" && near < 90 && f.y < hook.y + 30 && !f.shoal) {
      f.vx = Math.sign(hook.x - f.x || 1) * Math.abs(f.vx);
      f.baseY += (hook.y - 10 - f.baseY) * Math.min(1, dt * 1.2);
    }
    if (f.kind.puff) f.puff += ((near < 80 ? 1 : 0) - f.puff) * Math.min(1, dt * 5);
    if (f.kind.golden) { // the Kingfin darts now and then, and sparkles
      if (Math.random() < dt * 0.6) f.flee = 1;
      if (visible(f.y) && Math.random() < dt * 14) burst(f.x + ZS.rand(-30, 30), f.y + ZS.rand(-16, 16), 1, ["#fff3a0", "#ffd23f"], 20);
    }
    f.flee = Math.max(0, f.flee - dt * 1.6);
    f.x += f.vx * dt * (1 + f.flee * 1.8);
    f.y = f.baseY + Math.sin(t * 1.2 + f.ph) * 6;
    if (!f.shoal) {
      if (f.x < -50) f.vx = Math.abs(f.vx);
      else if (f.x > ZS.W + 50) f.vx = -Math.abs(f.vx);
      else if (Math.random() < dt * 0.05) f.vx = -f.vx;
    }
  }
  fishes = fishes.filter((f) => !f.shoal || (f.vx > 0 ? f.x < ZS.W + 400 : f.x > -400));
  // Caught fish come back after a while, from the side.
  for (const r of respawns) r.t -= dt;
  for (const r of respawns.filter((q) => q.t <= 0)) fishes.push(makeFish(r.kind, ZS.pick([-40, ZS.W + 40])));
  respawns = respawns.filter((r) => r.t > 0);
  for (const j of jellies) {
    j.x += j.vx * dt; if (j.x < 24 || j.x > ZS.W - 24) j.vx = -j.vx;
    j.x = ZS.clamp(j.x, 24, ZS.W - 24);
    const pulse = Math.sin(t * 2.2 + j.ph);
    j.y = j.baseY + Math.sin(t * 0.5 + j.ph) * 20 - Math.max(0, pulse) * 3;
  }
  for (const k of junks) {
    if (k.gone) { k.gone -= dt; if (k.gone <= 0) Object.assign(k, makeJunk(ZS.rand(140, SEA_FLOOR - 50)), { gone: 0 }); continue; }
    k.x += k.vx * dt; if (k.x < 16 || k.x > ZS.W - 16) k.vx = -k.vx;
    k.y = k.baseY + Math.sin(t * 0.7 + k.ph) * 5;
  }
}

// ---------- hit tests (the hook is a circle of HOOK_R) ----------
function fishReach(f) {
  const s = f.kind.scale * f.size;
  if (f.kind.eel) return [49 * s, 9 * s];
  if (f.kind.puff) { const r = 26 * s * (1 + f.puff * 0.35); return [r, r]; }
  return [27 * s, 15 * s];
}
function hookTouchesFish(hx, hy, f) {
  const [rx, ry] = fishReach(f), dx = (hx - f.x) / (rx + HOOK_R), dy = (hy - f.y) / (ry + HOOK_R);
  return dx * dx + dy * dy < 1;
}
function takeFish(f) {
  fishes = fishes.filter((g) => g !== f);
  if (!f.shoal) respawns.push({ kind: f.kind, t: f.kind.golden ? 30 : ZS.rand(4, 8) });
}
function jellyAt(hx, hy) { return jellies.find((j) => Math.hypot(hx - j.x, hy - (j.y + 4)) < j.r + HOOK_R) || null; }
function junkAt(hx, hy) { return junks.find((k) => !k.gone && Math.hypot(hx - k.x, hy - k.y) < 13 + HOOK_R) || null; }

// ---------- drawing ----------
const visible = (y, pad = 60) => y > camY - SURF_Y - pad && y < camY + ZS.H - SURF_Y + pad;

function drawFish(f, t) {
  const s = f.kind.scale * f.size * (f.kind.puff ? 1 + f.puff * 0.35 : 1), left = f.vx < 0, wob = Math.sin(t * (6 + f.flee * 10) + f.ph) * 0.07;
  if (f.kind.eel) { drawEel(f, s, left, t); return; }
  if (f.kind.golden) {
    const g = ZS.ctx.createRadialGradient(f.x, f.y, 6, f.x, f.y, 70);
    g.addColorStop(0, "rgba(255,220,90,.55)"); g.addColorStop(1, "rgba(255,220,90,0)");
    ZS.ctx.fillStyle = g; ZS.ctx.fillRect(f.x - 70, f.y - 70, 140, 140);
  }
  if (!ZS.sprite(f.kind.art, f.x, f.y, { scale: s, flip: left, rot: wob })) {
    ZS.ctx.fillStyle = "#f0a040"; ZS.ctx.beginPath(); ZS.ctx.ellipse(f.x, f.y, 20 * s, 11 * s, 0, 0, Math.PI * 2); ZS.ctx.fill();
  }
}
// The eel is two kit pieces end to end (a = tail half, b = head half), with a little glowing lure over its head.
function drawEel(f, s, left, t) {
  const dir = left ? -1 : 1, half = 32 * s, bend = Math.sin(t * 5 + f.ph) * 3 * s;
  ZS.sprite(f.kind.art, f.x - dir * half, f.y + bend, { scale: s, flip: left, rot: -dir * bend * 0.02 });
  ZS.sprite(f.kind.art2, f.x + dir * half, f.y - bend * 0.4, { scale: s, flip: left });
  const hx = f.x + dir * 40 * s, hy = f.y - 9 * s, lx = hx + dir * 10 * s, ly = hy - 14 * s + Math.sin(t * 3 + f.ph) * 2;
  const ctx = ZS.ctx;
  ctx.strokeStyle = "rgba(200,210,215,.8)"; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(hx, hy); ctx.quadraticCurveTo(hx + dir * 2, ly, lx, ly); ctx.stroke();
  const g = ctx.createRadialGradient(lx, ly, 1, lx, ly, 16);
  g.addColorStop(0, "rgba(180,255,240,.9)"); g.addColorStop(1, "rgba(180,255,240,0)");
  ctx.fillStyle = g; ctx.fillRect(lx - 16, ly - 16, 32, 32);
}
function drawJelly(j, t) {
  const ctx = ZS.ctx, p = Math.sin(t * 2.2 + j.ph), rx = j.r * (1 + p * 0.1), ry = j.r * 0.8 * (1 - p * 0.1);
  const g = ctx.createRadialGradient(j.x, j.y, 2, j.x, j.y, j.r * 2.4);
  g.addColorStop(0, `rgba(${j.hue},.35)`); g.addColorStop(1, `rgba(${j.hue},0)`);
  ctx.fillStyle = g; ctx.fillRect(j.x - j.r * 2.4, j.y - j.r * 2.4, j.r * 4.8, j.r * 4.8);
  ctx.strokeStyle = `rgba(${j.hue},.75)`; ctx.lineWidth = 1.5;
  for (let i = 0; i < 5; i++) {
    const x0 = j.x - rx * 0.7 + i * rx * 0.35;
    ctx.beginPath(); ctx.moveTo(x0, j.y + 2);
    for (let k = 1; k <= 4; k++) ctx.lineTo(x0 + Math.sin(t * 3 + j.ph + i + k) * 3, j.y + 2 + k * (5 + p));
    ctx.stroke();
  }
  ctx.fillStyle = `rgba(${j.hue},.7)`;
  ctx.beginPath(); ctx.ellipse(j.x, j.y + 2, rx, ry, 0, Math.PI, Math.PI * 2); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.45)"; ctx.beginPath(); ctx.ellipse(j.x - rx * 0.35, j.y - ry * 0.35, rx * 0.25, ry * 0.2, -0.4, 0, Math.PI * 2); ctx.fill();
}
function drawJunk(k, t) {
  const ctx = ZS.ctx, r = k.rot + Math.sin(t * 0.8 + k.ph) * 0.15;
  if (k.type === "bones") { ZS.sprite(k.art, k.x, k.y, { scale: 0.5, rot: r, alpha: 0.95 }); return; }
  ctx.save(); ctx.translate(k.x, k.y); ctx.rotate(r);
  if (k.type === "boot") {
    ctx.fillStyle = "#4a3426"; ctx.beginPath(); ctx.moveTo(-7, -12); ctx.lineTo(4, -12); ctx.lineTo(4, 2); ctx.lineTo(13, 4); ctx.lineTo(13, 10); ctx.lineTo(-7, 10); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#2c1f17"; ctx.fillRect(-7, 8, 20, 3); ctx.fillStyle = "#6b4c37"; ctx.fillRect(-7, -12, 11, 3);
  } else {
    ctx.fillStyle = "#9aa3ad"; ctx.fillRect(-6, -9, 12, 18); ctx.fillStyle = "#c94a3a"; ctx.fillRect(-6, -4, 12, 8);
    ctx.fillStyle = "#d8dde2"; ctx.fillRect(-6, -9, 12, 2); ctx.fillRect(-6, 7, 12, 2);
  }
  ctx.restore();
}
function lifeDraw(ctx, t) {
  for (const k of junks) if (!k.gone && visible(k.y)) drawJunk(k, t);
  for (const f of fishes) if (visible(f.y) && f.x > -90 && f.x < ZS.W + 90) drawFish(f, t);
  for (const j of jellies) if (visible(j.y)) drawJelly(j, t);
}
