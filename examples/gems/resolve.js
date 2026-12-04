// resolve.js: the rules of a move. A swap, what a match clears, what each special jewel does (alone and swapped with
// another special), ice, crates, chains, acorns, the points, the cascade loop (clear -> fall -> look again), the end
// of a move (won? lost? no moves left?), the bonus blasts for left-over moves, and the three boosters.
//
// The loop: trySwap -> finishSwap -> startClear ... (hits happen, some a moment later through sched) ... startFall
//           -> afterFall (acorns out, bombs go off again, new matches = next cascade) -> endMove.

const BLAST = { blast: true };

function startClear() { B.phase = "clear"; B.clock = 0; B.queue.length = 0; B.clearEnd = 0.17; B.sel = null; B.hint = null; }
function sched(delay, fn) { B.queue.push({ t: B.clock + delay, fn }); }
function hold(sec) { B.clearEnd = Math.max(B.clearEnd, B.clock + sec); }

function gain(points, x, y, show) {
  if (!(points > 0)) return;
  B.score += points;
  if (show) fxPop("+" + fmt(points), x, y, "#ffffff", points >= 400 ? 26 : points >= 150 ? 22 : 18);
  else if (x != null) { const q = B.pend || (B.pend = { pts: 0, x: 0, y: 0, n: 0 }); q.pts += points; q.x += x; q.y += y; q.n++; }
}
function flushPend() { const q = B.pend; B.pend = null; if (q && q.pts > 0 && q.n) fxPop("+" + fmt(q.pts), q.x / q.n, q.y / q.n, "#ffffff", q.pts >= 600 ? 26 : 20); }

// a piece leaves the board: it shrinks away where it stood
function die(p) { p.dieT = 0; B.dying.push(p); }
function countJewel(p) {
  const g = goalOf("collect", p.color);
  if (g && g.have < g.need) { g.have++; const to = goalSpot(g); fxFly(ART.gems[p.color], p.x, p.y, to.x, to.y, 30, () => { g.pulse = 1; }); }
}
function breakIce(r, c) {
  if (!inB(r, c) || B.ice[r][c] <= 0) return;
  B.ice[r][c]--; const x = cellX(c), y = cellY(r);
  gain(SCORE.ice, x, y); fxChunks(x, y, ["#ffffff", "#bfe6ff", "#7fc4f5"], 7); fxSnd("hit", 0.12);
  const g = goalOf("ice"); if (g) { g.have++; g.pulse = 1; }
}
function hitCrate(r, c, dmg) {
  const p = at(r, c); if (!p || p.kind !== "crate") return;
  p.hp -= dmg; p.nudge = 1; hold(0.2);
  fxChunks(p.x, p.y, ["#dba460", "#b47a3a", "#6e4420"], p.hp > 0 ? 5 : 10); fxSnd("hit", 0.16);
  if (p.hp > 0) return;
  B.grid[r][c] = null; die(p); gain(SCORE.crate, p.x, p.y); breakIce(r, c);
  const g = goalOf("crates"); if (g) { g.have++; g.pulse = 1; }
}
function commonColor() {
  const n = new Array(JEWELS.length).fill(0);
  for (let r = 0; r < B.rows; r++) for (let c = 0; c < B.cols; c++) { const k = colorAt(r, c); if (k >= 0) n[k]++; }
  let best = 0; for (let i = 1; i < n.length; i++) if (n[i] > n[best]) best = i;
  return best;
}

