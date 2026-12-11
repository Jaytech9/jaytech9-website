// Festive season mode, switched on and off in CRM → Festive seasons (no rebuild needed).
// On every page: asks /api/season what is showing, then adds
//   1. a greeting ribbon above the header (greeting, line, % off badge, code, button, close),
//   2. a small decoration on the logo, Google-Doodle style (Santa hat, heart, Ghana star…),
//   3. a short, light falling effect (snow, confetti, hearts…) that fades out after a few seconds.
// Visitors who close the ribbon don't see it again for that season. Reduced-motion users get no animation.
// Palette and decoration ids must match crm/src/lib/seasons.ts.

type Season = {
  id: string; preset: string; greeting: string; message: string | null; discount: number | null; promo_code: string | null;
  cta_label: string | null; cta_url: string | null; effect: string; palette: string; ends_on: string | null;
};

const CACHE = 'jt9-season';
const HIDE = 'jt9-season-hidden';
const store = {
  get: (k: string, s: Storage) => { try { return s.getItem(k); } catch { return null; } },
  set: (k: string, v: string, s: Storage) => { try { s.setItem(k, v); } catch { /* private mode */ } },
};

// Small pictures drawn in a 24×24 box. The logo wears one; the ribbon starts with one.
const DECOR: Record<string, string> = {
  christmas: '<path d="M3.5 17C4 9.5 8.5 3.5 15 3c2.3-.2 4 1.2 4.6 3.2L17.6 8.4C19.2 10.7 20 13.6 20.2 17z" fill="#d62828"/><circle cx="19.6" cy="5.4" r="2.4" fill="#fff"/><rect x="2" y="15.4" width="19.5" height="5.2" rx="2.6" fill="#fff"/>',
  'new-year': '<path d="M12 1l2.4 7.6L22 11l-7.6 2.4L12 21l-2.4-7.6L2 11l7.6-2.4z" fill="#ffd166"/><circle cx="20" cy="3" r="1.6" fill="#fff"/><circle cx="4" cy="20" r="1.3" fill="#fff"/>',
  valentine: '<path d="M12 21s-8-5-9.8-10C1 7.3 3.4 4 7 4c2.1 0 3.8 1.2 5 3 1.2-1.8 2.9-3 5-3 3.6 0 6 3.3 4.8 7-1.8 5-9.8 10-9.8 10z" fill="#ff4d7d"/>',
  independence: '<path d="M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.2l-6.1 3.4 1.4-6.8L2.2 9.1l6.9-.8z" fill="#111"/>',
  easter: '<g fill="#ffb4d0"><circle cx="12" cy="6" r="4"/><circle cx="18" cy="12" r="4"/><circle cx="12" cy="18" r="4"/><circle cx="6" cy="12" r="4"/></g><circle cx="12" cy="12" r="3.2" fill="#ffd166"/>',
  eid: '<path d="M15 3a9 9 0 1 0 6 15.5A7.5 7.5 0 1 1 15 3z" fill="#e9c46a"/><path d="M19 6l.8 1.8 1.9.2-1.4 1.3.4 1.9-1.7-1-1.7 1 .4-1.9-1.4-1.3 1.9-.2z" fill="#fff"/>',
  'farmers-day': '<path d="M20 3C9 3 4 9 4 15c0 2 .6 4 1.6 5.4C7 14 11 10 16 8c-4 3-7 7-8.6 12.8.8.1 1.6.2 2.6.2 7 0 10-7 10-18z" fill="#57b33b"/>',
  'black-friday': '<path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z" fill="#ffcc00"/><circle cx="7.5" cy="7.5" r="1.8" fill="#111"/>',
  custom: '<path d="M12 1l2.4 7.6L22 11l-7.6 2.4L12 21l-2.4-7.6L2 11l7.6-2.4z" fill="#9be870"/>',
};

// Extra artwork on the ribbon's edges, per palette (left, right). Drawn in a 60-unit-high box.
const PINE = (x: number, y: number, a: number, len: number) => {
  let s = `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M0 0 L${len} 0" stroke="#5b3a1e" stroke-width="1.6"/>`;
  for (let i = 4; i < len; i += 3.2) {
    const l = 9 - (i / len) * 4;
    s += `<path d="M${i} 0 l${l * 0.55} -${l}M${i} 0 l${l * 0.55} ${l}" stroke="${i % 2 ? '#1f6b3a' : '#2e8b4a'}" stroke-width="1.4" stroke-linecap="round"/>`;
  }
  return s + '</g>';
};
const STAR = (x: number, y: number, r: number) =>
  `<path transform="translate(${x} ${y}) scale(${r / 10})" d="M0-10 2.9-3.1 10-3.1 4.3 1.2 6.5 8.1 0 3.8-6.5 8.1-4.3 1.2-10-3.1-2.9-3.1Z" fill="url(#sg)"/>`;
