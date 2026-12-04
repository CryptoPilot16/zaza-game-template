// main.js: ties it together. Which screen is up (the map or a level), starting a level, what happens when one is won
// or lost, the frame loop (input, board, cards) and the drawing order. Also what the playtest bots see: they skip the
// map, start in a mid-game level with special jewels on the board, and the game plays hint moves for them.

const G = { screen: "level", li: 0, card: null, fade: 0, keys: false, wasLevel: false, pending: null, botIdx: 0, botLevels: [8, 18, 14, 27, 33], botT: 0, sawSave: false };

function startLevel(i) {
  i = clamp(i | 0, 0, LEVELS.length - 1);
  G.screen = "level"; G.li = i; G.card = null; G.pending = null; G.fade = 1; G.wasLevel = true;
  fxReset(); HUD.toast = null;
  loadBoard(LEVELS[i]);
  HUD.lastMoves = B.moves; BV.key = "";
  if (ZS.bot) botDress();
}
// The bots' picture should show a lively board: a few special jewels are already on it.
function botDress() {
  const plain = [];
  for (let r = 0; r < B.rows; r++) for (let c = 0; c < B.cols; c++) { const p = B.grid[r][c]; if (isJewel(p) && !p.chain) plain.push([p, r, c]); }
  for (const sp of ["h", "bomb", "v", "rainbow"]) {
    if (!plain.length) break;
    const pick = plain.splice(ZS.randi(0, plain.length - 1), 1)[0], p = pick[0];
    if (sp === "rainbow") { p.kind = "rainbow"; p.color = -1; } else setSpecial(p, sp);
    p.pop = 0;
  }
}
function botNext() { G.botIdx = (G.botIdx + 1) % G.botLevels.length; startLevel(Math.min(LEVELS.length - 1, G.botLevels[G.botIdx])); }

// resolve.js calls these when a level ends; the card opens a moment later so the last blast can be seen
G.levelWon = function () {
  const lv = B.lv, stars = B.score >= lv.stars[2] ? 3 : B.score >= lv.stars[1] ? 2 : 1;
  const res = recordWin(G.li, B.score, stars);
  G.pending = { type: "win", t: 0.7, data: { stars, score: B.score, newBest: res.newBest, gifts: res.gifts } };
  fxConfetti(50);
};
G.levelLost = function () { G.pending = { type: "lose", t: 0.8, data: {} }; fxSnd("lose", 0.2); };

ZS.start(() => {
  buildArt(); buildLevels();
  SAVE.loaded = false; SAVE.wrote = false; loadGame(); G.sawSave = !!ZS.saved;
  fxReset(); G.card = null; G.pending = null; G.wasLevel = false;
  if (ZS.bot) { G.botIdx = 0; startLevel(G.botLevels[0]); }
  else if (isNew()) startLevel(0);          // a first visit starts playing at once
  else openMap();
});

function update(dt) {
  readInput();
  if (ZS.pointer.pressed) G.keys = false;
  for (const k of ["left", "right", "up", "down", " ", "enter", "z", "j"]) if (ZS.pressed(k)) G.keys = true;
  // a save that arrives a moment late (a slow page) is still used, as long as nothing was earned yet
  if (!G.sawSave && !SAVE.wrote && ZS.saved && totalStars() === 0 && B.movesMade === 0 && !ZS.bot) { G.sawSave = true; SAVE.loaded = false; loadGame(); if (!isNew()) openMap(); }
  G.fade = Math.max(0, G.fade - dt * 4);
  fxUpdate(dt);
  if (G.pending) { G.pending.t -= dt; if (G.pending.t <= 0) { const p = G.pending; G.pending = null; if (p.type === "win") fxSnd("powerup", 0.2); openCard(p.type, p.data); } }
  if (G.card) {
    const was = G.screen; updateCard(dt);
    if (!G.card || G.screen !== was) return; // the key that closed the card is not also read by the screen under it
    if (G.screen === "level") updateBoard(dt); else updateMap(dt);
    return;
  }
  if (G.screen === "map") { updateMap(dt); return; }
  if (!hudInput() && !G.card) boardInput();
  updateBoard(dt);
  if (ZS.bot) { // the game plays a good move for the bots whenever the board has come to rest
    G.botT = B.phase === "idle" ? G.botT + dt : 0;
    if (G.botT > 0.35) { const m = bestMove(); if (m) trySwap(m.r1, m.c1, m.r2, m.c2); G.botT = 0; }
  }
}

function draw(ctx) {
  ctx.clearRect(0, 0, ZS.W, ZS.H);
  if (G.screen === "map") drawMap(ctx);
  else if (B.lv) { drawScene(ctx, B.lv.land, 0.1); drawBoard(ctx); drawHud(ctx); }
  drawCard(ctx);
  if (G.fade > 0) { ctx.fillStyle = "rgba(10,6,20," + (G.fade * 0.9).toFixed(3) + ")"; ctx.fillRect(0, 0, ZS.W, ZS.H); }
}
ZS.loop(update, draw);
