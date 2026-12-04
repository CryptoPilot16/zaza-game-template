// data.js: the names and numbers of Emberdeep that are not powers or monsters: sizes, the feel of the controls,
// the four heroes, the smith's upgrades, the well's blessings, gear, shop prices and how a floor is laid out.
// Change a number here and the whole game follows.

const T = 32, GW = 20, GH = 12, OY = -12;      // a tile on screen, the room in tiles, the room's y offset on the canvas
const FLOORS = 15;                               // the last floor of the story; after it the dungeon goes on without end
const BOSS_EVERY = 5;

const RARITY = [
  { name: "Common", col: "#d9d4c7", dark: "#5b574f" },
  { name: "Rare", col: "#58b7ff", dark: "#1d4f7c" },
  { name: "Epic", col: "#c486ff", dark: "#5a2f8a" },
  { name: "Legendary", col: "#ffb13b", dark: "#8a4f0c" },
];

const FEEL = {
  dodgeTime: 0.26, dodgeSpeed: 340, dodgeCd: 1.1,   // the roll: how long, how fast, the wait for a new charge
  hurtSafe: 0.75,                                    // seconds without damage after a hit
  potionHeal: 40, potionMax: 3, heartHeal: 18,
  pickup: 30, cardDelay: 0.9, botPick: 0.6,
  extraShot: 0.5,                                    // the damage of each extra shot from Twin shot and Fan shot
  light: 0.74,                                       // how dark the dungeon is away from light (0 to 1)
};

// shot: "wave" cuts through all, "arrow" is fast and far, "bolt" bursts on a hit, "axe" flies out and comes back
const HEROES = [
  { id: "knight", name: "Knight", sprite: "dungeon/knight_helmet.png", weapon: "dungeon/sword_broad.png", shot: "wave", cost: 0,
    hp: 120, dmg: 20, rate: 1.7, range: 150, speed: 118, special: "whirl", specialName: "Whirl", specialCd: 9,
    about: "Sword waves cut through every monster in their path.", specialAbout: "A spin that hits all around and breaks bullets." },
  { id: "ranger", name: "Ranger", sprite: "dungeon/ranger.png", weapon: "town/bow.png", shot: "arrow", cost: 150,
    hp: 90, dmg: 12, rate: 2.7, range: 330, speed: 128, special: "volley", specialName: "Volley", specialCd: 8,
    about: "Fast arrows from far away. Quick on the feet.", specialAbout: "Two fans of arrows in a blink." },
  { id: "wizard", name: "Wizard", sprite: "dungeon/wizard.png", weapon: "dungeon/staff_purple.png", shot: "bolt", cost: 500,
    hp: 80, dmg: 19, rate: 1.5, range: 290, speed: 114, special: "nova", specialName: "Frost ring", specialCd: 11,
    about: "Bolts that seek monsters and burst on a hit.", specialAbout: "A ring of frost that freezes monsters and wipes bullets." },
  { id: "dwarf", name: "Dwarf", sprite: "dungeon/dwarf.png", weapon: "dungeon/axe.png", shot: "axe", cost: 1200,
    hp: 135, dmg: 15, rate: 1.4, range: 185, speed: 110, special: "keg", specialName: "Powder keg", specialCd: 10,
    about: "Axes fly out and come back, hitting twice.", specialAbout: "Throws a keg that blows up a crowd." },
];

// The smith: 10 upgrades x 5 ranks, kept for good. cost of rank n = round(base * COST_STEP[n]).
const COST_STEP = [1, 2.5, 5.5, 11, 20];
const UPGRADES = [
  { id: "vigor", name: "Vigor", icon: "suit_hearts", col: "#c8483c", base: 30, per: 12, text: "+{n} health" },
  { id: "might", name: "Might", icon: "sword", col: "#b0562c", base: 36, per: 6, text: "+{n}% damage" },
  { id: "haste", name: "Haste", icon: "fast_forward", col: "#b08a2c", base: 36, per: 4, text: "+{n}% attack speed" },
  { id: "fleet", name: "Fleet feet", icon: "up_right", col: "#3f8f5a", base: 28, per: 3, text: "+{n}% move speed" },
  { id: "focus", name: "Focus", icon: "target", col: "#8a4fb0", base: 34, per: 3, text: "+{n}% critical hits" },
  { id: "guard", name: "Guard", icon: "shield", col: "#4f6eb0", base: 34, per: 4, text: "{n}% less damage taken" },
  { id: "greed", name: "Greed", icon: "pouch_add", col: "#b09a2c", base: 30, per: 10, text: "+{n}% coins found" },
  { id: "mending", name: "Mending", icon: "flask_full", col: "#b03c6a", base: 26, per: 12, text: "+{n}% healing" },
  { id: "insight", name: "Insight", icon: "arrow_rotate", col: "#3c8fb0", base: 44, per: 1, text: "Redraw the power cards: {n} a run" },
  { id: "supplies", name: "Supplies", icon: "pouch", col: "#7a6a4c", base: 24, per: 12, text: "Start with {n} more coins" },
];

