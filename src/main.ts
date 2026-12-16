import './style.css';
import { playerArt, starArt } from './art/stars-art';
import { otbManifest } from './engine/otb';
import { OTB_FORMATS, type OtbManifest } from './engine/otb-types';
import { findNumber } from './engine/search';
import type { Hop, PlayerRef, SearchResult } from './engine/types';
import { FORMATS, GROUPS, onPlatform, PLATFORM_LABEL, STARS, type FormatChoice, type Platform, type Star } from './stars';
import { burstConfetti, spinNumber } from './ui/effects';
import { renderShareCard } from './ui/share-card';

/** The site's root address, without the search query: what we invite people to visit. */
const SITE_URL = new URL('.', location.href).href;

// ------------------------------------------------------------------ state

const params = new URLSearchParams(location.search);
const state = {
  star: STARS.find((s) => s.id === params.get('star')) ?? STARS.find((s) => s.id === 'magnus')!,
  platform: ((['lichess', 'chesscom', 'otb'] as const).find((p) => p === params.get('platform')) ?? 'lichess') as Platform,
  format: (FORMATS.find((f) => f.id === params.get('format'))?.id ?? 'all') as FormatChoice,
  username: params.get('user') ?? '',
  running: null as AbortController | null,
};
if (!onPlatform(state.star, state.platform)) state.platform = availableOn(state.star)[0];

let otbStats: OtbManifest | null = null;

function availableOn(star: Star): Platform[] {
  return (['lichess', 'chesscom', 'otb'] as const).filter((p) => onPlatform(star, p));
}
/** "on Lichess" / "over the board" */
const where = (p: Platform) => (p === 'otb' ? 'over the board' : `on ${PLATFORM_LABEL[p]}`);
const TWIC_LINK = '<a href="https://theweekinchess.com/" target="_blank" rel="noopener">The Week in Chess</a>';

const $ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector(sel) as T;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// ------------------------------------------------------------------ layout

$('#app').innerHTML = `
  <header class="masthead">
    <div class="logo"><span class="logo-star" id="logo-star">MAGNUS</span><span class="logo-num">NUMBER</span></div>
    <p class="sub">How many wins away are you from a chess legend?</p>
  </header>

  <main>
    <section class="stage">
      <div class="boss">
        <div class="bubble" id="bubble"></div>
        <div class="boss-art bobble" id="boss-art"></div>
        <div class="boss-plate"><strong id="boss-name"></strong><span id="boss-nick"></span></div>
        <div class="plays" id="boss-plays"></div>
      </div>

      <form class="panel" id="quest" autocomplete="off">
        <h2><span class="step">1</span> Choose your boss</h2>
        <div class="roster" id="roster"></div>

        <h2><span class="step">2</span> Pick your arena</h2>
        <div class="tabs" id="platforms">
          <button type="button" data-platform="lichess"><i class="dot lichess"></i>Lichess</button>
          <button type="button" data-platform="chesscom"><i class="dot chesscom"></i>Chess.com</button>
          <button type="button" data-platform="otb"><i class="dot otb"></i>Over the board</button>
        </div>

        <h2><span class="step">3</span> Time control</h2>
        <div class="chips" id="formats"></div>

        <h2><span class="step">4</span> Who are you?</h2>
        <div class="go-row">
          <input id="username" name="username" placeholder="your username" spellcheck="false" autocapitalize="off" required />
          <button class="go" type="submit">Find my number <span aria-hidden="true">→</span></button>
        </div>
        <p class="hint" id="hint"></p>
      </form>
    </section>

    <section class="quest hidden" id="quest-view" aria-live="polite">
      <div class="quest-head">
        <h2>🔭 Scouting your path to <span id="q-star"></span>…</h2>
        <button type="button" class="ghost" id="cancel">Cancel</button>
      </div>
      <div class="ladder" id="ladder"></div>
      <p class="ticker" id="ticker">Warming up the scouts…</p>
    </section>

    <section class="result hidden" id="result" aria-live="polite"></section>

    <section class="how">
      <h2>How does it work?</h2>
      <div class="how-grid">
        <div class="how-card"><div class="big">0</div><p><b>The boss</b> has number 0.</p></div>
        <div class="how-card"><div class="big">1</div><p>You <b>beat the boss</b>. Legendary.</p></div>
        <div class="how-card"><div class="big">2</div><p>You beat someone <b>who beat the boss</b>.</p></div>
        <div class="how-card"><div class="big">n</div><p>…and so on: the shortest chain of wins wins.</p></div>
      </div>
      <p class="fine">
        A scheduled job keeps a list of everyone who has ever beaten each boss online. When you search, your browser climbs
        from <i>your</i> best wins to <i>their</i> best wins until it reaches someone on that list. Every link in the chain is a real
        game you can click. The climb follows the strongest wins, so it finds a short chain fast, though a shorter one may still exist.
      </p>
      <p class="fine">
        <b>Over the board</b>, enter your FIDE ID. The chains come from every decisive game published in ${TWIC_LINK} since 2012:
        thousands of international events every week, compiled by Mark Crowther. Those chains are exact: the shortest possible within
        that archive. Club and local events TWIC doesn't cover won't count.
      </p>
    </section>
  </main>

  <footer>
    <p>Fan-made for fun. Not affiliated with Lichess, Chess.com, FIDE or any player. Caricatures are illustrations, not likenesses.</p>
    <p>Over-the-board results from ${TWIC_LINK} by Mark Crowther, used with thanks.</p>
    <p id="freshness"></p>
  </footer>
`;

