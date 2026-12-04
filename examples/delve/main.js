// main.js: ties it together: which screen is up (the dungeon run or the village), the frame loop, the order
// things are drawn in, and what the playtest bots see (floor 4, a busy fight room, a build of five powers).

const G = { screen: "run", sawSave: false };
const BOT_BUILD = ["twin", "burn", "chain", "orbit", "quick"];

function botRun() {
  G.screen = "run";
  startRun({ floor: 4, powers: BOT_BUILD });
  const room = FL.rooms.find((r) => r.type === "fight") || FL.rooms[0];
  enterRoom(room, null);
}
function newRun() { G.screen = "run"; startRun({}); }

ZS.start(() => {
  loadGame(); G.sawSave = !!ZS.saved;
  ZS.load(BAKE_DUNGEON.map((n) => "dungeon/" + n + ".png").concat(BAKE_TOWN.map((n) => "town/" + n + ".png"), HEROES.map((h) => h.sprite), MONSTERS.map((m) => m.sprite), ["ui/panel_brown.png", "town/coin.png"]));
  if (ZS.bot) botRun();
  else if (SAVE.runs === 0 && SAVE.coins === 0) newRun();     // a first visit starts playing at once
  else openVillage();
});

function update(dt) {
  // a save that arrives a moment late (a slow page) is still used, as long as nothing was written yet
  if (!G.sawSave && !SAVE.wrote && ZS.saved && !ZS.bot) { G.sawSave = true; loadGame(); if (G.screen === "run" && R.time < 5 && SAVE.runs > 0) openVillage(); }
  const run = G.screen === "run";
  readInput(run ? !CARD.type && R.state === "play" && R.fadeDir <= 0 : !PANEL.type, dt);
  fxUpdate(dt);
  if (!run) { villageUpdate(dt); return; }
  if (CARD.type) cardUpdate(dt);
  else if (IN.pause && R.state === "play" && !R.fadeDir) openPause();
  else runUpdate(dt);
}
function draw(ctx) {
  ctx.clearRect(0, 0, ZS.W, ZS.H);
  if (G.screen !== "run") { villageDraw(ctx); return; }
  runDraw(ctx); drawOverlays(ctx);
  if (R.state !== "results") drawHud(ctx);
  drawToast(ctx); cardDraw(ctx);
}
ZS.loop(update, draw);
