// data.js: every number and name of the game in one place: the grid, the rules of a battle, the five towers
// (three tiers each and two specialisations), the enemies and bosses, the two commander powers and the twelve
// permanent upgrades that stars buy. Change a number here and the whole game follows.

const TILE = 32, COLS = 20, ROWS = 11, OY = 4; // the map is 20 x 11 squares of 32 px, pushed 4 px down
const W = 640, H = 360;

const RULES = {
  lives: 20,            // gate health at the start of a battle
  sellBack: 0.7,        // part of the gold spent on a tower that selling returns
  interest: 0.04,       // gold kept in the bank grows by this much when a wave is cleared ...
  interestCap: 30,      // ... up to this much a wave
  clearGold: 12,        // gold for clearing a wave, plus clearStep for each wave before it
  clearStep: 2,
  earlyGold: 2,         // gold for each second left on the clock when the next wave is called early
  rest: 12,             // seconds between waves
  firstRest: 20,        // seconds before the first wave
  hpBase: 0.07,         // enemy health grows with the wave number n: 1 + hpBase * n + hpCurve * n * n + hpLate * n * n * n
  hpCurve: 0.004,
  hpLate: 0.0004,       // (the last part is what makes waves 21 to 30 bite)
  hard: { hp: 1.4, lives: 10, speed: 1.08 },
  stars: [1, 10, 17],   // lives left for one, two and three stars (three needs 17 of 20)
};

// What a shot is made of decides who shrugs it off: armour stops bullets, insulation stops energy.
// "says" is the one line the build ring shows. Costs in tiers are the price of THAT step.
const TOWERS = [
  { id: "gun", name: "Gunner", key: "1", says: "Fast shots at one target. Hits planes. Weak on armour.", dtype: "bullet", air: true, ground: true,
    tiers: [
      { cost: 60, dmg: 8, rate: 0.46, range: 92 },
      { cost: 55, dmg: 13, rate: 0.43, range: 98 },
      { cost: 105, dmg: 21, rate: 0.4, range: 106 }],
    specs: [
      { id: "gatling", name: "Gatling", cost: 210, says: "Spins up into a storm of bullets.", dmg: 13, rate: 0.1, range: 106, spin: 2.2 },
      { id: "marksman", name: "Marksman", cost: 210, says: "Huge range. Pierces armour and spots Ghosts.", dmg: 165, rate: 1.55, range: 185, pierce: true, detect: true, crit: 0.25 }] },
  { id: "cannon", name: "Cannon", key: "2", says: "Slow shells that blast a whole group. Ground only.", dtype: "blast", air: false, ground: true,
    tiers: [
      { cost: 110, dmg: 24, rate: 1.7, range: 100, splash: 30 },
      { cost: 90, dmg: 40, rate: 1.65, range: 106, splash: 34 },
      { cost: 160, dmg: 66, rate: 1.55, range: 112, splash: 38 }],
    specs: [
      { id: "bertha", name: "Big Bertha", cost: 280, says: "A giant shell that stuns what it hits.", dmg: 180, rate: 2.3, range: 124, splash: 54, stun: 0.7 },
      { id: "napalm", name: "Firestarter", cost: 260, says: "Shells leave a fire that burns through armour.", dmg: 66, rate: 1.5, range: 112, splash: 40, fire: { dps: 34, secs: 3.2 } }] },
  { id: "frost", name: "Chiller", key: "3", says: "Cold pulses slow everything near it.", dtype: "energy", air: true, ground: true,
    tiers: [
      { cost: 90, dmg: 3, rate: 1.3, range: 70, slow: 0.34, slowT: 1.7 },
      { cost: 70, dmg: 6, rate: 1.25, range: 78, slow: 0.44, slowT: 1.8 },
      { cost: 120, dmg: 10, rate: 1.2, range: 86, slow: 0.52, slowT: 1.9 }],
    specs: [
      { id: "deep", name: "Deep Freeze", cost: 220, says: "Every third pulse freezes enemies solid.", dmg: 12, rate: 1.2, range: 90, slow: 0.58, slowT: 2, freeze: 1.1, every: 3 },
      { id: "brittle", name: "Shatter", cost: 220, says: "Chilled enemies take a third more damage from all.", dmg: 26, rate: 1.1, range: 92, slow: 0.5, slowT: 2.2, brittle: 0.35 }] },
  { id: "coil", name: "Spark Coil", key: "4", says: "Lightning that jumps from enemy to enemy.", dtype: "energy", air: true, ground: true,
    tiers: [
      { cost: 130, dmg: 20, rate: 1.1, range: 88, chain: 3, fall: 0.75 },
      { cost: 100, dmg: 31, rate: 1.05, range: 92, chain: 4, fall: 0.78 },
      { cost: 170, dmg: 48, rate: 1.0, range: 98, chain: 5, fall: 0.8 }],
    specs: [
      { id: "storm", name: "Storm Mast", cost: 280, says: "The bolt jumps through nine enemies at full power.", dmg: 58, rate: 0.95, range: 104, chain: 9, fall: 1 },
      { id: "overload", name: "Overload", cost: 280, says: "One giant bolt. Breaks shields and stuns.", dmg: 300, rate: 1.5, range: 108, chain: 1, fall: 1, shieldx: 3, stun: 0.5 }] },
  { id: "rocket", name: "Rocket Rack", key: "5", says: "Long range homing rockets. Best against planes.", dtype: "blast", air: true, ground: true,
    tiers: [
      { cost: 150, dmg: 58, rate: 2.4, range: 150, splash: 20, airx: 1.6 },
      { cost: 110, dmg: 96, rate: 2.3, range: 158, splash: 22, airx: 1.6 },
      { cost: 190, dmg: 150, rate: 2.15, range: 166, splash: 24, airx: 1.6, twin: true }],
    specs: [
      { id: "flak", name: "Sky Sweeper", cost: 300, says: "Four rockets at four targets. Double on planes.", dmg: 78, rate: 1.6, range: 170, splash: 22, airx: 2, salvo: 4 },
      { id: "buster", name: "Warhead", cost: 320, says: "One huge missile. Half again as much on bosses.", dmg: 620, rate: 3.5, range: 215, splash: 42, airx: 1, bossx: 1.5 }] },
];
const TARGETING = [["first", "First"], ["strong", "Strong"], ["close", "Close"]];

