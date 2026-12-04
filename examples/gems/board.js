// board.js: the board itself. What is in each cell, loading a level onto it, finding matches (and which special jewel
// a match makes), finding the moves a player has, letting pieces fall (straight down, or sliding sideways under a
// blocker), and the shuffle. The rules of what happens when things are hit live in resolve.js.
//
// A piece: { kind: "jewel" | "rainbow" | "crate" | "stone" | "drop", color 0-5, sp: null | "h" | "v" | "bomb",
//            chain, hp (crates), fuse (bombs go off twice), x, y (where it is drawn), and animation fields }.

const B = {
  rows: 0, cols: 0, ox: 0, oy: 0, open: [], ice: [], grid: [], lv: null, ncol: 5, uid: 0,
  phase: "idle",          // idle | swap | clear | fall | shuffle | bonus | done
  clock: 0, queue: [], clearEnd: 0, combo: 0, dying: [],
  moves: 0, score: 0, shown: 0, goals: [], won: false, over: false, lost: "",
  sel: null, cursor: { r: 0, c: 0, on: false, pick: false }, hint: null, idle: 0, hammer: false,
  dropLeft: 0, dropWait: 0, swap: null, pend: null, bonus: null, shT: 0, shuffles: 0, first: true, movesMade: 0,
};

const cellX = (c) => B.ox + c * CELL + CELL / 2;
const cellY = (r) => B.oy + r * CELL + CELL / 2;
function inB(r, c) { return r >= 0 && c >= 0 && r < B.rows && c < B.cols && B.open[r][c]; }
function at(r, c) { return inB(r, c) ? B.grid[r][c] : null; }
function isJewel(p) { return !!p && p.kind === "jewel"; }
function canMove(p) { return !!p && !p.chain && (p.kind === "jewel" || p.kind === "rainbow" || p.kind === "drop"); }
function colorAt(r, c) { const p = at(r, c); return p && p.kind === "jewel" ? p.color : -1; }
// "line", "bomb", "rainbow" or null: what kind of special jewel this is (a chained one counts as none)
function specialOf(p) { return !p || p.chain ? null : p.kind === "rainbow" ? "rainbow" : p.kind === "jewel" && p.sp ? (p.sp === "bomb" ? "bomb" : "line") : null; }

function makePiece(kind, color, r, c) {
  return { id: ++B.uid, kind, color: color == null ? -1 : color, sp: null, chain: false, hp: 1, fuse: 0, armed: false, immune: false,
    x: cellX(c), y: cellY(r), path: null, pi: 0, v: 0, delay: 0, land: 0, pop: 0, tw: null, nudge: 0, seed: Math.random() * 10 };
}
function setSpecial(p, sp) { p.sp = sp; p.fuse = sp === "bomb" ? 2 : 0; p.pop = 1; }
// would a jewel of colour k at r,c make a line of 3 with what is already there?
function wouldLine(r, c, k) {
  let h = 1, v = 1;
  for (let i = c - 1; colorAt(r, i) === k; i--) h++;
  for (let i = c + 1; colorAt(r, i) === k; i++) h++;
  for (let i = r - 1; colorAt(i, c) === k; i--) v++;
  for (let i = r + 1; colorAt(i, c) === k; i++) v++;
  return h >= 3 || v >= 3;
}
function safeColor(r, c) {
  const first = ZS.randi(0, B.ncol - 1);
  for (let i = 0; i < B.ncol; i++) { const k = (first + i) % B.ncol; if (!wouldLine(r, c, k)) return k; }
  return first;
}

