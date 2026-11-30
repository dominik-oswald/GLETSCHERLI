// Die Geschichte in Schritten. Jeder Schritt sagt, was das Diagramm in der Mitte zeigt (view, params),
// was links steht (Titel, Text, Stimme) und wozu man eingeladen wird (Aufgabe, Vorschläge).
// Alle Zahlen sind aus data/*.json nachgerechnet (V3 scripts/analyse.py); wo eine Zahl im Text
// steht, die sich aus den Daten ableiten lässt, wird sie hier aus den Daten gebaut.
//
// Es gibt zwei Wege: Nach Schritt 0 («Wähle einen») führt der Aletsch oder der Pizol durch
// seine Geschichte. Der andere kommt jeweils als Vergleich vor (Fläche, Balkenpaare, Summe,
// Schneegrenze, Zunge). params.slug sagt dem Diagramm, wessen Messreihe es zeigt.
//
// Texte stehen als [Deutsch, Englisch].

import { fmt, signed } from './util.js';

export const CHAPTERS = {
  aletsch: [
    ['Zwei Gletscher', 'Two glaciers'],
    ['Ein Quadrat pro Jahr', 'One square per year'],
    ['Das Warum', 'The why'],
    ['Hundert Jahre', 'A hundred years'],
    ['Klein und schnell', 'Small and fast'],
    ['Ausblick', 'Outlook'],
  ],
  pizol: [
    ['Zwei Gletscher', 'Two glaciers'],
    ['Fünfzehn Jahre', 'Fifteen years'],
    ['Das Warum', 'The why'],
    ['Gleich und doch nicht', 'Equal, and yet not'],
    ['Kein Oben mehr', 'No top left'],
    ['Was bleibt', 'What remains'],
  ],
};

const pick = (year, slug = 'aletsch', kind = 'mb') => ({ kind, slug, year });

