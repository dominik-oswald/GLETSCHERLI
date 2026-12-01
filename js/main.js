// Gletscherli V6: Berg-Hero nach Tres Mares (vier Gipfel = vier Gletscher), Klick wählt EINEN Gletscher,
// dann eine ruhige Scroll-Story mit wenigen, schlichten Diagrammen (V2), eigener Prognose (V4) und
// Detail-Panel auf Klick (V5). Deep Links: ?g=aletsch&punkt=cum-2022&lang=en

import { initLang, L, onLang, getLang } from './i18n.js';
import { loadData, SLUGS, NAME, ROLE, hotspotsFor } from './data.js';
import { buildStory, VIEWS } from './story.js';
import { createDetail } from './detail.js';
import { initHero } from './hero.js';
import { SCALE_SOURCES, SCENARIO_SOURCE, GLAMOS_SOURCE, TICKER } from './config.js';
import { initTicker } from './ticker.js';
import { h, signed, fmt, sourceItems, paragraphs, prefersReducedMotion, splitWords, requestUpdate } from './util.js';
import { HINTERGRUND_EN, BG_TITLES } from './hintergrund_en.js';

const WEST_EAST = ['aletsch', 'clariden', 'pizol', 'silvretta'];   // Reihenfolge der Gipfel im Hero
const reduce = prefersReducedMotion();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

initLang();
const veil = document.querySelector('[data-veil]');
const head = document.querySelector('[data-head]');
const claim = document.querySelector('[data-claim]');
const main = document.querySelector('[data-story]');
const peaksEl = document.querySelector('[data-peaks]');

const splitClaim = () => { splitWords(claim, claim.textContent); requestAnimationFrame(() => requestAnimationFrame(() => claim.classList.add('in'))); };
splitClaim();
onLang(splitClaim);
renderSources();
onLang(renderSources);
window.addEventListener('scroll', () => head.classList.toggle('is-solid', window.scrollY > window.innerHeight * 0.8), { passive: true });
document.fonts?.ready.then(() => window.dispatchEvent(new Event('resize')));

function renderSources() {
  const el = document.querySelector('[data-sources]');
  el.innerHTML = sourceItems([GLAMOS_SOURCE, ...SCALE_SOURCES, ...TICKER.sources]);
  el.append(h('li', {}, SCENARIO_SOURCE));
}

// ---------- Hintergrund-Dialog (Texte aus V3, nur Aletsch und Pizol)
function initBackground(hintergrund) {
  const dlg = document.querySelector('[data-bg-dialog]');
  const title = dlg.querySelector('[data-bg-title]');
  const body = dlg.querySelector('[data-bg-body]');
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  return (id) => {
    const text = getLang() === 'en' ? HINTERGRUND_EN[id] : hintergrund[id];
    if (!text) return;
    title.textContent = BG_TITLES[id] ? L(...BG_TITLES[id]) : id;
    body.replaceChildren(...paragraphs(text));
    dlg.showModal();
  };
}

