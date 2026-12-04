# Emberdeep (action dungeon crawler; art: the dungeon, town, ui and icons kits)

Fight room by room down a dungeon that is different every run. After each cleared room pick one of three powers (they stack), find gear, beat a boss every fifth floor (15 floors, then it goes on without end), and spend the coins you bring back in the village: the smith, the hero hall, the wishing well.

Controls: arrows or WASD walk. Stand still and the hero attacks the nearest monster. Space (or Z, J) rolls, X (or K, Shift) is the special, Q (or F) drinks a potion, E (or Enter) uses what you stand at, Esc (or P) opens your build. Power cards: 1, 2, 3 or arrows and Space, R draws new ones. Touch: drag anywhere to walk, tap to roll that way, round buttons for roll, special and potion, tap a card or a thing to use it. Panels close with the X or Esc.

Files:
- data.js: sizes, the feel of the controls (FEEL), the four heroes, the smith's upgrades, blessings, gear, shop prices, how hard each floor is (FLOOR).
- powers.js: the 37 powers, one line each. monsters.js: the monsters, the elite kinds, the three bosses and their move lists.
- rooms.json: the room layouts as letters (its "help" line explains them). floor.js: builds a floor of rooms and a room's walls, what is solid, paths for monsters.
- roomview.js: draws a room (walls, doors, stairs, spikes, fire jets, torches) and the light and dark.
- hero.js: the hero's stats, walking, rolling, attacking, the four specials. shots.js: shots and what powers do to them, blades, the bat, bullets, warnings on the floor.
- enemies.js: how each monster kind moves and attacks. boss.js: the bosses' moves and phases.
- loot.js: coins, hearts, keys, potions, gear, chests, the shop, the ember font. run.js: one run: rooms, waves, doors, dying, banking coins.
- cards.js: power cards, pause, results, the end card. hud.js: bars, minimap, buttons. village.js and panels.js: the village and its four windows.
- util.js: small helpers and all input. ui.js: panels, buttons, icons. fx.js: sparks, numbers, shake, sounds. save.js: what is kept. main.js: the loop and what the playtest bots see.

Easy things to change:
- A new power: one line in POWERS (powers.js). Its "mod" adds to a hero stat (the list is at the top of calcStats in hero.js).
- A new monster: one line in MONSTERS (monsters.js) with an "ai" word from enemies.js. "from" is the first floor it shows up on, "cost" how much of a room's budget it takes.
- Harder or easier: FLOOR in data.js (monsters per room, waves, health and damage per floor) and the bosses' "hp" in monsters.js.
- A new room: one more block of 8 lines under "fight" in rooms.json. If a layout would cut off a door, the room is built empty instead.
- Prices and gifts of the village: UPGRADES, COST_STEP, BLESSINGS and the heroes' "cost" in data.js. How the roll feels: FEEL in data.js.

Saved between visits (ZS.save): banked coins, the smith's ranks, heroes unlocked and the one picked, the blessing, best floor, best score, runs, wins, kills. A run itself is not saved. The score board number is the floor reached x 1000 + monsters slain in that run.
