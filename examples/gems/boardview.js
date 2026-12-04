// boardview.js: draws the board. The frame and tiles (painted once per level into an off-screen canvas, following
// the level's shape), the ice, every piece with its little motions (landing bounce, pop, wiggle, glints, the pulse of
// special jewels), pieces that are leaving, the selection, the keyboard cursor and the hint.

const BV = { plate: null, key: "", pad: 16 };

// The frame hugs the shape of the level: every cell is drawn a bit bigger in the frame's colours, then the tiles on top.
function buildPlate() {
  const lv = B.lv, land = LANDS[lv.land] || LANDS[0], pad = BV.pad, key = lv.n + ":" + lv.land + ":" + lv.board.join("");
  if (BV.key === key && BV.plate) return;
  const w = COLS * CELL + pad * 2, h = ROWS * CELL + pad * 2 + 8;
  const cv = BV.plate || (BV.plate = mkCanvas(w * 2, h * 2)), g = cv.getContext("2d");
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.setTransform(2, 0, 0, 2, 0, 0);
  const x0 = B.ox - BOARD_X + pad, y0 = B.oy - BOARD_Y + pad;
  // one pass = every cell as a square, filled and stroked with a thick round line: together they make ONE smooth outline
  const pass = (grow, col, dy) => {
    g.fillStyle = col; g.strokeStyle = col; g.lineJoin = "round"; g.lineWidth = grow * 2;
    g.beginPath();
    for (let r = 0; r < B.rows; r++) for (let c = 0; c < B.cols; c++) if (B.open[r][c]) g.rect(x0 + c * CELL, y0 + r * CELL + (dy || 0), CELL, CELL);
    g.fill(); g.stroke();
  };
  pass(9, "rgba(0,0,0,0.3)", 6);                        // the shadow under the board
  pass(9, land.frame[2], 0);                            // dark outline
  pass(7.5, land.frame[0], 0);                          // light edge
  pass(6, land.frame[1], 1);                            // the frame's body
  pass(1.5, mix(land.frame[2], "#000000", 0.35), 0);    // the bed the tiles lie in
  for (let r = 0; r < B.rows; r++) for (let c = 0; c < B.cols; c++) {
    if (!B.open[r][c]) continue;
    const x = x0 + c * CELL, y = y0 + r * CELL;
    rr(g, x + 1, y + 1, CELL - 2, CELL - 2, 6); g.fillStyle = land.tile[(r + c) % 2]; g.fill();
    g.fillStyle = "rgba(255,255,255,0.05)"; rr(g, x + 3, y + 2, CELL - 6, 5, 3); g.fill();
    g.fillStyle = "rgba(0,0,0,0.16)"; rr(g, x + 3, y + CELL - 7, CELL - 6, 5, 3); g.fill();
  }
  BV.key = key;
}

