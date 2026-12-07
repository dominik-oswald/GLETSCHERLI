// Personas (V8): Der Gletscher spricht auf der ganzen Seite in der Ich-Form. Icon aus V7/Icons (Inline-SVG aus
// js/persona-icons.js), Rolle aus data.js, Stimme nach prompts/persona_*.md:
//   Aletsch, der Archivar:      ruhig, vollständige Sätze, denkt in Jahrzehnten, ab und zu ein altmodisches Wort
//   Silvretta, der Wetterfrosch: kurz und lebendig, erzählt Jahre wie Wetterlagen
//   Clariden, der Zähe:          knapp, trocken, etwas stolz auf das, was er lange gehalten hat
//   Pizol, der Geist (V14, vorher Seismograf):       kurze Sätze, Fragmente, Gegenwart, selbstironisch
// Zahlen in den Sätzen kommen aus den Daten. voice() liefert pro Kapitel einen Satz für das Sprecher-Badge.

import { L } from './i18n.js';
import { PERSONA_ICONS } from './persona-icons.js';
import { fmt, signed } from './util.js';
import { NAME, ROLE } from './data.js';

/** Icon aus V7/Icons (scripts/icons.py): dunkle Flächen in der Textfarbe (CSS color), helle Details bleiben */
export function personaIcon(slug) {
  return PERSONA_ICONS[slug] || '';
}

/** «Ich bin der Aletsch, der Archivar.» */
export const iAm = (slug) => L(`Ich bin der ${NAME[slug]}, ${ROLE[slug]()}.`, `I am the ${NAME[slug]}, ${ROLE[slug]()}.`);

/** Ein bis zwei Sätze in der Ich-Form: wer ich bin, und woran man es in meinen Daten sieht (Hero, Übersicht) */
export function personaLine(data, slug) {
  const S = data[slug].summary;
  switch (slug) {
    case 'aletsch':
      return L(
        `Ich bin ein würdevoller, langsamer Riese. Ich denke in Jahrzehnten und schreibe alles auf: ${S.n} Jahre Massenbilanz ohne Lücke.`,
        `I am a dignified, slow giant. I think in decades and write everything down: ${S.n} years of mass balance without a gap.`,
      );
    case 'silvretta': {
      const best = S.best[0], worst = S.worst[0];
      return L(
        `Ich bin lebhaft und wetterfühlig. Zwischen meinem besten Jahr (${best.year}) und meinem schlimmsten (${worst.year}) liegt die grösste Spanne der vier.`,
        `I am lively and weather-sensitive. Between my best year (${best.year}) and my worst (${worst.year}) lies the widest range of the four.`,
      );
    }
    case 'clariden':
      return L(
        `Ich bin beharrlich und trocken. ${fmt(S.positive_years.length)} Jahre mit Zuwachs, so viele wie keiner der vier, das letzte ${S.last_positive_year}.`,
        `I am persistent and dry. ${fmt(S.positive_years.length)} years with a gain, more than any of the four, the last in ${S.last_positive_year}.`,
      );
    case 'pizol':
      return L(
        'Ich bin klein, wach, direkt. Ich zeigte jedes Jahr sofort. Seit 2022 gelte ich als erloschen.',
        'I am small, alert, direct. I showed every year at once. Since 2022 I have been considered extinct.',
      );
    default:
      return '';
  }
}

/** Ein Satz pro Kapitel im Charakter des Gletschers (Sprecher-Badge über dem Text) */
export function voice(data, slug, chapter) {
  const G = data[slug], S = G.summary;
  const lp = S.last_positive_year, n = S.n, first = S.first;
  const best = S.best[0], worst = S.worst[0];
  const lenFrom = Number(S.length.first_from.slice(0, 4));
  const V = {
    aletsch: {
      scale: [`Ich bin gross, darum verliere ich viel. Gewiss mehr, als man von unten sieht.`, `I am large, so I lose a lot. Certainly more than one sees from below.`],
      bars: [`Seit ${first} führe ich Buch, ${n} Jahre ohne Lücke. Das letzte Plus notierte ich ${lp}.`, `I have kept the books since ${first}, ${n} years without a gap. I noted my last gain in ${lp}.`],
      length: [`Meine Zunge erinnert sich an Jahre, die längst vorbei sind. Seinerzeit reichte sie weit ins Tal.`, `My tongue remembers years long gone. In its day it reached far down the valley.`],
      future: [`Ich denke in Jahrzehnten. Verwechselt meine Langsamkeit nicht mit Stabilität.`, `I think in decades. Do not mistake my slowness for stability.`],
    },
    silvretta: {
      scale: [`Ein heisser Sommer, und ich spüre es sofort. ${G.v6.scale.year} war wieder so einer.`, `A hot summer, and I feel it at once. ${G.v6.scale.year} was another one.`],
      bars: [`Bei mir schwankt es wie das Wetter: ${best.year} ein Plus von ${signed(best.annual_mm / 1000, 1)} m, ${worst.year} ein Minus von ${fmt(Math.abs(worst.annual_mm) / 1000, 1)} m.`, `With me it swings like the weather: ${best.year} a gain of ${signed(best.annual_mm / 1000, 1)} m, ${worst.year} a loss of ${fmt(Math.abs(worst.annual_mm) / 1000, 1)} m.`],
      length: [`Meine Zunge misst man erst seit ${lenFrom}. Kurz, aber deutlich.`, `My tongue has only been measured since ${lenFrom}. Short, but clear.`],
      future: [`Ein guter Winter hilft mir. Ein heisser Sommer nimmt mehr.`, `A good winter helps me. A hot summer takes more.`],
    },
    clariden: {
      scale: [`Ich halte viel aus. Aber dieses Tempo hält niemand lange aus.`, `I can take a lot. But nobody takes this pace for long.`],
      bars: [`${fmt(S.positive_years.length)} Jahre mit Zuwachs, mehr als jeder der vier. Das letzte ${lp}. Zäh sein reicht nicht mehr.`, `${fmt(S.positive_years.length)} years with a gain, more than any of the four. The last in ${lp}. Being tough is no longer enough.`],
      length: [`Meine Zunge hat man nur bis ${G.v7.length_cut.last} gemessen. Was danach kam, schätze ich nicht.`, `My tongue was only measured until ${G.v7.length_cut.last}. I will not guess what came after.`],
      future: [`Zähigkeit reicht nicht, wenn die Sommer so viel nehmen wie heute.`, `Toughness is not enough when summers take as much as they do today.`],
    },
    pizol: {
      scale: [`Klein, aber gut vermessen. Bei mir sind es Kubikmeter, keine Millionen.`, `Small, but well measured. With me it is cubic metres, not millions.`],
      bars: [`${n} Jahre gewogen. Kein einziges Plus. Ich zeige alles sofort.`, `${n} years weighed. Not a single gain. I show everything at once.`],
      length: [`Ich zapple. Vor, zurück, vor. Am Ende vor allem zurück.`, `I fidget. Forward, back, forward. In the end mostly back.`],
      future: [`Der Grosse merkt es später. Ich habe es schon hinter mir.`, `The big one notices later. For me it is already over.`],
    },
  };
  const v = V[slug]?.[chapter];
  return v ? L(...v) : '';
}
