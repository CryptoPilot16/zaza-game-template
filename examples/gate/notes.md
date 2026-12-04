# Briar Gate (tower defense: td, ui and icons kits)

Hold the gate. Enemies come down the road in 30 waves; build towers on the marked pads, upgrade them, pick a specialisation at tier 3, and use two commander powers. Three maps, 1 to 3 stars each by lives left, a hard mode per map, and stars buy 12 permanent upgrades.

Controls (touch or mouse): tap a pad for the build ring, tap a tower for its ring (upgrade, targeting, sell). The first tap on a ring button shows what it does, the second does it. Tap a power button, then the map. The arrow button calls the next wave early for gold; x1/x2 changes speed.
Keys: arrows or WASD move a cursor from pad to pad, Space opens the ring and presses the picked button, 1 to 5 pick a tower, T changes targeting, Q and E are the powers (arrows aim, Space drops), N or Enter calls the wave, F speed, P or Esc pause, U (map screen) upgrades.

Files:
- data.js: every number: rules, the 5 towers (tiers and specialisations), 15 enemies, 2 powers, the upgrade tree.
- maps.js: the 3 maps (road lanes, pads, scenery) and lane geometry. waves.js: the 30 waves and the wave clock.
- battle.js: the battle's state (B), gold, lives, how it ends. enemies.js: walking, hits, statuses, bosses' tricks.
- towers.js: build, upgrade, sell, targeting, firing. shots.js: bullets, shells, rockets, fires. powers.js: the two powers.
- art.js: draws towers and enemies. ground.js: lays the road from kit tiles, scenery, pads, the gate. view.js: one battle frame.
- ui.js: the shared look (panel, buttons, bar, icons, stars) and tap helpers. fx.js: particles, rings, pop-ups, shake, sounds.
- hud.js: lives, gold, wave preview, power buttons. rings.js: the build and upgrade rings. cards.js: pause, win, lose.
- mapscreen.js: map cards and score board. tree.js: the upgrade tree. save.js: what is kept. main.js: screens and the loop.

Easy things to change:
- A tower's numbers or a new specialisation: TOWERS in data.js. An enemy (health, speed, armour, gold): ENEMIES.
- A wave: one line of WAVES in waves.js, like "grunt 8 1.1; runner 3 0.6 @7" (kind, how many, seconds apart, start).
- How fast enemies get tougher, starting lives, interest, sell-back: RULES in data.js. Hard mode: RULES.hard.
- A new map: copy an entry of MAPS in maps.js and change its lanes ([column, row] squares) and pads.
- The permanent upgrades and their star costs: TREE in data.js.

Saved between visits (ZS.save): stars per map (normal and hard), best wave per map, best hard wave, the upgrades bought, which enemy tips were shown. The score board number is stars x 1000 + best hard wave x 50.
