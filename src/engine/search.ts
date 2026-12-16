import type { Format, FormatChoice, OnlinePlatform, Platform, Star, StarIndex } from '../stars';
import { chesscom } from './chesscom';
import { setHttpEmitter } from './http';
import { lichess } from './lichess';
import { findOtbNumber } from './otb';
import type { Emit, Hop, PlatformAdapter, PlayerRef, SearchResult, Victim } from './types';

const ADAPTERS: Record<OnlinePlatform, PlatformAdapter> = { lichess, chesscom };

const MAX_DEPTH = 7;

const indexCache = new Map<string, Promise<StarIndex | null>>();
export function loadIndex(platform: OnlinePlatform, starId: string): Promise<StarIndex | null> {
  const key = `${platform}/${starId}`;
  if (!indexCache.has(key))
    indexCache.set(
      key,
      fetch(`${import.meta.env.BASE_URL}data/${key}.json`)
        .then((r) => (r.ok ? (r.json() as Promise<StarIndex>) : null))
        .catch(() => null),
    );
  return indexCache.get(key)!;
}

/** Did this player beat the star, according to the index? Returns the hop if so. */
function conquered(idx: StarIndex, star: PlayerRef, p: PlayerRef, format: FormatChoice): Hop | null {
  const c = idx.conquerors[p.id];
  if (!c) return null;
  const entries = (Object.entries(c.w) as [Format, [string, number, number]][]).filter(
    ([f]) => format === 'all' || f === format,
  );
  if (!entries.length) return null;
  const [f, [url, at, rating]] = entries.sort((a, b) => a[1][1] - b[1][1])[0];
  return { winner: { ...p, name: p.name || c.n, rating: p.rating ?? rating }, loser: star, url, format: f, at };
}

/** Did this player beat someone who beat the star (ring 2, sparse bosses only)? Returns two hops. */
function conqueredTwice(idx: StarIndex, star: PlayerRef, p: PlayerRef, format: FormatChoice): Hop[] | null {
  const e = idx.ring2?.[p.id];
  if (!e) return null;
  for (const [f, [url, at, , via]] of Object.entries(e.w) as [Format, [string, number, number, string]][]) {
    if (format !== 'all' && f !== format) continue;
    const c = idx.conquerors[via];
    if (!c) continue;
    const viaRef: PlayerRef = { id: via, name: c.n };
    const last = conquered(idx, star, viaRef, format);
    if (last) return [{ winner: p, loser: viaRef, url, format: f, at }, last];
  }
  return null;
}

export interface SearchParams {
  platform: Platform;
  star: Star;
  format: FormatChoice;
  username: string;
  signal: AbortSignal;
  emit: Emit;
}

