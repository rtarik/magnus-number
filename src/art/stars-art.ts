import { STARS, type Platform } from '../stars';
import { bobblehead, randomLook, type Look } from './bobblehead';

// Hand-tuned looks for each star. Caricatures, not portraits.
export const STAR_LOOKS: Record<string, Look> = {
  magnus: {
    skin: '#f6d5b8', hair: '#c9a26b', hairStyle: 'swept', eyes: 'big', iris: '#3a86ff',
    brows: 'smug', mouth: 'smirk', outfit: 'blazer', outfitColor: '#1d3557', accent: '#fff',
    extras: ['crown', 'stubble'],
  },
  hikaru: {
    skin: '#f1c7a5', hair: '#1a1a1a', hairStyle: 'short', eyes: 'dot',
    brows: 'raised', mouth: 'grin', outfit: 'hoodie', outfitColor: '#2b2d42',
    extras: ['headset'],
  },
  alireza: {
    skin: '#ecc4a2', hair: '#2a1a12', hairStyle: 'wavy', eyes: 'dot',
    brows: 'flat', mouth: 'smirk', outfit: 'jacket', outfitColor: '#212529',
    extras: ['stubble', 'lightning'],
  },
  fabiano: {
    skin: '#efc6a3', hair: '#3a2a20', hairStyle: 'receding', eyes: 'dot',
    brows: 'flat', mouth: 'calm', outfit: 'blazer', outfitColor: '#495057', accent: '#fff',
    extras: ['beard', 'tie', 'book'],
  },
  ding: {
    skin: '#f1c7a5', hair: '#141414', hairStyle: 'neat', eyes: 'dot',
    brows: 'flat', mouth: 'smile', outfit: 'blazer', outfitColor: '#3d405b', accent: '#fff',
    extras: ['glasses', 'chefhat'],
  },
  gukesh: {
    skin: '#b07a50', hair: '#111111', hairStyle: 'neat', eyes: 'dot',
    brows: 'flat', mouth: 'calm', outfit: 'tshirt', outfitColor: '#8338ec',
    extras: ['snow'],
  },
  pragg: {
    skin: '#a8714a', hair: '#141414', hairStyle: 'curly', eyes: 'dot',
    brows: 'thick', mouth: 'smile', outfit: 'tshirt', outfitColor: '#fb5607',
    extras: ['sword'],
  },
  judit: {
    skin: '#f6d5b8', hair: '#b5452a', hairStyle: 'long', eyes: 'big', iris: '#5a3d2b',
    brows: 'raised', mouth: 'smile', outfit: 'blazer', outfitColor: '#d62828', accent: '#fff',
    extras: ['sparkles'],
  },
  sindarov: {
    skin: '#e6b48e', hair: '#1b1410', hairStyle: 'neat', eyes: 'dot',
    brows: 'thick', mouth: 'smile', outfit: 'blazer', outfitColor: '#00b4d8', accent: '#fff',
    extras: ['stubble', 'trophy'],
  },
  giri: {
    skin: '#e9bd97', hair: '#1f1612', hairStyle: 'swept', eyes: 'sleepy',
    brows: 'smug', mouth: 'smirk', outfit: 'blazer', outfitColor: '#ff9f1c', accent: '#fff',
    extras: ['stubble', 'tulip'],
  },
  levy: {
    skin: '#f3cfae', hair: '#2b1d14', hairStyle: 'wavy', eyes: 'big', iris: '#5a3d2b',
    brows: 'raised', mouth: 'open', outfit: 'hoodie', outfitColor: '#7209b7',
    extras: ['beard', 'play'],
  },
  rosen: {
    skin: '#f6d5b8', hair: '#6b4a2f', hairStyle: 'short', eyes: 'dot',
    brows: 'raised', mouth: 'wobbly', outfit: 'tshirt', outfitColor: '#2a9d8f',
    extras: ['queen'],
  },
  botez: {
    skin: '#f6d5b8', hair: '#3b2418', hairStyle: 'long', eyes: 'big', iris: '#5a3d2b',
    brows: 'raised', mouth: 'grin', outfit: 'jacket', outfitColor: '#e5383b',
    extras: ['headset'],
  },
  cramling: {
    skin: '#f9dcc4', hair: '#a8754a', hairStyle: 'long', eyes: 'big', iris: '#2a9d8f',
    brows: 'raised', mouth: 'smile', outfit: 'tshirt', outfitColor: '#ff70a6',
    extras: ['tiara'],
  },
  kasparov: {
    skin: '#ecc19c', hair: '#3a3a3a', hairStyle: 'receding', eyes: 'dot',
    brows: 'thick', mouth: 'calm', outfit: 'blazer', outfitColor: '#2b2d42', accent: '#fff',
    extras: ['tie', 'flame'],
  },
  anand: {
    skin: '#a8714a', hair: '#4a4a4a', hairStyle: 'wavy', eyes: 'dot',
    brows: 'flat', mouth: 'grin', outfit: 'blazer', outfitColor: '#f77f00', accent: '#fff',
    extras: ['glasses', 'lightning'],
  },
};

export function starArt(id: string): string {
  return bobblehead(STAR_LOOKS[id], { title: id });
}

/** Which boss is this player? Keyed by "platform:id" (online handle, lowercased, or FIDE ID). */
const BOSS_BY_ID = new Map<string, string>();
for (const s of STARS) {
  for (const [p, hs] of Object.entries(s.handles)) for (const h of hs) BOSS_BY_ID.set(`${p}:${h.toLowerCase()}`, s.id);
  if (s.fide) BOSS_BY_ID.set(`otb:${s.fide}`, s.id);
}

/** A player's bobblehead: a boss keeps their own caricature anywhere in a chain, everyone else gets a stable random one. */
export function playerArt(id: string, title?: string, platform?: Platform): string {
  const boss = platform && BOSS_BY_ID.get(`${platform}:${id.toLowerCase()}`);
  if (boss) return bobblehead(STAR_LOOKS[boss], { title: boss, badge: title });
  return bobblehead(randomLook(id), { title: id, badge: title });
}