// ---- one cell is hit. o: { match } (part of a line of 3+), { blast } (a special jewel's blast), { hammer }
function hitCell(r, c, o) {
  if (!inB(r, c)) return;
  o = o || BLAST;
  const p = B.grid[r][c];
  hold(0.2);
  if (!p) { if (!o.match) breakIce(r, c); return; }
  if (p.immune) return;
  if (p.kind === "stone") { if (o.hammer) { B.grid[r][c] = null; die(p); gain(SCORE.stone, p.x, p.y, true); fxChunks(p.x, p.y, ["#d0d6e2", "#8b93a3", "#454b5c"], 12); } else p.nudge = 1; return; }
  if (p.kind === "crate") { hitCrate(r, c, o.hammer ? 9 : 1); return; }
  if (p.kind === "drop") { p.nudge = 1; return; }
  if (p.chain) { // the chain takes the hit; the jewel inside stays
    p.chain = false; p.immune = true; p.nudge = 1;
    gain(SCORE.chain, p.x, p.y); fxChunks(p.x, p.y, ["#aab4c6", "#7c8698", "#e0b040"], 8); fxSnd("hit", 0.18);
    if (!o.hammer) return;
  }
  if (p.kind === "rainbow") {
    B.grid[r][c] = null; die(p); breakIce(r, c); gain(SCORE.blast, p.x, p.y);
    blastColor(r, c, o.color != null ? o.color : commonColor(), null);
    return;
  }
  if (p.sp === "bomb" && p.fuse > 1) { // a bomb goes off twice: now, and once more after the pieces have fallen
    p.fuse = 1; p.armed = true; p.immune = true; p.pop = 1;
    blastSquare(r, c, 1);
    return;
  }
  B.grid[r][c] = null; die(p); countJewel(p);
  if (!o.match) gain(SCORE.blast, p.x, p.y);
  fxShards(p.x, p.y, p.color, o.match ? 6 : 4);
  breakIce(r, c);
  if (p.sp === "h" || p.sp === "v") blastLine(r, c, p.sp, false, p.color);
  else if (p.sp === "bomb") blastSquare(r, c, 1);
}

// ---- what the specials do
function blastLine(r, c, dir, self, color) {
  if (r < 0 || c < 0 || r >= B.rows || c >= B.cols) return;
  const horiz = dir === "h", n = horiz ? B.cols : B.rows;
  fxBeam(cellX(c), cellY(r), horiz, color != null && JEWELS[color] ? JEWELS[color].light : "#fff2b0");
  fxSnd("shoot", 0.16); fxShake(3);
  for (let d = self ? 0 : 1; d < n; d++) sched(d * FEEL.lineStep, () => {
    if (horiz) { hitCell(r, c - d, BLAST); if (d) hitCell(r, c + d, BLAST); }
    else { hitCell(r - d, c, BLAST); if (d) hitCell(r + d, c, BLAST); }
  });
  hold(n * FEEL.lineStep + 0.18);
}
function blastSquare(r, c, rad) {
  fxRing(cellX(c), cellY(r), (rad + 0.7) * CELL, "#ffe9a0"); fxSnd("explode", 0.2); fxShake(rad > 1 ? 8 : 5);
  sched(0.06, () => { for (let dr = -rad; dr <= rad; dr++) for (let dc = -rad; dc <= rad; dc++) if (dr || dc) hitCell(r + dr, c + dc, BLAST); });
  hold(0.3);
}
// every jewel of one colour: cleared, or (rainbow + special) turned into that special and then set off
function blastColor(r0, c0, k, sp) {
  const list = [], x0 = cellX(c0), y0 = cellY(r0), col = JEWELS[k] ? JEWELS[k].light : "#ffffff";
  for (let r = 0; r < B.rows; r++) for (let c = 0; c < B.cols; c++) { const p = at(r, c); if (isJewel(p) && p.color === k && !p.immune) list.push([r, c]); }
  list.sort((a, b) => Math.hypot(a[0] - r0, a[1] - c0) - Math.hypot(b[0] - r0, b[1] - c0));
  fxSnd("powerup", 0.2); fxShake(4); fxRing(x0, y0, CELL * 1.4, col);
  list.forEach(([r, c], i) => sched(0.08 + i * 0.035, () => {
    fxZap(x0, y0, cellX(c), cellY(r), col); fxSnd("click", 0.1);
    const p = at(r, c);
    if (!sp) hitCell(r, c, BLAST);
    else if (isJewel(p) && !p.sp && !p.chain) { setSpecial(p, sp === "bomb" ? "bomb" : Math.random() < 0.5 ? "h" : "v"); p.fuse = sp === "bomb" ? 1 : 0; fxSparkle(p.x, p.y, 4, col); }
    else if (p && p.chain) hitCell(r, c, BLAST);
  }));
  const t1 = 0.08 + list.length * 0.035 + 0.3;
  if (sp) list.forEach(([r, c], i) => sched(t1 + i * 0.09, () => hitCell(r, c, BLAST)));
  hold(sp ? t1 + list.length * 0.09 + 0.25 : t1);
}
function blastAll(r0, c0) {
  fxRing(cellX(c0), cellY(r0), CELL * 7, "#ffffff"); fxSnd("explode", 0.25); fxShake(10); FX.flash = 0.8;
  let far = 0;
  for (let r = 0; r < B.rows; r++) for (let c = 0; c < B.cols; c++) { const d = Math.hypot(r - r0, c - c0); far = Math.max(far, d); sched(0.05 + d * 0.05, () => hitCell(r, c, BLAST)); }
  hold(0.05 + far * 0.05 + 0.25);
}

