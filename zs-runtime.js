// 🕹 ZAZA Studio's game runtime (studio-games.mjs puts it in every game page, before the game's own scripts). A game is plain
// browser JavaScript drawing on one canvas through `ZS` (documented for the AI in studio-games.mjs RUNTIME_DOC). The page is
// sandboxed (its own opaque origin, no network but the art kits), so this file talks to the Studio only through postMessage:
// { zs: "ready" }, { zs: "error", msg, file, line }, and after a playtest (?bots=<seconds>) { zs: "test", secs, frames, errors }.
//
// Version 2 (owner, 2026-12-03, "build all that"): saving between visits (ZS.save / ZS.saved), a score board (ZS.submitScore /
// ZS.scores), the game's own pictures and sounds ("my/<file>", ZS.play, ZS.music). The page around the game (the play link's
// page, the builder) keeps the save and sends the score: { zs: "hello" } -> { zs: "load", saved, scores, name } back,
// { zs: "save", data }, { zs: "score", score } -> { zs: "scores", scores }. A game on its maker's own site (the downloaded
// folder) keeps both in that site's own storage.
// EVERY CHANGE HERE IS ADD-ONLY (owner, 2026-12-03: "keep the world version updates so that other builders can continue to
// build on their own little games ... and continue to patch over time"): each game always loads the newest runtime, so nothing
// a game already uses may change its meaning or go away. test/studio-starters.test.mjs runs every template on this file.
(function () {
  "use strict";
  const CFG = window.__ZS || {};
  const W = CFG.w || 480, H = CFG.h || 320, KITS = CFG.kits || "/studio/kits/";
  const ART = CFG.art || "art/", MY = CFG.my || null; // the game's own pictures and sounds: where they are, and (in the Studio) which exist
  const mine = (p) => ART + encodeURIComponent(p.slice(3)) + (MY && MY[p.slice(3)] ? "?v=" + MY[p.slice(3)] : "");
  const q = new URLSearchParams(location.search), BOTS = Math.min(60, Math.max(0, Number(q.get("bots")) || 0));
  const post = (m) => { try { parent !== window && parent.postMessage(m, "*"); } catch {} };
  const errors = [];
  function report(msg, file, line) {
    msg = String(msg || "Error").slice(0, 300); file = String(file || "").split("/").pop().split("?")[0].slice(0, 60);
    if (errors.length < 8 && !errors.some((e) => e.msg === msg && e.line === line)) errors.push({ msg, file, line: line || 0 });
    post({ zs: "error", msg, file, line: line || 0 });
  }
  // A game file's own name and line come from the stack (each file ends with //# sourceURL=<its name>).
  const where = (st) => { for (const m of String(st || "").matchAll(/([\w.-]+\.js):(\d+)/g)) if (m[1] !== "zs-runtime.js") return [m[1], Number(m[2])]; return null; };
  window.addEventListener("error", (e) => { const w = where(e.error?.stack); report(e.error?.message || e.message, w ? w[0] : e.filename, w ? w[1] : e.lineno); });
  window.addEventListener("unhandledrejection", (e) => report("Unhandled promise: " + (e.reason?.message || e.reason), "", 0));

  const canvas = document.getElementById("game");
  canvas.width = W; canvas.height = H; canvas.tabIndex = 0;
  const ctx = canvas.getContext("2d");
  if (CFG.pixel !== false) { ctx.imageSmoothingEnabled = false; canvas.style.imageRendering = "pixelated"; }
  let fw = -1, fh = -1; // the page size the canvas was last fitted to
  function fit() {
    fw = innerWidth; fh = innerHeight;
    const k = Math.min(fw / W, fh / H);
    canvas.style.width = Math.floor(W * k) + "px"; canvas.style.height = Math.floor(H * k) + "px";
  }
  addEventListener("resize", fit); fit();

  // ---- input: named keys (left/right/up/down/a/b/start) plus any raw key, and one pointer (mouse or touch)
  const NAMES = { arrowleft: "left", a: "left", arrowright: "right", d: "right", arrowup: "up", w: "up", arrowdown: "down", s: "down", " ": "a", z: "a", j: "a", enter: "start", x: "b", k: "b", shift: "b", escape: "pause", p: "pause" };
  const held = new Set(), hit = new Set();
  function key(k, on) {
    k = String(k).toLowerCase();
    for (const n of [k, NAMES[k]]) if (n) { if (on && !held.has(n)) hit.add(n); on ? held.add(n) : held.delete(n); }
  }
  addEventListener("keydown", (e) => { key(e.key, true); if (/^(arrow|\s)/i.test(e.key) || e.key === " ") e.preventDefault(); });
  addEventListener("keyup", (e) => key(e.key, false));
  addEventListener("blur", () => held.clear());
  const pointer = { x: W / 2, y: H / 2, down: false, pressed: false, released: false };
  function pxy(e) { const r = canvas.getBoundingClientRect(); pointer.x = ((e.clientX - r.left) / r.width) * W; pointer.y = ((e.clientY - r.top) / r.height) * H; }
  canvas.addEventListener("pointerdown", (e) => { pxy(e); pointer.down = true; pointer.pressed = true; canvas.focus(); audio(); e.preventDefault(); });
  addEventListener("pointermove", (e) => pxy(e));
  addEventListener("pointerup", (e) => { pxy(e); if (pointer.down) pointer.released = true; pointer.down = false; });
  addEventListener("keydown", audio, { once: true });

  // ---- images from the art kits ("kit/name.png"), cached; drawing skips an image until it has loaded
  const imgs = new Map();
  function img(p) {
    p = String(p).replace(/^\/+/, "");
    let im = imgs.get(p);
    if (!im) {
      im = new Image(); im.decoding = "async";
      const own = p.startsWith("my/");
      im.onerror = () => report(own ? `Missing art: ${p} (add it to the game's own art first)` : `Missing art: ${p} (check the kit and the file name)`, "art", 0);
      if (!/^(data:|blob:)/.test(p)) im.crossOrigin = "anonymous"; // the kits answer with CORS: the canvas stays readable for the game's picture
      im.src = /^(data:|blob:)/.test(p) ? p : own ? mine(p) : KITS + p;
      imgs.set(p, im);
    }
    return im;
  }
  const ok = (im) => im && im.complete && im.naturalWidth > 0;
  function load(list) { return Promise.all([].concat(list || []).map((p) => new Promise((res) => { const im = img(p); if (ok(im) || (im.complete && !im.naturalWidth)) return res(im); im.addEventListener("load", () => res(im), { once: true }); im.addEventListener("error", () => res(im), { once: true }); }))); }
  // sprite(path, x, y, opts): opts { w, h, scale, anchor: "center" (default) | "feet" | "topleft", flip, alpha, rot, frame: [sx, sy, sw, sh] }
  function sprite(p, x, y, o = {}) {
    const im = img(p); if (!ok(im)) return false;
    const [sx, sy, sw, sh] = o.frame || [0, 0, im.naturalWidth, im.naturalHeight];
    const s = o.scale || 1, w = o.w || sw * s, h = o.h || sh * s;
    const ax = o.anchor === "topleft" ? 0 : w / 2, ay = o.anchor === "topleft" ? 0 : o.anchor === "feet" ? h : h / 2;
    ctx.save(); ctx.translate(Math.round(x), Math.round(y));
    if (o.rot) ctx.rotate(o.rot);
    if (o.flip) ctx.scale(-1, 1);
    if (o.alpha != null) ctx.globalAlpha = Math.max(0, Math.min(1, o.alpha));
    ctx.drawImage(im, sx, sy, sw, sh, -ax, -ay, w, h);
    ctx.restore();
    return true;
  }
  const DIRS = { down: 0, left: 1, right: 2, up: 3 };
  function hero(look, dir, frame, x, y, scale = 2, o = {}) {
    const d = typeof dir === "number" ? dir : DIRS[dir] ?? 0, f = [0, 1, 0, 2][Math.abs(Math.floor(frame || 0)) % 4];
    return sprite("zaza-world/heroes.png", x, y, { ...o, anchor: "feet", scale, frame: [((d * 4 + f) % 16) * 16, (Math.abs(look | 0) % 14) * 32, 16, 32] });
  }
  function creature(i, x, y, scale = 1, o = {}) { return sprite("zaza-world/creatures.png", x, y, { ...o, anchor: "feet", scale, frame: [(Math.abs(i | 0) % 12) * 64, 0, 64, 64] }); }
  function crop(i, x, y, scale = 2, o = {}) { return sprite("zaza-world/crops.png", x, y, { ...o, anchor: "feet", scale, frame: [(Math.abs(i | 0) % 8) * 16, 0, 16, 16] }); }
  function head(look, x, y, scale = 1, o = {}) { return sprite("zaza-world/heads.png", x, y, { ...o, scale, frame: [(Math.abs(look | 0) % 14) * 20, 0, 20, 22] }); }

  // ---- text: the site's pixel face when it has loaded (Jersey 10), else a plain one
  let face = "monospace";
  try { const f = new FontFace("Jersey 10", `url(${KITS}fonts/jersey10.woff2)`); f.load().then((x) => { document.fonts.add(x); face = "'Jersey 10'"; }).catch(() => {}); } catch {}
  function text(s, x, y, o = {}) {
    const size = o.size || 16;
    ctx.save();
    ctx.font = `${o.bold ? "bold " : ""}${size}px ${o.font === "sans" ? "system-ui, sans-serif" : face + ", monospace"}`;
    ctx.textAlign = o.align || "left"; ctx.textBaseline = o.baseline || "top";
    if (o.shadow !== false) { ctx.fillStyle = o.shadowColor || "rgba(0,0,0,.75)"; ctx.fillText(String(s), Math.round(x) + Math.max(1, size / 12), Math.round(y) + Math.max(1, size / 12)); }
    ctx.fillStyle = o.color || "#fff"; ctx.fillText(String(s), Math.round(x), Math.round(y));
    const w = ctx.measureText(String(s)).width; ctx.restore(); return w;
  }

  // ---- sounds made on the spot (no files): coin, jump, shoot, hit, hurt, explode, powerup, click, win, lose, step
  let ac = null;
  function audio() { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === "suspended") ac.resume(); } catch {} }
  const SFX = {
    coin: [["square", 988, 0.05], ["square", 1319, 0.12]], jump: [["square", 330, 0.12, 660]], shoot: [["square", 880, 0.08, 220]],
    hit: [["noise", 0, 0.08]], hurt: [["sawtooth", 220, 0.18, 110]], explode: [["noise", 0, 0.35]], powerup: [["triangle", 440, 0.08], ["triangle", 660, 0.08], ["triangle", 880, 0.14]],
    click: [["square", 660, 0.03]], win: [["triangle", 523, 0.1], ["triangle", 659, 0.1], ["triangle", 784, 0.22]], lose: [["triangle", 392, 0.15], ["triangle", 330, 0.15], ["triangle", 262, 0.3]], step: [["noise", 0, 0.03]],
  };
  function sound(name, vol = 0.25) {
    if (!ac || BOTS) return; const seq = SFX[name] || SFX.click; let t = ac.currentTime;
    for (const [type, f, d, f2] of seq) {
      const g = ac.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); g.connect(ac.destination);
      let src;
      if (type === "noise") { const b = ac.createBuffer(1, Math.ceil(ac.sampleRate * d), ac.sampleRate), a = b.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; src = ac.createBufferSource(); src.buffer = b; }
      else { src = ac.createOscillator(); src.type = type; src.frequency.setValueAtTime(f, t); if (f2) src.frequency.exponentialRampToValueAtTime(f2, t + d); }
      src.connect(g); src.start(t); src.stop(t + d); t += d * 0.9;
    }
  }

  // ---- the game's own sounds ("my/jump.ogg"): ZS.play(path, { volume }) once, ZS.music(path, { volume }) looping (null stops it)
  const clips = new Map();
  let tune = null;
  function clip(p) {
    p = String(p || "");
    if (!p.startsWith("my/")) { report(`ZS.play takes the game's own sounds ("my/<file>"), not ${p}`, "sound", 0); return null; }
    let a = clips.get(p);
    if (!a) { a = new Audio(); a.preload = "auto"; a.addEventListener("error", () => report(`Missing sound: ${p} (add it to the game's own art first)`, "sound", 0), { once: true }); a.src = mine(p); clips.set(p, a); }
    return a;
  }
  function play(p, o = {}) {
    if (BOTS) return null;
    const base = clip(p); if (!base) return null;
    try { const a = base.cloneNode(); a.volume = Math.max(0, Math.min(1, o.volume ?? 0.6)); a.loop = !!o.loop; const pr = a.play(); if (pr && pr.catch) pr.catch(() => {}); return a; } catch { return null; }
  }
  function music(p, o = {}) {
    try { if (tune) { tune.pause(); tune = null; } } catch {}
    if (!p || BOTS) return null;
    tune = play(p, { volume: o.volume ?? 0.35, loop: true });
    return tune;
  }

  // ---- saving and scores. In the Studio the page around the game keeps them (the game's own page is sandboxed: no storage,
  // no network); on the maker's own site the game keeps them itself, in that site's storage.
  const framed = parent !== window, SAVE_MAX = 32000;
  let store = null; // this site's own storage, when the page may use it
  try { if (!CFG.shell) { const k = "zs:probe"; localStorage.setItem(k, "1"); localStorage.removeItem(k); store = localStorage; } } catch { store = null; }
  const KEY = "zs:" + String(CFG.title || "game").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40);
  const parse = (t) => { try { return t == null ? null : JSON.parse(t); } catch { return null; } };
  let saved = store ? parse(store.getItem(KEY + ":save")) : null;
  let scores = store ? (parse(store.getItem(KEY + ":scores")) || []) : [], player = "You", lastScore = 0;
  function save(data) {
    let t; try { t = JSON.stringify(data ?? null); } catch { return false; }
    if (t.length > SAVE_MAX) { report(`ZS.save: that's ${t.length} characters, the most is ${SAVE_MAX}`, "save", 0); return false; }
    saved = parse(t); ZS.saved = saved;
    if (BOTS) return true; // the playtest bots never overwrite a real save
    if (store) { try { store.setItem(KEY + ":save", t); } catch { return false; } }
    else if (framed) post({ zs: "save", data: t });
    return true;
  }
  function submitScore(n) {
    n = Math.round(Number(n));
    if (!Number.isFinite(n) || Math.abs(n) > 1e12 || BOTS) return false;
    const now = Date.now(); if (now - lastScore < 1500) return false; lastScore = now;
    if (store) {
      scores = [...scores, { name: player, score: n }].sort((a, b) => b.score - a.score).slice(0, 10); ZS.scores = scores;
      try { store.setItem(KEY + ":scores", JSON.stringify(scores)); } catch {}
    } else if (framed) post({ zs: "score", score: n });
    return true;
  }
  const board = (list) => (Array.isArray(list) ? list.slice(0, 20).map((e) => ({ name: String(e?.name ?? "").slice(0, 24), score: Number(e?.score) || 0 })) : []);

  // ---- the loop: ZS.start(init) runs init now and on ZS.restart(); ZS.loop(update, draw) is called once (update(dt) in seconds)
  let upd = null, drw = null, init = null, frames = 0, last = 0, t0 = 0, paused = false;
  function frame(now) {
    requestAnimationFrame(frame);
    if (innerWidth !== fw || innerHeight !== fh) fit(); // a frame whose size arrived late (the page around it was still laying out) gets no resize event: the game was there but 0 pixels big
    if (!t0) t0 = last = now;
    const real = Math.min(1, (now - last) / 1000), dt = Math.min(0.05, real); last = now;
    if (BOTS) bot(dt, real); // the playtest ends on the real clock: a slow page still reports in time
    ZS.t = (now - t0) / 1000; ZS.dt = dt;
    try {
      if (upd && !paused) upd(dt);
      if (drw) { ctx.save(); drw(ctx); ctx.restore(); }
    } catch (e) { const w = where(e.stack); report(e.message, w?.[0], w?.[1]); paused = true; }
    frames++; hit.clear(); pointer.pressed = pointer.released = false;
  }
  // ---- playtest bots: random presses and taps for BOTS seconds, then the result to the Studio
  let botT = 0, botKey = null, botEnd = 0;
  function bot(dt, real = dt) {
    botT -= dt; botEnd += real;
    if (botT <= 0) {
      if (botKey) key(botKey, false);
      const keys = ["left", "right", "up", "down", "left", "right", " ", " ", "x", "enter"];
      botKey = keys[(Math.random() * keys.length) | 0]; key(botKey, true); botT = 0.15 + Math.random() * 0.45;
      if (Math.random() < 0.35) { pointer.x = Math.random() * W; pointer.y = Math.random() * H; pointer.down = true; pointer.pressed = true; setTimeout(() => { pointer.down = false; pointer.released = true; }, 90); }
    }
    if (botEnd >= BOTS && !bot.done) { bot.done = true; post({ zs: "test", secs: Math.round(botEnd), frames, errors, drew: !!drw, shot: errors.length || !drw ? null : shot() }); }
  }
  // 🖼 the game's picture in the Studio (owner, 2026-12-02): the bots' last frame at 320×200. A wide game fills it; a tall one
  // stands in the middle on a dimmed, blurred copy of itself. WebP (JPEG where the browser can't make WebP); null if it can't be read.
  function shot() {
    try {
      const c = document.createElement("canvas"); c.width = 320; c.height = 200;
      const x = c.getContext("2d"), cover = Math.max(320 / W, 200 / H), fit = Math.min(320 / W, 200 / H);
      x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "high";
      x.fillStyle = "#070b1c"; x.fillRect(0, 0, 320, 200);
      if (W / H < 1.2) {
        x.save(); x.filter = "blur(8px)"; x.drawImage(canvas, (320 - W * cover) / 2, (200 - H * cover) / 2, W * cover, H * cover); x.restore();
        x.fillStyle = "rgba(4, 8, 28, 0.55)"; x.fillRect(0, 0, 320, 200);
        x.drawImage(canvas, (320 - W * fit) / 2, 0, W * fit, H * fit);
      } else x.drawImage(canvas, (320 - W * cover) / 2, (200 - H * cover) / 2, W * cover, H * cover);
      let d = c.toDataURL("image/webp", 0.8);
      if (!d.startsWith("data:image/webp")) d = c.toDataURL("image/jpeg", 0.82);
      return d.length < 80_000 ? d : null;
    } catch { return null; } // a game that drew art from elsewhere leaves the canvas unreadable: no picture, the default stays
  }

  const ZS = window.ZS = {
    W, H, canvas, ctx, t: 0, dt: 0, data: CFG.data || {}, title: CFG.title || "", bot: !!BOTS, kits: KITS,
    down: (k) => held.has(String(k).toLowerCase()), pressed: (k) => hit.has(String(k).toLowerCase()), pointer,
    img, load, sprite, hero, creature, crop, head, text, sound,
    version: 2, play, music, save, saved, submitScore, scores, player,
    start(fn) { init = fn; },
    loop(u, d) { upd = u; drw = d; },
    restart() { paused = false; try { init && init(); } catch (e) { report(e.message, "", 0); } },
    pause(on = true) { paused = !!on; },
    rand: (a = 1, b) => (b == null ? Math.random() * a : a + Math.random() * (b - a)),
    randi: (a, b) => Math.floor(a + Math.random() * (b - a + 1)),
    pick: (arr) => arr[(Math.random() * arr.length) | 0],
    clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
    lerp: (a, b, t) => a + (b - a) * t,
    dist: (a, b, c, d) => (typeof a === "object" ? Math.hypot(a.x - b.x, a.y - b.y) : Math.hypot(a - c, b - d)),
    overlap: (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y,
    store: {}, // keeps things between rounds while the page is open (no saving between visits yet)
    _go() {
      const go = () => { if (go.done) return; go.done = true; post({ zs: "ready", title: ZS.title }); try { init && init(); } catch (e) { report(e.message, "", 0); } requestAnimationFrame(frame); };
      // In a Studio page that keeps saves, wait a moment for what was saved (it starts anyway if no answer comes)
      if (CFG.shell && framed && !BOTS) { started = go; post({ zs: "hello", v: 2 }); setTimeout(go, 400); } else go();
    },
  };
  let started = null;
  addEventListener("message", (e) => {
    if (e.source !== parent || !e.data) return;
    const d = e.data;
    if (d.zs === "restart") ZS.restart();
    if (d.zs === "focus") canvas.focus();
    if (d.zs === "load") { if (!store) { saved = parse(d.saved); ZS.saved = saved; } scores = board(d.scores); ZS.scores = scores; if (typeof d.name === "string" && d.name) { player = d.name.slice(0, 24); ZS.player = player; } if (started) { const s = started; started = null; s(); } }
    if (d.zs === "scores") { scores = board(d.scores); ZS.scores = scores; }
  });
})();

//# sourceURL=zs-runtime.js
