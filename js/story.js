// Story für EINEN Gletscher (V7): Übersicht (Wappen, Steckbrief, Karte), dann vier Kapitel. Jedes Kapitel ist
// eine hohe Section mit stehender Bühne (V2). Die Schritte wechseln an festen Schwellen (chapter.until).
//   layout 'center' (Massstab, nach Figma): oben mittig Titel, riesige Zeit, Verlust; darunter die Szene.
//   sonst: links Titel und ein, zwei Sätze, rechts das Diagramm, das sich mit dem Scroll aufbaut.

import { L } from './i18n.js';
import { h, splitWords, onScrollProgress, fmt, signed } from './util.js';
import { FULLNAME, NAME, ROLE, SLUGS } from './data.js';
import { GUIDE, tag } from './answers.js';
import { PLACES, CANTON } from './config.js';
import { createMap } from './map.js';
import { personaIcon } from './personas.js';
import { scaleChapter } from './charts/scale.js';
import { barsChapter } from './charts/bars.js';
import { lengthChapter } from './charts/length.js';
import { futureChapter } from './charts/future.js';

export const VIEWS = ['bars', 'length', 'future'];
const stores = {};   // Schätzung pro Gletscher, bleibt beim Sprachwechsel erhalten

export function buildStory(root, data, slug, hooks) {
  const G = data[slug];
  const short = NAME[slug];
  const store = (stores[slug] ||= {});
  const ctx = { data, slug, G, short, store, onHotspot: hooks.onHotspot, ariaFor: (view) => (hs) => tag(data, slug, view, hs) };
  const chapters = [scaleChapter(ctx), barsChapter(ctx), lengthChapter(ctx), futureChapter(ctx)];

  const offs = [];
  const ov = overview(data, G, slug);
  const parts = [ov.section];
  const built = chapters.map((c) => {
    const b = chapterDom(c);
    parts.push(b.section);
    return b;
  });
  parts.push(outro(slug, hooks));
  root.replaceChildren(...parts);

  // erst einhängen, dann messen und zeichnen
  const map = ov.mountMap();
  for (const b of built) {
    b.chapter.mount(b.box, b.api);
    b.fit();
    offs.push(onScrollProgress(b.section, (p) => b.progress(p)));
  }
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }), { threshold: 0.2 });
  root.querySelectorAll('.overview .reveal, .overview .rise, .outro .reveal').forEach((el) => io.observe(el));

  let rt = 0;
  const onResize = () => {
    clearTimeout(rt);
    rt = setTimeout(() => { map?.resize(); built.forEach((b) => { b.chapter.resize?.(); b.fit(); }); }, 120);
  };
  window.addEventListener('resize', onResize);

  return {
    slug,
    button: (view, id) => built.find((b) => b.chapter.view === view)?.chapter.button?.(id),
    setActive(view, id) { for (const b of built) b.chapter.setActive?.(b.chapter.view === view ? id : null); },
    has: (view) => built.some((b) => b.chapter.view === view),
    /** Scrollposition, an der das Kapitel bei Fortschritt p steht */
    topOf(view, p = 1) {
      const b = built.find((x) => x.chapter.view === view || x.chapter.id === view);
      if (!b) return null;
      const r = b.section.getBoundingClientRect();
      return window.scrollY + r.top + p * (b.section.offsetHeight - window.innerHeight);
    },
    destroy() {
      offs.forEach((off) => off());
      built.forEach((b) => b.chapter.destroy?.());
      io.disconnect();
      window.removeEventListener('resize', onResize);
    },
  };
}

// ---------- Kapitel: Section, Bühne, Schritte, Diagramm
function chapterDom(c) {
  const section = h('section', { class: `chapter${c.layout === 'center' ? ' chapter--center' : ''}`, id: `k-${c.id}`, 'data-view': c.view || c.id });
  section.style.height = `${c.height}svh`;
  return c.layout === 'center' ? centerDom(c, section) : sideDom(c, section);
}

/** Bühne nach Figma: Titel, Zeit und Verlust mittig gross, Szene, darunter Vergleich und «Woher kommt diese Zahl?» */
function centerDom(c, section) {
  const stage = h('div', { class: 'stage stage--center' });
  const head = h('div', { class: 'sc-head', 'aria-live': 'polite' });
  const el = {
    kicker: h('p', { class: 'sc-kicker' }),
    time: h('p', { class: 'sc-time' }),
    loss: h('p', { class: 'sc-loss' }),
    sub: h('p', { class: 'sc-sub' }),
    compare: h('p', { class: 'sc-compare' }),
  };
  head.append(el.kicker, el.time, el.loss, el.sub);
  const fig = h('figure', { class: 'fig fig--scene' });
  const box = h('div', { class: 'fig-box' });
  fig.append(box);
  const foot = h('div', { class: 'sc-foot' });
  foot.append(el.compare);
  if (c.guide) foot.append(guideEl(c, () => {}));
  stage.append(head, fig, foot);
  section.append(stage);
  let cur = -1;
  return {
    section, box, chapter: c, fit() {},
    api: { el },
    progress(p) {
      const i = c.until.findIndex((u) => p < u);
      cur = i === -1 ? c.until.length - 1 : i;
      c.render(p, cur);
    },
  };
}