// two specials swapped together: both are used up and something bigger happens at r,c
function comboSwap(a, r, c, b, r0, c0) {
  const sa = specialOf(a), sb = specialOf(b);
  for (const [p, pr, pc] of [[a, r, c], [b, r0, c0]]) { B.grid[pr][pc] = null; die(p); if (p.kind === "jewel") countJewel(p); breakIce(pr, pc); }
  gain(SCORE.combo, cellX(c), cellY(r));
  if (sa === "rainbow" && sb === "rainbow") blastAll(r, c);
  else if (sa === "rainbow" || sb === "rainbow") { const o = sa === "rainbow" ? b : a; blastColor(r, c, o.color, specialOf(o)); }
  else if (sa === "line" && sb === "line") { blastLine(r, c, "h", true, a.color); blastLine(r, c, "v", true, b.color); }
  else if (sa === "bomb" && sb === "bomb") blastSquare(r, c, 2);
  else for (let d = -1; d <= 1; d++) { blastLine(r + d, c, "h", true, a.color); blastLine(r, c + d, "v", true, b.color); }
}

// ---- lines of 3 or more
function clearGroups(groups) {
  for (const g of groups) {
    const crates = new Set(); let sx = 0, sy = 0;
    for (const [r, c] of g.cells) {
      sx += cellX(c); sy += cellY(r);
      for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = at(r + dr, c + dc); if (q && q.kind === "crate") crates.add((r + dr) * 16 + c + dc); }
    }
    for (const [r, c] of g.cells) hitCell(r, c, { match: true });
    for (const k of crates) hitCrate(k >> 4, k & 15, 1);
    const bonus = g.special ? SCORE[g.special === "h" || g.special === "v" ? "line" : g.special] : 0;
    gain(g.size * SCORE.jewel * Math.max(1, B.combo) + bonus, sx / g.size, sy / g.size, true);
    if (g.special) {
      // the new special jewel appears in the group (not on top of a bomb that is waiting to go off again)
      let spot = g.at; if (B.grid[spot[0]][spot[1]] && B.grid[spot[0]][spot[1]].immune && B.grid[spot[0]][spot[1]].armed) spot = g.cells.find(([r, c]) => !B.grid[r][c]) || null;
      if (spot) {
        const p = makePiece(g.special === "rainbow" ? "rainbow" : "jewel", g.special === "rainbow" ? -1 : g.color, spot[0], spot[1]);
        if (g.special !== "rainbow") setSpecial(p, g.special);
        p.pop = 1; p.immune = true; B.grid[spot[0]][spot[1]] = p;
        fxSparkle(p.x, p.y, 8, "#fff7b8", 110); fxSnd("powerup", 0.18, 0.2);
      }
    }
  }
  fxChime(B.combo - 1);
  if (B.combo >= 2) { const w = PRAISE[Math.min(B.combo, PRAISE.length - 1)]; fxPraise(w, 30 + Math.min(B.combo, 6) * 2); fxShake(Math.min(6, B.combo)); }
}

// ---- a swap
function trySwap(r1, c1, r2, c2) {
  if (B.phase !== "idle" || B.over) return false;
  if (!inB(r1, c1) || !inB(r2, c2) || Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) return false;
  const a = B.grid[r1][c1], b = B.grid[r2][c2];
  if (!canMove(a) || !canMove(b)) { if (a) a.nudge = 1; if (b) b.nudge = 1; fxSnd("click", 0.12); B.sel = null; return false; }
  B.grid[r1][c1] = b; B.grid[r2][c2] = a;
  tweenTo(a, cellX(c2), cellY(r2), FEEL.swap); tweenTo(b, cellX(c1), cellY(r1), FEEL.swap);
  B.swap = { r1, c1, r2, c2, t: 0, back: false }; B.phase = "swap"; B.sel = null; B.hint = null; B.idle = 0; B.cursor.pick = false;
  fxSnd("click", 0.14);
  return true;
}
function useMove() { B.moves = Math.max(0, B.moves - 1); B.dropWait--; B.combo = 1; B.first = false; B.movesMade++; B.shuffles = 0; }
function finishSwap() {
  const s = B.swap, a = B.grid[s.r2][s.c2], b = B.grid[s.r1][s.c1];
  if (s.back || !a || !b) { B.phase = "idle"; B.idle = 0; B.swap = null; return; }
  const sa = specialOf(a), sb = specialOf(b);
  if (sa && sb) { useMove(); startClear(); comboSwap(a, s.r2, s.c2, b, s.r1, s.c1); return; }
  if ((sa === "rainbow" && isJewel(b)) || (sb === "rainbow" && isJewel(a))) {
    useMove(); startClear();
    if (sa === "rainbow") hitCell(s.r2, s.c2, { blast: true, color: b.color }); else hitCell(s.r1, s.c1, { blast: true, color: a.color });
    return;
  }
  const groups = sa === "rainbow" || sb === "rainbow" ? [] : findGroups(s);
  if (groups.length) { useMove(); startClear(); clearGroups(groups); return; }
  // no match: slide back
  B.grid[s.r1][s.c1] = a; B.grid[s.r2][s.c2] = b;
  tweenTo(a, cellX(s.c1), cellY(s.r1), FEEL.swap); tweenTo(b, cellX(s.c2), cellY(s.r2), FEEL.swap);
  s.back = true; fxSnd("hurt", 0.07);
}

