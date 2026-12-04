// waves.js: the 30 waves, the same list on every map (a map makes them tougher with its "hp", and spreads the
// groups over its lanes). A wave is a line of groups: "kind count gap @start", so "grunt 8 1.1; runner 3 0.6 @7"
// is 8 Grunts 1.1 seconds apart, then from second 7 on 3 Runners 0.6 seconds apart. Also here: sending a wave,
// the clock to the next one, calling it early for gold, and what clearing a wave pays.

const WAVES = [
  "grunt 8 1.1",
  "grunt 10 0.9; runner 3 0.6 @7",
  "runner 10 0.55; grunt 6 0.9 @4",
  "grunt 10 0.7; heavy 3 1.6 @3",
  "heavy 5 1.4; grunt 8 0.6 @2; plane 3 1.2 @9",
  "visor 8 0.9; runner 14 0.4 @4",
  "plane 7 0.9; grunt 12 0.5 @2",
  "medic 3 2.2 @1; grunt 18 0.5; heavy 6 1.3 @5",
  "carrier 4 2.2; visor 10 0.8 @2; runner 8 0.4 @9",
  "mule 1 1 @2; grunt 10 0.8; heavy 4 1.5 @8",
  "ghost 12 0.7; grunt 16 0.45 @3; heavy 4 1.4 @6",
  "shield 8 1.1; plane 8 0.8 @3; runner 16 0.35 @8",
  "tank 2 4; heavy 8 1.0 @1; medic 3 2 @4",
  "ghost 10 0.6; visor 10 0.7 @2; plane 6 0.7 @9",
  "carrier 5 1.8; shield 6 1.1 @3; bomber 2 3 @6",
  "siege 3 3; grunt 20 0.35 @1; medic 4 1.8 @4",
  "bomber 3 2.4; plane 10 0.55 @3; heavy 8 0.9 @1",
  "tank 4 3; shield 8 0.9 @2; ghost 10 0.5 @8",
  "runner 30 0.25; carrier 6 1.5 @2; visor 12 0.6 @6",
  "crow 1 1 @3; plane 10 0.8 @5; tank 2 4; medic 4 2 @6",
  "heavy 20 0.5; siege 6 2 @3; ghost 14 0.5 @8",
  "shield 16 0.6; medic 6 1.5 @2; bomber 5 2 @5; tank 3 3 @4",
  "tank 7 2.2; visor 20 0.45 @2; plane 16 0.45 @8",
  "carrier 10 1.1; ghost 16 0.4 @4; siege 4 2 @9",
  "bomber 8 1.5; heavy 18 0.5 @1; medic 6 1.4 @3",
  "tank 8 2.0; shield 14 0.6 @2; runner 30 0.2 @10",
  "siege 8 1.6; ghost 20 0.35 @3; plane 16 0.4 @6",
  "carrier 12 0.9; bomber 8 1.3 @3; visor 20 0.4 @6; medic 6 1.2 @4",
  "tank 10 1.6; siege 8 1.6 @4; heavy 20 0.4 @2; shield 12 0.6 @10",
  "warden 1 1 @4; tank 4 3; bomber 6 2 @8; ghost 16 0.5 @10; medic 6 1.5 @6",
];

// "grunt 8 1.1 @3" -> { kind, n, gap, at }. Anything it can't read is left out, so a typo never stops the game.
function parseWave(line) {
  const out = [];
  for (const part of String(line || "").split(";")) {
    const w = part.trim().split(/\s+/);
    if (!ENEMIES[w[0]]) continue;
    const at = w.find((x) => x[0] === "@");
    out.push({ kind: w[0], n: Math.max(1, Math.round(+w[1]) || 1), gap: Math.max(0.05, +w[2] || 1), at: at ? Math.max(0, +at.slice(1) || 0) : 0 });
  }
  return out;
}
const WAVE_LIST = WAVES.map(parseWave);
const waveCount = () => WAVE_LIST.length;
// how much tougher enemies are in wave n (1 = the first), on this map and mode
function waveHp(n) { const k = n - 1; return (1 + RULES.hpBase * k + RULES.hpCurve * k * k + RULES.hpLate * k * k * k) * B.map.hp * (B.hard ? RULES.hard.hp : 1); }
// who is in wave n, for the preview: [[kind, count], ...] in the order they are listed
function waveList(n) { return (WAVE_LIST[n - 1] || []).map((g) => [g.kind, g.n]); }

