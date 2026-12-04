// main.js: Lucky 21. Blackjack against the dealer: start with 200 chips, reach 1,000 to win the table, run out and it's
// over. The round setup, the input (taps on the buttons, or keys), and the drawing order.

ZS.load(["cards/card_back.png", ...SUITS.flatMap((s) => RANKS.map((r) => `cards/card_${s}_${r}.png`))]);

ZS.start(() => {
  // Bests kept between visits: ZS.saved is ready when this runs (not while the file is still loading); copied into ZS.store once.
  const kept = ZS.saved || {};
  for (const k of ["best", "tables"]) if (ZS.store[k] == null && kept[k] != null) ZS.store[k] = kept[k];
  chips = START_CHIPS; shown = chips; bet = 10; lastBet = 10;
  hands = []; dealer = { cards: [] }; tableCards = []; active = 0; seq = [];
  streak = 0; bestStreak = 0; handsPlayed = 0; handsWon = 0; peak = chips; room = roomFor(chips);
  overT = 0; won = false; newBest = false; focus = "hit"; btnPress = {};
  fxReset(); newShoe();
  state = "bet";
  say("Reach 1,000 chips to win the table!", "#e8d8b8");
  later(0.6, deal); // the first hand deals itself, so there are cards on the table at once
});

function betInput() {
  const { min, max } = betLimits();
  if (ZS.pointer.pressed) {
    const b = btnAt(BET_BTNS, ZS.pointer.x, ZS.pointer.y);
    if (b) {
      btnPress[b.id] = 0.12;
      if (b.chip) addChip(b.chip);
      else if (b.id === "clear") setBet(min);
      else deal();
      return;
    }
  }
  CHIP_VALUES.forEach((v, i) => { if (ZS.pressed(String(i + 1))) addChip(v); });
  if (ZS.pressed("up") || ZS.pressed("right")) stepBet(1);
  if (ZS.pressed("down") || ZS.pressed("left")) stepBet(-1);
  if (ZS.pressed("c") || ZS.pressed("backspace")) setBet(min);
  if (bet > max) setBet(max);
  if (ZS.pressed("start") || ZS.pressed("a")) { btnPress.deal = 0.12; deal(); }
}

function playInput() {
  if (ZS.pointer.pressed) {
    const b = btnAt(PLAY_BTNS, ZS.pointer.x, ZS.pointer.y);
    if (b) { focus = b.id; act(b.id); return; }
  }
  for (const [k, id] of [["h", "hit"], ["s", "stand"], ["d", "double"], ["p", "split"]]) if (ZS.pressed(k)) { act(id); return; }
  // arrows move the focus between the buttons you can use; Enter / Space presses it
  const ok = enabledActions(), ids = PLAY_BTNS.map((b) => b.id).filter((id) => ok[id]);
  const dir = (ZS.pressed("right") ? 1 : 0) - (ZS.pressed("left") ? 1 : 0);
  if (dir && ids.length) { const i = ids.indexOf(focus); focus = ids[(i + dir + ids.length) % ids.length]; ZS.sound("click"); }
  if (!ok[focus]) focus = "hit";
  if (ZS.pressed("start") || ZS.pressed("a")) act(focus);
}