// Floating chess pieces in the background
$('.pieces').innerHTML = Array.from({ length: 14 }, (_, i) => {
  const glyph = '♚♛♜♝♞♟'[i % 6];
  return `<span style="left:${(i * 37) % 100}%;animation-delay:-${(i * 2.3) % 20}s;animation-duration:${18 + (i % 5) * 4}s;font-size:${28 + (i % 4) * 14}px">${glyph}</span>`;
}).join('');

// ------------------------------------------------------------------ rendering

function renderBoss() {
  const s = state.star;
  $('#logo-star').textContent = s.short.toUpperCase();
  $('#logo-star').classList.remove('flip');
  void $('#logo-star').offsetWidth;
  $('#logo-star').classList.add('flip');
  document.title = `What's your ${s.short} Number?`;
  $('#boss-art').innerHTML = starArt(s.id);
  $('#boss-art').style.setProperty('--accent', s.accent);
  $('#boss-name').textContent = s.name;
  $('#boss-nick').textContent = s.nickname;
  $('#boss-plays').innerHTML =
    '<span class="plays-label">Plays on</span>' +
    availableOn(s).map((p) => `<span class="pill ${p}">${PLATFORM_LABEL[p]}</span>`).join('');
  const bubble = $('#bubble');
  bubble.textContent = s.tagline;
  bubble.classList.remove('pop');
  void bubble.offsetWidth;
  bubble.classList.add('pop');
}

function renderRoster() {
  $('#roster').innerHTML = GROUPS.map(
    (g) =>
      `<div class="roster-label">${g.label}</div>` +
      STARS.filter((s) => s.group === g.id)
        .map((s) => {
          const on = availableOn(s);
          return `<button type="button" class="card ${s.id === state.star.id ? 'active' : ''}" data-star="${s.id}" style="--accent:${s.accent}" title="${esc(s.name)}: ${on.map((p) => PLATFORM_LABEL[p]).join(', ')}">
      <div class="card-art">${starArt(s.id)}</div>
      <span class="card-name">${esc(s.short)}</span>
    </button>`;
        })
        .join(''),
  ).join('');
}

function renderControls() {
  document.querySelectorAll<HTMLButtonElement>('#platforms [data-platform]').forEach((b) => {
    b.classList.toggle('active', b.dataset.platform === state.platform);
    const p = b.dataset.platform as Platform;
    b.disabled = !onPlatform(state.star, p);
    b.title = b.disabled ? `${state.star.short} ${p === 'otb' ? 'has no over-the-board games in the archive' : `doesn't play on ${PLATFORM_LABEL[p]}`}` : '';
  });
  const fmts = FORMATS.filter((f) => f.platforms.includes(state.platform));
  // Over the board, a boss nobody has beaten in a time control (Kasparov in classical) can't be reached.
  const unbeaten = (f: FormatChoice) => {
    const c = state.platform === 'otb' && otbStats?.stars[state.star.id]?.conquerors;
    return !!c && c[OTB_FORMATS.indexOf(f as (typeof OTB_FORMATS)[number])] === 0;
  };
  if (!fmts.some((f) => f.id === state.format) || unbeaten(state.format)) state.format = 'all';
  $('#formats').innerHTML = fmts
    .map((f) => {
      const off = unbeaten(f.id);
      return `<button type="button" class="chip ${f.id === state.format ? 'active' : ''}" data-format="${f.id}"${off ? ` disabled title="Nobody has beaten ${esc(state.star.short)} in ${f.label.toLowerCase()} in TWIC's archive"` : ''}><span>${f.emoji}</span>${f.label}</button>`;
    })
    .join('');
  const input = $<HTMLInputElement>('#username');
  if (state.platform === 'otb') {
    input.placeholder = 'your FIDE ID, e.g. 1503014';
    input.inputMode = 'numeric';
    $('#hint').innerHTML = `${esc(state.star.short)}'s FIDE ID is <b>${state.star.fide}</b>. Don't know yours? <a href="https://ratings.fide.com/" target="_blank" rel="noopener">Look it up on FIDE</a>.`;
  } else {
    input.placeholder = `your ${PLATFORM_LABEL[state.platform]} username`;
    input.inputMode = 'text';
    const handles = state.star.handles[state.platform] ?? [];
    $('#hint').innerHTML = `${esc(state.star.short)} plays as ${handles.map((h) => `<b>${esc(h)}</b>`).join(', ')} on ${PLATFORM_LABEL[state.platform]}.`;
  }
}

