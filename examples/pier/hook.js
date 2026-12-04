// hook.js: the boat, the fisher and rod, the line and the hook: sinking, reeling, steering, hooking fish and junk on the
// way up, and the jellyfish that sting (while sinking: the hook stops; on the way up: half the catch gets away).
let hook;

function hookReset() {
  hook = { x: BOAT_X + 52, y: 26, vx: 0, mode: "rest", catch: [], fullSaid: false, endSaid: false, safeT: 0, bend: 0 };
}
const lineReach = () => upValue(UPGRADES[0], lv.line);
const hookCap = () => upValue(UPGRADES[1], lv.hook);
const reelSpeed = () => upValue(UPGRADES[2], lv.reel);
const catchValue = () => hook.catch.reduce((s, c) => s + c.value, 0);

// Where the rod's tip is (world space): the boat rocks on the waves.
function boatPose(t) {
  const by = wave(BOAT_X, t) - 1, tilt = (wave(BOAT_X + 20, t) - wave(BOAT_X - 20, t)) / 40;
  return { by, tilt };
}
function rodTip(t) {
  const { by, tilt } = boatPose(t), dx = 50, dy = -60 + hook.bend * 6, c = Math.cos(tilt), s = Math.sin(tilt);
  return { x: BOAT_X + c * dx - s * dy, y: by + s * dx + c * dy };
}

function hookCast() {
  hook.mode = "sink"; hook.catch = []; hook.fullSaid = false; hook.endSaid = false; hook.safeT = 0;
  splash(hook.x, 16); ZS.sound("jump");
}

// Left/right keys push the hook; a finger on the screen pulls it toward its x.
function hookSteer(dt) {
  const dir = (ZS.down("left") ? -1 : 0) + (ZS.down("right") ? 1 : 0);
  hook.vx += (dir * 230 - hook.vx) * Math.min(1, dt * 10);
  hook.x += hook.vx * dt;
  if (ZS.pointer.down) hook.x += (ZS.pointer.x - hook.x) * Math.min(1, dt * 9);
  hook.x = ZS.clamp(hook.x, 14, ZS.W - 14);
}

function sting(j) {
  hook.safeT = 1.2;
  addShake(6, 0.3); flash(0.35, "255,120,220"); ZS.sound("hurt");
  burst(j.x, j.y, 14, ["#ff9ae6", "#ffffff", "#d7a6ff"], 140);
  if (hook.mode === "sink") { hook.mode = "reel"; popup(hook.x, hook.y - 24, "Stung! Reeling up", "#ffb3ec", 18); return; }
  const fish = hook.catch.length, lose = Math.ceil(fish / 2);
  if (!fish) { popup(hook.x, hook.y - 24, "Stung!", "#ffb3ec", 18); return; }
  for (const c of hook.catch.splice(fish - lose, lose)) if (!c.junk) escape(c, hook.x, hook.y + 20);
  popup(hook.x, hook.y - 24, `Zap! ${lose} got away`, "#ffb3ec", 20);
}