function guideEl(c, onToggle) {
  const guide = typeof c.guide === 'string' ? GUIDE[c.guide] : c.guide;
  const id = `g-${c.id}`;
  const btn = h('button', { type: 'button', class: 'guide-btn', 'aria-expanded': 'false', 'aria-controls': id });
  btn.append(h('i', { 'aria-hidden': 'true' }, '+'), document.createTextNode(c.guideLabel || L('Was zeigt das Diagramm?', 'What does the chart show?')));
  const txt = h('p', { class: 'guide-text', id, hidden: '' }, L(...guide));
  btn.addEventListener('click', () => {
    const open = txt.hidden;
    txt.hidden = !open;
    btn.setAttribute('aria-expanded', String(open));
    onToggle();
  });
  const gw = h('div', { class: 'guide' });
  gw.append(btn, txt);
  return gw;
}

function sideDom(c, section) {
  const stage = h('div', { class: 'stage' });
  const textCol = h('div', { class: 'stage-text' });
  const ol = h('ol', { class: 'steps' });
  const lis = c.steps.map((s) => {
    const li = h('li', { class: 'step' });
    const t = splitWords(h('h2', { class: 'step-title' }), s.title);
    const p = h('p', { class: 'step-text' });
    p.innerHTML = s.text;
    const ex = h('div', { class: 'step-extra' });
    li.append(t, p, ex);
    ol.append(li);
    return li;
  });
  textCol.append(ol);
  /** Höhe der Schrittliste = höchster Schritt (die Schritte liegen übereinander) */
  const fit = () => { ol.style.height = `${Math.max(...lis.map((li) => li.scrollHeight))}px`; };
  if (c.guide) textCol.append(guideEl(c, fit));
  const fig = h('figure', { class: 'fig' });
  const cap = h('figcaption', { class: 'fig-cap' }, c.caption);
  const box = h('div', { class: 'fig-box' });
  fig.append(cap, box);
  stage.append(textCol, fig);
  section.append(stage);

  let cur = -1;
  function setStep(i) {
    if (i === cur) return;
    cur = i;
    lis.forEach((li, k) => {
      li.classList.toggle('on', k === i);
      li.setAttribute('aria-hidden', String(k !== i));
      if (k !== i) { li.classList.remove('in'); li.querySelector('.step-title').classList.remove('in'); }
    });
    const li = lis[i];
    requestAnimationFrame(() => requestAnimationFrame(() => { li.classList.add('in'); li.querySelector('.step-title').classList.add('in'); }));
  }

  const api = {
    textEl: (i) => lis[i].querySelector('.step-text'),
    extraEl: (i) => lis[i].querySelector('.step-extra'),
    setText(i, html) { lis[i].querySelector('.step-text').innerHTML = html; fit(); },
    setTitle(i, text) {
      const t = lis[i].querySelector('.step-title');
      const wasIn = t.classList.contains('in');
      splitWords(t, text);
      if (wasIn) requestAnimationFrame(() => requestAnimationFrame(() => t.classList.add('in')));
      fit();
    },
    setCaption(text) { if (cap.textContent !== text) cap.textContent = text; },
    fit,
  };
  return {
    section, box, api, chapter: c, fit,
    progress(p) {
      const i = c.until.findIndex((u) => p < u);
      setStep(i === -1 ? c.steps.length - 1 : i);
      c.render(p, cur);
    },
  };
}

