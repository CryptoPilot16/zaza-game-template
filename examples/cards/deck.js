// deck.js: the cards, the 6-deck shoe (reshuffled at the cut card), hand totals, and the table's rooms and numbers.
const SUITS = ["hearts", "diamonds", "clubs", "spades"];
const RANKS = ["A", "02", "03", "04", "05", "06", "07", "08", "09", "10", "J", "Q", "K"];
const DECKS = 6, CUT_LEFT = 78;     // reshuffle when fewer than 78 cards (a quarter of the shoe) are left
const START_CHIPS = 200, GOAL = 1000, MIN_CHIP = 10;
// The table gets richer as you do: each room has its own felt, minimum and maximum bet.
const ROOMS = [
  { name: "GREEN ROOM", from: 0, min: 10, max: 100, felt: ["#36a061", "#1d6e40", "#0f3d23"], ink: "#9fe0b0" },
  { name: "BLUE ROOM", from: 400, min: 25, max: 250, felt: ["#3a82b8", "#1e5683", "#0e2c47"], ink: "#a8d4ff" },
  { name: "RED ROOM", from: 700, min: 50, max: 500, felt: ["#b8443f", "#832425", "#46100f"], ink: "#ffb0a8" },
];
const BET_STEPS = [10, 15, 20, 25, 30, 40, 50, 60, 75, 100, 125, 150, 200, 250, 300, 400, 500];
const CHIP_VALUES = [10, 25, 50, 100];
const GOLD = "#ffd23f", WHITE = "#ffffff", GREEN = "#7dff8a";

let shoe = [], discards = 0;

function cardValue(rank) { return rank === "A" ? 1 : rank === "10" || rank === "J" || rank === "Q" || rank === "K" ? 10 : Number(rank); }
function newShoe() {
  shoe = [];
  for (let d = 0; d < DECKS; d++) for (const suit of SUITS) for (const rank of RANKS) shoe.push({ rank, suit, v: cardValue(rank) });
  for (let i = shoe.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [shoe[i], shoe[j]] = [shoe[j], shoe[i]]; }
  discards = 0;
}
function nextCard() { if (!shoe.length) newShoe(); return shoe.pop(); }
function cardArt(c) { return `cards/card_${c.suit}_${c.rank}.png`; }

// A hand's total: aces count 1, and one of them 11 when that doesn't bust (a "soft" total).
function handTotal(cards) {
  let hard = 0, ace = false;
  for (const c of cards) { hard += c.v; if (c.rank === "A") ace = true; }
  const soft = ace && hard + 10 <= 21;
  return { hard, total: soft ? hard + 10 : hard, soft };
}
// What the plaque says: "7 / 17" for a soft total, else the total.
function totalText(cards) {
  const t = handTotal(cards);
  return t.soft && t.total !== 21 ? `${t.hard} / ${t.total}` : String(t.total);
}
const isBlackjack = (cards) => cards.length === 2 && handTotal(cards).total === 21;
const roomFor = (chips) => [...ROOMS].reverse().find((r) => chips >= r.from) || ROOMS[0];
function fmtN(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ","); }
