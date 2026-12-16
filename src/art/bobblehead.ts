// Parametric cartoon "bobblehead" generator. Everything is hand-drawn SVG paths:
// no photos, no external assets. Stars get hand-tuned configs; everyone else gets
// a random-but-stable character seeded by their username.

export type HairStyle = 'short' | 'swept' | 'wavy' | 'receding' | 'neat' | 'curly' | 'messy' | 'long' | 'bald' | 'bun' | 'buzz';
export type Eyes = 'dot' | 'big' | 'sleepy';
export type Brows = 'flat' | 'raised' | 'smug' | 'thick' | 'none';
export type Mouth = 'smirk' | 'grin' | 'smile' | 'calm' | 'open' | 'wobbly';
export type Outfit = 'tshirt' | 'blazer' | 'hoodie' | 'jacket';
export type Extra = 'crown' | 'headset' | 'tiara' | 'lightning' | 'snow' | 'sword' | 'book' | 'sparkles' | 'glasses' | 'cap' | 'beanie' | 'tie' | 'stubble' | 'beard'
  | 'trophy' | 'flame' | 'tulip' | 'play' | 'queen' | 'chefhat';

export interface Look {
  skin: string;
  hair: string;
  hairStyle: HairStyle;
  eyes: Eyes;
  iris?: string;
  brows: Brows;
  mouth: Mouth;
  outfit: Outfit;
  outfitColor: string;
  accent?: string; // shirt under blazer, hat colour…
  extras?: Extra[];
}

const INK = '#2b2d42';
const S = `stroke="${INK}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"`;