// Sends the next wave down the road.
function startWave() {
  if (B.over || B.wave >= waveCount()) return false;
  B.wave++;
  const groups = WAVE_LIST[B.wave - 1], lanes = B.map.lane.length;
  B.left[B.wave] = 0;
  groups.forEach((g, gi) => {
    for (let i = 0; i < g.n; i++) {
      // on a map with two lanes the groups alternate; a big group is dealt out over both
      const lane = ENEMIES[g.kind].boss ? 0 : (gi + (g.n >= 8 ? i : 0)) % lanes;
      B.spawns.push({ t: B.time + 0.6 + g.at + i * g.gap, kind: g.kind, lane, wave: B.wave });
      B.left[B.wave]++;
    }
  });
  B.spawns.sort((a, b) => a.t - b.t);
  B.nextIn = RULES.rest; B.entryT = 2.5;
  snd("powerup", 0.22, 0.5); // the horn
  for (const g of groups) if (!ZS.bot && sawEnemy(g.kind) && ENEMIES[g.kind].tip) { hint(ENEMIES[g.kind].tip, 7); break; }
  B.banner = { text: ENEMIES[groups[0] ? groups[0].kind : "grunt"].boss ? "Boss wave!" : "Wave " + B.wave, t: 1.8 };
  return true;
}
// The player asks for the next wave before its clock runs out: gold for every second left.
function canCall() { return !B.over && B.wave < waveCount() && B.spawns.length === 0 && !B.card; }
function callWave() {
  if (!canCall()) return false;
  const bonus = B.wave === 0 ? 0 : Math.ceil(Math.max(0, B.nextIn)) * RULES.earlyGold;
  if (bonus > 0) { addGold(bonus); fxPop(W - 60, H - 64, "+" + bonus, COL.green, 16); }
  startWave();
  return true;
}
// One enemy of a wave is gone (dead or through). When the wave is all gone it pays out.
function waveMinus(n) {
  if (!n || B.left[n] == null) return;
  B.left[n]--;
  if (B.left[n] > 0 || B.spawns.some((s) => s.wave === n)) return;
  delete B.left[n];
  if (B.over) return;
  const pay = RULES.clearGold + RULES.clearStep * n, cap = RULES.interestCap * (perk("bank") || 1);
  const interest = Math.min(cap, Math.floor(B.gold * RULES.interest * (perk("bank") || 1)));
  addGold(pay + interest);
  B.cleared = n;
  B.note = { text: "Wave " + n + " cleared  +" + pay + (interest ? "  interest +" + interest : ""), t: 2.6 };
  snd("coin", 0.2, 0.3);
}
// Every tick: let out the enemies whose time has come, run the clock, and see if the battle is won.
function wavesTick(dt) {
  while (B.spawns.length && B.spawns[0].t <= B.time) { const s = B.spawns.shift(); spawnEnemy(s.kind, s.lane, 0, s.wave); }
  B.entryT = Math.max(0, B.entryT - dt);
  if (B.over) return;
  if (B.wave >= waveCount()) { if (!B.spawns.length && !B.enemies.length) endBattle(true); return; }
  if (B.spawns.length) return;
  const boss = B.enemies.some((e) => e.def.boss);
  if (boss && B.nextIn < 6) return; // the next wave waits for a boss to fall
  B.nextIn -= dt;
  if (B.nextIn <= 0) startWave();
}
