# ZAZA game template

Start your own browser game here, build it with Claude from your phone or your computer, and put it online for free.
It comes with a small game to start from, five example games, and 18 free art kits.

## Start (once)

1. Tap **Use this template → Create a new repository**. Name it after your game, keep it **Public** (free hosting
   needs that), and create it.
2. In your new repo, open **Settings → Pages**, and under **Build and deployment** set **Source** to **GitHub Actions**.
   On a phone, do this in the browser: the GitHub app has no Pages settings.
3. Open **Actions → Put the game online → Run workflow**. A minute later your game plays at
   `https://<your-github-name>.github.io/<your-repo>/`.

## Build it with Claude

- In the Claude app, open **Code**, pick your repo and say what you want: "turn this into a farm game with the farm
  kit", "add a boss at the end", "make it work with taps". Claude reads `CLAUDE.md` to learn how these games work.
- When you merge Claude's pull request (in the GitHub app or on github.com), the game online updates a minute later.
- Codex in the ChatGPT app and other coding agents work too: they read `AGENTS.md`.

## Play it on your computer

    node tools/get-art.mjs    # copies in the art the game uses
    npx serve .               # or: python3 -m http.server 8000

Then open the address it prints. Browsers won't run the game from a double-clicked file.

## What's in here

- `index.html`, `game.json`, `main.js`: your game. It starts as a tiny runner made of shapes.
- `zs-runtime.js`: the game runtime (`ZS`): drawing, keys and taps, sounds, saving, scores.
- `kits/manifest.json`: every picture in the 18 art kits, with its size and notes. The pictures are copied in when the
  game goes online (`tools/get-art.mjs`), so the repo stays small.
- `examples/`: five finished games to learn from and copy ideas out of. Once online they play at
  `…/examples/pier/`, `…/examples/delve/` and so on.
- `tools/check.mjs`: quick checks. They run before every deploy, so a broken build never goes online.

## Your own domain

Buy a domain anywhere, then in **Settings → Pages → Custom domain** type it (for example `play.yourgame.com`) and
**Save**. At your registrar add a **CNAME** record from that name to `<your-github-name>.github.io`. Tick
**Enforce HTTPS** once GitHub offers it.

## It's yours

You made this game, and you're responsible for it and what's in it.

## Credits and licence

- Code: MIT No Attribution (`LICENSE`). Use it for anything; no credit needed.
- Art kits: by Kenney (https://kenney.nl), CC0. Free to use for anything.
- Font: Jersey 10 (The Soft Type Project Authors), SIL Open Font License 1.1 (`kits/fonts/OFL.txt`).
