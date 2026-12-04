// cards.js: the cards that open over the game. "level" (on the map: the goal, the best, Play), "win" (stars, score,
// a booster gift), "lose" (what was still missing, Retry), "pause", and "scores" (the top players). Every card closes
// by its own round ✕ and by Esc, and its buttons work by tap and by keys (arrows, then Space or Enter).

const CARD = { x: 28, w: 304 };

function openCard(type, data) {
  const c = { type, data: data || {}, t: 0, buttons: [], focus: 0, close: null, h: 300, y: 170 };
  const lv = type === "level" ? LEVELS[c.data.i] : B.lv;
  const mid = CARD.x + CARD.w / 2;
  if (type === "level") { c.h = 216 + lv.goals.length * 28 + (lv.hint ? 44 : 0); c.buttons = [{ id: "play", label: "Play", kind: "main", w: 190, h: 44 }]; c.close = "close"; }
  else if (type === "win") {
    c.h = 368; const last = G.li >= LEVELS.length - 1;
    c.buttons = [{ id: last ? "map" : "next", label: last ? "Back to the map" : "Next level", kind: "main", w: 220, h: 44 }, { id: "retry", label: "Play again", kind: "plain", w: 106, h: 38, row: 1 }, { id: "map", label: "Map", kind: "plain", w: 106, h: 38, row: 1 }];
    if (last) c.buttons.splice(2, 1);
    c.close = "map";
  } else if (type === "lose") {
    c.h = 217 + B.goals.length * 28; const n = SAVE.boost.moves || 0;
    if (n > 0 && B.lost === "Out of moves") c.buttons.push({ id: "more", label: "+" + EXTRA_MOVES + " moves (" + n + " left)", kind: "main", w: 220, h: 44, icon: ART.plus5 });
    c.buttons.push({ id: "retry", label: "Try again", kind: c.buttons.length ? "plain" : "main", w: c.buttons.length ? 106 : 220, h: c.buttons.length ? 38 : 44, row: c.buttons.length ? 1 : 0 });
    c.buttons.push({ id: "map", label: "Map", kind: "plain", w: c.buttons.length > 1 ? 106 : 220, h: 38, row: c.buttons.length > 1 ? 1 : 2 });
    c.close = "map";
  } else if (type === "pause") {
    c.h = 215 + B.goals.length * 28;
    c.buttons = [{ id: "close", label: "Keep playing", kind: "main", w: 220, h: 44 }, { id: "retry", label: "Start over", kind: "plain", w: 106, h: 38, row: 1 }, { id: "map", label: "Map", kind: "plain", w: 106, h: 38, row: 1 }];
    c.close = "close";
  } else { c.h = 360; c.buttons = [{ id: "close", label: "Close", kind: "main", w: 160, h: 40 }]; c.close = "close"; }
  c.y = Math.round((ZS.H - c.h) / 2) - 6;
  // lay the buttons out from the bottom of the card: row 0 on top, then row 1 (two side by side), then row 2
  const rows = [[], [], []]; for (const b of c.buttons) rows[b.row || 0].push(b);
  let y = c.y + c.h - 18;
  for (let r = 2; r >= 0; r--) {
    if (!rows[r].length) continue;
    const h = rows[r][0].h, total = rows[r].reduce((a, b) => a + b.w, 0) + (rows[r].length - 1) * 8; let x = mid - total / 2;
    y -= h; for (const b of rows[r]) { b.x = x; b.y = y; x += b.w + 8; }
    y -= 9;
  }
  c.closeBtn = { x: CARD.x + CARD.w - 8, y: c.y + 8, r: 18 };
  c.lv = lv; G.card = c;
  return c;
}
function closeCard() { G.card = null; }

function cardAction(id) {
  const c = G.card; if (!c) return;
  fxSnd("click", 0.15);
  if (id === "close") { closeCard(); return; }
  if (id === "play") { closeCard(); startLevel(c.data.i); return; }
  if (id === "next") { closeCard(); startLevel(Math.min(LEVELS.length - 1, G.li + 1)); return; }
  if (id === "retry") { closeCard(); startLevel(G.li); return; }
  if (id === "map") { closeCard(); openMap(); return; }
  if (id === "more") { if ((SAVE.boost.moves || 0) > 0 && useExtraMoves()) { SAVE.boost.moves--; saveGame(); closeCard(); } return; }
}

