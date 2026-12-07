// Detailebene: Für jeden Hotspot baut dieses Modul den Inhalt des Panels, direkt aus den Messdaten
// (ohne KI, sofort da). Aufbau wie die weissen Boxen in V4:
//
//   { pick,      gewähltes Jahr (oder Wert) als eigenes Label
//     title,     Überschrift in wenigen Worten
//     slug,      wer spricht (ein Farbmarker)
//     text,      der Gletscher in der Ich-Form, zwei bis vier Sätze
//     figures,   bis drei Kennzahlen [{ label, value }]
//     why,       «Warum?» mit Balken: waterfall | bars | compare
//     bg, ask }  Hintergrund-ID (zweite Lesetiefe) und «Mehr fragen» (KI)

import { L } from './i18n.js';
import { fmt, signed, fmtDate } from './util.js';
import { NAME, FULLNAME, COLOR, WIN, bgFor, layer, SLUGS } from './data.js';
import { SSP, DUST_SOURCE } from './config.js';
import { fate } from './charts/future.js';

const abs = Math.abs;
const km2 = (v) => `${fmt(v, v < 1 ? 3 : 1)} km²`;
const mmS = (v) => `${signed(v)} mm`;
const m = (v) => `${fmt(v)} m`;
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const ordinalDe = (n) => `${n}.`;
const ordinalEn = (n) => `${n}${n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th'}`;

// =====================================================================================
// Kurzlabel für Hotspot-Knöpfe und die Überschrift im Panel
// =====================================================================================
export function tag(data, slug, view, hs) {
  const y = hs.year;
  const G = data[slug];
  switch (hs.kind) {
    case 'area': return `${NAME[hs.slug]}, ${roleOf(hs.slug)}`;
    case 'first': return L(`${y}: Messbeginn`, `${y}: first year`);
    case 'best': return G.mbByYear.get(y).annual_mm > 0 ? L(`${y}: bestes Jahr`, `${y}: best year`) : L(`${y}: bestes Jahr, trotzdem Minus`, `${y}: best year, still a loss`);
    case 'lastplus': return L(`${y}: letztes Plus`, `${y}: last gain`);
    case 'plus': return hs.rank === 1 ? L(`${y}: grösstes Plus`, `${y}: biggest gain`) : L(`${y}: ${hs.rank}. grösstes Plus`, `${y}: ${ordinalEn(hs.rank)} biggest gain`);
    case 'last': return L(`${y}: letztes Messjahr`, `${y}: last measured year`);
    // V14: eigene Titel aus den Daten statt dreimal «neuer Rekord» (lossTag)
    case 'worst': case 'record': case 'y2003': return lossTag(G, hs);
    case 'drywinter': return L(`${y}: wenigster Schnee`, `${y}: least snow`);
    case 'mildsummer': return L(`${y}: mildester Sommer`, `${y}: mildest summer`);
    case 'snowwinter': return L(`${y}: meister Schnee`, `${y}: most snow`);
    case 'hotsummer': return L(`${y}: meiste Schmelze`, `${y}: most melt`);
    case 'pause': return L(`${G.summary.pause.from} bis ${y}: Pause`, `${G.summary.pause.from} to ${y}: a pause`);
    case 'half': return L(`${y}: halber Verlust`, `${y}: half the loss`);
    case 'step': return L(`${y}: grösster Schritt`, `${y}: biggest step`);
    case 'total': return L(`${y}: Stand heute`, `${y}: where it stands`);
    case 'start': return L(`${y}: erste Wägung`, `${y}: first weighing`);
    case 'elalow': return L(`${y}: tiefste Schneegrenze`, `${y}: lowest snow line`);
    case 'elahigh': return L(`${y}: höchste Schneegrenze`, `${y}: highest snow line`);
    case 'ela2': return L(`${y}: zweithöchste Schneegrenze`, `${y}: second-highest snow line`);
    case 'abovetop': return L(`${y}: über dem höchsten Punkt`, `${y}: above the highest point`);
    case 'elacmp': return L(`${NAME[hs.other]}: kein Oben mehr`, `${NAME[hs.other]}: no top left`);
    case 'lenfirst': return L(`${y}: erste Messung`, `${y}: first measurement`);
    case 'lenmax': return G.summary.length.biggest_retreat.year === y ? L(`${y}: grösster Rückzug`, `${y}: biggest retreat`) : L(`${y}: grosser Rückzug`, `${y}: big retreat`);
    case 'lenadv': return L(`${y}: Vorstoss`, `${y}: advance`);
    case 'lenlast': return L(`${y}: letzte Messung`, `${y}: latest measurement`);
    case 'cmpbetter': return L(`${y}: ${NAME[G.compare.other]} verlor mehr`, `${y}: ${NAME[G.compare.other]} lost more`);
    case 'cmpworse': return L(`${y}: ${NAME[slug]} verlor mehr`, `${y}: ${NAME[slug]} lost more`);
    case 'cmplastplus': return L(`${y}: letztes Plus von ${NAME[hs.who]}`, `${y}: last gain for ${NAME[hs.who]}`);
    case 'cmprecord': return L(`${y}: Rekord für beide`, `${y}: a record for both`);
    case 'cmpworst': return L(`${y}: schlimmstes gemeinsames Jahr`, `${y}: worst shared year`);
    case 'cmplast': return L(`${y}: letztes gemeinsames Jahr`, `${y}: last shared year`);
    case 'areafirst': return L(`${y}: erste Vermessung`, `${y}: first survey`);
    case 'area2000': return L(`${y}: um die Jahrtausendwende`, `${y}: around the turn of the millennium`);
    case 'areafast': return L(`${y}: schnellster Schwund`, `${y}: fastest shrinking`);
    case 'arealast': return L(`${y}: letzte Vermessung`, `${y}: latest survey`);
    case 'scenario': return SCEN_NAME[hs.id]();
    case 'ssp': { const s = SSP.find((q) => q.key === hs.id); return `${L(s.name, s.nameEn)} (${s.ipcc}): ${fate(data.szenarien.gletscher[slug].szenarien[hs.id])}`; }
    default: return String(y ?? hs.id);
  }
}
/**
 * V14: Titel eines Verlust-Jahrs aus den Messdaten: «Ursache, Einordnung», z. B. «1921: Kaum Schnee, Rekord für 96 Jahre».
 * Ursache: Winter unter den 5 schneeärmsten Jahren («kaum Schnee»), Sommer unter den 5 stärksten Schmelzen
 * («starke Schmelze», die stärkste der Reihe: «stärkste Schmelze»), mehr Schnee als im Mittel trotzdem («trotz viel Schnee»).
 * 2003 heisst Hitzesommer, 2022 kommt der Saharastaub dazu (UZH, DUST_SOURCE). Sonst das grössere der zwei Defizite.
 * Einordnung: grösster Verlust, Rekord für N Jahre (bis er gebrochen wurde) oder Rang.
 */
function lossTag(G, hs) {
  const y = hs.year, x = G.mbByYear.get(y), S = G.summary, s = G.stats, n = s.n;
  const rank = G.rank.get(y), wR = G.winterRank.get(y), mR = G.summerRank.get(y);
  const dW = x.winter_mm - s.wMean, dS = x.summer_mm - s.sMean;
  const de = [], en = [];
  if (y === 2022 && rank === 1) { de.push('Saharastaub'); en.push('Saharan dust'); }
  if (y === 2003) { de.push('Hitzesommer'); en.push('heatwave summer'); }
  if (wR <= 5) { de.push('kaum Schnee'); en.push('hardly any snow'); }
  if (y !== 2003 && mR === 1) { de.push('stärkste Schmelze'); en.push('strongest melt'); }
  else if (y !== 2003 && mR <= 5) { de.push('starke Schmelze'); en.push('heavy melt'); }
  if (!de.length) {
    if (dW < dS) { de.push('wenig Schnee'); en.push('little snow'); } else { de.push('viel Schmelze'); en.push('lots of melt'); }
  }
  const join = (a, and) => (a.length > 1 ? `${a.slice(0, -1).join(', ')} ${and} ${a[a.length - 1]}` : a[0]);
  let cDe = join(de, 'und'), cEn = join(en, 'and');
  if (dW > 0 && wR > 5) { cDe += ' trotz viel Schnee'; cEn += ' despite lots of snow'; }
  cDe = cDe.charAt(0).toUpperCase() + cDe.slice(1);
  cEn = cEn.charAt(0).toUpperCase() + cEn.slice(1);
  const rec = S.records.find((r) => r.year === y);
  let rDe, rEn;
  if (rank === 1) { rDe = 'grösster Verlust'; rEn = 'biggest loss'; }
  else if (rec && rec.held_until) { rDe = `Rekord für ${rec.held_years} Jahre`; rEn = `a record for ${rec.held_years} years`; }
  else { rDe = `${rank}. grösster Verlust`; rEn = `${ordinalEn(rank)} biggest loss`; }
  return L(`${y}: ${cDe}, ${rDe}`, `${y}: ${cEn}, ${rEn}`);
}

