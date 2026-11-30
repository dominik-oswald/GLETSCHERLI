// «Pick a point and the glacier gives an answer»: Für jeden Punkt in jedem Diagramm baut dieses
// Modul eine Antwort in der Stimme des Gletschers, direkt aus den Messdaten (ohne KI, sofort da).
// Dazu kommt «Warum?»: eine Zerlegung, die aus den Daten zeigt, woher ein Wert kommt.
//
// Eine Antwort: {
//   voices: [{ slug, text }],                      Gletscher (oder Erklärer) in der Ich-Form
//   why: { kind: 'waterfall' | 'compare' | 'note', … } | null,
//   bg: Hintergrund-ID | null,                      zweite Lesetiefe (Dialog)
//   ask: { point, q, to } }                         «Mehr fragen» → KI-Gespräch mit Datenpunkt

import { L } from './i18n.js';
import { fmt, signed, fmtDate } from './util.js';
import { NAME, bgFor, layer } from './data.js';

const abs = Math.abs;

// ---------- Massenbilanz eines Jahres (Raster, Balken, Winter/Sommer)
export function mbAnswer(data, slug, year) {
  const g = data[slug];
  const x = g.mbByYear.get(year);
  if (!x) {
    return {
      voices: [{ slug, text: slug === 'pizol'
        ? L(`${year}? Von mir gibt es dafür keine Massenbilanz. Gewogen wurde ich nur von 2007 bis 2021. Meine Zunge wurde trotzdem gemessen.`,
          `${year}? There is no mass balance from me for that. I was only weighed from 2007 to 2021. My tongue was still measured.`)
        : L(`Für ${year} habe ich keinen Wert.`, `I have no value for ${year}.`) }],
      why: null, bg: bgFor(slug, year),
      ask: { point: { glacier: slug, series: 'massenbilanz', year }, q: L(`Warum gibt es für ${year} keinen Wert?`, `Why is there no value for ${year}?`), to: slug },
    };
  }
  const n = g.stats.n;
  const rank = g.rank.get(year);
  const a = x.annual_mm;
  let text;
  if (slug === 'aletsch') {
    if (a > 0) {
      text = L(`${year} bin ich gewachsen: plus ${fmt(a)} Millimeter Wasser über meine ganze Fläche. Im Winter kam mehr Schnee dazu, als im Sommer wegschmolz.`,
        `In ${year} I grew: plus ${fmt(a)} millimetres of water across my whole surface. Winter brought more snow than summer melted away.`);
      if (rank === n) text += L(' Es war mein bestes Jahr überhaupt.', ' It was my best year ever.');
      if (year === g.summary.last_positive_year) text += L(' Und es war mein letztes Plus. Seither bin ich jedes Jahr kleiner geworden.', ' And it was my last gain. I have shrunk every single year since.');
    } else {
      text = L(`${year} habe ich ${fmt(abs(a))} Millimeter verloren. Über meine ganze Fläche fehlte danach eine Wasserschicht von ${layer(abs(a))}.`,
        `In ${year} I lost ${fmt(abs(a))} millimetres. Afterwards, a layer of water ${layer(abs(a))} deep was missing across my whole surface.`);
      if (rank === 1) text += L(` So viel wie in keinem anderen meiner ${n} Messjahre.`, ` More than in any other of my ${n} measured years.`);
      else if (rank <= 10) text += L(` Unter meinen ${n} Messjahren ist das Rang ${rank}, gezählt ab dem grössten Verlust.`, ` Among my ${n} measured years that is rank ${rank}, counting from the biggest loss.`);
    }
    text += L(` Die Schneegrenze lag auf ${fmt(x.ela_m)} Metern; ${fmt(x.aar_pct)} Prozent meiner Fläche hatten im Herbst noch Schnee vom Winter.`,
      ` The snow line was at ${fmt(x.ela_m)} metres; ${fmt(x.aar_pct)} per cent of my surface still had winter snow in autumn.`);
  } else {
    text = L(`${year}: minus ${fmt(abs(a))} Millimeter. ${cap(layer(abs(a)))} Wasser weg, über meine ganze Fläche.`,
      `${year}: minus ${fmt(abs(a))} millimetres. A layer of water ${layer(abs(a))} deep, gone, across all of me.`)
      .replace('Metern Wasser', 'Meter Wasser').replace('Zentimetern Wasser', 'Zentimeter Wasser');
    if (rank === 1) text += L(' Mein schlimmstes Jahr.', ' My worst year.');
    if (rank === n) text += L(' Mein bestes Jahr. Trotzdem im Minus.', ' My best year. Still a loss.');
    text += ' ' + pizolSnow(x);
  }
  return {
    voices: [{ slug, text }],
    why: waterfall(g, x),
    bg: bgFor(slug, year),
    ask: { point: { glacier: slug, series: 'massenbilanz', year }, q: L(`Was war ${year} los?`, `What happened in ${year}?`), to: slug },
  };
}

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

