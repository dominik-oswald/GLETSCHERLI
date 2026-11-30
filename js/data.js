// Daten laden (alles aus V3 scripts/analyse.py, aus den GLAMOS CSVs erzeugt) und Ableitungen,
// die Diagramme und Antworten brauchen: Ränge, Mittelwerte, Auffälligkeiten, Summen.

import { L } from './i18n.js';
import { signed, fmt } from './util.js';

export const NAME = { aletsch: 'Aletsch', pizol: 'Pizol', erklaerer: 'Erklärer' };
export const nameOf = (slug) => (slug === 'erklaerer' ? L('Erklärer', 'Explainer') : NAME[slug]);
export const ROLE = {
  aletsch: () => L('der Archivar', 'the archivist'),
  pizol: () => L('der Seismograf', 'the seismograph'),
  erklaerer: () => L('erklärt die Diagramme', 'explains the charts'),
};

// Jahre, zu denen es einen Hintergrundtext gibt (IDs wie in V3 03_Story_Skript.md)
const BG_YEAR = {
  1921: '1921', 1948: '1948', 1987: '1987', 2003: '2003', 2006: '2006', 2009: '2009', 2011: '2011',
  2014: '2014-2021', 2021: '2014-2021', 2019: '2019', 2022: '2022',
};
export function bgFor(slug, year, series = 'massenbilanz') {
  if (slug === 'pizol') {
    if (series === 'laenge' && year >= 1960 && year < 2000) return '1960er';
    if (year >= 2016 && year <= 2019 && series !== 'laenge') return '2017-2018';
    if (year >= 2021) return '2021-ende';
  }
  if (series === 'laenge' && slug === 'aletsch' && ![2006, 2019, 2022].includes(year)) return null;
  return BG_YEAR[year] || null;
}

export async function loadData() {
  const get = (f) => fetch(`data/${f}.json`).then((r) => {
    if (!r.ok) throw new Error(`data/${f}.json: ${r.status}`);
    return r.json();
  });
  const [aletsch, pizol, vergleich, kontext] = await Promise.all([get('aletsch'), get('pizol'), get('vergleich'), get('llm_kontext')]);
  for (const [slug, g] of [['aletsch', aletsch], ['pizol', pizol]]) {
    g.slug = slug;
    const mb = g.massbalance;
    g.mbByYear = new Map(mb.map((x) => [x.year, x]));
    g.rank = new Map([...mb].sort((a, b) => a.annual_mm - b.annual_mm).map((x, i) => [x.year, i + 1]));
    g.summerRank = new Map([...mb].sort((a, b) => a.summer_mm - b.summer_mm).map((x, i) => [x.year, i + 1]));
    g.winterRank = new Map([...mb].sort((a, b) => a.winter_mm - b.winter_mm).map((x, i) => [x.year, i + 1]));
    const mean = (k) => mb.reduce((s, x) => s + x[k], 0) / mb.length;
    const aMean = mean('annual_mm');
    const aSd = Math.sqrt(mb.reduce((s, x) => s + (x.annual_mm - aMean) ** 2, 0) / mb.length);
    g.stats = {
      n: mb.length, first: mb[0].year, last: mb[mb.length - 1].year,
      wMean: mean('winter_mm'), sMean: mean('summer_mm'), aMean, aSd, elaMean: mean('ela_m'),
    };
    // Auffällige Jahre: mehr als 1.8 Standardabweichungen vom Mittel (Aletsch: 9 von 111 Jahren)
    g.anomalies = new Set(mb.filter((x) => Math.abs(x.annual_mm - aMean) > 1.8 * aSd).map((x) => x.year));
    g.lenByYear = new Map(g.length.map((o) => [o.year, o]));
  }
  // Ab wann war die Hälfte des Aletsch-Verlusts seit 1915 erreicht?
  const total = aletsch.summary.cumulative_m_we;
  aletsch.halfYear = aletsch.massbalance.find((x) => x.cumulative_m_we <= total / 2).year;
  return { aletsch, pizol, vergleich, hintergrund: kontext.hintergrund };
}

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
export const masl = (v) => `${fmt(v)} ${L('m ü. M.', 'm a.s.l.')}`;
/** Wasserschicht in Worten: 2866 → «2.9 Metern» / 386 → «39 Zentimetern» */
export function layer(mmAbs) {
  return mmAbs >= 1000
    ? L(`${fmt(mmAbs / 1000, 1)} Metern`, `${fmt(mmAbs / 1000, 1)} metres`)
    : L(`${fmt(mmAbs / 10)} Zentimetern`, `${fmt(mmAbs / 10)} centimetres`);
}