function renderAll() {
  renderBoss();
  renderRoster();
  renderControls();
}

// ------------------------------------------------------------------ events

$('#roster').addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-star]');
  if (!btn) return;
  state.star = STARS.find((s) => s.id === btn.dataset.star)!;
  if (!onPlatform(state.star, state.platform)) state.platform = availableOn(state.star)[0];
  renderAll();
});

$('#platforms').addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-platform]');
  if (!btn || btn.disabled) return;
  state.platform = btn.dataset.platform as Platform;
  renderRoster();
  renderControls();
});

$('#formats').addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-format]');
  if (!btn || btn.disabled) return;
  state.format = btn.dataset.format as FormatChoice;
  renderControls();
});

$('#quest').addEventListener('submit', (e) => {
  e.preventDefault();
  const input = $<HTMLInputElement>('#username');
  const name = input.value.trim();
  if (!name) return;
  if (state.platform === 'otb' && !/^\d{3,10}$/.test(name)) {
    $('#hint').innerHTML = '🏛️ A FIDE ID is a number, like <b>1503014</b>. <a href="https://ratings.fide.com/" target="_blank" rel="noopener">Find yours on FIDE</a>.';
    input.classList.add('shake');
    setTimeout(() => input.classList.remove('shake'), 600);
    return;
  }
  state.username = name;
  run();
});

$('#cancel').addEventListener('click', () => state.running?.abort());

// ------------------------------------------------------------------ the quest

const FORMAT_EMOJI = Object.fromEntries(FORMATS.map((f) => [f.id, f.emoji]));

/** What one search was asked: its result must use these, not whatever is selected by the time it ends. */
interface Query {
  star: Star;
  platform: Platform;
  format: FormatChoice;
  username: string;
}

function personChip(p: PlayerRef, platform: Platform, extra = '') {
  return `<div class="person ${extra}">
    <div class="person-art bobble">${playerArt(p.id, p.title, platform)}</div>
    <div class="person-name">${esc(p.name)}</div>
    ${p.rating ? `<div class="person-rating">${p.rating}</div>` : ''}
  </div>`;
}

async function run() {
  state.running?.abort();
  const ctrl = new AbortController();
  state.running = ctrl;
  const q: Query = { star: state.star, platform: state.platform, format: state.format, username: state.username };
  const { star, platform, format, username } = q;

  const url = new URL(location.href);
  url.search = new URLSearchParams({ star: star.id, platform, format, user: username }).toString();
  history.replaceState(null, '', url);

  $('#result').classList.add('hidden');
  const view = $('#quest-view');
  view.classList.remove('hidden');
  $('#q-star').textContent = star.short;
  const ladder = $('#ladder');
  ladder.innerHTML = '';
  const ticker = $('#ticker');
  view.scrollIntoView({ behavior: 'smooth', block: 'center' });

  const shown = new Set<string>();
  let result: SearchResult;
  try {
    result = await findNumber({
      platform,
      star,
      format,
      username,
      signal: ctrl.signal,
      emit(ev) {
        if (ev.type === 'status') ticker.textContent = ev.text;
        if (ev.type === 'waiting') ticker.textContent = `⏳ The ${PLATFORM_LABEL[platform]} servers asked us to slow down. Waiting ${ev.seconds}s…`;
        if (ev.type === 'scout') {
          ticker.innerHTML =
            platform === 'otb'
              ? `🏛️ Following the chain through <b>${esc(ev.player.name)}</b>…`
              : `🔭 Level ${ev.depth}: scouting <b>${esc(ev.player.name)}</b>${ev.player.rating ? ` (${ev.player.rating})` : ''}'s best wins…`;
          if (!shown.has(ev.player.id)) {
            shown.add(ev.player.id);
            const el = document.createElement('div');
            el.className = 'ladder-step';
            el.innerHTML = personChip(ev.player, platform);
            ladder.appendChild(el);
            if (ladder.children.length > 12) ladder.firstElementChild?.remove();
          }
        }
      },
    });
  } catch (err) {
    view.classList.add('hidden');
    if ((err as Error).name === 'AbortError' || state.running !== ctrl) return;
    state.running = null;
    console.error(err);
    showResult(q, { number: null, hops: [], outcome: 'not-found', explored: 0 }, String((err as Error).message ?? err));
    return;
  }
  if (state.running !== ctrl) return;
  state.running = null;
  view.classList.add('hidden');
  showResult(q, result);
}

