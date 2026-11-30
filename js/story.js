// Die Hauptstory: pro Gletscher eine Folge von Abschnitten. Jeder Abschnitt hat eine Headline,
// einen kurzen Text (zwei bis drei Sätze) und sagt, was das Diagramm daneben zeigt (view, params).
// Alle Zahlen kommen aus den Daten (scripts/analyse.py); hier wird nur gerechnet und formuliert.
//
// Fakten im Text, die zu einem Hotspot gehören, stehen als [[id|Text]]. Sie werden zu Knöpfen,
// die dasselbe Detail-Panel öffnen wie der Hotspot im Diagramm.
//
// Texte stehen als [Deutsch, Englisch].

import { fmt, signed } from './util.js';
import { NAME, SLUGS } from './data.js';

export const CHAPTERS = [
  { view: 'areas', name: ['Vier Gletscher', 'Four glaciers'] },
  { view: 'grid', name: ['Ein Quadrat pro Jahr', 'One square per year'] },
  { view: 'bars', name: ['Wie viel', 'How much'] },
  { view: 'split', name: ['Das Warum', 'The why'] },
  { view: 'cum', name: ['Alles zusammen', 'All added up'] },
  { view: 'snow', name: ['Kein Oben mehr', 'No top left'] },
  { view: 'length', name: ['Die Zunge', 'The tongue'] },
  { view: 'compare', name: ['Gleiche Sommer', 'Same summers'] },
  { view: 'future', name: ['Was bleibt', 'What remains'] },
];

const both = (de, en) => [de, en];

