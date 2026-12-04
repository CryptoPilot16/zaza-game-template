// powers.js: the commander's two powers. Each has a cooldown; tap its button (or press Q / E), then tap the map
// where it should land. The Air Strike sends a plane over that drops bombs; the Cryo Bomb freezes a wide circle.
// The strike grows with the enemies' health so it still matters late, and the upgrade tree makes both stronger.

const powerCool = (p) => p.cool * (1 - perk("radio"));
const powerR = (p) => p.r * (p.id === "strike" && has("bombs") ? 1.2 : 1);
const powerReady = (i) => B.pow[i] && B.pow[i].cd <= 0 && !B.over;

function aimPower(i) {
  if (!powerReady(i)) { snd("click", 0.1); return false; }
  B.aim = B.aim === i ? -1 : i;
  if (B.aim >= 0) { hint("Tap the map where the " + POWERS[i].name + " should land.", 4); snd("click", 0.2); }
  return true;
}
function usePower(i, x, y) {
  const p = POWERS[i];
  if (!p || !powerReady(i)) return false;
  B.pow[i].cd = powerCool(p); B.aim = -1;
  x = clamp(x, 10, W - 10); y = clamp(y, 10, H - 10);
  if (p.id === "strike") {
    B.strikes.push({ x, y, t: 0.55, r: powerR(p), dmg: p.dmg * Math.pow(waveHp(Math.max(1, B.wave)), 0.85) * (1 + perk("bombs")), fly: 0 });
    snd("jump", 0.2);
  } else {
    const secs = p.secs + perk("cold");
    fxRing(x, y, 10, p.r, 0.5, "rgba(255,255,255,0.95)", 4, "rgba(150,215,255,0.25)"); fxRing(x, y, 4, p.r * 0.7, 0.35, "rgba(160,225,255,0.9)", 2);
    for (let k = 0; k < 18; k++) { const a = Math.random() * TAU, r = Math.random() * p.r; fxPart(x + Math.cos(a) * r, y + Math.sin(a) * r, 0, -12, 0.9, 1.8, "#e9f9ff", {}); }
    for (const e of enemiesNear(x, y, p.r, true)) { e.reveal = Math.max(e.reveal, secs); stunEnemy(e, secs, true); slowEnemy(e, 0.4, secs + 2); }
    snd("powerup", 0.25);
  }
  return true;
}
function powersTick(dt) {
  for (const p of B.pow) p.cd = Math.max(0, p.cd - dt);
  for (let i = B.strikes.length - 1; i >= 0; i--) {
    const s = B.strikes[i]; s.t -= dt; s.fly += dt;
    if (s.t <= 0 && !s.done) {
      s.done = true;
      // three bombs across the circle
      for (const k of [-0.5, 0, 0.5]) fxExplode(s.x + k * s.r, s.y + ZS.rand(-8, 8), s.r * 0.6, true);
      blast(s.x, s.y, s.r, s.dmg, { air: true, power: true, big: true, stun: 0.4 });
      fxDecal(s.x, s.y, "crater", 0.75); fxDecal(s.x + s.r * 0.5, s.y + 6, "scorch", 0.5); fxShake(6); snd("explode", 0.34, 0.05);
    }
    if (s.fly > 1.6) B.strikes.splice(i, 1);
  }
}
// the circle on the ground while a power is being aimed, and the strike's plane on its way
function drawPowers(ctx, ax, ay) {
  for (const s of B.strikes) {
    if (!s.done) { // where the bombs will land
      ctx.strokeStyle = "rgba(255,80,60,0.9)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(s.x, s.y, s.r * (0.4 + s.t), 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(s.x - 6, s.y); ctx.lineTo(s.x + 6, s.y); ctx.moveTo(s.x, s.y - 6); ctx.lineTo(s.x, s.y + 6); ctx.stroke();
    }
    const px = s.x + (s.fly - 0.5) * 620, py = s.y - 6;
    ZS.sprite("td/plane_grey_shadow.png", px - 14, py + 22, { scale: 0.8, alpha: 0.4 });
    ZS.sprite("td/plane_grey.png", px, py, { scale: 0.8 });
  }
  if (B.aim >= 0) {
    const p = POWERS[B.aim], r = powerR(p), strike = p.id === "strike", t = ZS.t;
    ctx.fillStyle = strike ? "rgba(255,90,60,0.16)" : "rgba(140,210,255,0.2)"; ctx.beginPath(); ctx.arc(ax, ay, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = strike ? "rgba(255,120,90,0.95)" : "rgba(200,240,255,0.95)"; ctx.lineWidth = 2; ctx.setLineDash([6, 5]); ctx.lineDashOffset = -t * 24;
    ctx.beginPath(); ctx.arc(ax, ay, r, 0, TAU); ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0;
    uiIcon("target", ax, ay, 18, strike ? "#ffb0a0" : "#e9f9ff");
  }
}
