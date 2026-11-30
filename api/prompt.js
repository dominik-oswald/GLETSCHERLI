// System Prompt, Datenpunkte und Diagramm-Kontext für das Gespräch (aus V3, erweitert).
//
// Aufbau:
//   Block 1  prompts/basis.md mit eingesetztem data/llm_kontext.json  → für alle drei Stimmen gleich, gecacht
//   Block 2  prompts/persona_<stimme>.md (+ prompts/sprache_en.md)    → klein, pro Stimme
//
// Stimmen: aletsch, silvretta, clariden, pizol (Gletscher in der Ich-Form) und erklaerer (Diagramme, Methoden).
// Datenpunkte und Diagramme: Der Browser schickt nur Kennungen (Gletscher, Reihe, Jahr bzw. Diagramm-ID).
// Werte und Beschreibungen setzt der Server selbst ein, damit niemand fremden Text in den Prompt schreibt.

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(path.join(ROOT, rel), 'utf8');

export const GLACIERS = ['aletsch', 'silvretta', 'clariden', 'pizol'];
export const VOICES = [...GLACIERS, 'erklaerer'];
export const NAMES = { aletsch: 'Aletsch', silvretta: 'Silvretta', clariden: 'Clariden', pizol: 'Pizol', erklaerer: 'Erklärer' };

let base;
const personas = new Map();
const sheets = {};

function baseBlock() {
  base ??= read('prompts/basis.md').replace('{{LLM_KONTEXT_JSON}}', read('data/llm_kontext.json').trim());
  return base;
}

/** System Prompt als Liste von Blöcken. Block 1 bleibt byte-gleich, damit der Cache für alle Stimmen greift. */
export function buildSystem(voice, lang = 'de') {
  const key = `${voice}/${lang}`;
  if (!personas.has(key)) {
    let text = read(`prompts/persona_${voice}.md`).trim();
    if (lang === 'en') text += `\n\n${read('prompts/sprache_en.md').trim()}`;
    personas.set(key, text);
  }
  return [
    { type: 'text', text: baseBlock(), cache_control: { type: 'ephemeral' } },
    { type: 'text', text: personas.get(key) },
  ];
}

function sheet(slug) {
  sheets[slug] ??= JSON.parse(read(`data/${slug}.json`));
  return sheets[slug];
}

// Jahre, zu denen es einen Hintergrundtext gibt (IDs wie in V3 03_Story_Skript.md)
const BACKGROUND = {
  1921: '1921', 1948: '1948', 1987: '1987', 2003: '2003', 2006: '2006', 2009: '2009', 2011: '2011',
  2014: '2014-2021', 2021: '2014-2021', 2016: '2017-2018', 2017: '2017-2018', 2018: '2017-2018', 2019: '2019', 2022: '2022',
};
export const SERIES = ['massenbilanz', 'laenge', 'schneegrenze'];