function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v + amt * 255)));
  return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => c(v).toString(16).padStart(2, '0')).join('')}`;
}

// ------------------------------------------------------------------ hair

function hairBack(l: Look): string {
  if (l.hairStyle === 'long')
    return `<path d="M36,100 C28,38 70,22 100,22 C130,22 172,38 164,100 C170,148 178,186 170,214 C152,224 128,220 120,206 L80,206 C72,220 48,224 30,214 C22,186 30,148 36,100 Z" fill="${shade(l.hair, -0.08)}" ${S}/>`;
  if (l.hairStyle === 'bun') return `<circle cx="100" cy="30" r="22" fill="${l.hair}" ${S}/>`;
  return '';
}

function curlyTop(color: string): string {
  let s = `<path d="M44,104 C38,60 66,36 100,36 C134,36 162,60 156,104 C150,86 140,76 100,74 C60,76 50,86 44,104 Z" fill="${color}"/>`;
  const pts = [
    [46, 96], [44, 78], [52, 58], [66, 44], [84, 34], [102, 30], [120, 34], [136, 44], [148, 58], [156, 78], [154, 96],
  ];
  for (const [x, y] of pts) s += `<circle cx="${x}" cy="${y}" r="15" fill="${color}" ${S}/>`;
  // Inner curls on the fringe
  for (const [x, y] of [[64, 66], [82, 60], [100, 58], [118, 60], [136, 66]])
    s += `<circle cx="${x}" cy="${y}" r="10" fill="${color}" ${S}/>`;
  return s;
}

function hairFront(l: Look): string {
  const f = `fill="${l.hair}" ${S}`;
  switch (l.hairStyle) {
    case 'short':
      return `<path d="M43,112 C36,62 66,34 100,34 C134,34 164,62 157,112 C153,92 147,80 140,74 C120,82 82,82 60,74 C53,80 47,92 43,112 Z" ${f}/>`;
    case 'buzz':
      return `<path d="M45,100 C42,60 68,40 100,40 C132,40 158,60 155,100 C150,84 140,72 100,70 C60,72 50,84 45,100 Z" ${f} opacity="0.9"/>`;
    case 'swept':
      return `<path d="M43,112 C33,58 66,28 104,28 C142,28 168,60 157,110 C154,92 150,82 144,74 C126,82 104,78 88,64 C80,76 64,82 54,82 C48,90 45,100 43,112 Z" ${f}/>
        <path d="M88,64 C102,46 130,42 150,58 C132,54 114,58 100,72 Z" fill="${shade(l.hair, 0.12)}" ${S}/>`;
    case 'wavy':
      return `<path d="M42,116 C30,80 40,44 70,34 C76,20 98,18 104,28 C114,16 140,22 142,36 C166,44 172,82 158,116 C156,96 150,84 142,78 C136,88 124,86 118,76 C110,88 96,88 90,76 C82,88 68,86 62,76 C54,84 46,98 42,116 Z" ${f}/>`;
    case 'receding':
      return `<path d="M44,106 C38,60 68,36 100,36 C132,36 162,60 156,106 C152,86 148,74 140,66 C130,60 118,62 110,68 C104,62 96,62 90,68 C82,62 70,60 60,66 C52,74 48,88 44,106 Z" ${f}/>`;
    case 'neat':
      return `<path d="M43,112 C36,60 66,30 100,30 C136,30 164,60 157,112 C154,94 150,84 144,76 C124,68 96,64 76,72 C70,66 66,62 64,58 C56,68 47,86 43,112 Z" ${f}/>
        <path d="M64,58 C80,44 104,40 124,42" fill="none" stroke="${shade(l.hair, 0.25)}" stroke-width="3"/>`;
    case 'curly':
      return curlyTop(l.hair);
    case 'messy':
      return `<path d="M42,114 C36,70 56,42 78,34 L72,18 L92,28 L98,10 L110,28 L128,16 L126,34 C150,44 166,72 158,114 C154,94 148,84 140,78 L134,90 L126,76 L114,88 L104,74 L92,88 L82,76 L72,90 L64,78 C54,86 46,98 42,114 Z" ${f}/>`;
    case 'long':
      return `<path d="M43,114 C36,56 68,30 100,30 C132,30 164,56 157,114 C152,82 134,62 106,58 C98,74 74,84 52,86 C48,94 45,104 43,114 Z" ${f}/>`;
    case 'bun':
      return `<path d="M43,110 C38,62 66,40 100,40 C134,40 162,62 157,110 C152,90 140,74 100,72 C60,74 48,90 43,110 Z" ${f}/>`;
    case 'bald':
      return `<path d="M58,62 C70,50 86,46 96,46" fill="none" stroke="#fff" stroke-width="5" opacity="0.45" stroke-linecap="round"/>`;
  }
}

// ------------------------------------------------------------------ face

function eyes(l: Look): string {
  let s = '';
  for (const x of [78, 122]) {
    if (l.eyes === 'big') {
      s += `<ellipse cx="${x}" cy="110" rx="11" ry="12.5" fill="#fff" ${S}/>
        <circle cx="${x + 1.5}" cy="111" r="6.5" fill="${l.iris ?? '#5a3d2b'}"/>
        <circle cx="${x + 1.5}" cy="111" r="3.2" fill="${INK}"/>
        <circle cx="${x + 4}" cy="107.5" r="2.2" fill="#fff"/>`;
    } else if (l.eyes === 'sleepy') {
      s += `<path d="M${x - 9},112 Q${x},104 ${x + 9},112" fill="none" ${S}/>
        <ellipse cx="${x}" cy="113" rx="5" ry="3.5" fill="${INK}"/>`;
    } else {
      s += `<ellipse cx="${x}" cy="111" rx="5.5" ry="7.5" fill="${INK}"/><circle cx="${x + 2}" cy="107.5" r="2" fill="#fff"/>`;
    }
  }
  return `<g class="eyes">${s}</g>`;
}

function brows(l: Look): string {
  const c = shade(l.hair === '#f2d07a' ? '#b08a3a' : l.hair, -0.05);
  const st = `fill="none" stroke="${c}" stroke-width="${l.brows === 'thick' ? 7 : 5}" stroke-linecap="round"`;
  switch (l.brows) {
    case 'flat':
      return `<path d="M66,92 L88,91" ${st}/><path d="M112,91 L134,92" ${st}/>`;
    case 'raised':
      return `<path d="M66,92 Q77,82 88,88" ${st}/><path d="M112,88 Q123,82 134,92" ${st}/>`;
    case 'smug':
      return `<path d="M66,93 Q77,90 88,92" ${st}/><path d="M112,88 Q124,78 134,86" ${st}/>`;
    case 'thick':
      return `<path d="M65,91 Q77,84 89,89" ${st}/><path d="M111,89 Q123,84 135,91" ${st}/>`;
    case 'none':
      return '';
  }
}

function mouth(l: Look): string {
  switch (l.mouth) {
    case 'smirk':
      return `<path d="M86,142 Q104,148 118,134" fill="none" ${S}/>`;
    case 'grin':
      return `<path d="M78,134 Q100,166 122,134 Z" fill="${INK}" ${S}/><path d="M84,137 L116,137 L114,142 L86,142 Z" fill="#fff"/><path d="M90,152 Q100,146 110,152 Q100,158 90,152 Z" fill="#e5636f"/>`;
    case 'smile':
      return `<path d="M84,136 Q100,154 116,136" fill="none" ${S}/>`;
    case 'calm':
      return `<path d="M90,142 Q100,146 110,142" fill="none" ${S}/>`;
    case 'open':
      return `<ellipse cx="100" cy="142" rx="10" ry="12" fill="${INK}"/><ellipse cx="100" cy="148" rx="6" ry="4" fill="#e5636f"/>`;
    case 'wobbly':
      return `<path d="M84,142 Q92,136 100,142 Q108,148 116,140" fill="none" ${S}/>`;
  }
}

function face(l: Look): string {
  const x = l.extras ?? [];
  let s = `<circle cx="44" cy="114" r="11" fill="${l.skin}" ${S}/><circle cx="156" cy="114" r="11" fill="${l.skin}" ${S}/>
    <ellipse cx="100" cy="108" rx="57" ry="63" fill="${l.skin}" ${S}/>`;
  if (x.includes('stubble') || x.includes('beard'))
    s += `<path d="M50,124 C54,168 80,171 100,171 C120,171 146,168 150,124 C142,148 122,156 100,156 C78,156 58,148 50,124 Z" fill="${x.includes('beard') ? l.hair : INK}" opacity="${x.includes('beard') ? 0.85 : 0.16}"/>`;
  s += `<ellipse cx="66" cy="130" rx="9" ry="6" fill="#ff6b81" opacity="0.28"/><ellipse cx="134" cy="130" rx="9" ry="6" fill="#ff6b81" opacity="0.28"/>`;
  s += eyes(l) + brows(l);
  s += `<path d="M100,114 Q94,127 103,128" fill="none" stroke="${shade(l.skin, -0.25)}" stroke-width="3" stroke-linecap="round"/>`;
  s += mouth(l);
  if (x.includes('glasses'))
    s += `<g fill="none" ${S}><circle cx="78" cy="110" r="15"/><circle cx="122" cy="110" r="15"/><path d="M93,108 Q100,103 107,108"/><path d="M63,106 L46,102"/><path d="M137,106 L154,102"/></g>`;
  return s;
}

// ------------------------------------------------------------------ body

function body(l: Look): string {
  const c = l.outfitColor;
  let s = `<rect x="87" y="160" width="26" height="34" rx="6" fill="${shade(l.skin, -0.08)}" ${S}/>`;
  if (l.outfit === 'hoodie')
    s += `<path d="M58,200 C58,172 80,170 100,178 C120,170 142,172 142,200 Z" fill="${shade(c, -0.15)}" ${S}/>`;
  s += `<path d="M36,240 C36,206 62,186 100,186 C138,186 164,206 164,240 Z" fill="${c}" ${S}/>`;
  switch (l.outfit) {
    case 'tshirt':
      s += `<path d="M84,187 Q100,202 116,187" fill="none" ${S}/>`;
      break;
    case 'blazer':
      s += `<path d="M84,187 L100,226 L116,187 Z" fill="${l.accent ?? '#fff'}" ${S}/>`;
      if (l.extras?.includes('tie')) s += `<path d="M96,194 L104,194 L106,222 L100,232 L94,222 Z" fill="#3a86ff" ${S}/>`;
      s += `<path d="M84,187 L100,226 L78,240 L64,202 Z" fill="${shade(c, -0.12)}" ${S}/><path d="M116,187 L100,226 L122,240 L136,202 Z" fill="${shade(c, -0.12)}" ${S}/>`;
      break;
    case 'hoodie':
      s += `<path d="M92,196 L90,222 M108,196 L110,222" ${S}/><circle cx="90" cy="224" r="3" fill="${INK}"/><circle cx="110" cy="224" r="3" fill="${INK}"/>`;
      break;
    case 'jacket':
      s += `<path d="M100,190 L100,240" ${S}/><path d="M80,188 L100,206 L92,186 Z M120,188 L100,206 L108,186 Z" fill="${shade(c, 0.12)}" ${S}/>`;
      break;
  }
  return s;
}

// ------------------------------------------------------------------ props

function headProps(l: Look): string {
  const x = l.extras ?? [];
  let s = '';
  if (x.includes('crown'))
    s += `<g transform="rotate(-10 100 30)"><path d="M64,42 L70,6 L86,26 L100,-2 L114,26 L130,6 L136,42 Z" fill="#ffd166" ${S}/>
      <circle cx="100" cy="30" r="5" fill="#ef476f" ${S}/><circle cx="78" cy="34" r="4" fill="#118ab2"/><circle cx="122" cy="34" r="4" fill="#06d6a0"/></g>`;
  if (x.includes('tiara'))
    s += `<path d="M68,44 L76,28 L88,38 L100,16 L112,38 L124,28 L132,44 Q100,36 68,44 Z" fill="#e9ecef" ${S}/><circle cx="100" cy="30" r="5" fill="#ff70a6" ${S}/>`;
  if (x.includes('headset'))
    s += `<path d="M42,108 C34,20 166,20 158,108" fill="none" stroke="${INK}" stroke-width="10" stroke-linecap="round"/>
      <rect x="28" y="94" width="20" height="38" rx="9" fill="#ef476f" ${S}/><rect x="152" y="94" width="20" height="38" rx="9" fill="#ef476f" ${S}/>
      <path d="M38,130 C40,152 58,160 76,156" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/><circle cx="80" cy="155" r="7" fill="${INK}"/>`;
  if (x.includes('chefhat'))
    s += `<g transform="rotate(-6 100 40)"><path d="M58,52 C40,46 40,14 62,14 C64,-6 92,-12 100,4 C110,-12 138,-6 138,14 C160,14 160,46 142,52 Z" fill="#fff" ${S}/>
      <rect x="58" y="44" width="84" height="20" rx="5" fill="#fff" ${S}/><path d="M80,30 L82,44 M100,26 L100,44 M120,30 L118,44" stroke="#dee2e6" stroke-width="3"/></g>`;
  if (x.includes('cap'))
    s += `<path d="M42,84 C40,30 160,30 158,84 Z" fill="${l.accent ?? '#3a86ff'}" ${S}/><path d="M96,78 L176,80 C176,92 128,92 96,88 Z" fill="${shade(l.accent ?? '#3a86ff', -0.15)}" ${S}/><circle cx="100" cy="40" r="5" fill="${INK}"/>`;
  if (x.includes('beanie'))
    s += `<path d="M42,90 C38,26 162,26 158,90 Z" fill="${l.accent ?? '#ef476f'}" ${S}/><rect x="38" y="78" width="124" height="20" rx="9" fill="${shade(l.accent ?? '#ef476f', -0.15)}" ${S}/><circle cx="100" cy="26" r="11" fill="#fff" ${S}/>`;
  return s;
}

function floatProps(l: Look): string {
  const x = l.extras ?? [];
  let s = '';
  if (x.includes('lightning'))
    s += `<g class="float"><path d="M172,-8 L152,32 L168,32 L154,70 L190,18 L172,18 L186,-8 Z" fill="#ffd166" ${S}/></g>`;
  if (x.includes('snow'))
    for (const [cx, cy, r, d] of [[170, 10, 10, 0], [26, 30, 8, 1], [178, 70, 7, 2]])
      s += `<g class="float d${d}" stroke="#8ecae6" stroke-width="3.5" stroke-linecap="round"><path d="M${cx - r},${cy} L${cx + r},${cy} M${cx - r / 2},${cy - r * 0.87} L${cx + r / 2},${cy + r * 0.87} M${cx - r / 2},${cy + r * 0.87} L${cx + r / 2},${cy - r * 0.87}"/></g>`;
  if (x.includes('sword'))
    s += `<g class="float" transform="translate(10 4) rotate(35 174 150)"><rect x="168" y="70" width="12" height="78" rx="3" fill="#dee2e6" ${S}/><rect x="156" y="146" width="36" height="9" rx="4" fill="#ffd166" ${S}/><rect x="169" y="155" width="10" height="24" rx="3" fill="#8d5524" ${S}/></g>`;
  if (x.includes('book'))
    s += `<g class="float"><path d="M150,18 L174,10 L174,46 L150,54 Z" fill="#fff" ${S}/><path d="M150,18 L126,10 L126,46 L150,54 Z" fill="#f8f9fa" ${S}/><path d="M156,24 L168,20 M156,32 L168,28 M132,20 L144,24 M132,28 L144,32" stroke="#adb5bd" stroke-width="2.5"/></g>`;
  if (x.includes('sparkles'))
    for (const [cx, cy, r, d] of [[172, 14, 11, 0], [28, 40, 8, 1], [180, 80, 6, 2]])
      s += `<path class="float d${d}" d="M${cx},${cy - r} Q${cx + 2},${cy - 2} ${cx + r},${cy} Q${cx + 2},${cy + 2} ${cx},${cy + r} Q${cx - 2},${cy + 2} ${cx - r},${cy} Q${cx - 2},${cy - 2} ${cx},${cy - r} Z" fill="#ffd166" ${S}/>`;
  if (x.includes('trophy'))
    s += `<g class="float"><path d="M150,4 L184,4 L182,26 C180,38 172,44 167,44 C162,44 154,38 152,26 Z" fill="#ffd166" ${S}/>
      <path d="M152,10 C140,10 140,26 154,28 M182,10 C194,10 194,26 180,28" fill="none" ${S}/>
      <rect x="163" y="44" width="8" height="10" fill="#ffd166" ${S}/><rect x="154" y="54" width="26" height="9" rx="3" fill="#8d5524" ${S}/></g>`;
  if (x.includes('flame'))
    s += `<g class="float"><path d="M168,66 C148,62 144,40 154,26 C156,36 162,38 164,34 C160,20 168,6 180,0 C178,14 196,26 190,48 C188,60 180,66 168,66 Z" fill="#fb5607" ${S}/>
      <path d="M168,60 C160,58 158,48 164,40 C166,46 170,46 172,42 C178,48 180,58 168,60 Z" fill="#ffd166"/></g>`;
  if (x.includes('tulip'))
    s += `<g class="float"><path d="M168,40 C170,54 166,66 160,76" fill="none" stroke="#2a9d8f" stroke-width="5" stroke-linecap="round"/>
      <path d="M166,62 C176,52 186,54 188,58 C182,66 174,66 166,62 Z" fill="#43aa8b" ${S}/>
      <path d="M152,14 L160,24 L168,8 L176,24 L184,14 C186,34 180,44 168,44 C156,44 150,34 152,14 Z" fill="#fb5607" ${S}/></g>`;
  if (x.includes('play'))
    s += `<g class="float"><rect x="142" y="6" width="50" height="36" rx="11" fill="#ef233c" ${S}/><path d="M161,15 L177,24 L161,33 Z" fill="#fff"/></g>`;
  if (x.includes('queen'))
    s += `<g class="float d1" transform="rotate(-28 170 40)"><path d="M156,20 L161,34 L166,16 L170,32 L174,16 L179,34 L184,20 L180,48 L160,48 Z" fill="#fff" ${S}/>
      <rect x="154" y="48" width="32" height="10" rx="4" fill="#fff" ${S}/><circle cx="170" cy="10" r="4" fill="#fff" ${S}/></g>`;
  return s;
}

/** Renders a complete bobblehead as an SVG string. */
export function bobblehead(l: Look, opts: { title?: string; badge?: string } = {}): string {
  const badge = opts.badge
    ? `<g class="badge"><rect x="128" y="196" width="${18 + opts.badge.length * 11}" height="28" rx="8" fill="#ffd166" ${S}/><text x="${137 + opts.badge.length * 5.5}" y="216" text-anchor="middle" font-family="Fredoka, sans-serif" font-weight="700" font-size="17" fill="${INK}">${opts.badge}</text></g>`
    : '';
  return `<svg class="bobble-svg" viewBox="0 -20 200 262" xmlns="http://www.w3.org/2000/svg" role="img"${opts.title ? ` aria-label="${opts.title}"` : ''}>
    ${body(l)}
    <g class="head">${hairBack(l)}${face(l)}${hairFront(l)}${headProps(l)}</g>
    ${floatProps(l)}${badge}
  </svg>`;
}

// ------------------------------------------------------------------ random people

const SKINS = ['#ffe0c7', '#f6d5b8', '#f1c7a5', '#e0ac85', '#c68a5e', '#a0673f', '#7a4b2e'];
const HAIRS = ['#2b1d14', '#111111', '#5a3825', '#8d5524', '#c9a26b', '#e8c872', '#b5452a', '#9aa5b1', '#6c4ab6', '#ef476f'];
const OUTFITS = ['#3a86ff', '#ef476f', '#06d6a0', '#ffd166', '#8338ec', '#fb5607', '#118ab2', '#2b2d42', '#ff70a6', '#43aa8b'];
const STYLES: HairStyle[] = ['short', 'wavy', 'curly', 'messy', 'long', 'bald', 'bun', 'buzz', 'neat', 'swept'];

function rng(seed: string) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

export function randomLook(seed: string): Look {
  const r = rng(seed.toLowerCase());
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const extras: Extra[] = [];
  const prop = r();
  if (prop < 0.18) extras.push('glasses');
  else if (prop < 0.28) extras.push('cap');
  else if (prop < 0.36) extras.push('beanie');
  if (r() < 0.2) extras.push(r() < 0.5 ? 'stubble' : 'beard');
  return {
    skin: pick(SKINS),
    hair: pick(HAIRS),
    hairStyle: pick(STYLES),
    eyes: pick(['dot', 'dot', 'big', 'sleepy'] as Eyes[]),
    iris: pick(['#3a86ff', '#5a3d2b', '#2a9d8f', '#6c757d']),
    brows: pick(['flat', 'raised', 'smug', 'thick'] as Brows[]),
    mouth: pick(['smile', 'grin', 'smirk', 'calm', 'open', 'wobbly'] as Mouth[]),
    outfit: pick(['tshirt', 'hoodie', 'jacket', 'tshirt'] as Outfit[]),
    outfitColor: pick(OUTFITS),
    accent: pick(OUTFITS),
    extras,
  };
}