const roleOf = (s) => ({ aletsch: L('der Archivar', 'the archivist'), silvretta: L('der Wetterfrosch', 'the weather frog'), clariden: L('der Zähe', 'the tough one'), pizol: L('der Geist', 'the ghost') })[s];
const SCEN_NAME = {
  paris: () => L('Pariser Ziele (RCP2.6)', 'Paris targets (RCP2.6)'),
  mid: () => L('Mittlere Emissionen (RCP4.5)', 'Medium emissions (RCP4.5)'),
  high: () => L('Sehr hohe Emissionen (RCP8.5)', 'Very high emissions (RCP8.5)'),
  now: () => L('Klima wie 2008 bis 2018', 'Climate as in 2008 to 2018'),
};

// =====================================================================================
// Inhalt des Panels
// =====================================================================================
/** V8: Saharastaub 2022 (UZH Geographisches Institut, 28.09.2022), als Zusatzblock im Panel bei jedem Punkt 2022 */
export function dustNote() {
  return {
    kind: 'dust',
    title: L('Saharastaub im Frühling 2022', 'Saharan dust in spring 2022'),
    text: L(
      'Zwischen März und Mai wehte viel Saharastaub in die Alpen und legte sich auf meinen Schnee. Er färbte ihn gelb-braun, so warf er weniger Sonnenlicht zurück und schmolz schneller. Dazu kamen ein schneearmer Winter und Hitzewellen ab Mai. Die Schweizer Gletscher verloren 2022 über 6 % ihres Volumens, so viel wie nie seit Messbeginn.',
      'Between March and May a lot of Saharan dust blew into the Alps and settled on my snow. It turned it yellow-brown, so it reflected less sunlight and melted faster. On top came a winter with little snow and heatwaves from May. Swiss glaciers lost more than 6 % of their volume in 2022, more than ever since measurements began.',
    ),
    source: { label: L(DUST_SOURCE.label, DUST_SOURCE.labelEn), url: DUST_SOURCE.url },
  };
}

/** V9: Saharastaub kurz, für den Kurzbeschrieb in der Info-Spalte */
export function dustShort() {
  return {
    text: L(
      'Im Frühling lag dazu Saharastaub auf meinem Schnee. Er färbte ihn gelb-braun, so schluckte ich mehr Sonne und schmolz schneller.',
      'On top of that, Saharan dust lay on my snow in spring. It turned it yellow-brown, so I absorbed more sun and melted faster.',
    ),
    source: { label: L('UZH Geographisches Institut, 28.09.2022', 'UZH Department of Geography, 28 Sep 2022'), url: DUST_SOURCE.url },
  };
}

export function detail(data, slug, view, hs) {
  const out = detailOf(data, slug, view, hs);
  if (hs.year === 2022 && !out.extra) out.extra = dustNote();
  return out;
}

function detailOf(data, slug, view, hs) {
  const base = { pick: hs.year != null ? String(hs.year) : null, title: stripYear(tag(data, slug, view, hs), hs.year), slug, figures: [], why: null, bg: null, ask: null };
  const G = data[slug];
  switch (hs.kind) {
    case 'area': return { ...base, ...areaIntro(data, hs.slug) };
    case 'pause': case 'half': case 'total': case 'start': return { ...base, ...cumDetail(data, slug, hs) };
    case 'elalow': case 'elahigh': case 'ela2': case 'abovetop': case 'elacmp': return { ...base, ...elaDetail(data, slug, hs) };
    case 'lenfirst': case 'lenmax': case 'lenadv': case 'lenlast': return { ...base, ...lenDetail(data, slug, hs) };
    case 'cmpbetter': case 'cmpworse': case 'cmplastplus': case 'cmprecord': case 'cmpworst': case 'cmplast': return { ...base, ...cmpDetail(data, slug, hs) };
    case 'areafirst': case 'area2000': case 'areafast': case 'arealast': return { ...base, ...areaDetail(data, slug, hs) };
    case 'scenario': return { ...base, pick: null, ...scenarioDetail(data, hs) };
    case 'ssp': return { ...base, pick: null, ...sspDetail(data, slug, hs) };
    default: return { ...base, ...mbDetail(data, slug, hs, G) };
  }
}
const stripYear = (t, y) => (y != null ? cap(t.replace(new RegExp(`^${y}: `), '')) : t);

// ---------- Vorstellung (Kapitel «Vier Gletscher»)
function areaIntro(data, s) {
  const G = data[s], S = G.summary, V = S.volume, lenL = S.length;
  const inv = S.inventory;
  const gaps = S.gaps.length ? L(` (${S.gaps.join(' und ')} fehlen)`, ` (${S.gaps.join(' and ')} missing)`) : '';
  let text = L(`Ich bin der ${FULLNAME[s]()}, Kanton ${G.canton}. ${km2(inv.area_km2)} (${inv.area_year}), von ${m(S.h_range.h_min_m)} bis ${m(S.h_range.h_max_m)} über Meer. Meine Massenbilanz wird seit ${S.first} gemessen${S.last < 2025 ? ` bis ${S.last}` : ''}${gaps}.`,
    `I am the ${FULLNAME[s]()}, canton of ${G.canton}. ${km2(inv.area_km2)} (${inv.area_year}), from ${m(S.h_range.h_min_m)} to ${m(S.h_range.h_max_m)} above sea level. My mass balance has been measured since ${S.first}${S.last < 2025 ? ` until ${S.last}` : ''}${gaps}.`);
  if (s === 'aletsch') {
    const others = SLUGS.filter((x) => x !== 'aletsch').reduce((a, x) => a + data[x].summary.inventory.area_km2, 0);
    text += L(` Ich bin rund ${fmt(inv.area_km2 / others)}-mal so gross wie die drei anderen zusammen. Und langsam: Meine Zunge ging in ${lenL.obs - lenL.advances} von ${lenL.obs} Messungen zurück.`,
      ` I am about ${fmt(inv.area_km2 / others)} times as large as the other three together. And slow: my tongue retreated in ${lenL.obs - lenL.advances} of ${lenL.obs} measurements.`);
  } else if (s === 'silvretta') {
    // Wetterfrosch: grösste Spanne zwischen bestem und schlimmstem Jahr, grösster Einzelverlust der vier
    const span = (x) => data[x].summary.best[0].annual_mm - data[x].summary.worst[0].annual_mm;
    const top = [...SLUGS].sort((a, b) => span(b) - span(a))[0];
    const deep = [...SLUGS].sort((a, b) => data[a].summary.worst[0].annual_mm - data[b].summary.worst[0].annual_mm)[0];
    const b0 = S.best[0], w0 = S.worst[0];
    text += L(` Ich bin der Wetterfrosch: Zwischen meinem besten Jahr (${b0.year}, ${mmS(b0.annual_mm)}) und meinem schlimmsten (${w0.year}, ${mmS(w0.annual_mm)}) liegen ${fmt(span(s))} mm${top === s ? ', mehr als bei jedem von uns vieren' : ''}.${deep === s ? ` ${w0.year} verlor ich so viel wie keiner von uns in einem Jahr.` : ''}`,
      ` I am the weather frog: between my best year (${b0.year}, ${mmS(b0.annual_mm)}) and my worst (${w0.year}, ${mmS(w0.annual_mm)}) lie ${fmt(span(s))} mm${top === s ? ', more than for any of the four of us' : ''}.${deep === s ? ` In ${w0.year} I lost more than any of us ever did in one year.` : ''}`);
  } else if (s === 'clariden') {
    const most = Math.max(...SLUGS.map((x) => data[x].summary.positive_years.length));
    const above = [...G.massbalance].reverse().find((x) => x.cumulative_m_we > 0);
    text += L(` Man nennt mich den Zähen: ${S.positive_years.length} Jahre mit Zuwachs${S.positive_years.length === most ? ', so viele wie keiner von uns vieren' : ''}, das letzte ${S.last_positive_year}. Bis ${above.year} lag ich in der Summe sogar über meinem Stand von ${S.first - 1}.`,
      ` They call me the tough one: ${S.positive_years.length} years with a gain${S.positive_years.length === most ? ', more than any of the four of us' : ''}, the last in ${S.last_positive_year}. Until ${above.year} my running total was even above my level of ${S.first - 1}.`);
  } else {
    text += L(` Ich bin der Geist: Laut einer Fachpublikation gelte ich seit 2022 als erloschen; das steht nicht in den Messdaten. In keinem meiner ${S.n} Messjahre habe ich zugelegt.`,
      ` I am the ghost: according to a scientific publication I have counted as extinct since 2022; that is not in the measurements. I did not gain in any of my ${S.n} measured years.`);
  }
  return {
    pick: null, title: `${NAME[s]}, ${roleOf(s)}`, slug: s, text,
    figures: [
      { label: L(`Fläche ${inv.area_year}`, `Area ${inv.area_year}`), value: km2(inv.area_km2) },
      { label: L('Messjahre Massenbilanz', 'Years of mass balance'), value: fmt(S.n) },
      { label: L('Zunge gemessen', 'Tongue measured'), value: `${lenL.first_year} ${L('bis', 'to')} ${lenL.last_year}` },
    ],
    why: {
      kind: 'bars', verdict: L(`Seit ${V.from.slice(0, 4)} ist meine Fläche um ${fmt(abs(V.area_change_pct))} Prozent kleiner geworden.`, `Since ${V.from.slice(0, 4)} my area has shrunk by ${fmt(abs(V.area_change_pct))} per cent.`),
      rows: [
        { label: L(`Fläche ${V.from.slice(0, 4)} (erste Vermessung)`, `Area ${V.from.slice(0, 4)} (first survey)`), value: V.area_start_km2, text: km2(V.area_start_km2), color: 'var(--rule-2)' },
        { label: L(`Fläche ${V.to.slice(0, 4)}`, `Area ${V.to.slice(0, 4)}`), value: V.area_end_km2, text: km2(V.area_end_km2), color: COLOR[s] },
      ],
    },
    bg: null,
    ask: { point: null, q: L('Wer bist du?', 'Who are you?'), to: s },
  };
}

