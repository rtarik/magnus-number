// Over-the-board lookups: everything is precomputed by scripts/build-otb.ts, so a search is
// just a few small file reads, one per player along the chain.
import type { Format, FormatChoice, Star } from '../stars';
import { OTB_FORMATS, OTB_SHARDS, type OtbManifest, type OtbPlayer } from './otb-types';
import type { Emit, Hop, PlayerRef, SearchResult } from './types';

const BASE = `${import.meta.env.BASE_URL}data/otb`;
const FORMAT_OF: Record<string, Format> = { c: 'classical', r: 'rapid', b: 'blitz' };

const shards = new Map<number, Promise<Record<string, OtbPlayer>>>();
function shard(fideId: number): Promise<Record<string, OtbPlayer>> {
  const k = fideId % OTB_SHARDS;
  if (!shards.has(k))
    shards.set(
      k,
      fetch(`${BASE}/p/${k}.json`).then((r) => {
        if (!r.ok) throw new Error('OTB data unavailable');
        return r.json();
      }),
    );
  return shards.get(k)!;
}

let manifest: Promise<OtbManifest | null> | null = null;
export function otbManifest(): Promise<OtbManifest | null> {
  manifest ??= fetch(`${BASE}/manifest.json`)
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);
  return manifest;
}

async function player(fideId: number): Promise<OtbPlayer | null> {
  return (await shard(fideId))[fideId] ?? null;
}

/** TWIC writes "Carlsen,M"; show "Carlsen, M". */
export const prettyName = (n: string) => n.replace(/,\s*/, ', ');

const ref = (id: number, p: OtbPlayer): PlayerRef => ({ id: String(id), name: prettyName(p.n), rating: p.e, title: p.t });


export async function findOtbNumber(opts: {
  star: Star;
  format: FormatChoice;
  fideId: string;
  emit: Emit;
}): Promise<SearchResult> {
  const { star, format, emit } = opts;
  const id = Number(opts.fideId.trim());
  if (!Number.isInteger(id) || id <= 0) return { number: null, hops: [], outcome: 'no-user', explored: 0 };

  emit({ type: 'status', text: 'Opening the over-the-board archive…' });
  const me = await player(id);
  if (!me) return { number: null, hops: [], outcome: 'no-user', explored: 0 };
  const user = ref(id, me);
  if (id === star.fide) return { number: 0, hops: [], outcome: 'is-star', explored: 0, user };

  const f = OTB_FORMATS.indexOf(format === 'all' ? 'all' : (format as (typeof OTB_FORMATS)[number]));
  const row = me.s?.[star.id];
  if (f < 0 || !row || row[2 * f] === null) return { number: null, hops: [], outcome: 'not-found', explored: 1, user };

  // Walk the precomputed chain: each player points at the victim that is one step closer.
  const hops: Hop[] = [];
  let curId = id;
  let cur = me;
  emit({ type: 'scout', player: user, depth: 0 });
  for (let guard = 0; guard < 64; guard++) {
    const r = cur.s![star.id];
    const dist = r[2 * f]!;
    if (dist === 0) break;
    const [victimId, fmt, date, issue, event] = cur.h![r[2 * f + 1]!];
    const victim = await player(victimId);
    if (!victim) break; // shouldn't happen: every chain member is in the data
    const winnerRef = ref(curId, cur);
    const loserRef = ref(victimId, victim);
    const d = String(date);
    hops.push({
      winner: winnerRef,
      loser: loserRef,
      url: '', // TWIC has no page per game: the hop shows the event instead
      format: FORMAT_OF[fmt],
      at: Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6, 8) || 1) / 1000,
      event,
      issue,
    });
    if (victimId !== star.fide) emit({ type: 'scout', player: loserRef, depth: hops.length });
    curId = victimId;
    cur = victim;
  }
  return { number: row[2 * f], hops, outcome: 'found', explored: hops.length, user };
}