function pizolSnow(x) {
  const d = x.ela_m - x.h_max_m;
  return d > 0
    ? L(`Schneegrenze ${fmt(x.ela_m)} m, mein höchster Punkt ${fmt(x.h_max_m)} m. ${fmt(d)} Meter zu hoch: kein Altschnee, kein neues Eis.`,
      `Snow line ${fmt(x.ela_m)} m, my highest point ${fmt(x.h_max_m)} m. ${fmt(d)} metres too high: no old snow, no new ice.`)
    : L(`Schneegrenze ${fmt(x.ela_m)} m, knapp unter meinem höchsten Punkt (${fmt(x.h_max_m)} m). ${fmt(x.aar_pct)} Prozent Altschnee.`,
      `Snow line ${fmt(x.ela_m)} m, just below my highest point (${fmt(x.h_max_m)} m). ${fmt(x.aar_pct)} per cent old snow.`);
}

/**
 * «Warum?» als Wasserfall: Jahr = Mittel + Abweichung Winter + Abweichung Sommer (exakt, weil
 * Jahresbilanz = Winter + Sommer). Daraus folgt auch das Urteil, was das Jahr geprägt hat.
 */
export function waterfall(g, x) {
  const s = g.stats;
  const dW = x.winter_mm - s.wMean;
  const dS = x.summer_mm - s.sMean;
  const better = x.annual_mm > s.aMean;
  let verdict;
  if (better) {
    if (dW > 0 && dS >= 0) verdict = L('Mehr Schnee und weniger Schmelze als im Mittel.', 'More snow and less melt than average.');
    else if (dW > 0) verdict = L('Vor allem kam mehr Schnee dazu als im Mittel.', 'Above all, more snow than average.');
    else verdict = L('Vor allem ein milder Sommer mit wenig Schmelze.', 'Above all, a mild summer with little melt.');
  } else if (dW < 0 && dS < 0) {
    if (abs(dW) > 1.5 * abs(dS)) verdict = L('Vor allem fehlte Schnee.', 'Above all, snow was missing.');
    else if (abs(dS) > 1.5 * abs(dW)) verdict = L('Vor allem der Sommer: viel mehr Schmelze als im Mittel.', 'Above all, the summer: far more melt than average.');
    else if (abs(dW) > abs(dS)) verdict = L('Beides, vor allem aber fehlte Schnee.', 'Both, but above all snow was missing.');
    else verdict = L('Beides, vor allem aber schmolz mehr weg.', 'Both, but above all more melted.');
  } else if (dS < 0) {
    verdict = dW > 0
      ? L('Mehr Schnee als im Mittel, aber der Sommer schmolz noch mehr weg.', 'More snow than average, but summer melted even more.')
      : L('Vor allem der Sommer.', 'Above all, the summer.');
  } else {
    verdict = L('Vor allem fehlte Schnee.', 'Above all, snow was missing.');
  }
  const ref = `${s.first} ${L('bis', 'to')} ${s.last}`;
  return {
    kind: 'waterfall', slug: g.slug, year: x.year, verdict,
    rows: [
      { label: L(`Durchschnittsjahr (${ref})`, `Average year (${ref})`), value: s.aMean, kind: 'base' },
      { label: dW < 0 ? L('Winter: weniger Schnee', 'Winter: less snow') : L('Winter: mehr Schnee', 'Winter: more snow'), value: dW, kind: 'winter' },
      { label: dS < 0 ? L('Sommer: mehr Schmelze', 'Summer: more melt') : L('Sommer: weniger Schmelze', 'Summer: less melt'), value: dS, kind: 'summer' },
      { label: L(`= ${x.year}`, `= ${x.year}`), value: x.annual_mm, kind: 'total' },
    ],
  };
}

