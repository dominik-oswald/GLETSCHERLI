// Kapitel 2, Szene «Massenbilanz und Schneegrenze» (Jahrzehnt-Raster + Periodenbalken)
// und Kapitel 3 «Auffälligkeiten» (dasselbe Raster, ein Jahr nach dem anderen hervorgehoben).

import { decadeGrid } from './decades.js';
import { legend } from '../units.js';
import { scene } from '../scene.js';
import { L, onLang } from '../i18n.js';
import { svgEl, signed } from '../util.js';

export function initBalance(root, data) {
  const d = decadeGrid(root.querySelector('[data-grid="decades"]'), data);
  const gridLayer = root.querySelector('[data-layer="grid"]');
  const periodsLayer = root.querySelector('[data-layer="periods"]');
  const legendEl = root.querySelector('[data-legend="balance"]');
  const titleEl = root.querySelector('[data-balance-title]');
  const periods = periodChart(root.querySelector('[data-chart="periods"]'), data.aletsch.summary.periods);

  let last = 0;
  const plus = new Set(data.aletsch.summary.positive_years.map((y) => `a${y}`));
  const steps = [
    { layer: 'grid', title: 'mb', draw: { show: 'aletsch', build: true }, legend: ['mb', 'aletsch'] },
    { layer: 'grid', title: 'mb', draw: { show: 'aletsch', focus: plus }, legend: ['mb', 'aletsch'] },
    { layer: 'periods', title: 'periods', summer: false },
    { layer: 'periods', title: 'periods', summer: true },
    { layer: 'grid', title: 'mb', draw: { show: 'both' }, legend: ['mb', 'both'] },
    { layer: 'grid', title: 'ela', draw: { mode: 'ela', show: 'both' }, legend: ['ela', 'both'] },
    { layer: 'grid', title: 'ela', draw: { mode: 'ela', show: 'both', focus: setOf(data.aletsch, 'a') }, legend: ['ela', 'both'] },
    { layer: 'grid', title: 'ela', draw: { mode: 'ela', show: 'both', focus: setOf(data.pizol, 'p') }, legend: ['ela', 'both'] },
  ];
  const titles = {
    mb: () => L('Massenbilanz: ein Quadrat pro Jahr', 'Mass balance: one square per year'),
    periods: () => L('Aletsch: Winter und Sommer, Mittel über 30 Jahre', 'Aletsch: winter and summer, 30-year averages'),
    ela: () => L('Lag die Schneegrenze über dem höchsten Punkt?', 'Was the snow line above the highest point?'),
  };

  function show(i) {
    last = i;
    const s = steps[i];
    if (!s) return;
    gridLayer.hidden = s.layer !== 'grid';
    periodsLayer.hidden = s.layer !== 'periods';
    titleEl.textContent = titles[s.title]();
    if (s.layer === 'grid') {
      d.draw(s.draw);
      d.drawLegend(legendEl, ...s.legend);
    } else {
      periods.draw(s.summer);
      legend(legendEl, [
        { fill: 'var(--a-2)', text: L('Winter: Schnee dazu', 'Winter: snow gained') },
        { fill: 'var(--a-5)', text: L('Sommer: geschmolzen', 'Summer: melted') },
        { cls: 'sw--line', text: L('Jahr, in mm Wasser', 'Year, in mm of water') },
      ]);
    }
  }
  scene(root, show);
  onLang(() => { periods.relabel(); show(last); });
}

const setOf = (g, prefix) => new Set(g.massbalance.map((x) => `${prefix}${x.year}`));

