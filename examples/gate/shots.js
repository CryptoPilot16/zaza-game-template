// shots.js: everything in flight: bullets that chase their target, cannon shells that arc and blast where they
// land, homing rockets with smoke trails, the Iron Mule's jamming shot, and the fires a Firestarter leaves behind.

function blast(x, y, r, dmg, o) {
  // o: { air (hit planes too), airx, bossx, stun, big }
  o = o || {};
  for (const e of enemiesNear(x, y, r, !!o.air)) {
    let d = dmg;
    if (e.def.fly) d *= o.airx || 1;
    if (e.def.boss) d *= o.bossx || 1;
    e.reveal = Math.max(e.reveal, 2.5);
    if (o.stun) stunEnemy(e, o.stun, false);
    hurt(e, d, "blast", { tower: !o.power, big: o.big });
  }
  fxExplode(x, y, r, !!o.big);
}

function shotsTick(dt) {
  for (let i = B.shots.length - 1; i >= 0; i--) {
    const s = B.shots[i]; let done = false;
    if (s.type === "bullet") {
      if (s.e.alive) { s.tx = s.e.x; s.ty = s.e.y; }
      const dx = s.tx - s.x, dy = s.ty - s.y, d = Math.hypot(dx, dy), step = s.speed * dt;
      s.ang = Math.atan2(dy, dx);
      if (d <= step + 5) { done = true; if (s.e.alive) { hurt(s.e, s.dmg, "bullet", { tower: true }); fxBurst(s.tx, s.ty, 2, s.hot ? "#ffb347" : "#fff3c4", 50, 1.4, 0.15); } }
      else { s.x += dx / d * step; s.y += dy / d * step; }
    } else if (s.type === "shell") {
      s.t += dt; const k = Math.min(1, s.t / s.dur);
      s.x = lerp(s.x0, s.x1, k); s.y = lerp(s.y0, s.y1, k);
      if (k >= 1) {
        done = true;
        blast(s.x1, s.y1, s.splash, s.dmg, { stun: s.stun, big: s.big });
        fxDecal(s.x1, s.y1, "crater", s.big ? 0.55 : 0.36); snd("explode", s.big ? 0.26 : 0.16, 0.08);
        if (s.fire) B.fires.push({ x: s.x1, y: s.y1, r: s.splash * 0.9, dps: s.fire.dps, t: s.fire.secs, tick: 0, ph: Math.random() * 9 });
      }
    } else if (s.type === "rocket") {
      s.life -= dt;
      if (s.e && s.e.alive) { s.tx = s.e.x; s.ty = s.e.y; }
      else if (s.e) { // its target is gone: take the nearest other one, or fly on to where it was
        s.e = null; let bd = 80;
        for (const o of B.enemies) { const d = Math.hypot(o.x - s.tx, o.y - s.ty); if (o.alive && d < bd) { bd = d; s.e = o; } }
      }
      const want = Math.atan2(s.ty - s.y, s.tx - s.x); let da = want - s.ang;
      while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU;
      s.ang += clamp(da, -7 * dt, 7 * dt);
      s.v = Math.min(300, s.v + 420 * dt);
      s.x += Math.cos(s.ang) * s.v * dt; s.y += Math.sin(s.ang) * s.v * dt;
      s.puff -= dt; if (s.puff <= 0) { s.puff = 0.035; fxPart(s.x - Math.cos(s.ang) * 6, s.y - Math.sin(s.ang) * 6, ZS.rand(-6, 6), ZS.rand(-6, 6), 0.35, 1.6, "rgba(235,235,235,0.7)", { grow: 5 }); }
      if (Math.hypot(s.tx - s.x, s.ty - s.y) < 9 + s.v * dt || s.life <= 0) {
        done = true;
        blast(s.x, s.y, s.splash, s.dmg, { air: true, airx: s.airx, bossx: s.bossx, big: s.big });
        if (!(s.e && s.e.def.fly)) fxDecal(s.x, s.y, "scorch", s.big ? 0.6 : 0.3);
        snd("explode", s.big ? 0.3 : 0.14, 0.08);
      }
    } else if (s.type === "jam") {
      const dx = s.t.x - s.x, dy = s.t.y - s.y, d = Math.hypot(dx, dy), step = s.speed * dt;
      if (d <= step + 4 || B.towers.indexOf(s.t) < 0) { done = true; if (B.towers.indexOf(s.t) >= 0) { s.t.jam = 3.5; fxRing(s.t.x, s.t.y, 4, 24, 0.35, "rgba(255,210,63,0.9)", 2); fxBurst(s.t.x, s.t.y, 10, "#ffe680", 80, 1.8, 0.35); snd("hurt", 0.2, 0.2); } }
      else { s.x += dx / d * step; s.y += dy / d * step; }
    } else done = true;
    if (done) B.shots.splice(i, 1);
  }
  for (let i = B.fires.length - 1; i >= 0; i--) {
    const f = B.fires[i]; f.t -= dt; f.tick -= dt;
    if (f.tick <= 0) { f.tick = 0.25; for (const e of enemiesNear(f.x, f.y, f.r, false)) burnEnemy(e, f.dps, 0.7); }
    if (f.t <= 0) B.fires.splice(i, 1);
  }
}

