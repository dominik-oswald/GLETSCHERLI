// Daten laden (alles von scripts/analyse.py aus den GLAMOS CSVs erzeugt) und kleine Ableitungen.

import { L } from './i18n.js';
import { signed, fmt } from './util.js';

export async function loadData() {
  const get = (f) => fetch(`data/${f}.json`).then((r) => {
    if (!r.ok) throw new Error(`data/${f}.json: ${r.status}`);
    return r.json();
  });
  const [aletsch, pizol, vergleich, kontext] = await Promise.all([get('aletsch'), get('pizol'), get('vergleich'), get('llm_kontext')]);
  for (const g of [aletsch, pizol]) {
    g.slug = g === aletsch ? 'aletsch' : 'pizol';
    g.mbByYear = new Map(g.massbalance.map((x) => [x.year, x]));
    const sorted = [...g.massbalance].sort((a, b) => a.annual_mm - b.annual_mm);
    g.rank = new Map(sorted.map((x, i) => [x.year, i + 1]));
  }
  return { aletsch, pizol, vergleich, hintergrund: kontext.hintergrund };
}

export const NAME = { aletsch: 'Aletsch', pizol: 'Pizol' };
export const COLOR = { aletsch: 'var(--aletsch)', pizol: 'var(--pizol)' };

/** Verlustklasse: 0 = Plusjahr, 1 = 0 bis −500 mm … 6 = mehr als −2’500 mm */
export function lossBin(mm) {
  if (mm > 0) return 0;
  return Math.min(6, Math.floor(-mm / 500) + 1);
}
export const ramp = (slug, bin) => `var(--${slug === 'aletsch' ? 'a' : 'p'}-${bin})`;
export const RAMP_HEX = {
  aletsch: ['#B5D2FF', '#88ADF5', '#5D89E2', '#3766C8', '#244894', '#142F67'],
  pizol: ['#FFBAA2', '#F68D6D', '#DF5E34', '#C22C00', '#8F1A00', '#630A00'],
};

export const mm = (v) => `${signed(v)} mm`;
export const m = (v, d = 0) => `${signed(v, d)} m`;
export const masl = (v) => `${fmt(v)} m ü. M.`.replace('ü. M.', L('ü. M.', 'a.s.l.'));

/** Tooltip für ein Massenbilanz-Jahr. Fehlt das Jahr, sagt der Tooltip das. */
export function mbTip(g, year) {
  const x = g.mbByYear.get(year);
  const title = `${NAME[g.slug]}, ${year}`;
  if (!x) {
    return {
      title,
      rows: [[L('Massenbilanz', 'Mass balance'), L('nicht gemessen', 'not measured')]],
      ask: { point: { glacier: g.slug, series: 'massenbilanz', year }, q: L(`Warum gibt es für ${year} keinen Wert?`, `Why is there no value for ${year}?`) },
    };
  }
  return {
    title,
    rows: [
      [L('Winter', 'Winter'), mm(x.winter_mm)],
      [L('Sommer', 'Summer'), mm(x.summer_mm)],
      [L('Jahr', 'Year'), mm(x.annual_mm)],
      [L('Rang', 'Rank'), L(`${g.rank.get(year)} von ${g.massbalance.length}`, `${g.rank.get(year)} of ${g.massbalance.length}`)],
      [L('Schneegrenze', 'Snow line'), `${fmt(x.ela_m)} m`],
    ],
    ask: { point: { glacier: g.slug, series: 'massenbilanz', year }, q: L(`Was war ${year} los?`, `What happened in ${year}?`) },
  };
}

export function elaTip(g, year) {
  const x = g.mbByYear.get(year);
  const title = `${NAME[g.slug]}, ${year}`;
  if (!x) return mbTip(g, year);
  return {
    title,
    rows: [
      [L('Schneegrenze', 'Snow line'), `${fmt(x.ela_m)} m`],
      [L('Höchster Punkt', 'Highest point'), `${fmt(x.h_max_m)} m`],
      [L('Nährgebiet', 'Accumulation area'), `${fmt(x.aar_pct)} %`],
    ],
    ask: { point: { glacier: g.slug, series: 'schneegrenze', year }, q: L(`Wo lag ${year} deine Schneegrenze?`, `Where was your snow line in ${year}?`) },
  };
}
