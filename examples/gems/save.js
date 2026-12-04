// save.js: what is kept between visits (the stars and best score of every level, how far the map is open, the
// boosters), read with care from ZS.saved (an old or broken save never crashes the game), and the score board number.

const SAVE = { v: 1, stars: [], best: [], reached: 0, boost: { hammer: 0, shuffle: 0, moves: 0 }, gifts: 0, seenMap: false, loaded: false, wrote: false };

// Call inside ZS.start: ZS.saved is not there yet when the scripts first run.
function loadGame() {
  if (SAVE.loaded) return;
  SAVE.loaded = true;
  const s = ZS.saved && typeof ZS.saved === "object" ? ZS.saved : {};
  const n = LEVELS.length;
  SAVE.stars = []; SAVE.best = [];
  for (let i = 0; i < n; i++) {
    SAVE.stars.push(clamp(Math.round(+(Array.isArray(s.stars) ? s.stars[i] : 0)) || 0, 0, 3));
    SAVE.best.push(Math.max(0, Math.round(+(Array.isArray(s.best) ? s.best[i] : 0)) || 0));
  }
  let reached = clamp(Math.round(+s.reached) || 0, 0, n - 1);
  for (let i = 0; i < n; i++) if (SAVE.stars[i] > 0) reached = Math.max(reached, Math.min(n - 1, i + 1)); // a level with stars opens the next
  SAVE.reached = reached;
  const b = s.boost && typeof s.boost === "object" ? s.boost : null;
  for (const k of Object.keys(START_BOOST)) SAVE.boost[k] = b ? clamp(Math.round(+b[k]) || 0, 0, 99) : START_BOOST[k];
  SAVE.gifts = Math.max(0, Math.round(+s.gifts) || 0);
  SAVE.seenMap = !!s.seenMap;
}
function saveGame() {
  SAVE.wrote = true; // from here on ZS.saved is this game's own writing, not a save from an earlier visit
  ZS.save({ v: 1, stars: SAVE.stars, best: SAVE.best, reached: SAVE.reached, boost: SAVE.boost, gifts: SAVE.gifts, seenMap: SAVE.seenMap, t: Date.now() });
}
const totalStars = () => SAVE.stars.reduce((a, b) => a + b, 0);
// the number sent to the score board: every star is worth 1000, plus a hundredth of all best scores
const boardScore = () => totalStars() * 1000 + Math.floor(SAVE.best.reduce((a, b) => a + b, 0) / 100);
const isNew = () => !ZS.saved && totalStars() === 0;

// A level was won with this score. Returns what the win card shows: { stars, newBest, gifts: [booster keys] }.
function recordWin(i, score, stars) {
  const before = totalStars(), newBest = score > (SAVE.best[i] || 0);
  SAVE.stars[i] = Math.max(SAVE.stars[i] || 0, stars);
  if (newBest) SAVE.best[i] = score;
  SAVE.reached = Math.max(SAVE.reached, Math.min(LEVELS.length - 1, i + 1));
  // one booster for every STARS_PER_GIFT stars, in the order of BOOSTERS
  const gifts = [], due = Math.floor(totalStars() / STARS_PER_GIFT);
  while (SAVE.gifts < due) { const k = BOOSTERS[SAVE.gifts % BOOSTERS.length].key; SAVE.boost[k] = Math.min(99, (SAVE.boost[k] || 0) + 1); gifts.push(k); SAVE.gifts++; }
  saveGame();
  if (totalStars() > before || newBest) ZS.submitScore(boardScore());
  return { stars, newBest, gifts, gained: totalStars() - before };
}
