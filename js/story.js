// Story für EINEN Gletscher: Kopf mit Zahlenraster, dann wenige Kapitel. Jedes Kapitel ist eine hohe
// Section mit stehender Bühne (V2): links Titel und ein, zwei Sätze, rechts das Diagramm, das sich mit
// dem Scroll selbst aufbaut. Die Schritte wechseln an festen Schwellen (chapter.until).

import { L } from './i18n.js';
import { h, splitWords, onScrollProgress, fmt, signed } from './util.js';
import { FULLNAME, NAME, SLUGS } from './data.js';
import { GUIDE, tag } from './answers.js';
import { scaleChapter } from './charts/scale.js';
import { cumChapter } from './charts/cum.js';
import { barsChapter } from './charts/bars.js';
import { lengthChapter, hasLength } from './charts/length.js';
import { futureChapter } from './charts/future.js';

export const VIEWS = ['cum', 'bars', 'length', 'future'];
const stores = {};   // Prognose pro Gletscher, bleibt beim Sprachwechsel erhalten

export function buildStory(root, data, slug, hooks) {
  const G = data[slug];
  const short = NAME[slug];
  const store = (stores[slug] ||= {});
  const ctx = { data, slug, G, short, store, onHotspot: hooks.onHotspot, ariaFor: (view) => (hs) => tag(data, slug, view, hs) };
  const chapters = [scaleChapter(ctx), cumChapter(ctx), barsChapter(ctx)];
  if (hasLength(G)) chapters.push(lengthChapter(ctx));
  chapters.push(futureChapter(ctx));

  const offs = [];
  const parts = [intro(data, G, slug)];
  const built = chapters.map((c) => {
    const b = chapterDom(c);
    parts.push(b.section);
    return b;
  });
  parts.push(outro(slug, hooks));
  root.replaceChildren(...parts);

  // erst einhängen, dann messen und zeichnen
  for (const b of built) {
    b.chapter.mount(b.box, b.api);
    b.fit();
    offs.push(onScrollProgress(b.section, (p) => b.progress(p)));
  }
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }), { threshold: 0.2 });
  root.querySelectorAll('.intro .reveal, .intro .rise, .outro .reveal').forEach((el) => io.observe(el));

  let rt = 0;
  const onResize = () => {
    clearTimeout(rt);
    rt = setTimeout(() => built.forEach((b) => { b.chapter.resize?.(); b.fit(); }), 120);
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
      io.disconnect();
      window.removeEventListener('resize', onResize);
    },
  };
}