const attr = (v) => String(v).replace(/["<>&]/g, '');

/**
 * point = { glacier, series, year } → '<datenpunkt …/>' oder null, wenn die Anfrage ungültig ist.
 * Werte stammen ausschliesslich aus data/<gletscher>.json.
 */
export function datapointTag(point) {
  if (!point || !GLACIERS.includes(point.glacier) || !SERIES.includes(point.series)) return null;
  const year = Number(point.year);
  if (!Number.isInteger(year) || year < 1860 || year > 2030) return null;
  const s = sheet(point.glacier);
  const a = { gletscher: point.glacier, reihe: point.series, jahr: year };

  if (point.series === 'laenge') {
    const obs = s.length.find((x) => x.year === year);
    if (!obs) {
      a.status = 'nicht gemessen';
    } else {
      Object.assign(a, { von: obs.from, bis: obs.to, aenderung_m: obs.dL_m, kumuliert_m: obs.cumulative_m, datum: obs.date_exact ? 'genau' : 'ungefähr' });
      if (point.glacier === 'pizol' && obs.dL_m > 0 && year >= 1960 && year < 2000) a.hintergrund = '1960er';
    }
  } else {
    const mb = s.massbalance.find((x) => x.year === year);
    if (!mb) {
      a.status = 'nicht gemessen';
      if (point.glacier === 'pizol' && year > 2021) a.hintergrund = '2021-ende';
    } else if (point.series === 'massenbilanz') {
      const n = s.massbalance.length;
      const rank = [...s.massbalance].sort((x, y) => x.annual_mm - y.annual_mm).findIndex((x) => x.year === year) + 1;
      Object.assign(a, {
        winter_mm: mb.winter_mm, sommer_mm: mb.summer_mm, jahr_mm: mb.annual_mm,
        schneegrenze_m: mb.ela_m, naehrgebiet_pct: mb.aar_pct, flaeche_km2: mb.area_km2,
        rang: `${rank} von ${n} (1 = grösster Verlust)`,
        summe_seit_beginn_m_we: mb.cumulative_m_we,
      });
    } else {
      Object.assign(a, {
        schneegrenze_m: mb.ela_m, hoechster_punkt_m: mb.h_max_m, naehrgebiet_pct: mb.aar_pct,
        ueber_dem_gipfel: mb.ela_m > mb.h_max_m ? 'ja' : 'nein',
      });
    }
    if (point.glacier === 'pizol' && year === 2021) a.hintergrund = '2021-ende';
  }
  // Hintergrundtexte gibt es nur für Aletsch und Pizol (aus V3)
  if (!a.hintergrund && !a.status && BACKGROUND[year] && ['aletsch', 'pizol'].includes(point.glacier)) a.hintergrund = BACKGROUND[year];
  return `<datenpunkt ${Object.entries(a).map(([k, v]) => `${k}="${attr(v)}"`).join(' ')}/>`;
}

// Was die Person gerade sieht: Diagramm-ID «<ansicht>-<gletscher>», z. B. «bars-aletsch».
// Die Beschreibung baut der Server aus den Daten; der Browser schickt nur die Kennung.
const VIEW_TEXT = {
  areas: () => 'Vier Quadrate, Fläche im richtigen Verhältnis (Gletscherliste): Aletsch, Clariden, Silvretta und Pizol (als Punkt).',
  grid: (g) => `Raster: ein Quadrat pro Jahr der Massenbilanz von ${g.short} ${g.summary.first} bis ${g.summary.last}, eine Zeile pro Jahrzehnt (Pizol: fünf Jahre). Je dunkler, desto mehr Verlust (Klassen zu 500 mm). Hohl = Jahr mit Zuwachs (${g.summary.positive_years.length} von ${g.summary.n}).${g.summary.gaps.length ? ` Gestrichelt = nicht gemessen (${g.summary.gaps.join(', ')}).` : ''}`,
  bars: (g) => `Balken: Jahresbilanz von ${g.short} ${g.summary.first} bis ${g.summary.last}, nach oben Zuwachs, nach unten Verlust, Achse in Meter Wasser. Eine Treppe zeigt den jeweils geltenden Rekordverlust.`,
  split: (g) => `Geteilte Balken für ${g.short}: nach oben die Winterbilanz (Schnee), nach unten die Sommerbilanz (Schmelze), schwarzer Strich = Jahresbilanz. Waagrechte Linien = Mittel ${g.summary.periods.map((p) => `${p.from}–${p.to}`).join(' und ')}.`,
  cum: (g) => `Linie: aufsummierte Massenbilanz von ${g.short} seit ${g.summary.first} in Meter Wasseräquivalent (Stand ${g.summary.last}: ${g.summary.cumulative_m_we} m).${g.summary.gaps.length ? ' Lücken gestrichelt; die Summe zählt nur gemessene Jahre.' : ''}${g.summary.n < 40 ? ' Dünn daneben der Aletsch in denselben Jahren.' : ''}`,
  snow: (g) => `Punkte: Schneegrenze von ${g.short} am Ende jedes Sommers (m ü. M.), dahinter als Fläche der Höhenbereich des Gletschers (tiefster bis höchster Punkt). Hohle Punkte = Schneegrenze über dem höchsten Punkt.`,
  length: (g) => `Linie: Längenänderung der Zunge von ${g.short} seit der ersten Messung (${g.summary.length.first_year}), ein Punkt pro Messung, hohl = Vorstoss. Letzte Messung ${g.summary.length.last_year}.`,
  compare: (g) => `Zwei Linien: aufsummierte Massenbilanz von ${g.short} und ${NAMES[g.compare.other]} in denselben Jahren ${g.compare.from} bis ${g.compare.to}, beide ab null, pro Quadratmeter.`,
  future: (g) => (g.slug === 'aletsch'
    ? 'Modell (keine Messung): 100 Quadrate = Eisvolumen des Aletsch zu Beginn der Rechnung 2017; gefüllt = bleibt bis 2100, schraffiert = geht verloren, je nach Szenario (Jouvet & Huss 2019).'
    : `Linie: gemessene Fläche von ${g.short} bei jeder geodätischen Vermessung seit ${g.area_points[0].year} (GLAMOS Volumenänderung).`),
};
export function chartTag(id) {
  if (typeof id !== 'string') return null;
  const [view, slug] = id.split('-');
  if (!VIEW_TEXT[view] || !GLACIERS.includes(slug)) return null;
  return `<diagramm id="${view}-${slug}">${VIEW_TEXT[view](sheet(slug))}</diagramm>`;
}