// art: a picture from the td kit. size: how big it is drawn. armor: the part of BULLET damage stopped.
// resist: the part of ENERGY damage (and of slows) stopped. lives: what it costs the gate (1 if not given).
const ENEMIES = {
  grunt:   { name: "Grunt", art: "enemy_green", size: 0.8, hp: 26, speed: 34, gold: 4, tip: "Grunts: plain foot soldiers." },
  runner:  { name: "Runner", art: "enemy_brown", size: 0.66, hp: 15, speed: 64, gold: 4, tip: "Runners are fast. A Chiller slows them down." },
  heavy:   { name: "Ironclad", art: "enemy_grey", size: 0.96, hp: 62, speed: 25, gold: 8, armor: 0.65, tip: "Ironclads shrug off bullets. Use Cannons or Coils." },
  visor:   { name: "Visor", art: "enemy_red_visor", size: 0.84, hp: 46, speed: 33, gold: 7, resist: 0.75, tip: "Visors are insulated: Coils and Chillers barely work." },
  medic:   { name: "Medic", art: "enemy_green", size: 0.82, hp: 40, speed: 31, gold: 9, heal: { r: 48, pct: 0.07, every: 1.2 }, tip: "Medics heal those around them. Shoot them first." },
  shield:  { name: "Shieldbearer", art: "enemy_brown", size: 0.9, hp: 36, speed: 30, gold: 9, shield: 55, tip: "Shieldbearers carry a bubble that soaks up hits." },
  ghost:   { name: "Ghost", art: "enemy_grey", size: 0.78, hp: 30, speed: 46, gold: 8, stealth: true, tint: "#3a2a5c", tip: "Ghosts are only seen up close, or after a blast or a cold pulse." },
  carrier: { name: "Carrier", art: "tank_sand_body", size: 0.56, hp: 120, speed: 27, gold: 8, lives: 2, split: ["runner", 4], crate: true, tip: "A Carrier lets out four Runners when it breaks." },
  tank:    { name: "Tank", art: "tank_green_body", turret: "tank_green_turret", size: 0.6, hp: 300, speed: 19, gold: 20, armor: 0.5, lives: 3, tip: "Tanks are slow, armoured and worth 3 lives." },
  siege:   { name: "Sand Tank", art: "tank_sand_body", turret: "tank_sand_turret", size: 0.6, hp: 220, speed: 27, gold: 18, resist: 0.6, lives: 3, tip: "Sand Tanks are quick and insulated. Bring shells and rockets." },
  plane:   { name: "Dart", art: "plane_green", shadow: "plane_green_shadow", size: 0.55, hp: 40, speed: 54, gold: 9, fly: true, tip: "Planes fly straight over. Cannons can not reach them." },
  bomber:  { name: "Bomber", art: "plane_grey", shadow: "plane_grey_shadow", size: 0.74, hp: 190, speed: 30, gold: 18, armor: 0.35, lives: 2, fly: true, tip: "Bombers are flying armour. Rockets love them." },
  // the three bosses (waves 10, 20 and 30), each with its own trick
  mule:    { name: "Iron Mule", art: "tank_green_body", turret: "tank_green_turret", size: 1.05, hp: 1000, speed: 13, gold: 120, armor: 0.4, lives: 8, boss: true, trick: "jam", tip: "The Iron Mule jams the tower nearest to it." },
  crow:    { name: "Storm Crow", art: "plane_grey", shadow: "plane_grey_shadow", size: 1.35, hp: 1250, speed: 12, gold: 160, lives: 10, fly: true, boss: true, trick: "drop", tip: "The Storm Crow drops soldiers onto the road." },
  warden:  { name: "The Warden", art: "tank_sand_body", turret: "tank_sand_turret", size: 1.2, hp: 1700, speed: 11, gold: 250, armor: 0.3, resist: 0.3, shield: 450, lives: 15, boss: true, trick: "escort", tip: "The Warden's shield grows back, and it calls an escort." },
};