const TIERS: [string, string][] = [
  ['👑', 'You ARE the boss'],
  ['🗡️', 'Giant Slayer'],
  ['⚔️', 'Slayer of Slayers'],
  ['🥉', 'Three Degrees of Greatness'],
  ['🎯', 'Within Striking Distance'],
  ['🚀', 'Rising Contender'],
  ['🔭', 'Long-Range Challenger'],
];

function hopArrow(h: Hop) {
  const when = new Date(h.at * 1000).toLocaleDateString(undefined, { year: 'numeric', month: 'short' });
  const inner = `<span class="hop-verb">beat</span>
    <span class="hop-arrow">➜</span>
    <span class="hop-meta">${FORMAT_EMOJI[h.format] ?? ''} ${h.format} · ${when}${h.url ? ' ↗' : ''}</span>
    ${h.event ? `<span class="hop-event">${esc(h.event)}</span>` : ''}`;
  // Over the board there's no page per game: show where it was played, credit TWIC on hover.
  if (!h.url) return `<div class="hop static" title="${esc(h.event ?? '')}${h.issue ? ` · reported in The Week in Chess #${h.issue}` : ''}">${inner}</div>`;
  return `<a class="hop" href="${esc(h.url)}" target="_blank" rel="noopener" title="Open the game">${inner}</a>`;
}

