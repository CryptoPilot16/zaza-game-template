// powers.js: the powers offered after each cleared room. One line each: its name, rarity (0 common, 1 rare,
// 2 epic), how many times it stacks ("max"), its icon (a picture of the icons kit) and colour, the words on its card
// ("text", {n} = the number at that stack) and "mod": what it changes in the hero's stats (see calcStats in hero.js).
// "take" runs once when the card is picked. To add a power, add a line: the cards, the build bar and the pause list
// pick it up by themselves.

const POWERS = [
  // ---- the shot itself
  { id: "twin", name: "Twin shot", r: 1, max: 2, icon: "tokens", col: "#b0562c", text: "+{n} shot side by side, at half damage", per: 1, mod: (S, n) => { S.multi += n; } },
  { id: "fan", name: "Fan shot", r: 1, max: 2, icon: "share2", col: "#b0562c", text: "+{n} shots at an angle, at half damage", per: 2, mod: (S, n) => { S.fan += n; } },
  { id: "back", name: "Back shot", r: 0, max: 2, icon: "scroll_horizontal", col: "#b0562c", text: "+{n} shot behind you", per: 1, mod: (S, n) => { S.back += n; } },
  { id: "pierce", name: "Piercing", r: 0, max: 3, icon: "next", col: "#7a8a9a", text: "Shots pass through {n} more", per: 1, mod: (S, n) => { S.pierce += n; } },
  { id: "ricochet", name: "Ricochet", r: 1, max: 3, icon: "arrow_rotate", col: "#7a8a9a", text: "Shots jump to {n} more monsters", per: 1, mod: (S, n) => { S.ricochet += n; } },
  { id: "bounce", name: "Wall bounce", r: 0, max: 2, icon: "return", col: "#7a8a9a", text: "Shots bounce off walls {n} times", per: 2, mod: (S, n) => { S.wallBounce += n * 2; } },
  { id: "burn", name: "Burning", r: 0, max: 3, icon: "fire", col: "#d4612a", text: "Shots set monsters on fire: {n} damage a second", per: 6, mod: (S, n) => { S.burn += n; } },
  { id: "frost", name: "Frostbite", r: 0, max: 2, icon: "hexagon_outline", col: "#3c8fb0", text: "Shots slow monsters for {n} s", per: 1.5, mod: (S, n) => { S.frost += n; } },
  { id: "chain", name: "Chain lightning", r: 1, max: 3, icon: "share1", col: "#c9a824", text: "Hits arc to {n} monsters nearby", per: 2, mod: (S, n) => { S.chain += n; } },
  { id: "blast", name: "Blast shots", r: 1, max: 2, icon: "exploding", col: "#d4612a", text: "Shots burst: {n}% damage around", per: 40, mod: (S, n) => { S.blast += n; } },
  // ---- raw numbers
  { id: "quick", name: "Quick hands", r: 0, max: 5, icon: "fast_forward", col: "#b08a2c", text: "+{n}% attack speed", per: 12, mod: (S, n) => { S.ratePct += 0.12 * n; } },
  { id: "sharp", name: "Sharp edge", r: 0, max: 5, icon: "sword", col: "#b0562c", text: "+{n}% damage", per: 15, mod: (S, n) => { S.dmgPct += 0.15 * n; } },
  { id: "keen", name: "Keen eye", r: 0, max: 4, icon: "target", col: "#8a4fb0", text: "+{n}% critical hits", per: 8, mod: (S, n) => { S.crit += 0.08 * n; } },
  { id: "heavy", name: "Heavy crits", r: 1, max: 3, icon: "skull", col: "#8a4fb0", text: "Critical hits do +{n}% damage", per: 30, mod: (S, n) => { S.critMul += 0.3 * n; } },
  { id: "reach", name: "Long reach", r: 0, max: 2, icon: "larger", col: "#7a8a9a", text: "+{n}% reach, faster and bigger shots", per: 20, mod: (S, n) => { S.rangePct += 0.2 * n; } },
  { id: "giant", name: "Giant slayer", r: 1, max: 2, icon: "crown_a", col: "#c9a824", text: "+{n}% damage to bosses and elites", per: 25, mod: (S, n) => { S.giant += 0.25 * n; } },
  { id: "stand", name: "Firm stance", r: 0, max: 2, icon: "structure_tower", col: "#7a6a4c", text: "+{n}% damage after standing still 1 s", per: 20, mod: (S, n) => { S.stand += 0.2 * n; } },
  { id: "glass", name: "Glass cannon", r: 2, max: 1, icon: "rhombus", col: "#c8483c", text: "+50% damage, but 25% less health", per: 1, mod: (S) => { S.dmgPct += 0.5; S.hpMul *= 0.75; } },
  { id: "blood", name: "Bloodlust", r: 1, max: 2, icon: "dice_skull", col: "#c8483c", text: "Each kill: +{n}% attack speed for 4 s (up to 8 kills)", per: 5, mod: (S, n) => { S.bloodlust += 0.05 * n; } },
  { id: "last", name: "Last stand", r: 2, max: 1, icon: "suit_hearts_broken", col: "#c8483c", text: "Under a third of health: +60% damage and speed up", per: 1, mod: (S) => { S.lastStand = 1; } },
  // ---- things that fight beside you
  { id: "orbit", name: "Orbiting blades", r: 1, max: 4, icon: "spinner", col: "#7a8a9a", text: "{n} blades circle you and cut", per: 1, mod: (S, n) => { S.orbit += n; } },
  { id: "pet", name: "Lantern bat", r: 2, max: 2, icon: "campfire", col: "#c9a824", text: "A tame bat spits fire at monsters (level {n})", per: 1, mod: (S, n) => { S.pet += n; } },
  { id: "storm", name: "Storm rune", r: 1, max: 3, icon: "warning", col: "#c9a824", text: "Lightning strikes a monster every {n} s", per: -0.6, base: 3.4, mod: (S, n) => { S.storm += n; } },
  { id: "trail", name: "Flame trail", r: 0, max: 2, icon: "fire", col: "#c8742c", text: "Your dodge leaves fire: {n} damage a second", per: 14, mod: (S, n) => { S.trail += n; } },
  { id: "strike", name: "Dodge strike", r: 1, max: 2, icon: "exclamation", col: "#3f8f5a", text: "Rolling through monsters hits them for {n}%", per: 150, mod: (S, n) => { S.dodgeStrike += n; } },
  { id: "thorns", name: "Thorns", r: 0, max: 3, icon: "dice_sword", col: "#3f8f5a", text: "Monsters that touch you take {n} damage", per: 15, mod: (S, n) => { S.thorns += n; } },
  // ---- staying alive
  { id: "tough", name: "Tough hide", r: 0, max: 5, icon: "suit_hearts", col: "#c8483c", text: "+{n} health", per: 25, mod: (S, n) => { S.hpAdd += 25 * n; }, take: () => healHero(25) },
  { id: "leech", name: "Lifesteal", r: 1, max: 3, icon: "flask_half", col: "#b03c6a", text: "Each kill heals {n}", per: 1, mod: (S, n) => { S.lifesteal += n; } },
  { id: "ward", name: "Room ward", r: 1, max: 2, icon: "shield", col: "#4f6eb0", text: "A shield soaks {n} hit in every room", per: 1, mod: (S, n) => { S.shield += n; }, take: () => { if (typeof H !== "undefined") H.ward = (H.ward | 0) + 1; } },
  { id: "dodge2", name: "Second dodge", r: 1, max: 2, icon: "forward", col: "#3f8f5a", text: "+{n} dodge roll in a row", per: 1, mod: (S, n) => { S.dodges += n; } },
  { id: "boots", name: "Swift boots", r: 0, max: 3, icon: "up_right", col: "#3f8f5a", text: "+{n}% move speed", per: 10, mod: (S, n) => { S.speedPct += 0.1 * n; } },
  { id: "plate", name: "Iron skin", r: 0, max: 3, icon: "dice_shield", col: "#4f6eb0", text: "{n}% less damage taken", per: 8, mod: (S, n) => { S.armor += 0.08 * n; } },
  { id: "angel", name: "Second breath", r: 2, max: 1, icon: "award", col: "#c9a824", text: "Fall once and stand up with half your health", per: 1, mod: (S) => { S.revive += 1; } },
  { id: "feast", name: "Feast", r: 0, max: 3, icon: "resource_apple", col: "#b03c6a", text: "Heal 40 now. Hearts heal {n}% more", per: 30, mod: (S, n) => { S.healPct += 0.3 * n; }, take: () => healHero(40) },
  // ---- special, coins
  { id: "tempo", name: "Quick special", r: 0, max: 3, icon: "hourglass", col: "#3c8fb0", text: "Special is ready {n}% sooner", per: 18, mod: (S, n) => { S.specialPct += 0.18 * n; } },
  { id: "magnet", name: "Magnet", r: 0, max: 2, icon: "pouch_add", col: "#b09a2c", text: "Pick up from afar, +{n}% coins", per: 20, mod: (S, n) => { S.magnet += n; S.coinPct += 0.2 * n; } },
  { id: "fortune", name: "Fortune", r: 1, max: 2, icon: "dollar", col: "#b09a2c", text: "A key now. Chests hold {n}% more", per: 50, mod: (S, n) => { S.chestPct += 0.5 * n; }, take: () => { R.keys++; } },
];
const POWER = {};
for (const p of POWERS) POWER[p.id] = p;

