// tree.js: the upgrade tree. Twelve permanent upgrades in three branches, bought from the top down with the
// stars won on the maps. Tap a node to read it, tap Buy to take it; Reset gives every star back.

const TS = { sel: 0, t: 0, back: "map", st: { i: 0 }, pop: 0 };

function openTree() { TS.back = G.screen === "tree" ? TS.back : G.screen; G.screen = "tree"; TS.t = 0; TS.pop = 0; const k = TREE.findIndex((n) => nodeState(n) === "open"); TS.sel = k >= 0 ? k : 0; }
function closeTree() { G.screen = "map"; openMapScreen(); }
function nodeRect(n) { const col = TREE.filter((x) => x.col === n.col), row = col.indexOf(n); return { x: 52 + n.col * 104, y: 80 + row * 55, w: 46, h: 48 }; }
const TREE_BUY = { x: 372, y: 258, w: 112, h: 38 }, TREE_RESET = { x: 492, y: 258, w: 112, h: 38 }, TREE_BACK = { x: 28, y: 310, w: 100, h: 34 };

function treeBuy() {
  const n = TREE[TS.sel];
  if (buyNode(n)) { TS.pop = 1; snd("powerup", 0.25); const r = nodeRect(n); fxBurst(r.x + 23, r.y + 22, 16, COL.gold, 110, 2.2, 0.6); fxRing(r.x + 23, r.y + 22, 10, 40, 0.4, "rgba(255,210,63,0.9)", 3); }
  else snd("click", 0.1);
}
function treeTick(dt) {
  TS.t += dt; TS.pop = Math.max(0, TS.pop - dt * 3);
  if (ZS.bot && TS.t > 1) { closeTree(); return; }
  if (tapped(TREE_BACK) || keyBack() || tapped({ x: 590, y: 12, w: 36, h: 36 })) { snd("click", 0.2); closeTree(); return; }
  for (let i = 0; i < TREE.length; i++) if (tapped(nodeRect(TREE[i]))) { if (TS.sel === i) treeBuy(); else { TS.sel = i; snd("click", 0.15); } return; }
  const n = TREE[TS.sel], col = TREE.filter((x) => x.col === n.col), row = col.indexOf(n);
  const go = (c, r) => { const list = TREE.filter((x) => x.col === (c + 3) % 3); TS.sel = TREE.indexOf(list[clamp(r, 0, list.length - 1)]); IN.keys = true; };
  if (ZS.pressed("left")) go(n.col - 1, row);
  if (ZS.pressed("right")) go(n.col + 1, row);
  if (ZS.pressed("up")) go(n.col, row - 1);
  if (ZS.pressed("down")) go(n.col, row + 1);
  if (tapped(TREE_BUY) || keyGo()) { treeBuy(); return; }
  if ((tapped(TREE_RESET) || ZS.pressed("r")) && SAVE.tree.length) { resetTree(); snd("coin", 0.2); }
}
function drawTree(ctx) {
  drawGround(ctx, 0);
  ctx.fillStyle = "rgba(14,22,30,0.62)"; ctx.fillRect(0, 0, W, H);
  uiPanel(12, 8, 616, 344);
  ZS.text("Upgrades", 30, 14, { size: 34, color: COL.gold });
  uiStar(190, 34, 12, true); ZS.text(starsFree(), 208, 34, { size: 22, baseline: "middle" });
  ZS.text("to spend, of " + starsTotal() + " won", 208 + textW(starsFree(), 22) + 6, 35, { size: 14, baseline: "middle", color: COL.dim });
  uiClose(608, 30);
  uiInset(24, 56, 320, 246);
  for (let c = 0; c < 3; c++) ZS.text(BRANCHES[c], 75 + c * 104, 62, { size: 16, align: "center", color: COL.gold });
  for (const n of TREE) { // the lines between the nodes of a branch
    const r = nodeRect(n), col = TREE.filter((x) => x.col === n.col), row = col.indexOf(n);
    if (row === 0) continue;
    ctx.strokeStyle = has(n.id) ? COL.gold : has(col[row - 1].id) ? "rgba(255,225,170,0.7)" : "rgba(20,12,6,0.6)"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(r.x + 23, r.y - 8); ctx.lineTo(r.x + 23, r.y + 1); ctx.stroke();
  }
  TREE.forEach((n, i) => {
    const r = nodeRect(n), st = nodeState(n), sel = TS.sel === i, bump = sel && TS.pop > 0 ? TS.pop * 3 : 0;
    const b = { x: r.x - bump, y: r.y - bump, w: r.w + bump * 2, h: r.h + bump * 2 };
    const cy = uiSquare(b, { kind: st === "owned" ? "beige" : "brown", off: st === "locked", lit: st === "open" && !sel, focus: sel });
    uiIcon(n.icon, b.x + b.w / 2, cy, 24, st === "owned" ? "#7a4a00" : st === "locked" ? "#8d8d8d" : COL.white);
    if (st === "owned") { ctx.fillStyle = "#2c7a1e"; ctx.beginPath(); ctx.arc(r.x + 40, r.y + 7, 8, 0, TAU); ctx.fill(); uiIcon("checkmark", r.x + 40, r.y + 7, 11); }
    else { ctx.fillStyle = "rgba(20,12,6,0.9)"; rr(ctx, r.x + 28, r.y - 3, 24, 15, 7); ctx.fill(); uiStar(r.x + 35, r.y + 4.5, 5, true); ZS.text(n.cost, r.x + 45, r.y + 5, { size: 13, align: "center", baseline: "middle", color: st === "poor" ? COL.red : COL.white, shadow: false }); }
  });
  // what the picked upgrade does
  const n = TREE[TS.sel], st = nodeState(n);
  uiInset(356, 56, 260, 246);
  uiSquare({ x: 372, y: 70, w: 46, h: 48 }, { kind: st === "owned" ? "beige" : "brown", icon: n.icon, color: st === "owned" ? "#7a4a00" : COL.white });
  fitText(n.name, 428, 70, 176, { size: 22, color: COL.gold });
  ZS.text(BRANCHES[n.col] + " branch", 428, 94, { size: 14, color: COL.dim });
  wrapText(n.says, 228, 16).slice(0, 4).forEach((l, i) => ZS.text(l, 372, 132 + i * 18, { size: 16 }));
  const line = st === "owned" ? ["You own this.", COL.green] : st === "locked" ? ["Buy the upgrade above it first.", COL.dim] : st === "poor" ? ["You need " + n.cost + " star" + (n.cost > 1 ? "s" : "") + ". Win more on the maps.", COL.red] : ["Costs " + n.cost + " star" + (n.cost > 1 ? "s" : "") + ".", COL.white];
  fitText(line[0], 372, 222, 232, { size: 15, color: line[1] });
  uiButton(Object.assign({ label: st === "owned" ? "Owned" : "Buy", icon: st === "owned" ? "checkmark" : "star", kind: "beige", off: st !== "open" }, TREE_BUY));
  uiButton(Object.assign({ label: "Reset", icon: "return", off: !SAVE.tree.length }, TREE_RESET));
  uiButton(Object.assign({ label: "Back", icon: "backward" }, TREE_BACK));
  ZS.text("Three stars a map, and three more on hard. Reset is free.", 140, 320, { size: 14, color: COL.dim });
}
