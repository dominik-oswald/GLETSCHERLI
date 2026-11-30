// Das zentrale Diagramm: EIN SVG in der Mitte der Bühne, das sich von Schritt zu Schritt verwandelt.
// Jedes Messjahr ist ein Element, das von Ansicht zu Ansicht wandert:
//   Raster (ein Quadrat pro Jahr) → Balken (wie viel) → Winter/Sommer (warum) → Punkte auf der
//   Summenkurve → Balkenpaare mit dem Pizol.
// Dazu kommen eigene Ansichten: Fläche im Massstab, Schneegrenze am Berg, Länge der Zunge, Szenarien.
//
// Gezeichnet wird in echten Pixeln (viewBox = Grösse des Elements), damit die Schrift auf jedem
// Bildschirm lesbar bleibt. Bei Grössenänderung wird ohne Animation neu gesetzt.
//
//   const chart = createChart(figure, data, { onPick, onGuessDone });
//   chart.show('bars', { … });   chart.highlight({ kind: 'mb', slug: 'aletsch', year: 1921 });

import { svgEl, svgText, h, fmt, signed, clamp, prefersReducedMotion } from './util.js';
import { animate, place, tweenValue, ease } from './tween.js';
import { L, onLang } from './i18n.js';
import { lossBin, ramp, RAMP_HEX } from './data.js';

const DUR = 800;
const M = { l: 58, r: 22, t: 34, b: 40 };

const lin = (d0, d1, r0, r1) => {
  const f = (v) => r0 + ((v - d0) / (d1 - d0)) * (r1 - r0);
  f.inv = (p) => d0 + ((p - r0) / (r1 - r0)) * (d1 - d0);
  return f;
};
/** Meter-Beschriftung für mm-Achsen: −2000 → «−2 m» */
const mTick = (v) => (v === 0 ? '0' : `${signed(v / 1000)} m`);

