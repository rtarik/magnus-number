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
  arjun: {
    skin: '#b47c52', hair: '#151515', hairStyle: 'messy', eyes: 'dot',
    brows: 'raised', mouth: 'smile', outfit: 'hoodie', outfitColor: '#3a86ff',
    extras: ['lightning'],
  },
  judit: {
    skin: '#f6d5b8', hair: '#b5452a', hairStyle: 'long', eyes: 'big', iris: '#5a3d2b',
    brows: 'raised', mouth: 'smile', outfit: 'blazer', outfitColor: '#d62828', accent: '#fff',
    extras: ['sparkles'],
  },
  kosteniuk: {
    skin: '#f9dcc4', hair: '#f2d07a', hairStyle: 'long', eyes: 'big', iris: '#3a86ff',
    brows: 'raised', mouth: 'smile', outfit: 'blazer', outfitColor: '#ff70a6', accent: '#fff',
    extras: ['tiara'],
  },
};

export function starArt(id: string): string {
  return bobblehead(STAR_LOOKS[id], { title: id });
}

export function playerArt(username: string, title?: string): string {
  return bobblehead(randomLook(username), { title: username, badge: title });
}