// One frame of the dive. holding = the sink button/finger is down. Returns "landed" when the hook is back at the boat.
function hookUpdate(dt, holding, t) {
  hook.safeT = Math.max(0, hook.safeT - dt);
  hook.bend += (Math.min(1, hook.catch.length / 6) * (hook.mode === "reel" ? 1 : 0.4) - hook.bend) * Math.min(1, dt * 4);
  if (hook.mode === "rest") {
    const tip = rodTip(t);
    hook.x += (tip.x - hook.x) * Math.min(1, dt * 6); hook.y += (26 + Math.sin(t * 2) * 3 - hook.y) * Math.min(1, dt * 6);
    return null;
  }
  hookSteer(dt);
  if (Math.random() < dt * 6) bubble(hook.x + ZS.rand(-3, 3), hook.y - 10);
  if (hook.mode === "sink") {
    if (!holding) { hook.mode = "reel"; ZS.sound("click"); }
    const reach = lineReach();
    hook.y = Math.min(reach, hook.y + (340 + Math.min(120, hook.y * 0.08)) * dt); // the sinker plunges
    if (hook.y >= reach && !hook.endSaid) {
      hook.endSaid = true; addShake(2, 0.12); ZS.sound("step");
      popup(hook.x, hook.y + 34, reach >= SEA_FLOOR - 40 ? "The sea floor!" : "End of the line", "#cfe8ff", 16);
    }
  } else {
    hook.y -= reelSpeed() * dt;
    // Hook fish and junk on the way up, as long as there is room on the line.
    const room = () => hook.catch.length < hookCap();
    for (const f of fishes) {
      if (!hookTouchesFish(hook.x, hook.y, f)) continue;
      if (!room()) { if (!hook.fullSaid) { hook.fullSaid = true; popup(hook.x, hook.y - 26, "Line full!", GOLD, 18); ZS.sound("step"); } break; }
      takeFish(f);
      hook.catch.push({ name: f.kind.name, art: f.kind.art, art2: f.kind.art2, scale: f.kind.scale * Math.min(f.size, 1.15), value: fishValue(f), golden: !!f.kind.golden, eel: !!f.kind.eel, ph: ZS.rand(0, 6) });
      ZS.sound("hit"); burst(f.x, f.y, 8, ["#ffffff", "#bff4ff"], 90);
      if (f.kind.golden) { flash(0.55, "255,214,90"); addShake(7, 0.4); ZS.sound("powerup"); say("GOLDEN KINGFIN!", "Worth a fortune", 2.2); }
      break; // one fish a frame keeps it readable
    }
    const k = junkAt(hook.x, hook.y);
    if (k && room()) {
      hook.catch.push({ name: "Junk", junk: k.type, art: k.art, scale: 0.5, value: 0, ph: ZS.rand(0, 6) });
      k.gone = ZS.rand(8, 14); ZS.sound("step"); popup(hook.x, hook.y - 24, "Junk...", "#b8c4cc", 16);
    }
  }
  const j = hook.safeT <= 0 ? jellyAt(hook.x, hook.y) : null;
  if (j) sting(j);
  if (hook.mode === "reel" && hook.y <= 6) {
    hook.mode = "rest"; hook.y = 6; splash(hook.x, 12); ZS.sound("step");
    return "landed";
  }
  return null;
}

// ---------- drawing (world space) ----------
function drawBoat(ctx, t) {
  const { by, tilt } = boatPose(t), reeling = hook.mode === "reel";
  ctx.save(); ctx.translate(BOAT_X, by); ctx.rotate(tilt);
  // shadow on the water
  ctx.fillStyle = "rgba(10,40,70,.25)"; ctx.beginPath(); ctx.ellipse(0, 9, 44, 5, 0, 0, Math.PI * 2); ctx.fill();
  // fisher: raincoat, face, hat, arm on the rod
  ctx.fillStyle = "#f2b632"; ctx.beginPath(); ctx.moveTo(-16, -10); ctx.lineTo(-12, -32); ctx.lineTo(0, -32); ctx.lineTo(4, -10); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#d89a1e"; ctx.fillRect(-12, -24, 12, 2);
  ctx.fillStyle = "#f3c79d"; ctx.beginPath(); ctx.arc(-6, -39, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#2f5d4a"; ctx.beginPath(); ctx.ellipse(-6, -43, 11, 3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(-6, -44, 7, Math.PI, 0); ctx.fill();
  ctx.fillStyle = "#3a2a1e"; ctx.fillRect(-3, -40, 2, 2);
  // rod (bends with the weight on the line) and reel
  const tipX = 50, tipY = -60 + hook.bend * 6;
  ctx.strokeStyle = "#3b2a1c"; ctx.lineWidth = 2.5; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-2, -16); ctx.quadraticCurveTo(26, -50 + hook.bend * 10, tipX, tipY); ctx.stroke();
  ctx.strokeStyle = "#f2b632"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-6, -26); ctx.lineTo(6, -22); ctx.stroke();
  ctx.fillStyle = "#9aa6b2"; ctx.beginPath(); ctx.arc(7, -22, 4, 0, Math.PI * 2); ctx.fill();
  const ra = reeling ? t * 18 : 0.6;
  ctx.strokeStyle = "#2a2f36"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(7, -22); ctx.lineTo(7 + Math.cos(ra) * 5, -22 + Math.sin(ra) * 5); ctx.stroke();
  ctx.lineCap = "butt";
  // hull: planks, a red stripe, a pale rim, a bucket in the back
  ctx.fillStyle = "#8a4f2c";
  ctx.beginPath(); ctx.moveTo(-42, -12); ctx.lineTo(42, -12); ctx.quadraticCurveTo(38, 6, 24, 9); ctx.lineTo(-26, 9); ctx.quadraticCurveTo(-40, 4, -42, -12); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#c0392b"; ctx.fillRect(-40, -3, 80, 3);
  ctx.strokeStyle = "rgba(50,25,10,.45)"; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(-39, 3); ctx.lineTo(37, 3); ctx.stroke();
  ctx.fillStyle = "#d9a067"; ctx.fillRect(-44, -14, 88, 3);
  ctx.fillStyle = "#7f8c96"; ctx.fillRect(24, -21, 11, 8); ctx.fillStyle = "#aab6c0"; ctx.fillRect(23, -22, 13, 2);
  ctx.restore();
}