// ---------- Verlust aufsummiert. Pizol: 2007 bis 2021, im Vergleich mit dem Aletsch in denselben Jahren
export function cumAnswer(data, year, slug = 'aletsch') {
  if (slug === 'pizol') return cumPizol(data, year);
  const g = data.aletsch;
  const x = g.mbByYear.get(year);
  const c = abs(x.cumulative_m_we);
  const total = abs(g.summary.cumulative_m_we);
  let text = L(`Bis ${year} habe ich seit 1915 ${fmt(c, 1)} Meter Wasser verloren, gemittelt über meine Fläche. Als Eis wären das rund ${fmt(c / 0.9)} Meter.`,
    `By ${year} I had lost ${fmt(c, 1)} metres of water since 1915, averaged over my surface. As ice, that is about ${fmt(c / 0.9)} metres.`);
  if (year < g.stats.last) {
    text += L(` Bis 2025 kamen noch ${fmt(total - c, 1)} Meter dazu.`, ` By 2025 another ${fmt(total - c, 1)} metres had gone.`);
  }
  const p = g.summary.periods;
  return {
    voices: [{ slug: 'aletsch', text }],
    why: {
      kind: 'note',
      text: L(`Wie steil die Linie ist, zeigt das Tempo. Im Mittel pro Jahr: ${p.map((q) => `${q.period.replace('–', ' bis ')} ${mm0(q.annual_mm)}`).join(', ')}. Die erste Hälfte des ganzen Verlusts war ${g.halfYear} erreicht, nach ${g.halfYear - 1914} Jahren. Die zweite Hälfte dauerte ${g.stats.last - g.halfYear} Jahre.`,
        `The steepness of the line is the pace. Mean per year: ${p.map((q) => `${q.period.replace('–', ' to ')} ${mm0(q.annual_mm)}`).join(', ')}. The first half of the total loss was reached in ${g.halfYear}, after ${g.halfYear - 1914} years. The second half took ${g.stats.last - g.halfYear} years.`),
    },
    bg: null,
    ask: { point: { glacier: 'aletsch', series: 'massenbilanz', year }, q: L(`Wie viel hattest du bis ${year} verloren?`, `How much had you lost by ${year}?`), to: 'aletsch' },
  };
}
const mm0 = (v) => `${signed(v)} mm`;

function cumPizol(data, year) {
  const g = data.pizol, A = data.aletsch;
  const x = g.mbByYear.get(year);
  const c = x.cumulative_m_we;
  const a = A.mbByYear.get(year).cumulative_m_we - A.mbByYear.get(g.stats.first - 1).cumulative_m_we;
  let text = L(`Bis ${year} habe ich seit ${g.stats.first} ${fmt(abs(c), 1)} Meter Wasser verloren, gemittelt über meine Fläche. Der Aletsch in denselben Jahren: ${fmt(abs(a), 1)} Meter.`,
    `By ${year} I had lost ${fmt(abs(c), 1)} metres of water since ${g.stats.first}, averaged over my surface. The Aletsch over the same years: ${fmt(abs(a), 1)} metres.`);
  text += abs(c) > abs(a)
    ? L(' Ich war schneller.', ' I was faster.')
    : L(' Pro Quadratmeter etwa gleich viel. Nur habe ich davon viel weniger.', ' About the same per square metre. I just have much less of it.');
  const area = g.summary.mb_area;
  return {
    voices: [{ slug: 'pizol', text }],
    why: {
      kind: 'note',
      text: L(`Gleich viel pro Quadratmeter heisst nicht gleich viel Gletscher. Die gemessene Fläche des Pizol schrumpfte von ${fmt(area.first[1], 3)} km² (${area.first[0]}) auf ${fmt(area.last[1], 3)} km² (${area.last[0]}), um ${fmt(abs(area.change_pct))} Prozent. Die des Aletsch in derselben Zeit um ${fmt(abs(data.vergleich.area_change_pct.aletsch), 1)} Prozent.`,
        `The same per square metre does not mean the same amount of glacier. The Pizol’s measured area shrank from ${fmt(area.first[1], 3)} km² (${area.first[0]}) to ${fmt(area.last[1], 3)} km² (${area.last[0]}), by ${fmt(abs(area.change_pct))} per cent. The Aletsch’s, over the same time, by ${fmt(abs(data.vergleich.area_change_pct.aletsch), 1)} per cent.`),
    },
    bg: bgFor('pizol', year),
    ask: { point: { glacier: 'pizol', series: 'massenbilanz', year }, q: L(`Wie viel hattest du bis ${year} verloren?`, `How much had you lost by ${year}?`), to: 'pizol' },
  };
}

