// main.js: a tiny runner drawn with shapes. The hero jumps over blocks that slide in; the score is the distance.
const GROUND = 260, GRAVITY = 1400, JUMP = 520;
let hero, blocks, speed, dist, spawnT, over, best = 0, dust;

ZS.start(() => {
  hero = { x: 80, y: GROUND, vy: 0, onGround: true };
  blocks = []; dust = []; speed = 160; dist = 0; spawnT = 1.2; over = false;
});

ZS.loop((dt) => {
  if (over) { if (ZS.pressed("start") || ZS.pressed("a") || ZS.pointer.pressed) ZS.restart(); return; }
  if ((ZS.pressed("a") || ZS.pressed("up") || ZS.pointer.pressed) && hero.onGround) { hero.vy = -JUMP; hero.onGround = false; ZS.sound("jump"); }
  hero.vy += GRAVITY * dt; hero.y += hero.vy * dt;
  if (hero.y >= GROUND) { if (!hero.onGround) for (let i = 0; i < 5; i++) dust.push({ x: hero.x, y: GROUND, vx: ZS.rand(-40, 40), vy: ZS.rand(-60, -10), life: 0.35 }); hero.y = GROUND; hero.vy = 0; hero.onGround = true; }
  speed += dt * 6; dist += speed * dt;
  spawnT -= dt;
  if (spawnT <= 0) { const h = ZS.randi(18, 42); blocks.push({ x: ZS.W + 20, w: ZS.randi(16, 28), h }); spawnT = ZS.rand(0.9, 1.7) * (160 / speed) * 1.4; }
  for (const b of blocks) b.x -= speed * dt;
  blocks = blocks.filter((b) => b.x > -40);
  for (const b of blocks) if (ZS.overlap({ x: hero.x - 10, y: hero.y - 20, w: 20, h: 20 }, { x: b.x, y: GROUND - b.h, w: b.w, h: b.h })) { over = true; best = Math.max(best, Math.floor(dist / 10)); ZS.sound("hurt"); }
  for (const d of dust) { d.x += d.vx * dt; d.y += d.vy * dt; d.life -= dt; }
  dust = dust.filter((d) => d.life > 0);
}, (ctx) => {
  ctx.fillStyle = "#1b2347"; ctx.fillRect(0, 0, ZS.W, ZS.H);
  ctx.fillStyle = "#2a3466"; for (let i = 0; i < 6; i++) { const x = ((i * 97 - dist * 0.2) % (ZS.W + 80) + ZS.W + 80) % (ZS.W + 80) - 40; ctx.fillRect(x, 120 + (i % 3) * 30, 60, 140); }
  ctx.fillStyle = "#3d4a8a"; ctx.fillRect(0, GROUND, ZS.W, ZS.H - GROUND);
  ctx.fillStyle = "#5ef2d6"; for (let x = -((dist) % 24); x < ZS.W; x += 24) ctx.fillRect(x, GROUND, 12, 3);
  ctx.fillStyle = "#ff6b6b"; for (const b of blocks) ctx.fillRect(Math.round(b.x), GROUND - b.h, b.w, b.h);
  ctx.fillStyle = "#c8d0ff"; for (const d of dust) ctx.fillRect(d.x | 0, d.y | 0, 2, 2);
  // the hero: a square with eyes, squashed a little when it lands
  const sq = hero.onGround ? 1 : 1.1;
  ctx.fillStyle = "#ffd23f"; ctx.fillRect(hero.x - 10, hero.y - 20 * sq, 20, 20 * sq);
  ctx.fillStyle = "#1b2347"; ctx.fillRect(hero.x + 2, hero.y - 15 * sq, 3, 4); ctx.fillRect(hero.x + 7, hero.y - 15 * sq, 3, 4);
  ZS.text(`${Math.floor(dist / 10)} m`, 10, 6, { size: 22, color: "#ffd23f" });
  if (best) ZS.text(`Best ${best} m`, ZS.W - 10, 6, { size: 18, align: "right", color: "#c8d0ff" });
  if (over) {
    ctx.fillStyle = "rgba(7,11,28,.7)"; ctx.fillRect(0, 0, ZS.W, ZS.H);
    ZS.text("Bonk!", ZS.W / 2, ZS.H / 2 - 40, { size: 40, align: "center", color: "#ff6b6b" });
    ZS.text("Enter or tap to run again", ZS.W / 2, ZS.H / 2 + 10, { size: 18, align: "center" });
  }
});
