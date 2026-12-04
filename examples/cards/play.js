// play.js: the rules and the round: betting, the deal, the dealer's peek, hit / stand / double / split, the dealer drawing
// to 17, paying out (blackjack 3:2) and the streak. Timed steps go through a small queue (later) so every card has its beat.
let state, chips, shown, bet, lastBet, hands, dealer, tableCards, active, seq, msg, msgT, msgCol, focus;
let streak, bestStreak, handsPlayed, handsWon, peak, room, overT, won, newBest;

function later(t, fn) { seq.push({ t, fn }); }
function seqUpdate(dt) {
  if (!seq.length) return;
  seq[0].t -= dt;
  if (seq[0].t <= 0) { const s = seq.shift(); if (s.fn) s.fn(); }
}
function say(text, col = WHITE) { msg = text; msgT = 0; msgCol = col; }
const cardsOf = (h, faceOnly = false) => h.cards.filter((o) => !faceOnly || o.face).map((o) => o.c);
const betSpot = (h) => ({ x: h.cx - 100, y: 248 });
const betLimits = () => ({ min: room.min, max: Math.min(room.max, chips) });

// ---------- cards on the table ----------
function dealTo(h, faceUp, sideways = false) {
  const o = { c: nextCard(), x: SHOE.x, y: SHOE.y, s: 0.5, rot: -0.2, tx: 0, ty: 0, trot: 0, face: false, from: false, wantFace: faceUp, flipT: 1, sideways, gone: false };
  h.cards.push(o); tableCards.push(o);
  layoutCards(); ZS.sound("click");
}
// Where every card should be: the dealer's hand at the top, one or two player hands below. They slide there.
function layoutCards() {
  dealer.cards.forEach((o, i) => { o.tx = 320 - (dealer.cards.length - 1) * 14 + i * 28; o.ty = 76; o.trot = 0; });
  const centers = hands.length > 1 ? [200, 440] : [320];
  hands.forEach((h, k) => {
    h.cx = centers[k];
    const n = h.cards.length;
    h.cards.forEach((o, i) => { o.tx = h.cx - (n - 1) * 12 + i * 24 + (o.sideways ? 14 : 0); o.ty = 244 + (o.sideways ? 6 : 0); o.trot = o.sideways ? Math.PI / 2 : 0; });
  });
}
function flip(o, face) { if (o.face === face) return; o.from = o.face; o.face = face; o.flipT = 0; }
function cardsUpdate(dt) {
  for (const o of tableCards) {
    const k = Math.min(1, dt * 11);
    o.x += (o.tx - o.x) * k; o.y += (o.ty - o.y) * k; o.rot += (o.trot - o.rot) * k; o.s += ((o.gone ? 0.6 : 1) - o.s) * k;
    if (o.flipT < 1) o.flipT = Math.min(1, o.flipT + dt / 0.24);
    if (o.wantFace && !o.face && Math.hypot(o.tx - o.x, o.ty - o.y) < 12) { o.wantFace = false; flip(o, true); ZS.sound("step"); }
  }
  tableCards = tableCards.filter((o) => !(o.gone && Math.hypot(o.tx - o.x, o.ty - o.y) < 4 && o.flipT >= 1));
}
function sweepTable() {
  for (const o of tableCards) { o.tx = DISCARD.x; o.ty = DISCARD.y; o.trot = 1.45; o.wantFace = false; flip(o, false); o.gone = true; }
  discards += tableCards.length;
}
function revealHole() { const o = dealer.cards[1]; if (o && !o.face) { flip(o, true); o.wantFace = false; ZS.sound("click"); } }

// ---------- betting ----------
function setBet(v) {
  const { min, max } = betLimits();
  const nb = ZS.clamp(v, min, Math.max(min, max));
  if (nb !== bet) { bet = nb; ZS.sound("click"); }
}
function stepBet(dir) {
  const steps = BET_STEPS.filter((v) => v >= room.min && v <= betLimits().max);
  if (!steps.length) return;
  if (dir > 0) setBet(steps.find((v) => v > bet) ?? steps[steps.length - 1]);
  else setBet([...steps].reverse().find((v) => v < bet) ?? steps[0]);
}
function addChip(v) {
  if (bet + v > betLimits().max) { ZS.sound("hit"); return; }
  flyChips(v, BET_BTNS.find((b) => b.chip === v).cx, 342, 220, 252);
  setBet(bet + v);
}

function deal() {
  if (state !== "bet" || seq.length) return;
  const { min, max } = betLimits();
  bet = ZS.clamp(bet, min, max);
  chips -= bet; lastBet = bet; handsPlayed++;
  sweepTable();
  hands = [{ cards: [], bet, betVis: 0, cx: 320, done: false, doubled: false, result: null, pay: 0 }];
  dealer = { cards: [] };
  const h = hands[0], spot = betSpot(h);
  flyChips(bet, PURSE.x, PURSE.y, spot.x, spot.y + 4, 0, () => { h.betVis = h.bet; });
  state = "deal"; active = 0; say("");
  if (shoe.length < CUT_LEFT) { newShoe(); say("Shuffling a fresh 6-deck shoe...", "#e8d8b8"); later(1.0, null); ZS.sound("explode"); }
  later(0.4, () => dealTo(h, true));
  later(0.3, () => dealTo(dealer, true));
  later(0.3, () => dealTo(h, true));
  later(0.3, () => dealTo(dealer, false));
  later(0.5, afterDeal);
}