// the glow of the fires goes under the enemies ...
function drawFiresUnder(ctx) {
  for (const f of B.fires) {
    const a = clamp(f.t, 0, 1) * (0.26 + 0.06 * Math.sin(ZS.t * 14 + f.ph));
    const g = ctx.createRadialGradient(f.x, f.y, 2, f.x, f.y, f.r);
    g.addColorStop(0, "rgba(255,150,40," + a.toFixed(3) + ")"); g.addColorStop(1, "rgba(255,90,20,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, TAU); ctx.fill();
  }
}
// ... and the flames and everything in flight over them
function drawShots(ctx) {
  for (const f of B.fires) for (let i = 0; i < 5; i++) {
    const a = f.ph + i * 1.26, r = f.r * (0.2 + 0.5 * ((i * 37) % 10) / 10), fl = 0.34 + 0.08 * Math.sin(ZS.t * 11 + i * 2);
    ZS.sprite("td/" + (i % 2 ? "flame_small" : "fire") + ".png", f.x + Math.cos(a) * r, f.y + Math.sin(a) * r * 0.8 - 3, { scale: fl * clamp(f.t * 1.5, 0.2, 1), alpha: clamp(f.t * 2, 0, 0.95) });
  }
  for (const s of B.shots) {
    if (s.type === "bullet") {
      const bx = Math.cos(s.ang || 0), by = Math.sin(s.ang || 0);
      ctx.lineCap = "round"; ctx.strokeStyle = s.hot ? "rgba(255,150,60,0.45)" : "rgba(255,240,150,0.4)"; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - bx * 9, s.y - by * 9); ctx.stroke();
      ctx.strokeStyle = s.hot ? "#ffd9a0" : "#ffffff"; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - bx * 7, s.y - by * 7); ctx.stroke();
    } else if (s.type === "shell") {
      const k = Math.min(1, s.t / s.dur), up = Math.sin(k * Math.PI) * (20 + s.dur * 26), r = (s.big ? 4.2 : 3) * (1 + up / 60);
      ctx.fillStyle = "rgba(0,0,0,0.28)"; ctx.beginPath(); ctx.ellipse(s.x + up * 0.25, s.y + up * 0.15, r, r * 0.7, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = s.fire ? "#ff8a2a" : "#2b3038"; ctx.beginPath(); ctx.arc(s.x, s.y - up, r, 0, TAU); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.55)"; ctx.beginPath(); ctx.arc(s.x - r * 0.3, s.y - up - r * 0.3, r * 0.35, 0, TAU); ctx.fill();
    } else if (s.type === "rocket") {
      ZS.sprite("td/flame_long.png", s.x - Math.cos(s.ang) * 9, s.y - Math.sin(s.ang) * 9, { scale: s.big ? 0.4 : 0.3, rot: s.ang - Math.PI / 2, alpha: 0.9 });
      if (!ZS.sprite("td/" + (s.big ? "missile_big" : "missile_small") + ".png", s.x, s.y, { scale: s.big ? 0.62 : 0.5, rot: s.ang + Math.PI / 2 })) { ctx.fillStyle = "#e33"; ctx.beginPath(); ctx.arc(s.x, s.y, 2.5, 0, TAU); ctx.fill(); }
    } else if (s.type === "jam") {
      ctx.fillStyle = "#ffd23f"; ctx.beginPath(); ctx.arc(s.x, s.y, 3.5, 0, TAU); ctx.fill();
      ctx.strokeStyle = "rgba(255,240,160,0.8)"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(s.x, s.y, 6 + Math.sin(ZS.t * 20) * 1.5, 0, TAU); ctx.stroke();
    }
  }
}
