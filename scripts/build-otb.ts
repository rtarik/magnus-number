/**
 * Builds the over-the-board lookup from the stored TWIC results (otb/twic/*.tsv.gz).
 *
 * For every boss with a FIDE ID and every time control, a breadth-first search walks
 * backwards ("who beat the boss", "who beat them", …) through all decisive games.
 * That gives the exact shortest chain within TWIC for every player in it.
 *
 * Output (generated, not committed; the deploy workflow runs this):
 *   public/data/otb/manifest.json
 *   public/data/otb/p/<fideId % SHARDS>.json   { "<fideId>": PlayerRecord }
 */
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { STARS } from '../src/stars.ts';
import { formatFromEvent, OTB_FORMATS, OTB_SHARDS, type OtbManifest, type OtbPlayer } from '../src/engine/otb-types.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'otb', 'twic');
const OUT = join(ROOT, 'public', 'data', 'otb');

const FMT_CODE: Record<string, number> = { c: 0, r: 1, b: 2 };

async function main() {
  const files = (await readdir(SRC))
    .filter((f) => f.endsWith('.tsv.gz'))
    .map((f) => parseInt(f))
    .sort((a, b) => a - b);
  if (!files.length) throw new Error('No TWIC data: run npm run fetch-twic first');

  // ---- load all results
  const idOf: number[] = []; // player index -> FIDE ID
  const indexOf = new Map<number, number>();
  const names: string[] = [];
  const titles: string[] = [];
  const elos: number[] = [];
  const events: string[] = [];
  const eventIndex = new Map<string, number>();
  const W: number[] = [], L: number[] = [], F: number[] = [], D: number[] = [], I: number[] = [], E: number[] = [];

  const player = (id: number, name: string, title: string, elo: string) => {
    let i = indexOf.get(id);
    if (i === undefined) {
      i = idOf.length;
      idOf.push(id);
      indexOf.set(id, i);
      names.push(name);
      titles.push(title);
      elos.push(+elo || 0);
    } else {
      // Later issues win: names get more consistent over time, ratings stay current.
      if (name) names[i] = name;
      if (title) titles[i] = title;
      if (+elo) elos[i] = +elo;
    }
    return i;
  };

  for (const issue of files) {
    const text = gunzipSync(await readFile(join(SRC, `${issue}.tsv.gz`))).toString('utf8');
    for (const line of text.split('\n')) {
      if (!line) continue;
      const [date, fmt, wId, lId, wName, lName, wTitle, lTitle, wElo, lElo, event] = line.split('\t');
      let e = eventIndex.get(event);
      if (e === undefined) {
        e = events.length;
        events.push(event);
        eventIndex.set(event, e);
      }
      W.push(player(+wId, wName, wTitle, wElo));
      L.push(player(+lId, lName, lTitle, lElo));
      // Older fetches guessed 'c' from full words only; re-check the event name for TWIC's abbreviations.
      F.push(FMT_CODE[fmt === 'c' ? formatFromEvent(event) : fmt] ?? 0);
      D.push(+date || 0);
      I.push(issue);
      E.push(e);
    }
  }
  const nP = idOf.length;
  const nE = W.length;
  console.log(`${files.length} issues (${files[0]}–${files.at(-1)}), ${nE} decisive games, ${nP} players`);

  // ---- reverse adjacency: for each loser, the edges where someone beat them, newest first
  const order = Array.from({ length: nE }, (_, k) => k).sort((a, b) => L[a] - L[b] || D[b] - D[a]);
  const start = new Int32Array(nP + 1);
  for (const k of order) start[L[k] + 1]++;
  for (let i = 0; i < nP; i++) start[i + 1] += start[i];
  const edges = Int32Array.from(order);

  // ---- BFS per boss per format
  const bosses = STARS.filter((s) => s.fide && indexOf.has(s.fide));
  for (const s of STARS) if (s.fide && !indexOf.has(s.fide)) console.log(`  ! ${s.name} (${s.fide}) not in TWIC data`);

  // dist[b][f][p] (255 = unreachable), via[b][f][p] = edge index used to reach p
  const dist: Uint8Array[][] = [];
  const via: Int32Array[][] = [];
  const manifest: OtbManifest = {
    updatedAt: new Date().toISOString(),
    issues: [files[0], files.at(-1)!],
    games: nE,
    players: nP,
    stars: {},
  };

  for (const b of bosses) {
    const src = indexOf.get(b.fide!)!;
    const dB: Uint8Array[] = [];
    const vB: Int32Array[] = [];
    const reach: number[] = [];
    const conquerors: number[] = [];
    for (let f = 0; f < OTB_FORMATS.length; f++) {
      const d = new Uint8Array(nP).fill(255);
      const v = new Int32Array(nP).fill(-1);
      d[src] = 0;
      let frontier = [src];
      let count = 1;
      for (let depth = 1; frontier.length && depth < 255; depth++) {
        const next: number[] = [];
        for (const loser of frontier) {
          for (let k = start[loser]; k < start[loser + 1]; k++) {
            const e = edges[k];
            if (f < 3 && F[e] !== f) continue; // f === 3 is "any"
            const w = W[e];
            if (d[w] !== 255) continue;
            d[w] = depth;
            v[w] = e;
            next.push(w);
          }
        }
        count += next.length;
        if (depth === 1) conquerors.push(next.length);
        frontier = next;
      }
      if (conquerors.length === f) conquerors.push(0);
      reach.push(count - 1);
      dB.push(d);
      vB.push(v);
    }
    dist.push(dB);
    via.push(vB);
    manifest.stars[b.id] = { reachable: reach, conquerors };
    console.log(`  ${b.short}: conquerors ${conquerors.join('/')} · reachable ${reach.join('/')} (classical/rapid/blitz/any)`);
  }

  // ---- player records, sharded by FIDE ID
  const shards: Record<string, OtbPlayer>[] = Array.from({ length: OTB_SHARDS }, () => ({}));
  let kept = 0;
  for (let p = 0; p < nP; p++) {
    const rec: OtbPlayer = { n: names[p] };
    if (titles[p]) rec.t = titles[p];
    if (elos[p]) rec.e = elos[p];
    const hops: OtbPlayer['h'] = [];
    const hopIndex = new Map<number, number>();
    const s: OtbPlayer['s'] = {};
    for (let bi = 0; bi < bosses.length; bi++) {
      const row: (number | null)[] = [];
      let any = false;
      for (let f = 0; f < OTB_FORMATS.length; f++) {
        const d = dist[bi][f][p];
        if (d === 255) {
          row.push(null, null);
          continue;
        }
        any = true;
        const e = via[bi][f][p];
        let h: number | null = null;
        if (e >= 0) {
          h = hopIndex.get(e) ?? null;
          if (h === null) {
            h = hops.length;
            hopIndex.set(e, h);
            hops.push([idOf[L[e]], 'crb'[F[e]], D[e], I[e], events[E[e]]]);
          }
        }
        row.push(d, h);
      }
      if (any) s[bosses[bi].id] = row;
    }
    if (!Object.keys(s).length) continue;
    rec.s = s;
    if (hops.length) rec.h = hops;
    shards[idOf[p] % OTB_SHARDS][idOf[p]] = rec;
    kept++;
  }

  await rm(OUT, { recursive: true, force: true });
  await mkdir(join(OUT, 'p'), { recursive: true });
  let bytes = 0;
  for (let i = 0; i < OTB_SHARDS; i++) {
    const json = JSON.stringify(shards[i]);
    bytes += json.length;
    await writeFile(join(OUT, 'p', `${i}.json`), json);
  }
  await writeFile(join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 1));
  console.log(`Wrote ${kept} players in ${OTB_SHARDS} shards, ${(bytes / 1e6).toFixed(1)} MB`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