// With an ace or a ten showing, the dealer peeks at the hole card for blackjack.
function afterDeal() {
  const up = dealer.cards[0].c, dBJ = isBlackjack(cardsOf(dealer)), pBJ = isBlackjack(cardsOf(hands[0]));
  const go = () => {
    if (dBJ || pBJ) { revealHole(); later(0.6, settle); return; }
    startTurn();
  };
  if (up.v === 1 || up.v === 10) { say("Dealer checks for blackjack...", "#e8d8b8"); later(0.8, go); } else go();
}

// ---------- the player's turn ----------
function canDouble(h) { return !!h && h.cards.length === 2 && !h.doubled && chips >= h.bet; }
function canSplit(h) { return !!h && hands.length === 1 && h.cards.length === 2 && h.cards[0].c.rank === h.cards[1].c.rank && chips >= h.bet; }
function enabledActions() { const h = hands[active]; return { hit: true, stand: true, double: canDouble(h), split: canSplit(h) }; }
function startTurn() {
  state = "play";
  const h = hands[active], t = handTotal(cardsOf(h)).total;
  focus = t >= 17 ? "stand" : "hit";
  const opts = canSplit(h) ? "Hit, Stand, Double or Split?" : canDouble(h) ? "Hit, Stand or Double?" : "Hit or Stand?";
  say(hands.length > 1 ? `Hand ${active + 1}: ${opts}` : opts);
}
function act(id) {
  if (state !== "play" || seq.length) return;
  const h = hands[active], ok = enabledActions();
  if (!ok[id]) { ZS.sound("hit"); return; }
  btnPress[id] = 0.12;
  if (id === "hit") { dealTo(h, true); later(0.4, () => checkHand(h, false)); }
  else if (id === "stand") { h.done = true; ZS.sound("click"); nextHand(); }
  else if (id === "double") {
    chips -= h.bet; const spot = betSpot(h);
    flyChips(h.bet, PURSE.x, PURSE.y, spot.x + 18, spot.y + 4, 0, () => { h.betVis = h.bet; });
    h.bet *= 2; h.doubled = true; say("Double! One card.", GOLD);
    dealTo(h, true, true); later(0.5, () => checkHand(h, true));
  } else if (id === "split") {
    chips -= h.bet;
    const h2 = { cards: [h.cards.pop()], bet: h.bet, betVis: 0, cx: 440, done: false, doubled: false, result: null, pay: 0 };
    hands.push(h2); layoutCards();
    const spot = betSpot(h2);
    flyChips(h2.bet, PURSE.x, PURSE.y, spot.x, spot.y + 4, 0, () => { h2.betVis = h2.bet; });
    say("Split! Two hands", GOLD); ZS.sound("powerup");
    const aces = h.cards[0].c.rank === "A";
    later(0.4, () => dealTo(h, true));
    later(0.4, () => dealTo(h2, true));
    later(0.45, () => {
      if (aces) { h.done = h2.done = true; say("Split aces get one card each", "#e8d8b8"); later(0.6, nextHand); }
      else { active = 0; nextHand(); }
    });
  }
}
// After a card: bust, 21 (stands by itself), or your move again.
function checkHand(h, last) {
  const t = handTotal(cardsOf(h)).total;
  if (t > 21) {
    h.done = true; h.result = "bust";
    const spot = betSpot(h); flyChips(h.betVis || h.bet, spot.x, spot.y + 4, TRAY.x, TRAY.y, 0.25); h.betVis = 0;
    say(`Bust! ${t} is over 21`, "#ff9f94"); ZS.sound("hurt"); addShake(4, 0.2);
    later(0.7, nextHand); return;
  }
  if (t === 21 || last) { h.done = true; later(0.3, nextHand); return; }
  startTurn();
}
// The next hand that still needs a move (a split hand on 21 stands by itself), else the dealer.
function nextHand() {
  while (active < hands.length && (hands[active].done || handTotal(cardsOf(hands[active])).total === 21)) { hands[active].done = true; active++; }
  if (active < hands.length) { startTurn(); return; }
  active = hands.length - 1;
  state = "dealer"; say("");
  later(0.55, () => { revealHole(); });
  later(0.6, dealerStep);
}
// The dealer draws to 16 and stands on every 17 (soft ones too).
function dealerStep() {
  const allBust = hands.every((h) => h.result === "bust"), t = handTotal(cardsOf(dealer)).total;
  if (allBust || t >= 17) { later(0.35, settle); return; }
  dealTo(dealer, true);
  later(0.65, dealerStep);
}

