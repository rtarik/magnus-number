import type { Format, FormatChoice } from '../stars';
import { lichessFormat } from '../stars';
import { getJSON, getText, streamLines } from './http';
import type { PlatformAdapter, PlayerRef, Victim } from './types';

const API = 'https://lichess.org/api';

/** How many of your own recent games to read (Lichess streams ~20 games/s, so ~100 s at most). */
export const ROOT_GAMES = 2000;

function perfTypeFor(format: FormatChoice) {
  if (format === 'all') return 'ultraBullet,bullet,blitz,rapid,classical,correspondence';
  if (format === 'bullet') return 'ultraBullet,bullet';
  return PERF_OF[format];
}

const PERF_OF: Record<Format, string> = {
  bullet: 'bullet',
  blitz: 'blitz',
  rapid: 'rapid',
  classical: 'classical',
  daily: 'correspondence',
};

interface LichessUser {
  id: string;
  username: string;
  title?: string;
  disabled?: boolean;
  perfs?: Record<string, { games: number; rating: number; prov?: boolean }>;
}

const users = new Map<string, Promise<LichessUser | null>>();
function user(id: string, signal: AbortSignal) {
  const key = id.toLowerCase();
  if (!users.has(key)) users.set(key, getJSON<LichessUser>(`${API}/user/${encodeURIComponent(key)}`, signal));
  return users.get(key)!;
}

interface PerfStat {
  stat?: {
    bestWins?: {
      results: { opRating: number; opId: { id: string; name: string; title?: string }; at: string; gameId: string }[];
    };
  };
}

export const lichess: PlatformAdapter = {
  async resolve(username, signal) {
    const u = await user(username.trim(), signal);
    if (!u || u.disabled) return null;
    return { id: u.id, name: u.username, title: u.title };
  },

  async victims(player, format, { root, signal, progress, stopWhen }) {
    let perfs: string[];
    if (format === 'all') {
      // Ask only for the formats this player actually plays, strongest first.
      const u = await user(player.id, signal);
      perfs = Object.entries(u?.perfs ?? {})
        .filter(([k, p]) => Object.values(PERF_OF).includes(k) && p.games >= 5)
        .sort((a, b) => b[1].rating - a[1].rating)
        .slice(0, 3)
        .map(([k]) => k);
    } else {
      perfs = [PERF_OF[format]];
    }

    const out = new Map<string, Victim>();
    const add = (v: Victim) => {
      const prev = out.get(v.id);
      if (!prev || (prev.rating ?? 0) < (v.rating ?? 0)) out.set(v.id, v);
    };
    const sorted = () => [...out.values()].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));

    // 1. Best wins: one cheap request per time control, the strongest players they've beaten.
    for (const perf of perfs) {
      const data = await getJSON<PerfStat>(`${API}/user/${encodeURIComponent(player.id)}/perf/${perf}`, signal);
      const fmt = lichessFormat(perf)!;
      for (const w of data?.stat?.bestWins?.results ?? []) {
        const v: Victim = {
          id: w.opId.id,
          name: w.opId.name,
          title: w.opId.title,
          rating: w.opRating,
          url: `https://lichess.org/${w.gameId}`,
          format: fmt,
          at: Math.floor(Date.parse(w.at) / 1000),
        };
        add(v);
        if (stopWhen?.(v)) return sorted();
      }
    }
    if (!root) return sorted();

    // 2. For the person searching, also read their recent games: a win over a lower-rated
    //    player who once beat the boss won't show up in "best wins". Stops at the first hit.
    let n = 0;
    let hit = false;
    progress?.(`📜 Reading ${player.name}'s recent games…`);
    await streamLines(
      `${API}/games/user/${encodeURIComponent(player.id)}?max=${ROOT_GAMES}&perfType=${perfTypeFor(format)}` +
        `&moves=false&tags=false&opening=false&clocks=false&evals=false&accuracy=false`,
      signal,
      { Accept: 'application/x-ndjson' },
      (line) => {
        n++;
        if (n % 40 === 0) progress?.(`📜 Reading ${player.name}'s recent games… ${n} / ${ROOT_GAMES}`);
        const g = JSON.parse(line);
        if (g.variant !== 'standard' || !g.winner) return;
        if (g.players[g.winner]?.user?.id !== player.id) return;
        const loser = g.players[g.winner === 'white' ? 'black' : 'white'];
        if (!loser.user) return; // anonymous or AI
        const v: Victim = {
          id: loser.user.id,
          name: loser.user.name,
          title: loser.user.title,
          rating: loser.rating,
          url: `https://lichess.org/${g.id}`,
          format: lichessFormat(g.speed) ?? 'blitz',
          at: Math.floor(g.createdAt / 1000),
        };
        add(v);
        hit = !!stopWhen?.(v);
        if (hit) out.set(v.id, v); // keep the exact game that completes the chain
        return hit;
      },
    );
    return sorted();
  },

  async directWin(player, handle, format, signal) {
    const perfType = perfTypeFor(format);
    const text = await getText(
      `${API}/games/user/${encodeURIComponent(player.id)}?vs=${encodeURIComponent(handle)}&perfType=${perfType}&moves=false&tags=false&max=300`,
      signal,
      { Accept: 'application/x-ndjson' },
    );
    if (!text) return null;
    for (const line of text.split('\n')) {
      if (!line.trim()) continue;
      const g = JSON.parse(line);
      if (g.variant !== 'standard' || !g.winner) continue;
      const mine = g.players[g.winner]?.user?.id;
      if (mine !== player.id) continue;
      const loser = g.players[g.winner === 'white' ? 'black' : 'white'];
      return {
        id: loser.user.id,
        name: loser.user.name,
        title: loser.user.title,
        rating: loser.rating,
        url: `https://lichess.org/${g.id}`,
        format: lichessFormat(g.speed) ?? 'blitz',
        at: Math.floor(g.createdAt / 1000),
      };
    }
    return null;
  },
};

export type { PlayerRef };
