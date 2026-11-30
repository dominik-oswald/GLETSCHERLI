// System Prompt und Datenpunkte für den Chat mit Aletsch und Pizol.
//
// Aufbau (siehe 04_LLM_Prompt_und_Datenkontext.md):
//   Block 1  prompts/basis.md mit eingesetztem data/llm_kontext.json  → für beide Gletscher gleich, gecacht
//   Block 2  prompts/persona_<gletscher>.md (+ prompts/sprache_en.md)  → klein, pro Gletscher
//
// Datenpunkte: Der Browser schickt nur Gletscher, Reihe und Jahr. Die Werte sucht der Server
// selbst in den Daten, damit niemand gefälschte Zahlen in den Prompt schreiben kann.

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(path.join(ROOT, rel), 'utf8');

export const GLACIER_SLUGS = ['aletsch', 'pizol'];
export const NAMES = { aletsch: 'Aletsch', pizol: 'Pizol' };

let base;
const personas = new Map();
const sheets = {};

function baseBlock() {
  base ??= read('prompts/basis.md').replace('{{LLM_KONTEXT_JSON}}', read('data/llm_kontext.json').trim());
  return base;
}

/** System Prompt als Liste von Blöcken. Block 1 bleibt byte-gleich, damit der Cache für beide Gletscher greift. */
export function buildSystem(slug, lang = 'de') {
  const key = `${slug}/${lang}`;
  if (!personas.has(key)) {
    let text = read(`prompts/persona_${slug}.md`).trim();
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

// Jahre, zu denen es einen Hintergrundtext gibt (IDs wie in 03_Story_Skript.md)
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
  if (!point || !GLACIER_SLUGS.includes(point.glacier) || !SERIES.includes(point.series)) return null;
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
