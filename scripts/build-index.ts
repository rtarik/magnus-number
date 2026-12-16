/**
 * Builds the "conquerors" index: for every star, everyone who has beaten them
 * (per platform, per format), with a link to the game as evidence.
 *
 * Incremental: re-running only fetches games newer than the stored cursor.
 *
 *   npm run build-index                       # all stars, all platforms
 *   npm run build-index -- --star=magnus      # one star
 *   npm run build-index -- --platform=lichess # one platform
 *
 * Env: LICHESS_TOKEN (optional, raises lichess export speed from 20 to 30 games/s)
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  STARS,
  chesscomFormat,
  lichessFormat,
  type Evidence,
  type Format,
  type OnlinePlatform as Platform,
  type Star,
  type StarIndex,
} from '../src/stars.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DATA = join(ROOT, 'public', 'data');
const repo = process.env.GITHUB_REPOSITORY ? `https://github.com/${process.env.GITHUB_REPOSITORY}` : 'local build';
const UA = `magnus-number-index-builder (${repo})`;

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, '').split('=');
    return [k, v ?? 'true'];
  }),
);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function politeFetch(url: string, headers: Record<string, string> = {}): Promise<Response> {
  for (let attempt = 0; attempt < 6; attempt++) {
    let res: Response;
    try {
      res = await fetch(url, { headers: { 'User-Agent': UA, ...headers } });
    } catch (e) {
      // Dropped connections (ECONNRESET, timeouts) happen on long runs: back off and retry.
      console.log(`  network error on ${new URL(url).host} (${(e as Error).cause ?? e}), retrying…`);
      await sleep(5_000 * (attempt + 1));
      continue;
    }
    if (res.status === 429) {
      console.log(`  429 from ${new URL(url).host}, waiting 60s…`);
      await sleep(60_000);
      continue;
    }
    if (res.status >= 500) {
      await sleep(5_000 * (attempt + 1));
      continue;
    }
    return res;
  }
  throw new Error(`Gave up on ${url}`);
}

/** Fetch + parse JSON, retrying when the connection drops mid-body. Null for 4xx (e.g. 404). */
async function politeJSON<T>(url: string): Promise<T | null> {
  for (let attempt = 0; attempt < 6; attempt++) {
    const res = await politeFetch(url);
    if (!res.ok) {
      console.log(`  ${url}: HTTP ${res.status}`);
      return null;
    }
    try {
      return (await res.json()) as T;
    } catch (e) {
      console.log(`  body of ${new URL(url).pathname} dropped (${(e as Error).cause ?? e}), retrying…`);
      await sleep(5_000 * (attempt + 1));
    }
  }
  throw new Error(`Gave up on ${url}`);
}

function emptyIndex(star: Star, platform: Platform): StarIndex {
  return {
    star: star.id,
    platform,
    handles: star.handles[platform] ?? [],
    updatedAt: new Date(0).toISOString(),
    cursor: {},
    gamesScanned: 0,
    conquerors: {},
  };
}

async function loadIndex(star: Star, platform: Platform): Promise<StarIndex> {
  try {
    const idx = JSON.parse(await readFile(join(DATA, platform, `${star.id}.json`), 'utf8')) as StarIndex;
    idx.handles = star.handles[platform] ?? [];
    return idx;
  } catch {
    return emptyIndex(star, platform);
  }
}

function record(idx: StarIndex, name: string, format: Format, ev: Evidence) {
  const key = name.toLowerCase();
  const entry = (idx.conquerors[key] ??= { n: name, w: {} });
  const prev = entry.w[format];
  // Keep the *first* time they beat the star: it makes for a better story.
  if (!prev || ev[1] < prev[1]) entry.w[format] = ev;
}

// ---------------------------------------------------------------- lichess