// ---- put a level on the board
function loadBoard(lv) {
  const rows = lv.board.length, cols = lv.board[0].length;
  Object.assign(B, { lv, rows, cols, ox: BOARD_X + (COLS - cols) * CELL / 2, oy: BOARD_Y + (ROWS - rows) * CELL / 2, ncol: lv.colors,
    phase: "fall", clock: 0, clearEnd: 0, combo: 0, moves: lv.moves, score: 0, shown: 0, won: false, over: false, lost: "",
    sel: null, hint: null, idle: 0, hammer: false, dropLeft: 0, dropWait: 0, swap: null, pend: null, bonus: null, shT: 0, shuffles: 0, first: true, movesMade: 0 });
  B.queue.length = 0; B.dying.length = 0; B.cursor.pick = false;
  B.cursor.r = clamp(B.cursor.r, 0, rows - 1); B.cursor.c = clamp(B.cursor.c, 0, cols - 1);
  B.open = []; B.ice = []; B.grid = [];
  const loose = [];
  for (let r = 0; r < rows; r++) { B.open.push([]); B.ice.push([]); B.grid.push([]); for (let c = 0; c < cols; c++) { B.open[r].push(lv.board[r][c] !== "_"); B.ice[r].push(0); B.grid[r].push(null); } }
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (!B.open[r][c]) continue;
    const ch = lv.board[r][c], under = lv.ice && lv.ice[r] ? +lv.ice[r][c] || 0 : 0;
    B.ice[r][c] = clamp(ch === "i" ? 1 : ch === "I" ? 2 : under, 0, 2);
    const k = JEWELS.findIndex((j) => j.key === ch);
    let p = null;
    if (ch === "c" || ch === "C") { p = makePiece("crate", -1, r, c); p.hp = ch === "C" ? 2 : 1; }
    else if (ch === "S") p = makePiece("stone", -1, r, c);
    else if (ch === "D") p = makePiece("drop", -1, r, c);
    else if (ch === "@") p = makePiece("rainbow", -1, r, c);
    else if (k >= 0 && k < B.ncol) p = makePiece("jewel", k, r, c);
    else { p = makePiece("jewel", 0, r, c); p.color = -2; loose.push([r, c]); if (ch === "x") p.chain = true; if (ch === "-" || ch === "|" || ch === "*") setSpecial(p, ch === "-" ? "h" : ch === "|" ? "v" : "bomb"); }
    B.grid[r][c] = p;
  }
  // colour the free jewels so nothing matches yet and there is a move to make
  for (let tries = 0; tries < 40; tries++) {
    for (const [r, c] of loose) B.grid[r][c].color = -2;
    for (const [r, c] of loose) B.grid[r][c].color = safeColor(r, c);
    if (findMoves().length) break;
  }
  // the goals, counted from what is really on the board
  let ice = 0, crates = 0, drops = 0;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { ice += B.ice[r][c]; const p = B.grid[r][c]; if (p && p.kind === "crate") crates++; if (p && p.kind === "drop") drops++; }
  B.goals = [];
  for (const g of lv.goals) {
    const need = g.type === "ice" ? ice : g.type === "crates" ? crates : g.type === "drops" ? Math.max(g.need, drops) : g.need;
    if (need > 0) B.goals.push({ type: g.type, color: g.color, need, have: 0, pulse: 0 });
    if (g.type === "drops") { B.dropLeft = need - drops; B.dropWait = drops ? 2 : 0; }
  }
  if (!B.goals.length) B.goals.push({ type: "score", need: lv.stars[0], have: 0, pulse: 0 });
  // everything drops in from above, the bottom rows first
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const p = B.grid[r][c]; if (!p) continue;
    p.path = [{ x: p.x, y: p.y }]; p.pi = 0; p.v = 260; p.delay = (rows - 1 - r) * 0.035 + c * 0.018;
    p.y -= (rows + 1) * CELL; p.pop = 0;
  }
}
function goalsDone() { for (const g of B.goals) if ((g.type === "score" ? B.score : g.have) < g.need) return false; return true; }
function goalOf(type, color) { for (const g of B.goals) if (g.type === type && (type !== "collect" || g.color === color)) return g; return null; }