const GOLD = '<defs><linearGradient id="sg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff1b8"/><stop offset=".5" stop-color="#f2c14e"/><stop offset="1" stop-color="#b9821a"/></linearGradient><radialGradient id="bg" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff6d0"/><stop offset=".5" stop-color="#e8b33c"/><stop offset="1" stop-color="#9c6a10"/></radialGradient><linearGradient id="curl" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffffff"/><stop offset=".7" stop-color="#e9e9e9"/><stop offset="1" stop-color="#bdbdbd"/></linearGradient></defs>';
const EDGE_ART: Record<string, [string, string]> = {
  christmas: [
    `<svg viewBox="0 0 150 60" preserveAspectRatio="xMinYMid meet">${GOLD}` +
      `<path d="M0 0H122C112 14 128 30 116 44 110 51 112 56 114 60H0Z" fill="#c8161f"/>` +
      `<path d="M122 0C112 14 128 30 116 44 110 51 112 56 114 60H98C104 52 100 46 104 40 114 26 100 14 110 0Z" fill="url(#curl)"/>` +
      `<path d="M110 0C100 14 114 26 104 40 100 46 104 52 98 60" fill="none" stroke="#00000022" stroke-width="2"/>` +
      `<g transform="translate(30 44)"><path d="M0 0c6-8 16-8 20-2-6 0-8 4-10 8C6 2 4 2 0 0z" fill="#2e8b4a"/><path d="M0 0c-6-8-16-8-20-2 6 0 8 4 10 8C-6 2-4 2 0 0z" fill="#1f6b3a"/><circle cx="-2" cy="-4" r="3.4" fill="#ff3b3b"/><circle cx="3.5" cy="-5" r="3.4" fill="#e11d2a"/><circle cx="1" cy="0" r="3.4" fill="#ff5252"/></g></svg>`,
    `<svg viewBox="0 0 170 60" preserveAspectRatio="xMaxYMid meet">${GOLD}` +
      PINE(172, 8, 160, 60) + PINE(176, 40, 195, 70) + PINE(170, 58, 215, 40) +
      `<circle cx="118" cy="36" r="9" fill="url(#bg)"/><rect x="115.5" y="24" width="5" height="4" rx="1" fill="#c9a23a"/>` +
      STAR(86, 18, 8) + STAR(70, 44, 5) + STAR(140, 52, 6) +
      `<circle cx="100" cy="50" r="2" fill="#fff"/><circle cx="60" cy="14" r="1.6" fill="#fff"/></svg>`,
  ],
};

// Colours of the falling pieces for each effect.
const FX: Record<string, { colors: string[]; shape: 'dot' | 'rect' | 'heart' | 'star' | 'petal' }> = {
  snow: { colors: ['#ffffff', '#eaf6ff', '#d9ecfa'], shape: 'dot' },
  confetti: { colors: ['#ffd166', '#ef476f', '#06d6a0', '#118ab2', '#9be870'], shape: 'rect' },
  hearts: { colors: ['#ff4d7d', '#ff8fab', '#ffc2d1'], shape: 'heart' },
  stars: { colors: ['#ffd166', '#fcd116', '#ffffff'], shape: 'star' },
  petals: { colors: ['#ffb4d0', '#ffd6a5', '#cdb4db', '#ffffff'], shape: 'petal' },
  leaves: { colors: ['#57b33b', '#8bc34a', '#f2d16b', '#2d6a1f'], shape: 'petal' },
};