// ---- the cascade loop
function startFall() {
  for (let r = 0; r < B.rows; r++) for (let c = 0; c < B.cols; c++) { const p = B.grid[r][c]; if (p) p.immune = false; }
  flushPend();
  B.phase = "fall";
  if (!computeFalls()) afterFall();
}
function afterFall() {
  // 1. acorns that reached the bottom of their column leave the board
  let out = 0;
  for (let c = 0; c < B.cols; c++) {
    let r = B.rows - 1; while (r >= 0 && !B.open[r][c]) r--;
    const p = r >= 0 ? B.grid[r][c] : null;
    if (!p || p.kind !== "drop") continue;
    if (!out) startClear();
    out++; B.grid[r][c] = null; gain(SCORE.drop, p.x, p.y, true); fxSparkle(p.x, p.y, 10, "#ffe680", 120);
    const g = goalOf("drops"), to = g ? goalSpot(g) : { x: ZS.W / 2, y: 40 };
    if (g) g.have = Math.min(g.need, g.have + 1);
    fxFly(ART.acorn, p.x, p.y, to.x, to.y, 40, () => { if (g) g.pulse = 1; });
  }
  if (out) { fxSnd("coin", 0.25); hold(0.3); return; }
  // 2. bombs that went off once go off again
  const armed = [];
  for (let r = 0; r < B.rows; r++) for (let c = 0; c < B.cols; c++) { const p = B.grid[r][c]; if (p && p.armed) armed.push([r, c]); }
  if (armed.length) { startClear(); armed.forEach(([r, c], i) => sched(i * 0.08, () => hitCell(r, c, BLAST))); hold(armed.length * 0.08 + 0.2); return; }
  // 3. new matches: the next cascade
  const groups = findGroups(null);
  if (groups.length) { B.combo++; startClear(); clearGroups(groups); return; }
  endMove();
}
function endMove() {
  B.combo = 0;
  if (B.over) return;
  if (B.won) { fireBonus(); return; }
  if (goalsDone()) { startBonus(); return; }
  if (B.moves <= 0) { loseLevel("Out of moves"); return; }
  if (!findMoves().length) {
    if (++B.shuffles > 3) { loseLevel("No moves left"); return; }
    fxBanner("No moves", "Shuffling the jewels", 1.2); doShuffle(); return;
  }
  B.phase = "idle"; B.idle = 0;
}
function loseLevel(why) { B.over = true; B.lost = why; B.phase = "done"; B.sel = null; B.hint = null; G.levelLost(); }
function doShuffle() {
  B.sel = null; B.hint = null;
  if (!shuffleBoard()) { loseLevel("No moves left"); return; }
  B.phase = "shuffle"; B.shT = 0.72; fxSnd("jump", 0.14);
}