export function createChart(fig, data, hooks = {}) {
  const svg = fig.querySelector('[data-chart]');
  const titleEl = fig.querySelector('[data-chart-title]');
  const legendEl = fig.querySelector('[data-chart-legend]');
  const controlsEl = fig.querySelector('[data-chart-controls]');
  const tipEl = fig.querySelector('[data-chart-tip]');
  const still = prefersReducedMotion();

  const defs = svgEl('defs', {}, svg);
  const hatch = svgEl('pattern', { id: 'hatch', width: 6, height: 6, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, defs);
  svgEl('rect', { width: 6, height: 6, fill: 'var(--paper-2)' }, hatch);
  svgEl('line', { x1: 0, y1: 0, x2: 0, y2: 6, stroke: 'var(--ink-2)', 'stroke-width': 1.6 }, hatch);
  const plotClip = svgEl('clipPath', { id: 'plotclip' }, defs);
  const plotClipRect = svgEl('rect', {}, plotClip);

  const gAxis = svgEl('g', {}, svg);
  const gBack = svgEl('g', {}, svg);
  const gMarks = svgEl('g', { class: 'c-marks' }, svg);
  const gExtra = svgEl('g', {}, svg);
  const gAnno = svgEl('g', {}, svg);
  const gFocus = svgEl('g', { class: 'c-focus' }, svg);
  const hoverRing = svgEl('rect', { class: 'c-ring c-ring--hover', visibility: 'hidden', rx: 2 }, gFocus);
  const pickRing = svgEl('rect', { class: 'c-ring c-ring--pick', visibility: 'hidden', rx: 2 }, gFocus);

  let W = 0, H = 0, P = { x: 0, y: 0, w: 0, h: 0 };
  let view = null, params = {}, points = [], active = -1, pickedKey = null;
  let stopTween = () => {};
  const S = {}; // Zustand einzelner Ansichten (Schätzung, Schneegrenze, Zoom …)

  // ---------- Ein Element pro Messjahr und Gletscher: Winter-, Haupt- und Jahresstrich
  const marks = { aletsch: [], pizol: [] };
  for (const slug of ['aletsch', 'pizol']) {
    for (const x of data[slug].massbalance) {
      const g = svgEl('g', {}, gMarks);
      const win = svgEl('rect', { class: 'm', x: 0, y: 0, width: 0, height: 0 }, g);
      const net = svgEl('rect', { class: 'm', x: 0, y: 0, width: 0, height: 0 }, g);
      const tick = svgEl('rect', { class: 'm', x: 0, y: 0, width: 0, height: 0 }, g);
      for (const r of [win, net, tick]) r.style.opacity = 0;
      marks[slug].push({ slug, d: x, year: x.year, win, net, tick });
    }
  }
  const A = marks.aletsch, Pz = marks.pizol;
  const NAME = { aletsch: 'Aletsch', pizol: 'Pizol' };
  const slugOf = (pr) => pr.slug || 'aletsch';
  const otherMarks = (slug) => (slug === 'aletsch' ? Pz : A);
  const COL = {
    aletsch: { win: 'var(--win)', net: 'var(--aletsch)', line: 'sw--line-a' },
    pizol: { win: 'var(--p-win)', net: 'var(--pizol)', line: 'sw--line-p' },
  };

  function paint(el, { fill = 'transparent', stroke = 'none', sw = 0, op = 1, delay = 0 } = {}) {
    el.style.transitionDelay = `${delay}ms`;
    el.style.fill = fill;
    el.style.stroke = stroke;
    el.style.strokeWidth = sw;
    el.style.opacity = op;
  }
  let anim = true;
  const go = (el, attrs, delay = 0, dur = DUR) => (anim ? animate(el, attrs, { dur, delay }) : place(el, attrs));
  const box = (x, y, w, hh, sw = 0) => ({ x: x + sw / 2, y: y + sw / 2, width: Math.max(0, w - sw), height: Math.max(0, hh - sw) });

  // ---------- Ebenen für Achsen und Anmerkungen: alte ausblenden, neue einblenden
  function fresh(parent, instant = !anim) {
    for (const old of [...parent.children]) {
      if (instant) { old.remove(); continue; }
      old.classList.remove('is-in');
      old.classList.add('is-out');
      setTimeout(() => old.remove(), 450);
    }
    const g = svgEl('g', { class: 'c-layer' }, parent);
    if (!instant) requestAnimationFrame(() => requestAnimationFrame(() => g.classList.add('is-in')));
    else g.classList.add('is-in');
    return g;
  }

  function yAxis(g, y, ticks, label, title) {
    for (const t of ticks) {
      if (t === 0) svgEl('line', { class: 'c-zero', x1: P.x, x2: P.x + P.w, y1: y(t), y2: y(t) }, g);
      svgText(g, { class: 'c-tick', x: P.x - 8, y: y(t) + 4, 'text-anchor': 'end' }, label(t));
    }
    if (title) svgText(g, { class: 'c-axis-title', x: P.x - 8, y: P.y - 14, 'text-anchor': 'start' }, title);
  }
  function xYears(g, x, years) {
    for (const yr of years) svgText(g, { class: 'c-tick', x: x(yr), y: P.y + P.h + 22, 'text-anchor': 'middle' }, String(yr));
  }
  /** Anmerkung mit Führungslinie. Text mit Papier-Rand, damit er über Balken lesbar bleibt. */
  function callout(g, { x, y, dx = 0, dy = -24, text, sub, anchor = 'middle', strong = false }) {
    const tx = clamp(x + dx, P.x + 4, P.x + P.w - 4);
    const ty = y + dy;
    const a = anchor === 'auto' ? (tx > P.x + P.w * 0.8 ? 'end' : tx < P.x + P.w * 0.2 ? 'start' : 'middle') : anchor;
    const cg = svgEl('g', { class: 'c-callout' }, g);
    svgEl('line', { class: 'c-leader', x1: x, y1: y, x2: tx, y2: ty + (dy < 0 ? 4 : -12) }, cg);
    svgText(cg, { class: `c-anno ${strong ? 'c-anno--strong' : ''}`, x: tx, y: dy < 0 ? ty - (sub ? 14 : 0) : ty, 'text-anchor': a }, text);
    if (sub) svgText(cg, { class: 'c-anno c-anno--sub', x: tx, y: (dy < 0 ? ty - 14 : ty) + 15, 'text-anchor': a }, sub);
    return cg;
  }

  // ---------- Kopf: Titel und Legende
  function head(title, legend = []) {
    titleEl.textContent = title;
    legendEl.replaceChildren(...legend.map((e) => {
      const k = h('span', { class: 'key' });
      if (e.ramp) {
        const r = h('span', { class: 'sw-ramp', 'aria-hidden': 'true' });
        for (const c of e.ramp) { const i = h('i'); i.style.background = c; r.append(i); }
        k.append(r);
      } else {
        const i = h('i', { class: `sw ${e.cls || ''}`, 'aria-hidden': 'true' });
        if (e.fill) i.style.background = e.fill;
        k.append(i);
      }
      k.append(h('span', {}, e.text));
      return k;
    }));
  }
  function controls(...nodes) { controlsEl.replaceChildren(...nodes); controlsEl.hidden = !nodes.length; }

  // ---------- Hilfsfunktionen für die Jahres-Elemente
  function hideMarks(list, y0 = P.y + P.h) {
    for (const m of list) {
      for (const r of [m.win, m.net, m.tick]) {
        paint(r, { fill: r.style.fill || 'transparent', op: 0 });
        go(r, { y: y0, height: 0 });
      }
    }
  }
  const yearX = (first, n) => {
    const step = P.w / n;
    return { step, x: (yr) => P.x + (yr - first + 0.5) * step };
  };

  // =====================================================================================
  // Ansichten
  // =====================================================================================
  const VIEWS = {};

  // ---------- Fläche im richtigen Verhältnis
  VIEWS.intro = {
    title: () => L('Fläche im richtigen Verhältnis (GLAMOS-Gletscherliste)', 'Area to scale (GLAMOS glacier inventory)'),
    legend: () => [{ fill: 'var(--aletsch)', text: 'Aletsch, 2023' }, { fill: 'var(--pizol)', text: 'Pizol, 2022' }, { cls: 'sw--dashed', text: L('Pizol 1961', 'Pizol 1961') }],
    enter() { hideMarks(A); hideMarks(Pz); },
    layout(pr, first) {
      fresh(gAxis); fresh(gAnno);
      const g = extra('intro', buildIntro);
      const areaA = data.aletsch.inventory.area_km2, areaP = data.pizol.inventory.area_km2, area61 = data.pizol.volume[0].area_start_km2;
      const S0 = Math.min(P.h * 0.86, P.w * 0.56);
      const ax = P.x + Math.max(0, (P.w * 0.6 - S0) / 2), ay = P.y + (P.h - S0) / 2;
      const s = S0 * Math.sqrt(areaP / areaA);
      const px = ax + S0 + Math.min(70, P.w * 0.08), py = ay + S0 - s;
      const R = Math.max(40, Math.min(P.h * 0.26, (P.x + P.w - px) * 0.42));
      const mx = Math.min(P.x + P.w - R - 6, px + R * 1.35), my = ay + R + 34;
      const side61 = R * 1.25, sideNow = side61 * Math.sqrt(areaP / area61);
      const lx = mx - side61 / 2, ly = my + side61 / 2;

      const { a, p, leader, lens, lensCircle, l61, lNow, labA, labP, labA2 } = g.parts;
      const intro = anim && first;
      if (intro) { place(p, box(px, ay + S0 - S0 * 0.45, S0 * 0.45, S0 * 0.45)); place(a, box(ax, ay + S0, 0, 0)); }
      go(a, box(ax, ay, S0, S0), 0, 900);
      go(p, box(px, py, Math.max(2.5, s), Math.max(2.5, s)), intro ? 1100 : 0, 1300);
      leader.setAttribute('d', `M${px + s / 2},${py - 3} L${mx - R * 0.71},${my + R * 0.71}`);
      place(lensCircle, { cx: mx, cy: my, r: R });
      g.clip.setAttribute('cx', mx); g.clip.setAttribute('cy', my); g.clip.setAttribute('r', R - 1);
      place(l61, box(lx, ly - side61, side61, side61, 1.5));
      place(lNow, box(lx, ly - sideNow, sideNow, sideNow));
      labA.setAttribute('x', ax); labA.setAttribute('y', ay + S0 + 22);
      labA2.setAttribute('x', ax); labA2.setAttribute('y', ay + S0 + 40);
      const lr = Math.min(P.x + P.w, mx + R);
      labP.setAttribute('x', lr); labP.setAttribute('y', my - R - 28);
      labP.setAttribute('text-anchor', 'end');
      g.parts.labP2.setAttribute('x', lr); g.parts.labP2.setAttribute('y', my - R - 12);
      g.parts.labP2.setAttribute('text-anchor', 'end');
      g.parts.lab61.setAttribute('x', lx + 6); g.parts.lab61.setAttribute('y', ly - side61 + 16);
      g.parts.labNow.setAttribute('x', lx + sideNow + 6); g.parts.labNow.setAttribute('y', ly - 4);
      lens.style.transitionDelay = intro ? '2200ms' : '0ms';
      leader.style.transitionDelay = lens.style.transitionDelay;
      if (intro) {
        lens.style.opacity = 0; leader.style.opacity = 0;
        requestAnimationFrame(() => requestAnimationFrame(() => { lens.style.opacity = 1; leader.style.opacity = 1; }));
      } else { lens.style.opacity = 1; leader.style.opacity = 1; }
      labA.textContent = L('Grosser Aletschgletscher', 'Great Aletsch Glacier');
      labA2.textContent = `${fmt(areaA, 1)} km² (2023)`;
      labP.textContent = L('Pizol, vergrössert', 'Pizol, magnified');
      g.parts.labP2.textContent = L(`${fmt(areaP, 3)} km² (2022), 1961: ${fmt(area61, 2)} km²`, `${fmt(areaP, 3)} km² (2022), 1961: ${fmt(area61, 2)} km²`);
      g.parts.lab61.textContent = '1961';
      g.parts.labNow.textContent = '2022';
      points = [
        { kind: 'intro', slug: 'aletsch', x: ax + S0 / 2, y: ay + S0 / 2, hit: { x: ax, y: ay, w: S0, h: S0 }, ring: { x: ax, y: ay, w: S0, h: S0 }, tip: () => ({ title: 'Aletsch', value: `${fmt(areaA, 1)} km²` }) },
        { kind: 'intro', slug: 'pizol', x: mx, y: my, hit: { x: mx - R, y: my - R, w: 2 * R, h: 2 * R + 30 }, ring: { x: px - 4, y: py - 4, w: s + 8, h: s + 8 }, tip: () => ({ title: 'Pizol', value: `${fmt(areaP, 3)} km²` }) },
      ];
    },
  };
  function buildIntro(g) {
    const a = svgEl('rect', { class: 'x-a' }, g);
    const p = svgEl('rect', { class: 'x-p' }, g);
    const leader = svgEl('path', { class: 'c-leader x-fade' }, g);
    const lens = svgEl('g', { class: 'x-fade' }, g);
    const clipP = svgEl('clipPath', { id: 'lensclip' }, defs);
    const clip = svgEl('circle', {}, clipP);
    const lensCircle = svgEl('circle', { class: 'x-lens' }, lens);
    const inner = svgEl('g', { 'clip-path': 'url(#lensclip)' }, lens);
    const l61 = svgEl('rect', { class: 'x-p61' }, inner);
    const lNow = svgEl('rect', { class: 'x-p' }, inner);
    const lab61 = svgText(inner, { class: 'c-anno c-anno--sub' }, '');
    const labNow = svgText(inner, { class: 'c-anno c-anno--sub' }, '');
    const labP = svgText(lens, { class: 'c-anno c-anno--strong', 'text-anchor': 'middle' }, '');
    const labP2 = svgText(lens, { class: 'c-anno c-anno--sub', 'text-anchor': 'middle' }, '');
    const labA = svgText(g, { class: 'c-anno c-anno--strong' }, '');
    const labA2 = svgText(g, { class: 'c-anno c-anno--sub' }, '');
    g.parts = { a, p, leader, lens, lensCircle, l61, lNow, lab61, labNow, labP, labP2, labA, labA2 };
    g.clip = clip;
  }

  // ---------- Raster: ein Quadrat pro Jahr, eine Zeile pro Jahrzehnt
  // Aletsch: 12 Zeilen à 10 Jahre (Jahrzehnte). Pizol: 3 Zeilen à 5 Jahre (2007 bis 2021).
  const GRID = {
    aletsch: { cols: 10, rows: 12, max: 40, labelW: 52, row: (y) => Math.floor(y / 10) - 191, col: (y) => y % 10, label: (i) => L(`${1910 + i * 10}er`, `${1910 + i * 10}s`) },
    pizol: { cols: 5, rows: 3, max: 78, labelW: 88, row: (y) => Math.floor((y - 2007) / 5), col: (y) => (y - 2007) % 5, label: (i) => `${2007 + i * 5}–${2011 + i * 5}` },
  };
  VIEWS.grid = {
    title: (pr = params) => (slugOf(pr) === 'pizol'
      ? L('Pizol: Massenbilanz, ein Quadrat pro Jahr (2007 bis 2021)', 'Pizol: mass balance, one square per year (2007 to 2021)')
      : L('Aletsch: Massenbilanz, ein Quadrat pro Jahr (1915 bis 2025)', 'Aletsch: mass balance, one square per year (1915 to 2025)')),
    legend: (pr = params) => (slugOf(pr) === 'pizol'
      ? [{ ramp: RAMP_HEX.pizol, text: L('Verlust: wenig bis viel', 'Loss: little to a lot') }, { cls: 'sw--hollow sw--hollow-p', text: L('Zuwachs: kein einziges Jahr', 'Gain: not a single year') }]
      : [{ ramp: RAMP_HEX.aletsch, text: L('Verlust: wenig bis viel', 'Loss: little to a lot') }, { cls: 'sw--hollow', text: L('Zuwachs (Plusjahr)', 'Gain (positive year)') }]),
    layout(pr, first) {
      const slug = slugOf(pr), G = GRID[slug], MK = marks[slug];
      const labelW = G.labelW, noteW = P.w > (slug === 'pizol' ? 420 : 560) ? 150 : 0;
      const step = Math.min((P.w - labelW - noteW) / G.cols, (P.h - 10) / G.rows, G.max);
      const gap = Math.max(3, step * 0.14);
      const cell = step - gap;
      const gw = labelW + G.cols * step + noteW;
      const gx = P.x + (P.w - gw) / 2 + labelW, gy = P.y + (P.h - G.rows * step) / 2;
      const ax = fresh(gAxis);
      for (let i = 0; i < G.rows; i++) svgText(ax, { class: 'c-tick', x: gx - 10, y: gy + i * step + cell / 2 + 4, 'text-anchor': 'end' }, G.label(i));
      if (slug === 'aletsch') svgText(ax, { class: 'c-anno c-anno--sub', x: gx + 2, y: gy + cell / 2 + 4 }, L('Messbeginn 1915', 'First year 1915'));
      const plus = new Set(data[slug].summary.positive_years);
      const found = S.taskDone?.[slug];
      MK.forEach((m) => {
        const row = G.row(m.year), col = G.col(m.year);
        const x = gx + col * step, y = gy + row * step;
        const b = lossBin(m.d.annual_mm);
        const sw = b === 0 ? 1.8 : 0;
        const delay = first && anim ? row * 60 + col * 12 : 0;
        if (first && anim) place(m.net, { x: x + cell / 2, y: y + cell / 2, width: 0, height: 0 });
        go(m.net, box(x, y, cell, cell, sw), delay, 700);
        let op = 1;
        if (pr.focus === 'plus' && !plus.has(m.year)) op = 0.16;
        paint(m.net, b === 0 ? { fill: 'var(--paper-2)', stroke: COL[slug].net, sw, op, delay } : { fill: ramp(slug, b), op, delay });
        go(m.win, { x, y: y + cell, width: cell, height: 0 });
        paint(m.win, { fill: COL[slug].win, op: 0 });
        go(m.tick, { x, y: y + cell / 2, width: cell, height: 0 });
        paint(m.tick, { fill: 'var(--ink)', op: 0 });
        m.cell = { x, y, w: cell, h: cell };
      });
      hideMarks(otherMarks(slug), gy + G.rows * step);
      const an = fresh(gAnno);
      const at = (yr) => MK.find((m) => m.year === yr).cell;
      const right = gx + G.cols * step + 6;
      if (slug === 'pizol') {
        const worst = data.pizol.summary.worst_years[0], best = data.pizol.summary.least_negative_years[0];
        if (found) {
          const c = at(found);
          callout(an, { x: c.x + c.w, y: c.y + c.h / 2, dx: right - (c.x + c.w) + 8, dy: 4, text: L(`${found}: das schlimmste Jahr`, `${found}: the worst year`), anchor: 'start', strong: true });
        } else if (!pr.quiz && noteW) {
          const c = at(worst.year), c2 = at(best.year);
          callout(an, { x: c.x + c.w, y: c.y + c.h / 2, dx: right - (c.x + c.w) + 8, dy: 4, text: `${worst.year}: ${signed(worst.annual_mm)} mm`, sub: L('dunkelstes Quadrat', 'darkest square'), anchor: 'start' });
          callout(an, { x: c2.x + c2.w, y: c2.y + c2.h / 2, dx: right - (c2.x + c2.w) + 8, dy: 4, text: `${best.year}: ${signed(best.annual_mm)} mm`, sub: L('bestes Jahr, trotzdem Verlust', 'best year, still a loss'), anchor: 'start' });
        }
      } else if (!pr.focus) {
        const c = at(1915), c2 = at(2022);
        callout(an, { x: c.x + c.w / 2, y: c.y, dx: right - (c.x + c.w / 2) + 8, dy: -12, text: '1915: +217 mm', sub: L('hohl = Zuwachs', 'hollow = gain'), anchor: 'start' });
        callout(an, { x: c2.x + c2.w / 2, y: c2.y + c2.h, dx: right - (c2.x + c2.w / 2) + 8, dy: 22, text: L('2022: −2’866 mm', '2022: −2,866 mm'), sub: L('dunkelstes Quadrat', 'darkest square'), anchor: 'start' });
      } else if (found) {
        const c = at(found);
        callout(an, { x: c.x + c.w, y: c.y + c.h / 2, dx: gx + 10 * step + 14 - (c.x + c.w), dy: 4, text: L(`${found}: das letzte Plus`, `${found}: the last gain`), anchor: 'start', strong: true });
      } else {
        svgText(an, { class: 'c-anno c-anno--strong', x: gx + 10 * step - gap, y: gy - 10, 'text-anchor': 'end' }, L(`${plus.size} hohle Quadrate`, `${plus.size} hollow squares`));
      }
      points = MK.map((m) => ({
        kind: 'mb', slug, year: m.year, x: m.cell.x + cell / 2, y: m.cell.y + cell / 2,
        hit: { x: m.cell.x - gap / 2, y: m.cell.y - gap / 2, w: step, h: step }, ring: m.cell, tip: () => mbTip(slug, m.year),
      }));
    },
  };

  // ---------- Balken: wie viel pro Jahr
  VIEWS.bars = {
    title: () => L('Aletsch: Gewinn oder Verlust pro Jahr, als Wasserschicht', 'Aletsch: gain or loss per year, as a layer of water'),
    legend: () => [
      { fill: 'var(--aletsch)', text: L('Jahr mit Verlust', 'Year with a loss') },
      { fill: 'var(--win)', text: L('Jahr mit Zuwachs', 'Year with a gain') },
      { cls: 'sw--dot', text: L('auffälliges Jahr: klick für das Warum', 'unusual year: click for the why') },
    ],
    layout() {
      const { step, x } = yearX(1915, 111);
      const bw = Math.max(1, step - Math.min(2, step * 0.3));
      const y = lin(1250, -3100, P.y, P.y + P.h);
      const y0 = y(0);
      const ax = fresh(gAxis);
      yAxis(ax, y, [1000, 0, -1000, -2000, -3000], mTick, L('Wasserschicht pro Jahr, über den ganzen Gletscher', 'Layer of water per year, across the whole glacier'));
      xYears(ax, x, [1920, 1940, 1960, 1980, 2000, 2020]);
      A.forEach((m, i) => {
        const a = m.d.annual_mm;
        const top = a > 0 ? y(a) : y0;
        go(m.net, box(x(m.year) - bw / 2, top, bw, Math.abs(y(a) - y0)), anim ? i * 4 : 0);
        paint(m.net, { fill: a > 0 ? 'var(--win)' : 'var(--aletsch)', delay: anim ? i * 4 : 0 });
        go(m.win, { x: x(m.year) - bw / 2, y: y0, width: bw, height: 0 });
        paint(m.win, { fill: 'var(--win)', op: 0 });
        go(m.tick, { x: x(m.year) - bw / 2 - 1, y: y(a) - 1, width: bw + 2, height: 0 });
        paint(m.tick, { fill: 'var(--ink)', op: 0 });
      });
      hideMarks(Pz, y0);
      const an = fresh(gAnno);
      const g = data.aletsch;
      for (const yr of g.anomalies) {
        const a = g.mbByYear.get(yr).annual_mm;
        svgEl('circle', { class: 'c-anom', cx: x(yr), cy: y(a) + (a > 0 ? -7 : 7), r: 3.2 }, an);
      }
      const notes = [
        [1921, L('1921: kaum Schnee', '1921: hardly any snow')],
        [1948, L('1948: bestes Jahr', '1948: best year')],
        [1987, L('1987: letztes Plus', '1987: last gain')],
        [2003, L('2003: Hitzesommer', '2003: heatwave summer')],
        [2022, L('2022: Rekordverlust', '2022: record loss')],
      ];
      for (const [yr, text] of notes) {
        if (W < 520 && (yr === 1948 || yr === 1987)) continue;
        const a = g.mbByYear.get(yr).annual_mm;
        if (yr === 2022) { callout(an, { x: x(yr) - 4, y: y(a) + 6, dx: -26, dy: 10, text, anchor: 'end' }); continue; }
        callout(an, { x: x(yr), y: y(a) + (a > 0 ? -12 : 12), dy: a > 0 ? -18 : 26, dx: yr === 2003 ? -24 : 0, text, anchor: yr >= 2003 ? 'end' : yr === 1921 ? 'start' : 'middle' });
      }
      points = A.map((m) => ({
        kind: 'mb', slug: 'aletsch', year: m.year, x: x(m.year), y: y(m.d.annual_mm),
        ring: { x: x(m.year) - bw / 2 - 2, y: Math.min(y0, y(m.d.annual_mm)) - 2, w: bw + 4, h: Math.abs(y(m.d.annual_mm) - y0) + 4 },
        tip: () => mbTip('aletsch', m.year),
      }));
      S.colStep = step;
    },
  };

  // ---------- Winter und Sommer: das Warum
  VIEWS.split = {
    title: (pr = params) => L(`${NAME[slugOf(pr)]}: Schnee im Winter (oben) und Schmelze im Sommer (unten)`, `${NAME[slugOf(pr)]}: snow in winter (up) and melt in summer (down)`),
    legend: (pr = params) => {
      const c = COL[slugOf(pr)];
      return [
        { fill: c.win, text: L('Winter: Schnee dazu', 'Winter: snow gained') },
        { fill: c.net, text: L('Sommer: geschmolzen', 'Summer: melted') },
        { cls: 'sw--tick', text: L('Jahr = Winter + Sommer', 'Year = winter + summer') },
        { cls: 'sw--line', text: slugOf(pr) === 'pizol' ? L('Mittel 2007 bis 2021', 'Mean 2007 to 2021') : L('Mittel 1915–1944 und 1996–2025', 'Mean 1915–1944 and 1996–2025') },
      ];
    },
    layout(pr) {
      const slug = slugOf(pr), g = data[slug], MK = marks[slug], c = COL[slug];
      const { step, x } = yearX(g.stats.first, g.stats.n);
      const few = g.stats.n < 40;
      const bw = few ? Math.min(step * 0.56, 30) : Math.max(1, step - Math.min(2, step * 0.3));
      const hi = Math.ceil(Math.max(...g.massbalance.map((d) => d.winter_mm)) / 500) * 500 + 200;
      const lo = Math.floor(Math.min(...g.massbalance.map((d) => d.summer_mm)) / 500) * 500 - 100;
      const y = lin(hi, lo, P.y, P.y + P.h);
      const y0 = y(0);
      const ax = fresh(gAxis);
      const ticks = [];
      for (let t = Math.floor(hi / 1000) * 1000; t >= lo; t -= 1000) ticks.push(t);
      yAxis(ax, y, ticks, mTick, L('Wasserschicht, über den ganzen Gletscher', 'Layer of water, across the whole glacier'));
      xYears(ax, x, few ? g.massbalance.map((d) => d.year).filter((yr) => step > 40 || yr % 2 === 1) : [1920, 1940, 1960, 1980, 2000, 2020]);
      const focus = pr.focus;
      MK.forEach((m, i) => {
        const { winter_mm: w, summer_mm: s, annual_mm: a } = m.d;
        const op = focus && m.year !== focus ? 0.14 : 1;
        const delay = anim && !focus ? i * (few ? 40 : 5) : 0;
        go(m.win, box(x(m.year) - bw / 2, y(w), bw, y0 - y(w)), delay);
        paint(m.win, { fill: c.win, op, delay });
        go(m.net, box(x(m.year) - bw / 2, y0, bw, y(s) - y0), delay);
        paint(m.net, { fill: c.net, op, delay });
        go(m.tick, { x: x(m.year) - bw / 2 - 1.5, y: y(a) - 1.25, width: bw + 3, height: 2.5 }, delay);
        paint(m.tick, { fill: 'var(--ink)', op, delay: delay + 300 });
      });
      hideMarks(otherMarks(slug), y0);
      const an = fresh(gAnno);
      // Nur zwei Mittel, damit es nicht zu viele Linien werden: früher gegen heute (Aletsch) bzw. alle Jahre (Pizol)
      const per = g.summary.periods;
      const means = slug === 'pizol'
        ? [{ a: g.stats.first, b: g.stats.last, w: g.stats.wMean, s: g.stats.sMean, label: '' }]
        : [per[0], per[per.length - 1]].map((p) => { const [a, b] = p.period.split('–').map(Number); return { a, b, w: p.winter_mm, s: p.summer_mm, label: p.period }; });
      for (const mn of means) {
        const x1 = x(mn.a) - step / 2, x2 = x(mn.b) + step / 2;
        for (const [v, below] of [[mn.w, false], [mn.s, true]]) {
          svgEl('line', { class: 'c-mean-halo', x1, x2, y1: y(v), y2: y(v), opacity: focus ? 0.3 : 1 }, an);
          svgEl('line', { class: 'c-mean', x1, x2, y1: y(v), y2: y(v), opacity: focus ? 0.3 : 1 }, an);
          if (!focus) svgText(an, { class: 'c-anno c-anno--sub', x: (x1 + x2) / 2, y: y(v) + (below ? 16 : -7), 'text-anchor': 'middle' }, mn.label ? `${mn.label}: Ø ${signed(v)}` : `Ø ${signed(v)}`);
        }
      }
      if (focus) {
        const d = g.mbByYear.get(focus);
        const right = x(focus) > P.x + P.w * 0.7;
        const anchor = right ? 'end' : 'start';
        const dx = right ? -14 : 14;
        callout(an, { x: x(focus), y: y(d.winter_mm), dx, dy: -14, text: L(`Winter ${signed(d.winter_mm)} mm`, `Winter ${signed(d.winter_mm)} mm`), anchor, strong: true });
        callout(an, { x: x(focus), y: y(d.summer_mm), dx, dy: 22, text: L(`Sommer ${signed(d.summer_mm)} mm`, `Summer ${signed(d.summer_mm)} mm`), anchor, strong: true });
        callout(an, { x: x(focus) + (right ? -bw : bw), y: y(d.annual_mm), dx: dx * 2.4, dy: 4, text: L(`Jahr ${signed(d.annual_mm)} mm`, `Year ${signed(d.annual_mm)} mm`), sub: String(focus), anchor });
      }
      points = MK.map((m) => ({
        kind: 'mb', slug, year: m.year, x: x(m.year), y: y(m.d.annual_mm),
        ring: { x: x(m.year) - bw / 2 - 2, y: y(m.d.winter_mm) - 2, w: bw + 4, h: y(m.d.summer_mm) - y(m.d.winter_mm) + 4 },
        tip: () => mbTip(slug, m.year, true),
      }));
      S.colStep = step;
    },
  };

  // ---------- Summe seit 1915, mit «Zeichne weiter»
  VIEWS.cum = {
    title: (pr = params) => (slugOf(pr) === 'pizol'
      ? L('Pizol: Verlust 2007 bis 2021, Jahr für Jahr zusammengezählt', 'Pizol: loss 2007 to 2021, added up year by year')
      : L('Aletsch: Verlust seit 1915, Jahr für Jahr zusammengezählt', 'Aletsch: loss since 1915, added up year by year')),
    legend: (pr = params) => (slugOf(pr) === 'pizol'
      ? [{ cls: 'sw--line-p', text: L('Pizol, gemessen', 'Pizol, measured') }, { cls: 'sw--line-a', text: L('Aletsch, dieselben Jahre', 'Aletsch, same years') }]
      : [{ cls: 'sw--line-a', text: L('gemessen', 'measured') }, { cls: 'sw--line-dash', text: L('deine Schätzung', 'your guess') }]),
    layout(pr, first) {
      if (slugOf(pr) === 'pizol') { cumPizol(first); return; }
      const g = data.aletsch;
      const x = lin(1914, 2025, P.x, P.x + P.w);
      const y = lin(4, -72, P.y, P.y + P.h);
      S.cum = { x, y };
      const revealed = pr.mode === 'reveal' || S.revealed;
      const ax = fresh(gAxis);
      yAxis(ax, (v) => y(v), [0, -20, -40, -60], (v) => (v ? `${signed(v)} m` : '0'), L('Verlust seit 1915, Meter Wasser', 'Loss since 1915, metres of water'));
      xYears(ax, x, [1920, 1940, 1960, 1980, 2000, 2020]);
      const known = g.massbalance.filter((d) => d.year <= 1980);
      const pts = [[1914, 0], ...g.massbalance.map((d) => [d.year, d.cumulative_m_we])];
      const path = (arr) => arr.map(([yr, v], i) => `${i ? 'L' : 'M'}${x(yr).toFixed(1)},${y(v).toFixed(1)}`).join('');
      const e = extra('cum', buildCum);
      e.known.setAttribute('class', 'x-line');
      e.cmp.setAttribute('d', '');
      e.guess.style.opacity = 1;
      const zx = x(1980);
      place(e.zone, { x: zx, y: P.y, width: P.x + P.w - zx, height: P.h });
      e.zone.style.opacity = revealed ? 0 : 1;
      e.zoneText.setAttribute('x', zx + (P.x + P.w - zx) / 2);
      e.zoneText.setAttribute('y', P.y + P.h * 0.2);
      e.zoneText.textContent = revealed || S.guessDone ? '' : L('Zeichne hier weiter bis 2025', 'Keep drawing here until 2025');
      e.known.setAttribute('d', path(pts.filter(([yr]) => yr <= 1980)));
      e.rest.setAttribute('d', path(pts.filter(([yr]) => yr >= 1980)));
      const len = e.rest.getTotalLength();
      e.rest.style.strokeDasharray = `${len}`;
      if (!revealed) { e.rest.style.transition = 'none'; e.rest.style.strokeDashoffset = `${len}`; }
      else {
        if (first || !S.restShown) { e.rest.style.transition = 'none'; e.rest.style.strokeDashoffset = `${len}`; void e.rest.getBoundingClientRect(); }
        e.rest.style.transition = anim ? 'stroke-dashoffset 1800ms cubic-bezier(0.65, 0, 0.35, 1)' : 'none';
        e.rest.style.strokeDashoffset = '0';
        S.restShown = true;
      }
      e.known.style.transition = 'none';
      e.known.style.strokeDasharray = 'none';
      e.known.style.strokeDashoffset = '0';
      if (first && anim) {
        const kl = e.known.getTotalLength();
        e.known.style.strokeDasharray = `${kl}`;
        e.known.style.transition = 'none';
        e.known.style.strokeDashoffset = `${kl}`;
        void e.known.getBoundingClientRect();
        e.known.style.transition = 'stroke-dashoffset 1200ms cubic-bezier(0.65, 0, 0.35, 1)';
        e.known.style.strokeDashoffset = '0';
      }
      drawGuess();
      e.pen.style.opacity = 0;
      // Jahres-Elemente werden zu Punkten auf der Linie
      A.forEach((m, i) => {
        const vis = revealed || m.year <= 1980;
        const cx = x(m.year), cy = y(m.d.cumulative_m_we);
        go(m.net, { x: cx - 1.75, y: cy - 1.75, width: 3.5, height: 3.5 }, anim ? i * 6 : 0);
        paint(m.net, { fill: 'var(--aletsch)', op: vis ? 1 : 0, delay: revealed && m.year > 1980 ? 1800 * ((m.year - 1980) / 45) : 0 });
        go(m.win, { x: cx - 1.75, y: cy, width: 3.5, height: 0 });
        paint(m.win, { fill: 'var(--win)', op: 0 });
        go(m.tick, { x: cx - 1.75, y: cy, width: 3.5, height: 0 });
        paint(m.tick, { fill: 'var(--ink)', op: 0 });
      });
      hideMarks(Pz, y(0));
      const an = fresh(gAnno);
      const d80 = g.mbByYear.get(1980);
      callout(an, { x: x(1980), y: y(d80.cumulative_m_we), dx: -12, dy: 30, text: `1980: ${signed(d80.cumulative_m_we, 1)} m`, anchor: 'end', strong: true });
      if (revealed) {
        const end = g.mbByYear.get(2025), half = g.mbByYear.get(g.halfYear);
        const showLater = (el) => { if (anim && S.revealAnimating) { el.style.opacity = 0; setTimeout(() => (el.style.opacity = 1), 1700); } };
        const iceM = Math.round(Math.abs(end.cumulative_m_we) / 0.9);
        showLater(callout(an, { x: x(2025), y: y(end.cumulative_m_we), dx: -10, dy: 30, text: `2025: ${signed(end.cumulative_m_we, 1)} m`, sub: L(`als Eis rund ${iceM} m`, `about ${iceM} m as ice`), anchor: 'end', strong: true }));
        showLater(svgEl('circle', { class: 'c-anom', cx: x(g.halfYear), cy: y(half.cumulative_m_we), r: 4 }, an));
        showLater(callout(an, { x: x(g.halfYear), y: y(half.cumulative_m_we), dx: -24, dy: 44, text: L(`${g.halfYear}: die Hälfte`, `${g.halfYear}: halfway`), sub: L(`nach ${g.halfYear - 1914} Jahren`, `after ${g.halfYear - 1914} years`), anchor: 'end' }));
        if (S.guess?.[2025] != null) {
          const gv = S.guess[2025];
          showLater(callout(an, { x: x(2025), y: y(gv), dx: -10, dy: gv > end.cumulative_m_we ? -16 : 46, text: L(`deine Schätzung: ${signed(gv, 0)} m`, `your guess: ${signed(gv, 0)} m`), anchor: 'end' }));
        }
      }
      points = g.massbalance.filter((d) => revealed || d.year <= 1980).map((d) => ({
        kind: 'cum', slug: 'aletsch', year: d.year, x: x(d.year), y: y(d.cumulative_m_we),
        ring: { x: x(d.year) - 5, y: y(d.cumulative_m_we) - 5, w: 10, h: 10 },
        tip: () => ({ title: `Aletsch, ${d.year}`, value: L(`seit 1915: ${signed(d.cumulative_m_we, 1)} m Wasser`, `since 1915: ${signed(d.cumulative_m_we, 1)} m of water`) }),
      }));
      svg.classList.toggle('is-drawing', !revealed);
      if (!revealed) {
        const skip = h('button', { type: 'button', class: 'link-btn' }, L('Überspringen und auflösen', 'Skip and reveal'));
        skip.addEventListener('click', () => reveal());
        controls(h('p', { class: 'ctl-note' }, L('Zieh mit der Maus oder dem Finger im hellen Feld.', 'Drag with your mouse or finger in the light area.')), skip);
      } else controls();
    },
  };
  function buildCum(gg) {
    gg.zone = svgEl('rect', { class: 'x-zone' }, gg);
    gg.zoneText = svgText(gg, { class: 'c-anno c-anno--strong', 'text-anchor': 'middle' }, '');
    gg.cmp = svgEl('path', { class: 'x-line x-line--cmp' }, gg);
    gg.known = svgEl('path', { class: 'x-line' }, gg);
    gg.rest = svgEl('path', { class: 'x-line' }, gg);
    gg.guess = svgEl('path', { class: 'x-guess' }, gg);
    gg.pen = svgEl('circle', { class: 'x-pen', r: 6 }, gg);
  }
  /** Summe des Pizol 2007 bis 2021, daneben der Aletsch in denselben Jahren (ab 2006 auf 0) */
  function cumPizol(first) {
    const g = data.pizol, A0 = data.aletsch;
    const y0yr = g.stats.first - 1;
    const x = lin(y0yr, g.stats.last, P.x + 10, P.x + P.w - 10);
    const lo = Math.floor(Math.min(g.summary.cumulative_m_we, A0.mbByYear.get(g.stats.last).cumulative_m_we - A0.mbByYear.get(y0yr).cumulative_m_we) / 5) * 5 - 2;
    const y = lin(1, lo, P.y, P.y + P.h);
    const ax = fresh(gAxis);
    const ticks = [];
    for (let t = 0; t >= lo; t -= 5) ticks.push(t);
    yAxis(ax, y, ticks, (v) => (v ? `${signed(v)} m` : '0'), L(`Verlust seit ${g.stats.first}, Meter Wasser`, `Loss since ${g.stats.first}, metres of water`));
    xYears(ax, x, g.massbalance.map((d) => d.year).filter((yr) => P.w > 560 || yr % 2 === 1));
    const e = extra('cum', buildCum);
    const path = (arr) => arr.map(([yr, v], i) => `${i ? 'L' : 'M'}${x(yr).toFixed(1)},${y(v).toFixed(1)}`).join('');
    const base = A0.mbByYear.get(y0yr).cumulative_m_we;
    const aPts = [[y0yr, 0], ...g.massbalance.map((d) => [d.year, A0.mbByYear.get(d.year).cumulative_m_we - base])];
    const pPts = [[y0yr, 0], ...g.massbalance.map((d) => [d.year, d.cumulative_m_we])];
    e.zone.style.opacity = 0; e.zoneText.textContent = '';
    e.guess.style.opacity = 0; e.pen.style.opacity = 0;
    e.rest.style.transition = 'none'; e.rest.setAttribute('d', '');
    e.known.setAttribute('class', 'x-line x-line--pizol');
    e.known.setAttribute('d', path(pPts));
    e.cmp.setAttribute('d', path(aPts));
    for (const el of [e.cmp, e.known]) {
      const l = el.getTotalLength();
      el.style.strokeDasharray = `${l}`;
      if (first && anim) {
        el.style.transition = 'none'; el.style.strokeDashoffset = `${l}`; void el.getBoundingClientRect();
        el.style.transition = `stroke-dashoffset ${el === e.cmp ? 1400 : 1600}ms cubic-bezier(0.65, 0, 0.35, 1) ${el === e.cmp ? 0 : 300}ms`;
      } else el.style.transition = 'none';
      el.style.strokeDashoffset = '0';
    }
    Pz.forEach((m, i) => {
      const cx = x(m.year), cy = y(m.d.cumulative_m_we);
      go(m.net, { x: cx - 2.5, y: cy - 2.5, width: 5, height: 5 }, anim ? i * 30 : 0);
      paint(m.net, { fill: 'var(--pizol)', op: 1, delay: first && anim ? 300 + i * 100 : 0 });
      go(m.win, { x: cx - 2.5, y: cy, width: 5, height: 0 });
      paint(m.win, { fill: 'var(--p-win)', op: 0 });
      go(m.tick, { x: cx - 2.5, y: cy, width: 5, height: 0 });
      paint(m.tick, { fill: 'var(--ink)', op: 0 });
    });
    hideMarks(A, y(0));
    const an = fresh(gAnno);
    const endP = pPts[pPts.length - 1], endA = aPts[aPts.length - 1];
    const pAbove = endP[1] > endA[1];
    callout(an, { x: x(endP[0]), y: y(endP[1]), dx: -14, dy: pAbove ? -46 : 30, text: L(`Pizol ${signed(endP[1], 1)} m`, `Pizol ${signed(endP[1], 1)} m`), sub: L(`in ${g.stats.n} Jahren`, `in ${g.stats.n} years`), anchor: 'end', strong: true });
    callout(an, { x: x(endA[0]), y: y(endA[1]), dx: -14, dy: pAbove ? 30 : -18, text: L(`Aletsch ${signed(endA[1], 1)} m`, `Aletsch ${signed(endA[1], 1)} m`), sub: L('dieselben Jahre', 'same years'), anchor: 'end' });
    points = g.massbalance.map((d) => ({
      kind: 'cum', slug: 'pizol', year: d.year, x: x(d.year), y: y(d.cumulative_m_we),
      ring: { x: x(d.year) - 6, y: y(d.cumulative_m_we) - 6, w: 12, h: 12 },
      tip: () => ({ title: `Pizol, ${d.year}`, value: L(`seit 2007: ${signed(d.cumulative_m_we, 1)} m Wasser`, `since 2007: ${signed(d.cumulative_m_we, 1)} m of water`) }),
    }));
    S.colStep = (x(g.stats.first + 1) - x(g.stats.first));
    svg.classList.remove('is-drawing');
    controls();
  }
  function drawGuess() {
    const e = extras.cum;
    if (!e || !S.cum) return;
    const { x, y } = S.cum;
    const g = S.guess || {};
    const d80 = data.aletsch.mbByYear.get(1980).cumulative_m_we;
    let d = `M${x(1980)},${y(d80)}`;
    for (let yr = 1981; yr <= 2025 && g[yr] != null; yr++) d += `L${x(yr).toFixed(1)},${y(g[yr]).toFixed(1)}`;
    e.guess.setAttribute('d', d);
  }
  function reveal() {
    if (view !== 'cum' || slugOf(params) !== 'aletsch') return;
    S.revealed = true;
    S.revealAnimating = true;
    params = { ...params, mode: 'reveal' };
    VIEWS.cum.layout(params, false);
    setTimeout(() => { S.revealAnimating = false; }, 1900);
    hooks.onReveal?.(S.guess?.[2025] ?? null);
  }

  // ---------- Balkenpaare 2007 bis 2021
  VIEWS.pairs = {
    title: () => L('Jahresbilanz 2007 bis 2021: beide jedes Jahr gemessen', 'Annual balance 2007 to 2021: both measured every year'),
    legend: () => [
      { fill: 'var(--aletsch)', text: 'Aletsch' }, { fill: 'var(--pizol)', text: 'Pizol' },
      { cls: 'sw--line-a', text: L(`Mittel Aletsch ${signed(data.vergleich.mean_annual_mm.aletsch)} mm`, `Aletsch mean ${signed(data.vergleich.mean_annual_mm.aletsch)} mm`) },
      { cls: 'sw--line-p', text: L(`Mittel Pizol ${signed(data.vergleich.mean_annual_mm.pizol)} mm`, `Pizol mean ${signed(data.vergleich.mean_annual_mm.pizol)} mm`) },
    ],
    layout() {
      const years = data.vergleich.years.map((y) => y.year);
      const first = years[0], n = years.length;
      const { step, x } = yearX(first, n);
      const bw = Math.min(18, (step - 8) / 2);
      const y = lin(520, -2450, P.y, P.y + P.h);
      const y0 = y(0);
      const ax = fresh(gAxis);
      yAxis(ax, y, [0, -1000, -2000], mTick, L('Wasserschicht pro Jahr', 'Layer of water per year'));
      xYears(ax, x, years.filter((yr, i) => step > 44 || i % 2 === 0));
      const inRange = (yr) => yr >= first && yr <= years[n - 1];
      A.forEach((m) => {
        const vis = inRange(m.year);
        const xx = vis ? x(m.year) - bw - 1 : (m.year < first ? P.x - 4 : P.x + P.w + 4);
        go(m.net, vis ? box(xx, y0, bw, y(m.d.annual_mm) - y0) : { x: xx, y: y0, width: 0, height: 0 }, vis && anim ? (m.year - first) * 30 : 0);
        paint(m.net, { fill: 'var(--aletsch)', op: vis ? 1 : 0 });
        go(m.win, { x: xx, y: y0, width: vis ? bw : 0, height: 0 });
        paint(m.win, { fill: 'var(--win)', op: 0 });
        go(m.tick, { x: xx, y: y0, width: 0, height: 0 });
        paint(m.tick, { fill: 'var(--ink)', op: 0 });
      });
      Pz.forEach((m) => {
        const xx = x(m.year) + 1;
        if (anim && m.net.style.opacity === '0') place(m.net, { x: xx, y: y0, width: bw, height: 0 });
        go(m.net, box(xx, y0, bw, y(m.d.annual_mm) - y0), anim ? 300 + (m.year - first) * 40 : 0);
        paint(m.net, { fill: 'var(--pizol)', op: 1 });
        go(m.win, { x: xx, y: y0, width: bw, height: 0 });
        paint(m.win, { fill: 'var(--p-win)', op: 0 });
        go(m.tick, { x: xx, y: y0, width: bw, height: 0 });
        paint(m.tick, { fill: 'var(--ink)', op: 0 });
      });
      const an = fresh(gAnno);
      const v = data.vergleich.mean_annual_mm;
      for (const [s, val] of [['aletsch', v.aletsch], ['pizol', v.pizol]]) {
        svgEl('line', { class: 'c-mean-halo', x1: P.x, x2: P.x + P.w, y1: y(val), y2: y(val) }, an);
        svgEl('line', { class: `c-mean c-mean--${s}`, x1: P.x, x2: P.x + P.w, y1: y(val), y2: y(val) }, an);
      }
      for (const yr of [2014, 2021]) {
        const p = data.pizol.mbByYear.get(yr), a = data.aletsch.mbByYear.get(yr);
        callout(an, { x: x(yr), y: y0 - 4, dx: 0, dy: -18, text: L(`${yr}: Pizol ${fmt(p.annual_mm / a.annual_mm, 1)}-mal so viel`, `${yr}: Pizol ${fmt(p.annual_mm / a.annual_mm, 1)}× as much`), sub: L('mildes Jahr für den Aletsch', 'a mild year for the Aletsch'), anchor: yr === 2021 ? 'end' : 'middle' });
      }
      points = years.map((yr) => {
        const a = data.aletsch.mbByYear.get(yr).annual_mm, p = data.pizol.mbByYear.get(yr).annual_mm;
        return {
          kind: 'pair', slug: 'both', year: yr, x: x(yr), y: y(Math.min(a, p)),
          ring: { x: x(yr) - bw - 4, y: y0 - 3, w: 2 * bw + 8, h: y(Math.min(a, p)) - y0 + 6 },
          tip: () => ({ title: String(yr), value: `Aletsch ${signed(a)} mm, Pizol ${signed(p)} mm` }),
        };
      });
    },
  };

  // ---------- Schneegrenze am Berg (schematisches Profil, Höhen massstäblich)
  VIEWS.snow = {
    title: () => L(`Schneegrenze am Ende des Sommers ${S.snowYear ?? 2007}`, `Snow line at the end of summer ${S.snowYear ?? 2007}`),
    legend: () => [
      { cls: 'sw--snow', text: L('Schnee vom Winter: hier wächst Eis nach', 'Winter snow: ice can grow here') },
      { fill: 'var(--a-2)', text: L('blankes Eis: schmilzt nur', 'bare ice: only melts') },
    ],
    enter() { hideMarks(A); hideMarks(Pz); },
    layout(pr, first) {
      const y = lin(4300, 1500, P.y, P.y + P.h);
      S.snowY = y;
      const ax = fresh(gAxis);
      yAxis(ax, y, [2000, 2500, 3000, 3500, 4000], (v) => `${fmt(v)} m`, L('Höhe über Meer', 'Altitude'));
      fresh(gAnno);
      const e = extra('snow', buildSnow);
      const narrowSnow = W < 520;
      const cols = narrowSnow
        ? { aletsch: [P.x + P.w * 0.02, P.x + P.w * 0.46], pizol: [P.x + P.w * 0.52, P.x + P.w * 0.99] }
        : { aletsch: [P.x + P.w * 0.04, P.x + P.w * 0.56], pizol: [P.x + P.w * 0.64, P.x + P.w * 0.98] };
      for (const slug of ['aletsch', 'pizol']) {
        const c = e.parts[slug];
        const [c0, c1] = cols[slug];
        const cw = c1 - c0;
        c.cols = [c0, c1];
        // Felsen fest (höchster Wert 2007 bis 2021), der Gletscher selbst folgt dem gewählten Jahr
        const yrs = data.vergleich.years.map((v) => data[slug].mbByYear.get(v.year));
        const top = Math.max(...yrs.map((d) => d.h_max_m)), bottom = Math.min(...yrs.map((d) => d.h_min_m));
        const xT = c0 + cw * 0.16, xB = c1 - cw * 0.08;
        c.geom = { xT, xB, th: clamp(cw * 0.09, 10, 24), top, bottom };
        const base = P.y + P.h;
        c.rock.setAttribute('points', [[c0, base], [xT - cw * 0.12, y(top + 170)], [xT - cw * 0.02, y(top + 90)], [xB + cw * 0.06, y(bottom) + 30], [c1, base]].map((p) => p.join(',')).join(' '));
        c.clipSnow.setAttribute('x', c0); c.clipSnow.setAttribute('width', cw);
        c.clipIce.setAttribute('x', c0); c.clipIce.setAttribute('width', cw);
        c.ela.setAttribute('x1', c0); c.ela.setAttribute('x2', c1);
        c.name.setAttribute('x', c0); c.name.setAttribute('y', P.y + 6);
        c.name.textContent = slug === 'aletsch' ? 'Aletsch' : 'Pizol';
        c.top.textContent = '';
        c.elaLab.setAttribute('x', c0);
      }
      if (first) S.snowYear = 2007;
      setSnowYear(S.snowYear ?? 2007, !first);
      if (first && anim && !still) playSnow(true);
      renderSnowControls();
    },
  };
  function buildSnow(g) {
    g.parts = {};
    for (const slug of ['aletsch', 'pizol']) {
      const gg = svgEl('g', {}, g);
      const cs = svgEl('clipPath', { id: `snowclip-${slug}` }, defs);
      const ci = svgEl('clipPath', { id: `iceclip-${slug}` }, defs);
      const c = {
        rock: svgEl('polygon', { class: 'x-rock' }, gg),
        clipSnow: svgEl('rect', { y: 0, height: 0 }, cs),
        clipIce: svgEl('rect', { y: 0, height: 0 }, ci),
      };
      c.iceShape = svgEl('polygon', { class: `x-ice x-ice--${slug}`, 'clip-path': `url(#iceclip-${slug})` }, gg);
      c.snowShape = svgEl('polygon', { class: 'x-snow', 'clip-path': `url(#snowclip-${slug})` }, gg);
      c.ela = svgEl('line', { class: 'x-ela' }, gg);
      c.elaLab = svgText(gg, { class: 'c-anno c-anno--strong' }, '');
      c.elaSub = svgText(gg, { class: 'c-anno c-anno--sub' }, '');
      c.elaSub2 = svgText(gg, { class: 'c-anno c-anno--sub' }, '');
      c.name = svgText(gg, { class: 'c-name' }, '');
      c.top = svgText(gg, { class: 'c-anno c-anno--sub' }, '');
      g.parts[slug] = c;
    }
  }
  function setSnowYear(year, animateIt = true) {
    S.snowYear = year;
    const e = extras.snow, y = S.snowY;
    if (!e || !y) return;
    titleEl.textContent = VIEWS.snow.title();
    const was = anim;
    anim = animateIt && !still;
    for (const slug of ['aletsch', 'pizol']) {
      const c = e.parts[slug];
      const d = data[slug].mbByYear.get(year);
      const ye = y(d.ela_m);
      // Gletscher dieses Jahres: vom höchsten Punkt den Hang hinunter bis zur Zunge
      const { xT, xB, th, top, bottom } = c.geom;
      const f = (h) => xT + ((top - h) / (top - bottom)) * (xB - xT);
      const yT = y(d.h_max_m), yB = y(d.h_min_m), x1 = f(d.h_max_m), x2 = f(d.h_min_m);
      const body = [[x1, yT], [x2, yB], [x2 - th * 0.5, yB + th * 0.6], [x1 + th * 0.3, yT + th]].map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ');
      c.snowShape.setAttribute('points', body);
      c.iceShape.setAttribute('points', body);
      go(c.clipSnow, { y: P.y - 60, height: Math.max(0, ye - (P.y - 60)) }, 0, 650);
      go(c.clipIce, { y: ye, height: Math.max(0, P.y + P.h + 20 - ye) }, 0, 650);
      go(c.ela, { y1: ye, y2: ye }, 0, 650);
      go(c.elaLab, { y: ye - 36 }, 0, 650);
      go(c.elaSub, { y: ye - 21 }, 0, 650);
      go(c.elaSub2, { y: ye - 7 }, 0, 650);
      c.elaSub.setAttribute('x', c.cols[0]);
      c.elaSub2.setAttribute('x', c.cols[0]);
      c.elaLab.textContent = L(`Schneegrenze ${fmt(d.ela_m)} m`, `Snow line ${fmt(d.ela_m)} m`);
      const above = d.ela_m > d.h_max_m;
      const short = W < 520;
      c.elaSub.textContent = above
        ? (short ? L(`${fmt(d.ela_m - d.h_max_m)} m über dem Gipfel`, `${fmt(d.ela_m - d.h_max_m)} m above the top`) : L(`${fmt(d.ela_m - d.h_max_m)} m über dem höchsten Punkt`, `${fmt(d.ela_m - d.h_max_m)} m above the highest point`))
        : (short ? L(`Gipfel ${fmt(d.h_max_m)} m`, `top ${fmt(d.h_max_m)} m`) : L(`höchster Punkt ${fmt(d.h_max_m)} m`, `highest point ${fmt(d.h_max_m)} m`));
      c.elaSub2.textContent = above
        ? (short ? L('kein Altschnee', 'no old snow') : L(`(${fmt(d.h_max_m)} m): kein Altschnee`, `(${fmt(d.h_max_m)} m): no old snow`))
        : (short ? L(`${fmt(d.aar_pct)} % Altschnee`, `${fmt(d.aar_pct)} % old snow`) : L(`${fmt(d.aar_pct)} % der Fläche mit Altschnee`, `${fmt(d.aar_pct)} % of the area with old snow`));
      c.elaSub.classList.toggle('is-alert', above);
      c.elaSub2.classList.toggle('is-alert', above);
    }
    anim = was;
    points = ['aletsch', 'pizol'].map((slug) => {
      const c = e.parts[slug];
      const d = data[slug].mbByYear.get(year);
      const [c0, c1] = c.cols;
      return {
        kind: 'ela', slug, year, x: (c0 + c1) / 2, y: y(d.ela_m),
        hit: { x: c0, y: P.y, w: c1 - c0, h: P.h }, ring: { x: c0 - 2, y: y(d.ela_m) - 4, w: c1 - c0 + 4, h: 8 },
        tip: () => ({ title: `${slug === 'aletsch' ? 'Aletsch' : 'Pizol'}, ${year}`, value: L(`Schneegrenze ${fmt(d.ela_m)} m`, `Snow line ${fmt(d.ela_m)} m`) }),
      };
    });
    const slider = controlsEl.querySelector('input[type="range"]');
    if (slider) { slider.value = String(year); slider.setAttribute('aria-valuetext', String(year)); }
    const out = controlsEl.querySelector('[data-snow-year]');
    if (out) out.textContent = String(year);
    for (const sq of controlsEl.querySelectorAll('[data-sy]')) sq.classList.toggle('is-now', Number(sq.dataset.sy) === year);
  }
  let playTimer = 0;
  function playSnow(fromStart = false) {
    clearInterval(playTimer);
    let yr = fromStart ? 2007 : (S.snowYear >= 2021 ? 2007 : S.snowYear);
    setSnowYear(yr);
    setPlaying(true);
    playTimer = setInterval(() => {
      if (view !== 'snow') { stopSnow(); return; }
      yr += 1;
      if (yr > 2021) { stopSnow(); return; }
      setSnowYear(yr);
    }, 850);
  }
  function stopSnow() { clearInterval(playTimer); playTimer = 0; setPlaying(false); }
  function setPlaying(on) {
    const b = controlsEl.querySelector('[data-play]');
    if (!b) return;
    b.setAttribute('aria-pressed', String(on));
    b.textContent = on ? L('Anhalten', 'Pause') : L('Abspielen', 'Play');
  }
  function renderSnowControls() {
    const play = h('button', { type: 'button', class: 'btn btn--line btn--small', 'data-play': '', 'aria-pressed': 'false' }, L('Abspielen', 'Play'));
    play.addEventListener('click', () => (playTimer ? stopSnow() : playSnow()));
    const label = h('label', { class: 'ctl-range' });
    const year = h('span', { class: 'ctl-year num', 'data-snow-year': '' }, String(S.snowYear));
    const range = h('input', { type: 'range', min: '2007', max: '2021', step: '1', value: String(S.snowYear), 'aria-label': L('Jahr', 'Year') });
    range.addEventListener('input', () => { stopSnow(); setSnowYear(Number(range.value)); });
    label.append(range, year);
    const strips = h('div', { class: 'ctl-strips' });
    for (const slug of ['aletsch', 'pizol']) {
      const g = data[slug];
      const yrs = data.vergleich.years.map((v) => v.year);
      const above = yrs.filter((yr) => { const d = g.mbByYear.get(yr); return d.ela_m > d.h_max_m; }).length;
      const row = h('p', { class: 'ctl-strip' });
      row.append(h('span', { class: 'ctl-strip-name' }, slug === 'aletsch' ? 'Aletsch' : 'Pizol'));
      const sqs = h('span', { class: 'ctl-sqs' });
      for (const yr of yrs) {
        const d = g.mbByYear.get(yr);
        const b = h('button', { type: 'button', class: `ctl-sq ctl-sq--${slug} ${d.ela_m > d.h_max_m ? 'is-above' : ''}`, 'data-sy': String(yr), 'aria-label': `${yr}` });
        b.addEventListener('click', () => { stopSnow(); setSnowYear(yr); hooks.onPick?.({ kind: 'ela', slug, year: yr }); });
        sqs.append(b);
      }
      row.append(sqs, h('span', { class: 'ctl-strip-n' }, L(`${above} von 15 Jahren über dem höchsten Punkt`, `${above} of 15 years above the highest point`)));
      strips.append(row);
    }
    controls(h('div', { class: 'ctl-row' }, null), strips);
    controlsEl.firstChild.append(play, label);
    setSnowYear(S.snowYear, false);
    setPlaying(!!playTimer);
  }

  // ---------- Länge der Zunge (gemeinsame Achse, Pizol vergrösserbar)
  VIEWS.length = {
    title: () => L('Länge der Zunge: Änderung seit der ersten Messung', 'Tongue length: change since the first measurement'),
    legend: () => [
      { fill: 'var(--aletsch)', text: 'Aletsch' }, { fill: 'var(--pizol)', text: 'Pizol' },
      { cls: 'sw--hollow-dot', text: L('Messung mit Vorstoss', 'measurement with an advance') },
    ],
    enter() { hideMarks(A); hideMarks(Pz); },
    layout(pr, first) {
      const e = extra('length', (gg) => {
        gg.clip = svgEl('g', { 'clip-path': 'url(#plotclip)' }, gg);
        gg.paths = {}; gg.dots = {};
        for (const slug of ['aletsch', 'pizol']) {
          gg.paths[slug] = svgEl('path', { class: `x-len x-len--${slug}` }, gg.clip);
          gg.dots[slug] = data[slug].length.map(() => svgEl('circle', { class: 'x-dot', r: 2.6 }, gg.clip));
        }
      });
      place(plotClipRect, { x: P.x - 6, y: P.y - 6, width: P.w + 12, height: P.h + 12 });
      const x = lin(1868, 2026, P.x, P.x + P.w);
      S.lenX = x;
      const target = S.zoom ? [260, -720] : [260, -3600];
      const from = S.lenDom || target;
      stopTween();
      let initial = first;
      const draw = (t) => {
        const dom = [from[0] + (target[0] - from[0]) * t, from[1] + (target[1] - from[1]) * t];
        S.lenDom = dom;
        const y = lin(dom[0], dom[1], P.y, P.y + P.h);
        S.lenY = y;
        renderLength(e, x, y, !initial || !anim);
        initial = false;
      };
      if (anim && (from[1] !== target[1])) stopTween = tweenValue(draw, { dur: 900 });
      else draw(1);
      if (first && anim) {
        for (const slug of ['aletsch', 'pizol']) {
          const p = e.paths[slug];
          const l = p.getTotalLength();
          p.style.transition = 'none';
          p.style.strokeDasharray = `${l}`;
          p.style.strokeDashoffset = `${l}`;
          void p.getBoundingClientRect();
          p.style.transition = 'stroke-dashoffset 1800ms cubic-bezier(0.65, 0, 0.35, 1)';
          p.style.strokeDashoffset = '0';
          setTimeout(() => { p.style.transition = 'none'; p.style.strokeDasharray = 'none'; }, 1900);
          e.dots[slug].forEach((c, i) => { c.style.transition = 'none'; c.style.opacity = 0; void c.getBoundingClientRect(); c.style.transition = ''; c.style.transitionDelay = `${300 + i * 10}ms`; c.style.opacity = 1; });
        }
      }
      const zoom = h('button', { type: 'button', class: 'btn btn--line btn--small', 'aria-pressed': String(!!S.zoom) }, S.zoom ? L('Beide ganz zeigen', 'Show both in full') : L('Pizol vergrössern', 'Zoom in on the Pizol'));
      zoom.addEventListener('click', () => { S.zoom = !S.zoom; VIEWS.length.layout(params, false); });
      controls(h('p', { class: 'ctl-note' }, S.zoom
        ? L('Gleiche Achse, nur enger: Der Aletsch läuft unten aus dem Bild.', 'Same axis, just tighter: the Aletsch runs off the bottom.')
        : L('Beide auf derselben Achse. Der Pizol ist die kleine Zickzacklinie oben.', 'Both on the same axis. The Pizol is the small zigzag at the top.')), zoom);
    },
  };
  function renderLength(e, x, y, instant) {
    const ax = fresh(gAxis, instant);
    const span = S.lenDom[0] - S.lenDom[1];
    const stepT = span > 2000 ? 1000 : 200;
    const ticks = [];
    for (let t = 0; t >= S.lenDom[1]; t -= stepT) ticks.push(t);
    yAxis(ax, y, ticks, (v) => (v ? `${signed(v)} m` : '0'), L('Zunge länger (+) oder kürzer (−) als bei der ersten Messung', 'Tongue longer (+) or shorter (−) than at the first measurement'));
    xYears(ax, x, [1880, 1900, 1920, 1940, 1960, 1980, 2000, 2020]);
    const pts = [];
    for (const slug of ['aletsch', 'pizol']) {
      const obs = data[slug].length;
      const start = Number(obs[0].from.slice(0, 4));
      let d = `M${x(start).toFixed(1)},${y(0).toFixed(1)}`;
      obs.forEach((o, i) => {
        const px = x(o.year + 0.7), py = y(o.cumulative_m);
        d += `L${px.toFixed(1)},${py.toFixed(1)}`;
        const c = e.dots[slug][i];
        c.setAttribute('cx', px.toFixed(1)); c.setAttribute('cy', py.toFixed(1));
        c.setAttribute('class', `x-dot x-dot--${slug} ${o.dL_m > 0 ? 'is-adv' : o.dL_m === 0 ? 'is-zero' : ''}`);
        if (py >= P.y - 4 && py <= P.y + P.h + 4) {
          pts.push({ kind: 'len', slug, year: o.year, obs: o, x: px, y: py, ring: { x: px - 6, y: py - 6, w: 12, h: 12 },
            tip: () => ({ title: `${slug === 'aletsch' ? 'Aletsch' : 'Pizol'}, ${o.year}`, value: L(`${signed(o.dL_m, o.dL_m % 1 ? 1 : 0)} m, seit Beginn ${signed(o.cumulative_m)} m`, `${signed(o.dL_m, o.dL_m % 1 ? 1 : 0)} m, since start ${signed(o.cumulative_m)} m`) }) });
        }
      });
      e.paths[slug].setAttribute('d', d);
    }
    points = pts;
    const an = fresh(gAnno, instant);
    const A = data.aletsch, Pi = data.pizol;
    const o06 = A.lenByYear.get(2006), o19 = A.lenByYear.get(2019), o66 = Pi.lenByYear.get(1966);
    const inPlot = (v) => y(v) > P.y && y(v) < P.y + P.h;
    if (inPlot(o06.cumulative_m)) callout(an, { x: x(2006.7) - 4, y: y(o06.cumulative_m), dx: -70, dy: 4, text: L('2006: −114.6 m in einem Jahr', '2006: −114.6 m in one year'), anchor: 'end' });
    if (inPlot(o19.cumulative_m)) callout(an, { x: x(2019.7) - 4, y: y(o19.cumulative_m), dx: -50, dy: 8, text: L('2019: +5.5 m, das einzige Plus', '2019: +5.5 m, the only gain'), anchor: 'end' });
    if (inPlot(o66.cumulative_m)) callout(an, { x: x(1966.7), y: y(o66.cumulative_m), dx: 0, dy: -22, text: L('1964 bis 1966: +161 m', '1964 to 1966: +161 m'), anchor: 'middle', strong: true });
    const endA = A.length[A.length.length - 1], endP = Pi.length[Pi.length.length - 1];
    if (inPlot(endA.cumulative_m)) svgText(an, { class: 'c-anno c-anno--strong', x: x(2024.7) - 6, y: y(endA.cumulative_m) + 26, 'text-anchor': 'end' }, L(`Aletsch ${signed(endA.cumulative_m)} m seit 1870`, `Aletsch ${signed(endA.cumulative_m)} m since 1870`));
    svgText(an, { class: 'c-anno c-anno--strong', x: x(2024.7) - 6, y: y(endP.cumulative_m) + 24, 'text-anchor': 'end' }, L(`Pizol ${signed(endP.cumulative_m)} m seit 1893`, `Pizol ${signed(endP.cumulative_m)} m since 1893`));
  }

  // ---------- Szenarien: 100 Quadrate = Eisvolumen 2017
  const SCEN = { paris: 60, mid: 75, high: null, now: 50 };
  VIEWS.scenario = {
    title: (pr = params) => (slugOf(pr) === 'pizol'
      ? L('Pizol: Was von seiner Fläche 1961 im Jahr 2022 noch da war (gemessen)', 'Pizol: what was left of its 1961 area in 2022 (measured)')
      : L('Modell: Was vom Eis des Aletsch im Jahr 2100 bleibt', 'Model: what remains of the Aletsch ice in 2100')),
    legend: (pr = params) => (slugOf(pr) === 'pizol'
      ? [{ fill: 'var(--pizol)', text: L('2022 noch da', 'still there in 2022') }, { cls: 'sw--hatch', text: L('seit 1961 verschwunden', 'gone since 1961') }]
      : [{ fill: 'var(--aletsch)', text: L('bleibt', 'remains') }, { cls: 'sw--hatch', text: L('geht bis 2100 verloren', 'lost by 2100') }]),
    enter() { hideMarks(A); hideMarks(Pz); },
    layout(pr, first) {
      const pz = slugOf(pr) === 'pizol';
      const e = extra('scenario', (gg) => { gg.sq = Array.from({ length: 100 }, () => svgEl('rect', { class: 'x-sc' }, gg)); gg.big = svgText(gg, { class: 'c-big' }, ''); gg.sub = svgText(gg, { class: 'c-anno' }, ''); });
      const side = Math.min(P.h * 0.92, P.w * 0.6);
      const step = side / 10, cell = step - Math.max(3, step * 0.12);
      const gx = P.x + 4, gy = P.y + (P.h - side) / 2;
      S.sc = S.sc || 'paris';
      const vol = data.pizol.volume[data.pizol.volume.length - 1];
      const lost = pz ? 100 - Math.round((vol.area_end_km2 / vol.area_start_km2) * 100) : SCEN[S.sc];
      const fillKeep = pz ? 'var(--pizol)' : 'var(--aletsch)';
      e.sq.forEach((r, i) => {
        const row = Math.floor(i / 10), col = i % 10;
        place(r, { x: gx + col * step, y: gy + row * step, width: cell, height: cell });
        const keep = lost != null && i < 100 - lost;
        r.style.transitionDelay = anim ? `${(row * 10 + col) * 8}ms` : '0ms';
        r.style.fill = lost == null ? 'transparent' : keep ? fillKeep : 'url(#hatch)';
        r.style.stroke = lost == null ? 'var(--rule-2)' : keep ? 'none' : 'var(--ink-2)';
        r.style.strokeDasharray = lost == null ? '3 2.5' : 'none';
        if (first && anim) { r.style.opacity = 0; requestAnimationFrame(() => (r.style.opacity = 1)); }
      });
      const tx = gx + side + Math.max(20, P.w * 0.04);
      e.big.setAttribute('x', tx); e.big.setAttribute('y', gy + 60);
      e.sub.setAttribute('x', tx); e.sub.setAttribute('y', gy + 90);
      e.big.textContent = lost == null ? L('fast alles', 'almost all') : `−${lost} %`;
      e.sub.textContent = pz ? L('der Fläche seit 1961', 'of the area since 1961') : L('des Volumens bis 2100', 'of the volume by 2100');
      if (pz) {
        controls(h('p', { class: 'ctl-note' }, L(`Gemessen, keine Rechnung: ${fmt(vol.area_start_km2, 2)} km² im Jahr 1961, ${fmt(vol.area_end_km2, 3)} km² im Jahr 2022 (GLAMOS, Volumenänderung).`, `Measured, not modelled: ${fmt(vol.area_start_km2, 2)} km² in 1961, ${fmt(vol.area_end_km2, 3)} km² in 2022 (GLAMOS, volume change).`)));
        fresh(gAxis); fresh(gAnno);
        points = [{ kind: 'scenario', slug: 'pizol', x: gx + side / 2, y: gy + side / 2, hit: { x: gx, y: gy, w: side, h: side }, ring: { x: gx - 4, y: gy - 4, w: side + 4, h: side + 4 }, tip: () => ({ title: L('100 Quadrate', '100 squares'), value: L('= Fläche des Pizol 1961', '= Pizol area in 1961') }) }];
        return;
      }
      const group = h('div', { class: 'scenario', role: 'radiogroup', 'aria-label': L('Szenario', 'Scenario') });
      for (const [k, de, en] of [['paris', 'Pariser Ziele', 'Paris targets'], ['mid', 'Mittlere Emissionen', 'Medium emissions'], ['high', 'Sehr hohe Emissionen', 'Very high emissions'], ['now', 'Klima wie 2008 bis 2018', 'Climate as in 2008 to 2018']]) {
        const b = h('button', { type: 'button', role: 'radio', 'aria-checked': String(S.sc === k) }, L(de, en));
        b.addEventListener('click', () => { S.sc = k; VIEWS.scenario.layout(params, false); hooks.onScenario?.(k); });
        group.append(b);
      }
      controls(group, h('p', { class: 'ctl-note' }, L('Modellrechnung, keine Messung: Jouvet und Huss 2019, Szenarien CH2018, Rechnung ab 2017.', 'Model calculation, not a measurement: Jouvet and Huss 2019, CH2018 scenarios, starting in 2017.')));
      fresh(gAxis); fresh(gAnno);
      points = [{ kind: 'scenario', slug: 'aletsch', sc: S.sc, x: gx + side / 2, y: gy + side / 2, hit: { x: gx, y: gy, w: side, h: side }, ring: { x: gx - 4, y: gy - 4, w: side + 4, h: side + 4 }, tip: () => ({ title: L('100 Quadrate', '100 squares'), value: L('= Eis des Aletsch 2017', '= Aletsch ice in 2017') }) }];
    },
  };

  // ---------- Tooltip-Inhalt für Massenbilanz
  function mbTip(slug, year, split = false) {
    const d = data[slug].mbByYear.get(year);
    if (!d) return { title: `${slug === 'aletsch' ? 'Aletsch' : 'Pizol'}, ${year}`, value: L('nicht gemessen', 'not measured') };
    const s = data[slug].stats;
    const why = d.annual_mm < s.aMean
      ? (d.winter_mm - s.wMean < 0 && Math.abs(d.winter_mm - s.wMean) > Math.abs(d.summer_mm - s.sMean) ? L('vor allem wenig Schnee', 'mainly little snow') : L('vor allem viel Schmelze', 'mainly a lot of melt'))
      : L('besser als ein Durchschnittsjahr', 'better than an average year');
    return {
      title: `${slug === 'aletsch' ? 'Aletsch' : 'Pizol'}, ${year}`,
      value: split ? L(`Winter ${signed(d.winter_mm)}, Sommer ${signed(d.summer_mm)}, Jahr ${signed(d.annual_mm)} mm`, `Winter ${signed(d.winter_mm)}, summer ${signed(d.summer_mm)}, year ${signed(d.annual_mm)} mm`) : `${signed(d.annual_mm)} mm`,
      sub: data[slug].anomalies.has(year) || split ? why : null,
    };
  }

  // =====================================================================================
  // Zusatzgruppen, Messen, Anzeigen
  // =====================================================================================
  const extras = {};
  function extra(name, build) {
    if (!extras[name]) {
      const g = svgEl('g', { class: 'c-extra' }, gExtra);
      build(g);
      extras[name] = g;
    }
    for (const [k, g] of Object.entries(extras)) g.classList.toggle('is-off', k !== name);
    return extras[name];
  }
  function hideExtras() { for (const g of Object.values(extras)) g.classList.add('is-off'); }

  function measure() {
    const r = svg.getBoundingClientRect();
    W = Math.max(280, r.width); H = Math.max(240, r.height);
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const narrow = W < 520;
    const m = { ...M, l: narrow ? 46 : M.l, r: narrow ? 12 : M.r };
    P = { x: m.l, y: m.t, w: W - m.l - m.r, h: H - m.t - m.b };
  }

  function show(name, pr = {}, { animate: an = true } = {}) {
    const first = view !== name;
    if (first && view === 'snow') stopSnow();
    if (first) stopTween();
    if (first) { setHover(-1); pickRing.setAttribute('visibility', 'hidden'); pickedKey = null; }
    view = name;
    params = pr;
    anim = an && !still;
    const v = VIEWS[name];
    head(v.title(), v.legend());
    if (first) { hideExtras(); controls(); }
    if (first) v.enter?.();
    if (!['intro', 'snow', 'length', 'scenario', 'cum'].includes(name)) hideExtras();
    if (name !== 'cum') svg.classList.remove('is-drawing');
    v.layout(pr, first);
    anim = true;
    svg.setAttribute('aria-label', `${v.title()}. ${L('Pfeiltasten wählen einen Wert, Enter: Der Gletscher antwortet.', 'Arrow keys choose a value, Enter: the glacier answers.')}`);
    if (pickedKey) restorePick();
  }

  function relayout() {
    if (!view) return;
    measure();
    anim = false;
    const v = VIEWS[view];
    v.layout(params, false);
    anim = true;
    if (pickedKey) restorePick();
  }
  let rt = 0;
  new ResizeObserver(() => { cancelAnimationFrame(rt); rt = requestAnimationFrame(relayout); }).observe(svg);
  measure();

  // ---------- Hover, Auswahl, Tastatur
  const key = (p) => `${p.kind}/${p.slug}/${p.year ?? ''}`;
  function local(e) {
    const r = svg.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  function nearest(pt) {
    let best = -1, bestD = Infinity;
    points.forEach((p, i) => {
      if (p.hit && pt.x >= p.hit.x && pt.x <= p.hit.x + p.hit.w && pt.y >= p.hit.y && pt.y <= p.hit.y + p.hit.h) { best = i; bestD = -1; }
    });
    if (bestD < 0) return best;
    const colView = ['bars', 'split', 'cum', 'pairs'].includes(view);
    points.forEach((p, i) => {
      if (p.hit) return;
      const d = colView ? Math.abs(p.x - pt.x) : Math.hypot(p.x - pt.x, p.y - pt.y);
      if (d < bestD) { bestD = d; best = i; }
    });
    const limit = colView ? Math.max(14, (S.colStep || 8) * 2, P.w / Math.max(points.length, 1)) : 26;
    return bestD <= limit ? best : -1;
  }
  function setRing(el, p) {
    if (!p) { el.setAttribute('visibility', 'hidden'); return; }
    const r = p.ring || { x: p.x - 6, y: p.y - 6, w: 12, h: 12 };
    place(el, { x: r.x, y: r.y, width: Math.max(4, r.w), height: Math.max(4, r.h) });
    el.setAttribute('visibility', 'visible');
  }
  function setHover(i) {
    active = i;
    const p = points[i];
    setRing(hoverRing, p);
    if (!p) { tipEl.hidden = true; return; }
    const t = p.tip?.();
    if (!t) { tipEl.hidden = true; return; }
    tipEl.replaceChildren(h('strong', {}, t.title), h('span', {}, t.value));
    if (t.sub) tipEl.append(h('span', { class: 'tip-sub' }, t.sub));
    tipEl.append(h('span', { class: 'tip-hint' }, p.kind === 'scenario' ? L('Klick: Erklärung', 'Click: explanation') : L('Klick: Der Gletscher antwortet', 'Click: the glacier answers')));
    tipEl.hidden = false;
    const fr = fig.getBoundingClientRect(), sr = svg.getBoundingClientRect();
    const tw = tipEl.offsetWidth, th = tipEl.offsetHeight;
    let left = sr.left - fr.left + p.x - tw / 2;
    left = clamp(left, 4, fr.width - tw - 4);
    let top = sr.top - fr.top + Math.min(p.y, (p.ring?.y ?? p.y)) - th - 12;
    if (top < 4) top = sr.top - fr.top + p.y + 18;
    tipEl.style.left = `${left}px`;
    tipEl.style.top = `${top}px`;
  }
  function pick(i, notify = true) {
    const p = points[i];
    if (!p) return;
    pickedKey = key(p);
    setRing(pickRing, p);
    if (notify) hooks.onPick?.(p);
  }
  function restorePick() {
    const i = points.findIndex((p) => key(p) === pickedKey);
    if (i >= 0) setRing(pickRing, points[i]); else pickRing.setAttribute('visibility', 'hidden');
  }

  // Zeichnen der Schätzung (nur Ansicht «cum», vor dem Auflösen)
  let drawing = false;
  function guessAt(pt) {
    const { x, y } = S.cum;
    const yr = Math.round(x.inv(pt.x));
    if (yr < 1981) return;
    const v = clamp(y.inv(pt.y), -72, 4);
    S.guess = S.guess || {};
    const last = Math.max(1980, ...Object.keys(S.guess).map(Number).filter((k) => S.guess[k] != null));
    const lastV = last === 1980 ? data.aletsch.mbByYear.get(1980).cumulative_m_we : S.guess[last];
    const to = Math.min(2025, yr);
    if (to > last) for (let k = last + 1; k <= to; k++) S.guess[k] = lastV + ((v - lastV) * (k - last)) / (to - last);
    else if (S.guess[to] != null) S.guess[to] = v;
    drawGuess();
    const pen = extras.cum.pen;
    place(pen, { cx: pt.x, cy: y(v) });
    pen.style.opacity = 1;
    if (S.guess[2025] != null && !S.guessDone) {
      S.guessDone = true;
      extras.cum.zoneText.textContent = '';
    }
  }
  svg.addEventListener('pointerdown', (e) => {
    if (view !== 'cum' || S.revealed || slugOf(params) !== 'aletsch') return;
    const pt = local(e);
    if (pt.x < S.cum.x(1980) - 6) return;
    drawing = true;
    svg.setPointerCapture(e.pointerId);
    extras.cum.zoneText.textContent = '';
    guessAt(pt);
    e.preventDefault();
  });
  svg.addEventListener('pointerup', () => {
    if (!drawing) return;
    drawing = false;
    extras.cum.pen.style.opacity = 0;
    if (S.guessDone) setTimeout(() => reveal(), 350);
  });
  svg.addEventListener('pointermove', (e) => {
    if (drawing) { guessAt(local(e)); return; }
    if (e.pointerType === 'touch') return;
    const i = nearest(local(e));
    if (i !== active) setHover(i);
  });
  svg.addEventListener('pointerleave', () => { if (!drawing) setHover(-1); });
  svg.addEventListener('click', (e) => {
    if (view === 'cum' && slugOf(params) === 'aletsch' && !S.revealed && local(e).x >= S.cum.x(1980) - 6) return;
    const i = nearest(local(e));
    if (i >= 0) pick(i);
  });
  svg.addEventListener('keydown', (e) => {
    if (!points.length) return;
    const order = points.map((p, i) => i).sort((a, b) => points[a].x - points[b].x || points[a].y - points[b].y);
    let pos = order.indexOf(active);
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      pos = pos < 0 ? 0 : clamp(pos + (e.key === 'ArrowRight' ? 1 : -1), 0, order.length - 1);
      setHover(order[pos]);
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const cur = points[active] || points[order[0]];
      const others = points.map((p, i) => i).filter((i) => points[i].slug !== cur.slug);
      if (others.length) setHover(others.sort((a, b) => Math.abs(points[a].x - cur.x) - Math.abs(points[b].x - cur.x))[0]);
    } else if (e.key === 'Enter' || e.key === ' ') {
      if (active >= 0) { e.preventDefault(); pick(active); }
    } else if (e.key === 'Escape') setHover(-1);
  });
  svg.addEventListener('focus', () => { if (active < 0 && points.length) setHover(0); });
  svg.addEventListener('blur', () => setHover(-1));

  onLang(() => { if (view) show(view, params, { animate: false }); });

  return {
    show,
    get view() { return view; },
    /** Einen Punkt markieren, als hätte man ihn angeklickt (z. B. Schritt «1921»). notify = Antwort auslösen */
    highlight(match, notify = false) {
      const i = points.findIndex((p) => p.kind === match.kind && p.slug === match.slug && (match.year == null || p.year === match.year));
      if (i >= 0) pick(i, notify);
    },
    clearPick() { pickedKey = null; pickRing.setAttribute('visibility', 'hidden'); },
    /** Aufgabe «Finde das letzte Plusjahr» gelöst: Markierung im Raster */
    markTask(year, slug = slugOf(params)) { S.taskDone = { ...S.taskDone, [slug]: year }; if (view === 'grid') { anim = false; VIEWS.grid.layout(params, false); anim = true; restorePick(); } },
    /** wessen Messreihe die Ansicht gerade zeigt */
    get slug() { return slugOf(params); },
    reveal,
    get guess() { return S.guess?.[2025] ?? null; },
    get revealed() { return !!S.revealed; },
    setSnowYear: (y) => { if (view === 'snow') { stopSnow(); setSnowYear(y); } },
  };
}
