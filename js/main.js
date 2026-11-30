// Gletscherli V5: V2 ist die Hauptstory (reines Scrollen), V4 die Detailebene (Panel von rechts).
// Hier wird alles verbunden: Zähler und Würfel, Gletscherwahl mit Zoom, Story, Diagramm,
// Detail-Panel, Deep Links (?g=aletsch&punkt=bars-2022), Gespräch (KI).

import { initLang, L, onLang, getLang } from './i18n.js';
import { initTicker, onTick, tickerState } from './ticker.js';
import { createScene } from './cube.js';
import { loadData, SLUGS, NAME, hotspotsFor } from './data.js';
import { createChart } from './chart.js';
import { createScrolly } from './scrolly.js';
import { createDetail } from './detail.js';
import { initChat } from './chat.js';
import { initHeroScroll } from './hero.js';
import { tag } from './answers.js';
import { CHAPTERS } from './story.js';
import { TICKER, CAR_M3, SCENARIO_SOURCE } from './config.js';
import { fmt, signed, h, sourceItems, paragraphs, prefersReducedMotion } from './util.js';
import { HINTERGRUND_EN, BG_TITLES } from './hintergrund_en.js';

initLang();
initTicker();
initHero();
initHeroScroll();
renderSources();
onLang(renderSources);

// ---------- Hero: Würfel wächst mit der Zeit, die du hier liest (aus V2), Mini-Zähler in der Navigation
function initHero() {
  const scene = createScene(document.querySelector('[data-scene="live"]'));
  const visitEl = document.querySelector('[data-visit]');
  const carsEl = document.querySelector('[data-cars]');
  const mini = document.querySelector('[data-mini-visit]');
  let since = 1, heroIn = true, carsShown = 0;
  const carsText = (n) => ` ${L(`So viel passt in ${fmt(n)} ${n === 1 ? 'Auto' : 'Autos'}.`, `That would fill ${fmt(n)} ${n === 1 ? 'car' : 'cars'}.`)}`;
  onTick((s, dt) => {
    since += dt;
    if (since < 0.25) return;
    since = 0;
    mini.textContent = fmt(s.visit);
    if (!heroIn) return;
    visitEl.textContent = fmt(s.visit);
    scene.update(s.visit);
    const cars = Math.floor(s.visit / CAR_M3);
    if (cars >= 1 && cars !== carsShown) { carsShown = cars; carsEl.textContent = carsText(cars); }
  });
  new IntersectionObserver(([e]) => { heroIn = e.isIntersecting; }).observe(document.querySelector('#top'));
  onLang(() => {
    const { visit } = tickerState();
    visitEl.textContent = fmt(visit); mini.textContent = fmt(visit);
    scene.update(visit);
    if (carsShown) carsEl.textContent = carsText(carsShown);
  });
}

