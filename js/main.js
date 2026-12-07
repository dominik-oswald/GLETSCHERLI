// tales V9 (Basis V8): Zuerst schwebt der Liveticker in den Wolken; beim Scrollen fliegt man hindurch auf eine
// abstrakte Schweizer Karte mit den vier Gletschern (js/hero-map.js). Davor in V8: Zuerst steht der Liveticker allein. Beim Scrollen zoomt die Kamera heraus, die Gletscherkette
// (vier Gletscher, three.js) kommt hervor, der Ticker rückt in den Himmel hinter die Berge. Hover auf einem
// Gletscher zeigt Name, Persona-Icon und einen Satz; ein Klick wählt ihn. Danach die Story (Übersicht,
// Massstab, Plus/Minus, Zunge mit Zeichnen und Umkreis, Lebenserwartung) und das Detail-Panel (V5).
// Deep Links: ?g=aletsch&punkt=bars-2022&lang=en

import { initLang, L, onLang, getLang } from './i18n.js';
import { loadData, SLUGS, NAME, ROLE, hotspotsFor } from './data.js';
import { buildStory, VIEWS } from './story.js';
import { createInfo } from './info.js';
import { createFab } from './persona-fab.js';
import { initHeroMap } from './hero-map.js';
import { SCALE_SOURCES, SCENARIO_SOURCE, GLAMOS_SOURCE, TICKER, MAP_SOURCES, SSP_SOURCES, WATER, DUST_SOURCE } from './config.js';
import { initTicker, initHeroTicker } from './ticker.js';
import { personaIcon, personaLine } from './personas.js';
import { h, signed, fmt, sourceItems, paragraphs, prefersReducedMotion, splitWords, requestUpdate, clamp } from './util.js';
import { HINTERGRUND_EN, BG_TITLES } from './hintergrund_en.js';

const WEST_EAST = ['aletsch', 'clariden', 'pizol', 'silvretta'];   // Reihenfolge im Hero
const reduce = prefersReducedMotion();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Touch: kein Hover, darum ein anderer Hinweis im Hero (vor initLang, damit beide Sprachen stimmen)
if (window.matchMedia('(hover: none)').matches) {
  const note = document.querySelector('[data-i18n="claimNote"]');
  note.textContent = 'Tippe auf einen Gletscher, um ihn kennenzulernen. Ein zweiter Tipp öffnet seine Geschichte.';
  note.dataset.i18n = 'claimNoteTouch';
}
initLang();
const veil = document.querySelector('[data-veil]');
const head = document.querySelector('[data-head]');
const claim = document.querySelector('[data-claim]');
const claimBox = document.querySelector('[data-claim-box]');
const cue = document.querySelector('[data-scroll-cue]');
const main = document.querySelector('[data-story]');
const peaksEl = document.querySelector('[data-peaks]');
const heroEl = document.querySelector('[data-hero-section]');
const heroTicker = document.querySelector('[data-hero-ticker]');
const sceneEl = document.querySelector('[data-hero-scene]');

const splitClaim = () => { splitWords(claim, claim.textContent); };
splitClaim();
onLang(() => { splitClaim(); if (claimBox.classList.contains('in')) requestAnimationFrame(() => claim.classList.add('in')); });
renderSources();
onLang(renderSources);
initHeroTicker(heroTicker);
document.fonts?.ready.then(() => window.dispatchEvent(new Event('resize')));

function renderSources() {
  const el = document.querySelector('[data-sources]');
  el.innerHTML = sourceItems([GLAMOS_SOURCE, ...SSP_SOURCES, DUST_SOURCE, ...MAP_SOURCES, ...SCALE_SOURCES, ...TICKER.sources, ...WATER.sources]);
  el.append(h('li', {}, SCENARIO_SOURCE));
}