// the words on a card for stack n ("+2 shots at an angle")
function powerText(p, n) {
  const v = p.base != null ? p.base + p.per * n : p.per * n;
  return p.text.replace("{n}", String(Math.round(v * 10) / 10));
}

// Three (or "count") powers to offer: none that is full, rarer ones less often. minR lifts the lowest rarity (bosses).
function rollPowers(count, minR, rng) {
  rng = rng || Math.random;
  const pool = POWERS.filter((p) => (R.powers[p.id] | 0) < p.max && p.r >= (minR | 0));
  const out = [];
  const weight = (p) => [10, 4.5, 1.6][p.r] * ((R.powers[p.id] | 0) > 0 ? 1.5 : 1);  // what you already have comes back more often
  while (out.length < count && pool.length) {
    let sum = 0; for (const p of pool) sum += weight(p);
    let x = rng() * sum, pick = pool.length - 1;
    for (let i = 0; i < pool.length; i++) { x -= weight(pool[i]); if (x <= 0) { pick = i; break; } }
    out.push(pool.splice(pick, 1)[0]);
  }
  return out;
}
function givePower(id) {
  const p = POWER[id]; if (!p) return;
  R.powers[id] = Math.min(p.max, (R.powers[id] | 0) + 1);
  if (!R.order.includes(id)) R.order.push(id);
  calcStats();
  if (p.take) p.take();
}
