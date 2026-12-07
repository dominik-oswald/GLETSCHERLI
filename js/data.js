// Daten laden (alles aus scripts/analyse.py, aus den GLAMOS CSVs gerechnet) und kleine Ableitungen,
// die Diagramme, Texte und Antworten brauchen: Ränge, Mittel, Nachschlagen nach Jahr.

import { L } from './i18n.js';
import { signed, fmt } from './util.js';

export const SLUGS = ['aletsch', 'silvretta', 'clariden', 'pizol'];
/** V15: Reihenfolge in der Kopfzeile, auf der Hero-Karte und im Schluss (West nach Ost) */
export const MENU_ORDER = ['aletsch', 'clariden', 'pizol', 'silvretta'];
export const NAME = { aletsch: 'Aletsch', silvretta: 'Silvretta', clariden: 'Clariden', pizol: 'Pizol', erklaerer: 'Erklärer' };
export const nameOf = (slug) => (slug === 'erklaerer' ? L('Erklärer', 'Explainer') : NAME[slug]);
/** Charakter-Zeile: «Aletsch, der Archivar» */
export const ROLE = {
  aletsch: () => L('der Archivar', 'the archivist'),
  silvretta: () => L('der Wetterfrosch', 'the weather frog'),
  clariden: () => L('der Zähe', 'the tough one'),
  pizol: () => L('der Geist', 'the ghost'),   // V14: statt «der Seismograf»: gilt seit 2022 als erloschen
  erklaerer: () => L('erklärt die Diagramme', 'explains the charts'),
};
export const FULLNAME = {
  aletsch: () => L('Grosser Aletschgletscher', 'Great Aletsch Glacier'),
  silvretta: () => L('Silvrettagletscher', 'Silvretta Glacier'),
  clariden: () => L('Claridenfirn', 'Clariden Glacier'),
  pizol: () => L('Pizolgletscher', 'Pizol Glacier'),
};
export const COLOR = { aletsch: 'var(--aletsch)', silvretta: 'var(--silvretta)', clariden: 'var(--clariden)', pizol: 'var(--pizol)' };
export const WIN = { aletsch: 'var(--a-win)', silvretta: 'var(--s-win)', clariden: 'var(--c-win)', pizol: 'var(--p-win)' };
const RAMP_KEY = { aletsch: 'a', silvretta: 's', clariden: 'c', pizol: 'p' };
export const ramp = (slug, bin) => `var(--${RAMP_KEY[slug]}-${bin})`;
export const RAMP_HEX = {
  aletsch: ['#B5D2FF', '#88ADF5', '#5D89E2', '#3766C8', '#244894', '#142F67'],
  silvretta: ['#A8E6D6', '#6FCDB6', '#34AE93', '#008A70', '#006653', '#00463A'],
  clariden: ['#FBC2E2', '#F494CA', '#E04BA6', '#B92E85', '#8A1A62', '#5E0D42'],
  pizol: ['#FFBAA2', '#F68D6D', '#DF5E34', '#C22C00', '#8F1A00', '#630A00'],
};

// Hintergrundtexte (V3) gibt es nur für Aletsch und Pizol
const BG_YEAR = { 1921: '1921', 1948: '1948', 1987: '1987', 2003: '2003', 2006: '2006', 2009: '2009', 2011: '2011', 2019: '2019', 2022: '2022' };
export function bgFor(slug, year, series = 'massenbilanz') {
  if (slug === 'pizol') {
    if (series === 'laenge' && year >= 1960 && year < 2000) return '1960er';
    if (year >= 2016 && year <= 2019 && series !== 'laenge') return '2017-2018';
    if (year >= 2021) return '2021-ende';
    if (year === 2011) return '2011';
    return null;
  }
  if (slug !== 'aletsch') return null;
  if (series === 'laenge' && ![2006, 2019, 2022].includes(year)) return null;
  return BG_YEAR[year] || null;
}