// ---------- Ein Jahr der Massenbilanz (Raster, Balken, Winter/Sommer, Schritt in der Summe)
function mbDetail(data, slug, hs, G) {
  const y = hs.year, x = G.mbByYear.get(y), S = G.summary, n = S.n;
  const a = x.annual_mm, rank = G.rank.get(y);
  let lead;
  switch (hs.kind) {
    case 'first': lead = L(`${y} beginnt meine Messreihe.`, `${y} is where my record begins.`); break;
    case 'best': lead = a > 0 ? L(`${y} war mein bestes Jahr.`, `${y} was my best year.`) : L(`${y} war mein bestes Jahr, und trotzdem ein Verlust.`, `${y} was my best year, and still a loss.`); break;
    case 'lastplus': lead = L(`${y} habe ich zum letzten Mal zugelegt. Seither ist jedes Jahr negativ, ${S.negative_streak_years} Jahre in Folge.`, `${y} was the last time I gained. Every year since has been negative, ${S.negative_streak_years} in a row.`); break;
    case 'last': lead = L(`${y} ist mein letztes Messjahr. Danach wurde ich nicht mehr gewogen.`, `${y} is my last measured year. After that I was no longer weighed.`); break;
    case 'record': {
      const r = S.records.find((q) => q.year === y);
      lead = L(`${y} habe ich meinen eigenen Rekord gebrochen: ${mmS(a)}, mehr Verlust als ${r.previous_year ?? S.first} (${mmS(r.previous)}).`, `In ${y} I broke my own record: ${mmS(a)}, a bigger loss than ${r.previous_year ?? S.first} (${mmS(r.previous)}).`);
      lead += r.held_until ? L(` Der Rekord hielt ${r.held_years} Jahre, bis ${r.held_until}.`, ` The record stood for ${r.held_years} years, until ${r.held_until}.`) : L(' Er gilt bis heute.', ' It still stands.');
      break;
    }
    case 'y2003': lead = L(`2003 war der Hitzesommer. Bei mir schmolzen ${fmt(abs(x.summer_mm))} mm, Rang ${G.summerRank.get(y)} von ${n} beim Sommer.`, `2003 was the heatwave summer. ${fmt(abs(x.summer_mm))} mm of me melted, rank ${G.summerRank.get(y)} of ${n} for summers.`); break;
    case 'drywinter': lead = L(`${y} kam so wenig Schnee wie in keinem anderen Jahr: ${fmt(x.winter_mm)} mm.`, `In ${y} I received less snow than in any other year: ${fmt(x.winter_mm)} mm.`); break;
    case 'mildsummer': lead = L(`${y} schmolz im Sommer so wenig wie nie: ${fmt(abs(x.summer_mm))} mm.`, `In ${y} summer melted less than ever: ${fmt(abs(x.summer_mm))} mm.`); break;
    case 'snowwinter': lead = L(`${y} brachte so viel Schnee wie kein anderes Jahr: ${fmt(x.winter_mm)} mm. Der Sommer nahm trotzdem ${fmt(abs(x.summer_mm))} mm.`, `${y} brought more snow than any other year: ${fmt(x.winter_mm)} mm. Summer still took ${fmt(abs(x.summer_mm))} mm.`); break;
    case 'hotsummer': lead = L(`${y} schmolz im Sommer so viel wie nie: ${fmt(abs(x.summer_mm))} mm.`, `In ${y} summer melted more than ever: ${fmt(abs(x.summer_mm))} mm.`); break;
    case 'step': lead = L(`${y} war der grösste Schritt nach unten in meiner Summe.`, `${y} was the biggest step down in my running total.`); break;
    case 'plus': lead = plusWhy(G, x, hs.rank); break;
    default: lead = '';
  }
  // Steht der Jahreswert schon im ersten Satz, nur noch die Wasserschicht nennen
  const named = hs.kind === 'record';
  let body = a > 0
    ? L(`Am Ende stand ein Plus von ${fmt(a)} mm: Über meine ganze Fläche kam eine Wasserschicht von ${layer(a)} dazu.`, `It ended with a gain of ${fmt(a)} mm: a layer of water ${layer(a)} deep was added across my whole surface.`)
    : named
      ? L(`Über meine ganze Fläche fehlte danach eine Wasserschicht von ${layer(abs(a))}.`, `Afterwards a layer of water ${layer(abs(a))} deep was missing across my whole surface.`)
      : L(`Am Ende fehlten ${fmt(abs(a))} mm, eine Wasserschicht von ${layer(abs(a))} über meine ganze Fläche.`, `In the end ${fmt(abs(a))} mm were missing, a layer of water ${layer(abs(a))} deep across my whole surface.`);
  if (rank <= 5 && a < 0 && hs.kind !== 'record') body += L(` Unter meinen ${n} Messjahren ist das Rang ${rank}, gezählt ab dem grössten Verlust.`, ` Among my ${n} measured years that is rank ${rank}, counting from the biggest loss.`);
  const above = x.ela_m > x.h_max_m;
  body += above
    ? L(` Die Schneegrenze lag auf ${m(x.ela_m)}, über meinem höchsten Punkt: kein Schnee vom Winter blieb liegen.`, ` The snow line was at ${m(x.ela_m)}, above my highest point: no winter snow survived.`)
    : L(` Die Schneegrenze lag auf ${m(x.ela_m)}; auf ${fmt(x.aar_pct)} Prozent meiner Fläche blieb Schnee vom Winter liegen.`, ` The snow line was at ${m(x.ela_m)}; winter snow survived on ${fmt(x.aar_pct)} per cent of my surface.`);
  return {
    text: `${lead} ${body}`.trim(),
    figures: [
      { label: L(`Jahr ${y}`, `Year ${y}`), value: mmS(a) },
      { label: L('Winter', 'Winter'), value: mmS(x.winter_mm) },
      { label: L('Sommer', 'Summer'), value: mmS(x.summer_mm) },
    ],
    why: waterfall(G, x),
    bg: bgFor(slug, y),
    ask: { point: { glacier: slug, series: 'massenbilanz', year: y }, q: L(`Was war ${y} los?`, `What happened in ${y}?`), to: slug },
  };
}

/**
 * V13: Warum ein Plus-Jahr? Nur aus den Messwerten: Schnee im Winter und Schmelze im Sommer, verglichen mit dem
 * Mittel der ganzen Reihe, dazu der Rang. Ein Plus braucht beides oder sehr viel von einem.
 */