function updateCard(dt) {
  const c = G.card; if (!c) return;
  c.t += dt; IN.used = true; // a card takes every tap
  if (c.type === "win" && c.t < 2.2) { const was = Math.floor((c.t - dt - 0.35) / 0.4), now = Math.floor((c.t - 0.35) / 0.4); if (now > was && now >= 0 && now < c.data.stars) { fxSnd("coin", 0.22); } }
  if (ZS.bot) { // the playtest bots never sit on a card
    if (c.t > 1.1) { if (c.type === "win" || c.type === "lose") { closeCard(); botNext(); } else cardAction(c.type === "level" ? "play" : "close"); }
    return;
  }
  if (c.t < 0.25) return;
  const n = c.buttons.length;
  if (n) {
    if (ZS.pressed("down") || ZS.pressed("right")) c.focus = (c.focus + 1) % n;
    if (ZS.pressed("up") || ZS.pressed("left")) c.focus = (c.focus + n - 1) % n;
  }
  if (ZS.pressed("pause") && c.close) { cardAction(c.close); return; }
  if (pressKey() && n) { cardAction(c.buttons[c.focus].id); return; }
  if (IN.tap) {
    const P = ZS.pointer;
    if (c.close && Math.hypot(P.x - c.closeBtn.x, P.y - c.closeBtn.y) <= c.closeBtn.r + 6) { cardAction(c.close); return; }
    for (const b of c.buttons) if (inRect(b, P.x, P.y) && inRect(b, IN.sx, IN.sy)) { cardAction(b.id); return; }
  }
}

function goalRows(ctx, goals, x, y, w, left) { // a list of goals: picture, words (or what is still missing)
  goals.forEach((g, i) => {
    const gy = y + i * 28;
    put(ctx, goalIcon(g), x + 16, gy + 13, g.type === "score" ? 24 : 28);
    let words = goalWords(g);
    if (left) { const have = g.type === "score" ? Math.min(B.score, g.need) : g.have, miss = Math.max(0, g.need - have); words = miss <= 0 ? words : g.type === "score" ? fmt(miss) + " points short" : miss + " to go: " + words; if (miss <= 0) uiTick(ctx, x + w - 14, gy + 13, 14); }
    fitText(words, x + 36, gy + 13, w - (left ? 62 : 42), { size: 18, baseline: "middle" });
  });
}