async function scanLichess(idx: StarIndex, handle: string) {
  // The export endpoint returns at most 10k games per request, newest first,
  // so page backwards with `until` until a page comes back empty.
  const since = (idx.cursor[handle] ?? 0) + 1;
  const headers: Record<string, string> = { Accept: 'application/x-ndjson' };
  if (process.env.LICHESS_TOKEN) headers.Authorization = `Bearer ${process.env.LICHESS_TOKEN}`;
  const me = handle.toLowerCase();
  let total = 0;
  let newest = idx.cursor[handle] ?? 0;
  let until: number | null = null;
  let lastLog = 0;
  let drops = 0;

  for (;;) {
    const url =
      `https://lichess.org/api/games/user/${encodeURIComponent(handle)}` +
      `?since=${since}${until ? `&until=${until}` : ''}&moves=false&tags=false&opening=false` +
      `&perfType=ultraBullet,bullet,blitz,rapid,classical,correspondence`;
    const res = await politeFetch(url, headers);
    if (!res.ok || !res.body) {
      console.log(`  lichess ${handle}: HTTP ${res.status}, stopping`);
      break;
    }
    let n = 0;
    let oldest = Infinity;
    const decoder = new TextDecoder();
    let buf = '';
    try {
      for await (const chunk of res.body as unknown as AsyncIterable<Uint8Array>) {
        buf += decoder.decode(chunk, { stream: true });
        let nl: number;
        while ((nl = buf.indexOf('\n')) >= 0) {
          const line = buf.slice(0, nl).trim();
          buf = buf.slice(nl + 1);
          if (!line) continue;
          const g = JSON.parse(line);
          n++;
          newest = Math.max(newest, g.createdAt);
          oldest = Math.min(oldest, g.createdAt);
          if (g.variant !== 'standard' || !g.winner) continue;
          const fmt = lichessFormat(g.speed);
          if (!fmt) continue;
          const white = g.players.white.user;
          const black = g.players.black.user;
          if (!white || !black) continue; // anonymous / AI
          const starColor = white.id === me ? 'white' : black.id === me ? 'black' : null;
          if (!starColor || g.winner === starColor) continue;
          const winner = starColor === 'white' ? g.players.black : g.players.white;
          record(idx, winner.user.name, fmt, [`https://lichess.org/${g.id}`, Math.floor(g.createdAt / 1000), winner.rating ?? 0]);
        }
        if (Date.now() - lastLog > 5000) {
          lastLog = Date.now();
          console.log(`  …${total + n} games`);
        }
      }
    } catch (e) {
      // The connection dropped mid-stream: carry on below the oldest game read so far.
      // Re-reading a game is harmless, since record() keeps the earliest win.
      if (++drops > 10) throw e;
      console.log(`  stream dropped after ${total + n} games (${(e as Error).cause ?? e}), resuming…`);
      total += n;
      if (oldest < Infinity) until = oldest - 1;
      await sleep(5_000);
      continue;
    }
    total += n;
    if (n === 0) break;
    until = oldest - 1;
  }
  idx.cursor[handle] = newest;
  idx.gamesScanned += total;
  console.log(`  lichess ${handle}: +${total} games`);
}

// ---------------------------------------------------------------- chess.com

async function scanChesscom(idx: StarIndex, handle: string) {
  const me = handle.toLowerCase();
  const list = await politeJSON<{ archives: string[] }>(`https://api.chess.com/pub/player/${me}/games/archives`);
  if (!list) return;
  const { archives } = list;
  const cursor = idx.cursor[handle] ?? 0;
  const cursorMonth = cursor ? new Date(cursor).toISOString().slice(0, 7) : '0000-00';
  let newest = cursor;
  let n = 0;
  for (const url of archives) {
    const [y, m] = url.split('/').slice(-2);
    if (`${y}-${m}` < cursorMonth) continue;
    const month = await politeJSON<{ games: any[] }>(url);
    if (!month) continue;
    const { games } = month;
    for (const g of games) {
      const endMs = g.end_time * 1000;
      if (endMs <= cursor) continue;
      n++;
      newest = Math.max(newest, endMs);
      if (g.rules !== 'chess') continue;
      const fmt = chesscomFormat(g.time_class);
      if (!fmt) continue;
      const starSide = g.white.username.toLowerCase() === me ? g.white : g.black.username.toLowerCase() === me ? g.black : null;
      if (!starSide) continue;
      const opp = starSide === g.white ? g.black : g.white;
      if (opp.result !== 'win') continue;
      record(idx, opp.username, fmt, [g.url, g.end_time, opp.rating ?? 0]);
    }
    process.stdout.write(`  ${y}-${m}: ${games.length} games\r`);
    await sleep(150);
  }
  idx.cursor[handle] = newest;
  idx.gamesScanned += n;
  console.log(`  chess.com ${handle}: +${n} games                `);
}