// ---------- Scroll im Hero: z = Zoom-out (0 Ticker allein … 1 Kette da), leave = Hero verlassen (0 … 1)
let heroOk = true;
// Höhe des Hero nur bei resize messen: heroScroll() läuft in jedem Bild (auch in hero.js), ein Lesen von
// offsetHeight dort würde nach den Änderungen der Kapitel jedes Mal ein Layout der ganzen Seite erzwingen.
let heroH = heroEl.offsetHeight, vh0 = window.innerHeight;
window.addEventListener('resize', () => { heroH = heroEl.offsetHeight; vh0 = window.innerHeight; });
function heroScroll() {
  const vh = vh0;
  const travel = Math.max(1, heroH - vh);
  const y = window.scrollY;
  if (reduce || !heroOk) return { z: 1, leave: clamp((y - travel) / vh, 0, 1.2) };
  return { z: clamp(y / (travel * 0.55)), leave: clamp((y - travel) / vh, 0, 1.2) };
}
let lastZ = -1, lastLeave = -1;
let heroQueued = false;
function heroFrame() {
  heroQueued = false;
  const { z, leave } = heroScroll();
  if (Math.abs(z - lastZ) < 0.0005 && Math.abs(leave - lastLeave) < 0.0005) return;
  lastZ = z; lastLeave = leave;
  // V9: Ticker in den Wolken. Beim Flug durch die Wolken wird er etwas grösser und blendet aus.
  const vh = vh0;
  // «weniger Bewegung»: klein und fest über der Karte (Lage per CSS)
  const still = reduce || !heroOk;
  const fz = still ? 0 : clamp((z - 0.08) / 0.4);
  const ez = fz * fz * (3 - 2 * fz);
  const sc = still ? 0.55 : 1 + 0.22 * ez;
  const dy = still ? 0 : -0.06 * vh * ez;
  heroTicker.style.transform = `translate(-50%, calc(-50% + ${dy.toFixed(1)}px)) scale(${sc.toFixed(3)})`;
  heroTicker.style.opacity = String((1 - ez) * (1 - clamp(leave * 1.6)));
  heroTicker.classList.toggle('is-back', still || z > 0.25);
  heroTicker.style.visibility = leave > 0.95 ? 'hidden' : '';
  // Claim und Gletscher erst, wenn die Kette steht
  const on = z > 0.82;
  if (on !== claimBox.classList.contains('in')) {
    claimBox.classList.toggle('in', on);
    claim.classList.toggle('in', on);
    peaksEl.classList.toggle('is-ready', on);
  }
  cue.style.opacity = String(1 - clamp(z * 3));
  head.classList.toggle('is-solid', leave > 0.8);
}
window.addEventListener('scroll', () => { if (!heroQueued) { heroQueued = true; requestAnimationFrame(heroFrame); } }, { passive: true });
window.addEventListener('resize', () => { lastZ = -1; requestAnimationFrame(heroFrame); });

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

  // ---------- Gletscher im Hero: Trefferfläche, Punkt, Karte mit Persona (Hover, Fokus, erster Tipp)
  let hero = null;
  let touchOpen = null;
  const glacButtons = WEST_EAST.map((s, k) => {
    const b = h('button', { type: 'button', class: 'glac', 'data-pick': s });
    b.style.setProperty('--k', k);
    b.innerHTML = `<span class="glac-hit" aria-hidden="true"></span><span class="glac-dot" aria-hidden="true"></span>
      <span class="glac-card"><span class="glac-top">${personaIcon(s)}<span><span class="glac-name"></span><span class="glac-role"></span></span></span>
      <span class="glac-text"></span><span class="glac-meta"></span><span class="glac-go"></span></span>`;
    let lastPointer = 'mouse';
    b.addEventListener('pointerdown', (e) => { lastPointer = e.pointerType; });
    b.addEventListener('click', (e) => {
      // Touch: erster Tipp zeigt die Karte, der zweite öffnet die Geschichte
      if (lastPointer === 'touch' && touchOpen !== b) {
        e.preventDefault();
        glacButtons.forEach((o) => o.classList.toggle('is-open', o === b));
        touchOpen = b;
        hero?.highlight(k);
        return;
      }
      pick(s, 'hero');
    });
    const on = () => { hero?.highlight(WEST_EAST.indexOf(s)); b.classList.add('is-hover'); };
    const off = () => { if (touchOpen !== b) hero?.highlight(-1); b.classList.remove('is-hover'); };
    b.addEventListener('pointerenter', on);
    b.addEventListener('pointerleave', off);
    b.addEventListener('focus', on);
    b.addEventListener('blur', off);
    peaksEl.append(b);
    return b;
  });
  document.addEventListener('pointerdown', (e) => {
    if (touchOpen && !e.target.closest('.glac')) { touchOpen.classList.remove('is-open'); touchOpen = null; hero?.highlight(-1); }
  });
  const renderPeaks = () => glacButtons.forEach((b) => {
    const s = b.dataset.pick, S = data[s].summary;
    b.querySelector('.glac-name').textContent = NAME[s];
    b.querySelector('.glac-role').textContent = ROLE[s]();
    b.querySelector('.glac-text').textContent = personaLine(data, s);
    const meta = b.querySelector('.glac-meta');
    meta.replaceChildren(h('b', {}, `${signed(S.cumulative_m_we, 1)} m`), document.createTextNode(L(` Wasser seit ${S.first}`, ` of water since ${S.first}`)));
    b.querySelector('.glac-go').textContent = L('Geschichte öffnen →', 'Open the story →');
    b.setAttribute('aria-label', L(
      `${NAME[s]}, ${ROLE[s]()}: ${personaLine(data, s)} ${fmt(Math.abs(S.cumulative_m_we), 1)} Meter Wasser verloren seit ${S.first}. Geschichte öffnen.`,
      `${NAME[s]}, ${ROLE[s]()}: ${personaLine(data, s)} Lost ${fmt(Math.abs(S.cumulative_m_we), 1)} metres of water since ${S.first}. Open the story.`,
    ));
  });
  renderPeaks();
  onLang(renderPeaks);

  if (reduce) document.documentElement.classList.add('reduce');
  hero = initHeroMap(sceneEl, WEST_EAST.map((s, i) => ({ slug: s, button: glacButtons[i] })), data, { scroll: heroScroll });
  heroH = heroEl.offsetHeight;   // Höhe hängt von .reduce / .no-gl ab
  heroFrame();
  // Intro: weisse Fläche blendet aus
  requestAnimationFrame(() => requestAnimationFrame(() => veil.classList.add('off')));

  // ---------- Kopf: Gletscher wählen. V8: mit Persona-Icon; der gewählte ist eine gefüllte Pille in Akzentfarbe.
  // Auf dem Handy (Nav ausgeblendet) steht der gewählte Gletscher als Chip in der Kopfzeile.
  const nav = document.querySelector('[data-head-nav]');
  const current = document.querySelector('[data-head-current]');
  const navButtons = WEST_EAST.map((s) => {
    const b = h('button', { type: 'button', 'data-pick': s });
    const ic = h('span', { class: 'nav-icon', 'aria-hidden': 'true' });
    ic.innerHTML = personaIcon(s);
    b.append(ic, h('span', {}, NAME[s]));
    b.addEventListener('click', () => pick(s, 'nav'));
    nav.append(b);
    return b;
  });
  const updateNav = () => {
    navButtons.forEach((b) => b.setAttribute('aria-current', String(chosen && b.dataset.pick === slug)));
    current.hidden = !chosen;
    if (chosen) {
      current.innerHTML = `<span class="nav-icon" aria-hidden="true">${personaIcon(slug)}</span>`;
      current.append(h('span', {}, NAME[slug]), h('span', { class: 'head-current-role' }, ROLE[slug]()));
    }
  };
  onLang(() => updateNav());

  // ---------- V9: Info-Spalte neben dem Diagramm (statt Panel) und Sticky-Icon mit Zitaten
  const detail = createInfo(data, {
    infoOf: (view) => story?.infoOf(view),
    onChange: (cur) => { story.setActive(cur.view, cur.id); writeUrl(); },
    onClose: () => { story.setActive(null, null); writeUrl(); },
    fallbackFocus: (cur) => story.button(cur?.view, cur?.id),
  });
  void openBg;   // Hintergrundtexte (V3) hängen nicht mehr an der Info-Spalte
  const fab = createFab(data);

  function render(s) {
    story?.destroy();
    detail.reset();
    slug = s;
    story = buildStory(main, data, s, {
      onHotspot: (view, id, btn) => detail.open(slug, view, id, btn),
      onGuide: (view, btn, text) => detail.openGuide(view, btn, text),
      onSection: (key) => fab.setSection(key),
      // Info-Spalte schliesst, wenn ihr Kapitel den Bildschirm verlässt
      onLeave: (view) => { if (detail.isOpen && detail.view === view) detail.close(); },
      onPick: (x) => pick(x, 'outro'),
      onTop: () => window.scrollTo({ top: heroH - vh0, behavior: reduce ? 'auto' : 'smooth' }),
    });
    updateNav();
    if (chosen) fab.setGlacier(s);
    requestUpdate(true);
  }
  const introTop = () => document.querySelector('#intro').getBoundingClientRect().top + window.scrollY;
  const revealIntro = () => main.querySelectorAll('.overview .reveal, .overview .rise').forEach((el) => el.classList.add('in'));

  // ---------- Gletscher wählen. Vom Hero aus: Kamera fliegt hin, Nebel deckt zu, Story erscheint.
  let busy = false;
  async function pick(s, from) {
    if (busy) return;
    busy = true;
    chosen = true;
    if (detail.isOpen) detail.close();
    const fromHero = from === 'hero' && hero && !reduce && heroScroll().leave < 0.4;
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
      hero.highlight(-1);
      peaksEl.classList.remove('is-leaving');
      glacButtons.forEach((b) => b.classList.remove('is-open', 'is-hover'));
      touchOpen = null;
      await wait(60);
      veil.style.transition = 'opacity 0.9s ease';
      veil.classList.remove('cover');
      revealIntro();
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

  // ---------- Sprache: Story neu bauen, Scrollposition halten
  onLang(() => {
    const y = window.scrollY;
    const open = detail.current;
    render(slug);
    window.scrollTo({ top: y, behavior: 'instant' });
    revealIntro();
    if (open) detail.open(open.slug, open.view, open.id, story.button(open.view, open.id));
    fab.repaint();
  });

  // ---------- Ticker in der Kopfzeile: erst wenn der Hero verlassen ist; nicht hinter dem Detail-Panel
  const ticker = initTicker(document.querySelector('[data-ticker]'), {
    current: () => {
      if (!chosen) return null;
      const sc = data[slug].v6.scale;
      return { slug, name: NAME[slug], rate: sc.rate_m3_s, from: sc.rate_from, to: sc.rate_to };
    },
  });
  ticker.dock(true);
  setInterval(() => {
    const out = heroScroll().leave > 0.7 && !veil.classList.contains('cover');
    ticker.show(out);
    fab.show(out && chosen);
  }, 200);

  // ---------- Start
  render(slug);
  if (fromUrl) {
    const pt = parsePoint(url.searchParams.get('punkt'), fromUrl);
    const go = () => {
      window.scrollTo({ top: pt ? story.topOf(pt.view, 1) : introTop(), behavior: 'instant' });
      revealIntro();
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