// The wishing well: one blessing for the next run. "floor" = the best floor that opens it.
const BLESSINGS = [
  { id: "none", name: "No wish", icon: "cross", col: "#6a625a", floor: 0, text: "Go as you are." },
  { id: "hearty", name: "Hearty", icon: "suit_hearts", col: "#c8483c", floor: 2, text: "+30 health for the run." },
  { id: "purse", name: "Full purse", icon: "pouch", col: "#b09a2c", floor: 3, text: "Start with 40 coins and a key." },
  { id: "gift", name: "Gifted", icon: "star", col: "#3c8fb0", floor: 4, text: "Start with a rare power." },
  { id: "swift", name: "Wind at your back", icon: "up_right", col: "#3f8f5a", floor: 6, text: "+10% speed and a second dodge." },
  { id: "phoenix", name: "Second breath", icon: "award", col: "#c8742c", floor: 9, text: "Fall once and stand up again." },
];

// Gear found in a run (kept until the run ends). Three slots; each kind has its picture and what it gives.
// "k" is a stat of the hero (see calcStats in hero.js), "v" its size for a Common one; rarer ones are stronger.
const GEAR_MULT = [1, 1.6, 2.4, 3.4];
const GEAR = [
  { slot: "weapon", name: "Dagger", sprite: "dungeon/dagger.png", k: "ratePct", v: 0.08, word: "attack speed" },
  { slot: "weapon", name: "Short sword", sprite: "dungeon/sword_short.png", k: "dmgPct", v: 0.1, word: "damage" },
  { slot: "weapon", name: "Cleaver", sprite: "dungeon/cleaver.png", k: "critMul", v: 0.2, word: "critical damage" },
  { slot: "weapon", name: "War hammer", sprite: "dungeon/hammer.png", k: "giant", v: 0.15, word: "damage to bosses and elites" },
  { slot: "weapon", name: "Spear", sprite: "dungeon/spear.png", k: "rangePct", v: 0.1, word: "reach" },
  { slot: "weapon", name: "Twin axe", sprite: "dungeon/axe_double.png", k: "crit", v: 0.05, word: "critical hits" },
  { slot: "shield", name: "Oak shield", sprite: "dungeon/shield_wood.png", k: "hpAdd", v: 14, flat: true, word: "health" },
  { slot: "shield", name: "Steel shield", sprite: "dungeon/shield_steel.png", k: "armor", v: 0.05, word: "less damage taken" },
  { slot: "flask", name: "Swift tonic", sprite: "dungeon/potion_tall_blue.png", k: "speedPct", v: 0.05, word: "move speed" },
  { slot: "flask", name: "Lucky tonic", sprite: "dungeon/potion_tall_green.png", k: "coinPct", v: 0.15, word: "coins found" },
  { slot: "flask", name: "Fury tonic", sprite: "dungeon/potion_tall_red.png", k: "specialPct", v: 0.1, word: "faster special" },
];
const SLOTS = ["weapon", "shield", "flask"];
const SLOT_NAME = { weapon: "Weapon", shield: "Shield", flask: "Tonic" };

const SHOP = { potion: 18, key: 22, heal: 30, power: 55, gear: [35, 60, 95, 140], perFloor: 0.06 };

// How a floor is built and how hard it is.
const FLOOR = {
  fights: (f) => 2 + (f >= 4 ? 1 : 0) + (f >= 9 ? 1 : 0),      // fight rooms on the way to the stairs
  budget: (f, i) => 6.5 + f * 1.9 + i * 0.8,                       // monster points in one wave of fight room i of floor f
  waves: (f) => (f >= 8 ? 3 : f >= 3 ? 2 : 1),
  hpMul: (f) => Math.pow(1.19, f - 1),                          // monsters' health: about double every 5 floors
  dmgMul: (f) => 1 + 0.08 * (f - 1),
  eliteChance: (f) => (f < 2 ? 0 : Math.min(0.45, 0.08 + f * 0.025)),
  coinMul: (f) => 1 + f * 0.06,
  giveUpTime: 150,                                               // a fight room that lasts this long ends itself
};

const COL = { gold: "#ffd23f", white: "#ffffff", dim: "#b9ad9c", green: "#7be07b", red: "#ff6a5a", ink: "#1a1210", ember: "#ff8a3c" };
