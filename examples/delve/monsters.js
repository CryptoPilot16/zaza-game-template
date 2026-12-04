// monsters.js: the monster table, the elite kinds and the three bosses. Data only: how each one moves and attacks
// is in enemies.js (by its "ai" word) and boss.js (by the boss's "moves").
// hp, dmg and speed are for floor 1 (FLOOR.hpMul and FLOOR.dmgMul in data.js raise them deeper down).
// cost = how much of a room's monster budget one takes; from = the first floor it shows up on.

const MONSTERS = [
  { id: "rat", name: "Rat", sprite: "dungeon/rat_brown.png", ai: "chase", hp: 13, dmg: 7, speed: 84, r: 8, cost: 1, from: 1, coins: 1 },
  { id: "slime", name: "Slime", sprite: "dungeon/slime_green.png", ai: "hop", hp: 24, dmg: 9, speed: 150, r: 9, cost: 1.5, from: 1, coins: 1 },
  { id: "bat", name: "Bat", sprite: "dungeon/bat.png", ai: "swoop", hp: 12, dmg: 8, speed: 105, r: 8, cost: 1.5, from: 1, coins: 1, fly: true },
  { id: "spider", name: "Spitter", sprite: "dungeon/spider.png", ai: "shoot", hp: 22, dmg: 9, speed: 58, r: 9, cost: 2.5, from: 2, coins: 2 },
  { id: "crab", name: "Ram crab", sprite: "dungeon/crab_red.png", ai: "charge", hp: 36, dmg: 13, speed: 50, r: 10, cost: 3, from: 2, coins: 2 },
  { id: "blob", name: "Big slime", sprite: "dungeon/slime_green.png", ai: "hop", hp: 52, dmg: 12, speed: 130, r: 14, scale: 3, cost: 3.5, from: 3, coins: 2, split: "slime" },
  { id: "bomber", name: "Fuse rat", sprite: "dungeon/rat_grey.png", ai: "bomber", hp: 16, dmg: 20, speed: 98, r: 8, cost: 2.5, from: 3, coins: 2, carry: "town/bomb.png" },
  { id: "ghost", name: "Ghost", sprite: "dungeon/ghost.png", ai: "phase", hp: 26, dmg: 12, speed: 62, r: 9, cost: 3, from: 4, coins: 2, fly: true },
  { id: "cultist", name: "Cultist", sprite: "dungeon/cultist.png", ai: "summon", hp: 32, dmg: 10, speed: 52, r: 9, cost: 4, from: 5, coins: 3, most: 2, calls: "rat" },
  { id: "guard", name: "Iron guard", sprite: "dungeon/knight_visor.png", ai: "guard", hp: 58, dmg: 15, speed: 50, r: 10, cost: 4.5, from: 6, coins: 3, tint: "rgba(120,40,160,0.45)", carry: "dungeon/shield_steel.png" },
  { id: "cyclops", name: "Cyclops", sprite: "dungeon/cyclops.png", ai: "slam", hp: 105, dmg: 18, speed: 52, r: 11, cost: 6, from: 7, coins: 4 },
  { id: "mimic", name: "Mimic", sprite: "dungeon/mimic.png", ai: "mimic", hp: 70, dmg: 14, speed: 190, r: 10, cost: 5, from: 99, coins: 14 },
  // smaller ones that only come from others
  { id: "spiderling", name: "Spiderling", sprite: "dungeon/spider.png", ai: "chase", hp: 9, dmg: 6, speed: 104, r: 6, scale: 1, cost: 0.5, from: 99, coins: 0 },
  { id: "ember", name: "Ember slime", sprite: "dungeon/slime_green.png", ai: "hop", hp: 20, dmg: 10, speed: 160, r: 9, cost: 1.5, from: 99, coins: 1, tint: "rgba(255,90,20,0.6)" },
];
const MONSTER = {};
for (const m of MONSTERS) MONSTER[m.id] = m;

// An elite has an aura, more health and one of these.
const ELITES = [
  { id: "swift", name: "Swift", col: "#7be0ff", hp: 2.2, speed: 1.4 },
  { id: "volley", name: "Spitting", col: "#ff8a3c", hp: 2.4, ring: 3.2 },      // a ring of bullets every 3.2 s
  { id: "tough", name: "Hulking", col: "#c486ff", hp: 3.6, heavy: true },      // can't be pushed back
];

// Bosses: one every 5th floor, in this order (then again, stronger, in the endless dungeon).
// phases: below "under" (share of health) the boss uses that list of moves, in order, again and again.
// The moves are written in boss.js: hop, hop3, ring, ring2, spiral, aim, summon, charge, meteor, jets, rest.
const BOSSES = [
  { id: "gelking", name: "The Gel King", sprite: "dungeon/slime_green.png", scale: 6, r: 30, hp: 2300, dmg: 15, calls: "slime", col: "#5fe0a0", crown: true,
    phases: [{ under: 1, moves: ["hop", "aim", "hop", "ring", "rest"] }, { under: 0.5, moves: ["hop3", "ring2", "summon", "spiral", "rest"] }] },
  { id: "brood", name: "The Broodmother", sprite: "dungeon/spider.png", scale: 6, r: 30, hp: 8000, dmg: 19, calls: "spiderling", col: "#ff9a5a",
    phases: [{ under: 1, moves: ["aim", "charge", "summon", "ring", "rest"] }, { under: 0.6, moves: ["spiral", "charge", "meteor", "summon", "rest"] },
      { under: 0.25, moves: ["charge", "ring2", "charge", "spiral", "meteor"] }] },
  { id: "warden", name: "The Ember Warden", sprite: "dungeon/cyclops.png", scale: 6, r: 30, hp: 20000, dmg: 24, calls: "ember", col: "#ff6a3c", tint: "rgba(255,70,10,0.42)",
    phases: [{ under: 1, moves: ["meteor", "aim", "hop", "jets", "rest"] }, { under: 0.66, moves: ["jets", "ring2", "charge", "meteor", "summon", "rest"] },
      { under: 0.3, moves: ["hop3", "spiral", "jets", "meteor", "ring2"] }] },
];