function plusWhy(G, x, rank) {
  const s = G.stats, n = s.n, y = x.year;
  const dW = x.winter_mm - s.wMean, dS = x.summer_mm - s.sMean;           // dS > 0: weniger Schmelze als im Mittel
  const wR = n + 1 - G.winterRank.get(y), sR = n + 1 - G.summerRank.get(y);  // 1 = meister Schnee / wenigste Schmelze
  const best = [L('bestes', 'best'), L('zweitbestes', 'second-best'), L('drittbestes', 'third-best')][rank - 1];
  let t = L(`${y} war mein ${best} Jahr seit ${s.first}.`, `${y} was my ${best} year since ${s.first}.`);
  const snow = L(`Im Winter fielen ${fmt(x.winter_mm)} mm Schnee, ${fmt(abs(dW))} mm ${dW >= 0 ? 'mehr' : 'weniger'} als im Mittel (Rang ${wR} von ${n} Wintern).`,
    `In winter ${fmt(x.winter_mm)} mm of snow fell, ${fmt(abs(dW))} mm ${dW >= 0 ? 'more' : 'less'} than average (rank ${wR} of ${n} winters).`);
  const melt = L(`Im Sommer schmolzen nur ${fmt(abs(x.summer_mm))} mm, ${fmt(abs(dS))} mm ${dS >= 0 ? 'weniger' : 'mehr'} als im Mittel (Rang ${sR} von ${n}, gezählt ab der geringsten Schmelze).`,
    `In summer only ${fmt(abs(x.summer_mm))} mm melted, ${fmt(abs(dS))} mm ${dS >= 0 ? 'less' : 'more'} than average (rank ${sR} of ${n}, counting from the least melt).`);
  if (dW > 0 && dS > 0) t += L(` Warum? Zwei Dinge kamen zusammen. ${snow} ${melt}`, ` Why? Two things came together. ${snow} ${melt}`);
  else if (dS > 0) t += L(` Warum? Vor allem ein kühler Sommer. ${melt} ${snow}`, ` Why? Above all, a cool summer. ${melt} ${snow}`);
  else t += L(` Warum? Vor allem viel Schnee. ${snow} ${melt}`, ` Why? Above all, lots of snow. ${snow} ${melt}`);
  t += L(' So blieb mehr Schnee liegen, als wegschmolz.', ' So more snow stayed than melted away.');
  return t;
}

/** «Warum?» als Wasserfall: Jahr = Mittel + Abweichung Winter + Abweichung Sommer (exakt bis auf Rundung des Mittels). */
export function waterfall(G, x) {
  const s = G.stats;
  const dW = x.winter_mm - s.wMean, dS = x.summer_mm - s.sMean;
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
    verdict = dW > 0 ? L('Mehr Schnee als im Mittel, aber der Sommer schmolz noch mehr weg.', 'More snow than average, but summer melted even more.') : L('Vor allem der Sommer.', 'Above all, the summer.');
  } else verdict = L('Vor allem fehlte Schnee.', 'Above all, snow was missing.');
  const ref = `${s.first} ${L('bis', 'to')} ${s.last}`;
  return {
    kind: 'waterfall', slug: G.slug, verdict,
    rows: [
      { label: L(`Durchschnittsjahr (${ref})`, `Average year (${ref})`), value: s.aMean, kind: 'base' },
      { label: dW < 0 ? L('Winter: weniger Schnee als im Mittel', 'Winter: less snow than average') : L('Winter: mehr Schnee als im Mittel', 'Winter: more snow than average'), value: dW, kind: 'winter' },
      { label: dS < 0 ? L('Sommer: mehr Schmelze als im Mittel', 'Summer: more melt than average') : L('Sommer: weniger Schmelze als im Mittel', 'Summer: less melt than average'), value: dS, kind: 'summer' },
      { label: `= ${x.year}`, value: x.annual_mm, kind: 'total' },
    ],
  };
}

// ---------- Summe
function cumDetail(data, slug, hs) {
  const G = data[slug], S = G.summary, y = hs.year, x = G.mbByYear.get(y);
  const per = S.periods;
  const rows = per.map((p) => ({ label: L(`Mittel pro Jahr, ${p.from} bis ${p.to}`, `Mean per year, ${p.from} to ${p.to}`), value: p.annual_mm, text: mmS(p.annual_mm), color: COLOR[slug] }));
  let text, figures, verdict;
  const gapNote = S.gaps.length ? L(` Die Jahre ${S.gaps.join(' und ')} fehlen in der Summe.`, ` The years ${S.gaps.join(' and ')} are missing from the total.`) : '';
  if (hs.kind === 'pause') {
    const pz = S.pause;
    const after = G.massbalance.filter((d) => d.year > pz.to);
    const afterMean = after.reduce((a, d) => a + d.annual_mm, 0) / after.length;
    text = L(`Von ${pz.from} bis ${pz.to} habe ich in Summe sogar zugelegt: ${signed(pz.sum_mm / 1000, 1)} m Wasser.`, `From ${pz.from} to ${pz.to} I actually gained in total: ${signed(pz.sum_mm / 1000, 1)} m of water.`);
    if (pz.cum_end_m > 0) text += L(` Damit lag ich ${fmt(pz.cum_end_m, 1)} m über meinem Stand von ${S.first - 1}.`, ` That put me ${fmt(pz.cum_end_m, 1)} m above my level of ${S.first - 1}.`);
    text += L(` Danach verlor ich im Mittel ${fmt(abs(afterMean))} mm pro Jahr.`, ` After that I lost ${fmt(abs(afterMean))} mm per year on average.`);
    const before = G.massbalance.filter((d) => d.year < pz.from);
    const beforeMean = before.reduce((a, d) => a + d.annual_mm, 0) / before.length;
    rows.length = 0;
    rows.push(
      { label: L(`Mittel pro Jahr, ${S.first} bis ${pz.from - 1}`, `Mean per year, ${S.first} to ${pz.from - 1}`), value: beforeMean, text: mmS(beforeMean), color: 'var(--rule-2)' },
      { label: L(`Mittel pro Jahr, ${pz.from} bis ${pz.to}`, `Mean per year, ${pz.from} to ${pz.to}`), value: pz.sum_mm / 12, text: mmS(pz.sum_mm / 12), color: WIN[slug] },
      { label: L(`Mittel pro Jahr, ${pz.to + 1} bis ${S.last}`, `Mean per year, ${pz.to + 1} to ${S.last}`), value: afterMean, text: mmS(afterMean), color: COLOR[slug] },
    );
    figures = [
      { label: L(`Summe ${pz.from - 1}`, `Total ${pz.from - 1}`), value: `${signed(pz.cum_before_m, 1)} m` },
      { label: L(`Summe ${pz.to}`, `Total ${pz.to}`), value: `${signed(pz.cum_end_m, 1)} m` },
      { label: L(`Summe ${S.last}`, `Total ${S.last}`), value: `${signed(S.cumulative_m_we, 1)} m` },
    ];
    verdict = L('Die Pause war kurz. Danach ging es schneller abwärts als je zuvor.', 'The pause was short. After it, things went downhill faster than ever.');
  } else if (hs.kind === 'half') {
    const h1 = y - (S.first - 1), h2 = S.last - y;
    text = L(`${y} hatte ich die Hälfte meines heutigen Verlusts erreicht: ${signed(x.cumulative_m_we, 1)} von ${signed(S.cumulative_m_we, 1)} m. Dafür brauchte ich ${h1} Jahre. Für die zweite Hälfte nur ${h2}.${gapNote}`,
      `By ${y} I had reached half of my loss to date: ${signed(x.cumulative_m_we, 1)} of ${signed(S.cumulative_m_we, 1)} m. That took ${h1} years. The second half took only ${h2}.${gapNote}`);
    figures = [{ label: L('Erste Hälfte', 'First half'), value: L(`${h1} Jahre`, `${h1} years`) }, { label: L('Zweite Hälfte', 'Second half'), value: L(`${h2} Jahre`, `${h2} years`) }, { label: L(`Summe ${S.last}`, `Total ${S.last}`), value: `${signed(S.cumulative_m_we, 1)} m` }];
    verdict = L('Gleich viel Verlust in viel kürzerer Zeit: Das Tempo hat sich vervielfacht.', 'The same loss in a much shorter time: the pace has multiplied.');
    rows.length = 0;
    rows.push({ label: L(`Erste Hälfte: ${S.first} bis ${y}`, `First half: ${S.first} to ${y}`), value: h1, text: L(`${h1} Jahre`, `${h1} years`), color: 'var(--rule-2)' });
    rows.push({ label: L(`Zweite Hälfte: ${y + 1} bis ${S.last}`, `Second half: ${y + 1} to ${S.last}`), value: h2, text: L(`${h2} Jahre`, `${h2} years`), color: COLOR[slug] });
  } else if (hs.kind === 'start') {
    text = L(`${y} wurde ich zum ersten Mal gewogen: ${mmS(x.annual_mm)} im ersten Jahr. Danach ging es jedes Jahr weiter nach unten, bis ${S.last} auf ${signed(S.cumulative_m_we, 1)} m Wasser.`,
      `In ${y} I was weighed for the first time: ${mmS(x.annual_mm)} in the first year. After that it went down every year, to ${signed(S.cumulative_m_we, 1)} m of water by ${S.last}.`);
    figures = [{ label: L('Erstes Jahr', 'First year'), value: mmS(x.annual_mm) }, { label: L(`Summe ${S.last}`, `Total ${S.last}`), value: `${signed(S.cumulative_m_we, 1)} m` }];
    verdict = L(`Im Mittel ${mmS(S.mean.annual_mm)} pro Jahr, ohne ein einziges Plus.`, `On average ${mmS(S.mean.annual_mm)} per year, without a single gain.`);
  } else {
    const ice = abs(S.cumulative_m_we) / 0.9;
    text = L(`Seit ${S.first} habe ich ${fmt(abs(S.cumulative_m_we), 1)} m Wasser verloren, gemittelt über meine Fläche. Als Eis wären das rund ${fmt(ice)} m.${gapNote}`,
      `Since ${S.first} I have lost ${fmt(abs(S.cumulative_m_we), 1)} m of water, averaged over my surface. As ice, that is about ${fmt(ice)} m.${gapNote}`);
    if (G.stats.n < 40) {
      const A = data.aletsch, base = A.mbByYear.get(S.first - 1).cumulative_m_we, av = A.mbByYear.get(S.last).cumulative_m_we - base;
      text += L(` Der Aletsch verlor in denselben Jahren ${fmt(abs(av), 1)} m: pro Quadratmeter etwa gleich viel. Nur habe ich davon viel weniger.`, ` The Aletsch lost ${fmt(abs(av), 1)} m over the same years: about the same per square metre. I just have much less of it.`);
    }
    figures = [{ label: L(`Summe ${S.last}`, `Total ${S.last}`), value: `${signed(S.cumulative_m_we, 1)} m` }, { label: L('als Eis', 'as ice'), value: `${fmt(ice)} m` }, { label: L('Messjahre', 'Measured years'), value: fmt(S.n) }];
    verdict = per.length > 1 ? L(`Heute verliere ich im Mittel ${fmt(abs(per[1].annual_mm / per[0].annual_mm), 1)}-mal so viel pro Jahr wie ${per[0].from} bis ${per[0].to}.`, `Today I lose ${fmt(abs(per[1].annual_mm / per[0].annual_mm), 1)} times as much per year as in ${per[0].from} to ${per[0].to}.`) : L('Jedes Jahr ein Stück, ohne Pause.', 'A piece every year, without a pause.');
  }
  return {
    text, figures, why: { kind: 'bars', verdict, rows },
    bg: hs.kind === 'total' ? bgFor(slug, y) : null,
    ask: { point: { glacier: slug, series: 'massenbilanz', year: y }, q: L(`Wie viel hattest du bis ${y} verloren?`, `How much had you lost by ${y}?`), to: slug },
  };
}