function renderSources() {
  const el = document.querySelector('[data-all-sources]');
  el.innerHTML = sourceItems([
    ...TICKER.sources,
    { label: 'GLAMOS Daten, Release 2025 (Massenbilanz, Länge, Volumen)', labelEn: 'GLAMOS data, release 2025 (mass balance, length, volume)', url: 'https://doi.glamos.ch/index.html' },
  ]);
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

// ---------- Tabelle: alle Werte des gewählten Gletschers (barrierefreier Weg zu den Daten)
function initTable(data, getSlug) {
  const dlg = document.querySelector('[data-table-dialog]');
  const box = dlg.querySelector('[data-table]');
  const table = (head, rows) => {
    const t = h('table');
    const tr = h('tr');
    head.forEach((c) => tr.append(h('th', { scope: 'col' }, c)));
    t.append(h('thead')); t.tHead.append(tr);
    const tb = h('tbody');
    for (const r of rows) {
      const row = h('tr');
      r.forEach((c, i) => row.append(h(i === 0 ? 'th' : 'td', i === 0 ? { scope: 'row' } : {}, String(c))));
      tb.append(row);
    }
    t.append(tb);
    const wrap = h('div', { class: 'table-wrap', tabindex: '0', role: 'region', 'aria-label': head.join(', ') });
    wrap.append(t);
    return wrap;
  };
  const render = () => {
    const g = data[getSlug()];
    box.replaceChildren(
      h('h3', {}, L(`${NAME[g.slug]}: Massenbilanz in mm Wasser`, `${NAME[g.slug]}: mass balance in mm of water`)),
      table([L('Jahr', 'Year'), L('Winter', 'Winter'), L('Sommer', 'Summer'), L('Jahr', 'Year'), L('Summe (m)', 'Total (m)'), L('Schneegrenze (m)', 'Snow line (m)'), L('Nährgebiet (%)', 'Accumulation area (%)')],
        g.massbalance.map((a) => [a.year, signed(a.winter_mm), signed(a.summer_mm), signed(a.annual_mm), signed(a.cumulative_m_we, 1), fmt(a.ela_m), fmt(a.aar_pct)])),
      h('h3', {}, L(`${NAME[g.slug]}: Länge der Zunge in m`, `${NAME[g.slug]}: tongue length in m`)),
      table([L('Jahr', 'Year'), L('Änderung', 'Change'), L('seit Beginn', 'Since the start')], g.length.map((o) => [o.year, signed(o.dL_m, o.dL_m % 1 ? 1 : 0), signed(o.cumulative_m)])),
    );
  };
  document.querySelector('[data-table-open]').addEventListener('click', () => { render(); dlg.showModal(); });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  onLang(() => { if (dlg.open) render(); });
}

// =====================================================================================
// Daten, Gletscherwahl, Story, Detail
// =====================================================================================
try {
  const data = await loadData();
  const url = new URL(window.location.href);
  const fromUrl = SLUGS.includes(url.searchParams.get('g')) ? url.searchParams.get('g') : null;
  let chosen = !!fromUrl;     // hat jemand ausdrücklich gewählt? (erst dann steht ?g= in der URL)
  const openBg = initBackground(data.hintergrund);
  const chat = initChat(data);
  const story = document.querySelector('[data-story]');

  // Steckbrief unter den Bildern
  const renderMeta = () => {
    for (const el of document.querySelectorAll('[data-pick-meta]')) {
      const S = data[el.dataset.pickMeta].summary;
      el.textContent = L(`${fmt(S.inventory.area_km2, S.inventory.area_km2 < 1 ? 3 : 1)} km², gemessen ${S.first} bis ${S.last}`, `${fmt(S.inventory.area_km2, S.inventory.area_km2 < 1 ? 3 : 1)} km², measured ${S.first} to ${S.last}`);
    }
  };
  renderMeta();
  onLang(renderMeta);

  let scrolly = null;
  const chart = createChart(document.querySelector('[data-figure]'), data, {
    tag: (view, hs, slug) => tag(data, slug, view, hs),
    onHotspot: (view, id, btn) => detail.open(scrolly.slug, view, id, btn),
  });

  const detail = createDetail(document.querySelector('[data-detail]'), data, {
    openBg,
    ask: (a, cur) => chat.open({ q: a.q, to: a.to, point: a.point || null, chart: `${cur.view}-${cur.slug}`, send: !!a.q && a.to === 'team', glacier: cur.slug }),
    onChange: (cur) => {
      if (chart.view === cur.view) {
        chart.setActive(cur.id);
        if (cur.view === 'future' && cur.slug === 'aletsch') chart.setScenario(cur.id);
      }
      writeUrl();
    },
    onClose: () => { chart.setActive(null); writeUrl(); },
    fallbackFocus: (cur) => chart.button(cur?.id),
  });

  scrolly = createScrolly(story, data, {
    chart,
    onFact: (view, id, btn) => detail.open(scrolly.slug, view, id, btn),
    onSwitch: (s, chapter) => switchGlacier(s, chapter),
    onGlacier: (s) => chat.setFocus(s),
  });
  initTable(data, () => scrolly.slug);

  // ---------- URL: ?g=<gletscher>&punkt=<ansicht>-<id>
  function writeUrl() {
    const u = new URL(window.location.href);
    if (chosen) u.searchParams.set('g', scrolly.slug); else u.searchParams.delete('g');
    const cur = detail.current;
    if (cur && detail.isOpen) u.searchParams.set('punkt', `${cur.view}-${cur.id}`); else u.searchParams.delete('punkt');
    history.replaceState(null, '', u);
  }
  /** 'bars-2022' → { view, id }; '2022' → erster Hotspot mit dieser ID in der Reihenfolge der Kapitel */
  function parsePoint(p, slug) {
    if (!p) return null;
    const dash = p.indexOf('-');
    const view = dash > 0 ? p.slice(0, dash) : null;
    if (view && CHAPTERS.some((c) => c.view === view)) {
      const id = p.slice(dash + 1);
      return hotspotsFor(data, slug, view).some((x) => x.id === id) ? { view, id } : null;
    }
    for (const c of CHAPTERS) if (hotspotsFor(data, slug, c.view).some((x) => x.id === p)) return { view: c.view, id: p };
    return null;
  }

  // ---------- Gletscher wechseln (Leiste oben oder Ende): gleiches Kapitel, kurzer Fade
  function switchGlacier(s, chapter = 0) {
    chosen = true;
    if (detail.isOpen) detail.close();
    const run = () => {
      const i = scrolly.setGlacier(s, { chapter });
      if (i === 0) scrolly.scrollToStart(); else scrolly.scrollToStep(i, 'instant');
      writeUrl();
    };
    if (prefersReducedMotion()) { run(); return; }
    story.classList.add('is-switching');
    setTimeout(() => {
      run();
      requestAnimationFrame(() => story.classList.remove('is-switching'));
    }, 220);
  }

  // ---------- Gletscherwahl: Zoom ins Bild (ca. 1 s), die anderen blenden aus, dann Crossfade in die Story.
  // Bei «weniger Bewegung» nur ein kurzer Fade.
  const picker = document.querySelector('[data-picker]');
  let picking = false;
  function pickGlacier(card) {
    if (picking) return;
    picking = true;
    chosen = true;
    const s = card.dataset.pick;
    const enter = () => {
      scrolly.setGlacier(s);
      scrolly.scrollToStart();
      writeUrl();
    };
    if (prefersReducedMotion()) {
      story.classList.add('is-switching');
      setTimeout(() => {
        enter();
        requestAnimationFrame(() => story.classList.remove('is-switching'));
        picking = false;
        story.querySelector('.step-title')?.focus?.();
      }, 160);
      return;
    }
    const img = card.querySelector('img');
    const r = img.getBoundingClientRect();
    const ov = h('div', { class: 'zoom', 'aria-hidden': 'true' });
    const im = img.cloneNode();
    im.removeAttribute('loading');
    ov.append(im);
    document.body.append(ov);
    picker.classList.add('is-leaving');
    card.classList.add('is-chosen');
    const W = window.innerWidth, Hh = window.innerHeight;
    const ease = 'cubic-bezier(0.65, 0, 0.35, 1)';
    ov.animate([
      { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` },
      { left: '0px', top: '0px', width: `${W}px`, height: `${Hh}px` },
    ], { duration: 1000, easing: ease, fill: 'forwards' });
    im.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.18)' }], { duration: 1000, easing: ease, fill: 'forwards' });
    setTimeout(() => {
      enter();
      story.classList.add('is-arriving');
      const fade = ov.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 650, easing: 'ease', fill: 'forwards' });
      fade.onfinish = () => {
        ov.remove();
        picker.classList.remove('is-leaving');
        card.classList.remove('is-chosen');
        story.classList.remove('is-arriving');
        picking = false;
      };
    }, 1000);
  }
  for (const b of picker.querySelectorAll('[data-pick]')) b.addEventListener('click', () => pickGlacier(b));

  // ---------- Start: Aletsch als Vorgabe (wer ohne Wahl weiterscrollt), oder der Gletscher aus der URL
  scrolly.setGlacier(fromUrl || 'aletsch');
  if (fromUrl) {
    const pt = parsePoint(url.searchParams.get('punkt'), fromUrl);
    const go = () => {
      const i = pt ? scrolly.firstStepOf(pt.view) : 0;
      if (i > 0) scrolly.scrollToStep(i, 'instant'); else scrolly.scrollToStart();
      if (pt) requestAnimationFrame(() => detail.open(fromUrl, pt.view, pt.id, chart.button(pt.id)));
      writeUrl();
    };
    // Erst wenn Schrift und Layout stehen, stimmt die Scrollposition
    if (document.readyState === 'complete') requestAnimationFrame(go); else window.addEventListener('load', () => requestAnimationFrame(go), { once: true });
  }

  // ---------- «Fragen» überall auf der Seite
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-open-chat]');
    if (!b) return;
    const inStory = b.closest('#story');
    chat.open({ to: b.dataset.openChat, chart: inStory && chart.view ? `${chart.view}-${scrolly.slug}` : null, glacier: scrolly.slug });
  });
} catch (err) {
  console.error(err);
  const p = h('p', { class: 'load-error', role: 'alert' }, L(
    'Die Messdaten konnten nicht geladen werden. Öffne die Seite über «npm start» (siehe README).',
    'The measurement data could not be loaded. Open the page via “npm start” (see README).',
  ));
  document.querySelector('#story').prepend(p);
}
