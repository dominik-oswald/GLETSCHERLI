// Jahrzehnt-Raster: eine Zeile pro Jahrzehnt, ein Quadrat pro Jahr. Links der Aletsch (1915–2025),
// rechts daneben der Pizol (2007–2021 gemessen, 2022–2025 gestrichelt: nicht mehr gemessen).
// Wird in Kapitel 2 (Massenbilanz, Schneegrenze) und Kapitel 3 (Auffälligkeiten) verwendet.

import { UnitGrid, legend } from '../units.js';
import { L } from '../i18n.js';
import { lossBin, ramp, RAMP_HEX, mbTip, elaTip } from '../data.js';
import { prefersReducedMotion } from '../util.js';

const CELL = 18, GAP = 4, STEP = CELL + GAP;
const LEFT = 46, TOP = 26, PIZOL_COL = 11;
const DECADES = Array.from({ length: 12 }, (_, i) => 1910 + i * 10);
const PIZOL_MEASURED = [2007, 2021];
const PIZOL_LAST = 2025;

export function decadeGrid(svg, data) {
  const { aletsch, pizol } = data;
  const items = [];
  for (const x of aletsch.massbalance) items.push(cell(aletsch, x.year));
  for (let y = PIZOL_MEASURED[0]; y <= PIZOL_LAST; y++) items.push(cell(pizol, y));

  function cell(g, year) {
    const row = DECADES.indexOf(Math.floor(year / 10) * 10);
    const col = (year % 10) + (g === pizol ? PIZOL_COL : 0);
    return {
      key: `${g.slug[0]}${year}`, slug: g.slug, year, g, x: col, y: row,
      px: LEFT + col * STEP, py: TOP + row * STEP,
      mb: g.mbByYear.get(year),
      tip: () => (mode === 'ela' ? elaTip(g, year) : mbTip(g, year)),
    };
  }

  let mode = 'mb';
  const grid = new UnitGrid(svg, {
    cell: CELL, gap: GAP,
    label: () => (mode === 'ela'
      ? L('Schneegrenze über dem höchsten Punkt: beim Aletsch in keinem Jahr, beim Pizol in 11 von 15 Jahren.', 'Snow line above the highest point: never on the Aletsch, on the Pizol in 11 of 15 years.')
      : L('Massenbilanz pro Jahr. Aletsch 1915 bis 2025: 18 von 111 Jahren im Plus, seit 1988 keines. Pizol 2007 bis 2021: kein Jahr im Plus, ab 2022 nicht mehr gemessen.', 'Mass balance per year. Aletsch 1915 to 2025: 18 of 111 years positive, none since 1988. Pizol 2007 to 2021: no positive year, not measured from 2022.')),
  });
  const width = LEFT + (PIZOL_COL + 10) * STEP - GAP;
  const height = TOP + DECADES.length * STEP - GAP;
  const labels = () => [
    { x: LEFT, y: 14, text: 'Aletsch', strong: true },
    { x: LEFT + PIZOL_COL * STEP, y: 14, text: 'Pizol', strong: true },
    ...DECADES.map((d, i) => ({ x: LEFT - 10, y: TOP + i * STEP + CELL - 5, text: String(d), anchor: 'end' })),
  ];
  grid.set(items, { width, height, labels: labels() });

  const still = prefersReducedMotion();
  /**
   * opts.mode: 'mb' (Massenbilanz) | 'ela' (Schneegrenze über dem Gipfel)
   * opts.show: 'aletsch' | 'both'
   * opts.focus: Set von keys, die voll bleiben (alle anderen blass) oder null
   * opts.build: Aufbau Zeile für Zeile
   */
  function draw({ mode: m = 'mb', show = 'both', focus = null, build = false, dimBefore = null } = {}) {
    mode = m;
    grid.paint((it) => {
      if (it.slug === 'pizol' && show !== 'both') return { hidden: true };
      const delay = build && !still ? it.y * 70 + (it.year % 10) * 12 : 0;
      let p;
      if (!it.mb) {
        p = { stroke: 'var(--rule-2)', strokeWidth: 1.2, dash: '3 2.5' };
      } else if (mode === 'ela') {
        const above = it.mb.ela_m > it.mb.h_max_m;
        p = { fill: above ? ramp(it.slug, 5) : ramp(it.slug, 1) };
      } else {
        const b = lossBin(it.mb.annual_mm);
        p = b === 0 ? { fill: 'var(--paper-2)', stroke: `var(--${it.slug})` } : { fill: ramp(it.slug, b) };
      }
      p.delay = delay;
      if (focus && !focus.has(it.key)) p.opacity = 0.22;
      if (dimBefore && it.year < dimBefore) p.opacity = 0.22;
      return p;
    });
  }

  function drawLegend(el, m = 'mb', show = 'both') {
    if (m === 'ela') {
      legend(el, [
        { ramp: [RAMP_HEX.aletsch[4], RAMP_HEX.pizol[4]], text: L('über dem höchsten Punkt', 'above the highest point') },
        { ramp: [RAMP_HEX.aletsch[0], RAMP_HEX.pizol[0]], text: L('darunter', 'below it') },
        { cls: 'sw--dashed', text: L('nicht gemessen', 'not measured') },
      ]);
      return;
    }
    const entries = [
      { ramp: RAMP_HEX.aletsch, text: L('Verlust: 0 bis über 2.5 m Wasser', 'Loss: 0 to over 2.5 m of water') },
    ];
    if (show === 'both') entries.push({ ramp: RAMP_HEX.pizol, text: 'Pizol' });
    entries.push({ cls: 'sw--hollow', text: L('Plusjahr', 'Gain year') });
    if (show === 'both') entries.push({ cls: 'sw--dashed', text: L('nicht gemessen', 'not measured') });
    legend(el, entries);
  }

  return { grid, draw, drawLegend, relabel: () => grid.setLabels(labels()) };
}

