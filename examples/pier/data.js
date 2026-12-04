// data.js: Willow Pier's numbers: the sea's depth, the fish kinds, junk, the 3 upgrades, the day's colours, small helpers.
const SURF_Y = 150;        // screen y of the water line while the camera is at the top
const HUD_H = 34;          // the top bar
const SEA_FLOOR = 1900;    // world y of the sand (the water line is world y 0); 10 px = 1 m
const DAY_SECS = 180;      // one day of fishing, sunrise to sunset
const GOLDEN_SECS = 30;    // the last 30 s of the day: every fish pays x1.5
const GOAL = 1200;         // coins in the purse at sunset to beat the day
const BOAT_X = 214;        // the boat's middle
const HOOK_R = 11;         // the hook's catching radius
const FULL_BONUS = 0.2;    // a full line pays +20%

// Kenney fish all face RIGHT (flip them to swim left). Deeper = bigger, rarer, worth more.
// min/max: the depth band they swim in; count: how many live in the sea; speed: px/s.
const FISH_KINDS = [
  { id: "minnow", name: "Minnow", art: "fish/fish_pink.png", min: 30, max: 380, scale: 0.56, value: 4, speed: [55, 85], count: 13 },
  { id: "sunny", name: "Sunfish", art: "fish/fish_orange.png", min: 110, max: 640, scale: 0.7, value: 8, speed: [40, 65], count: 11 },
  { id: "bluegill", name: "Bluegill", art: "fish/fish_blue.png", min: 300, max: 950, scale: 0.8, value: 14, speed: [45, 70], count: 9 },
  { id: "whisker", name: "Whiskerfish", art: "fish/fish_grey.png", min: 540, max: 1250, scale: 0.9, value: 20, speed: [30, 50], count: 7 },
  { id: "greenback", name: "Greenback", art: "fish/fish_green.png", min: 760, max: 1450, scale: 0.95, value: 30, speed: [40, 60], count: 7 },
  { id: "snapper", name: "Ruby Snapper", art: "fish/fish_red.png", min: 1020, max: 1700, scale: 1.05, value: 45, speed: [45, 72], count: 6 },
  { id: "puffer", name: "Puffer", art: "fish/fish_brown.png", min: 1220, max: 1800, scale: 0.9, value: 60, speed: [20, 34], count: 4, puff: true },
  { id: "eel", name: "Lantern Eel", art: "fish/fish_grey_long_a.png", art2: "fish/fish_grey_long_b.png", min: 1420, max: 1850, scale: 0.88, value: 90, speed: [60, 88], count: 4, eel: true },
  { id: "kingfin", name: "Golden Kingfin", art: "fish/fish_orange_outline.png", min: 1800, max: 1862, scale: 1.6, value: 400, speed: [70, 105], count: 1, golden: true },
];

// Junk takes a place on the line and pays nothing.
const BONES = ["fish/fish_blue_skeleton.png", "fish/fish_green_skeleton.png", "fish/fish_orange_skeleton.png", "fish/fish_pink_skeleton.png", "fish/fish_red_skeleton.png"];

// The shop: level 1 is what you start with; costs[i] buys level i + 2.
const UPGRADES = [
  { id: "line", name: "LINE", key: "1", levels: [260, 480, 760, 1080, 1440, 1880], costs: [30, 80, 170, 300, 460], show: (v) => Math.round(v / 10), unit: " m" },
  { id: "hook", name: "HOOK", key: "2", levels: [3, 4, 6, 8, 11, 14], costs: [20, 60, 130, 240, 400], show: (v) => v, unit: " fish" },
  { id: "reel", name: "REEL", key: "3", levels: [130, 170, 220, 280, 350, 430], costs: [25, 70, 150, 280, 460], show: (v) => Math.round(v / 10), unit: " m/s" },
];

// The sea darkens with depth: [depth, colour].
const WATER_STOPS = [[0, [86, 190, 220]], [350, [40, 132, 182]], [850, [22, 84, 142]], [1350, [12, 48, 98]], [1950, [5, 20, 48]]];

// The sky over the day: [day progress 0-1, top colour, horizon colour].
const SKY_KEYS = [
  [0.0, [250, 160, 140], [255, 222, 186]],
  [0.14, [104, 186, 240], [204, 236, 255]],
  [0.68, [96, 176, 236], [206, 236, 255]],
  [0.84, [236, 132, 92], [255, 212, 150]],
  [1.0, [70, 52, 112], [236, 140, 104]],
];

const GOLD = "#ffd23f", WHITE = "#ffffff", GREEN = "#7dff8a", INK = "rgba(6,18,38,0.72)";

function mixRGB(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
function rgba(c, a = 1) { return `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`; }
// The colour(s) at x between keyed stops: keys = [[at, colA, colB?], ...] sorted by at.
function keyed(keys, x, col = 1) {
  if (x <= keys[0][0]) return keys[0][col];
  for (let i = 1; i < keys.length; i++) {
    if (x <= keys[i][0]) { const a = keys[i - 1], b = keys[i]; return mixRGB(a[col], b[col], (x - a[0]) / (b[0] - a[0])); }
  }
  return keys[keys.length - 1][col];
}
function upValue(u, lvl) { return u.levels[Math.min(lvl, u.levels.length) - 1]; }
function upCost(u, lvl) { return lvl >= u.levels.length ? null : u.costs[lvl - 1]; }
// The water line's height at x (it rolls all day).
function wave(x, t) { return Math.sin(x * 0.035 + t * 1.7) * 3 + Math.sin(x * 0.083 - t * 2.4) * 1.6; }
// One rounded rectangle path.
function rrect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
// A gold coin drawn with shapes (the HUD and the flying coins).
function coinIcon(ctx, x, y, r) {
  ctx.fillStyle = "#b8860b"; ctx.beginPath(); ctx.arc(x, y + 1, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffd23f"; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#fff3b0"; ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.35, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#c9971a"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, r * 0.62, 0, Math.PI * 2); ctx.stroke();
}