// ---- matches. Returns groups: { cells: [[r, c]...], color, special: null | "h" | "v" | "bomb" | "rainbow", at: [r, c] }
function findGroups(swap) {
  const runs = [];
  for (let r = 0; r < B.rows; r++) for (let c = 0; c < B.cols;) {
    const k = colorAt(r, c); let n = 1;
    if (k >= 0) while (colorAt(r, c + n) === k) n++;
    if (k >= 0 && n >= 3) runs.push({ r, c, n, h: true, k });
    c += n;
  }
  for (let c = 0; c < B.cols; c++) for (let r = 0; r < B.rows;) {
    const k = colorAt(r, c); let n = 1;
    if (k >= 0) while (colorAt(r + n, c) === k) n++;
    if (k >= 0 && n >= 3) runs.push({ r, c, n, h: false, k });
    r += n;
  }
  if (!runs.length) return [];
  // runs that cross belong to one group (an L, a T or a plus)
  const parent = runs.map((_, i) => i), owner = new Map();
  const find = (i) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
  const keyOf = (run, j) => (run.h ? run.r * 16 + run.c + j : (run.r + j) * 16 + run.c);
  runs.forEach((run, i) => { for (let j = 0; j < run.n; j++) { const key = keyOf(run, j); if (owner.has(key)) parent[find(i)] = find(owner.get(key)); else owner.set(key, i); } });
  const groups = new Map();
  runs.forEach((run, i) => {
    const root = find(i);
    if (!groups.has(root)) groups.set(root, { keys: new Set(), color: run.k, longest: run, hasH: false, hasV: false, cross: -1 });
    const g = groups.get(root);
    for (let j = 0; j < run.n; j++) { const key = keyOf(run, j); if (g.keys.has(key)) g.cross = key; g.keys.add(key); }
    if (run.h) g.hasH = true; else g.hasV = true;
    if (run.n > g.longest.n) g.longest = run;
  });
  const out = [];
  for (const g of groups.values()) {
    const cells = [...g.keys].map((k) => [k >> 4, k & 15]), L = g.longest;
    let special = null;
    if (L.n >= 5) special = "rainbow"; else if (g.hasH && g.hasV) special = "bomb"; else if (L.n === 4) special = "line";
    // where the special appears: the swapped cell if it is in the group, else the crossing, else the middle
    let where = g.cross >= 0 ? g.cross : keyOf(L, Math.floor((L.n - 1) / 2));
    if (swap) for (const k of [swap.r2 * 16 + swap.c2, swap.r1 * 16 + swap.c1]) if (g.keys.has(k)) { where = k; break; }
    if (special === "line") special = swap ? (swap.r1 === swap.r2 ? "h" : "v") : L.h ? "v" : "h";
    out.push({ cells, color: g.color, special, at: [where >> 4, where & 15], size: cells.length });
  }
  return out;
}

// ---- the moves a player has. Each: { r1, c1, r2, c2, v } where v says how good it looks.
function lineScore(r, c) {
  const k = colorAt(r, c); if (k < 0) return 0;
  let h = 1, v = 1;
  for (let i = c - 1; colorAt(r, i) === k; i--) h++;
  for (let i = c + 1; colorAt(r, i) === k; i++) h++;
  for (let i = r - 1; colorAt(i, c) === k; i--) v++;
  for (let i = r + 1; colorAt(i, c) === k; i++) v++;
  if (h < 3 && v < 3) return 0;
  if (h >= 5 || v >= 5) return 30;
  if (h >= 3 && v >= 3) return 20;
  return Math.max(h, v) === 4 ? 12 : 3;
}
function swapValue(r1, c1, r2, c2) {
  const a = B.grid[r1][c1], b = B.grid[r2][c2], sa = specialOf(a), sb = specialOf(b);
  if (sa && sb) return 40;
  if (sa === "rainbow" || sb === "rainbow") return isJewel(a) || isJewel(b) ? 25 : 0;
  B.grid[r1][c1] = b; B.grid[r2][c2] = a;
  let v = lineScore(r1, c1) + lineScore(r2, c2);
  B.grid[r1][c1] = a; B.grid[r2][c2] = b;
  if (v && (sa || sb)) v += 8;
  return v;
}
function findMoves() {
  const out = [];
  for (let r = 0; r < B.rows; r++) for (let c = 0; c < B.cols; c++) {
    if (!canMove(at(r, c))) continue;
    for (const [dr, dc] of [[0, 1], [1, 0]]) {
      if (!canMove(at(r + dr, c + dc))) continue;
      const v = swapValue(r, c, r + dr, c + dc);
      if (v > 0) out.push({ r1: r, c1: c, r2: r + dr, c2: c + dc, v });
    }
  }
  return out;
}
function bestMove() {
  const m = findMoves(); if (!m.length) return null;
  let best = m[0]; for (const x of m) if (x.v + Math.random() * 2 > best.v + 1) best = x;
  return best;
}

