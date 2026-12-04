// art.js: every picture of the game, drawn ONCE with canvas shapes into off-screen canvases at double size, then
// blitted. Six faceted jewels (each its own shape), their special versions (stripes = line blast, ring = bomb, the
// rainbow jewel), ice, crates, stone, chains, the golden acorn and the small icons. buildArt() makes them all.

const ART = { S: CELL * 2, gems: [], lineH: [], lineV: [], bombs: [], rainbow: null, crate: [], stone: null, ice: [], chain: null,
  acorn: null, star: null, starOff: null, lock: null, hammer: null, shuffle: null, plus5: null, hand: null, trophy: null, ready: false };

function mkCanvas(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
function poly(g, P) { g.beginPath(); g.moveTo(P[0][0], P[0][1]); for (let i = 1; i < P.length; i++) g.lineTo(P[i][0], P[i][1]); g.closePath(); }
function rr(g, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
function starPath(g, x, y, r, r2, n, rot) {
  g.beginPath();
  for (let i = 0; i < n * 2; i++) { const a = (rot || -Math.PI / 2) + (i / (n * 2)) * Math.PI * 2, q = i % 2 ? r2 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  g.closePath();
}

// The outline of each jewel shape, in units of the jewel's radius.
function shapePts(shape) {
  const P = [];
  const ring = (n, rad, rot, rad2) => { for (let i = 0; i < n; i++) { const a = rot + (i / n) * Math.PI * 2, q = rad2 && i % 2 ? rad2 : rad; P.push([Math.cos(a) * q, Math.sin(a) * q]); } return P; };
  if (shape === "square") return [[-0.5, -0.88], [0.5, -0.88], [0.88, -0.5], [0.88, 0.5], [0.5, 0.88], [-0.5, 0.88], [-0.88, 0.5], [-0.88, -0.5]];
  if (shape === "hex") return ring(6, 1.0, 0);
  if (shape === "star") return ring(10, 1.06, -Math.PI / 2, 0.58);
  if (shape === "round") return ring(12, 0.94, Math.PI / 12);
  if (shape === "diamond") return [[0, -1.08], [0.47, -0.52], [0.86, 0], [0.47, 0.52], [0, 1.08], [-0.47, 0.52], [-0.86, 0], [-0.47, -0.52]];
  if (shape === "rock") return [[-0.42, -0.9], [0.3, -0.96], [0.86, -0.56], [0.98, 0.2], [0.64, 0.86], [-0.2, 0.96], [-0.86, 0.66], [-0.98, -0.2]];
  // "leaf": a pointed oval, leaning
  const side = (t) => 0.66 * Math.pow(Math.max(0, 1 - t * t), 0.7);
  for (let i = 0; i <= 6; i++) { const t = -1 + i / 3; P.push([side(t), t * 1.12]); }
  for (let i = 5; i >= 1; i--) { const t = -1 + i / 3; P.push([-side(t), t * 1.12]); }
  const a = 0.55, ca = Math.cos(a), sa = Math.sin(a);
  return P.map(([x, y]) => [x * ca - y * sa, x * sa + y * ca]);
}

// One cut stone: a soft shadow, a dark rim, a ring of facets lit from the top left, a flat top, and a gloss.
function paintGem(g, pts, R, j, tableK) {
  const P = pts.map((p) => [p[0] * R, p[1] * R]), n = P.length;
  const k = tableK || 0.56;
  const T = P.map((p) => [p[0] * k - R * 0.03, p[1] * k - R * 0.05]);
  g.save(); g.translate(0, R * 0.13); poly(g, P); g.fillStyle = "rgba(0,0,0,0.38)"; g.lineJoin = "round"; g.lineWidth = R * 0.16; g.strokeStyle = "rgba(0,0,0,0.38)"; g.fill(); g.stroke(); g.restore();
  poly(g, P); g.lineJoin = "round"; g.lineWidth = R * 0.2; g.strokeStyle = mix(j.dark, "#000000", 0.5); g.stroke();
  for (let i = 0; i < n; i++) {
    const a = P[i], b = P[(i + 1) % n], ta = T[i], tb = T[(i + 1) % n];
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, len = Math.hypot(mx, my) || 1;
    const lit = clamp((-(mx / len) * 0.55 - (my / len) * 0.83 + 1) / 2 + (i % 2 ? 0.07 : -0.05), 0, 1);
    g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(tb[0], tb[1]); g.lineTo(ta[0], ta[1]); g.closePath();
    const col = lit > 0.5 ? mix(j.base, j.light, (lit - 0.5) * 1.6) : mix(j.dark, j.base, lit * 2);
    g.fillStyle = col; g.fill(); g.lineWidth = 1; g.strokeStyle = col; g.stroke();
  }
  const gr = g.createLinearGradient(-R * 0.5, -R * 0.6, R * 0.5, R * 0.6);
  gr.addColorStop(0, mix(j.base, j.light, 0.8)); gr.addColorStop(1, mix(j.base, j.dark, 0.12));
  poly(g, T); g.fillStyle = gr; g.fill();
  g.lineWidth = R * 0.04; g.strokeStyle = "rgba(255,255,255,0.5)"; g.stroke();
  g.strokeStyle = "rgba(255,255,255,0.2)"; g.lineWidth = R * 0.03;
  for (let i = 0; i < n; i++) { g.beginPath(); g.moveTo(T[i][0], T[i][1]); g.lineTo(P[i][0], P[i][1]); g.stroke(); }
  // gloss: a soft white bean near the top left, and a thin light line along the lit edge
  g.save(); poly(g, P); g.clip();
  g.fillStyle = "rgba(255,255,255,0.5)"; g.beginPath(); g.ellipse(-R * 0.3, -R * 0.46, R * 0.4, R * 0.17, -0.55, 0, Math.PI * 2); g.fill();
  g.fillStyle = "rgba(255,255,255,0.85)"; g.beginPath(); g.ellipse(-R * 0.46, -R * 0.5, R * 0.1, R * 0.06, -0.55, 0, Math.PI * 2); g.fill();
  g.fillStyle = "rgba(255,255,255,0.35)"; starPath(g, R * 0.34, R * 0.36, R * 0.13, R * 0.04, 4, 0); g.fill();
  g.restore();
}

function gemSprite(j, extra) {
  const S = ART.S, cv = mkCanvas(S, S), g = cv.getContext("2d"), R = S * 0.4, pts = shapePts(j.shape);
  g.translate(S / 2, S / 2 - 1);
  if (extra === "bomb") { // a warm halo behind a bomb jewel
    const h = g.createRadialGradient(0, 0, R * 0.5, 0, 0, R * 1.28);
    h.addColorStop(0, rgba("#ffffff", 0.9)); h.addColorStop(0.6, rgba(j.light, 0.55)); h.addColorStop(1, rgba(j.light, 0));
    g.fillStyle = h; g.beginPath(); g.arc(0, 0, R * 1.28, 0, Math.PI * 2); g.fill();
  }
  paintGem(g, pts, R, j, j.shape === "star" ? 0.46 : 0.56);
  if (extra === "h" || extra === "v") { // white stripes across a line-blast jewel
    g.save(); poly(g, pts.map((p) => [p[0] * R, p[1] * R])); g.clip();
    if (extra === "v") g.rotate(Math.PI / 2);
    for (const y of [-0.44, 0, 0.44]) {
      g.fillStyle = "rgba(0,0,0,0.25)"; g.fillRect(-R * 1.3, y * R - R * 0.08, R * 2.6, R * 0.24);
      g.fillStyle = "rgba(255,255,255,0.94)"; g.fillRect(-R * 1.3, y * R - R * 0.11, R * 2.6, R * 0.2);
    }
    g.restore();
  }
  if (extra === "bomb") { // a bright ring on the jewel
    g.lineWidth = R * 0.3; g.strokeStyle = mix(j.dark, "#000000", 0.35); g.beginPath(); g.arc(0, -R * 0.03, R * 0.5, 0, Math.PI * 2); g.stroke();
    g.lineWidth = R * 0.18; g.strokeStyle = "#ffffff"; g.beginPath(); g.arc(0, -R * 0.03, R * 0.5, 0, Math.PI * 2); g.stroke();
    g.fillStyle = "#ffffff"; starPath(g, 0, -R * 0.03, R * 0.3, R * 0.09, 4, 0); g.fill();
  }
  return cv;
}

// The rainbow jewel: a ball of six swirling colours with a white star in the middle.
function rainbowSprite() {
  const S = ART.S, cv = mkCanvas(S, S), g = cv.getContext("2d"), R = S * 0.4;
  g.translate(S / 2, S / 2);
  g.fillStyle = "rgba(0,0,0,0.38)"; g.beginPath(); g.arc(0, R * 0.12, R * 1.06, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#2a1640"; g.beginPath(); g.arc(0, 0, R * 1.08, 0, Math.PI * 2); g.fill();
  g.save(); g.beginPath(); g.arc(0, 0, R * 0.98, 0, Math.PI * 2); g.clip();
  const rings = 14;
  for (let q = 0; q < rings; q++) {
    const rad = R * (1 - q / rings), twist = (q / rings) * 2.4;
    for (let i = 0; i < 6; i++) {
      const a0 = twist + (i / 6) * Math.PI * 2, a1 = a0 + Math.PI / 3 + 0.02;
      g.fillStyle = mix(JEWELS[i].base, JEWELS[i].light, q / rings * 0.45);
      g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, rad, a0, a1); g.closePath(); g.fill();
    }
  }
  const sh = g.createRadialGradient(-R * 0.3, -R * 0.35, R * 0.1, 0, 0, R);
  sh.addColorStop(0, "rgba(255,255,255,0.45)"); sh.addColorStop(0.5, "rgba(255,255,255,0)"); sh.addColorStop(1, "rgba(20,0,40,0.4)");
  g.fillStyle = sh; g.fillRect(-R, -R, R * 2, R * 2);
  g.restore();
  g.lineWidth = R * 0.07; g.strokeStyle = "rgba(255,255,255,0.75)"; g.beginPath(); g.arc(0, 0, R * 0.94, 0, Math.PI * 2); g.stroke();
  g.fillStyle = "rgba(60,20,90,0.5)"; starPath(g, 0, 1.5, R * 0.5, R * 0.17, 4, 0); g.fill();
  g.fillStyle = "#ffffff"; starPath(g, 0, 0, R * 0.46, R * 0.14, 4, 0); g.fill();
  return cv;
}

function crateSprite(strong) {
  const S = ART.S, cv = mkCanvas(S, S), g = cv.getContext("2d"), m = S * 0.07, w = S - m * 2;
  rr(g, m, m + 4, w, w, 8); g.fillStyle = "rgba(0,0,0,0.4)"; g.fill();
  rr(g, m, m, w, w, 8); g.fillStyle = "#4a2a10"; g.fill();
  rr(g, m + 3, m + 3, w - 6, w - 6, 6); g.fillStyle = "#c58c4a"; g.fill();
  g.fillStyle = "#b47a3a"; for (let i = 0; i < 4; i++) g.fillRect(m + 12 + i * (w - 24) / 4, m + 12, (w - 24) / 4 - 2, w - 24);
  g.strokeStyle = "rgba(74,42,16,0.55)"; g.lineWidth = 2;
  for (let i = 1; i < 4; i++) { const x = m + 12 + i * (w - 24) / 4 - 1; g.beginPath(); g.moveTo(x, m + 12); g.lineTo(x, m + w - 12); g.stroke(); }
  // the cross brace and the frame
  g.lineCap = "butt"; g.lineWidth = 11; g.strokeStyle = "#6e4420"; g.beginPath(); g.moveTo(m + 12, m + 12); g.lineTo(m + w - 12, m + w - 12); g.stroke();
  g.lineWidth = 7; g.strokeStyle = "#dba460"; g.beginPath(); g.moveTo(m + 12, m + 12); g.lineTo(m + w - 12, m + w - 12); g.stroke();
  g.lineWidth = 10; g.strokeStyle = "#dba460"; rr(g, m + 8, m + 8, w - 16, w - 16, 4); g.stroke();
  g.lineWidth = 2; g.strokeStyle = "#6e4420"; rr(g, m + 13, m + 13, w - 26, w - 26, 3); g.stroke();
  g.strokeStyle = "rgba(255,240,200,0.5)"; g.beginPath(); g.moveTo(m + 7, m + w - 10); g.lineTo(m + 7, m + 7); g.lineTo(m + w - 10, m + 7); g.stroke();
  g.fillStyle = "#4a2a10"; for (const [x, y] of [[m + 9, m + 9], [m + w - 9, m + 9], [m + 9, m + w - 9], [m + w - 9, m + w - 9]]) { g.beginPath(); g.arc(x, y, 2.6, 0, Math.PI * 2); g.fill(); }
  if (strong) { // iron bands: this crate takes two hits
    for (const y of [m + w * 0.3, m + w * 0.7]) {
      g.fillStyle = "#2c3038"; g.fillRect(m + 1, y - 7, w - 2, 14);
      g.fillStyle = "#8a93a4"; g.fillRect(m + 1, y - 5, w - 2, 9);
      g.fillStyle = "#c8d0de"; g.fillRect(m + 1, y - 5, w - 2, 3);
      g.fillStyle = "#2c3038"; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(m + 10 + i * (w - 20) / 3, y, 2.4, 0, Math.PI * 2); g.fill(); }
    }
  }
  return cv;
}

function stoneSprite() {
  const S = ART.S, cv = mkCanvas(S, S), g = cv.getContext("2d");
  g.translate(S / 2, S / 2);
  paintGem(g, shapePts("rock"), S * 0.42, { base: "#8b93a3", light: "#d0d6e2", dark: "#454b5c" }, 0.62);
  g.strokeStyle = "rgba(40,44,58,0.7)"; g.lineWidth = 2.4; g.lineCap = "round";
  g.beginPath(); g.moveTo(-6, -10); g.lineTo(2, 0); g.lineTo(-3, 9); g.lineTo(5, 17); g.stroke();
  g.beginPath(); g.moveTo(2, 0); g.lineTo(13, -3); g.stroke();
  g.fillStyle = "#5fae4a"; for (const [x, y, r] of [[-20, 18, 6], [-13, 23, 5], [18, -22, 5], [22, -15, 3.5]]) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = "#8fd472"; for (const [x, y, r] of [[-21, 16, 2.5], [17, -23, 2.2]]) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
  return cv;
}

// Ice lies under a jewel like a frozen tile: thin (1 hit) or thick (2 hits).
function iceSprite(thick) {
  const S = ART.S, cv = mkCanvas(S, S), g = cv.getContext("2d");
  const gr = g.createLinearGradient(0, 0, S, S);
  if (thick) { gr.addColorStop(0, "rgba(246,253,255,0.98)"); gr.addColorStop(1, "rgba(150,208,255,0.98)"); }
  else { gr.addColorStop(0, "rgba(190,236,255,0.62)"); gr.addColorStop(1, "rgba(110,180,240,0.62)"); }
  rr(g, 3, 3, S - 6, S - 6, 12); g.fillStyle = gr; g.fill();
  g.lineWidth = thick ? 5 : 3; g.strokeStyle = thick ? "#ffffff" : "rgba(255,255,255,0.75)"; rr(g, 5, 5, S - 10, S - 10, 10); g.stroke();
  if (thick) { g.lineWidth = 3; g.strokeStyle = "rgba(90,160,230,0.8)"; rr(g, 11, 11, S - 22, S - 22, 7); g.stroke(); }
  g.strokeStyle = "rgba(255,255,255,0.8)"; g.lineWidth = 3; g.lineCap = "round";
  g.beginPath(); g.moveTo(12, 26); g.lineTo(26, 12); g.stroke();
  g.beginPath(); g.moveTo(14, 38); g.lineTo(20, 32); g.stroke();
  g.beginPath(); g.moveTo(S - 14, S - 28); g.lineTo(S - 28, S - 14); g.stroke();
  if (!thick) { g.strokeStyle = "rgba(40,110,190,0.55)"; g.lineWidth = 2; g.beginPath(); g.moveTo(S - 10, 18); g.lineTo(S - 24, 26); g.lineTo(S - 20, 36); g.stroke(); g.beginPath(); g.moveTo(10, S - 22); g.lineTo(22, S - 16); g.lineTo(26, S - 8); g.stroke(); }
  return cv;
}

function chainSprite() {
  const S = ART.S, cv = mkCanvas(S, S), g = cv.getContext("2d");
  g.translate(S / 2, S / 2);
  for (const rot of [Math.PI / 4, -Math.PI / 4]) {
    g.save(); g.rotate(rot);
    for (let i = -3; i <= 3; i++) {
      const tall = i % 2 === 0;
      g.lineWidth = 6; g.strokeStyle = "#1c2028"; g.beginPath(); g.ellipse(i * 12, 0, tall ? 8 : 5, tall ? 5 : 3.2, 0, 0, Math.PI * 2); g.stroke();
      g.lineWidth = 3; g.strokeStyle = tall ? "#aab4c6" : "#7c8698"; g.beginPath(); g.ellipse(i * 12, 0, tall ? 8 : 5, tall ? 5 : 3.2, 0, 0, Math.PI * 2); g.stroke();
    }
    g.restore();
  }
  // a little padlock where the chains cross
  g.lineWidth = 5; g.strokeStyle = "#1c2028"; g.beginPath(); g.arc(0, -5, 7, Math.PI, 0); g.stroke();
  g.lineWidth = 2.5; g.strokeStyle = "#c8d0de"; g.beginPath(); g.arc(0, -5, 7, Math.PI, 0); g.stroke();
  rr(g, -11, -5, 22, 18, 4); g.fillStyle = "#1c2028"; g.fill();
  rr(g, -9, -3, 18, 14, 3); g.fillStyle = "#e0b040"; g.fill();
  g.fillStyle = "#fff0a8"; g.fillRect(-8, -2, 16, 3);
  g.fillStyle = "#3a2a08"; g.beginPath(); g.arc(0, 3, 2.6, 0, Math.PI * 2); g.fill(); g.fillRect(-1.2, 3, 2.4, 5);
  return cv;
}

// The golden acorn: the thing to bring down to the bottom row.
function acornSprite() {
  const S = ART.S, cv = mkCanvas(S, S), g = cv.getContext("2d");
  g.translate(S / 2, S / 2);
  const halo = g.createRadialGradient(0, 2, 6, 0, 2, S * 0.48);
  halo.addColorStop(0, "rgba(255,240,150,0.75)"); halo.addColorStop(1, "rgba(255,220,100,0)");
  g.fillStyle = halo; g.beginPath(); g.arc(0, 2, S * 0.48, 0, Math.PI * 2); g.fill();
  const nut = () => { g.beginPath(); g.moveTo(-21, -6); g.bezierCurveTo(-24, 18, -8, 29, 0, 33); g.bezierCurveTo(8, 29, 24, 18, 21, -6); g.closePath(); };
  g.save(); g.translate(0, 4); nut(); g.fillStyle = "rgba(0,0,0,0.35)"; g.fill(); g.restore();
  nut(); g.lineWidth = 6; g.lineJoin = "round"; g.strokeStyle = "#5c3a06"; g.stroke();
  const gr = g.createLinearGradient(-20, -6, 18, 28); gr.addColorStop(0, "#fff3a0"); gr.addColorStop(0.45, "#ffc832"); gr.addColorStop(1, "#c8780a");
  g.fillStyle = gr; g.fill();
  g.fillStyle = "rgba(255,255,255,0.7)"; g.beginPath(); g.ellipse(-9, 6, 4, 9, 0.3, 0, Math.PI * 2); g.fill();
  const cap = () => { g.beginPath(); g.moveTo(-26, -6); g.bezierCurveTo(-26, -30, 26, -30, 26, -6); g.bezierCurveTo(14, -1, -14, -1, -26, -6); g.closePath(); };
  cap(); g.lineWidth = 6; g.strokeStyle = "#3d2408"; g.stroke(); g.fillStyle = "#9a6228"; g.fill();
  g.save(); cap(); g.clip();
  g.strokeStyle = "rgba(61,36,8,0.6)"; g.lineWidth = 2;
  for (let i = -5; i <= 5; i++) { g.beginPath(); g.moveTo(i * 9 - 20, -30); g.lineTo(i * 9 + 6, 0); g.stroke(); g.beginPath(); g.moveTo(i * 9 + 20, -30); g.lineTo(i * 9 - 6, 0); g.stroke(); }
  g.fillStyle = "rgba(255,230,170,0.35)"; g.beginPath(); g.ellipse(-8, -19, 12, 4, -0.2, 0, Math.PI * 2); g.fill();
  g.restore();
  g.lineCap = "round"; g.lineWidth = 7; g.strokeStyle = "#3d2408"; g.beginPath(); g.moveTo(0, -24); g.quadraticCurveTo(1, -32, 6, -34); g.stroke();
  g.lineWidth = 3.5; g.strokeStyle = "#9a6228"; g.beginPath(); g.moveTo(0, -24); g.quadraticCurveTo(1, -32, 6, -34); g.stroke();
  return cv;
}

function starSprite(on) {
  const S = 64, cv = mkCanvas(S, S), g = cv.getContext("2d");
  g.translate(S / 2, S / 2 + 2); g.lineJoin = "round";
  starPath(g, 0, 2, 27, 12.5, 5); g.fillStyle = "rgba(0,0,0,0.35)"; g.fill();
  starPath(g, 0, 0, 27, 12.5, 5); g.lineWidth = 6; g.strokeStyle = on ? "#7a4a00" : "#1a1420"; g.stroke();
  const gr = g.createLinearGradient(0, -26, 0, 24);
  if (on) { gr.addColorStop(0, "#fff6a8"); gr.addColorStop(0.5, "#ffd23f"); gr.addColorStop(1, "#f09a10"); } else { gr.addColorStop(0, "#4a4258"); gr.addColorStop(1, "#2c2638"); }
  g.fillStyle = gr; g.fill();
  if (on) { g.fillStyle = "rgba(255,255,255,0.7)"; g.beginPath(); g.ellipse(-8, -8, 7, 3.5, -0.7, 0, Math.PI * 2); g.fill(); }
  return cv;
}

function iconSprite(kind) {
  const S = 64, cv = mkCanvas(S, S), g = cv.getContext("2d");
  g.translate(S / 2, S / 2); g.lineJoin = "round"; g.lineCap = "round";
  if (kind === "lock") {
    g.lineWidth = 9; g.strokeStyle = "#1c2028"; g.beginPath(); g.arc(0, -6, 11, Math.PI, 0); g.stroke();
    g.lineWidth = 5; g.strokeStyle = "#c8d0de"; g.beginPath(); g.arc(0, -6, 11, Math.PI, 0); g.stroke();
    rr(g, -18, -6, 36, 28, 6); g.fillStyle = "#1c2028"; g.fill();
    rr(g, -15, -3, 30, 22, 4); g.fillStyle = "#9aa4b8"; g.fill();
    g.fillStyle = "#d8deea"; g.fillRect(-14, -2, 28, 4);
    g.fillStyle = "#1c2028"; g.beginPath(); g.arc(0, 6, 4, 0, Math.PI * 2); g.fill(); g.fillRect(-2, 6, 4, 8);
  } else if (kind === "hammer") {
    g.rotate(-0.6);
    g.lineWidth = 12; g.strokeStyle = "#3d2408"; g.beginPath(); g.moveTo(0, -4); g.lineTo(0, 26); g.stroke();
    g.lineWidth = 7; g.strokeStyle = "#c58c4a"; g.beginPath(); g.moveTo(0, -4); g.lineTo(0, 26); g.stroke();
    rr(g, -24, -24, 48, 24, 6); g.fillStyle = "#1c2028"; g.fill();
    rr(g, -21, -21, 42, 18, 4); g.fillStyle = "#8a93a4"; g.fill();
    g.fillStyle = "#dfe5f0"; g.fillRect(-20, -20, 40, 5);
    g.fillStyle = "#5c6474"; g.fillRect(-21, -8, 42, 5);
  } else if (kind === "shuffle") {
    for (const s of [1, -1]) {
      g.save(); g.scale(s, s);
      for (const [w, col] of [[11, "#1c2028"], [6, "#ffffff"]]) {
        g.lineWidth = w; g.strokeStyle = col; g.beginPath(); g.arc(0, 0, 17, -2.6, -0.5); g.stroke();
        const ax = Math.cos(-0.5) * 17, ay = Math.sin(-0.5) * 17;
        g.beginPath(); g.moveTo(ax - 9, ay - 4); g.lineTo(ax + 1, ay + 3); g.lineTo(ax + 6, ay - 9); g.stroke();
      }
      g.restore();
    }
  } else if (kind === "plus5") {
    g.fillStyle = "#1c2028"; g.beginPath(); g.arc(0, 0, 25, 0, Math.PI * 2); g.fill();
    const gr = g.createLinearGradient(0, -22, 0, 22); gr.addColorStop(0, "#ffe680"); gr.addColorStop(1, "#f09a10");
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 21, 0, Math.PI * 2); g.fill();
    g.fillStyle = "rgba(255,255,255,0.5)"; g.beginPath(); g.ellipse(-6, -11, 10, 5, -0.5, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#3d2408"; g.fillRect(-14, -2.5, 12, 5); g.fillRect(-10.5, -6, 5, 12); // the plus
    g.lineWidth = 4.5; g.strokeStyle = "#3d2408"; g.beginPath(); g.moveTo(13, -10); g.lineTo(4, -10); g.lineTo(3, -1); g.quadraticCurveTo(14, -4, 14, 4); g.quadraticCurveTo(13, 11, 3, 9); g.stroke(); // the 5
  } else if (kind === "hand") {
    g.rotate(-0.35);
    const hand = () => { rr(g, -6, -26, 12, 30, 6); };
    g.lineWidth = 6; g.strokeStyle = "#1c2028"; hand(); g.stroke(); rr(g, -14, -4, 28, 26, 9); g.stroke();
    g.fillStyle = "#ffffff"; hand(); g.fill(); rr(g, -14, -4, 28, 26, 9); g.fill();
    g.strokeStyle = "rgba(28,32,40,0.35)"; g.lineWidth = 2; for (const x of [-4, 4]) { g.beginPath(); g.moveTo(x, 2); g.lineTo(x, 10); g.stroke(); }
  } else if (kind === "trophy") {
    g.lineWidth = 5; g.strokeStyle = "#7a4a00";
    g.beginPath(); g.arc(-17, -10, 8, Math.PI * 0.5, Math.PI * 1.5); g.stroke(); g.beginPath(); g.arc(17, -10, 8, -Math.PI * 0.5, Math.PI * 0.5); g.stroke();
    const cup = () => { g.beginPath(); g.moveTo(-17, -22); g.lineTo(17, -22); g.quadraticCurveTo(17, 6, 0, 8); g.quadraticCurveTo(-17, 6, -17, -22); g.closePath(); };
    cup(); g.stroke(); const gr = g.createLinearGradient(-16, 0, 16, 0); gr.addColorStop(0, "#fff6a8"); gr.addColorStop(0.5, "#ffd23f"); gr.addColorStop(1, "#f09a10"); g.fillStyle = gr; g.fill();
    g.fillStyle = "#7a4a00"; g.fillRect(-4, 8, 8, 8); rr(g, -14, 15, 28, 9, 3); g.fill();
    g.fillStyle = "#ffd23f"; rr(g, -11, 17, 22, 4, 2); g.fill();
    g.fillStyle = "rgba(255,255,255,0.7)"; g.fillRect(-11, -18, 4, 14);
  }
  return cv;
}

function buildArt() {
  if (ART.ready) return;
  for (const j of JEWELS) { ART.gems.push(gemSprite(j)); ART.lineH.push(gemSprite(j, "h")); ART.lineV.push(gemSprite(j, "v")); ART.bombs.push(gemSprite(j, "bomb")); }
  ART.rainbow = rainbowSprite();
  ART.crate = [crateSprite(false), crateSprite(true)];
  ART.stone = stoneSprite();
  ART.ice = [iceSprite(false), iceSprite(true)];
  ART.chain = chainSprite();
  ART.acorn = acornSprite();
  ART.star = starSprite(true); ART.starOff = starSprite(false);
  for (const k of ["lock", "hammer", "shuffle", "plus5", "hand", "trophy"]) ART[k] = iconSprite(k);
  ART.ready = true;
}

// Draw one of the pictures above, centred at x,y, "size" pixels wide. o: { rot, alpha, sx, sy } (stretch).
function put(ctx, img, x, y, size, o) {
  if (!img) return;
  const sx = (o && o.sx) || 1, sy = (o && o.sy) || 1, w = size * sx, h = size * sy;
  if (o && (o.rot || o.alpha != null)) {
    ctx.save(); ctx.translate(x, y); if (o.rot) ctx.rotate(o.rot);
    if (o.alpha != null) ctx.globalAlpha = clamp(o.alpha, 0, 1);
    ctx.drawImage(img, -w / 2, -h / 2, w, h); ctx.restore();
  } else ctx.drawImage(img, x - w / 2, y - h / 2, w, h);
}
// The picture of a board piece (a jewel or its special form, a crate, a stone, the acorn).
function pieceSprite(p) {
  if (p.kind === "jewel") return (p.sp === "h" ? ART.lineH : p.sp === "v" ? ART.lineV : p.sp === "bomb" ? ART.bombs : ART.gems)[p.color] || ART.gems[0];
  if (p.kind === "rainbow") return ART.rainbow;
  if (p.kind === "crate") return ART.crate[p.hp > 1 ? 1 : 0];
  if (p.kind === "stone") return ART.stone;
  return ART.acorn;
}
