# ♚ What's your Magnus Number?

A playful little web app that tells you how many wins separate you from Magnus Carlsen (and other chess stars).

- **0**: you *are* the boss
- **1**: you beat the boss
- **2**: you beat someone who beat the boss
- …and so on

Pick a boss, a platform (Lichess or Chess.com) and a time control, enter your username, and the app shows you the chain of wins. Every link is a real game you can click.

## How it works

Searching the whole game graph live isn't possible from a browser: the Lichess and Chess.com APIs are rate limited. So the app uses a hybrid approach:

1. **The hall of conquerors (precomputed).** `scripts/build-index.ts` downloads every game each boss has played and records everyone who has ever beaten them, per format, with the game as evidence. Results go to `public/data/<platform>/<star>.json`. Bosses with very few conquerors (e.g. Judit Polgár, who rarely plays online) also get a **second ring**: everyone who beat one of their conquerors. Without it they'd be unreachable.
2. **The climb (live, in your browser).** First the app reads *your own* games in depth: up to 5 years on Chess.com, and your last 2,000 games on Lichess. Every win is checked against the hall of conquerors, and the read stops at the first direct hit. Then it climbs: for each player it looks at the strongest players they've beaten. On Lichess that's the per-format *best wins* endpoint. On Chess.com it reads the most recent monthly archives. It goes layer by layer, keeping the highest-rated players, until it reaches someone in the hall of conquerors.

The search is breadth-first over a pruned graph, so the number it finds is the shortest chain *the scouts found*. A shorter one may exist.

A GitHub Action (`.github/workflows/update-index.yml`) refreshes the index every Monday. It only fetches games newer than the last run, commits the data and redeploys.

## Development

```bash
npm install
npm run dev           # http://localhost:5173
npm run build         # static site in dist/
npm run build-index   # refresh the index (incremental); add --star=magnus or --platform=lichess to narrow it
```

## Deploying to GitHub Pages

1. Push this repo to GitHub.
2. In **Settings → Pages**, set **Source** to **GitHub Actions**.
3. Pushes to `main` deploy automatically (`.github/workflows/deploy.yml`).
4. Optional: add a `LICHESS_TOKEN` repository secret (a Lichess personal token with no scopes) to speed up index refreshes.

The Vite base path is relative, so it works at `https://<you>.github.io/<repo>/` with no config.

## Adding a boss

1. Add an entry to `STARS` in `src/stars.ts` with their verified handles (only titled or official accounts).
2. Give them a look in `src/art/stars-art.ts` (skin, hair style, outfit, props…).
3. Run `npm run build-index -- --star=<id>`.

## Roadmap

- **OTB / FIDE ID mode.** FIDE has no games API. Likely options are processing TWIC's weekly PGN archive in the Action, or reading FIDE rating-calculation pages.

---

Fan-made for fun. Not affiliated with Lichess, Chess.com, FIDE or any player. Caricatures are illustrations, not likenesses.
