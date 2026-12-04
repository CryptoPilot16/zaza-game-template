# How games are made here

This repo is one small browser game (this folder), plus example games in `examples/`. The person you work for may be on a
phone: they see your work when they merge your pull request and the game goes online a minute later (GitHub Pages, by
`.github/workflows/pages.yml`). Keep each change complete and working, and say in a few plain words what changed and how
to play it.

## The game

- The game's files sit in this top folder, flat (no subfolders for code): lowercase names ending `.js`, `.json` or `.md`.
- `game.json` is `{"title": string, "size": [width, height], "pixel": true|false, "scripts": ["a.js", "b.js", ...], "kits": ["kit", ...]}`.
  The scripts are classic browser scripts (no import/export, no modules), run in that order in one page, sharing globals.
  Keep the scripts list right when you add or remove a file.
- Other `.json` files are data the game reads through `ZS.data["name.json"]`. List each one in `index.html`'s `DATA`.
- `notes.md` holds the design: keep it up to date in a few lines.
- `index.html` only loads the game; `zs-runtime.js` is the runtime below. Don't change either: they're shared with the
  examples and with ZAZA Studio, where the same game also runs.
- One canvas and the ZS runtime. No other libraries, no network (no fetch, XHR or websockets: on a ZAZA Studio play link
  they're blocked), no DOM besides the canvas, no localStorage (use `ZS.save`).
- Keep it small and readable: a short comment at the top of each file saying what it does; split big games into a few
  files (data, player, enemies, hud, main). Each file under about 800 lines.

ZS, the game runtime (global, already loaded before your scripts):
- ZS.W, ZS.H: the canvas size from game.json "size". ZS.ctx: its 2D context (image smoothing off when "pixel" isn't false). ZS.t: seconds since start; ZS.dt: this frame's seconds.
- ZS.start(init): register the function that sets up a round; it runs once at load and again on ZS.restart() (call ZS.restart() for "play again").
- ZS.loop(update, draw): register once. update(dt) runs every frame (dt in seconds, at most 0.05); draw(ctx) then draws the whole frame (clear it yourself).
- Input: ZS.down(k) is held, ZS.pressed(k) was pressed this frame. Names: "left" "right" "up" "down" (arrows and WASD), "a" (space, Z, J), "b" (X, K, Shift), "start" (Enter), "pause" (Esc, P), or any raw key in lowercase ("e", "1"). ZS.pointer {x, y, down, pressed, released} in canvas pixels: one mouse or touch. Make every game playable by touch too (tap or drag), since many players are on phones.
- Art: ZS.sprite(path, x, y, {scale, w, h, anchor: "center"|"feet"|"topleft", flip, alpha, rot, frame: [sx, sy, sw, sh]}) draws a kit image ("kit/name.png", centred by default) and returns false until it has loaded; ZS.load([paths]) returns a promise when they're in; ZS.img(path) gives the Image.
- ZS.text(str, x, y, {size = 16, color, align, baseline = "top", font: "pixel" (default, Jersey 10) | "sans", bold, shadow = true}) draws text and returns its width.
- ZS.sound(name) plays a made-up sound: coin, jump, shoot, hit, hurt, explode, powerup, click, win, lose, step.
- Helpers: ZS.rand(a, b), ZS.randi(a, b) (inclusive), ZS.pick(array), ZS.clamp(v, a, b), ZS.lerp(a, b, t), ZS.dist(a, b) for {x, y} or ZS.dist(x1, y1, x2, y2), ZS.overlap(r1, r2) for {x, y, w, h}.
- ZS.data["name.json"]: every JSON file of the game, parsed. ZS.store: an object kept between rounds while the page is open.
- Saving between visits: ZS.save(anything JSON, up to 32,000 characters) keeps it in the player's browser for this game; ZS.saved is what was kept last time (null on a first visit), ready before your ZS.start(init) runs. Save at natural points (a level won, a new best, a purchase), not every frame. localStorage, cookies and network calls themselves don't work in the sandbox.
- Score board: ZS.submitScore(number) sends a whole-number score (higher is better) to the game's play link; ZS.scores is its top list [{name, score}] (may be empty: in a preview, in a downloaded copy, or before anyone played), ZS.player the name this player goes by ("" if unknown). Send a score when a round ends, at most one every couple of seconds. The board is for fun: never promise prizes for it.
- The game's own art and sound: a file in the game's art/ folder is "my/<file>": ZS.sprite("my/hero.png", x, y) works like a kit image; ZS.play("my/jump.ogg", {volume = 1, rate = 1}) plays a sound once; ZS.music("my/theme.mp3", {volume = 0.5}) loops one track (ZS.music(null) stops it). Sound starts after the player's first key or tap. Use only files that are listed for the game: never guess a name.
- ZS.bot is true while ZAZA Studio's playtest bots play (they press random keys and tap at random for ~12 seconds).

## Art

- Art comes ONLY from the art kits, by path `"kit/file.png"` (for example `"farm/barn.png"`), and from the game's own
  pictures in `art/`, by path `"my/file.png"`. You may also draw with canvas shapes.
- `kits/manifest.json` lists every kit's pictures with their sizes, and many kits have `notes` on how their pictures fit
  together. Read a kit's entry before you use it, and never guess a file name: a wrong one shows nothing.
- The pictures aren't in the repo. `node tools/get-art.mjs` copies in the ones the games name (the deploy runs it; it
  needs the internet, so it may not work where you run). Name pictures as whole strings where you can (`"farm/cow.png"`):
  a name built at run time pulls in the whole kit.
- Add the kits you use to game.json's `"kits"`.

The kits:
- `space`: Space shooter. Kenney Space Shooter Redux (CC0): player ships, enemies, lasers, meteors, power-ups, effects, UI icons, tiling backgrounds. Names are the pack's own, with capitals (playerShip1_blue.png, laserBlue01.png, meteorBrown_big1.png): copy them exactly from art_list.
- `platformer`: Side-view platformer. Kenney New Platformer Pack (CC0): terrain blocks by material (grass, dirt, stone, sand, snow, purple), ramps, platforms, coins, gems, keys, doors, flags, spikes, ladders; characters (beige/green/pink/purple/yellow: idle, walk_a/b, jump, duck, climb, hit, front); enemies (slime, snail, bee, fly, frog, fish, mouse, ladybug, barnacle, saw, block, worm); backgrounds. Tiles are 64x64, the characters 128x128, the backgrounds 256x256.
- `topdown`: Top-down characters. Kenney Top-down Shooter (CC0): people and robots seen from above, facing right (rotate to aim): hitman, man blue/brown/old, robot, soldier, survivor, woman green, zombie; poses gun, hold, machine, reload, silencer, stand. Plus 64x64 map tiles: floors (grass, dirt, stone, wood, clay, water, asphalt), wood, stone and glass walls, rugs, furniture, crates, barrels, trees and rubble.
- `animals`: Animals. Kenney Animal Pack Redux (CC0): 30 round cartoon animal heads, about 128 to 270 px wide: bear, buffalo, chick, chicken, cow, crocodile, dog, duck, elephant, frog, giraffe, goat, gorilla, hippo, horse, monkey, moose, narwhal, owl, panda, parrot, penguin, pig, rabbit, rhino, sloth, snake, walrus, whale, zebra.
- `racing`: Racing (top-down). Kenney Racing Pack (CC0): cars and motorcycles seen from above (pointing up), drivers, objects (cones, barrels, tires, arrows, lights, tribune, trees), and road tiles in asphalt, dirt and sand (128x128: straights, corners, junctions, start lines, grid boxes) with grass, dirt and sand ground.
- `fish`: Underwater. Kenney Fish Pack (CC0): fish in six colours (each also as an outline and some as a skeleton), seaweed, rocks, bubbles, sand and dirt terrain, small 64x64 background pieces to layer (no full water backdrop: draw a gradient), and HUD pictures.
- `cards`: Playing cards. Kenney Playing Cards (CC0): 32x32 pixel-art cards (draw them at scale 2 to 5): the 52 cards as card_<suit>_<rank> with ranks 02-10 and capital A, J, Q, K, jokers, backs, coloured number cards (color_<green|purple|red|yellow>_<n> plus back, draw, empty, wild) and 16 dice.
- `monsters`: Monster parts. Kenney Monster Builder (CC0): parts to assemble cartoon monsters, each in six colours and several shapes (A-E): bodies, arms, legs, eyes, eyebrows, mouths, noses, horns, antennae, ears. Draw the body first, then legs and arms at its sides, then the face parts on top.
- `toon`: Side-view people. Kenney Toon Characters (CC0): six characters seen from the side (female/male adventurer, female/male person, robot, zombie), each 96x128 with the same 45 poses: idle, walk0-7, run0-2, jump, fall, fallDown, climb0-1, attack0-2, attackKick, kick, hit, hurt, duck, down, slide, drag, shove, shoveBack, rope, hang, cheer0-1, back, behindBack, side, hold, interact, show, talk, think, wide, switch0-1. No ground or scenery: pair it with the platformer kit.
- `dungeon`: Dungeon RPG (pixel). Kenney Tiny Dungeon (CC0): 16x16 pixel tiles for a top-down dungeon crawler: floors, brick walls and the rock above them, doors, stairs, rails and minecarts, chests, a mimic, potions, weapons, shields, 12 heroes and townsfolk, 10 monsters.
- `town`: Town & outdoors (pixel). Kenney Tiny Town (CC0): 16x16 pixel tiles for a top-down village and its surroundings: grass, dirt paths, trees and forest, fences, wooden and stone houses with grey and red roofs, a castle with a gate, a well, tools and small objects. No people: take them from the dungeon kit.
- `farm`: Farm (pixel). Kenney Tiny Farm (CC0): 16x16 pixel tiles for a farming game: six crops (carrot, turnip, corn, tomato, cabbage, wheat) each with three growth stages, a withered plant, the harvested crop, seed sack, seed bag and a full crate; soil beds, a barn, troughs, sheep, cow, chicken, two farmers, tools, trees.
- `battle`: Battle map (pixel). Kenney Tiny Battle (CC0): 16x16 pixel tiles for a turn-based war game on a map: 13 units and 8 buildings in four army colours (green, blue, red, orange) plus neutral grey, grass, water, rivers, roads, bridges, trees, hills, move arrows, a selection cursor, small digits and icons.
- `td`: Tower defense. Kenney Tower Defense, top-down (CC0): 64x64 tiles seen from above: grass, dirt, sand and stone ground with soft-edged patches of each on the other (for paths), build pads, tower bases, gun turrets and rocket launchers, missiles, four foot enemies, tanks, planes, trees, rocks, flames, coins and score digits.
- `gems`: Gems & puzzle. Kenney Puzzle Pack 2 (CC0): glossy gem tiles in 8 colours and 10 shapes for match-3 and other puzzle games, each also with a white glow for the picked piece; brick bars, board cells, coins, balls and paddles for a brick breaker, sparkles.
- `ui`: Game UI. Kenney UI Pack: RPG Expansion (CC0): parchment and wood game interface pieces: panels, long, square and round buttons with pressed states, health/mana bar parts in five colours, arrows, check and cross marks, hand, gauntlet and sword cursors. Colours: beige, brown, blue (a slate grey-blue), grey.
- `icons`: White icons. Kenney Game Icons and Board Game Icons (CC0): about 200 flat white icons for buttons, HUDs and menus: arrows, play/pause/audio, gear, home, trophy, medals, gamepad buttons, plus dice, chess pieces, card suits, sword, shield, skull, crown, flask, pouch, locks, hourglass, timers, resources and small buildings.
- `items`: Everyday items. Kenney Generic Items (CC0): about 125 flat-colour pictures of everyday things in one style: hand tools, art and office supplies, computers, phones and game gear, medical and lab things, kitchenware and drinks, bags, keys, tickets and money. Good for an inventory, a shop, a merge game or a find-the-object game.

## Checks

Run `node tools/check.mjs` after every change and fix what it lists: game.json, every script parses, the data files and
`DATA`, and every exact kit picture name. The deploy runs it too and stays offline when it fails.

## What makes a good build

- It plays at once: a clear goal, a score or progress on screen, a way to win or lose, and "play again" (Enter or a tap)
  that calls `ZS.restart()`.
- It feels good: movement that responds, a little screen shake, particles, flashes and sounds on hits and pickups,
  readable text with `ZS.text`.
- Keyboard and touch both work (tap, drag or on-screen buttons drawn on the canvas): many players are on phones.
- It never throws: guard against missing images (`ZS.sprite` returns false until loaded) and empty arrays.
- For a change, edit only what the change needs and keep what already works.
- For a brand-new game from a short idea, build a complete, playable first version with your own good choices, rather
  than a stub. You can replace the starter runner entirely.
- Games are original: never copy another game's name, characters, art or levels, even if asked; make something in the
  same spirit with its own names. No real money, wallets, sign-ins or collecting personal data.

## Examples

Finished games to learn from (`examples/<name>/`, each a game folder like this one; they play online at
`…/examples/<name>/`). Copy ideas and code out of them freely, but build the person's game in the top folder.
- `examples/pier`: Willow Pier. A day of fishing: hold to sink the hook, let go to reel up through the fish, dodge jellyfish, sell each haul, upgrade line, hook and reel, beat the goal by sunset.
- `examples/delve`: Emberdeep. An action dungeon crawler: fight room by room down a new dungeon every run, pick one of three powers after each room, beat the bosses, spend your coins in the village.
- `examples/gate`: Briar Gate. A tower defense with five towers, three upgrade paths each, hero powers, 30 waves a map and three maps: hold the gate against everything the wilds send down the road.
- `examples/gems`: Glintwood. A match-3 with a winding map of 40 levels: swap jewels, make line blasts, bombs and rainbow jewels, break ice and crates, and beat each level's goal in the moves you have.
- `examples/cards`: Lucky 21. Blackjack against the dealer: bet chips, hit, stand, double or split, blackjack pays 3 to 2. Start with 200 chips and reach 1,000 to win the table.