// ---- falling. Pieces drop straight down (through holes); a gap under a blocker is filled from a neighbour column.
// Sets a path on every piece that moves and returns how many do.
function newDropIn(c) { return makePiece("jewel", ZS.randi(0, B.ncol - 1), 0, c); }
function computeFalls() {
  const spawned = new Array(B.cols).fill(0), fresh = [];
  let tick = 0, count = 0;
  const topRow = (c) => { for (let r = 0; r < B.rows; r++) if (B.open[r][c]) return r; return 0; };
  const step = (p, r, c, late) => {
    if (!p.path) { p.path = []; p.pi = 0; p.v = FEEL.fallStart; p.delay = clamp(late * 0.05, 0, 0.6); p.land = 0; count++; }
    p.path.push({ x: cellX(c), y: cellY(r) });
  };
  for (let guard = 0; guard < 400; guard++) {
    tick++; let any = false;
    for (let c = 0; c < B.cols; c++) for (let r = B.rows - 1; r >= 0; r--) {
      if (!B.open[r][c] || B.grid[r][c]) continue;
      let k = r - 1; while (k >= 0 && !B.open[k][c]) k--;
      if (k < 0) { // nothing but sky above: a new jewel comes in
        const p = newDropIn(c), top = topRow(c);
        p.x = cellX(c); p.y = cellY(top) - CELL * (spawned[c] + 1);
        step(p, r, c, tick - 1 - spawned[c]); spawned[c]++; B.grid[r][c] = p; fresh.push(p); any = true;
      } else {
        const p = B.grid[k][c];
        if (p && canMove(p)) { B.grid[k][c] = null; B.grid[r][c] = p; step(p, r, c, tick - 1); any = true; }
      }
    }
    if (any) continue;
    // nothing falls straight any more: let ONE piece slide sideways into a gap, then try again
    slide: for (let r = B.rows - 1; r >= 1; r--) for (let c = 0; c < B.cols; c++) {
      if (!B.open[r][c] || B.grid[r][c]) continue;
      for (const d of (r + c + tick) % 2 ? [-1, 1] : [1, -1]) {
        const p = at(r - 1, c + d);
        if (p && canMove(p)) { B.grid[r - 1][c + d] = null; B.grid[r][c] = p; step(p, r, c, tick - 1); any = true; break slide; }
      }
    }
    if (!any) break;
  }
  // a level that brings acorns down: now and then one of the new jewels is an acorn
  if (B.dropLeft > 0 && B.dropWait <= 0 && fresh.length) {
    let on = 0; for (let r = 0; r < B.rows; r++) for (let c = 0; c < B.cols; c++) { const p = B.grid[r][c]; if (p && p.kind === "drop") on++; }
    if (on < 2) { const p = ZS.pick(fresh); p.kind = "drop"; p.color = -1; p.sp = null; B.dropLeft--; B.dropWait = 2; }
  }
  return count;
}