// ---------- Schneegrenze
function elaDetail(data, slug, hs) {
  const G = data[slug], S = G.summary;
  const per = S.periods;
  if (hs.kind === 'elacmp') {
    const O = data[hs.other], n = O.summary.ela_above_top_years.length;
    const text = L(`Meine Schneegrenze lag in keinem meiner ${S.n} Messjahre über meinem höchsten Punkt (${m(S.h_range.h_max_m)}). Oben habe ich noch Platz. Beim ${NAME[hs.other]} schon: in ${n} von ${O.summary.n} Jahren. Dann bleibt kein Schnee vom Winter liegen, und es kann kein neues Eis entstehen.`,
      `My snow line was never above my highest point (${m(S.h_range.h_max_m)}) in any of my ${S.n} measured years. I still have room at the top. Not so the ${NAME[hs.other]}: in ${n} of ${O.summary.n} years. Then no winter snow survives and no new ice can form.`);
    return {
      pick: null, text,
      figures: [{ label: L(`${NAME[slug]}: über dem Gipfel`, `${NAME[slug]}: above the top`), value: L(`0 von ${S.n}`, `0 of ${S.n}`) }, { label: L(`${NAME[hs.other]}: über dem Gipfel`, `${NAME[hs.other]}: above the top`), value: L(`${n} von ${O.summary.n}`, `${n} of ${O.summary.n}`) }],
      why: { kind: 'bars', verdict: L('Ein kleiner Gletscher in tiefer Lage hat kein Oben mehr, wohin die Schneegrenze ausweichen könnte.', 'A small, low glacier has no top left for the snow line to retreat to.'),
        rows: [
          { label: L(`${NAME[slug]}: Mittel Nährgebiet`, `${NAME[slug]}: mean accumulation area`), value: mean(G.massbalance, 'aar_pct'), text: `${fmt(mean(G.massbalance, 'aar_pct'))} %`, color: COLOR[slug] },
          { label: L(`${NAME[hs.other]}: Mittel Nährgebiet`, `${NAME[hs.other]}: mean accumulation area`), value: mean(O.massbalance, 'aar_pct'), text: `${fmt(mean(O.massbalance, 'aar_pct'))} %`, color: COLOR[hs.other] },
        ] },
      bg: null, ask: { point: null, q: L(`Warum hat der ${NAME[hs.other]} kein Oben mehr?`, `Why does the ${NAME[hs.other]} have no top left?`), to: slug },
    };
  }
  const y = hs.year, x = G.mbByYear.get(y), rank = G.elaRank.get(y), above = x.ela_m > x.h_max_m;
  let text;
  if (hs.kind === 'elalow') text = L(`${y} lag meine Schneegrenze so tief wie nie: ${m(x.ela_m)}. Auf ${fmt(x.aar_pct)} Prozent meiner Fläche blieb Schnee vom Winter liegen und konnte zu neuem Eis werden.`, `In ${y} my snow line was lower than ever: ${m(x.ela_m)}. Winter snow survived on ${fmt(x.aar_pct)} per cent of my surface and could turn into new ice.`);
  else if (hs.kind === 'elahigh') text = L(`${y} stieg meine Schneegrenze so hoch wie nie: ${m(x.ela_m)}.`, `In ${y} my snow line rose higher than ever: ${m(x.ela_m)}.`);
  else if (hs.kind === 'ela2') text = L(`${y} lag meine Schneegrenze auf ${m(x.ela_m)}, die zweithöchste meiner Reihe.`, `In ${y} my snow line was at ${m(x.ela_m)}, the second highest in my record.`);
  else {
    const n = S.ela_above_top_years.length, since = S.ela_above_top_years.filter((v) => v >= 2000).length;
    text = L(`${y} lag meine Schneegrenze auf ${m(x.ela_m)}, über meinem höchsten Punkt (${m(x.h_max_m)}). So war es in ${n} von ${S.n} Jahren, ${since} davon seit 2000.`, `In ${y} my snow line was at ${m(x.ela_m)}, above my highest point (${m(x.h_max_m)}). That happened in ${n} of ${S.n} years, ${since} of them since 2000.`);
  }
  if (hs.kind !== 'elalow' && hs.kind !== 'abovetop') text += above
    ? L(` Das ist über meinem höchsten Punkt (${m(x.h_max_m)}): Kein Schnee vom Winter blieb liegen.`, ` That is above my highest point (${m(x.h_max_m)}): no winter snow survived.`)
    : L(` Nur auf ${fmt(x.aar_pct)} Prozent meiner Fläche blieb Schnee vom Winter liegen.`, ` Winter snow survived on only ${fmt(x.aar_pct)} per cent of my surface.`);
  const meanEla = G.stats.elaMean;
  return {
    text,
    figures: [{ label: L('Schneegrenze', 'Snow line'), value: m(x.ela_m) }, { label: L('Nährgebiet', 'Accumulation area'), value: `${fmt(x.aar_pct)} %` }, { label: L('Rang, von oben', 'Rank, from the top'), value: L(`${rank} von ${S.n}`, `${rank} of ${S.n}`) }],
    why: {
      kind: 'bars',
      verdict: per.length > 1
        ? L(`Im Mittel ist die Schneegrenze von ${m(per[0].ela_m)} (${per[0].from} bis ${per[0].to}) auf ${m(per[1].ela_m)} (${per[1].from} bis ${per[1].to}) gestiegen.`, `On average the snow line rose from ${m(per[0].ela_m)} (${per[0].from} to ${per[0].to}) to ${m(per[1].ela_m)} (${per[1].from} to ${per[1].to}).`)
        : L(`Im Mittel lag sie auf ${m(meanEla)}, mein höchster Punkt zuletzt auf ${m(S.h_range.h_max_m)}.`, `On average it was at ${m(meanEla)}; my highest point was lately at ${m(S.h_range.h_max_m)}.`),
      rows: [
        { label: L(`Schneegrenze ${y}`, `Snow line ${y}`), value: x.ela_m - x.h_min_m, text: m(x.ela_m), color: COLOR[slug] },
        { label: L(`Mittel ${S.first} bis ${S.last}`, `Mean ${S.first} to ${S.last}`), value: meanEla - x.h_min_m, text: m(meanEla), color: 'var(--rule-2)' },
        { label: L(`höchster Punkt ${y}`, `highest point ${y}`), value: x.h_max_m - x.h_min_m, text: m(x.h_max_m), color: 'var(--ink)' },
      ],
      note: L(`Balken ab meinem tiefsten Punkt ${y} (${m(x.h_min_m)}).`, `Bars start at my lowest point in ${y} (${m(x.h_min_m)}).`),
    },
    bg: bgFor(slug, y),
    ask: { point: { glacier: slug, series: 'schneegrenze', year: y }, q: L(`Wo lag ${y} deine Schneegrenze?`, `Where was your snow line in ${y}?`), to: slug },
  };
}
const mean = (arr, k) => arr.reduce((a, d) => a + d[k], 0) / arr.length;

