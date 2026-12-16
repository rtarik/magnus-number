// The "bosses": famous players you can measure your distance to.
// Online handles were checked against each platform's API (titled / official accounts only);
// FIDE IDs come from the players' FIDE profiles and match TWIC's FideId tags.

export type OnlinePlatform = 'lichess' | 'chesscom';
export type Platform = OnlinePlatform | 'otb';
export type Format = 'bullet' | 'blitz' | 'rapid' | 'classical' | 'daily';
export type FormatChoice = Format | 'all';
export type Group = 'champions' | 'elite' | 'creators' | 'legends';

export interface Star {
  id: string;
  name: string;
  short: string;
  nickname: string;
  tagline: string; // what the boss says in the speech bubble
  fact: string;
  accent: string; // card colour
  group: Group;
  handles: Partial<Record<OnlinePlatform, string[]>>;
  /** FIDE ID, for over-the-board games (TWIC) */
  fide?: number;
}

export const GROUPS: { id: Group; label: string }[] = [
  { id: 'champions', label: 'World Champions' },
  { id: 'elite', label: 'Elite' },
  { id: 'creators', label: 'Creators' },
  { id: 'legends', label: 'Legends' },
];

export const STARS: Star[] = [
  // ---- World Champions
  {
    id: 'magnus',
    name: 'Magnus Carlsen',
    short: 'Magnus',
    nickname: 'The Final Boss',
    tagline: 'Think you\u2019re connected to me? Prove it.',
    fact: 'Five-time World Champion and the highest classical rating ever: 2882.',
    accent: '#ffb703',
    group: 'champions',
    handles: { lichess: ['DrNykterstein', 'DrDrunkenstein', 'DannyTheDonkey'], chesscom: ['MagnusCarlsen'] },
    fide: 1503014,
  },  {
    id: 'ding',
    name: 'Ding Liren',
    short: 'Ding',
    nickname: 'The Chef',
    tagline: 'Welcome to the chef\u2019s house. Today\u2019s special: your chain.',
    fact: 'World Champion from 2023 to 2024 and the first from China, winning the title in a rapid tiebreak against Nepomniachtchi.',
    accent: '#ffd6a5',
    group: 'champions',
    handles: { chesscom: ['chefshouse'] },
    fide: 8603677,
  },
  {
    id: 'gukesh',
    name: 'Gukesh Dommaraju',
    short: 'Gukesh',
    nickname: 'Ice Cool',
    tagline: '\u2026 (calmly calculates your entire chain)',
    fact: 'Became the youngest undisputed World Champion in 2024, aged 18, and held the title until 2026.',
    accent: '#8338ec',
    group: 'champions',
    handles: { chesscom: ['GukeshDommaraju'] },
    fide: 46616543,
  },  {
    id: 'sindarov',
    name: 'Javokhir Sindarov',
    short: 'Sindarov',
    nickname: 'The New King',
    tagline: 'Fresh crown. Come and take it.',
    fact: 'Won the 2026 World Championship, beating Gukesh 7\u00bd\u20135\u00bd: the first undisputed champion from Uzbekistan.',
    accent: '#00b4d8',
    group: 'champions',
    handles: { chesscom: ['Javokhir_Sindarov05'] },
    fide: 14205483,
  },


  // ---- Elite
  {
    id: 'hikaru',
    name: 'Hikaru Nakamura',
    short: 'Hikaru',
    nickname: 'The Speed Demon',
    tagline: 'Chat, this guy thinks he can find a path to me.',
    fact: 'Five-time US Champion, bullet legend and chess\u2019s biggest streamer.',
    accent: '#ef476f',
    group: 'elite',
    handles: { chesscom: ['Hikaru'] },
    fide: 2016192,
  },
  {
    id: 'fabiano',
    name: 'Fabiano Caruana',
    short: 'Fabiano',
    nickname: 'The Professor',
    tagline: 'I prepared this path 30 moves deep.',
    fact: 'Challenged for the world title in 2018 and opened the 2014 Sinquefield Cup with 7/7.',
    accent: '#118ab2',
    group: 'elite',
    handles: { chesscom: ['FabianoCaruana'] },
    fide: 2020009,
  },
  {
    id: 'alireza',
    name: 'Alireza Firouzja',
    short: 'Alireza',
    nickname: 'The Prodigy',
    tagline: 'Pre-move your excuses.',
    fact: 'Crossed 2800 at 18, the youngest player ever to do it at the time.',
    accent: '#06d6a0',
    group: 'elite',
    handles: { lichess: ['alireza2003'], chesscom: ['Firouzja2003'] },
    fide: 12573981,
  },
  {
    id: 'pragg',
    name: 'Praggnanandhaa R',
    short: 'Pragg',
    nickname: 'The Giant Slayer',
    tagline: 'I beat Magnus at 16. Your turn.',
    fact: 'Beat Magnus online at 16 and reached the 2023 World Cup final.',
    accent: '#fb5607',
    group: 'elite',
    handles: { chesscom: ['rpragchess'] },
    fide: 25059530,
  },
  {
    id: 'giri',
    name: 'Anish Giri',
    short: 'Giri',
    nickname: 'The Wit',
    tagline: 'I\u2019d post a joke about your chain, but it\u2019s too long.',
    fact: 'Dutch No. 1 and a fixture of the elite for over a decade; won Tata Steel Masters in 2023.',
    accent: '#ff9f1c',
    group: 'elite',
    handles: { lichess: ['AnishGiri'], chesscom: ['AnishGiri'] },
    fide: 24116068,
  },
  // ---- Creators
  {
    id: 'levy',
    name: 'Levy Rozman',
    short: 'Levy',
    nickname: 'GothamChess',
    tagline: 'THE ROOK! \u2026Wait, wrong video.',
    fact: 'International Master and the most-watched chess YouTuber in the world.',
    accent: '#7209b7',
    group: 'creators',
    handles: { chesscom: ['GothamChess'] },
    fide: 2039877,
  },
  {
    id: 'rosen',
    name: 'Eric Rosen',
    short: 'Eric',
    nickname: 'Oh No My Queen',
    tagline: 'Oh no, my chain! \u2026Oh, yes, my chain.',
    fact: 'International Master famous for the Stafford Gambit and \u201cOh no, my queen!\u201d',
    accent: '#2a9d8f',
    group: 'creators',
    handles: { lichess: ['EricRosen'], chesscom: ['IMRosen'] },
    fide: 2032562,
  },
  {
    id: 'botez',
    name: 'Alexandra Botez',
    short: 'Botez',
    nickname: 'The Botez Gambit',
    tagline: 'I\u2019ll give you my queen. Not my number.',
    fact: 'Streamer and co-founder of BotezLive, home of the infamous \u201cBotez Gambit\u201d.',
    accent: '#e5383b',
    group: 'creators',
    handles: { chesscom: ['AlexandraBotez'] },
    fide: 2603365,
  },
  {
    id: 'cramling',
    name: 'Anna Cramling',
    short: 'Anna',
    nickname: 'Chess Royalty',
    tagline: 'Chess runs in my family. Does it run in yours?',
    fact: 'Popular streamer and daughter of grandmasters Pia Cramling and Juan Manuel Bell\u00f3n.',
    accent: '#ff70a6',
    group: 'creators',
    handles: { chesscom: ['AnnaCramling'] },
    fide: 32009232,
  },
  // ---- Legends
  {
    id: 'kasparov',
    name: 'Garry Kasparov',
    short: 'Kasparov',
    nickname: 'The Beast of Baku',
    tagline: 'I retired in 2005. You still have to get through me.',
    fact: 'World Champion from 1985 to 2000 and world No. 1 for two decades.',
    accent: '#ff6b6b',
    group: 'legends',
    handles: {},
    fide: 4100018,
  },
  {
    id: 'anand',
    name: 'Viswanathan Anand',
    short: 'Vishy',
    nickname: 'The Tiger of Madras',
    tagline: 'Speed is my thing. Hope you\u2019re quick.',
    fact: 'Five-time World Champion and India\u2019s first grandmaster.',
    accent: '#f77f00',
    group: 'legends',
    handles: {},
    fide: 5000017,
  },
  {
    id: 'judit',
    name: 'Judit Polg\u00e1r',
    short: 'Judit',
    nickname: 'The Legend',
    tagline: 'I rarely play online. Good luck finding me.',
    fact: 'The strongest woman ever, she reached #8 in the overall world rankings.',
    accent: '#d62828',
    group: 'legends',
    handles: { chesscom: ['JuditPolgar'] },
    fide: 700070,
  },
];