// The commander's two powers: tap the button (or Q / E), then tap the map.
const POWERS = [
  { id: "strike", name: "Air Strike", key: "q", cool: 38, r: 54, dmg: 260, says: "Bombs a spot. Hits everything there, planes too." },
  { id: "cryo", name: "Cryo Bomb", key: "e", cool: 46, r: 70, secs: 3.2, says: "Freezes all enemies in a wide circle." },
];

// The upgrade tree: three branches of four, bought top to bottom with stars. "v" is the number the code reads.
const TREE = [
  { id: "chest", col: 0, name: "War Chest", cost: 1, icon: "pouch_add", v: 60, says: "Start every battle with 60 more gold." },
  { id: "salvage", col: 0, name: "Salvage", cost: 1, icon: "wrench", v: 0.85, says: "Selling a tower gives back 85% instead of 70%." },
  { id: "bounty", col: 0, name: "Bounty", cost: 2, icon: "dollar", v: 0.12, says: "12% more gold from every enemy." },
  { id: "bank", col: 0, name: "Bank Charter", cost: 2, icon: "tokens_stack", v: 2, says: "Double interest on gold you keep, up to 60 a wave." },
  { id: "barrels", col: 1, name: "Tuned Barrels", cost: 1, icon: "sword", v: 0.08, says: "All towers deal 8% more damage." },
  { id: "sights", col: 1, name: "Long Sights", cost: 2, icon: "target", v: 0.08, says: "All towers reach 8% further." },
  { id: "crews", col: 1, name: "Trained Crews", cost: 2, icon: "character", v: 0.12, says: "Tower upgrades cost 12% less." },
  { id: "crit", col: 1, name: "Lucky Shots", cost: 3, icon: "dice_3d", v: 0.1, says: "Every hit has a 1 in 10 chance to deal double." },
  { id: "walls", col: 2, name: "Thick Gate", cost: 1, icon: "structure_wall", v: 5, says: "The gate has 5 more lives." },
  { id: "bombs", col: 2, name: "Heavy Bombs", cost: 2, icon: "exploding", v: 0.5, says: "The Air Strike hits half again as hard, in a wider circle." },
  { id: "cold", col: 2, name: "Long Winter", cost: 2, icon: "hourglass", v: 1.6, says: "The Cryo Bomb holds enemies 1.6 seconds longer." },
  { id: "radio", col: 2, name: "Fast Radio", cost: 3, icon: "timer_cw_75", v: 0.3, says: "Both powers are ready 30% sooner." },
];
const BRANCHES = ["Supply", "Arsenal", "Command"];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;