export async function findNumber({ platform, star, format, username, signal, emit }: SearchParams): Promise<SearchResult> {
  if (platform === 'otb') return findOtbNumber({ star, format, fideId: username, emit });
  setHttpEmitter(emit);
  const api = ADAPTERS[platform];
  const handles = (star.handles[platform] ?? []).map((h) => h.toLowerCase());
  const starRef: PlayerRef = { id: handles[0], name: star.handles[platform]![0], title: 'GM' };

  emit({ type: 'status', text: 'Loading the hall of conquerors…' });
  const [idx, user] = await Promise.all([loadIndex(platform, star.id), api.resolve(username, signal)]);
  if (!user) return { number: null, hops: [], outcome: 'no-user', explored: 0 };
  const index: StarIndex = idx ?? ({ conquerors: {} } as StarIndex);
  const result = (r: Omit<SearchResult, 'indexMissing' | 'user'>): SearchResult => ({ ...r, user, indexMissing: !idx });

  if (handles.includes(user.id)) return result({ number: 0, hops: [], outcome: 'is-star', explored: 0 });

  // Number 1, straight from the index…
  const direct = conquered(index, starRef, user, format);
  if (direct) return result({ number: 1, hops: [direct], outcome: 'found', explored: 1 });
  const directTwo = conqueredTwice(index, starRef, user, format);

  // …or from a live check, in case it happened after the last index refresh.
  if (api.directWin) {
    emit({ type: 'status', text: `Checking if ${user.name} ever beat ${star.short} directly…` });
    for (const h of star.handles[platform]!) {
      const v = await api.directWin(user, h, format, signal);
      if (v) return result({ number: 1, hops: [hop(user, v)], outcome: 'found', explored: 1 });
    }
  }
  if (directTwo) return result({ number: 2, hops: directTwo, outcome: 'found', explored: 1 });

  // Layered best-first search: always climb through the strongest players each player has beaten.
  const parent = new Map<string, Hop>(); // victim id -> hop that discovered it
  const seen = new Set<string>([user.id]);
  let layer: PlayerRef[] = [user];
  let explored = 0;
  const beam = platform === 'lichess' ? (format === 'all' ? 5 : 7) : 5;

  let ring2Hit: Hop[] | null = null;
  for (let depth = 1; depth <= MAX_DEPTH && layer.length; depth++) {
    const next: Victim[] = [];
    for (const node of layer) {
      signal.throwIfAborted();
      emit({ type: 'scout', player: node, depth });
      const victims = await api.victims(node, format, {
        root: depth === 1,
        signal,
        progress: (text) => emit({ type: 'status', text }),
        // Only a ring-1 hit (or the boss) is the best this node can give, so only that stops the read.
        stopWhen: (v) => handles.includes(v.id) || !!conquered(index, starRef, v, format),
      });
      explored++;
      emit({ type: 'victims', player: node, victims, depth });

      if (depth === 1 && !victims.length) return result({ number: null, hops: [], outcome: 'no-wins', explored });

      for (const v of victims) {
        if (handles.includes(v.id)) {
          // Beat the star directly (newer than the index).
          return result({ number: depth, hops: chainTo(parent, node, hop(node, v)), outcome: 'found', explored });
        }
        if (seen.has(v.id)) continue;
        seen.add(v.id);
        parent.set(v.id, hop(node, v));
        const win = conquered(index, starRef, v, format);
        if (win) {
          const hops = chainTo(parent, v, win);
          return result({ number: hops.length, hops, outcome: 'found', explored });
        }
        const twice = conqueredTwice(index, starRef, v, format);
        if (twice && !ring2Hit) ring2Hit = [...chainTo(parent, node, parent.get(v.id)!), ...twice];
        next.push(v);
      }
      // A ring-2 hit is one step longer than a ring-1 hit at the same depth, so finish this
      // player's list first (a ring-1 hit there would have returned already), then take it.
      if (ring2Hit) return result({ number: ring2Hit.length, hops: ring2Hit, outcome: 'found', explored });
    }
    // Keep the strongest few: rating is the best compass toward the top.
    layer = next.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0)).slice(0, beam);
  }
  return result({ number: null, hops: [], outcome: 'not-found', explored });
}

function hop(winner: PlayerRef, v: Victim): Hop {
  return { winner, loser: { id: v.id, name: v.name, rating: v.rating, title: v.title }, url: v.url, format: v.format, at: v.at };
}

/** Rebuild the chain user → … → node, then append the final hop. */
function chainTo(parent: Map<string, Hop>, node: PlayerRef, last: Hop): Hop[] {
  const hops: Hop[] = [last];
  let cur = node.id;
  while (parent.has(cur)) {
    const h = parent.get(cur)!;
    hops.unshift(h);
    cur = h.winner.id;
  }
  // Use the richer player objects (ratings, titles) for consistency along the chain.
  for (let i = 1; i < hops.length; i++) hops[i].winner = { ...hops[i - 1].loser, ...pick(hops[i].winner) };
  return hops;
}

const pick = (p: PlayerRef) => Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined));