/** Can this star be searched on this platform? */
export function onPlatform(star: Star, platform: Platform): boolean {
  return platform === 'otb' ? !!star.fide : !!star.handles[platform]?.length;
}

export const FORMATS: { id: FormatChoice; label: string; emoji: string; platforms: Platform[] }[] = [
  { id: 'all', label: 'Any', emoji: '♾️', platforms: ['lichess', 'chesscom', 'otb'] },
  { id: 'bullet', label: 'Bullet', emoji: '⚡', platforms: ['lichess', 'chesscom'] },
  { id: 'blitz', label: 'Blitz', emoji: '🔥', platforms: ['lichess', 'chesscom', 'otb'] },
  { id: 'rapid', label: 'Rapid', emoji: '⏱️', platforms: ['lichess', 'chesscom', 'otb'] },
  { id: 'classical', label: 'Classical', emoji: '🐢', platforms: ['lichess', 'otb'] },
  { id: 'daily', label: 'Daily', emoji: '📬', platforms: ['lichess', 'chesscom'] },
];

export const PLATFORM_LABEL: Record<Platform, string> = { lichess: 'Lichess', chesscom: 'Chess.com', otb: 'Over the board' };

// ---- Index file format (written by scripts/build-index.ts, read by the app) ----

/** One win over the star: [gameUrl, unix seconds, winner's rating at the time] */
export type Evidence = [string, number, number];

export interface StarIndex {
  star: string;
  platform: OnlinePlatform;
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
