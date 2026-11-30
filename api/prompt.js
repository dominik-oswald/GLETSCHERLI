// System Prompt, Datenpunkte und Diagramm-Kontext für das Gespräch (aus V3, erweitert).
//
// Aufbau:
//   Block 1  prompts/basis.md mit eingesetztem data/llm_kontext.json  → für alle drei Stimmen gleich, gecacht
//   Block 2  prompts/persona_<stimme>.md (+ prompts/sprache_en.md)    → klein, pro Stimme
//
// Stimmen: aletsch, pizol (Gletscher in der Ich-Form) und erklaerer (erklärt Diagramme und Methoden).
// Datenpunkte und Diagramme: Der Browser schickt nur Kennungen (Gletscher, Reihe, Jahr bzw. Diagramm-ID).
// Werte und Beschreibungen setzt der Server selbst ein, damit niemand fremden Text in den Prompt schreibt.

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(path.join(ROOT, rel), 'utf8');

export const VOICES = ['aletsch', 'pizol', 'erklaerer'];
export const GLACIERS = ['aletsch', 'pizol'];
export const NAMES = { aletsch: 'Aletsch', pizol: 'Pizol', erklaerer: 'Erklärer' };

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
  if (!a.hintergrund && !a.status && BACKGROUND[year]) a.hintergrund = BACKGROUND[year];
  return `<datenpunkt ${Object.entries(a).map(([k, v]) => `${k}="${attr(v)}"`).join(' ')}/>`;
}

// Was die Person in der Mitte der Seite gerade sieht (gleiche IDs wie js/chart.js)
export const CHARTS = {
  intro: 'Zwei Quadrate, Fläche im richtigen Verhältnis: Aletsch 75.8 km² (2023), Pizol 0.014 km² (Gletscherliste 2022) als kleiner Punkt, in einer Lupe vergrössert mit seiner Fläche 1961 (gestrichelt).',
  grid: 'Raster: ein Quadrat pro Jahr der Aletsch-Massenbilanz 1915 bis 2025, eine Zeile pro Jahrzehnt. Je dunkler, desto mehr Verlust (Klassen zu 500 mm). Hohl = Jahr mit Zuwachs (18 von 111).',
  bars: 'Balken: Jahresbilanz des Aletsch 1915 bis 2025, ein Balken pro Jahr, nach oben Zuwachs, nach unten Verlust. Achse in Meter Wasser (−1 m = −1’000 mm). Punkte markieren auffällige Jahre (mehr als 1.8 Standardabweichungen vom Mittel).',
  split: 'Geteilte Balken: pro Jahr nach oben die Winterbilanz (Schnee), nach unten die Sommerbilanz (Schmelze), schwarzer Strich = Jahresbilanz. Waagrechte Linien = Mittel 1915–1944, 1955–1984, 1996–2025. Beim Klick zeigt die Seite einen Wasserfall: Durchschnittsjahr + Abweichung Winter + Abweichung Sommer = gemessenes Jahr.',
  cum: 'Linie: aufsummierte Massenbilanz des Aletsch seit 1915 in Meter Wasseräquivalent. Die Person hat zuerst selbst geschätzt, wie die Linie ab 1980 weitergeht, dann wurde aufgelöst.',
  pairs: 'Balkenpaare: Jahresbilanz von Aletsch und Pizol 2007 bis 2021 nebeneinander, beide pro Quadratmeter. Waagrechte Linien = Mittelwerte.',
  snow: 'Schematisches Profil beider Gletscher auf einer gemeinsamen Höhenachse (m ü. M.), mit der Schneegrenze am Ende des Sommers für ein wählbares Jahr 2007 bis 2021. Darunter je 15 Quadrate: dunkel, wenn die Schneegrenze über dem höchsten Punkt lag.',
  length: 'Linien: Längenänderung der Zunge seit der ersten Messung (Aletsch ab 1870, Pizol ab 1893), ein Punkt pro Messung, hohl = Vorstoss. Gemeinsame Achse; der Pizol kann vergrössert werden.',
  scenario: 'Modell (keine Messung): 100 Quadrate = Eisvolumen des Aletsch zu Beginn der Rechnung 2017; gefüllt = bleibt bis 2100, schraffiert = geht verloren, je nach Szenario (Jouvet & Huss 2019).',
  // Pizol-Weg: gleiche Ansichten mit der Messreihe des Pizol
  'grid-pizol': 'Raster: ein Quadrat pro Jahr der Pizol-Massenbilanz 2007 bis 2021, eine Zeile pro fünf Jahre. Je dunkler, desto mehr Verlust (Klassen zu 500 mm). Kein Jahr mit Zuwachs; schlimmstes Jahr 2011 (−2’190 mm), bestes 2013 (−605 mm).',
  'split-pizol': 'Geteilte Balken für den Pizol 2007 bis 2021: nach oben die Winterbilanz, nach unten die Sommerbilanz, schwarzer Strich = Jahresbilanz. Waagrechte Linien = Mittel 2007–2021 (Winter +1’467, Sommer −2’655 mm). Beim Klick zeigt die Seite einen Wasserfall wie beim Aletsch.',
  'cum-pizol': 'Linie: aufsummierte Massenbilanz des Pizol 2007 bis 2021 (−17.8 m Wasseräquivalent). Daneben dünn der Aletsch in denselben Jahren, ab 2006 auf 0 gesetzt (−18.8 m). Pro Quadratmeter fast gleich, aber die Fläche des Pizol schrumpfte um 77 %.',
  'scenario-pizol': 'Gemessen, kein Modell: 100 Quadrate = Fläche des Pizol 1961 (0.26 km²); gefüllt = 2022 noch vorhanden (0.035 km², rund 14 Quadrate), schraffiert = verschwunden. Quelle: GLAMOS Volumenänderung 1961 bis 2022.',
};
export function chartTag(id) {
  return CHARTS[id] ? `<diagramm id="${id}">${CHARTS[id]}</diagramm>` : null;
}
