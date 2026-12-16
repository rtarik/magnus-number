// Shared between scripts/build-otb.ts (writer) and the app (reader).

/** Time controls in OTB data, in this order in every per-boss row; "all" means any. */
export const OTB_FORMATS = ['classical', 'rapid', 'blitz', 'all'] as const;
export const OTB_SHARDS = 512;

/**
 * Time control from an event name, for games without a TimeControl tag. TWIC abbreviates:
 * "Bli"/"Bl"/"Blz" is blitz ("FIDE World Bl Team"), "Rap"/"Rpd" is rapid ("Paul Keres Rap Final").
 * Blind (players) and Blindfold events are not blitz.
 */
export function formatFromEvent(event: string): 'c' | 'r' | 'b' {
  if (/blitz|bullet|armageddon|lightning|\b(bl|bli|blz)\b/i.test(event)) return 'b';
  if (/rapid|rapidplay|speed|quick|active|semi-?rapid|\b(rap|rpd)\b/i.test(event)) return 'r';
  return 'c';
}

/** One hop: "this player beat <fideId> in <format> on <date>, reported in TWIC <issue>, at <event>" */
export type OtbHop = [fideId: number, format: 'c' | 'r' | 'b', date: number, issue: number, event: string];

export interface OtbPlayer {
  n: string; // name as TWIC writes it ("Carlsen,M")
  t?: string; // title
  e?: number; // latest rating seen
  /**
   * Per boss: 8 numbers, two per time control in OTB_FORMATS order:
   * [distance, hop index into h] (null when unreachable). The boss has distance 0 and no hop.
   */
  s?: Record<string, (number | null)[]>;
  h?: OtbHop[];
}

export interface OtbManifest {
  updatedAt: string;
  issues: [number, number];
  games: number;
  players: number;
  /** per boss: conquerors and reachable players, per time control in OTB_FORMATS order */
  stars: Record<string, { conquerors: number[]; reachable: number[] }>;
}
