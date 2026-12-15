// The "bosses": famous players you can measure your distance to.
// Handles were checked against each platform's API (titled / official accounts only).

export type Platform = 'lichess' | 'chesscom';
export type Format = 'bullet' | 'blitz' | 'rapid' | 'classical' | 'daily';
export type FormatChoice = Format | 'all';

export interface Star {
  id: string;
  name: string;
  short: string;
  nickname: string;
  tagline: string; // what the boss says in the speech bubble
  fact: string;
  accent: string; // card colour
  handles: Partial<Record<Platform, string[]>>;
}

export const STARS: Star[] = [
  {
    id: 'magnus',
    name: 'Magnus Carlsen',
    short: 'Magnus',
    nickname: 'The Final Boss',
    tagline: 'Think you’re connected to me? Prove it.',
    fact: 'Five-time World Champion and the highest classical rating ever: 2882.',
    accent: '#ffb703',
    handles: { lichess: ['DrNykterstein', 'DrDrunkenstein', 'DannyTheDonkey'], chesscom: ['MagnusCarlsen'] },
  },
  {
    id: 'hikaru',
    name: 'Hikaru Nakamura',
    short: 'Hikaru',
    nickname: 'The Speed Demon',
    tagline: 'Chat, this guy thinks he can find a path to me.',
    fact: 'Five-time US Champion, bullet legend and chess’s biggest streamer.',
    accent: '#ef476f',
    handles: { chesscom: ['Hikaru'] },
  },
  {
    id: 'alireza',
    name: 'Alireza Firouzja',
    short: 'Alireza',
    nickname: 'The Prodigy',
    tagline: 'Pre-move your excuses.',
    fact: 'Crossed 2800 at 18, the youngest player ever to do it at the time.',
    accent: '#06d6a0',
    handles: { lichess: ['alireza2003'], chesscom: ['Firouzja2003'] },
  },
  {
    id: 'fabiano',
    name: 'Fabiano Caruana',
    short: 'Fabiano',
    nickname: 'The Professor',
    tagline: 'I prepared this path 30 moves deep.',
    fact: 'Challenged for the world title in 2018 and opened the 2014 Sinquefield Cup with 7/7.',
    accent: '#118ab2',
    handles: { chesscom: ['FabianoCaruana'] },
  },
  {
    id: 'gukesh',
    name: 'Gukesh Dommaraju',
    short: 'Gukesh',
    nickname: 'Ice Cool',
    tagline: '… (calmly calculates your entire chain)',
    fact: 'Became the youngest undisputed World Champion in 2024, aged 18.',
    accent: '#8338ec',
    handles: { chesscom: ['GukeshDommaraju'] },
  },
  {
    id: 'pragg',
    name: 'Praggnanandhaa R',
    short: 'Pragg',
    nickname: 'The Giant Slayer',
    tagline: 'I beat Magnus at 16. Your turn.',
    fact: 'Beat Magnus online at 16 and reached the 2023 World Cup final.',
    accent: '#fb5607',
    handles: { chesscom: ['rpragchess'] },
  },
  {
    id: 'arjun',
    name: 'Arjun Erigaisi',
    short: 'Arjun',
    nickname: 'Bullet Train',
    tagline: '17,000 bullet games. I don’t lose on time.',
    fact: 'Crossed 2800 in 2024 and has played a mountain of bullet.',
    accent: '#3a86ff',
    handles: { chesscom: ['Ghandeevam2003'] },
  },
  {
    id: 'judit',
    name: 'Judit Polgár',
    short: 'Judit',
    nickname: 'The Legend',
    tagline: 'I rarely play online. Good luck finding me.',
    fact: 'The strongest woman ever, she reached #8 in the overall world rankings.',
    accent: '#d62828',
    handles: { chesscom: ['JuditPolgar'] },
  },
  {
    id: 'kosteniuk',
    name: 'Alexandra Kosteniuk',
    short: 'Kosteniuk',
    nickname: 'The Chess Queen',
    tagline: 'Bow before the queen. Or beat someone who beat me.',
    fact: 'Women’s World Champion from 2008 to 2010.',
    accent: '#ff70a6',
    handles: { chesscom: ['ChessQueen'] },
  },
];

export const FORMATS: { id: FormatChoice; label: string; emoji: string; platforms: Platform[] }[] = [
  { id: 'all', label: 'Any', emoji: '♾️', platforms: ['lichess', 'chesscom'] },
  { id: 'bullet', label: 'Bullet', emoji: '⚡', platforms: ['lichess', 'chesscom'] },
  { id: 'blitz', label: 'Blitz', emoji: '🔥', platforms: ['lichess', 'chesscom'] },
  { id: 'rapid', label: 'Rapid', emoji: '⏱️', platforms: ['lichess', 'chesscom'] },
  { id: 'classical', label: 'Classical', emoji: '🐢', platforms: ['lichess'] },
  { id: 'daily', label: 'Daily', emoji: '📬', platforms: ['lichess', 'chesscom'] },
];

export const PLATFORM_LABEL: Record<Platform, string> = { lichess: 'Lichess', chesscom: 'Chess.com' };

// ---- Index file format (written by scripts/build-index.ts, read by the app) ----

/** One win over the star: [gameUrl, unix seconds, winner's rating at the time] */
export type Evidence = [string, number, number];

export interface StarIndex {
  star: string;
  platform: Platform;
  handles: string[];
  updatedAt: string;
  /** per handle: newest game timestamp (ms) already processed, for incremental refreshes */
  cursor: Record<string, number>;
  gamesScanned: number;
  /** lowercase username -> { n: display name, w: per-format best evidence } */
  conquerors: Record<string, { n: string; w: Partial<Record<Format, Evidence>> }>;
  /**
   * Second ring, only built for bosses with few conquerors (they'd be unreachable otherwise):
   * lowercase username -> per-format [gameUrl, unix seconds, rating, conqueror key they beat]
   */
  ring2?: Record<string, { n: string; w: Partial<Record<Format, Ring2Evidence>> }>;
}

export type Ring2Evidence = [string, number, number, string];

export function lichessFormat(speed: string): Format | null {
  switch (speed) {
    case 'ultraBullet':
    case 'bullet':
      return 'bullet';
    case 'blitz':
      return 'blitz';
    case 'rapid':
      return 'rapid';
    case 'classical':
      return 'classical';
    case 'correspondence':
      return 'daily';
    default:
      return null;
  }
}

export function chesscomFormat(timeClass: string): Format | null {
  switch (timeClass) {
    case 'bullet':
    case 'blitz':
    case 'rapid':
    case 'daily':
      return timeClass;
    default:
      return null;
  }
}
