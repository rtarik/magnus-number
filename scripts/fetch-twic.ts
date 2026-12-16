/**
 * Downloads TWIC (The Week in Chess, by Mark Crowther) issues that we don't have yet and keeps
 * only the *results* of decisive over-the-board games: no game scores, no copies of the files.
 * Used with Mark's permission for this free, non-commercial site.
 *
 * Output: otb/twic/<issue>.tsv.gz, one line per decisive game:
 *   yyyymmdd  format(c|r|b)  winnerId  loserId  winnerName  loserName  winnerTitle  loserTitle  winnerElo  loserElo  event
 *
 *   npm run fetch-twic            # everything new since the last stored issue
 *   npm run fetch-twic -- --max=5 # at most 5 issues (testing)
 */
import { mkdir, readdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { unzipSync } from 'fflate';
import { formatFromEvent } from '../src/engine/otb-types.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'otb', 'twic');
const repo = process.env.GITHUB_REPOSITORY ? `+https://github.com/${process.env.GITHUB_REPOSITORY}` : '+https://github.com/rtarik/magnus-number';
const UA = `magnus-number-index-builder (${repo})`;
const FIRST_PGN_ISSUE = 920; // earliest issue TWIC offers as a PGN zip

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')));
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** GET with retries; the body is read inside the retry, since a long download can drop too. */
async function get(url: string): Promise<{ ok: boolean; status: number; body: Uint8Array }> {
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(120_000) });
      if (res.status === 429 || res.status >= 500) throw new Error(`HTTP ${res.status}`);
      return { ok: res.ok, status: res.status, body: new Uint8Array(await res.arrayBuffer()) };
    } catch (e) {
      console.log(`  ${url}: ${(e as Error).cause ?? (e as Error).message}, retrying…`);
      await sleep(10_000 * (attempt + 1));
    }
  }
  throw new Error(`Gave up on ${url}`);
}

/** Issue numbers TWIC currently offers as PGN zips (both archive pages). */
async function availableIssues(): Promise<number[]> {
  const nums = new Set<number>();
  for (const page of ['https://theweekinchess.com/twic', 'https://theweekinchess.com/twic-archive-2']) {
    const html = new TextDecoder().decode((await get(page)).body);
    for (const m of html.matchAll(/zips\/twic(\d+)g\.zip/g)) nums.add(+m[1]);
  }
  return [...nums].filter((n) => n >= FIRST_PGN_ISSUE).sort((a, b) => a - b);
}

// ---------------------------------------------------------------- classification

type Fmt = 'c' | 'r' | 'b';

/** FIDE: blitz ≤ 10 min, rapid < 60 min, classical ≥ 60 min (for 60 moves incl. increment). */
function formatFromTimeControl(tc: string): Fmt | null {
  const first = tc.split(':')[0]; // "40/5400+30" or "5400+30" or "180"
  const m = first.match(/^(?:\d+\/)?(\d+)(?:\+(\d+))?$/);
  if (!m) return null;
  const total = +m[1] + 60 * +(m[2] ?? 0);
  if (total <= 600) return 'b';
  if (total < 3600) return 'r';
  return 'c';
}

function isOnlineOrVariant(t: Record<string, string>): boolean {
  if (/\bINT$/.test(t.Site ?? '') || /chess\.com|lichess|chess24|internet|online/i.test(t.Site ?? '')) return true;
  if (/online|titled tue|chess\.com|lichess|chess24|speedchess|bullet chess/i.test(t.Event ?? '')) return true;
  if (t.Variant || t.SetUp === '1' || t.FEN) return true;
  if (/960|fischer ?random|freestyle|chessable.*random/i.test(t.Event ?? '')) return true;
  return false;
}

const clean = (s: string | undefined) => (s ?? '').replace(/[\t\n\r]/g, ' ').trim();

function decode(bytes: Uint8Array): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('latin1').decode(bytes);
  }
}

/** Header tags only: moves are never parsed or kept. */
function* games(pgn: string): Generator<Record<string, string>> {
  let tags: Record<string, string> | null = null;
  for (const line of pgn.split(/\r?\n/)) {
    const m = line.match(/^\[(\w+) "(.*)"\]\s*$/);
    if (m) {
      if (m[1] === 'Event' && tags) {
        yield tags;
        tags = null;
      }
      (tags ??= {})[m[1]] = m[2];
    }
  }
  if (tags) yield tags;
}

function toRows(pgn: string): { rows: string[]; total: number } {
  const rows: string[] = [];
  let total = 0;
  for (const t of games(pgn)) {
    total++;
    if (t.Result !== '1-0' && t.Result !== '0-1') continue;
    const wId = +(t.WhiteFideId ?? 0);
    const bId = +(t.BlackFideId ?? 0);
    if (!wId || !bId || wId === bId) continue;
    if (isOnlineOrVariant(t)) continue;
    const fmt = (t.TimeControl && formatFromTimeControl(t.TimeControl)) || formatFromEvent(t.Event ?? '');
    const date = (t.Date ?? '').replace(/\./g, '');
    const day = /^\d{8}$/.test(date) ? date : /^\d{4}/.test(date) ? `${date.slice(0, 4)}0101` : (t.EventDate ?? '').replace(/\./g, '').slice(0, 8);
    const whiteWon = t.Result === '1-0';
    const [W, L] = whiteWon ? ['White', 'Black'] : ['Black', 'White'];
    rows.push(
      [
        day,
        fmt,
        whiteWon ? wId : bId,
        whiteWon ? bId : wId,
        clean(t[W]),
        clean(t[L]),
        clean(t[`${W}Title`]),
        clean(t[`${L}Title`]),
        clean(t[`${W}Elo`]),
        clean(t[`${L}Elo`]),
        clean(t.Event),
      ].join('\t'),
    );
  }
  return { rows, total };
}

// ---------------------------------------------------------------- main

async function main() {
  await mkdir(OUT, { recursive: true });
  const have = new Set((await readdir(OUT)).map((f) => parseInt(f)).filter(Boolean));
  const todo = (await availableIssues()).filter((n) => !have.has(n));
  const max = args.max ? +args.max : Infinity;
  console.log(`${have.size} issues stored, ${todo.length} to fetch`);

  let done = 0;
  for (const n of todo) {
    if (done >= max) break;
    const res = await get(`https://theweekinchess.com/zips/twic${n}g.zip`);
    if (!res.ok) {
      console.log(`  ${n}: HTTP ${res.status}, skipping`);
      continue;
    }
    const files = unzipSync(res.body);
    const pgnName = Object.keys(files).find((f) => f.toLowerCase().endsWith('.pgn'));
    if (!pgnName) {
      console.log(`  ${n}: no PGN in zip, skipping`);
      continue;
    }
    const { rows, total } = toRows(decode(files[pgnName]));
    await writeFile(join(OUT, `${n}.tsv.gz`), gzipSync(rows.join('\n') + '\n', { level: 9 }));
    done++;
    console.log(`  ${n}: ${total} games → ${rows.length} decisive OTB results`);
    await sleep(1500); // be gentle with TWIC's server
  }
  console.log(`Fetched ${done} issues.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
