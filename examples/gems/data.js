// data.js: every name, colour and number of Glintwood in one place. Change the feel of the game here first.

const CELL = 42;                    // one board cell, in canvas pixels
const COLS = 8, ROWS = 9;           // the biggest board a level may use
const BOARD_X = 12, BOARD_Y = 110;  // top-left corner of that 8x9 area on the canvas

// The six jewels. "key" is the letter used in levels.json. Each has its own SHAPE, so they differ without colour.
const JEWELS = [
  { key: "r", name: "Ruby",      shape: "square",  base: "#e8364e", light: "#ffa3ab", dark: "#8c1028" },
  { key: "o", name: "Amber",     shape: "hex",     base: "#ff8c1a", light: "#ffd28c", dark: "#a04800" },
  { key: "y", name: "Sunstone",  shape: "star",    base: "#ffd21f", light: "#fff7b8", dark: "#b07a00" },
  { key: "g", name: "Leafstone", shape: "leaf",    base: "#35c44e", light: "#b6f79e", dark: "#0f6a2a" },
  { key: "b", name: "Skydrop",   shape: "round",   base: "#2f8dff", light: "#acdaff", dark: "#0c3c9c" },
  { key: "p", name: "Duskgem",   shape: "diamond", base: "#aa52f2", light: "#e2b4ff", dark: "#581a98" },
];

// The four lands of the map, ten levels each: colours for the sky, the hills, the board frame and the map.
const LANDS = [
  { name: "Mossy Glade", deco: "glade", sky: ["#6ec6ee", "#d6f3c4"], hills: ["#9bd68e", "#62b869", "#3d9c54"], ground: ["#4fae52", "#2c7a3a"],
    tree: ["#3fa24f", "#256f38"], trunk: "#6b4226", frame: ["#d19a58", "#96602c", "#4a2a10"], tile: ["#183326", "#1e3e2e"], map: ["#74c463", "#5cae54"], path: "#ecd9a2" },
  { name: "Amber Hollow", deco: "autumn", sky: ["#ff9f4f", "#ffe6b0"], hills: ["#f2b062", "#dc8238", "#b95f28"], ground: ["#c97a30", "#8a481a"],
    tree: ["#e2572a", "#a8341c"], trunk: "#5a3420", frame: ["#e08a52", "#a04a26", "#4a1c0e"], tile: ["#33190f", "#3f2014"], map: ["#d99a48", "#c4853a"], path: "#f6e2b0" },
  { name: "Frost Pines", deco: "snow", sky: ["#4f86d6", "#d4ecff"], hills: ["#e4f2ff", "#b4d4f2", "#86b4e2"], ground: ["#e6f3ff", "#9ebfe2"],
    tree: ["#2f7a74", "#1c5058"], trunk: "#4a3628", frame: ["#c8dcec", "#6f8aa4", "#2a3a4e"], tile: ["#16263e", "#1c304c"], map: ["#dcecfa", "#c4dcf2"], path: "#8fb0d0" },
  { name: "Starfall Peak", deco: "stars", sky: ["#140f38", "#5c3c92"], hills: ["#544490", "#3a2c74", "#261b56"], ground: ["#33286a", "#18123c"],
    tree: ["#7fe0e8", "#3a8ac0"], trunk: "#2a2050", frame: ["#f0c860", "#5a488e", "#1a1238"], tile: ["#161034", "#1d1642"], map: ["#4a3c88", "#3c2f76"], path: "#b8a8f0" },
];

// Points. A matched jewel is worth "jewel" times the cascade number (2nd cascade = x2, 3rd = x3 ...).
const SCORE = { jewel: 20, blast: 30, line: 80, bomb: 120, rainbow: 250, combo: 300, ice: 50, crate: 40, chain: 30, stone: 60, drop: 500, moveLeft: 250 };

// Boosters. The player starts with START_BOOST and gets one more (in this order) for every STARS_PER_GIFT stars earned.
const BOOSTERS = [
  { key: "hammer",  name: "Hammer",   tip: "Tap any piece to break it." },
  { key: "shuffle", name: "Shuffle",  tip: "All jewels change places." },
  { key: "moves",   name: "+5 moves", tip: "Five more moves for this level." },
];
const START_BOOST = { hammer: 2, shuffle: 1, moves: 1 };
const STARS_PER_GIFT = 3;
const EXTRA_MOVES = 5;

// How the board moves (seconds, pixels per second).
const FEEL = { swap: 0.14, fallStart: 110, gravity: 3000, fallMax: 900, hintAfter: 5, lineStep: 0.03, bounce: 0.26 };

// Words that pop up as cascades chain.
const PRAISE = ["", "", "Nice!", "Great!", "Superb!", "Dazzling!", "Glintastic!"];

// Small helpers used everywhere.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const easeInOut = (t) => { t = clamp(t, 0, 1); return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; };
const backOut = (t) => { t = clamp(t, 0, 1); const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
const fmt = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
function hexRgb(h) { const n = parseInt(String(h).slice(1), 16) || 0; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function mix(a, b, t) {
  const A = hexRgb(a), C = hexRgb(b); t = clamp(t, 0, 1); let s = "#";
  for (let i = 0; i < 3; i++) s += Math.round(A[i] + (C[i] - A[i]) * t).toString(16).padStart(2, "0");
  return s;
}
function rgba(h, a) { const A = hexRgb(h); return "rgba(" + A[0] + "," + A[1] + "," + A[2] + "," + a + ")"; }
// A small random-number maker that gives the same numbers for the same seed (the map's trees stay where they are).
function seeded(seed) { let s = (seed * 9301 + 49297) % 233280; return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; }; }