// ---------- Kapitel: Section, Bühne, Schritte, Diagramm
function chapterDom(c) {
  const section = h('section', { class: 'chapter', id: `k-${c.id}`, 'data-view': c.view || c.id });
  section.style.height = `${c.height}svh`;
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
  const guide = c.guide ? (typeof c.guide === 'string' ? GUIDE[c.guide] : c.guide) : null;
  if (guide) {
    const id = `g-${c.id}`;
    const btn = h('button', { type: 'button', class: 'guide-btn', 'aria-expanded': 'false', 'aria-controls': id });
    btn.append(h('i', { 'aria-hidden': 'true' }, '+'), document.createTextNode(c.id === 'scale' ? L('Wie ist das gerechnet?', 'How is this calculated?') : L('Was zeigt das Diagramm?', 'What does the chart show?')));
    const txt = h('p', { class: 'guide-text', id, hidden: '' }, L(...guide));
    btn.addEventListener('click', () => {
      const open = txt.hidden;
      txt.hidden = !open;
      btn.setAttribute('aria-expanded', String(open));
      fit();
    });
    const gw = h('div', { class: 'guide' });
    gw.append(btn, txt);
    textCol.append(gw);
  }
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
  /** Höhe der Schrittliste = höchster Schritt (die Schritte liegen übereinander) */
  function fit() { ol.style.height = `${Math.max(...lis.map((li) => li.scrollHeight))}px`; }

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

// ---------- Kopf: Name, zwei Sätze, Zahlenraster (Tres Mares: 2 Spalten, rechte versetzt)
function intro(data, G, slug) {
  const S = G.summary;
  const sec = h('section', { class: 'band fade', id: 'intro' });
  const wrap = h('div', { class: 'intro' });
  const left = h('div');
  left.append(
    h('p', { class: 'intro-kicker' }, L(`Kanton ${G.canton}, gewogen seit ${S.first}`, `Canton of ${G.canton}, weighed since ${S.first}`)),
    splitWords(h('h2', { class: 'intro-title' }), FULLNAME[slug]()),
  );
  const inv = S.inventory;
  const l1 = h('p', { class: 'intro-lead rise' }, L(
    `${fmt(inv.area_km2, inv.area_km2 < 1 ? 3 : 1)} km² Eis (${inv.area_year}), von ${fmt(S.h_range.h_min_m)} bis ${fmt(S.h_range.h_max_m)} m über Meer.`,
    `${fmt(inv.area_km2, inv.area_km2 < 1 ? 3 : 1)} km² of ice (${inv.area_year}), from ${fmt(S.h_range.h_min_m)} to ${fmt(S.h_range.h_max_m)} m above sea level.`,
  ));
  const l2 = h('p', { class: 'intro-lead rise' }, L(
    'Scroll weiter: ein Jahr Eisverlust im Massstab, die ganze Messreihe, und deine eigene Prognose.',
    'Keep scrolling: one year of ice loss to scale, the whole record, and your own forecast.',
  ));
  left.append(l1, l2);

  const cards = h('div', { class: 'cards' });
  const card = (num, unit, text) => {
    const c = h('div', { class: 'card rise' });
    const n = h('p', { class: 'card-num' }, num);
    if (unit) n.append(h('small', {}, unit));
    c.append(n, h('p', { class: 'card-text' }, text));
    cards.append(c);
  };
  card(signed(S.cumulative_m_we, 1), ' m', S.gaps.length
    ? L(`Wasser seit ${S.first}, über die ganze Fläche (ohne ${S.gaps.join(' und ')})`, `of water since ${S.first}, across the whole glacier (without ${S.gaps.join(' and ')})`)
    : L(`Wasser seit ${S.first}, über die ganze Fläche verteilt`, `of water since ${S.first}, spread across the whole glacier`));
  if (S.last_positive_year) card(fmt(S.negative_streak_years), '', L(`Jahre in Folge Minus, seit dem letzten Plus ${S.last_positive_year}`, `years of loss in a row since the last gain in ${S.last_positive_year}`));
  else card(`${S.n}/${S.n}`, '', L(`Messjahre im Minus, ${S.first} bis ${S.last}`, `measured years with a loss, ${S.first} to ${S.last}`));
  if (hasLength(G)) {
    const y0 = G.length[0].from.slice(0, 4);
    card(signed(S.length.cum_m / 1000, 1), ' km', L(`Zunge seit ${y0}`, `tongue since ${y0}`));
  }
  else {
    const most = SLUGS.every((o) => data[o].summary.positive_years.length <= S.positive_years.length);
    card(fmt(S.positive_years.length), '', most
      ? L(`Jahre mit Plus seit ${S.first}, mehr als bei den anderen drei`, `years with a gain since ${S.first}, more than the other three`)
      : L(`Jahre mit Plus seit ${S.first}`, `years with a gain since ${S.first}`));
  }
  card(signed(-Math.abs(S.volume.area_change_pct), 1), ' %', L(`Fläche seit ${S.volume.from.slice(0, 4)}`, `area since ${S.volume.from.slice(0, 4)}`));
  cards.querySelectorAll('.card').forEach((c, i) => { c.style.transitionDelay = `${(i % 4) * 90}ms`; });
  wrap.append(left, cards);
  sec.append(wrap);
  return sec;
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