// ---- the shuffle: every free jewel changes places. Returns false when no arrangement with a move could be found.
function shuffleBoard() {
  const cells = [];
  for (let r = 0; r < B.rows; r++) for (let c = 0; c < B.cols; c++) { const p = at(r, c); if (p && canMove(p) && p.kind !== "drop") cells.push([r, c]); }
  if (cells.length < 3) return false;
  const pieces = cells.map(([r, c]) => B.grid[r][c]);
  let ok = false;
  for (let tries = 0; tries < 120 && !ok; tries++) {
    for (let i = pieces.length - 1; i > 0; i--) { const j = ZS.randi(0, i), t = pieces[i]; pieces[i] = pieces[j]; pieces[j] = t; }
    cells.forEach(([r, c], i) => { B.grid[r][c] = pieces[i]; });
    ok = !findGroups(null).length && findMoves().length > 0;
  }
  for (let tries = 0; tries < 120 && !ok; tries++) { // still nothing: give the plain jewels new colours
    for (const p of pieces) if (!p.sp && p.kind === "jewel") p.color = -2;
    cells.forEach(([r, c]) => { const p = B.grid[r][c]; if (p.color === -2) p.color = safeColor(r, c); });
    ok = findMoves().length > 0;
  }
  const mx = B.ox + B.cols * CELL / 2, my = B.oy + B.rows * CELL / 2;
  cells.forEach(([r, c], i) => {
    const p = B.grid[r][c];
    p.tw = { x0: p.x, y0: p.y, x1: cellX(c), y1: cellY(r), vx: mx + (Math.random() - 0.5) * 40, vy: my + (Math.random() - 0.5) * 40, t: -i * 0.004, d: 0.62 };
  });
  return ok;
}

// ---- moving the pieces on screen (falling along a path, sliding in a swap or a shuffle, the little landing bounce)
function movePieces(dt) {
  let busy = false, landed = 0;
  for (let r = 0; r < B.rows; r++) for (let c = 0; c < B.cols; c++) {
    const p = B.grid[r][c]; if (!p) continue;
    if (p.land > 0) p.land = Math.max(0, p.land - dt / FEEL.bounce);
    if (p.pop > 0) p.pop = Math.max(0, p.pop - dt / 0.3);
    if (p.nudge > 0) p.nudge = Math.max(0, p.nudge - dt / 0.3);
    if (p.tw) {
      const w = p.tw; w.t += dt; busy = true;
      const k = easeInOut(w.t / w.d);
      if (w.vx != null) { const a = 1 - k; p.x = a * a * w.x0 + 2 * a * k * w.vx + k * k * w.x1; p.y = a * a * w.y0 + 2 * a * k * w.vy + k * k * w.y1; }
      else { p.x = lerp(w.x0, w.x1, k); p.y = lerp(w.y0, w.y1, k); }
      if (w.t >= w.d) { p.x = w.x1; p.y = w.y1; p.tw = null; }
    }
    if (p.path) {
      busy = true;
      if (p.delay > 0) { p.delay -= dt; continue; }
      p.v = Math.min(FEEL.fallMax, p.v + FEEL.gravity * dt);
      let left = p.v * dt;
      while (left > 0 && p.pi < p.path.length) {
        const w = p.path[p.pi], dx = w.x - p.x, dy = w.y - p.y, d = Math.hypot(dx, dy);
        if (d <= left) { p.x = w.x; p.y = w.y; left -= d; p.pi++; } else { p.x += (dx / d) * left; p.y += (dy / d) * left; left = 0; }
      }
      if (p.pi >= p.path.length) { p.path = null; p.land = 1; p.v = 0; landed++; }
    }
  }
  if (landed) fxSnd("step", 0.1, 0.07);
  return busy;
}
function tweenTo(p, x, y, d) { p.tw = { x0: p.x, y0: p.y, x1: x, y1: y, t: 0, d }; }
