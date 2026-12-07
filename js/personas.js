// Personas für die Karte beim Hover im Hero: Icon (V7/Icons, als Inline-SVG aus js/persona-icons.js), Rolle aus
// data.js (V6) und ein Satz aus prompts/persona_*.md. Zahlen im Satz werden aus den Daten gerechnet.

import { L } from './i18n.js';
import { PERSONA_ICONS } from './persona-icons.js';
import { fmt } from './util.js';

/** Icon aus V7/Icons (scripts/icons.py): dunkle Flächen in der Textfarbe (CSS color), helle Details bleiben */
export function personaIcon(slug) {
  return PERSONA_ICONS[slug] || '';
}

/** Ein bis zwei Sätze: wer ist das, und woran sieht man es in den Daten */
export function personaLine(data, slug) {
  const S = data[slug].summary;
  switch (slug) {
    case 'aletsch':
      return L(
        `Ein würdevoller, langsamer Riese. Denkt in Jahrzehnten und schreibt alles auf: ${S.n} Jahre Massenbilanz ohne Lücke.`,
        `A dignified, slow giant. Thinks in decades and writes everything down: ${S.n} years of mass balance without a gap.`,
      );
    case 'silvretta': {
      const best = S.best[0], worst = S.worst[0];
      return L(
        `Lebhaft und wetterfühlig. Zwischen seinem besten Jahr (${best.year}) und seinem schlimmsten (${worst.year}) liegt die grösste Spanne der vier.`,
        `Lively and weather-sensitive. Between its best year (${best.year}) and its worst (${worst.year}) lies the widest range of the four.`,
      );
    }
    case 'clariden':
      return L(
        `Beharrlich und trocken. ${fmt(S.positive_years.length)} Jahre mit Zuwachs, so viele wie keiner der vier, das letzte ${S.last_positive_year}.`,
        `Persistent and dry. ${fmt(S.positive_years.length)} years with a gain, more than any of the four, the last in ${S.last_positive_year}.`,
      );
    case 'pizol':
      return L(
        'Klein, wach, direkt. Er zeigte jedes Jahr sofort. Seit 2022 gilt er als erloschen.',
        'Small, alert, direct. It showed every year at once. Since 2022 it has been considered extinct.',
      );
    default:
      return '';
  }
}