// ---------- Übersicht: Wappen, Name, Steckbrief, Karte mit Umriss (ersetzt die Zahlenkarten aus V6)
function overview(data, G, slug) {
  const S = G.summary, P = PLACES[slug], st = G.v7.status, inv = S.inventory;
  const sec = h('section', { class: 'band fade', id: 'intro' });
  const wrap = h('div', { class: 'overview' });
  const left = h('div', { class: 'ov-text' });

  const arms = h('div', { class: 'ov-arms rise' });
  for (const k of P.wappen) arms.append(h('img', { src: `assets/wappen/${k}.svg`, alt: L(`Wappen des Kantons ${CANTON[k][0]}`, `Coat of arms of the canton of ${CANTON[k][1]}`), width: 44, height: 53 }));
  const names = P.wappen.map((k) => L(CANTON[k][0], CANTON[k][1]));
  const kicker = h('p', { class: 'intro-kicker' }, P.wappen.length > 1
    ? L(`Kantone ${names.join(' und ')}`, `Cantons of ${names.join(' and ')}`)
    : L(`Kanton ${names[0]}`, `Canton of ${names[0]}`));
  const head = h('div', { class: 'ov-head' });
  head.append(arms, kicker);
  const title = splitWords(h('h2', { class: 'intro-title' }), FULLNAME[slug]());
  const role = h('p', { class: 'ov-role rise' });
  role.innerHTML = personaIcon(slug);
  role.append(document.createTextNode(`${NAME[slug]}, ${ROLE[slug]()}`));

  const lenFirst = Number(S.length.first_from.slice(0, 4));
  const startTxt = lenFirst < S.first
    ? L(`Zunge seit ${lenFirst}, Massenbilanz seit ${S.first}`, `Tongue since ${lenFirst}, mass balance since ${S.first}`)
    : L(`Massenbilanz seit ${S.first}, Zunge seit ${lenFirst}`, `Mass balance since ${S.first}, tongue since ${lenFirst}`);
  const mbTxt = L(`${st.mb_last}: ${signed(st.mb_last_mm / 1000, 1)} m Wasser in einem Jahr`, `${st.mb_last}: ${signed(st.mb_last_mm / 1000, 1)} m of water in one year`);
  let stand;
  if (slug === 'pizol') {
    stand = L(`Massenbilanz bis ${st.mb_last}, Zunge bis ${st.length_last} gemessen. Gilt seit 2022 als erloschen.`, `Mass balance measured until ${st.mb_last}, tongue until ${st.length_last}. Considered extinct since 2022.`);
  } else if (st.length_last < 2000) {
    stand = `${mbTxt}. ${L(`Die Zunge wurde nur bis ${st.length_last} gemessen.`, `The tongue was only measured until ${st.length_last}.`)}`;
  } else {
    stand = `${mbTxt}. ${L(`Zunge ${st.length_last}: ${signed(st.length_last_dl, 1)} m`, `Tongue ${st.length_last}: ${signed(st.length_last_dl, 1)} m`)}`;
  }
  const facts = [
    [L('Ort', 'Location'), `${L(P.ort, P.ortEn)}, ${L('bei', 'near')} ${P.near}`],
    [L('Messbeginn', 'Measured since'), startTxt],
    [L('Aktueller Messstand', 'Latest measurement'), stand],
    [L('Höhe', 'Altitude'), L(`${fmt(S.h_range.h_min_m)} bis ${fmt(S.h_range.h_max_m)} m ü. M. (${S.h_range.year})`, `${fmt(S.h_range.h_min_m)} to ${fmt(S.h_range.h_max_m)} m a.s.l. (${S.h_range.year})`)],
    [L('Fläche', 'Area'), `${fmt(inv.area_km2, inv.area_km2 < 1 ? 3 : 1)} km² (${inv.area_year})`],
  ];
  const dl = h('dl', { class: 'facts' });
  facts.forEach(([k, v], i) => {
    const row = h('div', { class: 'fact rise' });
    row.style.transitionDelay = `${i * 70}ms`;
    row.append(h('dt', {}, k), h('dd', {}, v));
    dl.append(row);
  });
  left.append(head, title, role, dl);

  const K = data.karten;
  const outline = K.umrisse[slug];
  const fig = h('figure', { class: 'ov-map rise' });
  const box = h('div', { class: 'map-box', role: 'img', 'aria-label': L(`Karte: Lage des ${NAME[slug]} mit Umriss ${outline.jahr} und bekannten Orten in der Nähe`, `Map: location of the ${NAME[slug]} with its ${outline.jahr} outline and well-known places nearby`) });
  fig.append(box, h('figcaption', { class: 'fig-cap' }, L(
    `Rot: Umriss des ${NAME[slug]} ${outline.jahr} (Gletscherinventar SGI2016, GLAMOS). Karte: swisstopo.`,
    `Red: outline of the ${NAME[slug]} in ${outline.jahr} (Swiss Glacier Inventory SGI2016, GLAMOS). Map: swisstopo.`,
  )));
  wrap.append(left, fig);
  sec.append(wrap);
  return {
    section: sec,
    mountMap: () => createMap(box, {
      key: slug, tiles: K.karten[slug], focus: { rect: K.karten[slug].rect }, outline: outline.rings,
      places: K.orte[slug], label: NAME[slug],
    }),
  };
}

// ---------- Schluss: die anderen Gletscher
function outro(slug, hooks) {
  const sec = h('section', { class: 'band outro' });
  sec.append(splitWords(h('h2', { class: 'outro-title' }), L('Ein Gletscher von vier. Wähl den nächsten.', 'One glacier of four. Pick the next one.')));
  const row = h('div', { class: 'outro-picks' });
  for (const s of SLUGS) {
    const b = h('button', { type: 'button', 'aria-current': String(s === slug) }, NAME[s]);
    b.addEventListener('click', () => hooks.onPick(s));
    row.append(b);
  }
  const back = h('button', { type: 'button' }, L('Zurück zu den Bergen', 'Back to the mountains'));
  back.addEventListener('click', () => hooks.onTop());
  row.append(back);
  sec.append(row);
  return sec;
}
