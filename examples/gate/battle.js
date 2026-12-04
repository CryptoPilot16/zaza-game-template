// battle.js: the state of one battle (B) and its heartbeat: starting a map, gold and lives, one tick of the
// whole field (waves, enemies, towers, shots, powers), and how a battle ends. Everything else reads and changes B.

const B = {
  map: null, mi: 0, hard: false, gold: 0, lives: 20, livesMax: 20, wave: 0, nextIn: 0, time: 0, speed: 1, paused: false,
  enemies: [], towers: [], shots: [], fires: [], spawns: [], left: {}, over: null, card: null, cleared: 0,
  stats: { kills: 0, earned: 0, leaked: 0 }, pow: [], aim: -1, entryT: 0, banner: null, note: null, hintLine: null, ids: 0, endT: 0,
};

function startBattle(mi, hard) {
  prepMaps();
  mi = clamp(mi | 0, 0, MAPS.length - 1);
  B.map = MAPS[mi]; B.mi = mi; B.hard = !!hard;
  B.gold = B.map.gold + perk("chest");
  B.livesMax = (hard ? RULES.hard.lives : RULES.lives) + perk("walls"); B.lives = B.livesMax;
  B.wave = 0; B.nextIn = RULES.firstRest; B.time = 0; B.speed = 1; B.paused = false;
  B.enemies = []; B.towers = []; B.shots = []; B.fires = []; B.spawns = []; B.left = {}; B.over = null; B.card = null; B.cleared = 0;
  B.stats = { kills: 0, earned: 0, leaked: 0 };
  B.pow = POWERS.map(() => ({ cd: 0 })); B.aim = -1; B.entryT = 0; B.banner = null; B.note = null; B.hintLine = null; B.ids = 0; B.endT = 0;
  B.strikes = [];
  fxReset(); SCENE.gateShake = 0; SCENE.gateFlash = 0;
  for (const p of B.map.pad) p.tower = null;
}
function addGold(n) { n = Math.round(n); if (!(n > 0)) return; B.gold += n; B.stats.earned += n; }
function spend(n) { if (B.gold < n) return false; B.gold -= n; return true; }
// one line of advice at the bottom of the screen, for a few seconds
function hint(text, secs) { B.hintLine = { text, t: secs || 5 }; }

// An enemy got through the gate.
function gateHit(e) {
  const n = e.def.lives || 1;
  B.lives = Math.max(0, B.lives - n); B.stats.leaked++;
  SCENE.gateShake = 0.5; SCENE.gateFlash = 0.5; fxShake(e.def.boss ? 7 : 4);
  fxPop(B.map.gate.x - 6, B.map.gate.y - 44, "-" + n, COL.red, 18);
  fxBurst(B.map.gate.x, B.map.gate.y, 10, "#ff7b5a", 90, 2.4, 0.45);
  snd("hurt", 0.28, 0.12);
  if (B.lives <= 0 && !B.over) endBattle(false);
}
function endBattle(won) {
  if (B.over) return;
  B.over = won ? "win" : "lose"; B.endT = 0; B.aim = -1;
  B.result = recordBattle(B.mi, B.hard, won, B.wave, B.lives, B.livesMax);
  if (won) { snd("win", 0.3, 1); for (let i = 0; i < 40; i++) fxPart(ZS.rand(W), -6, ZS.rand(-20, 20), ZS.rand(60, 150), ZS.rand(1.4, 2.6), ZS.rand(2, 3.4), ZS.pick(["#ffd23f", "#ff6b5a", "#8fd6ff", "#8be36b", "#ffffff"]), {}); }
  else { snd("lose", 0.3, 1); fxExplode(B.map.gate.x, B.map.gate.y, 46, true); fxDecal(B.map.gate.x - 12, B.map.gate.y, "scorch", 0.7); }
}

// One step of battle time (called once a frame, twice at double speed).
function battleTick(dt) {
  B.time += dt;
  wavesTick(dt);
  enemiesTick(dt);
  towersTick(dt);
  shotsTick(dt);
  powersTick(dt);
  SCENE.gateShake = Math.max(0, SCENE.gateShake - dt); SCENE.gateFlash = Math.max(0, SCENE.gateFlash - dt);
  if (B.banner) { B.banner.t -= dt; if (B.banner.t <= 0) B.banner = null; }
  if (B.note) { B.note.t -= dt; if (B.note.t <= 0) B.note = null; }
}