// ---------- Fläche des Pizol 1961 gegen 2022 (gemessen)
export function areaAnswer(data) {
  const v = data.pizol.volume[data.pizol.volume.length - 1];
  const keep = Math.round((v.area_end_km2 / v.area_start_km2) * 100);
  return {
    voices: [{ slug: 'pizol', text: L(`1961 war ich ${fmt(v.area_start_km2, 2)} Quadratkilometer gross. Im Juli 2022 noch ${fmt(v.area_end_km2, 3)}. Von 100 Quadraten sind ${keep} übrig. Im Mittel bin ich dabei ${fmt(abs(v.dh_mean_m), 1)} Meter dünner geworden.`,
      `In 1961 I covered ${fmt(v.area_start_km2, 2)} square kilometres. In July 2022, ${fmt(v.area_end_km2, 3)}. Of 100 squares, ${keep} are left. On average I got ${fmt(abs(v.dh_mean_m), 1)} metres thinner.`) }],
    why: { kind: 'note', text: L('Beide Flächen stammen aus derselben GLAMOS-Messreihe (Volumenänderung 1961 bis 2022). Die Gletscherliste 2022 nennt mit anderer Methode 0.014 km².', 'Both areas come from the same GLAMOS series (volume change 1961 to 2022). The 2022 inventory, using another method, gives 0.014 km².') },
    bg: bgFor('pizol', 2022),
    ask: { point: null, q: L('Was ist von dir noch übrig?', 'What is left of you?'), to: 'pizol' },
  };
}

// ---------- Beide Gletscher im selben Jahr (2007 bis 2021)
export function pairAnswer(data, year) {
  const a = data.aletsch.mbByYear.get(year);
  const p = data.pizol.mbByYear.get(year);
  const ratio = p.annual_mm / a.annual_mm;
  const aText = L(`${year}: minus ${fmt(abs(a.annual_mm))} Millimeter. ${fmt(a.aar_pct)} Prozent meiner Fläche hatten im Herbst noch Schnee vom Winter, dort kann neues Eis entstehen.`,
    `${year}: minus ${fmt(abs(a.annual_mm))} millimetres. ${fmt(a.aar_pct)} per cent of my surface still had winter snow in autumn; new ice can form there.`);
  let pText = L(`Ich: minus ${fmt(abs(p.annual_mm))}.`, `Me: minus ${fmt(abs(p.annual_mm))}.`);
  if (ratio >= 1.5) pText += L(` ${fmt(ratio, 1)}-mal so viel wie er.`, ` ${fmt(ratio, 1)} times as much as him.`);
  else if (ratio <= 0.85) pText += L(' Ausnahmsweise weniger als der Grosse.', ' For once, less than the big one.');
  else pText += L(' Ungefähr gleich viel wie er.', ' About the same as him.');
  pText += ' ' + pizolSnow(p);
  return {
    voices: [{ slug: 'aletsch', text: aText }, { slug: 'pizol', text: pText }],
    why: {
      kind: 'compare', year,
      rows: [
        { label: L('Winter: Schnee dazu', 'Winter: snow gained'), a: a.winter_mm, p: p.winter_mm, unit: 'mm' },
        { label: L('Sommer: geschmolzen', 'Summer: melted'), a: a.summer_mm, p: p.summer_mm, unit: 'mm' },
        { label: L('Altschnee im Herbst', 'Old snow in autumn'), a: a.aar_pct, p: p.aar_pct, unit: '%' },
      ],
      verdict: p.aar_pct < 10
        ? L('Der Unterschied liegt oben: Der Pizol hatte kaum Fläche mit Altschnee. Ohne sie kann ein guter Winter nichts auffüllen.', 'The difference is at the top: the Pizol had hardly any area with old snow. Without it, a good winter cannot refill anything.')
        : L('In diesem Jahr hatte auch der Pizol etwas Altschnee. Darum lagen die beiden näher beisammen.', 'This year the Pizol also kept some old snow. That is why the two were closer.'),
    },
    bg: bgFor('pizol', year) || bgFor('aletsch', year),
    ask: { point: { glacier: 'aletsch', series: 'massenbilanz', year }, q: L(`Warum habt ihr ${year} so unterschiedlich verloren?`, `Why did you lose such different amounts in ${year}?`), to: 'both' },
  };
}

