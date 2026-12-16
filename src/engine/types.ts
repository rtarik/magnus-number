import type { Format, FormatChoice } from '../stars';

export interface PlayerRef {
  id: string; // lowercase username
  name: string; // display name
  rating?: number;
  title?: string;
}

/** "winner beat loser" with a link to the game */
export interface Hop {
  winner: PlayerRef;
  loser: PlayerRef;
  url: string;
  format: Format;
  at: number; // unix seconds
  /** OTB only: the event the game was played at, and the TWIC issue that reported it */
  event?: string;
  issue?: number;
}

export interface Victim extends PlayerRef {
  url: string;
  format: Format;
  at: number;
}

export interface PlatformAdapter {
  /** Returns the canonical player or null if the account doesn't exist. */
  resolve(username: string, signal: AbortSignal): Promise<PlayerRef | null>;
  /** The strongest players this player has beaten, strongest first. */
  victims(
    player: PlayerRef,
    format: FormatChoice,
    opts: {
      root: boolean;
      signal: AbortSignal;
      progress?: (text: string) => void;
      /** return true for a victim that completes a chain: the adapter may stop reading there */
      stopWhen?: (v: Victim) => boolean;
    },
  ): Promise<Victim[]>;
  /** Optional exact live check "did player ever beat this handle?" (keeps number 1 fresh). */
  directWin?(player: PlayerRef, handle: string, format: FormatChoice, signal: AbortSignal): Promise<Victim | null>;
}

export type SearchEvent =
  | { type: 'status'; text: string }
  | { type: 'scout'; player: PlayerRef; depth: number }
  | { type: 'victims'; player: PlayerRef; victims: Victim[]; depth: number }
  | { type: 'waiting'; seconds: number };

export type Emit = (e: SearchEvent) => void;

export interface SearchResult {
  number: number | null;
  /** hops from the user up to the star, in order */
  hops: Hop[];
  outcome: 'found' | 'is-star' | 'no-wins' | 'not-found' | 'no-user';
  explored: number;
  user?: PlayerRef;
  /** true when the boss's index file couldn't be loaded, so only live data was used */
  indexMissing?: boolean;
}

export class RateLimited extends Error {}
