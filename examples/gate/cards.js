// cards.js: the cards that open over the battle: pause, the win card with its stars, and the lose card. A card
// is closed by its buttons, by its cross and by Esc. Buttons work by tap and by the arrow keys with Space.

const TIPS = [
  "A Chiller beside a Cannon makes every shell count.",
  "Ironclads and Tanks shrug off bullets. Shells, sparks and rockets do the work.",
  "Planes ignore the road. Keep Gunners, Coils or Rockets under their path.",
  "Gold in the bank earns interest every wave.",
  "Call a wave early for bonus gold, when your towers can take it.",
  "One strong tower beats three weak ones: upgrade before you spread out.",
  "Save the Air Strike for a boss or a crowd at the gate.",
];
function openCard(type) { B.card = { type, t: 0, st: { i: 0 }, tip: ZS.pick(TIPS) }; B.aim = -1; closeRing(); if (type === "pause") snd("click", 0.2); }
function closeCard() { B.card = null; }

function cardButtons(c) {
  const y = c.type === "pause" ? 232 : 262, list = [];
  if (c.type === "pause") list.push({ id: "resume", label: "Resume", icon: "forward", kind: "beige" }, { id: "again", label: "Restart", icon: "return" }, { id: "map", label: "Map", icon: "home" });
  else if (c.type === "win") {
    const next = B.mi + 1 < MAPS.length && !B.hard;
    list.push({ id: "map", label: "Map", icon: "home" }, { id: "tree", label: "Upgrades", icon: "star", kind: starsFree() > 0 ? "beige" : "brown" });
    list.push(next ? { id: "next", label: "Next map", icon: "forward", kind: "beige" } : !B.hard ? { id: "hard", label: "Hard mode", icon: "skull", kind: "beige" } : { id: "again", label: "Again", icon: "return" });
  } else list.push({ id: "again", label: "Try again", icon: "return", kind: "beige" }, { id: "tree", label: "Upgrades", icon: "star", off: starsTotal() === 0 }, { id: "map", label: "Map", icon: "home" });
  const w = 100, gap = 8, x0 = W / 2 - (list.length * w + (list.length - 1) * gap) / 2;
  list.forEach((b, i) => { b.x = x0 + i * (w + gap); b.y = y; b.w = w; b.h = 38; });
  return list;
}
function cardAct(id) {
  snd("click", 0.2);
  if (id === "resume") closeCard();
  else if (id === "again") beginBattle(B.mi, B.hard);
  else if (id === "hard") beginBattle(B.mi, true);
  else if (id === "next") beginBattle(B.mi + 1, false);
  else if (id === "tree") { closeCard(); openTree(); }
  else { closeCard(); openMapScreen(); }
}
function cardTick(dt) {
  const c = B.card; if (!c) return;
  c.t += dt;
  if (ZS.bot && c.t > 1.1) { if (c.type === "pause") closeCard(); else beginBattle(0, false); return; }
  if (c.t < 0.25) return;
  const list = cardButtons(c);
  if (c.type === "pause") {
    if (keyBack() || ZS.pressed("pause") || tapped(c.close || { x: -1, y: -1, w: 0, h: 0 })) { closeCard(); return; }
  }
  const i = buttonRow(list, c.st);
  if (i >= 0) cardAct(list[i].id);
  else if (c.type !== "pause" && keyBack()) cardAct("map");
}
function drawCard(ctx) {
  const c = B.card; if (!c) return;
  const a = clamp(c.t * 5, 0, 1), pop = 1 - Math.pow(1 - a, 3);
  ctx.fillStyle = "rgba(10,8,16," + (0.55 * a).toFixed(3) + ")"; ctx.fillRect(0, 0, W, H);
  const pw = 348, ph = c.type === "pause" ? 204 : 262, px = (W - pw) / 2, py = (c.type === "pause" ? 78 : 50) + (1 - pop) * 14;
  ctx.globalAlpha = a;
  uiPanel(px, py, pw, ph);
  if (c.type === "pause") {
    ZS.text("Paused", W / 2, py + 14, { size: 30, align: "center", color: COL.gold });
    c.close = uiClose(px + pw - 20, py + 20);
    uiInset(px + 16, py + 50, pw - 32, 94);
    const lines = ["Tap a pad to build, tap a tower to upgrade or sell.", "Arrows and Space do the same with keys. 1 to 5 pick a tower.", "Q and E are your two powers: tap the map to drop them.", "N calls the next wave early. F is double speed.", B.map.name + (B.hard ? ", hard mode" : "") + ".  Wave " + Math.max(1, B.wave) + " of " + waveCount() + "."];
    lines.forEach((l, i) => fitText(l, W / 2, py + 57 + i * 17, pw - 48, { size: 14, align: "center", color: i === 4 ? COL.gold : COL.white }));
  } else if (c.type === "win") {
    const res = B.result || { stars: 1, gained: 0 };
    ZS.text(B.hard ? "Hard mode won!" : "The gate held!", W / 2, py + 14, { size: 32, align: "center", color: COL.gold });
    ZS.text(B.map.name + (B.hard ? ", hard" : ""), W / 2, py + 46, { size: 15, align: "center", color: COL.dim });
    for (let i = 0; i < 3; i++) { // the stars pop in one after the other
      const t = clamp((c.t - 0.4 - i * 0.35) * 4, 0, 1), on = i < res.stars, sc = on ? (t < 1 ? 0.3 + t * 1.0 : 1) + (t >= 1 ? Math.sin(ZS.t * 3 + i) * 0.03 : 0) : 1;
      uiStar(W / 2 + (i - 1) * 62, py + 100 - (i === 1 ? 8 : 0), 25 * (on ? sc : 1), on && t > 0, B.hard ? "#ff7b5a" : COL.gold);
      if (on && t > 0 && t < 1 && !c["s" + i]) { c["s" + i] = true; snd("coin", 0.25, 0.01); fxBurst(W / 2 + (i - 1) * 62, py + 100, 10, COL.gold, 90, 2, 0.5); }
    }
    uiInset(px + 20, py + 138, pw - 40, 62);
    const row = (label, val, y, col) => { ZS.text(label, px + 34, y, { size: 15, color: COL.dim }); ZS.text(val, px + pw - 34, y, { size: 16, align: "right", color: col || COL.white }); };
    row("Lives left", B.lives + " of " + B.livesMax, py + 144);
    row("Enemies beaten", B.stats.kills, py + 162);
    row(res.gained > 0 ? "New stars to spend" : "Stars to spend", res.gained > 0 ? "+" + res.gained : starsFree(), py + 180, COL.gold);
  } else {
    ZS.text("The gate fell", W / 2, py + 14, { size: 32, align: "center", color: "#ff8a6a" });
    ZS.text(B.map.name + (B.hard ? ", hard" : ""), W / 2, py + 46, { size: 15, align: "center", color: COL.dim });
    uiIcon("suit_hearts_broken", W / 2, py + 92, 44, "#ff6b5a", 0.9);
    ZS.text("You held until wave " + B.wave + " of " + waveCount() + ".", W / 2, py + 122, { size: 17, align: "center" });
    uiInset(px + 20, py + 146, pw - 40, 54);
    ZS.text("Tip", px + 32, py + 152, { size: 14, color: COL.gold });
    wrapText(c.tip, pw - 64, 14).slice(0, 2).forEach((l, i) => ZS.text(l, px + 32, py + 167 + i * 15, { size: 14 }));
  }
  const list = cardButtons(c);
  list.forEach((b, i) => uiButton(b, IN.keys && c.st.i === i));
  ctx.globalAlpha = 1;
}