ZS.loop((dt) => {
  fxUpdate(dt); cardsUpdate(dt); seqUpdate(dt);
  msgT += dt;
  shown += (chips - shown) * Math.min(1, dt * 6); if (Math.abs(chips - shown) < 0.5) shown = chips;
  for (const k in btnPress) btnPress[k] -= dt;
  if (state === "over") {
    overT += dt;
    if (ZS.bot && overT > 1) ZS.restart();
    else if (overT > 0.8 && (ZS.pressed("start") || ZS.pressed("a") || ZS.pointer.pressed)) { ZS.sound("click"); ZS.restart(); }
    return;
  }
  if (seq.length) return; // a card or a beat is on its way
  if (state === "bet") betInput();
  else if (state === "play") playInput();
}, (ctx) => {
  const t = ZS.t, [sx, sy] = shakeOffset();
  ctx.save(); ctx.translate(sx, sy);
  drawRoomAndFelt(ctx, room, t);
  drawPrinting(ctx, room);
  drawFixtures(ctx, t);
  // betting circles and the chips in them
  if (state === "bet") {
    drawBetCircle(ctx, 220, 248, room, false);
    drawStack(ctx, 220, 254, bet, 15);
    ZS.text(fmtN(bet), 220, 262, { size: 16, align: "center", color: WHITE });
  } else for (const h of hands) {
    const s = betSpot(h);
    drawBetCircle(ctx, s.x, s.y, room, !h.betVis);
    if (h.betVis) { drawStack(ctx, s.x, s.y + 6, h.betVis, 15); ZS.text(fmtN(h.betVis), s.x, s.y + 14, { size: 16, align: "center", color: WHITE }); }
  }
  // the active hand of a split gets a bobbing marker
  if (state === "play" && hands.length > 1 && hands[active]) {
    const x = hands[active].cx, y = 191 + Math.sin(t * 5) * 1.5;
    ctx.fillStyle = GOLD; ctx.beginPath(); ctx.moveTo(x - 7, y); ctx.lineTo(x + 7, y); ctx.lineTo(x, y + 8); ctx.closePath(); ctx.fill();
  }
  for (const o of tableCards) drawCard(ctx, o);
  drawPlaques(ctx);
  fxDraw(ctx);
  ctx.restore();
  drawMessage(ctx, t);
  // the buttons along the front of the table
  if (state === "bet" || state === "over") {
    const { min, max } = betLimits(), idle = !seq.length && state === "bet";
    for (const b of BET_BTNS) {
      const can = b.chip ? bet + b.chip <= max : b.id === "clear" ? bet > min : true;
      drawButton(ctx, b, state === "over" || !can ? 0.3 : idle ? 1 : 0.7, idle && b.id === "deal", t);
    }
  } else {
    const mine = state === "play" ? enabledActions() : {}, idle = state === "play" && !seq.length;
    for (const b of PLAY_BTNS) drawButton(ctx, b, state !== "play" ? 0.5 : mine[b.id] ? (idle ? 1 : 0.7) : 0.3, idle && b.id === focus, t);
  }
  // the corners: best run and hand count
  ZS.text("BEST", 16, 322, { size: 16, color: GOLD });
  ZS.text(fmtN(Math.max(ZS.store.best || 0, peak)), 16, 336, { size: 22, color: WHITE });
  ZS.text("HAND", 624, 322, { size: 16, align: "right", color: GOLD });
  ZS.text(String(handsPlayed), 624, 336, { size: 22, align: "right", color: WHITE });
  drawTopBar(ctx);
  flashDraw(ctx);
  if (state === "over") drawOver(ctx, t);
});

// The totals: the dealer's (only the cards you can see) and each hand's, with its result once paid.
function drawPlaques(ctx) {
  const dc = dealer.cards.filter((o) => o.face && !o.gone);
  if (dc.length) {
    const last = dealer.cards[dealer.cards.length - 1], cards = dc.map((o) => o.c), tot = handTotal(cards).total;
    const bj = dc.length === 2 && dealer.cards.length === 2 && isBlackjack(cards);
    drawPlaque(ctx, last.tx + 36, 64, bj ? "BLACKJACK" : tot > 21 ? `BUST ${tot}` : totalText(cards), bj ? "bj" : tot > 21 ? "bust" : "");
  }
  for (const h of hands) {
    const shownCards = h.cards.filter((o) => o.face && !o.gone);
    if (!shownCards.length) continue;
    const last = h.cards[h.cards.length - 1], cards = shownCards.map((o) => o.c), tot = handTotal(cards).total;
    const bj = hands.length === 1 && cards.length === 2 && isBlackjack(cards), x = last.tx + (last.sideways ? 50 : 36);
    drawPlaque(ctx, x, 218, bj ? "BLACKJACK" : totalText(cards), tot > 21 ? "bust" : bj ? "bj" : "");
    const look = (state === "settle" || state === "bet" || state === "over") && RESULT_LOOK[h.result];
    if (look) ZS.text(look[0], x + 4, 248, { size: 20, color: look[1] });
  }
}