// ---------- Länge der Zunge
function lenDetail(data, slug, hs) {
  const G = data[slug], Lg = G.summary.length, o = G.lenByYear.get(hs.year);
  const d = o.dL_m, dTxt = fmt(abs(d), d % 1 ? 1 : 0);
  const period = o.years_covered > 1
    ? L(`Von ${fmtDate(o.from, o.date_exact)} bis ${fmtDate(o.to, o.date_exact)}`, `From ${fmtDate(o.from, o.date_exact)} to ${fmtDate(o.to, o.date_exact)}`)
    : L(`Bis ${fmtDate(o.to, o.date_exact)}`, `Up to ${fmtDate(o.to, o.date_exact)}`);
  const move = d < 0 ? L(`ist meine Zunge ${dTxt} m kürzer geworden`, `my tongue got ${dTxt} m shorter`) : d > 0 ? L(`ist meine Zunge ${dTxt} m vorgestossen`, `my tongue advanced by ${dTxt} m`) : L('hat sich meine Zunge nicht bewegt', 'my tongue did not move');
  let text = `${period} ${move}.`;
  if (hs.kind === 'lenfirst') text = L(`Ab ${fmtDate(o.from, o.date_exact)} wird meine Zunge gemessen. ${text}`, `My tongue has been measured from ${fmtDate(o.from, o.date_exact)}. ${text}`);
  if (Lg.biggest_retreat.year === hs.year) text += L(' So viel wie in keiner anderen Messung.', ' More than in any other measurement.');
  if (hs.kind === 'lenadv') text += Lg.advances === 1 ? L(` Das einzige Mal in ${Lg.obs} Messungen. Gewachsen bin ich deswegen nicht: Eine Zunge zeigt das Klima vieler Jahre, verzögert.`, ` The only time in ${Lg.obs} measurements. That does not mean I grew: a tongue shows the climate of many years, with a delay.`) : L(` Einer von ${Lg.advances} Vorstössen in ${Lg.obs} Messungen, der grösste.`, ` One of ${Lg.advances} advances in ${Lg.obs} measurements, the biggest.`);
  const y0 = Number(Lg.first_from.slice(0, 4));
  if (hs.year === Lg.last_year) text += Lg.last_year < 2000 ? L(` Danach wurde meine Zunge nicht mehr gemessen. Bis dahin ${signed(o.cumulative_m)} m seit ${y0}.`, ` After that my tongue was no longer measured. Up to then, ${signed(o.cumulative_m)} m since ${y0}.`) : L(` Seit ${y0} sind es ${signed(o.cumulative_m)} m, davon ${signed(Lg.since_2000_m)} m seit 2000.`, ` Since ${y0} that adds up to ${signed(o.cumulative_m)} m, ${signed(Lg.since_2000_m)} m of it since 2000.`);
  const meanD = G.length.reduce((a, x) => a + (x.dL_m || 0), 0) / G.length.length;
  return {
    text,
    figures: [{ label: L('Diese Messung', 'This measurement'), value: `${signed(d, d % 1 ? 1 : 0)} m` }, { label: L('Seit Beginn', 'Since the start'), value: `${signed(o.cumulative_m)} m` }, { label: L('Messungen', 'Measurements'), value: fmt(Lg.obs) }],
    why: {
      kind: 'bars',
      verdict: L(`${Lg.obs - Lg.advances} von ${Lg.obs} Messungen zeigen einen Rückzug.`, `${Lg.obs - Lg.advances} of ${Lg.obs} measurements show a retreat.`),
      rows: [
        { label: L('diese Messung', 'this measurement'), value: d, text: `${signed(d, d % 1 ? 1 : 0)} m`, color: COLOR[slug] },
        { label: L('Mittel pro Messung', 'mean per measurement'), value: meanD, text: `${signed(meanD, 1)} m`, color: 'var(--rule-2)' },
        { label: L('grösster Rückzug', 'biggest retreat'), value: Lg.biggest_retreat.dL_m, text: `${signed(Lg.biggest_retreat.dL_m, 1)} m`, color: 'var(--ink)' },
      ],
    },
    bg: bgFor(slug, hs.year, 'laenge'),
    ask: { point: { glacier: slug, series: 'laenge', year: hs.year }, q: L(`Was ist ${hs.year} mit deiner Zunge passiert?`, `What happened to your tongue in ${hs.year}?`), to: slug },
  };
}

// ---------- Gleiche Sommer
function cmpDetail(data, slug, hs) {
  const C = data[slug].compare, o = C.other, r = C.rows.find((q) => q.year === hs.year), y = hs.year;
  const me = NAME[slug], other = NAME[o];
  let text;
  switch (hs.kind) {
    case 'cmpbetter': text = L(`${y} kam ich viel besser weg als der ${other}: ${mmS(r.a)} gegen ${mmS(r.b)}.`, `In ${y} I got off much better than the ${other}: ${mmS(r.a)} against ${mmS(r.b)}.`); break;
    case 'cmpworse': text = L(`${y} traf es mich viel härter als den ${other}: ${mmS(r.a)} gegen ${mmS(r.b)}.`, `In ${y} I was hit much harder than the ${other}: ${mmS(r.a)} against ${mmS(r.b)}.`); break;
    case 'cmplastplus': text = hs.who === slug
      ? L(`${y} habe ich ein letztes Mal zugelegt (${mmS(r.a)}). Der ${other} hatte sein letztes Plus schon ${C.last_plus.b}.`, `In ${y} I gained one last time (${mmS(r.a)}). The ${other} had its last gain back in ${C.last_plus.b}.`)
      : L(`${y} legte der ${other} zum letzten Mal zu (${mmS(r.b)}). Mein letztes Plus war ${C.last_plus.a}, ${y - C.last_plus.a} Jahre früher.`, `In ${y} the ${other} gained for the last time (${mmS(r.b)}). My last gain was in ${C.last_plus.a}, ${y - C.last_plus.a} years earlier.`); break;
    case 'cmprecord': text = L(`${y} war für uns beide das schlimmste gemeinsame Jahr: ich ${mmS(r.a)}, der ${other} ${mmS(r.b)}.`, `${y} was the worst shared year for both of us: me ${mmS(r.a)}, the ${other} ${mmS(r.b)}.`); break;
    case 'cmpworst': text = L(`${y} war mein schlimmstes Jahr in dieser Zeit (${mmS(r.a)}). Der ${other} verlor ${mmS(r.b)}.`, `${y} was my worst year in this period (${mmS(r.a)}). The ${other} lost ${mmS(r.b)}.`); break;
    default: text = L(`${y} ist unser letztes gemeinsames Messjahr: ich ${mmS(r.a)}, der ${other} ${mmS(r.b)}.`, `${y} is our last shared measured year: me ${mmS(r.a)}, the ${other} ${mmS(r.b)}.`);
  }
  text += L(` In ${C.n} gemeinsamen Jahren kam ich ${C.a_better_years}-mal besser weg. Zusammengezählt: ich ${signed(C.sum_m.a, 1)} m, der ${other} ${signed(C.sum_m.b, 1)} m.`,
    ` In ${C.n} shared years I came off better ${C.a_better_years} times. Added up: me ${signed(C.sum_m.a, 1)} m, the ${other} ${signed(C.sum_m.b, 1)} m.`);
  const dW = r.a_w - r.b_w, dS = r.a_s - r.b_s;
  const verdict = abs(dW) > abs(dS)
    ? L(`Der Unterschied kam vor allem vom Winter: ${dW > 0 ? `${me} bekam mehr Schnee` : `${other} bekam mehr Schnee`}.`, `The difference came mainly from winter: ${dW > 0 ? `${me} got more snow` : `${other} got more snow`}.`)
    : L(`Der Unterschied kam vor allem vom Sommer: ${dS < 0 ? `bei ${me} schmolz mehr` : `bei ${other} schmolz mehr`}.`, `The difference came mainly from summer: ${dS < 0 ? `more of ${me} melted` : `more of ${other} melted`}.`);
  return {
    text,
    figures: [{ label: me, value: mmS(r.a) }, { label: other, value: mmS(r.b) }, { label: L('Gemeinsame Jahre', 'Shared years'), value: `${C.from} ${L('bis', 'to')} ${C.to}` }],
    why: {
      kind: 'compare', verdict, a: slug, b: o,
      rows: [
        { label: L('Winter: Schnee dazu', 'Winter: snow gained'), a: r.a_w, b: r.b_w },
        { label: L('Sommer: geschmolzen', 'Summer: melted'), a: r.a_s, b: r.b_s },
        { label: L('Jahr', 'Year'), a: r.a, b: r.b },
      ],
    },
    bg: bgFor(slug, y),
    ask: { point: { glacier: slug, series: 'massenbilanz', year: y }, q: L(`Warum habt ihr ${y} so unterschiedlich verloren?`, `Why did you lose such different amounts in ${y}?`), to: slug },
  };
}

