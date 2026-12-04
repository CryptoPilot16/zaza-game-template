// hud.js: what is around the board while a level is played. The top plaque (moves left, the goals with their
// pictures and counts, the score bar with its three stars, the menu button), the three boosters under the board, and
// the one line of help at the bottom. Also the taps and keys for the boosters and the menu button.

const HUD = {
  moves: { x: 48, y: 53, r: 37 },
  menu: { x: 329, y: 31, r: 19 },
  goalsX: 196, goalsY: 34, goalGap: 66,
  bar: { x: 98, y: 77, w: 250, h: 17 },
  boost: [{ x: 96, y: 524, r: 25 }, { x: 180, y: 524, r: 25 }, { x: 264, y: 524, r: 25 }],
  strip: { x: 16, y: 570, w: 328, h: 26 },
  movesPulse: 0, lastMoves: 0, toast: null,
};

// where a goal's picture sits in the plaque (pieces fly there when they count)
function goalSpot(g) {
  const i = Math.max(0, B.goals.indexOf(g)), n = B.goals.length;
  return { x: HUD.goalsX + (i - (n - 1) / 2) * HUD.goalGap, y: HUD.goalsY };
}
function hudToast(text) { HUD.toast = { text, t: 0 }; }
function boosterIcon(k) { return k === "hammer" ? ART.hammer : k === "shuffle" ? ART.shuffle : ART.plus5; }

// The boosters and the menu button. Returns true when a tap was used here.
function hudInput() {
  if (HUD.toast) { HUD.toast.t += ZS.dt; if (HUD.toast.t > 2.2) HUD.toast = null; }
  if (B.moves !== HUD.lastMoves) { HUD.lastMoves = B.moves; HUD.movesPulse = 1; }
  HUD.movesPulse = Math.max(0, HUD.movesPulse - ZS.dt * 4);
  if (tappedRound(HUD.menu) || ZS.pressed("pause")) {
    IN.used = true;
    if (B.hammer) { B.hammer = false; return true; }
    if (!B.over && !B.won) { fxSnd("click", 0.15); openCard("pause"); }
    return true;
  }
  for (let i = 0; i < BOOSTERS.length; i++) {
    if (tappedRound(HUD.boost[i]) || ZS.pressed(String(i + 1))) { IN.used = true; useBooster(BOOSTERS[i].key); return true; }
  }
  if (B.hammer && ZS.pressed("b")) B.hammer = false;
  return false;
}
function useBooster(k) {
  if (B.phase !== "idle") return;
  if ((SAVE.boost[k] || 0) <= 0) { hudToast("None left. Every " + STARS_PER_GIFT + " stars give a booster."); fxSnd("hurt", 0.08); return; }
  B.idle = 0; B.hint = null; B.sel = null;
  if (k === "hammer") { B.hammer = !B.hammer; fxSnd("click", 0.15); return; }
  B.hammer = false;
  if (k === "shuffle" ? useShuffle() : useExtraMoves()) { SAVE.boost[k]--; saveGame(); }
}
function hammerAt(r, c) { // the hammer was aimed at a cell
  if (useHammer(r, c)) { SAVE.boost.hammer = Math.max(0, SAVE.boost.hammer - 1); B.hammer = false; saveGame(); }
}