export function buildRoutes(data) {
  const A = data.aletsch, P = data.pizol, V = data.vergleich;
  const periods = A.summary.periods;
  const early = periods[0], late = periods[periods.length - 1];
  const summerMore = Math.round((late.summer_mm / early.summer_mm - 1) * 100);
  const nPlus = A.summary.positive_years.length;
  const n = A.stats.n;
  const c80 = A.mbByYear.get(1980).cumulative_m_we;
  const cEnd = A.summary.cumulative_m_we;
  const half = A.halfYear;
  const above = V.years.filter((y) => y.pizol.ela_m > y.pizol.h_max_m).length;
  const pAdv = P.length.filter((o) => o.dL_m > 0).length;
  const lenA = V.length_cum_since_1894_m.aletsch;
  const ratio = Math.round(A.inventory.area_km2 / P.inventory.area_km2 / 100) * 100;

  // ---------- Schritt 0: gemeinsam, vor der Wahl
  const choose = {
    chapter: 0, view: 'choose',
    title: ['Zwei Gletscher stellen sich vor', 'Two glaciers introduce themselves'],
    text: [
      'Der grösste Gletscher der Alpen und einer der kleinsten mit langer Messreihe. Beide haben dieselben Sommer erlebt. Wähle einen: Er führt dich durch seine Geschichte, der andere kommt als Vergleich dazu.',
      'The largest glacier in the Alps and one of the smallest with a long record. Both lived through the same summers. Pick one: it guides you through its story, and the other joins in for comparison.',
    ],
    task: ['Klick auf ein Foto.', 'Click a photo.'],
  };

  const aletsch = [
    // ---------- 1 Zwei Gletscher
    {
      chapter: 0, view: 'intro',
      title: ['Ich und der Kleine', 'Me and the little one'],
      text: [
        `Der Grosse Aletschgletscher und der Pizolgletscher werden seit über hundert Jahren gemessen. In der Mitte siehst du ihre Fläche im richtigen Verhältnis: Der Aletsch ist rund ${fmt(ratio)}-mal grösser. Den Pizol musst du suchen.`,
        `The Great Aletsch Glacier and the Pizol Glacier have been measured for more than a hundred years. In the middle you see their areas to scale: the Aletsch is about ${fmt(ratio)} times larger. You have to look for the Pizol.`,
      ],
      voice: { slug: 'aletsch', text: ['Das grosse Quadrat bin ich. Der Kleine kommt später noch vor, als Vergleich. Er hat dieselben Sommer erlebt wie ich.', 'The big square is me. The little one will come up again later, for comparison. He lived through the same summers as I did.'] },
      task: ['Klick auf einen der beiden. Er antwortet dir.', 'Click on one of them. It will answer you.'],
      chips: [{ label: ['Aletsch', 'Aletsch'], pick: { kind: 'intro', slug: 'aletsch' } }, { label: ['Pizol', 'Pizol'], pick: { kind: 'intro', slug: 'pizol' } }],
    },
    // ---------- 2 Ein Quadrat pro Jahr
    {
      chapter: 1, view: 'grid',
      title: [`${n} Jahre, ${n} Quadrate`, `${n} years, ${n} squares`],
      text: [
        'Seit 1915 wird beim Aletsch jedes Jahr gemessen, wie viel Schnee dazukommt und wie viel schmilzt. Jede Zeile ist ein Jahrzehnt. Je dunkler ein Quadrat, desto mehr Eis hat er in jenem Jahr verloren.',
        'Since 1915 the Aletsch has been measured every year: how much snow it gains and how much melts. Each row is a decade. The darker a square, the more ice it lost that year.',
      ],
      voice: { slug: 'aletsch', text: ['Ich habe jedes Jahr aufgeschrieben. Frag mich nach einem.', 'I have written down every year. Ask me about one.'] },
      task: ['Fahr über die Quadrate oder klick eines an.', 'Hover over the squares or click one.'],
      chips: [{ label: ['1921', '1921'], pick: pick(1921) }, { label: ['1948', '1948'], pick: pick(1948) }, { label: ['2022', '2022'], pick: pick(2022) }],
    },
    {
      chapter: 1, view: 'grid', params: { focus: 'plus' },
      title: [`${nPlus} Jahre mit Zuwachs`, `${nPlus} years with a gain`],
      text: [
        `Hohl sind die Jahre, in denen mehr Schnee liegen blieb, als wegschmolz. Es sind ${nPlus} von ${n}. Danach kam keines mehr dazu.`,
        `Hollow squares are the years in which more snow stayed than melted. There are ${nPlus} of ${n}. After that, not one more.`,
      ],
      quiz: {
        slug: 'aletsch', year: A.summary.last_positive_year,
        task: ['Finde das letzte hohle Quadrat.', 'Find the last hollow square.'],
        ok: [`Genau, ${A.summary.last_positive_year}: plus 25 Millimeter, knapp. Seither ist jedes Jahr negativ, ${A.summary.negative_streak_years} Jahre in Folge. Ich wusste damals nicht, dass es das letzte Mal sein würde.`,
          `Exactly, ${A.summary.last_positive_year}: plus 25 millimetres, just. Every year since has been negative, ${A.summary.negative_streak_years} in a row. I did not know back then it would be the last time.`],
        plus: ['Ein Plusjahr, aber nicht das letzte. Schau weiter unten.', 'A gain year, but not the last one. Look further down.'],
        miss: ['Das ist kein hohles Quadrat. Die hohlen sind die Jahre mit Zuwachs.', 'That is not a hollow square. The hollow ones are the years with a gain.'],
      },
    },
    {
      chapter: 1, view: 'bars',
      title: ['Aus Quadraten werden Balken', 'Squares become bars'],
      text: [
        'Jetzt zeigt die Länge, wie viel. Nach oben: Der Gletscher hat zugelegt. Nach unten: Er hat verloren. −1 m heisst: Über die ganze Fläche fehlt danach eine Wasserschicht von einem Meter, als Eis rund 1.1 m.',
        'Now the length shows how much. Up: the glacier gained. Down: it lost. −1 m means a layer of water one metre deep is missing across the whole surface; as ice, about 1.1 m.',
      ],
      voice: { slug: 'aletsch', text: ['Die Punkte markieren Jahre, die aus der Reihe fallen. Klick drauf, dann sage ich dir, warum.', 'The dots mark years that stand out. Click one and I will tell you why.'] },
      chips: [{ label: ['1921', '1921'], pick: pick(1921) }, { label: ['2003', '2003'], pick: pick(2003) }, { label: ['2017', '2017'], pick: pick(2017) }],
    },
    // ---------- 3 Das Warum
    {
      chapter: 2, view: 'split',
      title: ['Winter gibt, Sommer nimmt', 'Winter gives, summer takes'],
      text: [
        'Jeder Balken teilt sich: nach oben der Schnee aus dem Winter, nach unten die Schmelze im Sommer. Der schwarze Strich ist das Jahr, beides zusammen. Die Linien zeigen das Mittel über 30 Jahre.',
        'Each bar splits: up is the snow from winter, down is the melt in summer. The black tick is the year, both together. The lines show 30-year averages.',
      ],
      voice: { slug: 'aletsch', text: [
        `Ich bekomme heute im Mittel sogar etwas mehr Schnee als vor hundert Jahren: ${signed(late.winter_mm)} statt ${signed(early.winter_mm)} mm. Aber im Sommer schmilzt ${summerMore} Prozent mehr weg. Am Winter liegt es nicht.`,
        `Today I actually get a little more snow on average than a hundred years ago: ${signed(late.winter_mm)} instead of ${signed(early.winter_mm)} mm. But in summer ${summerMore} per cent more melts away. It is not the winter.`,
      ] },
      chips: [{ label: ['1921', '1921'], pick: pick(1921) }, { label: ['2009', '2009'], pick: pick(2009) }, { label: ['2022', '2022'], pick: pick(2022) }],
    },
    {
      chapter: 2, view: 'split', params: { focus: 1921 }, focus: pick(1921),
      title: ['1921: Der Winter fehlte', '1921: The missing winter'],
      text: [
        'So wenig Schnee wie 1921 bekam der Aletsch in keinem anderen Jahr: 261 mm. Der Sommer war hoch, aber nicht extrem. Das Jahr endete trotzdem mit −2’170 mm. 96 Jahre lang blieb das der Rekord.',
        'The Aletsch never received as little snow as in 1921: 261 mm. Summer was high but not extreme. The year still ended at −2,170 mm. For 96 years it remained the record.',
      ],
    },
    {
      chapter: 2, view: 'split', params: { focus: 2022 }, focus: pick(2022),
      title: ['2022: Der Sommer nahm zu viel', '2022: Summer took too much'],
      text: [
        'Der Winter war durchschnittlich (+1’075 mm). Der Sommer nahm 3’941 mm, so viel wie nie. Die Schneegrenze stieg auf 3’545 m. 1921 fehlte der Schnee. Heute schmilzt der Sommer zu viel.',
        'The winter was average (+1,075 mm). Summer took 3,941 mm, more than ever. The snow line rose to 3,545 m. In 1921 snow was missing. Today summer melts too much.',
      ],
    },
    {
      chapter: 2, view: 'split', params: { focus: 2009 }, focus: pick(2009),
      title: ['2009: Rekordschnee, trotzdem Verlust', '2009: Record snow, still a loss'],
      text: [
        '1’987 mm Schnee, so viel wie in keinem anderen Jahr. Im Sommer schmolz fast doppelt so viel weg: −3’667 mm. Mehr Schnee rettet nichts, wenn der Sommer alles nimmt.',
        '1,987 mm of snow, more than in any other year. In summer almost twice as much melted away: −3,667 mm. More snow saves nothing if summer takes it all.',
      ],
      task: ['Probier selbst: Klick auf irgendein Jahr und sieh, was es geprägt hat.', 'Try it yourself: click any year and see what shaped it.'],
    },
    // ---------- 4 Hundert Jahre
    {
      chapter: 3, view: 'cum', params: { mode: 'draw' },
      title: ['Zeichne weiter', 'Keep drawing'],
      text: [
        `Die Linie zählt alle Jahre zusammen. Bis 1980 hatte der Aletsch ${fmt(Math.abs(c80), 1)} m Wasser verloren. Was glaubst du: Wie ging es bis 2025 weiter?`,
        `The line adds up every year. By 1980 the Aletsch had lost ${fmt(Math.abs(c80), 1)} m of water. What do you think: how did it go on until 2025?`,
      ],
      task: ['Zeichne die Linie im hellen Feld bis 2025.', 'Draw the line in the light area until 2025.'],
      draw: true,
    },
    {
      chapter: 3, view: 'cum', params: { mode: 'reveal' },
      title: [`${fmt(Math.abs(cEnd))} Meter`, `${fmt(Math.abs(cEnd))} metres`],
      text: [
        `Seit 1915 sind es ${fmt(Math.abs(cEnd), 1)} m Wasser, als Eis rund ${fmt(Math.abs(cEnd) / 0.9)} m. Die erste Hälfte dieses Verlusts dauerte bis ${half}, ${half - 1914} Jahre. Die zweite Hälfte nur noch ${A.stats.last - half} Jahre.`,
        `Since 1915 it adds up to ${fmt(Math.abs(cEnd), 1)} m of water, about ${fmt(Math.abs(cEnd) / 0.9)} m as ice. The first half of this loss took until ${half}, ${half - 1914} years. The second half took only ${A.stats.last - half} years.`,
      ],
      voice: { slug: 'aletsch', text: ['Man sieht es mir nicht sofort an. Das ist kein Trost, nur Physik.', 'You cannot see it on me straight away. That is no comfort, just physics.'] },
    },
    // ---------- 5 Klein und schnell
    {
      chapter: 4, view: 'pairs',
      title: ['Pro Quadratmeter fast gleich', 'Almost the same per square metre'],
      text: [
        `Von 2007 bis 2021 wurden beide jedes Jahr gemessen. Pro Quadratmeter verloren sie fast gleich viel: der Aletsch im Mittel ${fmt(Math.abs(V.mean_annual_mm.aletsch))} mm pro Jahr, der Pizol ${fmt(Math.abs(V.mean_annual_mm.pizol))}. Seine Fläche schrumpfte dabei um ${fmt(Math.abs(V.area_change_pct.pizol))} Prozent, die des Aletsch um ${fmt(Math.abs(V.area_change_pct.aletsch), 1)}.`,
        `From 2007 to 2021 both were measured every year. Per square metre they lost almost the same: the Aletsch on average ${fmt(Math.abs(V.mean_annual_mm.aletsch))} mm per year, the Pizol ${fmt(Math.abs(V.mean_annual_mm.pizol))}. Meanwhile the Pizol’s area shrank by ${fmt(Math.abs(V.area_change_pct.pizol))} per cent, the Aletsch’s by ${fmt(Math.abs(V.area_change_pct.aletsch), 1)}.`,
      ],
      voice: { slug: 'pizol', text: ['Siehst du? Ich bin gar nicht schlechter im Gletschersein. Pro Quadratmeter.', 'See? I am no worse at being a glacier. Per square metre.'] },
      task: ['Klick auf ein Jahr: Beide antworten, und du siehst, warum sie verschieden verloren.', 'Click a year: both answer, and you see why they lost different amounts.'],
      chips: [{ label: ['2014', '2014'], pick: { kind: 'pair', slug: 'both', year: 2014 } }, { label: ['2009', '2009'], pick: { kind: 'pair', slug: 'both', year: 2009 } }, { label: ['2021', '2021'], pick: { kind: 'pair', slug: 'both', year: 2021 } }],
    },
    {
      chapter: 4, view: 'snow',
      title: ['Kein Oben mehr', 'No top left'],
      text: [
        `Nur über der Schneegrenze bleibt Schnee bis in den Herbst liegen und wird zu neuem Eis. Beim Aletsch lag sie jedes Jahr unter dem höchsten Punkt. Beim Pizol lag sie in ${above} von 15 Jahren darüber.`,
        `Only above the snow line does snow last into autumn and turn into new ice. On the Aletsch it was below the highest point every year. On the Pizol it was above it in ${above} of 15 years.`,
      ],
      voice: { slug: 'pizol', text: [
        `Im Winter bekam ich sogar mehr Schnee als der Grosse: ${signed(V.mean_winter_mm.pizol)} gegen ${signed(V.mean_winter_mm.aletsch)} mm. Und alles weggeschmolzen. Ich habe kein Oben mehr.`,
        `In winter I actually got more snow than the big one: ${signed(V.mean_winter_mm.pizol)} against ${signed(V.mean_winter_mm.aletsch)} mm. And all of it melted. I have no top left.`,
      ] },
      task: ['Spiel die Jahre ab oder zieh am Regler. Klick auf einen Gletscher.', 'Play the years or drag the slider. Click on a glacier.'],
    },
    {
      chapter: 4, view: 'length',
      title: ['Archiv und Seismograf', 'Archive and seismograph'],
      text: [
        `Seit 1894 zog sich die Zunge des Aletsch um ${fmt(Math.abs(lenA) / 1000, 1)} km zurück, Messung für Messung. Der Pizol zappelt: ${pAdv} Mal stiess er vor, am stärksten 1964 bis 1966 um 161 m. Der Kleine zeigt ein Klima in wenigen Jahren, der Grosse in Jahrzehnten.`,
        `Since 1894 the Aletsch tongue has retreated ${fmt(Math.abs(lenA) / 1000, 1)} km, measurement after measurement. The Pizol fidgets: it advanced ${pAdv} times, most of all from 1964 to 1966, by 161 m. The small one shows a climate within a few years, the big one over decades.`,
      ],
      voice: { slug: 'aletsch', text: ['Was oben dazukommt, braucht sehr lange, bis es unten ankommt. So erkläre ich es mir jedenfalls.', 'Whatever is added at the top takes a very long time to reach the bottom. That is how I explain it to myself, anyway.'] },
      chips: [{ label: ['Aletsch 2006', 'Aletsch 2006'], pick: { kind: 'len', slug: 'aletsch', year: 2006 } }, { label: ['Aletsch 2019', 'Aletsch 2019'], pick: { kind: 'len', slug: 'aletsch', year: 2019 } }, { label: ['Pizol 1966', 'Pizol 1966'], pick: { kind: 'len', slug: 'pizol', year: 1966 } }],
    },
    // ---------- 6 Ausblick
    {
      chapter: 5, view: 'scenario',
      title: ['Wie viel bleibt?', 'How much remains?'],
      text: [
        'Ein Modell hat den Aletsch mit den Schweizer Klimaszenarien bis 2100 durchgerechnet. 100 Quadrate sind sein Eis zu Beginn der Rechnung. Wähle unter dem Diagramm ein Szenario. Das ist eine Rechnung, keine Messung.',
        'A model has run the Aletsch through the Swiss climate scenarios to 2100. 100 squares are its ice at the start of the calculation. Pick a scenario below the chart. This is a calculation, not a measurement.',
      ],
      voice: { slug: 'aletsch', text: ['Einiges ist schon entschieden, weil meine Zunge noch auf vergangene Jahrzehnte reagiert. Wie viel von mir bleibt, ist nicht entschieden.', 'Some of it is already decided, because my tongue is still reacting to past decades. How much of me remains is not decided.'] },
    },
    {
      chapter: 5, view: 'scenario', talk: true,
      title: ['Frag sie selbst', 'Ask them yourself'],
      text: [
        'Du hast gesehen, was gemessen wurde. Aletsch und Pizol antworten aus ihren Messdaten, der Erklärer hilft bei den Diagrammen. Wenn sie etwas nicht wissen, sagen sie es. Der Pizol braucht übrigens kein Szenario mehr: Seine Massenbilanz wird seit 2022 nicht mehr gemessen.',
        'You have seen what was measured. Aletsch and Pizol answer from their measurements, the explainer helps with the charts. If they do not know something, they say so. The Pizol, by the way, no longer needs a scenario: its mass balance has not been measured since 2022.',
      ],
      voice: { slug: 'pizol', text: ['Ich gelte seit 2022 als erloschen, sagen die Fachleute. Gemessen werde ich trotzdem noch. Ich nehme das als Kompliment.', 'Experts say I have counted as extinct since 2022. I am still being measured, though. I take it as a compliment.'] },
    },
  ];

  // ---------- Der Weg des Pizol (Massenbilanz 2007 bis 2021, Zunge seit 1893, Fläche 1961 bis 2022)
  const pn = P.stats.n;
  const vol = P.volume[P.volume.length - 1];
  const keepPct = Math.round((vol.area_end_km2 / vol.area_start_km2) * 100);
  const worst = P.summary.worst_years[0];
  const best = P.summary.least_negative_years[0];
  const d18 = P.mbByYear.get(2018);
  const aSpan = A.mbByYear.get(P.stats.last).cumulative_m_we - A.mbByYear.get(P.stats.first - 1).cumulative_m_we;
  const pCum = P.summary.cumulative_m_we;
  const noOld = P.summary.aar_zero_years.length;
  const lenP = P.summary.length_cum_m;

  const pizol = [
    // ---------- 1 Zwei Gletscher
    {
      chapter: 0, view: 'intro',
      title: ['Ich und der Grosse', 'Me and the big one'],
      text: [
        `Links der Aletsch, im richtigen Verhältnis. Rechts ein Punkt: das bin ich. In der Lupe siehst du mich vergrössert. Gestrichelt meine Fläche 1961, gefüllt 2022. Gemessen sind noch rund ${keepPct} Prozent davon da.`,
        `On the left, the Aletsch, to scale. On the right, a dot: that is me. The lens shows me magnified. Dashed is my area in 1961, filled is 2022. About ${keepPct} per cent of it is still there.`,
      ],
      voice: { slug: 'pizol', text: [`Er ist rund ${fmt(ratio)}-mal grösser. Ich habe trotzdem etwas zu erzählen. Schneller als er.`, `He is about ${fmt(ratio)} times larger. I still have something to tell you. Faster than him.`] },
      task: ['Klick auf einen der beiden. Er antwortet dir.', 'Click on one of them. It will answer you.'],
      chips: [{ label: ['Pizol', 'Pizol'], pick: { kind: 'intro', slug: 'pizol' } }, { label: ['Aletsch', 'Aletsch'], pick: { kind: 'intro', slug: 'aletsch' } }],
    },
    // ---------- 2 Fünfzehn Jahre
    {
      chapter: 1, view: 'grid', params: { slug: 'pizol' },
      title: [`${pn} Jahre, ${pn} Quadrate`, `${pn} years, ${pn} squares`],
      text: [
        `Von ${P.stats.first} bis ${P.stats.last} wurde ich jedes Jahr gewogen: wie viel Schnee dazukam und wie viel schmolz. Jede Zeile sind fünf Jahre. Je dunkler ein Quadrat, desto mehr Eis ging verloren. Ein hohles Quadrat, ein Jahr mit Zuwachs, gibt es bei mir nicht.`,
        `From ${P.stats.first} to ${P.stats.last} I was weighed every year: how much snow came and how much melted. Each row is five years. The darker a square, the more ice was lost. A hollow square, a year with a gain, does not exist for me.`,
      ],
      voice: { slug: 'pizol', text: [`Im Mittel ${signed(P.summary.mean_annual_mm)} Millimeter pro Jahr. Und mein bestes Jahr war noch ${signed(best.annual_mm)}.`, `On average ${signed(P.summary.mean_annual_mm)} millimetres a year. And my best year was still ${signed(best.annual_mm)}.`] },
      task: ['Fahr über die Quadrate oder klick eines an.', 'Hover over the squares or click one.'],
      chips: [{ label: [String(best.year), String(best.year)], pick: pick(best.year, 'pizol') }, { label: ['2018', '2018'], pick: pick(2018, 'pizol') }, { label: ['2021', '2021'], pick: pick(2021, 'pizol') }],
    },
    {
      chapter: 1, view: 'grid', params: { slug: 'pizol', quiz: true },
      title: ['Mein schlimmstes Jahr', 'My worst year'],
      text: [
        'Kein Jahr war gut. Aber eines war schlimmer als alle anderen: Es fehlte der Schnee, und der Sommer nahm trotzdem viel.',
        'No year was good. But one was worse than all the others: snow was missing, and summer still took a lot.',
      ],
      quiz: {
        slug: 'pizol', year: worst.year,
        task: ['Finde das dunkelste Quadrat.', 'Find the darkest square.'],
        ok: [`Genau, ${worst.year}: ${signed(worst.annual_mm)} Millimeter. So wenig Schnee wie in diesem Winter bekam ich in keinem meiner ${pn} Messjahre. Die Schneegrenze lag über meinem Gipfel.`,
          `Exactly, ${worst.year}: ${signed(worst.annual_mm)} millimetres. I never got as little snow as that winter in any of my ${pn} measured years. The snow line was above my top.`],
        miss: ['Schlimm, aber nicht das Schlimmste. Such das dunkelste Quadrat.', 'Bad, but not the worst. Look for the darkest square.'],
      },
    },
    // ---------- 3 Das Warum
    {
      chapter: 2, view: 'split', params: { slug: 'pizol' },
      title: ['Viel Schnee, noch mehr Schmelze', 'Lots of snow, even more melt'],
      text: [
        `Nach oben der Schnee aus dem Winter, nach unten die Schmelze im Sommer, der schwarze Strich ist das Jahr. Die Linien zeigen mein Mittel: Im Winter kamen ${signed(P.summary.mean_winter_mm)} mm dazu, im Sommer gingen ${signed(P.summary.mean_summer_mm)} mm weg.`,
        `Up is the snow from winter, down is the melt in summer, the black tick is the year. The lines show my average: winter added ${signed(P.summary.mean_winter_mm)} mm, summer took ${signed(P.summary.mean_summer_mm)} mm.`,
      ],
      voice: { slug: 'pizol', text: [
        `Im Winter bekam ich im Mittel sogar mehr Schnee als der Grosse: ${signed(V.mean_winter_mm.pizol)} gegen ${signed(V.mean_winter_mm.aletsch)} mm. Am Schnee liegt es nicht.`,
        `In winter I actually got more snow on average than the big one: ${signed(V.mean_winter_mm.pizol)} against ${signed(V.mean_winter_mm.aletsch)} mm. It is not the snow.`,
      ] },
      chips: [{ label: [String(worst.year), String(worst.year)], pick: pick(worst.year, 'pizol') }, { label: ['2012', '2012'], pick: pick(2012, 'pizol') }, { label: [String(best.year), String(best.year)], pick: pick(best.year, 'pizol') }],
    },
    {
      chapter: 2, view: 'split', params: { slug: 'pizol', focus: 2018 }, focus: pick(2018, 'pizol'),
      title: ['2018: Der Sommer nahm alles', '2018: Summer took everything'],
      text: [
        `Der Winter brachte ${signed(d18.winter_mm)} mm, einer meiner besten. Dann schmolz der Sommer ${signed(d18.summer_mm)} mm weg, so viel wie in keinem anderen Jahr. Die Schneegrenze lag auf ${fmt(d18.ela_m)} m, ${fmt(d18.ela_m - d18.h_max_m)} m über meinem höchsten Punkt.`,
        `Winter brought ${signed(d18.winter_mm)} mm, one of my best. Then summer melted ${signed(d18.summer_mm)} mm, more than in any other year. The snow line was at ${fmt(d18.ela_m)} m, ${fmt(d18.ela_m - d18.h_max_m)} m above my highest point.`,
      ],
      task: ['Probier selbst: Klick auf irgendein Jahr und sieh, was es geprägt hat.', 'Try it yourself: click any year and see what shaped it.'],
    },
    // ---------- 4 Gleich und doch nicht
    {
      chapter: 3, view: 'pairs',
      title: ['Pro Quadratmeter wie der Grosse', 'Per square metre, like the big one'],
      text: [
        `Hier steht der Aletsch neben mir, Jahr für Jahr. Pro Quadratmeter verloren wir fast gleich viel: ich im Mittel ${fmt(Math.abs(V.mean_annual_mm.pizol))} mm pro Jahr, er ${fmt(Math.abs(V.mean_annual_mm.aletsch))}. Meine Fläche schrumpfte dabei um ${fmt(Math.abs(V.area_change_pct.pizol))} Prozent, seine um ${fmt(Math.abs(V.area_change_pct.aletsch), 1)}.`,
        `Here the Aletsch stands next to me, year by year. Per square metre we lost almost the same: me on average ${fmt(Math.abs(V.mean_annual_mm.pizol))} mm a year, him ${fmt(Math.abs(V.mean_annual_mm.aletsch))}. Meanwhile my area shrank by ${fmt(Math.abs(V.area_change_pct.pizol))} per cent, his by ${fmt(Math.abs(V.area_change_pct.aletsch), 1)}.`,
      ],
      voice: { slug: 'pizol', text: ['Ich bin gar nicht schlechter im Gletschersein. Ich habe nur weniger davon.', 'I am no worse at being a glacier. I just have less of it.'] },
      task: ['Klick auf ein Jahr: Beide antworten, und du siehst, warum sie verschieden verloren.', 'Click a year: both answer, and you see why they lost different amounts.'],
      chips: [{ label: ['2014', '2014'], pick: { kind: 'pair', slug: 'both', year: 2014 } }, { label: ['2018', '2018'], pick: { kind: 'pair', slug: 'both', year: 2018 } }, { label: ['2021', '2021'], pick: { kind: 'pair', slug: 'both', year: 2021 } }],
    },
    {
      chapter: 3, view: 'cum', params: { slug: 'pizol' },
      title: [`${fmt(Math.abs(pCum), 1)} Meter in ${pn} Jahren`, `${fmt(Math.abs(pCum), 1)} metres in ${pn} years`],
      text: [
        `Die Linie zählt meine Jahre zusammen: ${signed(pCum, 1)} m Wasser seit ${P.stats.first}, als Eis rund ${fmt(Math.abs(pCum) / 0.9)} m. Die dünne blaue Linie ist der Aletsch in denselben Jahren: ${signed(aSpan, 1)} m. Fast gleich. Nur ist bei mir danach kaum noch etwas übrig.`,
        `The line adds up my years: ${signed(pCum, 1)} m of water since ${P.stats.first}, about ${fmt(Math.abs(pCum) / 0.9)} m as ice. The thin blue line is the Aletsch over the same years: ${signed(aSpan, 1)} m. Almost the same. Only, there is hardly anything left of me afterwards.`,
      ],
      voice: { slug: 'pizol', text: ['Gleich viel verlieren heisst nicht gleich viel übrig behalten.', 'Losing the same is not the same as keeping the same.'] },
      chips: [{ label: ['2011', '2011'], pick: { kind: 'cum', slug: 'pizol', year: 2011 } }, { label: ['2021', '2021'], pick: { kind: 'cum', slug: 'pizol', year: 2021 } }],
    },
    // ---------- 5 Kein Oben mehr
    {
      chapter: 4, view: 'snow',
      title: ['Kein Oben mehr', 'No top left'],
      text: [
        `Nur über der Schneegrenze bleibt Schnee bis in den Herbst liegen und wird zu neuem Eis. Bei mir lag sie in ${above} von 15 Jahren über dem höchsten Punkt. In ${noOld} Jahren hatte ich im Herbst gar keinen Altschnee mehr. Beim Aletsch lag sie jedes Jahr darunter.`,
        `Only above the snow line does snow last into autumn and turn into new ice. On me it was above the highest point in ${above} of 15 years. In ${noOld} years I had no old snow left at all in autumn. On the Aletsch it was below every year.`,
      ],
      voice: { slug: 'pizol', text: ['Ein Gletscher ohne Oben wächst nicht mehr nach. Er schmilzt nur noch.', 'A glacier with no top does not grow back. It only melts.'] },
      task: ['Spiel die Jahre ab oder zieh am Regler. Klick auf einen Gletscher.', 'Play the years or drag the slider. Click on a glacier.'],
    },
    {
      chapter: 4, view: 'length',
      title: ['Der Seismograf', 'The seismograph'],
      text: [
        `Meine Zunge wird seit 1893 gemessen. ${pAdv} Mal stiess sie vor, am stärksten 1964 bis 1966 um 161 m. Insgesamt ging sie ${fmt(Math.abs(lenP))} m zurück. Der Aletsch daneben: ${fmt(Math.abs(lenA) / 1000, 1)} km seit 1894, fast ohne Ausschlag.`,
        `My tongue has been measured since 1893. It advanced ${pAdv} times, most of all from 1964 to 1966, by 161 m. Overall it retreated ${fmt(Math.abs(lenP))} m. The Aletsch next to me: ${fmt(Math.abs(lenA) / 1000, 1)} km since 1894, with hardly a wobble.`,
      ],
      voice: { slug: 'pizol', text: ['Ich zeige ein kühles Jahrzehnt sofort. Der Grosse braucht dafür Jahrzehnte.', 'I show a cool decade straight away. The big one takes decades to do that.'] },
      chips: [{ label: ['Pizol 1966', 'Pizol 1966'], pick: { kind: 'len', slug: 'pizol', year: 1966 } }, { label: ['Pizol 2024', 'Pizol 2024'], pick: { kind: 'len', slug: 'pizol', year: 2024 } }, { label: ['Aletsch 2006', 'Aletsch 2006'], pick: { kind: 'len', slug: 'aletsch', year: 2006 } }],
    },
    // ---------- 6 Was bleibt
    {
      chapter: 5, view: 'scenario', params: { slug: 'pizol' }, talk: true,
      title: ['Was von mir bleibt', 'What remains of me'],
      text: [
        `100 Quadrate sind meine Fläche 1961. 2022 waren noch ${keepPct} davon da. Das ist gemessen, keine Modellrechnung. Seit 2022 wird meine Massenbilanz nicht mehr gemessen. Aletsch und ich antworten dir aus unseren Messdaten, der Erklärer hilft bei den Diagrammen.`,
        `100 squares are my area in 1961. In 2022, ${keepPct} of them were left. That is measured, not modelled. My mass balance has not been measured since 2022. The Aletsch and I answer from our measurements, the explainer helps with the charts.`,
      ],
      voice: { slug: 'pizol', text: ['Ich gelte seit 2022 als erloschen, sagen die Fachleute. Gemessen werde ich trotzdem noch. Ich nehme das als Kompliment.', 'Experts say I have counted as extinct since 2022. I am still being measured, though. I take it as a compliment.'] },
    },
  ];

  return { choose, aletsch, pizol };
}

