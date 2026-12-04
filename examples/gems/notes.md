# Glintwood (match-3 with a level map, no art kit: every picture is drawn in art.js)

Swap two jewels to line up 3 of a kind. Beat each level's goal in the moves you have, earn up to 3 stars, and climb a map of 40 levels through four lands. 4 in a line makes a line blast, an L or T makes a bomb (it goes off twice), 5 in a line makes a rainbow jewel. Swap two specials together for the big effects. Ice, crates, chains, stone and golden acorns change the levels.

Controls: drag a jewel towards its neighbour, or tap one and then the one beside it. Keys: arrows move the cursor, Space (or Z, J, Enter) picks a jewel up, an arrow then swaps it that way. 1, 2, 3 use the boosters, Esc opens the pause card (and closes any card). On the map: drag to scroll, tap a level, or arrows and Space; T shows the top scores.

Files:
- data.js: every number and name: cell size, the six jewels, the four lands, points, boosters, timings.
- levels.json: the 40 levels (board letters, goal, moves, star scores). levels.js reads it and fills in anything left out; the letters are explained at its top.
- art.js: all pictures, drawn once with canvas shapes (jewels, specials, ice, crates, stone, chains, acorn, icons).
- fx.js: shards, sparkles, beams, rings, pop-up numbers, praise words, shake, sounds.
- ui.js: the shared look (wooden panel, buttons, bar) and tap helpers. scene.js: the land behind the board.
- board.js: the cells, loading a level, finding matches and moves, falling, the shuffle.
- resolve.js: the rules: swaps, what each special does, blockers, points, cascades, win and lose, boosters.
- boardview.js: draws the board. input.js: drag, tap and keys on the board. hud.js: the top plaque and boosters.
- cards.js: level, win, lose, pause and score cards. map.js: the scrolling map. save.js: what is kept. main.js: the loop.

Easy things to change:
- A new level: add one entry to levels.json. `{ "goal": { "score": 6000 } }` is enough, the rest gets defaults.
- Points for everything: SCORE in data.js. Speed of swaps and falls, and the hint delay: FEEL in data.js.
- Jewel colours and shapes: JEWELS in data.js (shapes are drawn by shapePts in art.js).
- Boosters you start with and how many stars buy one: START_BOOST and STARS_PER_GIFT in data.js.
- Land names and colours: LANDS in data.js. A fifth land needs only a fifth entry and levels 41 to 50.

Saved between visits (ZS.save): stars and best score of every level, how far the map is open, the boosters. The score board number is total stars x 1000 + all best scores / 100.
