// Das Diagramm der Story: EIN SVG, das beim Scrollen stehen bleibt (sticky) und sich zum Text
// verändert. Jedes Messjahr des gewählten Gletschers ist ein Element, das von Ansicht zu Ansicht
// wandert: Raster (ein Quadrat pro Jahr) → Balken → Winter/Sommer → Punkte auf der Summenkurve.
// Dazu kommen eigene Ansichten: Flächen der vier, Schneegrenze, Zunge, Vergleich, Was bleibt.
//
// Über dem SVG liegen pro Ansicht etwa vier Hotspots als echte Knöpfe (Tastatur, Fokus, ARIA).
// Sie öffnen das Detail-Panel. Ohne Klick stören sie das Lesen nicht: kleine nummerierte Ringe.
//
// Gezeichnet wird in echten Pixeln (viewBox = Grösse des Elements). Bei Grössenänderung ohne Animation.
//
//   const chart = createChart(figure, data, { onHotspot, tag });
//   chart.show('aletsch', 'bars', { emph: 'records' });

import { svgEl, svgText, h, fmt, signed, clamp, prefersReducedMotion } from './util.js';
import { animate, place } from './tween.js';
import { L, onLang } from './i18n.js';
import { lossBin, ramp, RAMP_HEX, COLOR, WIN, NAME, hotspotsFor, SLUGS } from './data.js';

const DUR = 800;
const M = { l: 58, r: 26, t: 30, b: 38 };

const lin = (d0, d1, r0, r1) => {
  const f = (v) => r0 + ((v - d0) / (d1 - d0)) * (r1 - r0);
  f.inv = (p) => d0 + ((p - r0) / (r1 - r0)) * (d1 - d0);
  return f;
};
const mTick = (v) => (v === 0 ? '0' : `${signed(v / 1000)} m`);
const niceStep = (span) => (span > 3000 ? 1000 : span > 1200 ? 500 : span > 400 ? 200 : span > 150 ? 50 : 20);

