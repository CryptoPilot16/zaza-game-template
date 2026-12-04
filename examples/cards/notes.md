# Lucky 21

Blackjack against a dealer on a felt table (640x360, Kenney playing cards kit; chips, table and shoe drawn with shapes).
Chips are only points. Start with 200, reach 1,000 to win the table; below 10 chips the table is over.

- Betting: tap the 10/25/50/100 chips (or keys 1-4), arrows change the bet, C clears, DEAL or Enter/Space deals.
- Playing: HIT (H), STAND (S), DOUBLE (D: first two cards, one more card, twice the bet), SPLIT (P: a pair of the same
  rank, once; split aces get one card each). Arrows move the highlighted button, Enter/Space presses it. Tap works too.
- Rules: 6-deck shoe, reshuffled at the cut card; the dealer peeks with an ace or ten up, draws to 16, stands on all 17s;
  blackjack pays 3 to 2; no insurance. A win streak of 3+ pays a small streak bonus.
- Rooms: from 400 chips the Blue Room (bets 25-250), from 700 the Red Room (bets 50-500); falling back moves you down.
- Saved between visits (ZS.save): best run (most chips reached) and tables won. The score board ranks the most chips
  reached in a run (ZS.submitScore at the end of each table); the end card lists the top 5.
- Files: deck.js (cards, shoe, totals, rooms), fx.js (sliding chips, sparkles, pops), table.js (felt, rail, shoe, tray,
  cards, chips), ui.js (buttons, top bar, plaques, message, end card), play.js (the rules and the round), main.js (input,
  draw order).