// ---------- Schneegrenze
export function elaAnswer(data, slug, year) {
  const x = data[slug].mbByYear.get(year);
  if (!x) return mbAnswer(data, slug, year);
  const text = slug === 'aletsch'
    ? L(`${year} lag meine Schneegrenze auf ${fmt(x.ela_m)} Metern. Darüber blieb Schnee vom Winter liegen, auf ${fmt(x.aar_pct)} Prozent meiner Fläche. Mein höchster Punkt liegt auf ${fmt(x.h_max_m)} Metern. Oben habe ich noch Platz.`,
      `In ${year} my snow line was at ${fmt(x.ela_m)} metres. Above it, winter snow survived on ${fmt(x.aar_pct)} per cent of my surface. My highest point is at ${fmt(x.h_max_m)} metres. I still have room at the top.`)
    : pizolSnow(x);
  return {
    voices: [{ slug, text }],
    why: { kind: 'note', text: L('Nur wo im Herbst noch Schnee vom Winter liegt, wird er über die Jahre zu Eis. Liegt die Schneegrenze über dem höchsten Punkt, schmilzt der Gletscher nur noch.', 'Only where winter snow survives the autumn does it turn into ice over the years. If the snow line is above the highest point, the glacier only melts.') },
    bg: bgFor(slug, year),
    ask: { point: { glacier: slug, series: 'schneegrenze', year }, q: L(`Wo lag ${year} deine Schneegrenze?`, `Where was your snow line in ${year}?`), to: slug },
  };
}

// ---------- Länge der Zunge
export function lenAnswer(data, slug, obs) {
  const g = data[slug];
  const d = obs.dL_m;
  const dTxt = fmt(abs(d), d % 1 ? 1 : 0);
  const period = obs.years_covered > 1
    ? L(`Von ${fmtDate(obs.from, obs.date_exact)} bis ${fmtDate(obs.to, obs.date_exact)}`, `From ${fmtDate(obs.from, obs.date_exact)} to ${fmtDate(obs.to, obs.date_exact)}`)
    : String(obs.year);
  const biggest = Math.min(...g.length.map((o) => o.dL_m));
  let text;
  if (slug === 'aletsch') {
    text = d < 0
      ? L(`${period} ist meine Zunge ${dTxt} Meter kürzer geworden.`, `${period}, my tongue got ${dTxt} metres shorter.`)
      : L(`${period} ist meine Zunge ${dTxt} Meter länger geworden. Das einzige Mal in ${g.length.length} Messungen. Warum, erklären meine Daten nicht; gewachsen bin ich in diesem Jahr jedenfalls nicht.`,
        `${period}, my tongue got ${dTxt} metres longer. The only time in ${g.length.length} measurements. My data do not explain why; I certainly did not grow that year.`);
    if (d === biggest) text += L(' So weit wie in keiner anderen Messung.', ' Further than in any other measurement.');
    text += L(` Seit 1870 sind es ${fmt(abs(obs.cumulative_m))} Meter.`, ` Since 1870 it adds up to ${fmt(abs(obs.cumulative_m))} metres.`);
  } else {
    text = d < 0
      ? L(`${period}: ${dTxt} Meter zurück.`, `${period}: ${dTxt} metres back.`)
      : d > 0 ? L(`${period}: ${dTxt} Meter vor. Ich reagiere halt.`, `${period}: ${dTxt} metres forward. I react, that’s all.`)
        : L(`${period}: keine Änderung.`, `${period}: no change.`);
    text += L(` Seit 1893 insgesamt ${signed(obs.cumulative_m)} Meter.`, ` Since 1893, ${signed(obs.cumulative_m)} metres in total.`);
  }
  // Warum: Massenbilanz der Jahre davor (Deutung: die Zunge reagiert verzögert)
  const A = data.aletsch;
  const span = slug === 'aletsch' ? 10 : 3;
  const yrs = [];
  for (let y = obs.year - span + 1; y <= obs.year; y++) if (A.mbByYear.has(y)) yrs.push(A.mbByYear.get(y).annual_mm);
  let why = null;
  const own = slug === 'pizol' ? g.mbByYear.get(obs.year) : null;
  if (own) {
    why = {
      kind: 'note',
      text: L(`Im selben Jahr hat der Pizol ${fmt(abs(own.annual_mm))} mm verloren (Massenbilanz). Ein kleiner Gletscher zeigt so ein Jahr fast sofort an der Zunge. Das ist eine Deutung.`,
        `In the same year the Pizol lost ${fmt(abs(own.annual_mm))} mm (mass balance). A small glacier shows a year like that at its tongue almost at once. That is an interpretation.`),
    };
  } else if (yrs.length >= Math.min(3, span)) {
    const m = yrs.reduce((s, v) => s + v, 0) / yrs.length;
    why = {
      kind: 'note',
      text: slug === 'aletsch'
        ? L(`In den zehn Jahren bis ${obs.year} verlor der Aletsch im Mittel ${fmt(abs(m))} mm pro Jahr (Massenbilanz). Seine Zunge zeigt solche Jahre erst später: Neues Eis braucht Jahrzehnte, bis es unten ankommt. Das ist eine Deutung, keine Messung.`,
          `In the ten years up to ${obs.year} the Aletsch lost on average ${fmt(abs(m))} mm per year (mass balance). Its tongue only shows such years later: new ice takes decades to reach the bottom. That is an interpretation, not a measurement.`)
        : L(`Massenbilanz gibt es vom Pizol für diese Zeit keine. Im selben Klima ${m > 0 ? `legte der Aletsch in den drei Jahren bis ${obs.year} im Mittel ${fmt(m)} mm pro Jahr zu` : `verlor der Aletsch in den drei Jahren bis ${obs.year} im Mittel ${fmt(abs(m))} mm pro Jahr`}. Ein kleiner Gletscher reagiert innert weniger Jahre. Das ist eine Deutung.`,
          `There is no Pizol mass balance for that time. In the same climate, the Aletsch ${m > 0 ? `gained ${fmt(m)} mm` : `lost ${fmt(abs(m))} mm`} per year on average in the three years to ${obs.year}. A small glacier reacts within a few years. That is an interpretation.`),
    };
  }
  return {
    voices: [{ slug, text }], why,
    bg: bgFor(slug, obs.year, 'laenge'),
    ask: { point: { glacier: slug, series: 'laenge', year: obs.year }, q: L(`Was ist ${obs.year} mit deiner Zunge passiert?`, `What happened to your tongue in ${obs.year}?`), to: slug },
  };
}

