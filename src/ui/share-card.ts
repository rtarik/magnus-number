// Renders the result as a PNG "share card", drawn on a canvas so it can be shared
// as a file or downloaded. Uses the page's Fredoka font and the same bobblehead SVGs.
import { playerArt, starArt } from '../art/stars-art';
import type { Hop } from '../engine/types';
import type { Platform, Star } from '../stars';

const INK = '#2b2d42';
const SUN = '#ffd166';
const PINK = '#ef476f';
const MINT = '#06d6a0';
const PAPER = '#fff6e5';
const FONT = 'Fredoka, "Trebuchet MS", sans-serif';

export interface CardData {
  star: Star;
  number: number;
  tierEmoji: string;
  tier: string;
  kicker: string; // "tarik's Magnus Number · Chess.com · blitz"
  hops: Hop[];
  formatEmoji: Record<string, string>;
  siteUrl: string;
  platform: Platform;
}

function svgImage(svg: string): Promise<HTMLImageElement> {
  // Give the SVG an explicit size, otherwise some browsers rasterise it at 300×150.
  const sized = svg.replace('<svg ', '<svg width="400" height="524" ');
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(sized)}`;
  });
}

function fit(ctx: CanvasRenderingContext2D, text: string, max: number): string {
  if (ctx.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > max) t = t.slice(0, -1);
  return `${t}…`;
}

/** A rounded "sticker": ink drop shadow, fill, thick ink outline. */
function sticker(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, fill: string, shadow = 8, line = 6) {
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.roundRect(x + shadow, y + shadow, w, h, r);
  ctx.fill();
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
  ctx.lineWidth = line;
  ctx.strokeStyle = INK;
  ctx.stroke();
}

type Item =
  | { kind: 'node'; img: HTMLImageElement; name: string; rating?: number; you?: boolean; boss?: boolean }
  | { kind: 'arrow'; format: string; when: string };

const NODE_W = 170;
const ARROW_W = 140;

export async function renderShareCard(d: CardData): Promise<Blob> {
  await document.fonts.load(`700 40px Fredoka`).catch(() => {});

  // ---- build the chain items (you → … → boss)
  const items: Item[] = [];
  if (d.hops.length) {
    const first = d.hops[0].winner;
    items.push({ kind: 'node', img: await svgImage(playerArt(first.id, first.title, d.platform)), name: first.name, rating: first.rating, you: true });
    for (let i = 0; i < d.hops.length; i++) {
      const h = d.hops[i];
      const when = new Date(h.at * 1000).toLocaleDateString('en', { year: 'numeric', month: 'short' });
      items.push({ kind: 'arrow', format: `${d.formatEmoji[h.format] ?? ''} ${h.format}`, when });
      if (i === d.hops.length - 1) items.push({ kind: 'node', img: await svgImage(starArt(d.star.id)), name: d.star.short, boss: true });
      else items.push({ kind: 'node', img: await svgImage(playerArt(h.loser.id, h.loser.title, d.platform)), name: h.loser.name, rating: h.loser.rating });
    }
  }

  // ---- wrap the chain into rows that fit the card
  const W = 1200;
  const maxRow = W - 140;
  const rows: Item[][] = [];
  let row: Item[] = [];
  let width = 0;
  for (const it of items) {
    const w = it.kind === 'node' ? NODE_W : ARROW_W;
    // Never end a row on an arrow: if the arrow + next node don't fit, wrap before the arrow.
    const need = it.kind === 'arrow' ? w + NODE_W : w;
    if (row.length && width + need > maxRow) {
      rows.push(row);
      row = [];
      width = 0;
    }
    row.push(it);
    width += w;
  }
  if (row.length) rows.push(row);

  const chainTop = 560;
  const ROW_H = 290;
  const bossOnly = !d.hops.length;
  const H = chainTop + (bossOnly ? 300 : rows.length * ROW_H) + 110;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  // ---- background: checkerboard paper
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(244, 227, 195, 0.8)';
  for (let y = 0; y < H; y += 60) for (let x = (y / 60) % 2 ? 60 : 0; x < W; x += 120) ctx.fillRect(x, y, 60, 60);

  // ---- the card
  sticker(ctx, 30, 30, W - 72, H - 72, 40, '#ffffff', 12, 8);

  // ---- logo stickers
  ctx.font = `700 64px ${FONT}`;
  const left = d.star.short.toUpperCase();
  const lw = ctx.measureText(left).width + 50;
  const rw = ctx.measureText('NUMBER').width + 50;
  const gap = 22;
  const lx = (W - (lw + gap + rw)) / 2;
  for (const [text, x, w, fill, color, rot] of [
    [left, lx, lw, SUN, INK, -0.035],
    ['NUMBER', lx + lw + gap, rw, PINK, '#fff', 0.035],
  ] as const) {
    ctx.save();
    ctx.translate(x + w / 2, 115);
    ctx.rotate(rot);
    sticker(ctx, -w / 2, -45, w, 92, 22, fill, 8, 6);
    ctx.fillStyle = color;
    ctx.fillText(text, 0, 24);
    ctx.restore();
  }

  // ---- sunburst behind the number
  const cx = W / 2;
  const cy = 345;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, 190, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = 'rgba(255, 209, 102, 0.55)';
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, 200, a, a + Math.PI / 18);
    ctx.fill();
  }
  const fade = ctx.createRadialGradient(cx, cy, 60, cx, cy, 190);
  fade.addColorStop(0, 'rgba(255,255,255,0)');
  fade.addColorStop(1, 'rgba(255,255,255,1)');
  ctx.fillStyle = fade;
  ctx.fillRect(cx - 200, cy - 200, 400, 400);
  ctx.restore();

  // ---- kicker
  ctx.font = `500 30px ${FONT}`;
  ctx.fillStyle = 'rgba(43, 45, 66, 0.75)';
  ctx.fillText(fit(ctx, d.kicker, W - 160), W / 2, 228);

  // ---- the number
  ctx.font = `700 210px ${FONT}`;
  ctx.lineJoin = 'round';
  const ny = 420;
  const num = String(d.number);
  ctx.fillStyle = INK;
  ctx.fillText(num, cx + 12, ny + 12);
  ctx.lineWidth = 16;
  ctx.strokeStyle = INK;
  ctx.strokeText(num, cx, ny);
  ctx.fillStyle = SUN;
  ctx.fillText(num, cx, ny);

  // ---- tier pill
  ctx.font = `700 40px ${FONT}`;
  const tierText = `${d.tierEmoji} ${d.tier}`;
  const tw = ctx.measureText(tierText).width + 60;
  sticker(ctx, cx - tw / 2, 448, tw, 68, 18, MINT, 6, 5);
  ctx.fillStyle = INK;
  ctx.fillText(tierText, cx, 497);

  // ---- chain
  if (bossOnly) {
    const img = await svgImage(starArt(d.star.id));
    ctx.drawImage(img, cx - 110, chainTop, 220, 288);
  }
  rows.forEach((r, ri) => {
    const rowW = r.reduce((s, it) => s + (it.kind === 'node' ? NODE_W : ARROW_W), 0);
    let x = (W - rowW) / 2;
    const top = chainTop + ri * ROW_H;
    for (const it of r) {
      if (it.kind === 'node') {
        const mid = x + NODE_W / 2;
        const aw = it.boss ? 170 : 150;
        const ah = aw * 1.31;
        ctx.drawImage(it.img, mid - aw / 2, top + (it.boss ? 0 : 20), aw, ah);
        let ty = top + 238;
        if (it.you) {
          ctx.font = `700 20px ${FONT}`;
          ctx.fillStyle = PINK;
          ctx.fillText('YOU', mid, ty - 2);
          ty += 26;
        }
        ctx.font = `600 24px ${FONT}`;
        ctx.fillStyle = INK;
        ctx.fillText(fit(ctx, it.name, NODE_W - 6), mid, ty);
        if (it.rating) {
          ctx.font = `600 18px ${FONT}`;
          const rt = String(it.rating);
          const pw = ctx.measureText(rt).width + 18;
          ctx.fillStyle = INK;
          ctx.beginPath();
          ctx.roundRect(mid - pw / 2, ty + 8, pw, 26, 9);
          ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.fillText(rt, mid, ty + 28);
        }
        x += NODE_W;
      } else {
        const mid = x + ARROW_W / 2;
        ctx.font = `700 20px ${FONT}`;
        ctx.fillStyle = PINK;
        ctx.fillText('BEAT', mid, top + 108);
        ctx.font = `700 50px ${FONT}`;
        ctx.fillStyle = INK;
        ctx.fillText('➜', mid, top + 156);
        ctx.font = `500 19px ${FONT}`;
        ctx.fillStyle = 'rgba(43, 45, 66, 0.8)';
        ctx.fillText(it.format, mid, top + 186);
        ctx.fillText(it.when, mid, top + 210);
        x += ARROW_W;
      }
    }
  });

  // ---- footer: where to find yours
  ctx.font = `600 30px ${FONT}`;
  ctx.fillStyle = INK;
  ctx.fillText(`♞ Find yours at ${d.siteUrl.replace(/^https?:\/\//, '').replace(/\/$/, '')}`, cx, H - 82);

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not render image'))), 'image/png'));
}