// ---------- Was bleibt: gemessene Fläche
function areaDetail(data, slug, hs) {
  const G = data[slug], pts = G.area_points, i = pts.findIndex((p) => p.year === hs.year), p = pts[i], p0 = pts[0];
  const pct = 100 * (p.area_km2 / p0.area_km2 - 1);
  let text;
  if (hs.kind === 'areafirst') text = L(`${p.year} wurde ich zum ersten Mal von oben vermessen: ${km2(p.area_km2)}. Mit dieser Fläche vergleicht man alle späteren Vermessungen.`, `In ${p.year} I was surveyed from above for the first time: ${km2(p.area_km2)}. Every later survey is compared with this area.`);
  else if (hs.kind === 'areafast') {
    const q = pts[i - 1], rate = (q.area_km2 - p.area_km2) / (p.year - q.year);
    text = L(`Zwischen ${q.year} und ${p.year} schrumpfte ich am schnellsten: ${fmt(rate, rate < 0.1 ? 3 : 2)} km² pro Jahr, von ${km2(q.area_km2)} auf ${km2(p.area_km2)}.`, `Between ${q.year} and ${p.year} I shrank fastest: ${fmt(rate, rate < 0.1 ? 3 : 2)} km² per year, from ${km2(q.area_km2)} to ${km2(p.area_km2)}.`);
  } else text = L(`${p.year} war ich noch ${km2(p.area_km2)} gross, ${fmt(abs(pct))} Prozent weniger als ${p0.year}.`, `In ${p.year} I still covered ${km2(p.area_km2)}, ${fmt(abs(pct))} per cent less than in ${p0.year}.`);
  if (p.dh_mean_m != null && hs.kind !== 'areafirst') text += L(` Im Mittel bin ich seit ${p0.year} ${fmt(abs(p.dh_mean_m), 1)} m dünner geworden.`, ` On average I have become ${fmt(abs(p.dh_mean_m), 1)} m thinner since ${p0.year}.`);
  const show = G.hotspots.future.map((h) => pts.find((q) => q.year === h.year)).filter(Boolean);
  return {
    text,
    figures: [{ label: L(`Fläche ${p.year}`, `Area ${p.year}`), value: km2(p.area_km2) }, { label: L(`seit ${p0.year}`, `since ${p0.year}`), value: `${signed(pct)} %` }, ...(p.dh_mean_m != null ? [{ label: L('Dicke, Mittel', 'Thickness, mean'), value: `${signed(p.dh_mean_m, 1)} m` }] : [])],
    why: {
      kind: 'bars', verdict: L('Gemessen, nicht gerechnet: Jede Vermessung zeigt weniger Fläche.', 'Measured, not modelled: each survey shows less area.'),
      rows: show.map((q) => ({ label: String(q.year), value: q.area_km2, text: km2(q.area_km2), color: q.year === p.year ? COLOR[slug] : 'var(--rule-2)' })),
    },
    bg: slug === 'pizol' && p.year >= 2021 ? '2021-ende' : null,
    ask: { point: null, q: L('Was ist von dir noch übrig?', 'What is left of you?'), to: slug },
  };
}

// ---------- Szenarien (Aletsch, Modell)
function scenarioDetail(data, hs) {
  const v = data.scenarios.werte, k = hs.id, lost = v[k];
  const T = {
    paris: L(`Bis 2100 verliere ich rund ${v.paris} Prozent meines Eises und ${v.paris_flaeche} Prozent meiner Fläche, wenn die Pariser Klimaziele eingehalten werden.`, `By 2100 I lose about ${v.paris} per cent of my ice and ${v.paris_flaeche} per cent of my area if the Paris climate targets are met.`),
    mid: L(`Mit mittleren Emissionen verliere ich bis 2100 im Median rund ${v.mid} Prozent meines Eises; die Spannweite der Rechnungen reicht von ${v.mid_spanne[0]} bis ${v.mid_spanne[1]} Prozent.`, `With medium emissions I lose a median of about ${v.mid} per cent of my ice by 2100; the calculations range from ${v.mid_spanne[0]} to ${v.mid_spanne[1]} per cent.`),
    high: L('Mit sehr hohen Emissionen bleiben bis 2100 nur kleine Eisreste in meinen höchsten Lagen. Eine Prozentzahl nennt die Studie dafür nicht.', 'With very high emissions only small remnants of ice are left in my highest parts by 2100. The study gives no percentage for this.'),
    now: L(`Selbst wenn das Klima so bliebe wie 2008 bis 2018, ohne weitere Erwärmung, ginge etwa die Hälfte meines Eises verloren. Einiges ist also schon festgelegt.`, `Even if the climate stayed as it was in 2008 to 2018, with no further warming, about half of my ice would be lost. Some of it is already settled.`),
  };
  const text = L('Das steht nicht in meinen Messdaten, sondern in einer Modellrechnung von Jouvet und Huss (2019). ', 'This is not in my measurements but in a model calculation by Jouvet and Huss (2019). ') + T[k];
  return {
    title: SCEN_NAME[k](), slug: 'aletsch', text,
    figures: [{ label: L('Eis verloren bis 2100', 'Ice lost by 2100'), value: lost == null ? L('fast alles', 'almost all') : `${lost} %` }, { label: L('Rechnung ab', 'Calculated from'), value: String(v.start) }, { label: L('Art', 'Type'), value: L('Modell, keine Messung', 'Model, not a measurement') }],
    why: {
      kind: 'bars', verdict: L('Wie viel bleibt, hängt von den Emissionen ab. Ein Teil ist durch das heutige Klima schon festgelegt.', 'How much remains depends on emissions. Part of it is already settled by today’s climate.'),
      rows: ['now', 'paris', 'mid', 'high'].map((s) => ({ label: SCEN_NAME[s](), value: v[s] == null ? 2 : 100 - v[s], text: v[s] == null ? L('kleine Reste', 'small remnants') : L(`${100 - v[s]} % bleiben`, `${100 - v[s]} % remain`), color: s === k ? COLOR.aletsch : 'var(--rule-2)' })),
      note: L('Quelle: Jouvet, G. & Huss, M. (2019), Journal of Glaciology 65 (253).', 'Source: Jouvet, G. & Huss, M. (2019), Journal of Glaciology 65 (253).'),
    },
    bg: null,
    ask: { point: null, q: L('Was heissen diese Szenarien für dich?', 'What do these scenarios mean for you?'), to: 'aletsch' },
  };
}