// ---------------------------------------------------------------- ring 2
// Bosses with only a handful of conquerors (e.g. Judit, who rarely plays online) can't be reached
// by climbing towards strong players. For them we also store everyone who beat a conqueror.

const RING2_MAX_CONQUERORS = 60; // Judit (4) and Ding (48) need it; bosses above this are reachable by climbing
const RING2_MONTHS = 36;

async function buildRing2Chesscom(idx: StarIndex, handles: string[]) {
  const ring2: NonNullable<StarIndex['ring2']> = {};
  const skip = new Set([...handles.map((h) => h.toLowerCase()), ...Object.keys(idx.conquerors)]);
  for (const [ckey, c] of Object.entries(idx.conquerors)) {
    const list = await politeJSON<{ archives: string[] }>(`https://api.chess.com/pub/player/${ckey}/games/archives`);
    if (!list) continue;
    const { archives } = list;
    let n = 0;
    for (const url of archives.slice(-RING2_MONTHS)) {
      const month = await politeJSON<{ games: any[] }>(url);
      if (!month) continue;
      const { games } = month;
      for (const g of games) {
        if (g.rules !== 'chess') continue;
        const fmt = chesscomFormat(g.time_class);
        if (!fmt) continue;
        const cSide = g.white.username.toLowerCase() === ckey ? g.white : g.black.username.toLowerCase() === ckey ? g.black : null;
        if (!cSide) continue;
        const opp = cSide === g.white ? g.black : g.white;
        if (opp.result !== 'win') continue;
        const okey = opp.username.toLowerCase();
        if (skip.has(okey)) continue;
        n++;
        const entry = (ring2[okey] ??= { n: opp.username, w: {} });
        const prev = entry.w[fmt];
        // Prefer a link whose conqueror beat the boss in this same format, then the earliest game.
        const score = (via: string, ts: number) => (idx.conquerors[via]?.w[fmt] ? 0 : 1e12) + ts;
        if (!prev || score(ckey, g.end_time) < score(prev[3], prev[1])) entry.w[fmt] = [g.url, g.end_time, opp.rating ?? 0, ckey];
      }
      await sleep(120);
    }
    console.log(`  ring 2 via ${c.n}: ${n} wins over them`);
  }
  idx.ring2 = ring2;
  console.log(`  → ring 2: ${Object.keys(ring2).length} players`);
}

// ---------------------------------------------------------------- main

async function main() {
  const platforms: Platform[] = args.platform ? [args.platform as Platform] : ['lichess', 'chesscom'];
  const stars = args.star ? STARS.filter((s) => s.id === args.star) : STARS;

  for (const platform of platforms) {
    await mkdir(join(DATA, platform), { recursive: true });
    for (const star of stars) {
      const handles = star.handles[platform];
      if (!handles?.length) continue;
      console.log(`${star.name} on ${platform}`);
      const idx = await loadIndex(star, platform);
      for (const h of handles) {
        if (platform === 'lichess') await scanLichess(idx, h);
        else await scanChesscom(idx, h);
      }
      // Never count the star's own alt accounts as conquerors.
      for (const h of handles) delete idx.conquerors[h.toLowerCase()];
      const nConq = Object.keys(idx.conquerors).length;
      if (platform === 'chesscom' && nConq <= RING2_MAX_CONQUERORS) await buildRing2Chesscom(idx, handles);
      else delete idx.ring2;
      idx.updatedAt = new Date().toISOString();
      await writeFile(join(DATA, platform, `${star.id}.json`), JSON.stringify(idx));
      console.log(`  → ${Object.keys(idx.conquerors).length} conquerors`);
    }
  }

  // Small manifest so the app can show counts and freshness without loading every file.
  const manifest: Record<string, Record<string, { conquerors: number; updatedAt: string; games: number }>> = {};
  for (const platform of ['lichess', 'chesscom'] as Platform[]) {
    for (const star of STARS) {
      if (!star.handles[platform]?.length) continue;
      try {
        const idx = JSON.parse(await readFile(join(DATA, platform, `${star.id}.json`), 'utf8')) as StarIndex;
        (manifest[platform] ??= {})[star.id] = {
          conquerors: Object.keys(idx.conquerors).length,
          updatedAt: idx.updatedAt,
          games: idx.gamesScanned,
        };
      } catch {
        /* not built yet */
      }
    }
  }
  await writeFile(join(DATA, 'manifest.json'), JSON.stringify(manifest, null, 1));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