// ---- the win: every move left turns a jewel into a line blast, then they all go off
function startBonus() {
  B.won = true; B.phase = "bonus"; B.sel = null; B.hint = null; B.hammer = false;
  B.bonus = { t: 0, stage: 0, next: 0, made: 0, rounds: 0 };
  fxBanner("Well done!", B.moves > 0 ? "Moves left turn into blasts" : "", 1.3); fxSnd("win", 0.25); fxConfetti(40);
}
function updateBonus(dt) {
  const s = B.bonus; s.t += dt;
  if (s.stage === 0) { if (s.t > 1.1) { s.stage = 1; s.t = 0; } return; }
  if (B.moves <= 0) { if (s.t > 0.45) fireBonus(); return; }
  s.next -= dt;
  if (s.next > 0) return;
  s.next = 0.11; s.t = 0; B.moves--;
  const plain = [];
  if (s.made < 14) for (let r = 0; r < B.rows; r++) for (let c = 0; c < B.cols; c++) { const p = B.grid[r][c]; if (isJewel(p) && !p.sp && !p.chain) plain.push(p); }
  const p = plain.length ? ZS.pick(plain) : null;
  if (p) { setSpecial(p, Math.random() < 0.5 ? "h" : "v"); gain(SCORE.moveLeft, p.x, p.y, true); fxSparkle(p.x, p.y, 6, "#fff7b8"); }
  else gain(SCORE.moveLeft, ZS.W / 2, B.oy + B.rows * CELL / 2, true);
  fxChime(s.made++);
}
function fireBonus() {
  const s = B.bonus || (B.bonus = { rounds: 0 }), list = [];
  for (let r = 0; r < B.rows; r++) for (let c = 0; c < B.cols; c++) if (specialOf(B.grid[r][c])) list.push([r, c]);
  s.rounds++;
  if (!list.length || s.rounds > 3) { B.over = true; B.phase = "done"; G.levelWon(); return; }
  startClear();
  list.forEach(([r, c], i) => sched(i * 0.1, () => hitCell(r, c, BLAST)));
  hold(list.length * 0.1 + 0.2);
}

// ---- boosters. Each returns true when it was used.
function useHammer(r, c) {
  if (B.phase !== "idle" || !inB(r, c)) return false;
  const p = B.grid[r][c];
  if (!p && B.ice[r][c] <= 0) return false;
  if (p && p.kind === "drop") { p.nudge = 1; fxPop("Not the acorn!", cellX(c), cellY(r) - 20, "#ffffff", 18); return false; }
  B.first = false; B.combo = 1; startClear();
  fxRing(cellX(c), cellY(r), CELL * 0.9, "#ffffff"); fxShake(5); fxSnd("explode", 0.2);
  hitCell(r, c, { hammer: true, blast: true });
  return true;
}
function useShuffle() {
  if (B.phase !== "idle") return false;
  B.first = false; doShuffle();
  return B.phase === "shuffle";
}
function useExtraMoves() {
  if (B.phase !== "idle" && !(B.phase === "done" && B.over && !B.won)) return false;
  B.moves += EXTRA_MOVES; fxPop("+" + EXTRA_MOVES + " moves", 60, 70, "#ffffff", 24); fxSnd("powerup", 0.2);
  if (B.over) { B.over = false; B.lost = ""; B.shuffles = 0; B.phase = "idle"; B.idle = 0; if (!findMoves().length) doShuffle(); }
  return true;
}

// ---- one frame of the board
function updateBoard(dt) {
  B.shown += (B.score - B.shown) * Math.min(1, dt * 9); if (B.score - B.shown < 1) B.shown = B.score;
  for (const g of B.goals) if (g.pulse > 0) g.pulse = Math.max(0, g.pulse - dt * 3);
  for (let i = B.dying.length - 1; i >= 0; i--) { B.dying[i].dieT += dt; if (B.dying[i].dieT > 0.2) B.dying.splice(i, 1); }
  const busy = movePieces(dt);
  if (B.phase === "swap") { if (!busy) finishSwap(); }
  else if (B.phase === "clear") {
    B.clock += dt;
    for (let guard = 0; guard < 500 && B.phase === "clear"; guard++) {
      let k = -1; for (let i = 0; i < B.queue.length; i++) if (B.queue[i].t <= B.clock && (k < 0 || B.queue[i].t < B.queue[k].t)) k = i;
      if (k < 0) break;
      const e = B.queue.splice(k, 1)[0]; e.fn();
    }
    if (B.phase === "clear" && !B.queue.length && B.clock >= B.clearEnd) startFall();
  }
  else if (B.phase === "fall") { if (!busy) afterFall(); }
  else if (B.phase === "shuffle") { B.shT -= dt; if (B.shT <= 0 && !busy) afterFall(); }
  else if (B.phase === "bonus") updateBonus(dt);
  else if (B.phase === "idle") {
    B.idle += dt;
    if (!B.hint && !B.hammer && B.idle > (B.first && B.lv && B.lv.n <= 3 ? 1.4 : FEEL.hintAfter)) B.hint = bestMove();
  }
}
