// save.js: what is kept between visits: the stars of every map (normal and hard), the best wave reached, the
// upgrades bought with stars and which enemy tips were shown. Read with care from ZS.saved (an old or broken
// save never crashes the game). Also the questions the rest of the game asks: is this upgrade owned, is this map open.

const SAVE = { v: 1, stars: [], hard: [], best: [], bestHard: 0, tree: [], seen: [], loaded: false, wrote: false };

// Call inside ZS.start: ZS.saved is not there yet when the scripts first run.
function loadGame() {
  if (SAVE.loaded) return;
  SAVE.loaded = true;
  const s = ZS.saved && typeof ZS.saved === "object" ? ZS.saved : {};
  const num = (list, i, max) => clamp(Math.round(+(Array.isArray(list) ? list[i] : 0)) || 0, 0, max);
  SAVE.stars = []; SAVE.hard = []; SAVE.best = [];
  for (let i = 0; i < MAPS.length; i++) { SAVE.stars.push(num(s.stars, i, 3)); SAVE.hard.push(num(s.hard, i, 3)); SAVE.best.push(num(s.best, i, 99)); }
  SAVE.bestHard = clamp(Math.round(+s.bestHard) || 0, 0, 99);
  SAVE.tree = (Array.isArray(s.tree) ? s.tree : []).filter((id, i, a) => typeof id === "string" && TREE.some((n) => n.id === id) && a.indexOf(id) === i);
  SAVE.seen = (Array.isArray(s.seen) ? s.seen : []).filter((k) => typeof k === "string" && ENEMIES[k]).slice(0, 40);
  while (starsFree() < 0 && SAVE.tree.length) SAVE.tree.pop(); // never more spent than earned
}
function saveGame() {
  SAVE.wrote = true; // from here on ZS.saved is this game's own writing
  ZS.save({ v: 1, stars: SAVE.stars, hard: SAVE.hard, best: SAVE.best, bestHard: SAVE.bestHard, tree: SAVE.tree, seen: SAVE.seen, t: Date.now() });
}
const starsTotal = () => SAVE.stars.reduce((a, b) => a + b, 0) + SAVE.hard.reduce((a, b) => a + b, 0);
const starsSpent = () => SAVE.tree.reduce((a, id) => a + ((TREE.find((n) => n.id === id) || {}).cost || 0), 0);
const starsFree = () => starsTotal() - starsSpent();
// the number sent to the score board: every star is worth 1000, plus 50 for each wave of the best hard run
const boardScore = () => starsTotal() * 1000 + SAVE.bestHard * 50;
const isNew = () => starsTotal() === 0 && !SAVE.best.some((b) => b > 0);
const mapOpen = (i) => i === 0 || SAVE.stars[i - 1] > 0;
const hardOpen = (i) => SAVE.stars[i] > 0;

// ---- the upgrade tree
const has = (id) => SAVE.tree.includes(id);
const perk = (id) => (has(id) ? TREE.find((n) => n.id === id).v : 0);
// a node can be bought when the one above it in its branch is owned and the stars are there
function nodeState(n) {
  if (has(n.id)) return "owned";
  const col = TREE.filter((x) => x.col === n.col), k = col.indexOf(n);
  if (k > 0 && !has(col[k - 1].id)) return "locked";
  return starsFree() >= n.cost ? "open" : "poor";
}
function buyNode(n) { if (nodeState(n) !== "open") return false; SAVE.tree.push(n.id); saveGame(); return true; }
function resetTree() { SAVE.tree = []; saveGame(); }

// A battle ended. Returns what the card shows: { stars, gained (new stars), first (first clear of this map) }.
function recordBattle(mi, hard, won, wave, lives, livesMax) {
  const before = starsTotal(), list = hard ? SAVE.hard : SAVE.stars, first = won && !list[mi];
  let stars = 0;
  if (won) { const part = lives / livesMax * RULES.lives; stars = part >= RULES.stars[2] ? 3 : part >= RULES.stars[1] ? 2 : 1; }
  if (stars > list[mi]) list[mi] = stars;
  if (!hard) SAVE.best[mi] = Math.max(SAVE.best[mi] || 0, wave);
  else SAVE.bestHard = Math.max(SAVE.bestHard, wave);
  saveGame();
  ZS.submitScore(boardScore());
  return { stars, gained: starsTotal() - before, first };
}
function sawEnemy(kind) { if (SAVE.seen.includes(kind)) return false; SAVE.seen.push(kind); return true; }