export function createChart(fig, data, hooks = {}) {
  const svg = fig.querySelector('[data-chart]');
  const layer = fig.querySelector('[data-hotspots]');
  const titleEl = fig.querySelector('[data-chart-title]');
  const legendEl = fig.querySelector('[data-chart-legend]');
  const noteEl = fig.querySelector('[data-chart-note]');
  const still = prefersReducedMotion();

  const defs = svgEl('defs', {}, svg);
  const hatch = svgEl('pattern', { id: 'hatch', width: 6, height: 6, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, defs);
  svgEl('rect', { width: 6, height: 6, fill: 'var(--bubble)' }, hatch);
  svgEl('line', { x1: 0, y1: 0, x2: 0, y2: 6, stroke: 'var(--ink-2)', 'stroke-width': 1.4 }, hatch);

  const gBack = svgEl('g', {}, svg);
  const gAxis = svgEl('g', {}, svg);
  const gExtra = svgEl('g', {}, svg);
  const gMarks = svgEl('g', { class: 'c-marks' }, svg);
  const gAnno = svgEl('g', {}, svg);

  let W = 0, H = 0, P = { x: 0, y: 0, w: 0, h: 0 };
  let slug = null, view = null, params = {}, pos = {}, activeId = null;
  let anim = true;

  // ---------- Ein Element pro Messjahr: Winter-, Haupt- und Jahresstrich (pro Gletscher)
  const marks = {};
  function marksFor(s) {
    if (!marks[s]) {
      const g = svgEl('g', {}, gMarks);
      marks[s] = { g, list: data[s].massbalance.map((x) => {
        const mk = { year: x.year, d: x };
        for (const k of ['win', 'net', 'tick']) { mk[k] = svgEl('rect', { class: 'm', x: 0, y: 0, width: 0, height: 0 }, g); mk[k].style.opacity = 0; }
        return mk;
      }) };
    }
    return marks[s].list;
  }

  function paint(el, { fill = 'transparent', stroke = 'none', sw = 0, op = 1, delay = 0 } = {}) {
    el.style.transitionDelay = `${delay}ms`;
    el.style.fill = fill;
    el.style.stroke = stroke;
    el.style.strokeWidth = sw;
    el.style.opacity = op;
  }
  const go = (el, attrs, delay = 0, dur = DUR) => (anim ? animate(el, attrs, { dur, delay }) : place(el, attrs));
  const box = (x, y, w, hh, sw = 0) => ({ x: x + sw / 2, y: y + sw / 2, width: Math.max(0, w - sw), height: Math.max(0, hh - sw) });

  function fresh(parent) {
    for (const old of [...parent.children]) {
      if (!anim) { old.remove(); continue; }
      old.classList.remove('is-in');
      setTimeout(() => old.remove(), 450);
    }
    const g = svgEl('g', { class: 'c-layer' }, parent);
    if (anim) requestAnimationFrame(() => requestAnimationFrame(() => g.classList.add('is-in')));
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
  const decadeTicks = (a, b) => {
    const span = b - a, st = span > 80 ? 20 : span > 30 ? 10 : span > 12 ? 4 : 2;
    const out = [];
    for (let y = Math.ceil(a / st) * st; y <= b; y += st) out.push(y);
    return out;
  };
  function label(g, x, y, text, { anchor = 'start', cls = '' } = {}) {
    return svgText(g, { class: `c-anno ${cls}`, x, y, 'text-anchor': anchor }, text);
  }
  function hideMarks(s, y0 = P.y + P.h) {
    if (!marks[s]) return;
    for (const m of marks[s].list) for (const r of [m.win, m.net, m.tick]) { paint(r, { fill: r.style.fill || 'transparent', op: 0 }); go(r, { y: y0, height: 0 }); }
  }
  const hideAllMarks = (except) => { for (const s of Object.keys(marks)) if (s !== except) hideMarks(s); };

  // ---------- Kopf: Titel, Legende, Notiz
  function head(title, legend = [], note = '') {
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
        if (e.stroke) i.style.setProperty('--sw-stroke', e.stroke);
        k.append(i);
      }
      k.append(h('span', {}, e.text));
      return k;
    }));
    noteEl.textContent = note;
    noteEl.hidden = !note;
  }

  const yearX = (first, last) => {
    const n = last - first + 1;
    const step = P.w / n;
    return { step, x: (yr) => P.x + (yr - first + 0.5) * step };
  };
  const g = () => data[slug];
  const nm = () => NAME[slug];

  // =====================================================================================
  // Ansichten. layout(pr, first) zeichnet und setzt pos[id] = { x, y } für die Hotspots.
  // =====================================================================================
  const VIEWS = {};

  // ---------- Die vier Flächen im richtigen Verhältnis (Gletscherliste)
  VIEWS.areas = {
    marks: false,
    title: () => L('Vier Gletscher, Fläche im richtigen Verhältnis', 'Four glaciers, area to scale'),
    legend: () => SLUGS.map((s) => ({ fill: COLOR[s], text: NAME[s] })),
    note: () => L('Fläche laut GLAMOS-Gletscherliste (Aletsch 2023, die anderen 2022).', 'Area from the GLAMOS glacier inventory (Aletsch 2023, the others 2022).'),
    layout(pr, first) {
      fresh(gAxis);
      const an = fresh(gAnno);
      const e = extra('areas', (gg) => { gg.sq = {}; for (const s of SLUGS) gg.sq[s] = svgEl('rect', { class: 'x-area' }, gg); });
      const A = Object.fromEntries(data.vergleich.areas.map((a) => [a.slug, a]));
      const big = A.aletsch.area_km2;
      const narrow = W < 560;
      const S0 = Math.min(P.h * 0.78, P.w * (narrow ? 0.42 : 0.5));
      const ax = P.x + 4, base = P.y + (P.h + S0) / 2 - 18;
      // Die drei Kleinen teilen sich den Platz rechts gleichmässig; reicht er nicht für die
      // Beschriftungen, stehen sie abwechselnd auf zwei Zeilen.
      const x0 = ax + S0 + Math.max(14, P.w * 0.04);
      const slot = (P.x + P.w - x0) / 3;
      const stagger = slot < 84;
      SLUGS.forEach((s, k) => {
        const side = Math.max(3, S0 * Math.sqrt(A[s].area_km2 / big));
        const own = s === 'aletsch';
        const cx = own ? ax + S0 / 2 : x0 + slot * (k - 0.5);
        const sx = own ? ax : cx - side / 2;
        const r = e.sq[s];
        if (first && anim) place(r, { x: sx + side / 2, y: base, width: 0, height: 0 });
        go(r, box(sx, base - side, side, side), own ? 0 : 200 + k * 120, 900);
        r.style.fill = COLOR[s];
        r.style.opacity = s === slug ? 1 : 0.72;
        const ly = base + 20 + (!own && stagger && k % 2 === 0 ? 34 : 0);
        const anchor = own ? 'start' : 'middle';
        const lab = label(an, own ? sx : cx, ly, NAME[s], { anchor, cls: `c-anno--strong ${s === slug ? 'is-own' : ''}` });
        lab.setAttribute('font-weight', s === slug ? '700' : '600');
        label(an, own ? sx : cx, ly + 16, `${fmt(A[s].area_km2, A[s].area_km2 < 1 ? 3 : 1)} km²`, { anchor, cls: 'c-anno--sub' });
        pos[s] = own ? { x: cx, y: base - S0 * 0.5 } : { x: cx, y: base - side - 18 };
      });
      if (!narrow) label(an, x0, P.y + 8, L('Der Pizol ist der Punkt ganz rechts.', 'The Pizol is the dot on the far right.'), { cls: 'c-anno--sub' });
    },
  };

  // ---------- Raster: ein Quadrat pro Jahr, eine Zeile pro Jahrzehnt (Pizol: fünf Jahre)
  VIEWS.grid = {
    marks: true,
    title: () => L(`${nm()}: Massenbilanz, ein Quadrat pro Jahr (${g().stats.first} bis ${g().stats.last})`, `${nm()}: mass balance, one square per year (${g().stats.first} to ${g().stats.last})`),
    legend: () => [
      { ramp: RAMP_HEX[slug], text: L('Verlust: wenig bis viel', 'Loss: little to a lot') },
      g().summary.positive_years.length ? { cls: 'sw--hollow', stroke: COLOR[slug], text: L('hohl: Jahr mit Zuwachs', 'hollow: year with a gain') } : { cls: 'sw--hollow', stroke: COLOR[slug], text: L('Zuwachs: kein einziges Jahr', 'gain: not a single year') },
      ...(g().summary.gaps.length ? [{ cls: 'sw--dashed', text: L('nicht gemessen', 'not measured') }] : []),
    ],
    layout(pr, first) {
      const G = g(), MK = marksFor(slug), short = G.stats.n < 40;
      const first0 = short ? G.stats.first : Math.floor(G.stats.first / 10) * 10;
      const cols = short ? 5 : 10;
      const rows = Math.ceil((G.stats.last - first0 + 1) / cols);
      const labelW = short ? 92 : 54;
      const step = Math.min((P.w - labelW - 8) / cols, (P.h + 8) / rows, short ? 76 : 42);
      const gap = Math.max(3, step * 0.14), cell = step - gap;
      const gx = P.x + (P.w - labelW - cols * step) / 2 + labelW, gy = P.y + (P.h - rows * step) / 2;
      const ax = fresh(gAxis);
      for (let i = 0; i < rows; i++) {
        const a = first0 + i * cols;
        svgText(ax, { class: 'c-tick', x: gx - 10, y: gy + i * step + cell / 2 + 4, 'text-anchor': 'end' }, short ? `${a} ${L('bis', 'to')} ${a + cols - 1}` : L(`${a}er`, `${a}s`));
      }
      const at = (yr) => ({ x: gx + ((yr - first0) % cols) * step, y: gy + Math.floor((yr - first0) / cols) * step });
      const plus = new Set(G.summary.positive_years);
      const lp = G.summary.last_positive_year;
      MK.forEach((m) => {
        const { x, y } = at(m.year);
        const b = lossBin(m.d.annual_mm);
        const sw = b === 0 ? 2 : 0;
        const row = Math.floor((m.year - first0) / cols);
        const delay = first && anim ? row * 50 + ((m.year - first0) % cols) * 10 : 0;
        if (first && anim) place(m.net, { x: x + cell / 2, y: y + cell / 2, width: 0, height: 0 });
        go(m.net, box(x, y, cell, cell, sw), delay, 700);
        let op = 1;
        if (pr.emph === 'plus' && !plus.has(m.year)) op = 0.16;
        if (pr.emph === 'streak' && lp && m.year <= lp) op = 0.16;
        paint(m.net, b === 0 ? { fill: 'var(--bubble)', stroke: COLOR[slug], sw, op, delay } : { fill: ramp(slug, b), op, delay });
        go(m.win, { x, y: y + cell, width: cell, height: 0 });
        paint(m.win, { fill: WIN[slug], op: 0 });
        go(m.tick, { x, y: y + cell / 2, width: cell, height: 0 });
        paint(m.tick, { fill: 'var(--ink)', op: 0 });
        pos[String(m.year)] = { x: x + cell / 2, y: y + cell / 2 };
      });
      hideAllMarks(slug);
      const an = fresh(gAnno);
      for (const yr of G.summary.gaps) {
        const { x, y } = at(yr);
        svgEl('rect', { class: 'x-gap', ...box(x, y, cell, cell, 1.5) }, an);
      }
      if (pr.emph === 'plus') label(an, gx + cols * step - gap, gy - 10, plus.size ? L(`${plus.size} hohle Quadrate`, `${plus.size} hollow squares`) : L('kein hohles Quadrat', 'not a single hollow square'), { anchor: 'end', cls: 'c-anno--strong' });
      if (pr.emph === 'streak' && lp) label(an, gx + cols * step - gap, gy - 10, L(`seit ${lp + 1}: ${G.stats.last - lp} Jahre ohne Plus`, `since ${lp + 1}: ${G.stats.last - lp} years without a gain`), { anchor: 'end', cls: 'c-anno--strong' });
    },
  };

  // ---------- Balken: wie viel pro Jahr
  VIEWS.bars = {
    marks: true,
    title: () => L(`${nm()}: Gewinn oder Verlust pro Jahr, als Wasserschicht`, `${nm()}: gain or loss per year, as a layer of water`),
    legend: () => [{ fill: COLOR[slug], text: L('Jahr mit Verlust', 'Year with a loss') }, { fill: WIN[slug], text: L('Jahr mit Zuwachs', 'Year with a gain') }],
    layout(pr) {
      const G = g(), MK = marksFor(slug);
      const { step, x } = yearX(G.stats.first, G.stats.last);
      const short = G.stats.n < 40;
      const bw = short ? Math.min(step * 0.6, 34) : Math.max(1, step - Math.min(2, step * 0.3));
      const vals = G.massbalance.map((d) => d.annual_mm);
      const hi = Math.max(250, Math.ceil(Math.max(...vals) / 500) * 500 + 200), lo = Math.floor(Math.min(...vals) / 500) * 500 - 150;
      const y = lin(hi, lo, P.y, P.y + P.h), y0 = y(0);
      const ax = fresh(gAxis);
      const ticks = [];
      for (let t = Math.floor(hi / 1000) * 1000; t >= lo; t -= 1000) ticks.push(t);
      yAxis(ax, y, ticks, mTick, L('Wasserschicht pro Jahr, über den ganzen Gletscher', 'Layer of water per year, across the whole glacier'));
      xYears(ax, x, short ? G.massbalance.map((d) => d.year).filter((yr) => step > 44 || yr % 2 === 1) : decadeTicks(G.stats.first, G.stats.last));
      const recs = new Set(G.summary.records.map((r) => r.year));
      MK.forEach((m, i) => {
        const a = m.d.annual_mm;
        const op = pr.emph === 'records' && !recs.has(m.year) ? 0.22 : 1;
        const delay = anim ? i * (short ? 30 : 4) : 0;
        go(m.net, box(x(m.year) - bw / 2, Math.min(y(a), y0), bw, Math.abs(y(a) - y0)), delay);
        paint(m.net, { fill: a > 0 ? WIN[slug] : COLOR[slug], op, delay });
        go(m.win, { x: x(m.year) - bw / 2, y: y0, width: bw, height: 0 });
        paint(m.win, { fill: WIN[slug], op: 0 });
        go(m.tick, { x: x(m.year) - bw / 2 - 1, y: y(a) - 1, width: bw + 2, height: 0 });
        paint(m.tick, { fill: 'var(--ink)', op: 0 });
        pos[String(m.year)] = { x: x(m.year), y: y(a) + (a > 0 ? -16 : 16) };
      });
      hideAllMarks(slug);
      const an = fresh(gAnno);
      if (pr.emph === 'records') {
        // Treppe: der jeweils geltende Rekord
        let d = '';
        const rs = G.summary.records;
        rs.forEach((r, i) => {
          const xa = x(r.year), xb = i + 1 < rs.length ? x(rs[i + 1].year) : P.x + P.w;
          d += `M${xa.toFixed(1)},${y(r.annual_mm).toFixed(1)}H${xb.toFixed(1)}`;
        });
        svgEl('path', { class: 'c-record', d }, an);
        label(an, P.x + P.w, y(rs[rs.length - 1].annual_mm) + 16, L('geltender Rekord', 'standing record'), { anchor: 'end', cls: 'c-anno--sub' });
      }
    },
  };

  // ---------- Winter und Sommer: das Warum
  VIEWS.split = {
    marks: true,
    title: () => L(`${nm()}: Schnee im Winter (oben) und Schmelze im Sommer (unten)`, `${nm()}: snow in winter (up) and melt in summer (down)`),
    legend: () => [
      { fill: WIN[slug], text: L('Winter: Schnee dazu', 'Winter: snow gained') },
      { fill: COLOR[slug], text: L('Sommer: geschmolzen', 'Summer: melted') },
      { cls: 'sw--tick', text: L('Jahr = Winter + Sommer', 'Year = winter + summer') },
      { cls: 'sw--line', text: L('Mittel', 'Mean') },
    ],
    layout(pr) {
      const G = g(), MK = marksFor(slug);
      const { step, x } = yearX(G.stats.first, G.stats.last);
      const short = G.stats.n < 40;
      const bw = short ? Math.min(step * 0.56, 30) : Math.max(1, step - Math.min(2, step * 0.3));
      const hi = Math.ceil(Math.max(...G.massbalance.map((d) => d.winter_mm)) / 500) * 500 + 300;
      const lo = Math.floor(Math.min(...G.massbalance.map((d) => d.summer_mm)) / 500) * 500 - 100;
      const y = lin(hi, lo, P.y, P.y + P.h), y0 = y(0);
      const ax = fresh(gAxis);
      const ticks = [];
      for (let t = Math.floor(hi / 1000) * 1000; t >= lo; t -= 1000) ticks.push(t);
      yAxis(ax, y, ticks, mTick, L('Wasserschicht, über den ganzen Gletscher', 'Layer of water, across the whole glacier'));
      xYears(ax, x, short ? G.massbalance.map((d) => d.year).filter((yr) => step > 44 || yr % 2 === 1) : decadeTicks(G.stats.first, G.stats.last));
      const focus = new Set(pr.focus || []);
      MK.forEach((m, i) => {
        const { winter_mm: w, summer_mm: s, annual_mm: a } = m.d;
        const op = focus.size && !focus.has(m.year) ? 0.14 : 1;
        const delay = anim && !focus.size ? i * (short ? 40 : 5) : 0;
        go(m.win, box(x(m.year) - bw / 2, y(w), bw, y0 - y(w)), delay);
        paint(m.win, { fill: WIN[slug], op, delay });
        go(m.net, box(x(m.year) - bw / 2, y0, bw, y(s) - y0), delay);
        paint(m.net, { fill: COLOR[slug], op, delay });
        go(m.tick, { x: x(m.year) - bw / 2 - 1.5, y: y(a) - 1.25, width: bw + 3, height: 2.5 }, delay);
        paint(m.tick, { fill: 'var(--ink)', op, delay: delay + 300 });
      });
      hideAllMarks(slug);
      for (const hs of G.hotspots.split) {
        const d = G.mbByYear.get(hs.year);
        const up = ['drywinter', 'snowwinter'].includes(hs.kind);
        pos[hs.id] = { x: x(hs.year), y: up ? y(d.winter_mm) - 16 : y(d.summer_mm) + 16 };
      }
      const an = fresh(gAnno);
      // höchstens zwei Mittel: früh und spät (lange Reihen) bzw. alle Jahre (kurze Reihen)
      for (const p of G.summary.periods) {
        const x1 = x(p.from) - step / 2, x2 = x(p.to) + step / 2;
        for (const [v, below] of [[p.winter_mm, false], [p.summer_mm, true]]) {
          svgEl('line', { class: 'c-mean-halo', x1, x2, y1: y(v), y2: y(v), opacity: focus.size ? 0.3 : 1 }, an);
          svgEl('line', { class: 'c-mean', x1, x2, y1: y(v), y2: y(v), opacity: focus.size ? 0.3 : 1 }, an);
          if (!focus.size) label(an, (x1 + x2) / 2, y(v) + (below ? 17 : -8), G.summary.periods.length > 1 ? `${p.from} ${L('bis', 'to')} ${p.to}: Ø ${signed(v)}` : `Ø ${signed(v)}`, { anchor: 'middle', cls: 'c-anno--sub' });
        }
      }
      for (const yr of focus) {
        const d = G.mbByYear.get(yr);
        if (!d) continue;
        const right = x(yr) > P.x + P.w * 0.66;
        const tx = x(yr) + (right ? -14 : 14), anchor = right ? 'end' : 'start';
        label(an, tx, y(d.winter_mm) + 4, L(`${yr}: Winter ${signed(d.winter_mm)}`, `${yr}: winter ${signed(d.winter_mm)}`), { anchor, cls: 'c-anno--strong' });
        label(an, tx, y(d.summer_mm) + 4, L(`Sommer ${signed(d.summer_mm)}`, `summer ${signed(d.summer_mm)}`), { anchor, cls: 'c-anno--strong' });
      }
    },
  };

  // ---------- Summe: Verlust Jahr für Jahr zusammengezählt
  VIEWS.cum = {
    marks: true,
    title: () => L(`${nm()}: Verlust seit ${g().stats.first}, Jahr für Jahr zusammengezählt`, `${nm()}: loss since ${g().stats.first}, added up year by year`),
    legend: () => {
      const G = g();
      const out = [{ cls: 'sw--line-own', stroke: COLOR[slug], text: L('gemessen, zusammengezählt', 'measured, added up') }];
      if (G.stats.n < 40) out.push({ cls: 'sw--line-own sw--thin', stroke: COLOR.aletsch, text: L('Aletsch, dieselben Jahre', 'Aletsch, same years') });
      if (G.summary.gaps.length) out.push({ cls: 'sw--line-dash', text: L(`${G.summary.gaps.join(' und ')} nicht gemessen`, `${G.summary.gaps.join(' and ')} not measured`) });
      return out;
    },
    note: () => (g().summary.gaps.length ? L('Die Summe zählt nur die gemessenen Jahre.', 'The total only counts the measured years.') : ''),
    layout(pr, first) {
      const G = g(), MK = marksFor(slug), short = G.stats.n < 40;
      const pts = [[G.stats.first - 1, 0], ...G.massbalance.map((d) => [d.year, d.cumulative_m_we])];
      let cmp = null;
      if (short) {
        const A = data.aletsch;
        const base = A.mbByYear.get(G.stats.first - 1).cumulative_m_we;
        cmp = [[G.stats.first - 1, 0], ...G.massbalance.map((d) => [d.year, A.mbByYear.get(d.year).cumulative_m_we - base])];
      }
      const all = [...pts, ...(cmp || [])].map((p) => p[1]);
      const vmax = Math.max(0.5, ...all), vmin = Math.min(...all);
      const span = vmax - vmin;
      const x = lin(G.stats.first - 1, G.stats.last, P.x, P.x + P.w);
      const y = lin(vmax + span * 0.06, vmin - span * 0.08, P.y, P.y + P.h);
      const ax = fresh(gAxis);
      const st = span > 40 ? 20 : span > 15 ? 5 : span > 6 ? 2 : 1;
      const ticks = [];
      for (let t = Math.floor(vmax / st) * st; t >= vmin - st * 0.5; t -= st) ticks.push(t);
      yAxis(ax, y, ticks, (v) => (v ? `${signed(v)} m` : '0'), L(`Summe seit ${G.stats.first}, Meter Wasser`, `Total since ${G.stats.first}, metres of water`));
      xYears(ax, x, short ? decadeTicks(G.stats.first - 1, G.stats.last) : decadeTicks(G.stats.first, G.stats.last));
      const e = extra('cum', (gg) => {
        gg.band = svgEl('rect', { class: 'x-band' }, gg);
        gg.cmp = svgEl('path', { class: 'x-line x-line--cmp' }, gg);
        gg.gap = svgEl('path', { class: 'x-line x-line--gap' }, gg);
        gg.line = svgEl('path', { class: 'x-line' }, gg);
      });
      // Linie mit Unterbruch bei Lücken
      let d = '', gapD = '', prev = null;
      for (const [yr, v] of pts) {
        const cmd = prev && yr - prev[0] > 1 ? 'M' : (prev ? 'L' : 'M');
        if (prev && yr - prev[0] > 1) gapD += `M${x(prev[0]).toFixed(1)},${y(prev[1]).toFixed(1)}L${x(yr).toFixed(1)},${y(v).toFixed(1)}`;
        d += `${cmd}${x(yr).toFixed(1)},${y(v).toFixed(1)}`;
        prev = [yr, v];
      }
      e.line.setAttribute('d', d);
      e.line.style.stroke = COLOR[slug];
      e.gap.setAttribute('d', gapD);
      e.cmp.setAttribute('d', cmp ? cmp.map(([yr, v], i) => `${i ? 'L' : 'M'}${x(yr).toFixed(1)},${y(v).toFixed(1)}`).join('') : '');
      e.cmp.style.stroke = COLOR.aletsch;
      if (first && anim) drawIn(e.line, 1400);
      // Band für die Pause
      const pz = G.summary.pause;
      if (pr.emph === 'pause' && pz) {
        place(e.band, { x: x(pz.from - 1), y: P.y, width: x(pz.to) - x(pz.from - 1), height: P.h });
        e.band.style.opacity = 1;
      } else e.band.style.opacity = 0;
      MK.forEach((m, i) => {
        const cx = x(m.year), cy = y(m.d.cumulative_m_we);
        go(m.net, { x: cx - 1.75, y: cy - 1.75, width: 3.5, height: 3.5 }, anim ? i * 5 : 0);
        paint(m.net, { fill: COLOR[slug], op: 1 });
        go(m.win, { x: cx - 1.75, y: cy, width: 3.5, height: 0 }); paint(m.win, { fill: WIN[slug], op: 0 });
        go(m.tick, { x: cx - 1.75, y: cy, width: 3.5, height: 0 }); paint(m.tick, { fill: 'var(--ink)', op: 0 });
        pos[String(m.year)] = { x: cx, y: cy - 18 };
      });
      hideAllMarks(slug);
      const an = fresh(gAnno);
      label(an, x(G.stats.first - 1) + 4, y(0) - 8, L(`Stand ${G.stats.first - 1}`, `level in ${G.stats.first - 1}`), { cls: 'c-anno--sub' });
      const end = G.massbalance[G.massbalance.length - 1];
      label(an, x(end.year) - 4, y(end.cumulative_m_we) + 30, `${end.year}: ${signed(end.cumulative_m_we, 1)} m`, { anchor: 'end', cls: 'c-anno--strong' });
      if (cmp) label(an, x(end.year) - 4, y(cmp[cmp.length - 1][1]) - 10, L(`Aletsch ${signed(cmp[cmp.length - 1][1], 1)} m`, `Aletsch ${signed(cmp[cmp.length - 1][1], 1)} m`), { anchor: 'end', cls: 'c-anno--sub' });
      if (pr.emph === 'pause' && pz) label(an, x((pz.from + pz.to) / 2), P.y + 14, L(`${pz.from} bis ${pz.to}: ${signed(pz.sum_mm / 1000, 1)} m`, `${pz.from} to ${pz.to}: ${signed(pz.sum_mm / 1000, 1)} m`), { anchor: 'middle', cls: 'c-anno--strong' });
      if (pr.emph === 'half' && G.summary.half_year) {
        const hv = G.summary.cumulative_m_we / 2;
        svgEl('line', { class: 'c-half', x1: P.x, x2: P.x + P.w, y1: y(hv), y2: y(hv) }, an);
        label(an, P.x + 6, y(hv) - 7, L(`Hälfte des Verlusts: ${signed(hv, 1)} m`, `half of the loss: ${signed(hv, 1)} m`), { cls: 'c-anno--sub' });
      }
    },
  };

  // ---------- Schneegrenze Jahr für Jahr, vor dem Höhenband des Gletschers
  VIEWS.snow = {
    marks: false,
    title: () => L(`${nm()}: Schneegrenze am Ende des Sommers`, `${nm()}: snow line at the end of summer`),
    legend: () => {
      const out = [{ fill: COLOR[slug], text: L('Schneegrenze', 'snow line') }, { cls: 'sw--band', stroke: COLOR[slug], text: L(`Höhenbereich des ${nm()}`, `altitude range of the ${nm()}`) }];
      if (cmpSnow()) out.push({ fill: COLOR[cmpSnow()], text: L(`${NAME[cmpSnow()]}, zum Vergleich`, `${NAME[cmpSnow()]}, for comparison`) });
      return out;
    },
    note: () => L('Liegt die Schneegrenze über dem höchsten Punkt, bleibt kein Schnee vom Winter liegen.', 'If the snow line is above the highest point, no winter snow survives.'),
    layout(pr, first) {
      const G = g(), other = cmpSnow();
      const sets = [G, ...(other ? [data[other]] : [])];
      const lo = Math.min(...sets.flatMap((s) => s.massbalance.map((d) => Math.min(d.h_min_m, d.ela_m))));
      const hi = Math.max(...sets.flatMap((s) => s.massbalance.map((d) => Math.max(d.h_max_m, d.ela_m))));
      const pad = (hi - lo) * 0.06;
      const y = lin(hi + pad, lo - pad, P.y, P.y + P.h);
      const fx = Math.min(G.stats.first, ...(other ? [data[other].stats.first] : []));
      const x = lin(fx - 0.5, G.stats.last + 0.5, P.x, P.x + P.w);
      const ax = fresh(gAxis);
      const st = niceStep(hi - lo);
      const ticks = [];
      for (let t = Math.ceil((lo - pad) / st) * st; t <= hi + pad; t += st) ticks.push(t);
      yAxis(ax, y, ticks, (v) => `${fmt(v)} m`, L('Höhe über Meer', 'Altitude'));
      xYears(ax, x, decadeTicks(fx, G.stats.last));
      const e = extra('snow', (gg) => { gg.inner = svgEl('g', {}, gg); });
      e.inner.replaceChildren();
      for (const s of sets) {
        const own = s === G;
        const mb = s.massbalance;
        const band = `M${mb.map((d) => `${x(d.year - 0.5).toFixed(1)},${y(d.h_max_m).toFixed(1)}L${x(d.year + 0.5).toFixed(1)},${y(d.h_max_m).toFixed(1)}`).join('L')}`
          + `L${[...mb].reverse().map((d) => `${x(d.year + 0.5).toFixed(1)},${y(d.h_min_m).toFixed(1)}L${x(d.year - 0.5).toFixed(1)},${y(d.h_min_m).toFixed(1)}`).join('L')}Z`;
        const b = svgEl('path', { class: 'x-alt', d: band }, e.inner);
        b.style.fill = COLOR[s.slug];
        b.style.opacity = own ? 0.13 : 0.2;
        const top = svgEl('path', { class: 'x-top', d: `M${mb.map((d) => `${x(d.year - 0.5).toFixed(1)},${y(d.h_max_m).toFixed(1)}L${x(d.year + 0.5).toFixed(1)},${y(d.h_max_m).toFixed(1)}`).join('L')}` }, e.inner);
        top.style.stroke = COLOR[s.slug];
        const line = svgEl('path', { class: 'x-ela-line', d: mb.map((d, i) => `${i && d.year - mb[i - 1].year === 1 ? 'L' : 'M'}${x(d.year).toFixed(1)},${y(d.ela_m).toFixed(1)}`).join('') }, e.inner);
        line.style.stroke = COLOR[s.slug];
        line.style.opacity = own ? 0.45 : 0.6;
        const focus = new Set(pr.focus || []);
        for (const d of mb) {
          const above = d.ela_m > d.h_max_m;
          const c = svgEl('circle', { class: `x-ela ${above ? 'is-above' : ''}`, cx: x(d.year), cy: y(d.ela_m), r: own ? (G.stats.n < 40 ? 5 : 2.8) : 3.4 }, e.inner);
          c.style.fill = above ? 'var(--bubble)' : COLOR[s.slug];
          c.style.stroke = COLOR[s.slug];
          if (focus.size && own && !focus.has(d.year)) c.style.opacity = 0.25;
          if (first && anim && !still) { c.style.opacity = 0; c.style.transitionDelay = `${(d.year - fx) * 6}ms`; requestAnimationFrame(() => requestAnimationFrame(() => (c.style.opacity = focus.size && own && !focus.has(d.year) ? 0.25 : 1))); }
        }
        if (own) for (const d of mb) pos[String(d.year)] = { x: x(d.year), y: y(d.ela_m) - 16 };
        else {
          const m = [...mb].sort((a, b2) => (b2.ela_m - b2.h_max_m) - (a.ela_m - a.h_max_m))[0];
          pos[s.slug] = { x: x(m.year), y: y(m.ela_m) - 16 };
        }
      }
      hideAllMarks(null);
      const an = fresh(gAnno);
      const last = G.massbalance[G.massbalance.length - 1];
      label(an, x(last.year + 0.5), y(last.h_max_m) - 8, L(`höchster Punkt ${fmt(last.h_max_m)} m`, `highest point ${fmt(last.h_max_m)} m`), { anchor: 'end', cls: 'c-anno--sub' });
      const n = G.summary.ela_above_top_years.length;
      if (n) label(an, P.x + 4, P.y + 10, L(`hohle Punkte: Schneegrenze über dem höchsten Punkt (${n} von ${G.stats.n} Jahren)`, `hollow dots: snow line above the highest point (${n} of ${G.stats.n} years)`), { cls: 'c-anno--sub' });
    },
  };
  function cmpSnow() {
    return g().hotspots.snow.find((x) => x.kind === 'elacmp')?.other || null;
  }

  // ---------- Länge der Zunge seit der ersten Messung
  VIEWS.length = {
    marks: false,
    title: () => L(`${nm()}: Länge der Zunge, Änderung seit der ersten Messung`, `${nm()}: tongue length, change since the first measurement`),
    legend: () => [{ fill: COLOR[slug], text: L('Messung', 'measurement') }, { cls: 'sw--hollow-dot', text: L('Messung mit Vorstoss', 'measurement with an advance') }],
    note: () => {
      const L0 = g().summary.length;
      return L0.last_year < 2000 ? L(`Seit ${L0.last_year} wird die Zunge nicht mehr gemessen.`, `The tongue has not been measured since ${L0.last_year}.`) : '';
    },
    layout(pr, first) {
      const G = g(), obs = G.length;
      const start = Number(obs[0].from.slice(0, 4));
      const end = obs[obs.length - 1].year;
      const x = lin(start - 1, end + 1, P.x, P.x + P.w);
      const vals = [0, ...obs.map((o) => o.cumulative_m)];
      const vmax = Math.max(...vals), vmin = Math.min(...vals), span = vmax - vmin || 1;
      const y = lin(vmax + span * 0.08, vmin - span * 0.1, P.y, P.y + P.h);
      const ax = fresh(gAxis);
      const st = niceStep(span);
      const ticks = [];
      for (let t = Math.floor(vmax / st) * st; t >= vmin - st * 0.5; t -= st) ticks.push(t);
      yAxis(ax, y, ticks, (v) => (v ? `${signed(v)} m` : '0'), L('Zunge länger (+) oder kürzer (−) als bei der ersten Messung', 'Tongue longer (+) or shorter (−) than at the first measurement'));
      xYears(ax, x, decadeTicks(start, end));
      const e = extra('length', (gg) => { gg.path = svgEl('path', { class: 'x-len' }, gg); gg.dots = svgEl('g', {}, gg); });
      let d = `M${x(start).toFixed(1)},${y(0).toFixed(1)}`;
      e.dots.replaceChildren();
      const focus = new Set(pr.focus || []);
      for (const o of obs) {
        const px = x(o.year), py = y(o.cumulative_m);
        d += `L${px.toFixed(1)},${py.toFixed(1)}`;
        const c = svgEl('circle', { class: `x-dot ${o.dL_m > 0 ? 'is-adv' : ''}`, cx: px, cy: py, r: obs.length > 80 ? 2.4 : 3.4 }, e.dots);
        c.style.fill = o.dL_m > 0 ? 'var(--bubble)' : COLOR[slug];
        c.style.stroke = o.dL_m > 0 ? 'var(--ink)' : 'var(--bubble)';
        if (focus.size && !focus.has(o.year)) c.style.opacity = 0.35;
        pos[String(o.year)] = { x: px, y: py - 16 };
      }
      e.path.setAttribute('d', d);
      e.path.style.stroke = COLOR[slug];
      if (first && anim) drawIn(e.path, 1600);
      hideAllMarks(null);
      const an = fresh(gAnno);
      const lastO = obs[obs.length - 1];
      label(an, x(lastO.year) - 6, y(lastO.cumulative_m) + 28, L(`${signed(lastO.cumulative_m)} m seit ${start}`, `${signed(lastO.cumulative_m)} m since ${start}`), { anchor: 'end', cls: 'c-anno--strong' });
    },
  };

  // ---------- Gleiche Sommer: zwei Gletscher, dieselben Jahre, zusammengezählt
  VIEWS.compare = {
    marks: false,
    title: () => {
      const c = g().compare;
      return L(`${nm()} und ${NAME[c.other]}: Verlust in denselben Jahren, zusammengezählt`, `${nm()} and ${NAME[c.other]}: loss in the same years, added up`);
    },
    legend: () => [{ cls: 'sw--line-own', stroke: COLOR[slug], text: nm() }, { cls: 'sw--line-own sw--thin', stroke: COLOR[g().compare.other], text: NAME[g().compare.other] }],
    note: () => (g().compare.n < g().compare.to - g().compare.from + 1 ? L('Gezählt sind nur Jahre, in denen beide gemessen wurden.', 'Only years in which both were measured are counted.') : ''),
    layout(pr, first) {
      const c = g().compare;
      let ca = 0, cb = 0;
      const A = [[c.from - 1, 0]], B = [[c.from - 1, 0]];
      for (const r of c.rows) { ca += r.a / 1000; cb += r.b / 1000; A.push([r.year, ca]); B.push([r.year, cb]); }
      const all = [...A, ...B].map((p) => p[1]);
      const vmax = Math.max(0.5, ...all), vmin = Math.min(...all), span = vmax - vmin;
      const x = lin(c.from - 1, c.to, P.x, P.x + P.w);
      const y = lin(vmax + span * 0.06, vmin - span * 0.1, P.y, P.y + P.h);
      const ax = fresh(gAxis);
      const st = span > 40 ? 20 : span > 15 ? 5 : span > 6 ? 2 : 1;
      const ticks = [];
      for (let t = Math.floor(vmax / st) * st; t >= vmin - st * 0.5; t -= st) ticks.push(t);
      yAxis(ax, y, ticks, (v) => (v ? `${signed(v)} m` : '0'), L(`Summe seit ${c.from}, Meter Wasser pro Quadratmeter`, `Total since ${c.from}, metres of water per square metre`));
      xYears(ax, x, decadeTicks(c.from, c.to));
      const e = extra('compare', (gg) => { gg.b = svgEl('path', { class: 'x-line x-line--cmp' }, gg); gg.a = svgEl('path', { class: 'x-line' }, gg); gg.dots = svgEl('g', {}, gg); });
      const path = (arr) => arr.map(([yr, v], i) => `${i ? 'L' : 'M'}${x(yr).toFixed(1)},${y(v).toFixed(1)}`).join('');
      e.a.setAttribute('d', path(A)); e.a.style.stroke = COLOR[slug];
      e.b.setAttribute('d', path(B)); e.b.style.stroke = COLOR[c.other];
      if (first && anim) { drawIn(e.a, 1400); drawIn(e.b, 1400); }
      e.dots.replaceChildren();
      const byYear = new Map(A.map(([yr, v]) => [yr, v]));
      const byYearB = new Map(B.map(([yr, v]) => [yr, v]));
      for (const hs of g().hotspots.compare) {
        const va = byYear.get(hs.year), vb = byYearB.get(hs.year);
        for (const [v, s] of [[va, slug], [vb, c.other]]) {
          const dot = svgEl('circle', { class: 'x-cmp-dot', cx: x(hs.year), cy: y(v), r: 3.6 }, e.dots);
          dot.style.fill = COLOR[s];
        }
        pos[hs.id] = { x: x(hs.year), y: Math.min(y(va), y(vb)) - 18 };
      }
      hideAllMarks(null);
      const an = fresh(gAnno);
      const la = A[A.length - 1][1], lb = B[B.length - 1][1];
      const sep = Math.abs(y(la) - y(lb)) < 30 ? 16 : 0;
      label(an, x(c.to) - 4, y(la) + (la < lb ? 22 + sep : -10 - sep), `${nm()} ${signed(la, 1)} m`, { anchor: 'end', cls: 'c-anno--strong' });
      label(an, x(c.to) - 4, y(lb) + (lb < la ? 22 : -10), `${NAME[c.other]} ${signed(lb, 1)} m`, { anchor: 'end', cls: 'c-anno--sub' });
    },
  };

  // ---------- Was bleibt: Aletsch Szenarien (Modell), sonst gemessene Fläche seit der ersten Vermessung
  VIEWS.future = {
    marks: false,
    title: () => (slug === 'aletsch'
      ? L('Modell: Was vom Eis des Aletsch im Jahr 2100 bleibt', 'Model: what remains of the Aletsch ice in 2100')
      : L(`${nm()}: Fläche bei jeder Vermessung (gemessen)`, `${nm()}: area at each survey (measured)`)),
    legend: () => (slug === 'aletsch'
      ? [{ fill: COLOR.aletsch, text: L('bleibt', 'remains') }, { cls: 'sw--hatch', text: L('geht bis 2100 verloren', 'lost by 2100') }]
      : [{ fill: COLOR[slug], text: L('Fläche, gemessen', 'area, measured') }, { cls: 'sw--line-dash', text: L('Fläche bei der ersten Vermessung', 'area at the first survey') }]),
    note: () => (slug === 'aletsch'
      ? L('Modellrechnung, keine Messung: Jouvet und Huss 2019, Szenarien CH2018, Rechnung ab 2017.', 'Model calculation, not a measurement: Jouvet and Huss 2019, CH2018 scenarios, starting in 2017.')
      : L('GLAMOS Volumenänderung: Fläche zu Beginn und am Ende jeder Vermessungsperiode.', 'GLAMOS volume change: area at the start and end of each survey period.')),
    layout(pr, first) {
      hideAllMarks(null);
      if (slug === 'aletsch') return scenarios(pr, first);
      const G = g(), pts = G.area_points;
      const x = lin(pts[0].year - 2, G.stats.last + 1, P.x, P.x + P.w);
      const top = pts[0].area_km2;
      const y = lin(top * 1.12, 0, P.y, P.y + P.h);
      const ax = fresh(gAxis);
      const st = top > 40 ? 20 : top > 4 ? 1 : top > 1 ? 0.5 : 0.05;
      const ticks = [];
      for (let t = 0; t <= top * 1.1; t += st) ticks.push(Number(t.toFixed(2)));
      yAxis(ax, y, ticks, (v) => (v ? fmt(v, st < 0.1 ? 2 : st < 1 ? 1 : 0) : '0'), L('Fläche in km²', 'Area in km²'));
      xYears(ax, x, decadeTicks(pts[0].year, G.stats.last));
      const e = extra('area', (gg) => { gg.ref = svgEl('line', { class: 'c-half' }, gg); gg.fill = svgEl('path', { class: 'x-area-fill' }, gg); gg.line = svgEl('path', { class: 'x-line' }, gg); gg.dots = svgEl('g', {}, gg); });
      place(e.ref, { x1: P.x, x2: P.x + P.w, y1: y(top), y2: y(top) });
      const d = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.year).toFixed(1)},${y(p.area_km2).toFixed(1)}`).join('');
      e.line.setAttribute('d', d); e.line.style.stroke = COLOR[slug];
      e.fill.setAttribute('d', `${d}L${x(pts[pts.length - 1].year).toFixed(1)},${y(0).toFixed(1)}L${x(pts[0].year).toFixed(1)},${y(0).toFixed(1)}Z`);
      e.fill.style.fill = COLOR[slug];
      if (first && anim) drawIn(e.line, 1400);
      e.dots.replaceChildren();
      for (const p of pts) {
        const c = svgEl('circle', { class: 'x-cmp-dot', cx: x(p.year), cy: y(p.area_km2), r: 3.6 }, e.dots);
        c.style.fill = COLOR[slug];
        pos[String(p.year)] = { x: x(p.year), y: y(p.area_km2) - 18 };
      }
      const an = fresh(gAnno);
      const last = pts[pts.length - 1];
      label(an, x(pts[0].year) + 4, y(top) - 8, `${pts[0].year}: ${fmt(top, top < 1 ? 2 : 1)} km²`, { cls: 'c-anno--sub' });
      label(an, x(last.year) - 4, y(last.area_km2) + 26, L(`${last.year}: ${fmt(last.area_km2, last.area_km2 < 1 ? 3 : 1)} km², ${signed(100 * (last.area_km2 / top - 1))} %`, `${last.year}: ${fmt(last.area_km2, last.area_km2 < 1 ? 3 : 1)} km², ${signed(100 * (last.area_km2 / top - 1))} %`), { anchor: 'end', cls: 'c-anno--strong' });
    },
  };
  function scenarios(pr, first) {
    const vals = data.scenarios.werte;
    const sc = pr.sc || 'paris';
    const lost = vals[sc];
    const e = extra('scenario', (gg) => { gg.sq = Array.from({ length: 100 }, () => svgEl('rect', { class: 'x-sc' }, gg)); gg.big = svgText(gg, { class: 'c-big' }, ''); gg.sub = svgText(gg, { class: 'c-anno' }, ''); gg.sub2 = svgText(gg, { class: 'c-anno c-anno--sub' }, ''); });
    fresh(gAxis);
    const narrow = W < 560;
    const side = Math.min(P.h * 0.94, P.w * (narrow ? 0.66 : 0.56));
    const step = side / 10, cell = step - Math.max(3, step * 0.12);
    const gx = P.x + 2, gy = P.y + (P.h - side) / 2;
    e.sq.forEach((r, i) => {
      const row = Math.floor(i / 10), col = i % 10;
      place(r, { x: gx + col * step, y: gy + row * step, width: cell, height: cell });
      const keep = lost != null && i < 100 - lost;
      r.style.transitionDelay = anim ? `${(row * 10 + col) * 6}ms` : '0ms';
      r.style.fill = lost == null ? 'transparent' : keep ? COLOR.aletsch : 'url(#hatch)';
      r.style.stroke = lost == null ? 'var(--rule-2)' : keep ? 'none' : 'var(--ink-2)';
      r.style.strokeDasharray = lost == null ? '3 2.5' : 'none';
    });
    const sqC = (i) => ({ x: gx + (i % 10) * step + cell / 2, y: gy + Math.floor(i / 10) * step + cell / 2 });
    for (const k of ['paris', 'mid', 'high', 'now']) {
      const remain = vals[k] == null ? 1 : 100 - vals[k];
      pos[k] = sqC(Math.max(0, remain - 1));
    }
    // Zwei Hotspots auf demselben Quadrat vermeiden: «heute» und «Paris» liegen nah, aber nicht gleich
    const tx = gx + side + Math.max(16, P.w * 0.035);
    const nameSc = { paris: L('Pariser Ziele (RCP2.6)', 'Paris targets (RCP2.6)'), mid: L('mittlere Emissionen (RCP4.5)', 'medium emissions (RCP4.5)'), high: L('sehr hohe Emissionen (RCP8.5)', 'very high emissions (RCP8.5)'), now: L('Klima wie 2008 bis 2018', 'climate as in 2008 to 2018') };
    e.big.setAttribute('x', tx); e.big.setAttribute('y', gy + 52);
    e.sub.setAttribute('x', tx); e.sub.setAttribute('y', gy + 80);
    e.sub2.setAttribute('x', tx); e.sub2.setAttribute('y', gy + 98);
    e.big.textContent = lost == null ? L('fast alles', 'almost all') : `−${lost} %`;
    e.sub.textContent = L('des Eisvolumens bis 2100', 'of the ice volume by 2100');
    e.sub2.textContent = nameSc[sc];
    fresh(gAnno);
  }

  // =====================================================================================
  // Hotspots: Knöpfe über dem Diagramm
  // =====================================================================================
  function renderHotspots() {
    const list = hotspotsFor(data, slug, view);
    // Punkte, die sich überlappen würden (z. B. zwei benachbarte Quadrate), auseinanderschieben
    const placed = [];
    const spot = (p) => {
      let { x, y } = p;
      const up = y > P.y + 40;
      for (let k = 0; k < 6 && placed.some((q) => Math.hypot(q.x - x, q.y - y) < 30); k++) y += up ? -30 : 30;
      placed.push({ x, y });
      return { x, y };
    };
    const btns = list.map((hs, i) => {
      const p0 = pos[hs.id];
      if (!p0) return null;
      const p = spot(p0);
      const tag = hooks.tag?.(view, hs, slug) || '';
      const b = h('button', { type: 'button', class: 'hs', 'data-hs': hs.id, 'aria-label': L(`Punkt ${i + 1} von ${list.length}: ${tag}. Details öffnen`, `Point ${i + 1} of ${list.length}: ${tag}. Open details`), 'aria-haspopup': 'dialog' });
      b.append(h('span', { class: 'hs-num', 'aria-hidden': 'true' }, String(i + 1)), h('span', { class: 'hs-tag', 'aria-hidden': 'true' }, tag));
      // im Zeichenfeld bleiben, damit kein Punkt eine Achsenbeschriftung verdeckt
      const x = clamp(p.x, Math.max(14, P.x + 6), Math.min(W - 14, P.x + P.w + 8)), y = clamp(p.y, Math.max(12, P.y - 4), P.y + P.h - 12);
      b.style.left = `${x}px`;
      b.style.top = `${y}px`;
      b.classList.toggle('tag-left', x > W * 0.62);
      b.classList.toggle('is-active', hs.id === activeId);
      b.addEventListener('click', () => hooks.onHotspot?.(view, hs.id, b));
      return b;
    }).filter(Boolean);
    layer.replaceChildren(...btns);
    layer.classList.remove('is-in');
    if (anim) setTimeout(() => layer.classList.add('is-in'), 380);
    else layer.classList.add('is-in');
  }

  function drawIn(path, dur) {
    const l = path.getTotalLength();
    path.style.transition = 'none';
    path.style.strokeDasharray = `${l}`;
    path.style.strokeDashoffset = `${l}`;
    void path.getBoundingClientRect();
    path.style.transition = `stroke-dashoffset ${dur}ms cubic-bezier(0.65, 0, 0.35, 1)`;
    path.style.strokeDashoffset = '0';
    setTimeout(() => { path.style.transition = 'none'; path.style.strokeDasharray = 'none'; }, dur + 60);
  }

  const extras = {};
  function extra(name, build) {
    if (!extras[name]) { const gg = svgEl('g', { class: 'c-extra' }, gExtra); build(gg); extras[name] = gg; }
    for (const [k, gg] of Object.entries(extras)) gg.classList.toggle('is-off', k !== name);
    return extras[name];
  }
  function hideExtras() { for (const gg of Object.values(extras)) gg.classList.add('is-off'); }

  function measure() {
    const r = svg.getBoundingClientRect();
    W = Math.max(280, r.width); H = Math.max(220, r.height);
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const narrow = W < 520;
    const m = { ...M, l: narrow ? 46 : M.l, r: narrow ? 14 : M.r };
    P = { x: m.l, y: m.t, w: W - m.l - m.r, h: H - m.t - m.b };
  }

  function draw(first) {
    const v = VIEWS[view];
    head(v.title(), v.legend(), v.note?.() || '');
    if (first) hideExtras();
    if (v.marks === true) { /* Ansichten mit Jahres-Elementen blenden Zusatzgruppen aus, ausser der Summe */ if (view !== 'cum') hideExtras(); }
    pos = {};
    v.layout(params, first);
    svg.setAttribute('aria-label', `${v.title()}. ${L('Die nummerierten Punkte öffnen Details.', 'The numbered points open details.')}`);
    renderHotspots();
  }

  /** Ansicht zeigen. Neuer Gletscher oder neue Ansicht = Einstieg mit Animation, sonst nur Übergang. */
  function show(s, name, pr = {}, { animate: an = true } = {}) {
    const first = s !== slug || name !== view;
    if (s !== slug && slug && marks[slug]) hideMarks(slug);
    slug = s; view = name; params = pr;
    anim = an && !still;
    draw(first);
    anim = true;
  }

  function relayout() {
    if (!view) return;
    measure();
    anim = false;
    draw(false);
    anim = true;
  }
  let rt = 0;
  new ResizeObserver(() => { cancelAnimationFrame(rt); rt = requestAnimationFrame(relayout); }).observe(svg);
  measure();
  onLang(() => { if (view) { anim = false; draw(false); anim = true; } });

  return {
    show,
    get view() { return view; },
    get slug() { return slug; },
    /** gewählten Hotspot markieren (Panel offen) oder alle zurücksetzen */
    setActive(id) {
      activeId = id;
      for (const b of layer.querySelectorAll('.hs')) b.classList.toggle('is-active', b.dataset.hs === id);
    },
    /** Szenario im Diagramm «Was bleibt» wechseln (Hotspot gewählt) */
    setScenario(sc) { if (view === 'future' && slug === 'aletsch') { params = { ...params, sc }; anim = !still; draw(false); anim = true; } },
    button(id) { return layer.querySelector(`[data-hs="${CSS.escape(id)}"]`); },
  };
}