function svg(inner: string, size = 22) {
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true" focusable="false">${inner}</svg>`;
}
function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}
const safeUrl = (u: string | null) => (u && (/^\/[^/]/.test(u) || /^https:\/\//.test(u)) ? u : null);

function ribbon(s: Season) {
  const el = document.createElement('aside');
  el.className = 'season';
  el.dataset.palette = s.palette;
  el.setAttribute('aria-label', "Season's greetings");
  const url = safeUrl(s.cta_url);
  const art = EDGE_ART[s.palette];
  if (art) el.classList.add('season--art');
  el.innerHTML =
    (art ? `<span class="season__art season__art--l" aria-hidden="true">${art[0]}</span><span class="season__art season__art--r" aria-hidden="true">${art[1]}</span>` : '') +
    `<div class="season__in">` +
    `<span class="season__icon">${svg(DECOR[s.preset] ?? DECOR.custom, 26)}</span>` +
    `<p class="season__text"><strong>${esc(s.greeting)}</strong>${s.message ? `<span class="season__msg">${esc(s.message)}</span>` : ''}</p>` +
    (s.discount ? `<span class="season__badge">${s.discount}% OFF</span>` : '') +
    (s.promo_code ? `<span class="season__code">Code <b>${esc(s.promo_code)}</b></span>` : '') +
    (url ? `<a class="season__cta" href="${esc(url)}">${esc(s.cta_label || 'See offers')}<span aria-hidden="true"> →</span></a>` : '') +
    `<button type="button" class="season__x" aria-label="Close the season's greetings">${svg('<path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>', 16)}</button>` +
    `</div>`;
  el.querySelector('.season__x')!.addEventListener('click', () => {
    store.set(HIDE, s.id, localStorage);
    el.classList.add('is-leaving');
    setTimeout(() => el.remove(), 220);
    stopFx?.();
  });
  return el;
}

function decorateLogo(s: Season) {
  const seal = document.querySelector<HTMLElement>('.site-header .brand__seal, .brand__seal');
  if (!seal || seal.querySelector('.season-decor')) return;
  const d = document.createElement('span');
  d.className = `season-decor season-decor--${s.preset}`;
  d.innerHTML = svg(DECOR[s.preset] ?? DECOR.custom, 18);
  seal.append(d);
}

let stopFx: (() => void) | undefined;
function fall(effect: string, seconds: number) {
  const fx = FX[effect];
  if (!fx || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = document.createElement('canvas');
  c.className = 'season-fx';
  c.setAttribute('aria-hidden', 'true');
  document.body.append(c);
  const ctx = c.getContext('2d')!;
  const dpr = Math.min(2, devicePixelRatio || 1);
  let w = 0, h = 0;
  const size = () => { w = innerWidth; h = innerHeight; c.width = w * dpr; c.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
  size();
  addEventListener('resize', size);
  const n = Math.round(Math.min(46, Math.max(16, w / 32)));
  const rnd = (a: number, b: number) => a + Math.random() * (b - a);
  const bits = Array.from({ length: n }, () => ({
    x: rnd(0, w), y: rnd(-h, 0), r: rnd(3, 7), vy: rnd(0.6, 1.6), vx: rnd(-0.4, 0.4),
    a: rnd(0, Math.PI * 2), va: rnd(-0.04, 0.04), sway: rnd(0, Math.PI * 2), col: fx.colors[Math.floor(rnd(0, fx.colors.length))],
  }));
  const heart = (r: number) => { ctx.beginPath(); ctx.moveTo(0, r * 0.35); ctx.bezierCurveTo(-r * 1.2, -r * 0.5, -r * 0.4, -r * 1.2, 0, -r * 0.45); ctx.bezierCurveTo(r * 0.4, -r * 1.2, r * 1.2, -r * 0.5, 0, r * 0.35); ctx.fill(); };
  const star = (r: number) => { ctx.beginPath(); for (let i = 0; i < 10; i++) { const rr = i % 2 ? r * 0.45 : r; const t = (i * Math.PI) / 5 - Math.PI / 2; ctx.lineTo(Math.cos(t) * rr, Math.sin(t) * rr); } ctx.closePath(); ctx.fill(); };
  const start = performance.now();
  let raf = 0, alive = true;
  const frame = (now: number) => {
    if (!alive) return;
    const t = (now - start) / 1000;
    const fade = t > seconds ? Math.max(0, 1 - (t - seconds) / 2) : 1;
    ctx.clearRect(0, 0, w, h);
    ctx.globalAlpha = 0.9 * fade;
    for (const b of bits) {
      b.y += b.vy; b.sway += 0.02; b.x += b.vx + Math.sin(b.sway) * 0.35; b.a += b.va;
      if (b.y > h + 10 && t < seconds) { b.y = -10; b.x = rnd(0, w); }
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.a); ctx.fillStyle = b.col;
      if (fx.shape === 'dot') { ctx.beginPath(); ctx.arc(0, 0, b.r * 0.6, 0, Math.PI * 2); ctx.fill(); }
      else if (fx.shape === 'rect') ctx.fillRect(-b.r / 2, -b.r / 4, b.r, b.r / 2);
      else if (fx.shape === 'heart') heart(b.r);
      else if (fx.shape === 'star') star(b.r);
      else { ctx.beginPath(); ctx.ellipse(0, 0, b.r, b.r * 0.45, 0, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    }
    if (fade > 0) raf = requestAnimationFrame(frame); else stopFx?.();
  };
  raf = requestAnimationFrame(frame);
  const onHide = () => { if (document.hidden) stopFx?.(); };
  document.addEventListener('visibilitychange', onHide);
  stopFx = () => { alive = false; cancelAnimationFrame(raf); removeEventListener('resize', size); document.removeEventListener('visibilitychange', onHide); c.remove(); stopFx = undefined; };
}

function show(s: Season, firstVisit: boolean) {
  document.documentElement.dataset.season = s.preset;
  decorateLogo(s);
  if (store.get(HIDE, localStorage) === s.id) return; // closed by this visitor
  if (!document.querySelector('.season')) document.body.prepend(ribbon(s));
  if (s.effect !== 'none') fall(s.effect, firstVisit ? 9 : 4);
}

function clear() {
  delete document.documentElement.dataset.season;
  document.querySelectorAll('.season, .season-decor, .season-fx').forEach((e) => e.remove());
  stopFx?.();
}

async function run() {
  // Show the last known season straight away (no flicker between pages), then check for changes.
  const cached = store.get(CACHE, sessionStorage);
  let shown: Season | null = null;
  if (cached) {
    try { const c = JSON.parse(cached) as { at: number; season: Season | null }; shown = c.season; if (shown) show(shown, false); } catch { /* ignore */ }
  }
  try {
    const res = await fetch('/api/season', { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return;
    const { season } = (await res.json()) as { season: Season | null };
    store.set(CACHE, JSON.stringify({ at: Date.now(), season }), sessionStorage);
    if (JSON.stringify(season) === JSON.stringify(shown)) return;
    clear();
    if (season) show(season, !cached);
  } catch { /* offline: keep what is shown */ }
}

run();