function showResult(q: Query, r: SearchResult, error?: string) {
  const { star, platform, format, username } = q;
  const box = $('#result');
  box.classList.remove('hidden');
  const fmtLabel = FORMATS.find((f) => f.id === format)!.label.toLowerCase();
  const fmtText = format === 'all' ? 'any time control' : fmtLabel;

  if (r.outcome === 'no-user') {
    box.innerHTML = `<div class="sad"><div class="sad-art bobble">${starArt(star.id)}</div>
      <div><h2>Who?</h2><p>${
        platform === 'otb'
          ? `FIDE ID <b>${esc(username)}</b> doesn't appear in any decisive game in ${TWIC_LINK} since 2012. TWIC covers international and stronger events, so many club and local tournaments aren't in it. Check the number, or try your online account.`
          : `We couldn't find <b>${esc(username)}</b> on ${PLATFORM_LABEL[platform]}. Check the spelling and try again.`
      }</p></div></div>`;
    $<HTMLInputElement>('#username').classList.add('shake');
    setTimeout(() => $('#username').classList.remove('shake'), 600);
    box.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }

  const missing = r.indexMissing
    ? `<p class="warn">⚠️ ${esc(star.short)}'s hall of conquerors on ${PLATFORM_LABEL[platform]} isn't built yet, so the scouts could only use recent games. The result may be wrong. Try again after the next data refresh.</p>`
    : '';

  if (r.number === null) {
    const msg =
      error ??
      (r.outcome === 'no-wins'
        ? `<b>${esc(r.user?.name ?? username)}</b> has no recorded wins in ${fmtText} yet. Win a game and come back!`
        : platform === 'otb'
          ? `No chain of wins in TWIC's archive leads from <b>${esc(r.user?.name ?? username)}</b> to ${esc(star.short)} in ${fmtText}. Try <b>Any</b> time control, or another boss.`
          : `Our scouts climbed through ${r.explored} players and still couldn't reach ${esc(star.short)}. Try <b>Any</b> time control, or another boss.`);
    box.innerHTML = `<div class="sad"><div class="sad-art bobble">${starArt(star.id)}</div>
      <div><div class="number inf">∞</div><h2>${r.outcome === 'no-wins' ? 'The Pacifist' : 'Lost in the clouds'}</h2><p>${msg}</p></div></div>${missing}`;
    box.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }

  const n = r.number;
  const [emoji, tier] = TIERS[Math.min(n, TIERS.length - 1)];
  const chainHtml = r.hops.length
    ? `<div class="chain">${personChip(r.hops[0].winner, platform, 'you')}${r.hops
        .map((h, i) =>
          hopArrow(h) +
          (i === r.hops.length - 1
            ? `<div class="person boss-end"><div class="person-art bobble dizzy">${starArt(star.id)}</div><div class="person-name">${esc(star.short)}</div></div>`
            : personChip(h.loser, platform)),
        )
        .join('')}</div>`
    : '';

  box.innerHTML = `
    <div class="result-head">
      <p class="kicker">${esc(r.user?.name ?? username)}'s ${esc(star.short)} Number · ${PLATFORM_LABEL[platform]} · ${fmtText}</p>
      <div class="burst"><div class="number" id="big-number">?</div></div>
      <div class="tier"><span>${emoji}</span> ${tier}</div>
    </div>
    ${chainHtml}
    <div class="actions">
      <button type="button" class="go" id="share">Share my number 📣</button>
      <button type="button" class="ghost" id="save">Save image 🖼️</button>
      <button type="button" class="ghost" id="again">Try another boss</button>
    </div>
    ${missing}
    <p class="fine">${
      platform === 'otb'
        ? `${n > 1 ? `This is the shortest chain in the archive. ` : ''}Over-the-board results from ${TWIC_LINK} by Mark Crowther.`
        : `${n > 1 ? 'This is the shortest chain our scouts found. A shorter one may exist! ' : ''}Click any “beat” to see the game.`
    }</p>
  `;
  box.scrollIntoView({ behavior: 'smooth', block: 'center' });
  spinNumber($('#big-number'), n).then(() => burstConfetti(n <= 2 ? 160 : 90));

  // Render the image card straight away, so the share sheet opens instantly on click
  // (Safari only allows sharing very shortly after the tap).
  const kicker = `${r.user?.name ?? username}'s ${star.short} Number · ${PLATFORM_LABEL[platform]} · ${fmtText}`;
  const card = renderShareCard({ star, number: n, tierEmoji: emoji, tier, kicker, hops: r.hops, formatEmoji: FORMAT_EMOJI, siteUrl: SITE_URL, platform })
    .then((blob) => new File([blob], `my-${star.id}-number.png`, { type: 'image/png' }));
  card.catch((e) => console.error('Share card failed', e));

  const chain = r.hops.length ? [r.hops[0].winner.name, ...r.hops.map((h, i) => (i === r.hops.length - 1 ? star.short : h.loser.name))].join(' → ') : '';
  const text = `My ${star.short} Number is ${n} ${where(platform)} (${fmtText}) ${emoji}\n${chain}\nFind yours: ${SITE_URL}`;

  const download = async () => {
    const file = await card;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };

  $('#share').addEventListener('click', async () => {
    const btn = $('#share');
    try {
      const file = await card;
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text });
        return;
      }
    } catch (e) {
      if ((e as Error).name === 'AbortError') return; // closed the share sheet
    }
    // No file sharing here (most desktop browsers): save the image and copy the text instead.
    await download().catch(() => {});
    await navigator.clipboard.writeText(text).catch(() => {});
    btn.textContent = 'Image saved · text copied ✅';
  });
  $('#save').addEventListener('click', () => download());
  $('#again').addEventListener('click', () => $('.stage').scrollIntoView({ behavior: 'smooth' }));
}

// ------------------------------------------------------------------ boot

renderAll();
$<HTMLInputElement>('#username').value = state.username;

fetch(`${import.meta.env.BASE_URL}data/manifest.json`)
  .then((r) => (r.ok ? r.json() : null))
  .then((m) => {
    if (!m) return;
    const dates = Object.values(m).flatMap((p) => Object.values(p as Record<string, { updatedAt: string }>).map((x) => x.updatedAt));
    const latest = dates.sort().pop();
    if (latest) $('#freshness').prepend(`Hall of conquerors last refreshed ${new Date(latest).toLocaleDateString()}. `);
  })
  .catch(() => {});
otbManifest().then((m) => {
  otbStats = m;
  if (m && state.platform === 'otb') renderControls();
  if (m) $('#freshness').append(`Over-the-board archive: TWIC ${m.issues[0]}–${m.issues[1]}, ${m.games.toLocaleString()} decisive games.`);
});

if (state.username && params.get('user')) run();

export type { Star };
