// Story für EINEN Gletscher (V8): Übersicht (Wappen, Steckbrief, Karte), dann vier Kapitel. Jedes Kapitel ist
// eine hohe Section mit stehender Bühne (V2). Die Schritte wechseln an festen Schwellen (chapter.until).
//   layout 'center' (Massstab, nach Figma): oben mittig Titel, riesige Zeit, Verlust, Zeitachse; darunter die Szene.
//   sonst: links Titel und ein, zwei Sätze, rechts das Diagramm, das sich mit dem Scroll aufbaut.
// V8: Der Gletscher spricht überall in der Ich-Form, unter jedem Diagramm steht «Angaben ohne Gewähr».
// V10: Übersicht mit Karte bündig zur Tabelle; Info-Spalte gleitet ohne Springen (drei Spuren, --text-w).
// V9: Keine Sprecher-Badges mehr (Zitate kommen vom Sticky-Icon unten links, main.js). Jede Seitenbühne hat eine
// dritte Spalte .stage-info direkt neben dem Diagramm: Kurzbeschrieb zu einem Punkt oder «Was zeigt das Diagramm?»
// (js/info.js). Der Massstab erklärt «Woher kommt diese Zahl?» in einer schwebenden Karte, ohne dass sich etwas
// verschiebt. hooks.onSection(key) meldet den Abschnitt in der Bildmitte (intro, scale, bars, length, future).

import { L } from './i18n.js';
import { h, splitWords, onScrollProgress, fmt, signed, prefersReducedMotion } from './util.js';
import { FULLNAME, NAME, MENU_ORDER } from './data.js';
import { GUIDE, tag } from './answers.js';
import { PLACES, CANTON } from './config.js';
import { createMap } from './map.js';
import { personaIcon, personaLine, iAm } from './personas.js';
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
    const b = chapterDom(c, hooks);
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
  // V8: Panel offen und sein Kapitel verlässt den Bildschirm → hooks.onLeave(view) schliesst es
  const leave = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) hooks.onLeave?.(e.target.dataset.view);
  }), { threshold: 0 });
  built.forEach((b) => leave.observe(b.section));
  // V9: welcher Abschnitt steht in der Bildmitte? (für das Zitat am Sticky-Icon)
  const mid = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) hooks.onSection?.(e.target.dataset.section);
  }), { rootMargin: '-48% 0px -48% 0px' });
  ov.section.dataset.section = 'intro';
  built.forEach((b) => { b.section.dataset.section = b.chapter.id; });
  [ov.section, ...built.map((b) => b.section)].forEach((el) => mid.observe(el));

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
    /** Info-Spalte und Bühne eines Kapitels (js/info.js) */
    infoOf: (view) => { const b = built.find((x) => x.chapter.view === view); return b?.info ? { el: b.info, stage: b.stage, section: b.section } : null; },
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
      leave.disconnect();
      mid.disconnect();
      window.removeEventListener('resize', onResize);
    },
  };
}

/** «Angaben ohne Gewähr» unter jedem Diagramm, mit der Quelle */
/**
 * V15: links die Beschriftung der y-Achse (c.axisLabel) und die Quelle, rechts «Angaben ohne Gewähr», bündig mit der
 * letzten Jahreszahl der x-Achse (charts/frame.js alignNote setzt --note-r)
 */
function figNote(c) {
  const parts = (c.note || L('Daten: GLAMOS 2025 · Angaben ohne Gewähr', 'Data: GLAMOS 2025 · No guarantee')).split(' · ');
  const warn = /Gewähr|guarantee/.test(parts[parts.length - 1]) ? parts.pop() : '';
  const p = h('p', { class: `fig-note${c.layout === 'center' ? '' : ' fig-note--split'}` });
  if (c.layout === 'center') { p.textContent = [...parts, warn].filter(Boolean).join(' · '); return p; }
  p.append(h('span', { class: 'fig-note-l' }, [c.axisLabel, ...parts].filter(Boolean).join(' · ')), h('span', { class: 'fig-note-r' }, warn));
  return p;
}

