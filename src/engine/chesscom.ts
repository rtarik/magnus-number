import { chesscomFormat } from '../stars';
import { getJSON } from './http';
import type { PlatformAdapter, Victim } from './types';

const API = 'https://api.chess.com/pub/player';

interface CCPlayer {
  username: string;
  title?: string;
  status?: string;
}

interface CCGame {
  url: string;
  end_time: number;
  rules: string;
  time_class: string;
  white: { username: string; rating: number; result: string };
  black: { username: string; rating: number; result: string };
}

const archivesCache = new Map<string, Promise<string[]>>();
const monthCache = new Map<string, Promise<CCGame[]>>();

function archives(id: string, signal: AbortSignal) {
  if (!archivesCache.has(id))
    archivesCache.set(
      id,
      getJSON<{ archives: string[] }>(`${API}/${id}/games/archives`, signal).then((d) => d?.archives ?? []),
    );
  return archivesCache.get(id)!;
}

function month(url: string, signal: AbortSignal) {
  if (!monthCache.has(url)) monthCache.set(url, getJSON<{ games: CCGame[] }>(url, signal).then((d) => d?.games ?? []));
  return monthCache.get(url)!;
}

export const chesscom: PlatformAdapter = {
  async resolve(username, signal) {
    const id = username.trim().toLowerCase();
    if (!/^[a-z0-9_-]{2,30}$/.test(id)) return null;
    const p = await getJSON<CCPlayer>(`${API}/${id}`, signal);
    if (!p || p.status?.startsWith('closed')) return null;
    // The profile endpoint lowercases usernames; recover the real casing from a game if we can.
    return { id, name: p.username, title: p.title };
  },

  async victims(player, format, { root, signal, progress, stopWhen }) {
    const list = await archives(player.id, signal);
    // Your own history is read in full (5 years): every win you have is checked against the
    // hall of conquerors, so one old win over a conqueror is enough. For everyone else
    // the latest months are plenty, because strong players beat strong players every month.
    const maxMonths = root ? 60 : 2;
    const enough = root ? Infinity : 60;
    const out = new Map<string, Victim>();
    let wins = 0;
    for (const url of list.slice(-maxMonths).reverse()) {
      if (root) progress?.(`📜 Reading ${player.name}'s games from ${url.split('/').slice(-2).join('-')}…`);
      for (const g of await month(url, signal)) {
        if (g.rules !== 'chess') continue;
        const fmt = chesscomFormat(g.time_class);
        if (!fmt || (format !== 'all' && fmt !== format)) continue;
        const me = g.white.username.toLowerCase() === player.id ? g.white : g.black;
        const opp = me === g.white ? g.black : g.white;
        if (me.username.toLowerCase() !== player.id || me.result !== 'win') continue;
        if (player.name === player.id) player.name = me.username; // nicer casing
        wins++;
        const id = opp.username.toLowerCase();
        const prev = out.get(id);
        const v: Victim = { id, name: opp.username, rating: opp.rating, url: g.url, format: fmt, at: g.end_time };
        if (stopWhen?.(v)) {
          out.set(id, v); // keep the exact game that completes the chain, and stop reading
          return [...out.values()].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
        }
        if (!prev || (prev.rating ?? 0) < opp.rating) out.set(id, v);
      }
      if (wins >= enough) break;
    }
    return [...out.values()].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
  },
};