function drawLine(ctx, t) {
  const tip = rodTip(t), mx = (tip.x + hook.x) / 2, my = (tip.y + hook.y) / 2 + (hook.mode === "rest" ? 6 : 14);
  ctx.strokeStyle = "rgba(240,248,255,.75)"; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(tip.x, tip.y); ctx.quadraticCurveTo(mx, my, hook.x, hook.y - 12); ctx.stroke();
}

function drawHook(ctx, t) {
  const x = hook.x, y = hook.y;
  // caught fish hang head-up under the hook, wriggling
  hook.catch.forEach((c, i) => {
    const cx = x + (i % 2 ? 7 : -7) + Math.sin(t * 7 + c.ph) * 2, cy = y + 16 + i * 9, rot = -Math.PI / 2 + Math.sin(t * 8 + c.ph) * 0.25;
    if (c.junk === "boot" || c.junk === "can") { drawJunk({ type: c.junk, x: cx, y: cy, rot: 0.3, ph: c.ph }, t); return; }
    ZS.sprite(c.eel ? c.art2 : c.art, cx, cy, { scale: c.scale * 0.9, rot });
  });
  // sinker, then the silver hook
  ctx.fillStyle = "#4a5560"; ctx.beginPath(); ctx.ellipse(x, y - 12, 3, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#dfe7ef"; ctx.lineWidth = 2; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(x, y - 8); ctx.lineTo(x, y + 4); ctx.arc(x - 4, y + 4, 4, 0, Math.PI, false); ctx.lineTo(x - 8, y + 1); ctx.stroke();
  ctx.lineCap = "butt";
  if (hook.safeT > 0 && Math.floor(t * 12) % 2) { ctx.strokeStyle = "rgba(255,150,230,.8)"; ctx.beginPath(); ctx.arc(x, y, 12, 0, Math.PI * 2); ctx.stroke(); }
}

// The hook's little light (drawn over the dark of the deep).
function drawHookGlow(ctx, t) {
  if (hook.y < 300) return;
  const a = ZS.clamp((hook.y - 300) / 900, 0, 1) * (0.5 + Math.sin(t * 4) * 0.08);
  const g = ctx.createRadialGradient(hook.x, hook.y - 12, 1, hook.x, hook.y - 12, 22);
  g.addColorStop(0, `rgba(255,236,170,${a})`); g.addColorStop(1, "rgba(255,236,170,0)");
  ctx.fillStyle = g; ctx.fillRect(hook.x - 22, hook.y - 34, 44, 44);
}