/** Drei Perioden: Winter nach oben, Sommer nach unten, Jahresbilanz als Strich. Nur Aletsch-Daten. */
function periodChart(svg, periods) {
  const W = 520, H = 330, top = 60, bottom = 26, left = 8;
  const max = Math.max(...periods.map((p) => p.winter_mm));
  const min = Math.min(...periods.map((p) => p.summer_mm));
  const y = (v) => top + ((max - v) / (max - min)) * (H - top - bottom);
  const colW = (W - left) / periods.length;
  const barW = 54;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.style.maxWidth = `${W * 1.2}px`;
  const els = [];

  function render() {
    svg.replaceChildren();
    els.length = 0;
    svgEl('line', { class: 'axis-zero', x1: 0, x2: W, y1: y(0), y2: y(0) }, svg);
    periods.forEach((p, i) => {
      const cx = left + colW * i + colW / 2;
      const head = svgEl('text', { class: 'bar-head', x: cx, y: 14, 'text-anchor': 'middle' }, svg);
      head.textContent = p.period.replace('–', L(' bis ', ' to '));
      const al = svgEl('text', { class: 'bar-label bar-label--muted', x: cx, y: 32, 'text-anchor': 'middle' }, svg);
      al.textContent = L(`Jahr ${signed(p.annual_mm)}`, `Year ${signed(p.annual_mm)}`);
      const w = svgEl('rect', { x: cx - barW - 2, y: y(p.winter_mm), width: barW, height: y(0) - y(p.winter_mm), fill: 'var(--a-2)' }, svg);
      const s = svgEl('rect', { x: cx + 2, y: y(0), width: barW, height: y(p.summer_mm) - y(0), fill: 'var(--a-5)' }, svg);
      const wl = svgEl('text', { class: 'bar-label', x: cx - barW / 2 - 2, y: y(p.winter_mm) - 6, 'text-anchor': 'middle' }, svg);
      wl.textContent = signed(p.winter_mm);
      const sl = svgEl('text', { class: 'bar-label', x: cx + barW / 2 + 2, y: y(p.summer_mm) + 16, 'text-anchor': 'middle' }, svg);
      sl.textContent = signed(p.summer_mm);
      const tick = svgEl('line', { x1: cx - barW - 8, x2: cx + barW + 8, y1: y(p.annual_mm), y2: y(p.annual_mm), stroke: 'var(--ink)', 'stroke-width': 2 }, svg);
      for (const el of [w, s, tick]) el.style.transition = 'opacity 480ms cubic-bezier(0.22, 1, 0.36, 1)';
      els.push({ w, s, wl, sl });
    });
    svg.setAttribute('aria-label', L(
      `Aletsch, Mittel über 30 Jahre. ${periods.map((p) => `${p.period.replace('–', ' bis ')}: Winter ${signed(p.winter_mm)}, Sommer ${signed(p.summer_mm)}, Jahr ${signed(p.annual_mm)} mm`).join('. ')}.`,
      `Aletsch, 30-year averages. ${periods.map((p) => `${p.period.replace('–', ' to ')}: winter ${signed(p.winter_mm)}, summer ${signed(p.summer_mm)}, year ${signed(p.annual_mm)} mm`).join('. ')}.`,
    ));
  }
  render();
  return {
    relabel: render,
    draw(summerFocus) {
      for (const e of els) {
        e.w.style.opacity = summerFocus ? 0.35 : 1;
        e.wl.style.opacity = summerFocus ? 0.5 : 1;
      }
    },
  };
}

// ---------- Kapitel 3
export function initEvents(root, data) {
  const d = decadeGrid(root.querySelector('[data-grid="events"]'), data);
  const legendEl = root.querySelector('[data-legend="events"]');
  const plus6099 = data.aletsch.summary.positive_years.filter((y) => y >= 1960 && y <= 1999).map((y) => `a${y}`);
  const events = [
    { ring: ['a1921'] },
    { ring: plus6099 },
    { ring: ['a1987'], dimBefore: 1987 },
    { ring: ['a2003'] },
    { ring: ['a2006'] },
    { ring: ['a2009', 'p2009'] },
    { ring: ['a2019'] },
    { ring: ['a2022', 'p2022'] },
  ];
  let last = 0;
  function show(i) {
    last = i;
    const e = events[i];
    if (!e) return;
    const focus = e.dimBefore ? null : new Set(e.ring);
    d.draw({ show: 'both', focus, dimBefore: e.dimBefore });
    d.grid.ring(e.ring);
    d.drawLegend(legendEl, 'mb', 'both');
  }
  scene(root, show);
  onLang(() => show(last));
}