export async function loadData() {
  const get = (f) => fetch(`data/${f}.json`).then((r) => {
    if (!r.ok) throw new Error(`data/${f}.json: ${r.status}`);
    return r.json();
  });
  const [aletsch, silvretta, clariden, pizol, vergleich, kontext, extern, karten, szenarien, schweiz, relief] = await Promise.all(
    [...SLUGS, 'vergleich', 'llm_kontext', 'extern', 'karten', 'szenarien', 'schweiz', 'relief'].map(get),
  );
  const data = { aletsch, silvretta, clariden, pizol, vergleich, hintergrund: kontext.hintergrund, extern, karten, szenarien, schweiz, relief };
  for (const slug of SLUGS) {
    const g = data[slug];
    const mb = g.massbalance;
    g.mbByYear = new Map(mb.map((x) => [x.year, x]));
    g.rank = new Map([...mb].sort((a, b) => a.annual_mm - b.annual_mm).map((x, i) => [x.year, i + 1]));
    g.summerRank = new Map([...mb].sort((a, b) => a.summer_mm - b.summer_mm).map((x, i) => [x.year, i + 1]));
    g.winterRank = new Map([...mb].sort((a, b) => a.winter_mm - b.winter_mm).map((x, i) => [x.year, i + 1]));
    g.elaRank = new Map([...mb].sort((a, b) => b.ela_m - a.ela_m).map((x, i) => [x.year, i + 1]));
    const s = g.summary;
    g.stats = { n: s.n, first: s.first, last: s.last, wMean: s.mean.winter_mm, sMean: s.mean.summer_mm, aMean: s.mean.annual_mm, elaMean: s.mean.ela_m };
    g.lenByYear = new Map(g.length.map((o) => [o.year, o]));
    // V7 «Lebenserwartung»: ein Punkt pro Klimaszenario (GloGEM). Der Pizol gilt als erloschen: dort bleiben
    // die Punkte der gemessenen Fläche (analyse.py).
    if (slug !== 'pizol') g.hotspots.future = ['ssp126', 'ssp245', 'ssp585'].map((id) => ({ id, kind: 'ssp', year: null }));
    // V13: die drei grössten Plus-Jahre bekommen eigene Punkte im Balkendiagramm. Das Panel erklärt aus den
    // Messwerten, warum (Winter und Sommer im Vergleich zum Mittel). Der Pizol hatte nie ein Plus.
    const plus = mb.filter((x) => x.annual_mm > 0).sort((a, b) => b.annual_mm - a.annual_mm).slice(0, 3);
    plus.forEach((x, i) => {
      if (!g.hotspots.bars.some((h) => h.year === x.year)) g.hotspots.bars.push({ id: `plus${x.year}`, kind: 'plus', year: x.year, rank: i + 1 });
    });
    g.hotspots.bars.sort((a, b) => a.year - b.year);
  }
  data.scenarios = extern.fakten.find((f) => f.id === 'aletsch_szenarien');
  data.extinct = extern.fakten.find((f) => f.id === 'pizol_erloschen');
  return data;
}

/** Alle Hotspots eines Diagramms für einen Gletscher */
export function hotspotsFor(data, slug, view) {
  if (view === 'areas') return data.vergleich.hotspots;
  return data[slug].hotspots[view] || [];
}

/** Verlustklasse: 0 = Plusjahr, 1 = 0 bis −500 mm … 6 = mehr als −2’500 mm */
export function lossBin(mm) {
  if (mm > 0) return 0;
  return Math.min(6, Math.floor(-mm / 500) + 1);
}

export const mm = (v) => `${signed(v)} mm`;
export const masl = (v) => `${fmt(v)} ${L('m ü. M.', 'm a.s.l.')}`;
/** Wasserschicht in Worten: 2866 → «2.9 Metern» / 386 → «39 Zentimetern» */
export function layer(mmAbs) {
  return mmAbs >= 1000
    ? L(`${fmt(mmAbs / 1000, 1)} Metern`, `${fmt(mmAbs / 1000, 1)} metres`)
    : L(`${fmt(mmAbs / 10)} Zentimetern`, `${fmt(mmAbs / 10)} centimetres`);
}