// ---------- «So liest du das» und Fragen zum Diagramm (Kurzantwort sofort, mehr über die KI)
export const GUIDE = {
  intro: ['Zwei Quadrate, deren Fläche so gross ist wie die Gletscherfläche. Der kleine orange Punkt ist der Pizol, im Kreis vergrössert: gestrichelt seine Fläche 1961, gefüllt 2022.',
    'Two squares whose areas match the glacier areas. The small orange dot is the Pizol, magnified in the circle: dashed is its area in 1961, filled in 2022.'],
  grid: ['Ein Quadrat ist ein Jahr, eine Zeile ein Jahrzehnt (links angeschrieben). Die Farbe zeigt, wie viel Eis verloren ging: hell wenig, dunkel viel. Hohl heisst: In diesem Jahr kam mehr dazu, als schmolz.',
    'One square is one year, one row is a decade (labelled on the left). The colour shows how much ice was lost: light is little, dark is a lot. Hollow means: that year gained more than it melted.'],
  bars: ['Ein Balken ist ein Jahr, von 1915 links bis 2025 rechts. Die Länge zeigt, wie viel Wasser der Gletscher gewonnen (nach oben) oder verloren (nach unten) hat, gemittelt über seine Fläche. Punkte markieren Jahre, die stark vom Mittel abweichen.',
    'One bar is one year, from 1915 on the left to 2025 on the right. Its length shows how much water the glacier gained (up) or lost (down), averaged over its surface. Dots mark years far from the average.'],
  split: ['Jedes Jahr hat jetzt zwei Teile: Nach oben der Schnee, der im Winter dazukam, nach unten das, was im Sommer schmolz. Der schwarze Strich ist die Summe, also das Jahr. Die waagrechten Linien sind Mittelwerte über je 30 Jahre.',
    'Each year now has two parts: up is the snow added in winter, down is what melted in summer. The black tick is the sum, the year itself. The horizontal lines are 30-year averages.'],
  cum: ['Jeder Punkt ist der Stand nach einem Jahr: alle Verluste und Gewinne seit 1915 zusammengezählt. Je steiler die Linie fällt, desto schneller verliert der Gletscher.',
    'Each point is the total after one year: all losses and gains since 1915 added together. The steeper the line falls, the faster the glacier is losing.'],
  pairs: ['Für jedes Jahr von 2007 bis 2021 zwei Balken: links der Aletsch, rechts der Pizol. Beide sind pro Quadratmeter gerechnet, darum kann man sie trotz verschiedener Grösse vergleichen.',
    'For each year from 2007 to 2021, two bars: the Aletsch on the left, the Pizol on the right. Both are per square metre, which is why they can be compared despite their different sizes.'],
  snow: ['Zwei Gletscher als vereinfachtes Profil, die Höhen sind massstäblich (Achse links). Die Linie ist die Schneegrenze am Ende des Sommers. Darüber liegt noch Schnee vom Winter (weiss), darunter blankes Eis. Unten die 15 Jahre: dunkel, wenn die Schneegrenze über dem höchsten Punkt lag.',
    'The two glaciers as a simplified profile; the altitudes are to scale (axis on the left). The line is the snow line at the end of summer. Above it, winter snow remains (white); below it, bare ice. Below the chart, the 15 years: dark when the snow line was above the highest point.'],
  length: ['Jeder Punkt ist eine Messung der Gletscherzunge. Die Linie zeigt, wie viel länger oder kürzer die Zunge seit der ersten Messung ist. Hohle Punkte: In dieser Messung ist die Zunge vorgestossen.',
    'Each dot is a measurement of the glacier tongue. The line shows how much longer or shorter the tongue is than at the first measurement. Hollow dots: the tongue advanced in that measurement.'],
  scenario: ['100 Quadrate stehen für das Eis des Aletsch zu Beginn der Modellrechnung (2017). Gefüllte Quadrate bleiben bis 2100, schraffierte gehen verloren. Für sehr hohe Emissionen nennt die Studie keine Prozentzahl.',
    '100 squares stand for the Aletsch ice at the start of the model run (2017). Filled squares remain until 2100, hatched ones are lost. For very high emissions the study gives no percentage.'],
  // Pizol-Weg: gleiche Ansicht, andere Messreihe
  'grid:pizol': ['Ein Quadrat ist ein Jahr, eine Zeile sind fünf Jahre (links angeschrieben). Die Farbe zeigt, wie viel Eis verloren ging: hell wenig, dunkel viel. Ein hohles Quadrat wäre ein Jahr mit Zuwachs; beim Pizol gibt es keines.',
    'One square is one year, one row is five years (labelled on the left). The colour shows how much ice was lost: light is little, dark is a lot. A hollow square would be a year with a gain; the Pizol has none.'],
  'split:pizol': ['Jedes Jahr von 2007 bis 2021 hat zwei Teile: nach oben der Schnee, der im Winter dazukam, nach unten das, was im Sommer schmolz. Der schwarze Strich ist die Summe, also das Jahr. Die waagrechten Linien sind die Mittelwerte über alle 15 Jahre.',
    'Each year from 2007 to 2021 has two parts: up is the snow added in winter, down is what melted in summer. The black tick is the sum, the year itself. The horizontal lines are the averages over all 15 years.'],
  'cum:pizol': ['Jeder Punkt ist der Stand nach einem Jahr: alle Verluste seit 2007 zusammengezählt, pro Quadratmeter. Die dünne blaue Linie ist der Aletsch in denselben Jahren, ebenfalls ab 2007 gezählt.',
    'Each point is the total after one year: all losses since 2007 added together, per square metre. The thin blue line is the Aletsch over the same years, also counted from 2007.'],
  'scenario:pizol': ['100 Quadrate stehen für die Fläche des Pizol 1961. Gefüllte Quadrate waren 2022 noch da, schraffierte sind weg. Beide Flächen sind gemessen (GLAMOS, Volumenänderung 1961 bis 2022).',
    '100 squares stand for the Pizol’s area in 1961. Filled squares were still there in 2022, hatched ones are gone. Both areas are measured (GLAMOS, volume change 1961 to 2022).'],
};

