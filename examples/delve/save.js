// save.js: what is kept between visits: banked coins, the smith's upgrades, the heroes unlocked and the one picked,
// the blessing picked, the best floor and score, how many runs. Read with care from ZS.saved (an old or broken
// save never crashes the game). A run itself is not saved.

const SAVE = { v: 1, coins: 0, up: {}, heroes: ["knight"], hero: 0, bless: "none", best: 0, bestScore: 0, runs: 0, wins: 0, kills: 0, loaded: false, wrote: false };
for (const u of UPGRADES) SAVE.up[u.id] = 0;

// Call inside ZS.start: ZS.saved is not there yet when the scripts first run.
function loadGame() {
  SAVE.loaded = true;
  const s = ZS.saved && typeof ZS.saved === "object" ? ZS.saved : {};
  const num = (v, max) => clamp(Math.round(+v) || 0, 0, max);
  SAVE.coins = num(s.coins, 9999999);
  for (const u of UPGRADES) SAVE.up[u.id] = num(s.up && typeof s.up === "object" ? s.up[u.id] : 0, COST_STEP.length);
  SAVE.heroes = ["knight"];
  if (Array.isArray(s.heroes)) for (const h of HEROES) if (s.heroes.includes(h.id) && !SAVE.heroes.includes(h.id)) SAVE.heroes.push(h.id);
  SAVE.hero = num(s.hero, HEROES.length - 1); if (!SAVE.heroes.includes(HEROES[SAVE.hero].id)) SAVE.hero = 0;
  SAVE.best = num(s.best, 9999); SAVE.bestScore = num(s.bestScore, 99999999); SAVE.runs = num(s.runs, 999999); SAVE.wins = num(s.wins, 999999); SAVE.kills = num(s.kills, 99999999);
  const b = BLESSINGS.find((x) => x.id === s.bless);
  SAVE.bless = b && b.floor <= SAVE.best ? b.id : "none";
}
function saveGame() {
  SAVE.wrote = true;
  ZS.save({ v: 1, coins: SAVE.coins, up: SAVE.up, heroes: SAVE.heroes, hero: SAVE.hero, bless: SAVE.bless, best: SAVE.best, bestScore: SAVE.bestScore, runs: SAVE.runs, wins: SAVE.wins, kills: SAVE.kills, t: Date.now() });
}
const upCost = (u) => (SAVE.up[u.id] >= COST_STEP.length ? 0 : Math.round(u.base * COST_STEP[SAVE.up[u.id]]));