function drawBoard(ctx) {
  if (!B.lv) return;
  buildPlate();
  const t = ZS.t, pad = BV.pad;
  ctx.save(); ctx.translate(FX.sx, FX.sy);
  ctx.drawImage(BV.plate, BOARD_X - pad, BOARD_Y - pad, BV.plate.width / 2, BV.plate.height / 2);
  // ice under the pieces, and the way out for acorns
  for (let r = 0; r < B.rows; r++) for (let c = 0; c < B.cols; c++) if (B.open[r][c] && B.ice[r][c] > 0) put(ctx, ART.ice[B.ice[r][c] > 1 ? 1 : 0], cellX(c), cellY(r), CELL);
  if (goalOf("drops")) for (let c = 0; c < B.cols; c++) {
    let r = B.rows - 1; while (r >= 0 && !B.open[r][c]) r--;
    if (r < 0) continue;
    const x = cellX(c), y = cellY(r) + CELL / 2 + 5 + Math.sin(t * 4 + c) * 1.5;
    ctx.fillStyle = "#ffd23f"; ctx.strokeStyle = "#3d2408"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x - 7, y - 3); ctx.lineTo(x + 7, y - 3); ctx.lineTo(x, y + 5); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  // pieces: the ones at rest first, the moving ones over them
  const moving = [];
  for (let r = 0; r < B.rows; r++) for (let c = 0; c < B.cols; c++) {
    const p = B.grid[r][c]; if (!p) continue;
    if (p.path || p.tw) moving.push(p); else drawPiece(ctx, p, r, c, t);
  }
  // falling pieces are only seen inside the board's cells: they come in from behind the frame
  ctx.save(); ctx.beginPath();
  for (let r = 0; r < B.rows; r++) for (let c = 0; c < B.cols; c++) if (B.open[r][c]) ctx.rect(B.ox + c * CELL - 2, B.oy + r * CELL - 2, CELL + 4, CELL + 4);
  ctx.clip();
  for (const p of moving) if (p.path) drawPiece(ctx, p, -1, -1, t);
  ctx.restore();
  for (const p of moving) if (!p.path) drawPiece(ctx, p, -1, -1, t);
  for (const p of B.dying) {
    const k = clamp(p.dieT / 0.2, 0, 1), s = k < 0.3 ? 1 + k * 0.8 : 1.24 * (1 - (k - 0.3) / 0.7);
    put(ctx, pieceSprite(p), p.x, p.y, CELL * Math.max(0.01, s), { alpha: 1 - k * 0.6 });
    ctx.globalAlpha = (1 - k) * 0.7; ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(p.x, p.y, CELL * 0.2 + k * CELL * 0.4, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
  }
  // the picked jewel, the keyboard cursor, the hammer's aim
  if (B.sel && B.phase === "idle") cellRing(ctx, B.sel.r, B.sel.c, "#ffffff", 2 + Math.sin(t * 8));
  if (B.cursor.on && (B.phase === "idle" || B.phase === "swap")) cellCorners(ctx, B.cursor.r, B.cursor.c, B.cursor.pick ? "#ffffff" : "#ffd23f", B.cursor.pick ? 3 + Math.sin(t * 10) * 2 : 1 + Math.sin(t * 5));
  if (B.hint && B.phase === "idle") drawHint(ctx, t);
  fxDraw(ctx);
  ctx.restore();
  fxDrawTop(ctx);
}

function drawPiece(ctx, p, r, c, t) {
  let x = p.x, y = p.y, sx = 1, sy = 1, alpha = 1, rot = 0;
  if (p.land > 0) { const k = 1 - p.land, w = Math.sin(k * Math.PI * 2) * (1 - k) * 0.2; sy = 1 - w; sx = 1 + w * 0.8; y += (1 - sy) * CELL * 0.42; }
  if (p.pop > 0) { const k = 1 + Math.sin(p.pop * Math.PI) * 0.35; sx *= k; sy *= k; }
  if (p.nudge > 0) x += Math.sin(p.nudge * Math.PI * 5) * 3 * p.nudge;
  const picked = B.phase === "idle" && ((B.sel && B.sel.r === r && B.sel.c === c) || (B.cursor.on && B.cursor.pick && B.cursor.r === r && B.cursor.c === c));
  if (picked) { const k = 1.1 + Math.sin(t * 9) * 0.05; sx *= k; sy *= k; }
  const h = B.hint;
  if (h && B.phase === "idle" && r >= 0) {
    const mine = h.r1 === r && h.c1 === c ? 1 : h.r2 === r && h.c2 === c ? -1 : 0;
    if (mine) { const w = (Math.sin(t * 7) * 0.5 + 0.5) * 4 * mine; x += (h.c2 - h.c1) * w; y += (h.r2 - h.r1) * w; const k = 1.06 + Math.sin(t * 7) * 0.04; sx *= k; sy *= k; }
  }
  if (p.kind === "rainbow") rot = t * 1.6 + p.seed;
  if (p.kind === "drop") { y += Math.sin(t * 3 + p.seed) * 1.2; rot = Math.sin(t * 2.2 + p.seed) * 0.08; }
  if (p.sp === "bomb") { // a soft pulse under a bomb; quick and red when it is about to go off again
    const fast = p.armed, q = 0.5 + 0.5 * Math.sin(t * (fast ? 18 : 5) + p.seed);
    ctx.globalAlpha = alpha * (0.25 + q * 0.35); ctx.fillStyle = fast ? "#ff5a3c" : JEWELS[p.color].light;
    ctx.beginPath(); ctx.arc(x, y, CELL * (0.44 + q * 0.1), 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
    if (fast) { const k = 1 + q * 0.12; sx *= k; sy *= k; }
  }
  put(ctx, pieceSprite(p), x, y, CELL, { rot, alpha, sx, sy });
  if (alpha < 1) return;
  if (p.chain) put(ctx, ART.chain, x, y, CELL);
  if (p.sp === "h" || p.sp === "v") { // small arrows that slide out and back along the blast's line
    const d = 15 + (Math.sin(t * 6 + p.seed) * 0.5 + 0.5) * 3;
    ctx.fillStyle = "#ffffff"; ctx.strokeStyle = "rgba(0,0,0,0.6)"; ctx.lineWidth = 1;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      if (p.sp === "h") { ctx.moveTo(x + s * (d + 4), y); ctx.lineTo(x + s * d, y - 4); ctx.lineTo(x + s * d, y + 4); }
      else { ctx.moveTo(x, y + s * (d + 4)); ctx.lineTo(x - 4, y + s * d); ctx.lineTo(x + 4, y + s * d); }
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }
  if (p.kind === "rainbow") { for (let i = 0; i < 3; i++) { const a = t * 2.4 + i * 2.1 + p.seed; ctx.fillStyle = "#ffffff"; starPath(ctx, x + Math.cos(a) * 17, y + Math.sin(a) * 17, 3.5, 1, 4, 0); ctx.fill(); } }
  // a glint that sweeps over the whole board every few seconds
  if (p.kind === "jewel" && !p.path) {
    const ph = (t * 0.8 - (p.x + p.y * 0.6) / 300 + 20) % 3.4;
    if (ph < 0.3) { const a = Math.sin((ph / 0.3) * Math.PI); ctx.globalAlpha = a; ctx.fillStyle = "#ffffff"; starPath(ctx, x - 7, y - 9, 2 + a * 5, 1.2, 4, ph * 3); ctx.fill(); ctx.globalAlpha = 1; }
  }
}

function cellRing(ctx, r, c, col, grow) {
  const x = B.ox + c * CELL, y = B.oy + r * CELL;
  ctx.lineWidth = 4; ctx.strokeStyle = "rgba(0,0,0,0.5)"; rr(ctx, x - grow, y - grow, CELL + grow * 2, CELL + grow * 2, 9); ctx.stroke();
  ctx.lineWidth = 2; ctx.strokeStyle = col; rr(ctx, x - grow, y - grow, CELL + grow * 2, CELL + grow * 2, 9); ctx.stroke();
}
function cellCorners(ctx, r, c, col, grow) {
  const x = B.ox + c * CELL - grow, y = B.oy + r * CELL - grow, s = CELL + grow * 2, n = 10;
  for (const [w, k] of [[5, "rgba(0,0,0,0.6)"], [2.5, col]]) {
    ctx.lineWidth = w; ctx.strokeStyle = k; ctx.lineCap = "round"; ctx.lineJoin = "round";
    for (const [cx, cy, dx, dy] of [[x, y, 1, 1], [x + s, y, -1, 1], [x, y + s, 1, -1], [x + s, y + s, -1, -1]]) { ctx.beginPath(); ctx.moveTo(cx + dx * n, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * n); ctx.stroke(); }
  }
}
// the hint: a glow on the two jewels, and on the first levels a hand that shows the drag
function drawHint(ctx, t) {
  const h = B.hint, a = 0.35 + 0.3 * Math.sin(t * 7);
  for (const [r, c] of [[h.r1, h.c1], [h.r2, h.c2]]) { ctx.globalAlpha = a; ctx.lineWidth = 3; ctx.strokeStyle = "#ffffff"; rr(ctx, B.ox + c * CELL + 2, B.oy + r * CELL + 2, CELL - 4, CELL - 4, 8); ctx.stroke(); ctx.globalAlpha = 1; }
  if (B.lv.n <= 3 && B.first) {
    const k = (t * 0.9) % 1.3, q = easeInOut(clamp(k / 0.7, 0, 1));
    const x = lerp(cellX(h.c1), cellX(h.c2), q) + 9, y = lerp(cellY(h.r1), cellY(h.r2), q) + 18;
    put(ctx, ART.hand, x, y, 34, { alpha: k > 1.05 ? 1 - (k - 1.05) / 0.25 : 1 });
  }
}