// ---------- Vorstellung
export function introAnswer(data, slug) {
  const ratio = data.aletsch.inventory.area_km2 / data.pizol.inventory.area_km2;
  const text = slug === 'aletsch'
    ? L('Grüss dich. Ich bin der Aletsch, der grösste Gletscher der Alpen: 75.8 Quadratkilometer, von 1’646 bis 4’113 Meter über Meer. Meine Zunge wird seit 1870 gemessen, meine Massenbilanz seit 1915. Ich bin langsam. Das wirst du gleich sehen.',
      'Hello. I am the Aletsch, the largest glacier in the Alps: 75.8 square kilometres, from 1,646 to 4,113 metres above sea level. My tongue has been measured since 1870, my mass balance since 1915. I am slow. You will see.')
    : L(`Und ich bin der Pizol. St. Galler Oberland, zuletzt 2’646 bis 2’729 Meter. Laut Gletscherliste rund ${fmt(Math.round(ratio / 100) * 100)}-mal kleiner als er. Dafür schnell. 1961 war ich noch 0.26 Quadratkilometer gross.`,
      `And I am the Pizol. St. Gallen Oberland, lately 2,646 to 2,729 metres. According to the glacier inventory, about ${fmt(Math.round(ratio / 100) * 100)} times smaller than him. But fast. In 1961 I still covered 0.26 square kilometres.`);
  return {
    voices: [{ slug, text }], why: null, bg: null,
    ask: { point: null, q: slug === 'aletsch' ? L('Wer bist du?', 'Who are you?') : L('Was ist von dir noch übrig?', 'What is left of you?'), to: slug },
  };
}

// ---------- Aufgaben («Finde …»): Rückmeldung des Gletschers
export function taskAnswer(ok, slug, text) {
  return { voices: [{ slug, text }], why: null, bg: null, ask: null, ok };
}

export const SLUG_NAME = NAME;
