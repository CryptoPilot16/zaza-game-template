// input.js: how the player moves jewels. Touch or mouse: drag a jewel towards a neighbour, or tap one and then the
// one beside it. Keys: the arrows move a cursor, Space (or Z, J, Enter) picks the jewel up, an arrow then swaps it
// that way. With the hammer in hand, a tap (or Space) breaks the piece instead.

function cellAt(x, y) {
  const c = Math.floor((x - B.ox) / CELL), r = Math.floor((y - B.oy) / CELL);
  return inB(r, c) ? [r, c] : null;
}
function wake() { B.idle = 0; B.hint = null; }

function boardInput() {
  const P = ZS.pointer;
  if (IN.pressed) {
    IN.cell = IN.used ? null : cellAt(P.x, P.y); IN.swiped = false;
    if (IN.cell) { B.cursor.on = false; B.cursor.pick = false; wake(); }
  }
  if (B.phase !== "idle") { if (IN.released) IN.cell = null; return; }
  // a drag: as soon as the finger has moved far enough, swap that way
  if (IN.cell && (P.down || IN.released) && !IN.swiped && !B.hammer) {
    const dx = P.x - IN.sx, dy = P.y - IN.sy;
    if (Math.max(Math.abs(dx), Math.abs(dy)) > 13) {
      IN.swiped = true;
      const r = IN.cell[0], c = IN.cell[1], dr = Math.abs(dy) > Math.abs(dx) ? Math.sign(dy) : 0, dc = dr ? 0 : Math.sign(dx);
      trySwap(r, c, r + dr, c + dc);
    }
  }
  if (IN.released) {
    if (IN.cell && !IN.swiped && B.phase === "idle") { // a tap on a cell
      const r = IN.cell[0], c = IN.cell[1], p = B.grid[r][c], s = B.sel;
      if (B.hammer) hammerAt(r, c);
      else if (s && Math.abs(s.r - r) + Math.abs(s.c - c) === 1) trySwap(s.r, s.c, r, c);
      else if (s && s.r === r && s.c === c) B.sel = null;
      else if (canMove(p)) { B.sel = { r, c }; fxSnd("click", 0.12); }
      else { B.sel = null; if (p) { p.nudge = 1; fxSnd("click", 0.08); } }
    }
    IN.cell = null;
  }
  // keys
  const dir = ZS.pressed("left") ? [0, -1] : ZS.pressed("right") ? [0, 1] : ZS.pressed("up") ? [-1, 0] : ZS.pressed("down") ? [1, 0] : null;
  const cur = B.cursor;
  if (dir && B.phase === "idle") {
    wake(); B.sel = null;
    if (!cur.on) { cur.on = true; if (!inB(cur.r, cur.c)) nearestCell(cur); }
    else if (cur.pick) { cur.pick = false; trySwap(cur.r, cur.c, cur.r + dir[0], cur.c + dir[1]); }
    else { // step to the next cell that way, over holes
      let r = cur.r + dir[0], c = cur.c + dir[1];
      while (r >= 0 && c >= 0 && r < B.rows && c < B.cols && !B.open[r][c]) { r += dir[0]; c += dir[1]; }
      if (inB(r, c)) { cur.r = r; cur.c = c; }
    }
  }
  if (pressKey() && B.phase === "idle") {
    wake(); B.sel = null;
    if (!cur.on) { cur.on = true; if (!inB(cur.r, cur.c)) nearestCell(cur); }
    else if (B.hammer) hammerAt(cur.r, cur.c);
    else if (canMove(at(cur.r, cur.c))) { cur.pick = !cur.pick; fxSnd("click", 0.12); }
    else { const p = at(cur.r, cur.c); if (p) p.nudge = 1; }
  }
}
function nearestCell(cur) {
  let best = null, bd = 1e9;
  for (let r = 0; r < B.rows; r++) for (let c = 0; c < B.cols; c++) if (B.open[r][c]) { const d = Math.abs(r - cur.r) + Math.abs(c - cur.c); if (d < bd) { bd = d; best = [r, c]; } }
  if (best) { cur.r = best[0]; cur.c = best[1]; }
}