function drawCard(ctx) {
  const c = G.card; if (!c) return;
  const k = backOut(Math.min(1, c.t / 0.22)), x = CARD.x, y = c.y, w = CARD.w, mid = x + w / 2, lv = c.lv;
  ctx.fillStyle = "rgba(8,4,16," + (0.6 * Math.min(1, c.t / 0.2)).toFixed(3) + ")"; ctx.fillRect(0, 0, ZS.W, ZS.H);
  ctx.save(); ctx.translate(mid, y + c.h / 2); ctx.scale(0.85 + 0.15 * k, 0.85 + 0.15 * k); ctx.translate(-mid, -(y + c.h / 2));
  uiPanel(ctx, x, y, w, c.h, { nails: true, r: 16 });
  if (c.type === "level") {
    const i = c.data.i, st = SAVE.stars[i] || 0;
    ZS.text("Level " + lv.n, mid, y + 14, { size: 32, align: "center", color: "#ffd23f" });
    fitText(lv.name, mid, y + 48, w - 60, { size: 20, align: "center", color: "#ffffff" });
    uiInset(ctx, x + 16, y + 78, w - 32, 12 + lv.goals.length * 28, 10);
    goalRows(ctx, lv.goals, x + 22, y + 84, w - 44, false);
    const my = y + 100 + lv.goals.length * 28;
    ZS.text("Moves", x + 26, my, { size: 18, color: "#ffd23f" }); ZS.text(String(lv.moves), x + 76, my, { size: 18 });
    if (st > 0) { uiStars(ctx, x + w - 66, my + 10, 22, st, null, 22); }
    ZS.text(st > 0 ? "Best " + fmt(SAVE.best[i] || 0) : "Not played yet", x + 26, my + 22, { size: 18, color: st > 0 ? "#ffffff" : "#e8d0a8" });
    if (lv.hint) { const lines = wrapText(lv.hint, w - 52, 16).slice(0, 2); lines.forEach((s, n) => ZS.text(s, mid, my + 50 + n * 17, { size: 16, align: "center", color: "#f6e2b0" })); }
  } else if (c.type === "win") {
    const d = c.data, done = G.li >= LEVELS.length - 1;
    fitText(done ? "You finished Glintwood!" : "Level " + lv.n + " clear!", mid, y + 14, w - 60, { size: 32, align: "center", color: "#ffd23f" });
    uiStars(ctx, mid, y + 92, 66, d.stars, Math.max(0, (c.t - 0.35) / 0.4), 76);
    uiInset(ctx, x + 40, y + 136, w - 80, 58, 10);
    ZS.text("SCORE", mid, y + 141, { size: 15, align: "center", color: "#ffd23f" });
    ZS.text(fmt(Math.min(d.score, d.score * Math.min(1, c.t / 0.9))), mid, y + 153, { size: 34, align: "center" });
    const note = d.newBest ? "A new best!" : "Best " + fmt(SAVE.best[G.li] || 0);
    ZS.text(note, mid, y + 200, { size: 18, align: "center", color: d.newBest ? "#ffd23f" : "#e8d0a8" });
    if (d.gifts.length) { // boosters earned with the new stars
      const gw = d.gifts.length * 34, gx = mid - gw / 2 - 40;
      ZS.text("You got", gx, y + 228, { size: 18, color: "#ffffff" });
      d.gifts.forEach((gk, n) => put(ctx, boosterIcon(gk), mid - gw / 2 + 34 + n * 34, y + 236 + Math.sin(ZS.t * 5 + n) * 2, 30));
    } else {
      const need = STARS_PER_GIFT - (totalStars() % STARS_PER_GIFT);
      ZS.text(need + (need === 1 ? " more star" : " more stars") + " for a booster", mid, y + 226, { size: 16, align: "center", color: "#e8d0a8" });
    }
  } else if (c.type === "lose") {
    ZS.text(B.lost || "Out of moves", mid, y + 14, { size: 32, align: "center", color: "#ffd23f" });
    ZS.text("So close! Still to do:", mid, y + 52, { size: 18, align: "center", color: "#ffffff" });
    uiInset(ctx, x + 16, y + 80, w - 32, 12 + B.goals.length * 28, 10);
    goalRows(ctx, B.goals, x + 22, y + 86, w - 44, true);
  } else if (c.type === "pause") {
    ZS.text("Level " + lv.n, mid, y + 14, { size: 32, align: "center", color: "#ffd23f" });
    fitText(lv.name, mid, y + 48, w - 60, { size: 20, align: "center", color: "#ffffff" });
    uiInset(ctx, x + 16, y + 78, w - 32, 12 + B.goals.length * 28, 10);
    goalRows(ctx, B.goals, x + 22, y + 84, w - 44, true);
  } else { // the score board
    ZS.text("Top players", mid, y + 14, { size: 32, align: "center", color: "#ffd23f" });
    const list = Array.isArray(ZS.scores) ? ZS.scores.slice(0, 7) : [];
    uiInset(ctx, x + 16, y + 56, w - 32, 200, 10);
    if (!list.length) { ZS.text("No scores yet.", mid, y + 130, { size: 20, align: "center" }); ZS.text("Win a level to be the first!", mid, y + 154, { size: 17, align: "center", color: "#e8d0a8" }); }
    list.forEach((e, n) => {
      const ry = y + 64 + n * 27;
      ZS.text(String(n + 1), x + 30, ry, { size: 20, color: "#ffd23f" });
      fitText(String(e.name || "Player"), x + 52, ry, 150, { size: 20, color: e.name === ZS.player ? "#ffd23f" : "#ffffff" });
      ZS.text(fmt(e.score), x + w - 28, ry, { size: 20, align: "right" });
    });
    put(ctx, ART.star, x + 34, y + 276, 24);
    ZS.text(totalStars() + " stars", x + 50, y + 266, { size: 20 });
    ZS.text("Your score " + fmt(boardScore()), x + w - 22, y + 266, { size: 20, align: "right" });
  }
  c.buttons.forEach((b, i) => uiButton(ctx, b, !ZS.bot && i === c.focus && G.keys));
  if (c.close) uiClose(ctx, c.closeBtn);
  ctx.restore();
}
