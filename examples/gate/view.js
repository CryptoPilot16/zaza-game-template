// view.js: draws one frame of the battle, back to front: the ground, marks on it, pads, reach circles, enemies on
// the road (sorted so nearer ones overlap), towers, trees, the gate, planes, shots, effects, health bars and
// numbers. The HUD and the cards go on top in main.js.

const VIEW = { list: [] };

function drawBattle(ctx) {
  const m = B.map; if (!m) return;
  ctx.save();
  if (FX.shake > 0.1) ctx.translate(Math.round(ZS.rand(-1, 1) * FX.shake), Math.round(ZS.rand(-1, 1) * FX.shake));
  drawGround(ctx, B.mi);
  fxDrawDecals(ctx);
  // where the next wave comes from: arrows on the road, and a dotted line where planes will fly
  const soon = !B.over && B.wave < waveCount() && !B.spawns.length && B.nextIn < 5 ? 1 - B.nextIn / 5 : 0, show = Math.max(soon, Math.min(1, B.entryT));
  if (show > 0) m.lane.forEach((l) => drawEntry(ctx, l, show * 0.9));
  const planes = B.enemies.some((e) => e.def.fly) || (show > 0 && waveList(B.wave + (B.spawns.length ? 0 : 1)).some(([k]) => ENEMIES[k].fly));
  if (planes) {
    ctx.strokeStyle = "rgba(255,255,255,0.3)"; ctx.lineWidth = 2; ctx.setLineDash([3, 9]); ctx.lineDashOffset = -ZS.t * 20;
    for (const a of m.air) { ctx.beginPath(); ctx.moveTo(a.pts[0].x, a.pts[0].y); ctx.lineTo(a.pts[1].x, a.pts[1].y); ctx.stroke(); }
    ctx.setLineDash([]); ctx.lineDashOffset = 0;
  }
  for (const p of m.pad) if (!p.tower) drawPad(ctx, p, RING.pad === p);
  drawFiresUnder(ctx);
  drawRingUnder(ctx);
  // enemies on the ground, the ones lower on the screen drawn last
  const list = VIEW.list; list.length = 0;
  for (const e of B.enemies) if (e.alive && !e.def.fly) list.push(e);
  list.sort((a, b) => a.y - b.y);
  for (const e of list) drawEnemy(ctx, e);
  for (const t of B.towers) {
    const pop = t.born < 1 ? 0.75 + 0.25 * (1 + 2.2 * Math.pow(t.born - 1, 3) + 1.2 * Math.pow(t.born - 1, 2)) : 1;
    drawTowerArt(ctx, t.def, t.tier, t.spec, t.x, t.y, pop, { ang: t.ang, recoil: t.recoil, glow: t.glow, loaded: t.loaded, jam: t.jam });
    drawTierMarks(ctx, t.x, t.y + 14, t.tier, t.spec);
    if (RING.pad === t.pad) { ctx.strokeStyle = COL.gold; ctx.lineWidth = 2; rr(ctx, t.x - 16, t.y - 16, 32, 32, 6); ctx.stroke(); }
  }
  drawDecor(ctx, B.mi);
  drawGate(ctx, m, B.lives, B.livesMax);
  for (const e of B.enemies) if (e.alive && e.def.fly) drawEnemy(ctx, e);
  drawShots(ctx);
  fxDraw(ctx);
  for (const e of B.enemies) if (e.alive) drawEnemyBar(ctx, e);
  drawPowers(ctx, IN.keys ? G.aim.x : ZS.pointer.x, IN.keys ? G.aim.y : ZS.pointer.y);
  fxDrawPops(ctx);
  ctx.restore();
}