function drawHud(ctx) {
  const lv = B.lv, t = ZS.t;
  uiPanel(ctx, 4, 4, 352, 98, { nails: true });
  // moves left, big, in a round hollow
  const m = HUD.moves, low = B.moves <= 5 && !B.won && !B.over;
  ctx.fillStyle = WOOD.edge; ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2); ctx.fill();
  const mg = ctx.createLinearGradient(0, m.y - m.r, 0, m.y + m.r); mg.addColorStop(0, "#2a1608"); mg.addColorStop(1, "#4a2a12");
  ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(m.x, m.y, m.r - 2.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = low ? "rgba(255,110,90," + (0.5 + 0.4 * Math.sin(t * 8)).toFixed(3) + ")" : "rgba(255,220,160,0.25)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(m.x, m.y, m.r - 5, 0, Math.PI * 2); ctx.stroke();
  ZS.text("MOVES", m.x, m.y - 27, { size: 15, align: "center", color: "#ffd23f" });
  ZS.text(String(B.moves), m.x, m.y + 6, { size: Math.round(42 * (1 + HUD.movesPulse * 0.25)), align: "center", baseline: "middle", color: low ? "#ff8a7a" : "#ffffff" });
  // the goals, in a hollow of their own
  uiInset(ctx, 92, 9, 208, 63, 12);
  for (const g of B.goals) {
    const s = goalSpot(g), have = g.type === "score" ? Math.min(B.score, g.need) : g.have, left = Math.max(0, g.need - have), k = 1 + g.pulse * 0.3;
        put(ctx, goalIcon(g), s.x, s.y, (g.type === "score" ? 30 : 36) * k);
    if (left <= 0) uiTick(ctx, s.x, s.y + 28, 16);
    else ZS.text(fmt(left), s.x, s.y + 19, { size: 20, align: "center" });
  }
  // the menu button and the level number
  uiRound(ctx, HUD.menu, { off: false });
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2.5; ctx.lineCap = "round";
  for (const dy of [-5, 0, 5]) { ctx.beginPath(); ctx.moveTo(HUD.menu.x - 7, HUD.menu.y + dy); ctx.lineTo(HUD.menu.x + 7, HUD.menu.y + dy); ctx.stroke(); }
  ZS.text("Level " + lv.n, HUD.menu.x + 19, 54, { size: 16, align: "right", color: "#ffd23f" });
  // the score bar with the three stars on it
  const b = HUD.bar, top = lv.stars[2] * 1.08;
  uiBar(ctx, b.x, b.y, b.w, b.h, B.shown / top, ["#ffe680", "#f09a10"]);
  for (let i = 0; i < 3; i++) put(ctx, B.score >= lv.stars[i] ? ART.star : ART.starOff, b.x + 2 + (b.w - 4) * (lv.stars[i] / top), b.y + b.h / 2 - 1, B.score >= lv.stars[i] ? 22 : 18);
  ZS.text(fmt(B.shown), b.x + 9, b.y + b.h / 2, { size: 16, baseline: "middle" });
  // boosters
  for (let i = 0; i < BOOSTERS.length; i++) {
    const k = BOOSTERS[i].key, n = SAVE.boost[k] || 0, spot = HUD.boost[i];
    uiRound(ctx, spot, { icon: boosterIcon(k), count: n, off: n <= 0 || (B.phase !== "idle" && !(k === "hammer" && B.hammer)), lit: k === "hammer" && B.hammer });
    ZS.text(BOOSTERS[i].name, spot.x, spot.y + 29, { size: 15, align: "center", color: "#ffffff" });
  }
  // one line of help: the level's hint, what the hammer wants, or a note
  const s = HUD.strip;
  let line = lv.hint || goalLine();
  if (B.hammer) line = "Tap any piece to break it. Tap the hammer to cancel.";
  else if (HUD.toast) line = HUD.toast.text;
  else if (low && B.phase === "idle") line = B.moves === 1 ? "Last move!" : "Only " + B.moves + " moves left!";
  uiStrip(ctx, s.x, s.y, s.w, s.h);
  fitText(line, s.x + s.w / 2, s.y + s.h / 2 - 1, s.w - 20, { size: 17, align: "center", baseline: "middle", color: "#ffffff" });
  if (B.hammer) put(ctx, ART.hammer, ZS.pointer.x + 10, ZS.pointer.y - 12 + Math.sin(t * 10) * 2, 30, { rot: Math.sin(t * 10) * 0.2 });
}
function goalLine() { return "Level " + B.lv.n + ": " + B.goals.map((g) => goalWords(g)).join(", "); }