// ---------- V7 «Lebenserwartung»: ein Szenario pro Punkt (GloGEM pro Gletscher)
function sspDetail(data, slug, hs) {
  const Z = data.szenarien, g = Z.gletscher[slug], s = SSP.find((q) => q.key === hs.id), d = g.szenarien[hs.id];
  const at = (yr) => d.median[Z.jahre.indexOf(yr)];
  const i2100 = Z.jahre.length - 1;
  const lead = L('Das steht nicht in meinen Messdaten, sondern in einer Modellrechnung (GloGEM, Zekollari et al. 2024) mit 12 Klimamodellen. ', 'This is not in my measurements but in a model calculation (GloGEM, Zekollari et al. 2024) with 12 climate models. ');
  const body = d.tot
    ? L(`${s.what} In diesem Szenario sind ${fmt(at(2050))} % meines heutigen Eises im Jahr 2050 noch da. Um ${Math.round(d.tot / 5) * 5} fällt es unter ${Z.schwelle * 100} %: Dann bin ich praktisch verschwunden.`, `${s.whatEn} In this scenario ${fmt(at(2050))} % of my ice today is still there in 2050. Around ${Math.round(d.tot / 5) * 5} it drops below ${Z.schwelle * 100} %: then I am practically gone.`)
    : L(`${s.what} In diesem Szenario sind ${fmt(at(2050))} % meines heutigen Eises im Jahr 2050 noch da, und 2100 noch ${fmt(d.rest_2100)} %.`, `${s.whatEn} In this scenario ${fmt(at(2050))} % of my ice today is still there in 2050, and ${fmt(d.rest_2100)} % in 2100.`);
  let text = lead + body;
  if (slug === 'aletsch') {
    const v = data.scenarios.werte;
    text += L(` Eine ältere Rechnung nur für mich (Jouvet & Huss 2019) kam auf ähnliche Werte: mit den Pariser Zielen rund ${100 - v.paris} % übrig, mit sehr hohen Emissionen nur kleine Reste.`, ` An older calculation just for me (Jouvet & Huss 2019) found similar values: about ${100 - v.paris} % left with the Paris targets, only small remnants with very high emissions.`);
  }
  return {
    title: `${L(s.name, s.nameEn)} (${s.ipcc})`, text,
    figures: [
      { label: L('2050 übrig', 'Left in 2050'), value: `${fmt(at(2050))} %` },
      { label: L('2100 übrig', 'Left in 2100'), value: `${fmt(d.rest_2100)} %` },
      { label: L(`unter ${Z.schwelle * 100} % ab`, `below ${Z.schwelle * 100} % from`), value: d.tot ? `~${Math.round(d.tot / 5) * 5}` : L('nach 2100', 'after 2100') },
    ],
    why: {
      kind: 'bars',
      verdict: d.hi[i2100] - d.lo[i2100] >= 1
        ? L(`Die Klimamodelle sind sich nicht ganz einig: 2100 bleiben je nach Modell ${fmt(d.lo[i2100])} bis ${fmt(d.hi[i2100])} % (mittlere zwei Drittel). Das Szenario macht den grösseren Unterschied.`, `The climate models do not fully agree: in 2100, ${fmt(d.lo[i2100])} to ${fmt(d.hi[i2100])} % remains depending on the model (middle two thirds). The scenario makes the bigger difference.`)
        : L(`Die Klimamodelle unterscheiden sich vor allem im Tempo: 2050 bleiben je nach Modell ${fmt(d.lo[Z.jahre.indexOf(2050)])} bis ${fmt(d.hi[Z.jahre.indexOf(2050)])} %. Bis 2100 ist in allen fast nichts mehr übrig.`, `The climate models differ mainly in pace: in 2050, ${fmt(d.lo[Z.jahre.indexOf(2050)])} to ${fmt(d.hi[Z.jahre.indexOf(2050)])} % remains depending on the model. By 2100 almost nothing is left in all of them.`),
      rows: SSP.map((q) => ({ label: `${L(q.name, q.nameEn)} (${q.ipcc})`, value: Math.max(1, g.szenarien[q.key].rest_2100), text: L(`2100: ${fmt(g.szenarien[q.key].rest_2100)} % übrig`, `2100: ${fmt(g.szenarien[q.key].rest_2100)} % left`), color: q.color })),
      note: L('Quelle: Zekollari et al. (2024), The Cryosphere 18; Daten GloGEM CMIP6 (Zenodo). 100 % = Eis im Jahr 2025.', 'Source: Zekollari et al. (2024), The Cryosphere 18; data GloGEM CMIP6 (Zenodo). 100 % = ice in 2025.'),
    },
    bg: null, ask: null,
  };
}

// =====================================================================================
// «Wie lese ich dieses Diagramm?»
// =====================================================================================
export const GUIDE = {
  areas: ['Jedes Quadrat ist die Fläche eines Gletschers, im selben Massstab. Die Seitenlänge wächst mit der Wurzel der Fläche: ein viermal grösserer Gletscher hat eine doppelt so lange Seite.', 'Each square is the area of one glacier, at the same scale. The side grows with the square root of the area: a glacier four times larger has a side twice as long.'],
  grid: ['Ein Quadrat ist ein Jahr, eine Zeile ein Jahrzehnt. Die Farbe zeigt den Verlust in Stufen zu 500 mm Wasser: je dunkler, desto mehr. Hohl heisst: In diesem Jahr kam mehr Schnee dazu, als wegschmolz.', 'One square is one year, one row a decade. The colour shows the loss in steps of 500 mm of water: the darker, the more. Hollow means: that year more snow was added than melted.'],
  bars: ['Ein Balken ist ein Jahr von mir. Nach oben (schwarz): Ich habe zugelegt. Nach unten (rot): Ich habe verloren. Gemessen wird eine Wasserschicht über meine ganze Fläche. −1 m heisst: Mir fehlt überall ein Meter Wasser, als Eis rund 1.2 m.', 'One bar is one year of mine. Up (black): I gained. Down (red): I lost. It is measured as a layer of water across my whole surface. −1 m means: I am missing one metre of water everywhere, about 1.2 m as ice.'],
  split: ['Jeder Balken teilt sich: Oben steht der Schnee, der im Winter dazukam, unten die Schmelze im Sommer. Der schwarze Strich ist die Summe der beiden, also das Jahr. Die waagrechten Linien sind Mittelwerte über 30 Jahre.', 'Each bar splits: up is the snow added in winter, down is the melt in summer. The black tick is the sum of both, that is, the year. The horizontal lines are 30-year means.'],
  cum: ['Die Linie zählt die Jahre zusammen. Sie beginnt bei null im Jahr vor der ersten Messung. Je steiler sie fällt, desto schneller der Verlust.', 'The line adds up the years. It starts at zero in the year before the first measurement. The steeper it falls, the faster the loss.'],
  snow: ['Ein Punkt pro Jahr: die Höhe der Schneegrenze am Ende des Sommers. Die Fläche dahinter zeigt, von wo bis wo der Gletscher reicht. Hohle Punkte liegen über dem höchsten Punkt des Gletschers.', 'One dot per year: the altitude of the snow line at the end of summer. The shape behind it shows from where to where the glacier reaches. Hollow dots are above the glacier’s highest point.'],
  length: ['Die Linie zeigt, wie viel kürzer meine Zunge ist als bei der ersten Messung. Oben bei 0: so lang wie damals. Je tiefer die Linie, desto kürzer bin ich. Blau darunter: das Eis, das noch da ist. Jeder Punkt ist eine Messung, manche fassen mehrere Jahre zusammen.', 'The line shows how much shorter my tongue is than at the first measurement. At the top, at 0: as long as back then. The lower the line, the shorter I am. Blue below it: the ice that is still there. Each dot is a measurement; some cover several years.'],
  compare: ['Zwei Linien, dieselben Jahre, pro Quadratmeter gerechnet. Beide beginnen bei null. Wo die Linien auseinanderlaufen, hat einer mehr verloren als der andere.', 'Two lines, the same years, calculated per square metre. Both start at zero. Where the lines drift apart, one lost more than the other.'],
  future: ['100 % ist mein Eis im Jahr 2025. Jede Linie ist ein Klimaszenario des Weltklimarats (IPCC): grün SSP1-2.6 (Pariser Ziele), orange SSP2-4.5 (Mittel), rot SSP5-8.5 (Worst Case). Die Linie ist der Median von 12 Klimamodellen, der helle Streifen die Spanne der mittleren zwei Drittel. Unter 10 % gelte ich als praktisch verschwunden (†). Modell GloGEM, Zekollari et al. (2024). Eine Modellrechnung, ohne Gewähr.', '100 % is my ice in 2025. Each line is a climate scenario of the IPCC: green SSP1-2.6 (Paris targets), orange SSP2-4.5 (middle road), red SSP5-8.5 (worst case). The line is the median of 12 climate models, the light band the range of the middle two thirds. Below 10 % I count as practically gone (†). GloGEM model, Zekollari et al. (2024). A model calculation, no guarantee.'],
};
