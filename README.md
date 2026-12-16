# ♚ What's your Magnus Number?

A playful little web app that tells you how many wins separate you from Magnus Carlsen (and other chess stars).

- **0**: you *are* the boss
- **1**: you beat the boss
- **2**: you beat someone who beat the boss
- …and so on

Pick a boss, an arena (Lichess, Chess.com or over the board) and a time control, then enter your username or FIDE ID. The app shows you the chain of wins, and every link is a real game you can click.

## How it works

Searching the whole game graph live isn't possible from a browser: the Lichess and Chess.com APIs are rate limited. So the app uses a hybrid approach:

1. **The hall of conquerors (precomputed).** `scripts/build-index.ts` downloads every game each boss has played and records everyone who has ever beaten them, per format, with the game as evidence. Results go to `public/data/<platform>/<star>.json`. Bosses with very few conquerors (e.g. Judit Polgár, who rarely plays online) also get a **second ring**: everyone who beat one of their conquerors. Without it they'd be unreachable.
2. **The climb (live, in your browser).** First the app reads *your own* games in depth: up to 5 years on Chess.com, and your last 2,000 games on Lichess. Every win is checked against the hall of conquerors, and the read stops at the first direct hit. Then it climbs: for each player it looks at the strongest players they've beaten. On Lichess that's the per-format *best wins* endpoint. On Chess.com it reads the most recent monthly archives. It goes layer by layer, keeping the highest-rated players, until it reaches someone in the hall of conquerors.

The search is breadth-first over a pruned graph, so the number it finds is the shortest chain *the scouts found*. A shorter one may exist.

### Over the board

Over-the-board chains come from [The Week in Chess](https://theweekinchess.com/) (TWIC), Mark Crowther's weekly archive of international games, used with his permission for this free, non-commercial site. FIDE has no games API.

1. `scripts/fetch-twic.ts` downloads each new TWIC issue (PGN downloads start at issue 920, June 2012). From every **decisive** game with both players' FIDE IDs it keeps only the result: date, time control, winner, loser, names, titles, ratings and event. Game scores are never stored. Online and variant events are skipped (chess.com/Lichess events, Titled Tuesday, Chess960…). The results live in `otb/twic/<issue>.tsv.gz`, which is committed.
2. `scripts/build-otb.ts` runs a breadth-first search backwards from every boss with a FIDE ID, through every decisive game, per time control. The result is the *exact* shortest chain within TWIC for every player, written to `public/data/otb/` in small shards keyed by FIDE ID. That folder is generated at deploy time and not committed.
3. In the browser, a lookup only reads the shards for the players along the chain, so it's instant. TWIC has no page per game, so each link in the chain shows the event and date instead (hover for the TWIC issue).

Time controls follow FIDE: up to 10 minutes is blitz, under 60 minutes is rapid, anything longer is classical. Players who only play club or local events that TWIC doesn't cover won't be found.

### Refreshes

A GitHub Action (`.github/workflows/update-index.yml`) runs every Monday. It fetches online games newer than the last run and any new TWIC issue, commits the data, and redeploys. The deploy workflow rebuilds the OTB lookup.

## Development

```bash
npm install
npm run dev           # http://localhost:5173
npm run build         # static site in dist/
npm run build-index   # refresh the index (incremental); add --star=magnus or --platform=lichess to narrow it
npm run fetch-twic    # download new TWIC issues (the first run backfills ~750 issues, about 20 minutes)
npm run build-otb     # build public/data/otb from them (needed once before `npm run dev` for OTB mode)
```

The link-preview image (`public/og.png`) is a screenshot of `scripts/og-image.html`. The command to regenerate it is at the top of that file.

## Deploying to GitHub Pages

1. Push this repo to GitHub.
2. In **Settings → Pages**, set **Source** to **GitHub Actions**.
3. Pushes to `main` deploy automatically (`.github/workflows/deploy.yml`).
4. Optional: add a `LICHESS_TOKEN` repository secret (a Lichess personal token with no scopes) to speed up index refreshes.

The Vite base path is relative, so it works at `https://<you>.github.io/<repo>/` with no config.

## Adding a boss

1. Add an entry to `STARS` in `src/stars.ts` with their verified handles (only titled or official accounts) and FIDE ID, if they have one.
2. Give them a look in `src/art/stars-art.ts` (skin, hair style, outfit, props…).
3. Run `npm run build-index -- --star=<id>` for the online index. The OTB lookup picks them up on the next deploy.

---

Fan-made for fun. Not affiliated with Lichess, Chess.com, FIDE, TWIC or any player. Caricatures are illustrations, not likenesses. Over-the-board results from The Week in Chess by Mark Crowther, used with thanks.