try {
  const data = await loadData();
  const url = new URL(window.location.href);
  const fromUrl = SLUGS.includes(url.searchParams.get('g')) ? url.searchParams.get('g') : null;
  let chosen = !!fromUrl;
  let slug = fromUrl || 'aletsch';
  let story = null;
  const openBg = initBackground(data.hintergrund);

  // ---------- Knöpfe über den Gipfeln
  const peakButtons = WEST_EAST.map((s, k) => {
    const b = h('button', { type: 'button', class: 'peak', 'data-pick': s });
    b.style.setProperty('--k', k);
    const inner = h('span', { class: 'peak-in' });
    const label = h('span', { class: 'peak-label' });
    label.append(h('span', { class: 'peak-name' }), h('span', { class: 'peak-meta' }));
    inner.append(label, h('span', { class: 'peak-stem', 'aria-hidden': 'true' }), h('span', { class: 'peak-dot', 'aria-hidden': 'true' }));
    // Stiele abwechselnd lang, damit sich die Schilder auf schmalen Bildschirmen nicht decken
    if (k % 2) inner.querySelector('.peak-stem').style.height = 'clamp(40px, 9vh, 80px)';
    b.append(inner);
    b.addEventListener('click', () => pick(s, 'hero'));
    peaksEl.append(b);
    return b;
  });
  const renderPeaks = () => peakButtons.forEach((b) => {
    const s = b.dataset.pick, S = data[s].summary;
    b.querySelector('.peak-name').textContent = NAME[s];
    const meta = b.querySelector('.peak-meta');
    meta.replaceChildren(h('b', {}, `${signed(S.cumulative_m_we, 1)} m`), document.createTextNode(L(` seit ${S.first}, ${fmt(S.h_range.h_max_m)} m ü. M.`, ` since ${S.first}, ${fmt(S.h_range.h_max_m)} m a.s.l.`)));
    b.setAttribute('aria-label', L(
      `${NAME[s]}, ${ROLE[s]()}: ${fmt(Math.abs(S.cumulative_m_we), 1)} Meter Wasser verloren seit ${S.first}. Geschichte öffnen.`,
      `${NAME[s]}, ${ROLE[s]()}: lost ${fmt(Math.abs(S.cumulative_m_we), 1)} metres of water since ${S.first}. Open the story.`,
    ));
  });
  renderPeaks();
  onLang(renderPeaks);

  const hero = initHero(document.querySelector('#gl'), peaksEl, WEST_EAST.map((s, i) => ({ slug: s, hMax: data[s].v6.hero.h_max_m, button: peakButtons[i] })));
  if (!hero.ok) {
    document.documentElement.classList.add('no-gl');
    claim.parentElement.append(peaksEl);
  }
  // Intro: weisse Fläche über dem Hero blendet in 3 s aus
  requestAnimationFrame(() => requestAnimationFrame(() => veil.classList.add('off')));

  // ---------- Kopf: Gletscher wählen
  const nav = document.querySelector('[data-head-nav]');
  const navButtons = WEST_EAST.map((s) => {
    const b = h('button', { type: 'button', 'data-pick': s }, NAME[s]);
    b.addEventListener('click', () => pick(s, 'nav'));
    nav.append(b);
    return b;
  });
  const updateNav = () => navButtons.forEach((b) => b.setAttribute('aria-current', String(chosen && b.dataset.pick === slug)));

  // ---------- Detail-Panel (V5)
  const detail = createDetail(document.querySelector('[data-detail]'), data, {
    openBg,
    onChange: (cur) => { story.setActive(cur.view, cur.id); writeUrl(); },
    onClose: () => { story.setActive(null, null); writeUrl(); },
    fallbackFocus: (cur) => story.button(cur?.view, cur?.id),
  });

  function render(s) {
    story?.destroy();
    slug = s;
    story = buildStory(main, data, s, {
      onHotspot: (view, id, btn) => detail.open(slug, view, id, btn),
      onPick: (x) => pick(x, 'outro'),
      onTop: () => window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }),
    });
    updateNav();
    requestUpdate(true);
  }
  const introTop = () => document.querySelector('#intro').getBoundingClientRect().top + window.scrollY;

  // ---------- Gletscher wählen. Vom Hero aus: Kamera fliegt zum Gipfel, Nebel deckt zu, Story erscheint.
  let busy = false;
  async function pick(s, from) {
    if (busy) return;
    busy = true;
    chosen = true;
    if (detail.isOpen) detail.close();
    const fromHero = from === 'hero' && hero.ok && !reduce && window.scrollY < window.innerHeight * 0.5;
    if (fromHero) {
      peaksEl.classList.add('is-leaving');
      const flight = hero.flyTo(s);
      await wait(520);
      veil.style.transition = '';
      veil.classList.add('cover');
      await Promise.all([flight, wait(720)]);
      render(s);
      window.scrollTo({ top: introTop(), behavior: 'instant' });
      hero.resetCamera();
      peaksEl.classList.remove('is-leaving');
      await wait(60);
      veil.style.transition = 'opacity 0.9s ease';
      veil.classList.remove('cover');
      main.querySelectorAll('.intro .reveal').forEach((el) => el.classList.add('in'));
    } else {
      main.classList.add('is-switching');
      await wait(reduce ? 0 : 250);
      render(s);
      window.scrollTo({ top: introTop(), behavior: 'instant' });
      requestAnimationFrame(() => main.classList.remove('is-switching'));
    }
    writeUrl();
    main.querySelector('.intro-title')?.setAttribute('tabindex', '-1');
    main.querySelector('.intro-title')?.focus({ preventScroll: true });
    busy = false;
  }

  // ---------- URL: ?g=<gletscher>&punkt=<ansicht>-<id>
  function writeUrl() {
    const u = new URL(window.location.href);
    if (chosen) u.searchParams.set('g', slug); else u.searchParams.delete('g');
    const cur = detail.current;
    if (cur && detail.isOpen) u.searchParams.set('punkt', `${cur.view}-${cur.id}`); else u.searchParams.delete('punkt');
    history.replaceState(null, '', u);
  }
  function parsePoint(p, s) {
    if (!p) return null;
    const dash = p.indexOf('-');
    const view = dash > 0 ? p.slice(0, dash) : null;
    if (view && VIEWS.includes(view)) {
      const id = p.slice(dash + 1);
      return story.has(view) && hotspotsFor(data, s, view).some((x) => x.id === id) ? { view, id } : null;
    }
    for (const v of VIEWS) if (story.has(v) && hotspotsFor(data, s, v).some((x) => x.id === p)) return { view: v, id: p };
    return null;
  }

  // ---------- Sprache: Story neu bauen, Scrollposition halten (Höhen hängen nicht von der Sprache ab)
  onLang(() => {
    const y = window.scrollY;
    render(slug);
    window.scrollTo({ top: y, behavior: 'instant' });
    main.querySelectorAll('.intro .reveal, .intro .rise').forEach((el) => el.classList.add('in'));
  });

  // ---------- Live-Ticker: unten rechts, sobald der Nebel weg ist; nicht hinter dem Detail-Panel
  const ticker = initTicker(document.querySelector('[data-ticker]'), {
    current: () => {
      if (!chosen) return null;
      const sc = data[slug].v6.scale;
      return { slug, name: NAME[slug], rate: sc.rate_m3_s, from: sc.rate_from, to: sc.rate_to };
    },
  });
  const tickerStart = performance.now() + (reduce || fromUrl ? 0 : 2200);
  const narrow = window.matchMedia('(max-width: 820px)');
  setInterval(() => {
    ticker.dock(narrow.matches || window.scrollY > window.innerHeight * 0.85);
    ticker.show(performance.now() > tickerStart && !detail.isOpen && !veil.classList.contains('cover'));
  }, 200);

  // ---------- Start
  render(slug);
  if (fromUrl) {
    const pt = parsePoint(url.searchParams.get('punkt'), fromUrl);
    const go = () => {
      window.scrollTo({ top: pt ? story.topOf(pt.view, 1) : introTop(), behavior: 'instant' });
      main.querySelectorAll('.intro .reveal, .intro .rise').forEach((el) => el.classList.add('in'));
      if (pt) setTimeout(() => detail.open(fromUrl, pt.view, pt.id, story.button(pt.view, pt.id)), 120);
      writeUrl();
    };
    if (document.readyState === 'complete') requestAnimationFrame(go); else window.addEventListener('load', () => requestAnimationFrame(go), { once: true });
  }
} catch (err) {
  console.error(err);
  main.prepend(h('p', { class: 'load-error', role: 'alert' }, L(
    'Die Messdaten konnten nicht geladen werden. Öffne die Seite über «npm start» (siehe README).',
    'The measurement data could not be loaded. Open the page via “npm start” (see README).',
  )));
  veil.classList.add('off');
}