export function buildStory(data, slug) {
  const G = data[slug], S = G.summary, nm = NAME[slug], n = S.n;
  const hs = G.hotspots;
  const id = (view, kind) => hs[view]?.find((h) => h.kind === kind)?.id;
  const per = S.periods;
  const steps = [];
  const add = (view, title, text, params = {}) => steps.push({ view, params, title, text });
  const areas = Object.fromEntries(data.vergleich.areas.map((a) => [a.slug, a]));
  const km2 = (v) => fmt(v, v < 1 ? 3 : 1);
  const gapDe = S.gaps.length ? ` Nur ${S.gaps.join(' und ')} fehlen.` : '';
  const gapEn = S.gaps.length ? ` Only ${S.gaps.join(' and ')} are missing.` : '';

  // ---------- 1 Vier Gletscher
  {
    const a = areas[slug];
    const ratioA = areas.aletsch.area_km2 / a.area_km2;
    const others = SLUGS.filter((s) => s !== 'aletsch').reduce((x, s) => x + areas[s].area_km2, 0);
    const T = {
      aletsch: both(
        `Der Grosse Aletschgletscher bedeckt [[aletsch|${km2(a.area_km2)} km²]], rund ${fmt(a.area_km2 / others)}-mal so viel wie die drei anderen zusammen. Den [[pizol|Pizol]] musst du suchen.`,
        `The Great Aletsch Glacier covers [[aletsch|${km2(a.area_km2)} km²]], about ${fmt(a.area_km2 / others)} times as much as the other three together. You have to look for the [[pizol|Pizol]].`),
      silvretta: both(
        `Der Silvrettagletscher ist mit [[silvretta|${km2(a.area_km2)} km²]] rund ${fmt(ratioA)}-mal kleiner als der [[aletsch|Aletsch]]. Gemessen wird er genauso lange: seit ${S.first}, jedes Jahr.`,
        `At [[silvretta|${km2(a.area_km2)} km²]] the Silvretta Glacier is about ${fmt(ratioA)} times smaller than the [[aletsch|Aletsch]]. It has been measured just as long: every year since ${S.first}.`),
      clariden: both(
        `Der Claridenfirn liegt mit [[clariden|${km2(a.area_km2)} km²]] zwischen dem [[aletsch|Grossen]] und den Kleinen. Auch er wird seit ${S.first} gemessen.${gapDe}`,
        `At [[clariden|${km2(a.area_km2)} km²]] the Clariden sits between the [[aletsch|big one]] and the small ones. It too has been measured since ${S.first}.${gapEn}`),
      pizol: both(
        `Der Pizolgletscher war ${a.area_year} noch [[pizol|${km2(a.area_km2)} km²]] gross, rund ${fmt(Math.round(ratioA / 100) * 100)}-mal kleiner als der [[aletsch|Aletsch]]. Gewogen wurde er nur ${n} Jahre lang, von ${S.first} bis ${S.last}.`,
        `In ${a.area_year} the Pizol Glacier still covered [[pizol|${km2(a.area_km2)} km²]], about ${fmt(Math.round(ratioA / 100) * 100)} times smaller than the [[aletsch|Aletsch]]. It was only weighed for ${n} years, from ${S.first} to ${S.last}.`),
    };
    const titles = {
      aletsch: both('Der Grösste der vier', 'The largest of the four'),
      silvretta: both('Klein, aber lange gemessen', 'Small, but measured for a long time'),
      clariden: both('In der Mitte', 'In the middle'),
      pizol: both('Den musst du suchen', 'You have to look for this one'),
    };
    add('areas', titles[slug], T[slug]);
  }

  // ---------- 2 Ein Quadrat pro Jahr
  const worst = S.worst[0], best = S.best[0], plus = S.positive_years.length, lp = S.last_positive_year;
  add('grid', both(`${n} Jahre, ${n} Quadrate`, `${n} years, ${n} squares`), both(
    `Seit ${S.first} wird jedes Jahr gemessen, wie viel Schnee dazukommt und wie viel schmilzt. Je dunkler ein Quadrat, desto mehr Eis ging verloren, am meisten [[${worst.year}|${worst.year}]].${gapDe}`,
    `Since ${S.first} it has been measured every year: how much snow is added and how much melts. The darker a square, the more ice was lost, most of all in [[${worst.year}|${worst.year}]].${gapEn}`));
  if (plus) {
    add('grid', both(`${plus} Jahre mit Zuwachs`, `${plus} years with a gain`), both(
      `Hohl sind die Jahre, in denen mehr Schnee liegen blieb, als wegschmolz: ${plus} von ${n}. Das beste war [[${best.year}|${best.year}]] mit ${signed(best.annual_mm)} mm.`,
      `Hollow squares are the years in which more snow stayed than melted: ${plus} of ${n}. The best was [[${best.year}|${best.year}]] at ${signed(best.annual_mm)} mm.`), { emph: 'plus' });
    add('grid', both(`Seit ${lp + 1} kein Plus mehr`, `No gain since ${lp + 1}`), both(
      `Das letzte hohle Quadrat ist [[${lp}|${lp}]]. Seither ist jedes Jahr negativ, ${S.negative_streak_years} Jahre in Folge.`,
      `The last hollow square is [[${lp}|${lp}]]. Every year since has been negative, ${S.negative_streak_years} in a row.`), { emph: 'streak' });
  } else {
    add('grid', both('Kein einziges Plus', 'Not a single gain'), both(
      `Kein Quadrat ist hohl. Selbst das beste Jahr, [[${best.year}|${best.year}]], endete mit ${signed(best.annual_mm)} mm. Nach [[${S.last}|${S.last}]] wurde der ${nm} nicht mehr gewogen.`,
      `Not one square is hollow. Even the best year, [[${best.year}|${best.year}]], ended at ${signed(best.annual_mm)} mm. After [[${S.last}|${S.last}]] the ${nm} was no longer weighed.`), { emph: 'streak' });
  }

  // ---------- 3 Wie viel
  add('bars', both('Aus Quadraten werden Balken', 'Squares become bars'), both(
    'Jetzt zeigt die Länge, wie viel. Nach unten: Verlust, nach oben: Zuwachs. −1 m heisst: Über die ganze Fläche fehlt danach eine Wasserschicht von einem Meter.',
    'Now the length shows how much. Down: a loss, up: a gain. −1 m means a layer of water one metre deep is missing across the whole surface.'));
  const recs = S.records;
  if (recs.length >= 2) {
    const prior = recs.slice(0, -1).sort((a, b) => b.held_years - a.held_years)[0];
    const next = recs.find((r) => r.year === prior.held_until);
    const cur = recs[recs.length - 1];
    const tail = cur.year !== next.year
      ? [` [[${cur.year}|${cur.year}]] waren es nochmals ${fmt(100 * (cur.annual_mm / next.annual_mm - 1))} Prozent mehr.`, ` In [[${cur.year}|${cur.year}]] it was another ${fmt(100 * (cur.annual_mm / next.annual_mm - 1))} per cent more.`]
      : ['', ''];
    add('bars', both(`Ein Rekord hält ${prior.held_years} Jahre`, `A record that stood for ${prior.held_years} years`), both(
      `[[${prior.year}|${prior.year}]] verlor der ${nm} ${fmt(Math.abs(prior.annual_mm))} mm. Erst [[${next.year}|${next.year}]] war es mehr: ${fmt(Math.abs(next.annual_mm))} mm.${tail[0]}`,
      `In [[${prior.year}|${prior.year}]] the ${nm} lost ${fmt(Math.abs(prior.annual_mm))} mm. Only in [[${next.year}|${next.year}]] was it more: ${fmt(Math.abs(next.annual_mm))} mm.${tail[1]}`), { emph: 'records' });
  } else {
    const w = S.worst;
    add('bars', both('Das schlimmste Jahr', 'The worst year'), both(
      `[[${w[0].year}|${w[0].year}]] verlor der ${nm} ${fmt(Math.abs(w[0].annual_mm))} mm, mehr als in jedem anderen seiner ${n} Jahre. Dahinter folgen [[${w[1].year}|${w[1].year}]] und [[${w[2].year}|${w[2].year}]].`,
      `In [[${w[0].year}|${w[0].year}]] the ${nm} lost ${fmt(Math.abs(w[0].annual_mm))} mm, more than in any other of its ${n} years. Next come [[${w[1].year}|${w[1].year}]] and [[${w[2].year}|${w[2].year}]].`), { emph: 'records' });
  }

  // ---------- 4 Das Warum
  add('split', both('Winter gibt, Sommer nimmt', 'Winter gives, summer takes'), both(
    'Jeder Balken teilt sich: oben der Schnee aus dem Winter, unten die Schmelze im Sommer. Der schwarze Strich ist das Jahr, beides zusammen.',
    'Each bar splits: up is the snow from winter, down is the melt in summer. The black tick is the year, both together.'));
  if (per.length > 1) {
    const [e, l] = per;
    const dW = l.winter_mm - e.winter_mm, more = Math.round((l.summer_mm / e.summer_mm - 1) * 100);
    const winterDe = dW >= 0 ? `sogar etwas mehr Schnee als ${e.from} bis ${e.to}: ${signed(l.winter_mm)} statt ${signed(e.winter_mm)} mm` : `etwas weniger Schnee als ${e.from} bis ${e.to}: ${signed(l.winter_mm)} statt ${signed(e.winter_mm)} mm`;
    const winterEn = dW >= 0 ? `even a little more snow than in ${e.from} to ${e.to}: ${signed(l.winter_mm)} instead of ${signed(e.winter_mm)} mm` : `a little less snow than in ${e.from} to ${e.to}: ${signed(l.winter_mm)} instead of ${signed(e.winter_mm)} mm`;
    add('split', Math.abs(dW) < Math.abs(l.summer_mm - e.summer_mm) / 3 ? both('Am Winter liegt es nicht', 'It is not the winter') : both('Weniger Schnee, viel mehr Schmelze', 'Less snow, much more melt'), both(
      `Heute fällt im Mittel ${winterDe}. Die Schmelze im Sommer aber ist um ${more} Prozent gewachsen.`,
      `Today there is on average ${winterEn}. But summer melt has grown by ${more} per cent.`));
  } else {
    const p = per[0];
    add('split', both('Viel Schnee, noch mehr Schmelze', 'Lots of snow, even more melt'), both(
      `Im Mittel brachte der Winter ${signed(p.winter_mm)} mm Schnee, der Sommer nahm ${fmt(Math.abs(p.summer_mm))} mm. Das reichte in keinem Jahr.`,
      `On average winter brought ${signed(p.winter_mm)} mm of snow, summer took ${fmt(Math.abs(p.summer_mm))} mm. It was not enough in any year.`));
  }
  const dry = S.driest_winter, hot = S.record_summer;
  add('split', both('Zu wenig Schnee, zu viel Sommer', 'Too little snow, too much summer'), both(
    `[[${dry.year}|${dry.year}]] fehlte der Schnee: nur ${fmt(dry.winter_mm)} mm. [[${hot.year}|${hot.year}]] nahm der Sommer ${fmt(Math.abs(hot.summer_mm))} mm, so viel wie nie.`,
    `In [[${dry.year}|${dry.year}]] the snow was missing: only ${fmt(dry.winter_mm)} mm. In [[${hot.year}|${hot.year}]] summer took ${fmt(Math.abs(hot.summer_mm))} mm, more than ever.`), { focus: [dry.year, hot.year] });

  // ---------- 5 Alles zusammen
  const iceM = Math.abs(S.cumulative_m_we) / 0.9;
  add('cum', both('Die Linie zählt alles zusammen', 'The line adds it all up'), both(
    `Jedes Jahr kommt dazu, was der ${nm} gewonnen oder verloren hat. So wird aus vielen kleinen Schritten ein Weg.${S.gaps.length ? ` ${S.gaps.join(' und ')} fehlen; die Linie ist dort gestrichelt.` : ''}`,
    `Every year adds what the ${nm} gained or lost. Many small steps become a path.${S.gaps.length ? ` ${S.gaps.join(' and ')} are missing; the line is dashed there.` : ''}`));
  if (S.pause) {
    const pz = S.pause;
    const extraDe = pz.cum_end_m > 0 ? ` Damit lag er ${fmt(pz.cum_end_m, 1)} m über dem Stand von ${S.first - 1}.` : ' Danach fiel sie steiler als je zuvor.';
    const extraEn = pz.cum_end_m > 0 ? ` That put it ${fmt(pz.cum_end_m, 1)} m above its level of ${S.first - 1}.` : ' After that it fell more steeply than ever.';
    add('cum', both('Eine Pause, dann der Absturz', 'A pause, then the fall'), both(
      `Von ${pz.from} bis [[${pz.to}|${pz.to}]] stieg die Linie sogar: ${signed(pz.sum_mm / 1000, 1)} m in zwölf Jahren.${extraDe}`,
      `From ${pz.from} to [[${pz.to}|${pz.to}]] the line actually rose: ${signed(pz.sum_mm / 1000, 1)} m in twelve years.${extraEn}`), { emph: 'pause' });
  } else {
    const A = data.aletsch, base = A.mbByYear.get(S.first - 1).cumulative_m_we, av = A.mbByYear.get(S.last).cumulative_m_we - base;
    add('cum', both('Pro Quadratmeter fast gleich', 'Almost the same per square metre'), both(
      `In denselben Jahren verlor der Aletsch ${fmt(Math.abs(av), 1)} m Wasser, der ${nm} ${fmt(Math.abs(S.cumulative_m_we), 1)} m. Gleich viel pro Quadratmeter heisst aber nicht gleich viel Gletscher.`,
      `Over the same years the Aletsch lost ${fmt(Math.abs(av), 1)} m of water, the ${nm} ${fmt(Math.abs(S.cumulative_m_we), 1)} m. But the same per square metre does not mean the same amount of glacier.`));
  }
  const half = S.half_year;
  add('cum', both(`${fmt(Math.abs(S.cumulative_m_we), Math.abs(S.cumulative_m_we) < 10 ? 1 : 0)} Meter`, `${fmt(Math.abs(S.cumulative_m_we), Math.abs(S.cumulative_m_we) < 10 ? 1 : 0)} metres`), both(
    `Seit ${S.first} sind es [[${S.last}|${fmt(Math.abs(S.cumulative_m_we), 1)} m Wasser]], als Eis rund ${fmt(iceM)} m. Die erste Hälfte dauerte bis [[${half}|${half}]], ${half - S.first + 1} Jahre. Die zweite nur ${S.last - half}.`,
    `Since ${S.first} that makes [[${S.last}|${fmt(Math.abs(S.cumulative_m_we), 1)} m of water]], about ${fmt(iceM)} m as ice. The first half took until [[${half}|${half}]], ${half - S.first + 1} years. The second only ${S.last - half}.`), { emph: 'half' });

  // ---------- 6 Kein Oben mehr
  if (per.length > 1) {
    add('snow', both('Die Schneegrenze steigt', 'The snow line rises'), both(
      `Nur über der Schneegrenze bleibt Schnee bis in den Herbst liegen und wird zu neuem Eis. ${per[0].from} bis ${per[0].to} lag sie im Mittel auf ${fmt(per[0].ela_m)} m, ${per[1].from} bis ${per[1].to} auf ${fmt(per[1].ela_m)} m.`,
      `Only above the snow line does snow last into autumn and turn into new ice. In ${per[0].from} to ${per[0].to} it was at ${fmt(per[0].ela_m)} m on average, in ${per[1].from} to ${per[1].to} at ${fmt(per[1].ela_m)} m.`));
  } else {
    add('snow', both('Die Schneegrenze steigt', 'The snow line rises'), both(
      `Nur über der Schneegrenze bleibt Schnee bis in den Herbst liegen und wird zu neuem Eis. Beim ${nm} lag sie im Mittel auf ${fmt(S.mean.ela_m)} m, sein höchster Punkt zuletzt auf ${fmt(S.h_range.h_max_m)} m.`,
      `Only above the snow line does snow last into autumn and turn into new ice. On the ${nm} it was at ${fmt(S.mean.ela_m)} m on average; its highest point was lately at ${fmt(S.h_range.h_max_m)} m.`));
  }
  {
    const hi = S.highest_ela[0], x = G.mbByYear.get(hi.year);
    const nAbove = S.ela_above_top_years.length;
    const ab = id('snow', 'abovetop');
    const cmp = hs.snow.find((h) => h.kind === 'elacmp');
    let tailDe, tailEn;
    if (ab) {
      tailDe = ` In ${nAbove} von ${n} Jahren lag sie sogar über dem höchsten Punkt, zuletzt [[${ab}|${ab}]].`;
      tailEn = ` In ${nAbove} of ${n} years it was even above the highest point, most recently in [[${ab}|${ab}]].`;
    } else if (cmp) {
      const O = data[cmp.other];
      tailDe = ` Beim [[${cmp.id}|${NAME[cmp.other]}]] lag sie in ${O.summary.ela_above_top_years.length} von ${O.summary.n} Jahren über dem Gipfel.`;
      tailEn = ` On the [[${cmp.id}|${NAME[cmp.other]}]] it was above the top in ${O.summary.ela_above_top_years.length} of ${O.summary.n} years.`;
    } else { tailDe = ''; tailEn = ''; }
    add('snow', x.ela_m > x.h_max_m ? both(`${hi.year}: über dem Gipfel`, `${hi.year}: above the top`) : both(`${hi.year}: nur ${fmt(x.aar_pct)} Prozent Nährgebiet`, `${hi.year}: only ${fmt(x.aar_pct)} per cent accumulation area`), both(
      `[[${hi.year}|${hi.year}]] stieg die Schneegrenze auf ${fmt(x.ela_m)} m, so hoch wie nie.${tailDe}`,
      `In [[${hi.year}|${hi.year}]] the snow line rose to ${fmt(x.ela_m)} m, higher than ever.${tailEn}`), { focus: [hi.year, ...(ab ? [Number(ab)] : [])] });
  }

  // ---------- 7 Die Zunge
  {
    const Lg = S.length, y0 = Number(Lg.first_from.slice(0, 4));
    const cum = Math.abs(Lg.cum_m);
    const dist = cum >= 1000 ? [`${fmt(cum / 1000, 1)} Kilometer`, `${fmt(cum / 1000, 1)} kilometres`] : [`${fmt(cum)} Meter`, `${fmt(cum)} metres`];
    const adv = Lg.biggest_advance;
    let advDe = '', advEn = '';
    if (adv.dL_m > 0) {
      advDe = Lg.advances === 1 ? ` Nur einmal stiess sie vor: [[${adv.year}|${adv.year}]], um ${fmt(adv.dL_m, adv.dL_m % 1 ? 1 : 0)} m.` : ` ${Lg.advances}-mal stiess sie vor, am weitesten [[${adv.year}|${adv.year}]] um ${fmt(adv.dL_m, adv.dL_m % 1 ? 1 : 0)} m.`;
      advEn = Lg.advances === 1 ? ` Only once did it advance: [[${adv.year}|${adv.year}]], by ${fmt(adv.dL_m, adv.dL_m % 1 ? 1 : 0)} m.` : ` It advanced ${Lg.advances} times, furthest in [[${adv.year}|${adv.year}]] by ${fmt(adv.dL_m, adv.dL_m % 1 ? 1 : 0)} m.`;
    }
    const endDe = Lg.last_year < 2000 ? ` Seit [[${Lg.last_year}|${Lg.last_year}]] wird sie nicht mehr gemessen.` : '';
    const endEn = Lg.last_year < 2000 ? ` It has not been measured since [[${Lg.last_year}|${Lg.last_year}]].` : '';
    add('length', both(`${dist[0]} zurück`, `${dist[1]} back`), both(
      `Seit [[${Lg.first_year}|${y0}]] ist die Zunge des ${nm} ${dist[0]} kürzer geworden.${advDe}${endDe}`,
      `Since [[${Lg.first_year}|${y0}]] the tongue of the ${nm} has become ${dist[1]} shorter.${advEn}${endEn}`));
  }

  // ---------- 8 Gleiche Sommer
  {
    const C = G.compare, o = NAME[C.other];
    const more = Math.abs(C.sum_m.a) > Math.abs(C.sum_m.b);
    const lpH = hs.compare.find((h) => h.kind === 'cmplastplus');
    const recH = hs.compare.find((h) => h.kind === 'cmprecord');
    let tDe = '', tEn = '';
    if (recH) { tDe = ` [[${recH.id}|${recH.year}]] war für beide das schlimmste Jahr.`; tEn = ` [[${recH.id}|${recH.year}]] was the worst year for both.`; }
    else if (lpH) { tDe = ` Das letzte Plus hatte der ${NAME[lpH.who]} [[${lpH.id}|${lpH.year}]].`; tEn = ` The ${NAME[lpH.who]} had the last gain in [[${lpH.id}|${lpH.year}]].`; }
    add('compare', both('Gleiche Sommer, anderer Gletscher', 'Same summers, a different glacier'), both(
      `Von ${C.from} bis ${C.to} wurden der ${nm} und der ${o} gleichzeitig gemessen. Pro Quadratmeter verlor ${more ? `der ${nm}` : `der ${o}`} mehr: ${signed(more ? C.sum_m.a : C.sum_m.b, 1)} gegen ${signed(more ? C.sum_m.b : C.sum_m.a, 1)} m.${tDe}`,
      `From ${C.from} to ${C.to} the ${nm} and the ${o} were measured at the same time. Per square metre ${more ? `the ${nm}` : `the ${o}`} lost more: ${signed(more ? C.sum_m.a : C.sum_m.b, 1)} against ${signed(more ? C.sum_m.b : C.sum_m.a, 1)} m.${tEn}`));
  }

  // ---------- 9 Was bleibt
  if (slug === 'aletsch') {
    const v = data.scenarios.werte;
    add('future', both('Was bis 2100 bleibt', 'What remains by 2100'), both(
      `Das ist keine Messung, sondern eine Modellrechnung. Selbst wenn die [[paris|Pariser Ziele]] eingehalten werden, verliert der Aletsch bis 2100 rund ${v.paris} Prozent seines Eises.`,
      `This is not a measurement but a model calculation. Even if the [[paris|Paris targets]] are met, the Aletsch loses about ${v.paris} per cent of its ice by 2100.`), { sc: 'paris' });
    add('future', both('Wie viel bleibt, ist offen', 'How much remains is open'), both(
      `Mit [[high|sehr hohen Emissionen]] blieben nur kleine Reste in den höchsten Lagen. Und selbst mit dem [[now|Klima von 2008 bis 2018]] ginge die Hälfte verloren.`,
      `With [[high|very high emissions]] only small remnants would be left at the highest points. And even with the [[now|climate of 2008 to 2018]] half would be lost.`), { sc: 'high' });
  } else {
    const pts = G.area_points, p0 = pts[0], p1 = pts[pts.length - 1];
    const pct = Math.round(100 * (1 - p1.area_km2 / p0.area_km2));
    add('future', both('Was bleibt', 'What remains'), both(
      `Gemessen, nicht gerechnet: [[${p0.year}|${p0.year}]] war der ${nm} ${km2(p0.area_km2)} km² gross, [[${p1.year}|${p1.year}]] noch ${km2(p1.area_km2)} km². Das sind ${pct} Prozent weniger, und im Mittel ist er ${fmt(Math.abs(p1.dh_mean_m), 1)} m dünner geworden.`,
      `Measured, not modelled: in [[${p0.year}|${p0.year}]] the ${nm} covered ${km2(p0.area_km2)} km², in [[${p1.year}|${p1.year}]] only ${km2(p1.area_km2)} km². That is ${pct} per cent less, and on average it has become ${fmt(Math.abs(p1.dh_mean_m), 1)} m thinner.`));
  }

  // Kapitelindex pro Abschnitt
  for (const s of steps) s.chapter = CHAPTERS.findIndex((c) => c.view === s.view);
  return steps;
}

/** '[[id|Text]]' → Teile: { text } oder { id, text } */
export function parseFacts(str) {
  const out = [];
  const re = /\[\[([^|\]]+)\|([^\]]+)\]\]/g;
  let last = 0, mt;
  while ((mt = re.exec(str))) {
    if (mt.index > last) out.push({ text: str.slice(last, mt.index) });
    out.push({ id: mt[1], text: mt[2] });
    last = re.lastIndex;
  }
  if (last < str.length) out.push({ text: str.slice(last) });
  return out;
}