// ---------- paying out ----------
function settle() {
  state = "settle";
  const dc = cardsOf(dealer), d = handTotal(dc).total, dBJ = isBlackjack(dc), dBust = d > 21;
  let back = 0, staked = 0;
  hands.forEach((h, k) => {
    staked += h.bet;
    const p = handTotal(cardsOf(h)).total, pBJ = hands.length === 1 && isBlackjack(cardsOf(h)), spot = betSpot(h);
    let res = h.result, pay = 0;
    if (res !== "bust") {
      if (pBJ && !dBJ) { res = "bj"; pay = h.bet + Math.floor(h.bet * 1.5); }
      else if (pBJ && dBJ) { res = "push"; pay = h.bet; }
      else if (dBJ) res = "lose";
      else if (dBust || p > d) { res = "win"; pay = h.bet * 2; }
      else if (p === d) { res = "push"; pay = h.bet; }
      else res = "lose";
    }
    h.result = res; h.pay = pay; back += pay;
    const stake = h.betVis || h.bet, delay = k * 0.3;
    if (res === "win" || res === "bj") {
      // the dealer pays from the tray into your circle, then it all slides to you
      flyChips(pay - h.bet, TRAY.x, TRAY.y, spot.x + 22, spot.y + 4, delay, () => {
        h.betVis = 0;
        flyChips(pay, spot.x + 10, spot.y + 4, PURSE.x, PURSE.y, 0.35, () => { hudBump = 1; });
      });
      sparkle(h.cx, 240, res === "bj" ? 30 : 16);
      pop(spot.x, spot.y - 46, "+" + fmtN(pay - h.bet), GREEN, res === "bj" ? 28 : 24);
    } else if (res === "push") { flyChips(stake, spot.x, spot.y + 4, PURSE.x, PURSE.y, delay, () => { hudBump = 1; }); h.betVis = 0; }
    else if (res === "lose") { flyChips(stake, spot.x, spot.y + 4, TRAY.x, TRAY.y, delay); h.betVis = 0; }
  });
  chips += back;
  const net = back - staked;
  let bonus = 0;
  if (net > 0) {
    streak++; handsWon++; bestStreak = Math.max(bestStreak, streak);
    if (streak >= 3) { bonus = Math.min(30, (streak - 2) * 5); chips += bonus; later(0.5, () => pop(560, 40, `Streak bonus +${bonus}`, GREEN, 18)); }
  } else if (net < 0) streak = 0;
  // the line that says what happened
  const h0 = hands[0], p0 = handTotal(cardsOf(h0)).total, money = net > 0 ? ` +${fmtN(net + bonus)}` : net < 0 ? ` -${fmtN(-net)}` : "";
  let text;
  if (hands.length > 1) {
    const w = { win: "Win", bj: "Win", push: "Push", lose: "Lose", bust: "Bust" };
    text = `${dBust ? "Dealer busts! " : ""}${w[hands[0].result]} and ${w[hands[1].result]}${money}`;
  } else if (h0.result === "bj") text = `Blackjack! Pays 3 to 2${money}`;
  else if (h0.result === "win") text = dBust ? `Dealer busts!${money}` : `${p0} beats ${d}.${money}`;
  else if (h0.result === "push") text = dBJ ? "Both blackjack: push" : `Push at ${p0}. Bet back`;
  else if (h0.result === "lose") text = dBJ ? "Dealer has blackjack" : `Dealer's ${d} beats ${p0}`;
  else text = `Bust${money}`;
  say(text, net > 0 ? GREEN : net < 0 ? "#ff9f94" : WHITE);
  if (net > 0) { ZS.sound(h0.result === "bj" ? "powerup" : "win"); if (h0.result === "bj") flash(0.3, "255,214,90"); }
  else if (net < 0 && !hands.every((h) => h.result === "bust")) ZS.sound("hurt");
  later(1.1, afterSettle);
}

function afterSettle() {
  peak = Math.max(peak, chips);
  if (chips >= GOAL || chips < MIN_CHIP) { endTable(chips >= GOAL); return; }
  const r = roomFor(chips);
  if (r !== room) {
    const up = r.from > room.from; room = r;
    say(up ? `Welcome to the ${r.name}: bets ${r.min} to ${r.max}` : `Back to the ${r.name}`, up ? GOLD : "#e8d8b8");
    if (up) { ZS.sound("powerup"); sparkle(320, 120, 30); }
  }
  state = "bet";
  const { min, max } = betLimits();
  bet = ZS.clamp(lastBet, min, max);
}

function endTable(win) {
  state = "over"; overT = 0; won = win;
  newBest = peak > (ZS.store.best || 0);
  ZS.store.best = Math.max(ZS.store.best || 0, peak);
  if (win) ZS.store.tables = (ZS.store.tables || 0) + 1;
  ZS.save({ best: ZS.store.best, tables: ZS.store.tables || 0 });
  ZS.submitScore(peak); // the board ranks the most chips reached in a run
  if (win) { ZS.sound("win"); flash(0.4, "255,214,90"); for (let i = 0; i < 4; i++) sparkle(160 + i * 110, 120, 24); }
  else { ZS.sound("lose"); addShake(5, 0.3); }
}