export const FAQ = {
  intro: [
    [['Warum gerade diese zwei?', 'Why these two?'], ['Beide werden seit über hundert Jahren gemessen, und sie sind extrem verschieden: der grösste Gletscher der Alpen und einer der kleinsten mit langer Messreihe. So sieht man, wie unterschiedlich zwei Gletscher auf dasselbe Klima reagieren.', 'Both have been measured for more than a hundred years, and they are extremely different: the largest glacier in the Alps and one of the smallest with a long record. That shows how differently two glaciers react to the same climate.']],
    [['Warum ist die Fläche des Pizol unsicher?', 'Why is the Pizol’s area uncertain?'], ['Je nach GLAMOS-Datei steht für 2021/22 0.014, 0.019 oder 0.035 km². Die Dateien messen zu verschiedenen Zeitpunkten und mit verschiedenen Methoden. Hier gilt die Gletscherliste 2022.', 'Depending on the GLAMOS file, 2021/22 shows 0.014, 0.019 or 0.035 km². The files measure at different times and with different methods. This chart uses the 2022 inventory.']],
  ],
  grid: [
    [['Was heisst Millimeter Wasser?', 'What does millimetres of water mean?'], ['Die Massenbilanz sagt, wie viel Wasser ein Gletscher in einem Jahr gewonnen oder verloren hat, gemittelt über jeden Quadratmeter. −1’000 mm heisst: Über die ganze Fläche fehlt eine Wasserschicht von 1 m. Als Eis sind das rund 1.1 m, weil Eis leichter ist als Wasser.', 'The mass balance says how much water a glacier gained or lost in a year, averaged over every square metre. −1,000 mm means a layer of water 1 m deep is missing across the whole surface. As ice that is about 1.1 m, because ice is lighter than water.']],
    [['Wie misst man das?', 'How is it measured?'], ['Im Frühling graben Messteams Schächte in den Schnee und wiegen ihn: die Winterbilanz. Im Herbst lesen sie an Stangen im Eis ab, wie viel geschmolzen ist: die Sommerbilanz. Winter plus Sommer ergibt das Jahr.', 'In spring, field teams dig pits into the snow and weigh it: the winter balance. In autumn they read stakes in the ice to see how much melted: the summer balance. Winter plus summer gives the year.']],
  ],
  bars: [
    [['Warum beginnt ein Jahr im Oktober?', 'Why does a year start in October?'], ['Gletscher rechnen im hydrologischen Jahr: Im Herbst endet die Schmelze, im Winter kommt Schnee, im Sommer schmilzt er. 2022 heisst darum Oktober 2021 bis September 2022.', 'Glaciers are counted in hydrological years: melt ends in autumn, snow comes in winter, it melts in summer. So 2022 means October 2021 to September 2022.']],
    [['Was macht ein Jahr auffällig?', 'What makes a year unusual?'], ['Ein Punkt markiert Jahre, die mehr als 1.8 Standardabweichungen vom Mittel 1915 bis 2025 abweichen. Das sind 9 von 111 Jahren. Klick auf einen Balken: Die Zerlegung zeigt, ob Winter oder Sommer den Ausschlag gab.', 'A dot marks years that are more than 1.8 standard deviations from the 1915 to 2025 average. That is 9 of 111 years. Click a bar: the breakdown shows whether winter or summer made the difference.']],
  ],
  split: [
    [['Wie liest man das Warum?', 'How do I read the why?'], ['Rechts zerlegt jede Antwort ein Jahr: Start ist ein Durchschnittsjahr, dann kommt dazu, wie viel mehr oder weniger Schnee es gab und wie viel mehr oder weniger schmolz. Das ergibt genau das gemessene Jahr, weil Jahr = Winter + Sommer.', 'On the right, each answer breaks a year down: it starts with an average year, then adds how much more or less snow there was and how much more or less melted. That gives exactly the measured year, because year = winter + summer.']],
    [['Liegt es am Klimawandel?', 'Is it climate change?'], ['Die Messdaten zeigen, dass der Sommer heute viel mehr schmilzt, der Winter aber nicht weniger bringt. Warum der Sommer wärmer ist, steht nicht in diesen Daten. Die Klimaforschung führt die heutige Erwärmung hauptsächlich auf Treibhausgase des Menschen zurück.', 'The measurements show that summer melts much more today, while winter does not bring less. Why summer is warmer is not in these data. Climate research attributes today’s warming mainly to human greenhouse gases.']],
  ],
  cum: [
    [['Warum eine Summe?', 'Why a running total?'], ['Jedes Jahr wird zum Stand des Vorjahres addiert. So sieht man, wie viel seit 1915 insgesamt verloren ging. Wird die Linie steiler, geht es schneller.', 'Each year is added to the total of the year before. That shows how much has been lost since 1915. Where the line gets steeper, it is going faster.']],
  ],
  pairs: [
    [['Wie kann der Kleine gleich viel verlieren?', 'How can the small one lose as much?'], ['Die Massenbilanz ist pro Quadratmeter gerechnet. Pro Quadratmeter verloren beide fast gleich viel. Weil der Pizol so klein ist, ist bei ihm aber viel schneller alles weg.', 'The mass balance is per square metre. Per square metre, both lost almost the same. Because the Pizol is so small, though, it is all gone much sooner.']],
  ],
  snow: [
    [['Was ist die Schneegrenze?', 'What is the snow line?'], ['Am Ende des Sommers liegt oben auf dem Gletscher noch Schnee vom Winter, unten blankes Eis. Die Linie dazwischen ist die Schneegrenze. Nur darüber kann über die Jahre neues Eis entstehen.', 'At the end of summer, winter snow still lies on the upper part of the glacier and bare ice below. The line between them is the snow line. Only above it can new ice form over the years.']],
    [['Warum sind die Berge so gezeichnet?', 'Why are the mountains drawn like this?'], ['Das Profil ist vereinfacht, nur die Höhen stimmen: höchster und tiefster Punkt des Gletschers (2021) und die Schneegrenze des gewählten Jahres. Die Breite hat keine Bedeutung.', 'The profile is simplified, only the altitudes are real: the glacier’s highest and lowest point (2021) and the snow line of the chosen year. The width has no meaning.']],
  ],
  length: [
    [['Warum reagiert die Zunge später?', 'Why does the tongue react later?'], ['Neues Eis entsteht oben und fliesst langsam nach unten. Beim grossen Aletsch dauert das Jahrzehnte, beim kleinen Pizol nur wenige Jahre. Das ist die Deutung der Story; die Daten passen dazu.', 'New ice forms at the top and flows slowly downhill. On the large Aletsch that takes decades, on the small Pizol only a few years. That is the story’s interpretation; the data fit it.']],
  ],
  'cum:pizol': [
    [['Warum verliert er pro Quadratmeter gleich viel?', 'Why does he lose the same per square metre?'], ['Die Massenbilanz ist pro Quadratmeter gerechnet. Beide hatten dieselben Sommer. Der Unterschied ist die Menge: Was beim Aletsch eine dünne Schicht von einem dicken Gletscher ist, ist beim Pizol fast alles.', 'The mass balance is per square metre. Both had the same summers. The difference is the amount: what is a thin layer of a thick glacier for the Aletsch is almost everything for the Pizol.']],
  ],
  'scenario:pizol': [
    [['Warum steht in der Gletscherliste eine andere Fläche?', 'Why does the inventory show a different area?'], ['Je nach GLAMOS-Datei steht für 2021/22 0.014, 0.019 oder 0.035 km². Hier gilt die Volumenänderung, weil sie 1961 und 2022 mit derselben Methode misst.', 'Depending on the GLAMOS file, 2021/22 shows 0.014, 0.019 or 0.035 km². This chart uses the volume change, because it measures 1961 and 2022 with the same method.']],
  ],
  scenario: [
    [['Was ist ein Szenario?', 'What is a scenario?'], ['Eine Modellrechnung: Was passiert mit dem Gletscher, wenn sich das Klima so oder so entwickelt? Es ist keine Messung. Die Zahlen stammen aus der Studie von Jouvet und Huss (2019).', 'A model calculation: what happens to the glacier if the climate develops one way or another? It is not a measurement. The figures come from the study by Jouvet and Huss (2019).']],
  ],
};