// ---------- Kapitel: Section, Bühne, Schritte, Diagramm
function chapterDom(c, hooks) {
  const section = h('section', { class: `chapter${c.layout === 'center' ? ' chapter--center' : ''}`, id: `k-${c.id}`, 'data-view': c.view || c.id });
  section.style.height = `${c.height}svh`;
  const b = c.layout === 'center' ? centerDom(c, section) : sideDom(c, section, hooks);
  // Sprung an eine Stelle im Kapitel (Zeitachse im Massstab): p = Fortschritt 0…1
  b.api.jumpTo = (p) => {
    const r = section.getBoundingClientRect();
    window.scrollTo({ top: window.scrollY + r.top + p * (section.offsetHeight - window.innerHeight), behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  };
  return b;
}

/**
 * Bühne nach Figma: Zeit und Verlust mittig gross, darunter ein klarer Satz pro Schritt (V9), die Szene, darunter
 * die Zeitachse (V9: unter den Objekten) und «Woher kommt diese Zahl?» als schwebende Karte.
 */
function centerDom(c, section) {
  const stage = h('div', { class: 'stage stage--center' });
  const head = h('div', { class: 'sc-head', 'aria-live': 'polite' });
  const el = {
    kicker: h('p', { class: 'sc-kicker' }),
    time: h('p', { class: 'sc-time' }),
    loss: h('p', { class: 'sc-loss' }),
    line: h('p', { class: 'sc-line' }),
    axis: h('div', { class: 'sc-axis', role: 'group' }),
  };
  head.append(el.kicker, el.time, el.loss, el.line);
  const fig = h('figure', { class: 'fig fig--scene' });
  const box = h('div', { class: 'fig-box' });
  fig.append(box);
  const foot = h('div', { class: 'sc-foot' });
  if (c.guide) foot.append(popGuide(c));
  foot.append(figNote(c));
  stage.append(head, fig, el.axis, foot);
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

/** Text der Erklärung eines Kapitels (GUIDE-Schlüssel oder eigenes Paar) */
export const guideText = (c) => L(...(typeof c.guide === 'string' ? GUIDE[c.guide] : c.guide));

/** «+ Was zeigt das Diagramm?»: öffnet die Erklärung in der Info-Spalte neben dem Diagramm (js/info.js) */
function guideEl(c, hooks) {
  const btn = h('button', { type: 'button', class: 'guide-btn', 'aria-expanded': 'false' });
  btn.append(h('i', { 'aria-hidden': 'true' }), document.createTextNode(c.guideLabel || L('Was zeigt das Diagramm?', 'What does the chart show?')));
  btn.addEventListener('click', () => hooks.onGuide?.(c.view, btn, guideText(c)));
  const gw = h('div', { class: 'guide' });
  gw.append(btn);
  return gw;
}

/** Massstab: Erklärung als schwebende Karte über dem Knopf; es verschiebt sich nichts */
function popGuide(c) {
  const id = `g-${c.id}`;
  const btn = h('button', { type: 'button', class: 'guide-btn', 'aria-expanded': 'false', 'aria-controls': id });
  btn.append(h('i', { 'aria-hidden': 'true' }), document.createTextNode(c.guideLabel || L('Woher kommt diese Zahl?', 'Where does this number come from?')));
  const card = h('div', { class: 'guide-pop', id, role: 'note', hidden: '' });
  const close = h('button', { type: 'button', class: 'guide-pop-x', 'aria-label': L('Schliessen', 'Close') }, '×');
  card.append(h('p', {}, guideText(c)), close);
  const set = (open) => { card.hidden = !open; btn.setAttribute('aria-expanded', String(open)); };
  btn.addEventListener('click', () => set(card.hidden));
  close.addEventListener('click', () => { set(false); btn.focus(); });
  card.addEventListener('keydown', (e) => { if (e.key === 'Escape') { set(false); btn.focus(); } });
  document.addEventListener('pointerdown', (e) => { if (!card.hidden && !e.target.closest('.guide')) set(false); });
  const gw = h('div', { class: 'guide guide--pop' });
  gw.append(btn, card);
  return gw;
}

function sideDom(c, section, hooks) {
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
  /**
   * V14: Ist das längste Wort eines Titels breiter als die Spalte («Underestimated.» beim Zeichnen), wird der Titel so
   * weit verkleinert, dass es ganz passt (höchstens auf 60 %). Sonst würde es abgeschnitten oder mitten im Wort brechen.
   */
  const fitTitle = (t) => {
    t.style.fontSize = '';
    const avail = t.clientWidth;
    if (!avail) return;
    t.classList.add('is-measuring');
    const widest = Math.max(0, ...[...t.querySelectorAll('.w > span')].map((w) => w.getBoundingClientRect().width));
    t.classList.remove('is-measuring');
    if (widest > avail) t.style.fontSize = `${(parseFloat(getComputedStyle(t).fontSize) * Math.max(0.6, (avail - 2) / widest)).toFixed(1)}px`;
  };
  /** Höhe der Schrittliste = höchster Schritt (die Schritte liegen übereinander) */
  const fit = () => {
    for (const li of lis) fitTitle(li.querySelector('.step-title'));
    ol.style.height = `${Math.max(...lis.map((li) => li.scrollHeight))}px`;
  };
  // Wird die Textspalte schmaler (Zeichnen: breite Bühne), brechen die Texte anders um: neu messen.
  // V10: Die Breite gilt als --text-w für Text und Info-Spalte (CSS). Solange die Info offen ist oder gerade
  // auf- oder zugeht (stage._busyUntil, js/info.js), bleibt sie stehen: so bricht beim Gleiten nichts um.
  let colW = 0, recheck = 0;
  const measureText = () => {
    const wait = (stage._busyUntil || 0) - performance.now();
    clearTimeout(recheck);
    if (wait > 0) { recheck = setTimeout(measureText, wait + 30); return; }
    if (stage.classList.contains('has-info')) return;
    const w = Math.round(textCol.getBoundingClientRect().width);
    if (w && w !== colW) { colW = w; stage.style.setProperty('--text-w', `${w}px`); fit(); }
  };
  new ResizeObserver(measureText).observe(textCol);
  // V15 (Handy): Ist der Text höher als seine Zeile, scrollt er dort (CSS). Unten blendet er aus, solange noch etwas kommt.
  const markMore = () => textCol.classList.toggle('is-more', textCol.scrollHeight - textCol.clientHeight - textCol.scrollTop > 4);
  textCol.addEventListener('scroll', markMore, { passive: true });
  new ResizeObserver(markMore).observe(ol);
  if (c.guide) textCol.append(guideEl(c, hooks));
  const fig = h('figure', { class: 'fig' });
  // V8: ohne caption (Zunge) keine Zeile über dem Diagramm
  const cap = h('figcaption', { class: 'fig-cap' }, c.caption || '');
  if (!c.caption) cap.hidden = true;
  const box = h('div', { class: 'fig-box' });
  fig.append(cap, box, figNote(c));
  // V9: dritte Spalte für Kurzbeschrieb oder Erklärung, im Stil der linken Spalte (js/info.js füllt sie)
  const info = h('aside', { class: 'stage-info', hidden: '', 'aria-live': 'polite' });
  stage.append(textCol, fig, info);
  section.append(stage);

  let cur = -1;
  /** V14: zeigen zwei Schritte denselben Titel und Text (Zunge nach «Prüfen»), wechselt der Schritt ohne Einblenden */
  const same = (a, b) => a && b && a.querySelector('.step-title').textContent === b.querySelector('.step-title').textContent
    && a.querySelector('.step-text').innerHTML === b.querySelector('.step-text').innerHTML;
  function setStep(i) {
    if (i === cur) return;
    const instant = same(lis[cur], lis[i]);
    cur = i;
    if (!instant && textCol.scrollTop) textCol.scrollTop = 0;   // V15 (Handy): neuer Schritt beginnt oben
    requestAnimationFrame(markMore);
    if (instant) {
      const li = lis[i];
      li.classList.add('instant');
      li.classList.add('in'); li.querySelector('.step-title').classList.add('in');
      requestAnimationFrame(() => requestAnimationFrame(() => li.classList.remove('instant')));
    }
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
    setText(i, html) {
      const el = lis[i].querySelector('.step-text');
      const probe = document.createElement('p'); probe.innerHTML = html;
      if (el.innerHTML === probe.innerHTML) return;   // V14: unverändert, nichts neu aufbauen
      el.innerHTML = html; fit();
    },
    setTitle(i, text) {
      const t = lis[i].querySelector('.step-title');
      if (t.textContent.trim() === text.trim().replace(/\s+/g, ' ')) return;   // V14: unverändert, Wörter nicht neu einblenden
      const wasIn = t.classList.contains('in');
      splitWords(t, text);
      if (wasIn) requestAnimationFrame(() => requestAnimationFrame(() => t.classList.add('in')));
      fit();
    },
    setCaption(text) { if (cap.textContent !== text) cap.textContent = text; cap.hidden = !text; },
    fit,
  };
  return {
    section, box, api, chapter: c, fit, info, stage,
    progress(p) {
      // V14: Ein Kapitel kann das Weiterscrollen sperren (Zunge: erst zeichnen). Dann zurück an die Grenze.
      const mp = c.maxP?.();
      if (mp != null && p > mp) {
        const r = section.getBoundingClientRect();
        window.scrollTo({ top: window.scrollY + r.top + mp * (section.offsetHeight - window.innerHeight), behavior: 'instant' });
        c.onBlocked?.();
        p = mp;
      }
      const i = c.until.findIndex((u) => p < u);
      setStep(i === -1 ? c.steps.length - 1 : i);
      c.render(p, cur);
    },
  };
}

// ---------- Übersicht: Kanton, Name (V15: in Akzentfarbe, ohne Wappen), Steckbrief, Karte mit Umriss (ersetzt die Zahlenkarten aus V6)
function overview(data, G, slug) {
  const S = G.summary, P = PLACES[slug], st = G.v7.status, inv = S.inventory;
  const sec = h('section', { class: 'band fade', id: 'intro' });
  const wrap = h('div', { class: 'overview' });
  const left = h('div', { class: 'ov-text' });

  // V15: ohne Kantonswappen, nur der Kanton als Zeile über dem Namen
  const names = P.wappen.map((k) => L(CANTON[k][0], CANTON[k][1]));
  const kicker = h('p', { class: 'intro-kicker' }, P.wappen.length > 1
    ? L(`Kantone ${names.join(' und ')}`, `Cantons of ${names.join(' and ')}`)
    : L(`Kanton ${names[0]}`, `Canton of ${names[0]}`));
  const head = h('div', { class: 'ov-head' });
  head.append(kicker);
  const title = splitWords(h('h2', { class: 'intro-title' }), FULLNAME[slug]());
  // V8: Ich-Form. Grosse Zeile «Ich bin der Aletsch, der Archivar.» mit Icon, darunter der Charakter in zwei Sätzen
  const role = h('p', { class: 'ov-role rise' });
  role.innerHTML = personaIcon(slug);
  role.append(h('span', {}, iAm(slug)));
  const intro = h('p', { class: 'ov-intro rise' }, personaLine(data, slug));

  const lenFirst = Number(S.length.first_from.slice(0, 4));
  const startTxt = lenFirst < S.first
    ? L(`Meine Zunge seit ${lenFirst}, meine Massenbilanz seit ${S.first}`, `My tongue since ${lenFirst}, my mass balance since ${S.first}`)
    : L(`Meine Massenbilanz seit ${S.first}, meine Zunge seit ${lenFirst}`, `My mass balance since ${S.first}, my tongue since ${lenFirst}`);
  const mbTxt = L(`${st.mb_last} verlor ich ${signed(st.mb_last_mm / 1000, 1)} m Wasser in einem Jahr`, `In ${st.mb_last} I lost ${signed(st.mb_last_mm / 1000, 1)} m of water in one year`);
  let stand;
  if (slug === 'pizol') {
    stand = L(`Meine Massenbilanz wurde bis ${st.mb_last} gemessen, meine Zunge bis ${st.length_last}. Seit 2022 gelte ich als erloschen.`, `My mass balance was measured until ${st.mb_last}, my tongue until ${st.length_last}. Since 2022 I have been considered extinct.`);
  } else if (st.length_last < 2000) {
    stand = `${mbTxt}. ${L(`Meine Zunge wurde nur bis ${st.length_last} gemessen.`, `My tongue was only measured until ${st.length_last}.`)}`;
  } else {
    stand = `${mbTxt}. ${L(`Meine Zunge ${st.length_last}: ${signed(st.length_last_dl, 1)} m`, `My tongue in ${st.length_last}: ${signed(st.length_last_dl, 1)} m`)}`;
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
  left.append(head, title, role, intro);

  const K = data.karten;
  const outline = K.umrisse[slug];
  const fig = h('figure', { class: 'ov-map rise' });
  const box = h('div', { class: 'map-box', role: 'img', 'aria-label': L(`Karte: wo ich liege, mit meinem Umriss ${outline.jahr} und bekannten Orten in der Nähe`, `Map: where I lie, with my ${outline.jahr} outline and well-known places nearby`) });
  fig.append(box, h('figcaption', { class: 'fig-cap' }, L(
    `Markiert: mein Umriss ${outline.jahr} (Gletscherinventar SGI2016, GLAMOS). Karte: swisstopo. Angaben ohne Gewähr.`,
    `Marked: my outline in ${outline.jahr} (Swiss Glacier Inventory SGI2016, GLAMOS). Map: swisstopo. No guarantee.`,
  )));
  // V10: Karte genau so hoch wie die Tabelle (Raster: Text oben links, Tabelle unten links, Karte unten rechts)
  wrap.append(left, dl, fig);
  sec.append(wrap);
  return {
    section: sec,
    mountMap: () => createMap(box, {
      key: slug, tiles: K.karten[slug], focus: { rect: K.karten[slug].rect }, outline: outline.rings,
      places: K.orte[slug], label: NAME[slug], fit: 0.8,
    }),
  };
}

// ---------- Schluss: die anderen Gletscher
function outro(slug, hooks) {
  const sec = h('section', { class: 'band outro' });
  sec.append(splitWords(h('h2', { class: 'outro-title' }), L(`Ich bin einer von vier. Lern die anderen kennen.`, `I am one of four. Meet the others.`)));
  const row = h('div', { class: 'outro-picks' });
  for (const s of MENU_ORDER) {   // V15: gleiche Reihenfolge wie die Kopfzeile
    const b = h('button', { type: 'button', 'aria-current': String(s === slug) });
    const ic = h('span', { class: 'pick-icon', 'aria-hidden': 'true' });
    ic.innerHTML = personaIcon(s);
    b.append(ic, h('span', {}, NAME[s]));
    b.addEventListener('click', () => hooks.onPick(s));
    row.append(b);
  }
  // V15: kein Knopf «Zurück zu den Bergen» mehr: weiterscrollen führt über den Loop zurück (Hinweis am Seitenende)
  sec.append(row);
  return sec;
}
