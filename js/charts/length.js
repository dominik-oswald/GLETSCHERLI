// Kapitel «Meine Zunge» (V8, V9: Linien der «Personen vor dir» simuliert, js/charts/striche.js; V10: sie erscheinen erst,
// wenn die eigene Linie steht): Wie viel kürzer meine Zunge ist als bei der ersten Messung. Gleiches Aufbaukonzept
// wie Plus/Minus: Das Diagramm erklärt sich Schritt für Schritt, und der Ausschnitt (x und y) gleitet mit dem
// Scroll von Schritt zu Schritt (eigene Bildschleife, schläft im Stillstand).
//   0  nur der Startpunkt, Zoom: die Null oben ist die Zunge bei der ersten Messung
//   1  die ersten Messungen kommen dazu, Zoom-out: jede Messung ein Punkt
//   2  die ganze Breite, die Linie wächst bis zum Stichjahr (v7.length_cut)
//   3  «Zeichne selber weiter»: Zoom auf die Zeichenzone (gross)
//   4  Auflösung: die gemessene Linie zeichnet sich ein, Zoom zurück auf alles, Urteil. V11: erst jetzt die Striche
//      der anderen Personen, dazu eine Legende im Text (gemessen, deine Linie, die anderen)
//   5  Karte: V12 Strecke ab dem Zürich HB statt Kreis, das Zungenende läuft mit dem Scrollen Jahr für Jahr weg.
//      V13: Die Strecke lässt sich um den Start drehen (am Ende ziehen), und über ein Suchfeld (swisstopo) kann man
//      einen eigenen Startort wählen. Die Karte zeigt dafür den ganzen Umkreis um den Start.
// V8 (Feedback V7): keine Zeilen mehr über dem Diagramm, y-Achse heisst nur «Zungenlänge» (ohne Jahreszahl),
// Ticks «−1 km». Das Blau liegt UNTER der Linie: das Eis, das noch da ist. So schrumpft die Fläche mit dem Rückzug.
// Beim Clariden wurde die Zunge nur bis 1942 gemessen; das Kapitel zeigt 1893–1942 und sagt das.

import { L } from '../i18n.js';
import { fmt, clamp, lerp, svgEl, svgText, h, prefersReducedMotion } from '../util.js';
import { ticks, mountFrame, pathOf, hotspotButtons, alignNote } from './frame.js';
import { createMap, liveTiles, tilesCover } from '../map.js';
import { fakeStriche } from './striche.js';

const PAD = { l: 64, r: 64, t: 34, b: 30 };
const ease = (t) => t * t * (3 - 2 * t);

export function lengthChapter({ data, G, slug, store, ariaFor, onHotspot }) {
  const ln = G.length, C = G.v7.length_cut;
  const y0 = Number(C.first_from), last = C.last, cut = C.year;
  const km = Math.abs(C.last_m) >= 1000;
  const unit = km ? 'km' : 'm';
  const k = km ? 1000 : 1;                                   // Meter → Anzeigeeinheit
  const pts = [{ year: y0, v: 0 }, ...ln.map((o) => ({ year: o.year, v: o.cumulative_m / k }))];
  const real = C.last_m / k, cutV = C.cum_m / k;
  const dig = km ? 1 : 0;
  const len = (v) => `${fmt(Math.abs(v), dig)} ${unit}`;
  /** mit Vorzeichen für Beschriftungen im Diagramm: «−2.4 km», «+40 m» */
  const sl = (v) => (Math.abs(v) < (km ? 0.05 : 0.5) ? `0 ${unit}` : `${v < 0 ? '−' : '+'}${len(v)}`);
  const lenWord = (v) => (km ? L(`${fmt(Math.abs(v), 1)} Kilometer`, `${fmt(Math.abs(v), 1)} kilometres`) : L(`${fmt(Math.abs(v))} Meter`, `${fmt(Math.abs(v))} metres`));
  const minV = Math.min(...pts.map((p) => p.v));
  const lo = minV * 1.35, hi = Math.abs(minV) * 0.08;
  const oldOnly = last < 2000;
  const span = last - y0;
  // sechste Messung: Ende des Ausschnitts in Schritt 1
  const i6 = Math.min(6, pts.length - 1), p6 = pts[i6];
  const nGuess = last - cut;
  if (!store.lguess) store.lguess = {};
  const guess = store.lguess;

  // ---------- V12: Strecke statt Kreis. Die Zunge ist eine Länge, kein Radius: Stell dir vor, sie endete bei der
  // ersten Messung am Zürich HB. Mit dem Scrollen läuft ihr Ende Jahr für Jahr weg vom HB, Luftlinie Richtung des
  // Orts, der etwa so weit weg ist. Ein Strich pro Jahrzehnt: Je weiter die Striche auseinander, desto schneller.
  const rM = Math.abs(C.last_m);
  const mapKey = rM >= 1500 ? 'zh_gross' : 'zh_klein';
  const hb = data.karten.hb;
  const dist = (p) => {
    const dx = (p.lon - hb.lon) * 111320 * Math.cos((hb.lat * Math.PI) / 180), dy = (p.lat - hb.lat) * 110574;
    return Math.hypot(dx, dy);
  };
  const zh = data.karten.orte.zh.map((p) => ({ ...p, d: dist(p), main: p.name === 'Zürich HB' }));
  // Ziel: der Ort, dessen Abstand am nächsten bei der verlorenen Länge liegt (nicht direkt neben dem HB)
  const goalPlace = zh.filter((p) => !p.main && p.d > 150).sort((a, b) => Math.abs(a.d - rM) - Math.abs(b.d - rM))[0];
  /** Meter vom HB im Jahr yr (0 = erste Messung, wächst mit dem Rückzug; ein Vorstoss bleibt beim HB) */
  const meas = [{ year: y0, m: 0 }, ...ln.map((o) => ({ year: o.year, m: -o.cumulative_m }))];
  const sAt = (yr) => {
    if (yr <= y0) return 0;
    for (let i = 1; i < meas.length; i++) {
      const a = meas[i - 1], b = meas[i];
      if (yr <= b.year) return Math.max(0, lerp(a.m, b.m, (yr - a.year) / (b.year - a.year || 1)));
    }
    return Math.max(0, meas[meas.length - 1].m);
  };
  const decade = span > 60 ? 10 : 5;
  const marks = [];
  for (let yr = Math.ceil((y0 + 1) / decade) * decade; yr < last; yr += decade) {
    const lab = yr % (span > 60 ? 50 : 20) === 0 && yr - y0 > span * 0.12 && last - yr > span * 0.12;
    marks.push({ s: sAt(yr), year: yr, label: lab ? String(yr) : '' });
  }
  marks.push({ s: rM, year: last, label: '' });            // das letzte Jahr steht schon an der Spitze
  const walk = (() => {
    const min = (rM / 1000 / 4.5) * 60;                      // zu Fuss, 4.5 km/h
    return min >= 15 ? Math.round(min / 5) * 5 : Math.max(1, Math.round(min));
  })();
  const howFar = () => {
    const g = goalPlace, rel = rM / g.d, fem = g.name === 'ETH Zürich';
    const dem = fem ? `der ${g.name}` : `dem ${g.name}`;
    if (rel > 1.06) return L(`ein Stück hinter ${dem}`, `a bit beyond ${g.name}`);
    if (rel < 0.94) return L(`kurz vor ${dem}`, `just short of ${g.name}`);
    return L(fem ? `etwa bei der ${g.name}` : `etwa beim ${g.name}`, `at about ${g.name}`);
  };

  // ---------- Linien «der drei Personen vor dir»: simuliert, bei jedem Laden neu (js/charts/striche.js)
  // einmal pro Laden und Gletscher (bleibt beim Sprachwechsel gleich)
  const crowd = { list: (store.crowd ||= fakeStriche({ cut, last, cutV, real, lo, top: cutV + Math.abs(lo) * 0.05 })) };
  // V11: erst nach «Prüfen» sichtbar (vorher verraten sie die Antwort)
  const crowdOn = () => !!store.lrevealed;
  const crowdVerdict = () => '';
  // V11: Legende im Text links, damit klar ist, welche Linie was ist
  const sw = (cls) => `<i class="lg-sw ${cls}" aria-hidden="true"></i>`;
  const legend = (withGuess) => `<span class="lg">${[
    `${sw('lg-sw--real')}${L(`Gemessen: meine Zunge bis ${last}`, `Measured: my tongue up to ${last}`)}`,
    withGuess ? `${sw('lg-sw--you')}${L('Deine Linie', 'Your line')}` : '',
    crowd.list.length ? `${sw('lg-sw--crowd')}${L('Die Linien der drei Personen vor dir', 'The lines of the three people before you')}` : '',
  ].filter(Boolean).map((t) => `<span class="lg-row">${t}</span>`).join('')}</span>`;

  // ---------- Texte (Ich-Form)
  const tempo = () => {
    const before = cutV / (cut - y0), after = (real - cutV) / (last - cut);
    const f = after / before;
    if (f >= 1.3) return L(`Seit ${cut} ziehe ich mich <b>${fmt(f, 1)}-mal so schnell</b> zurück wie davor.`, `Since ${cut} I have been retreating <b>${fmt(f, 1)} times as fast</b> as before.`);
    return L(`Nach ${cut} ging es bei mir etwa im gleichen Tempo weiter.`, `After ${cut} I continued at about the same pace.`);
  };
  const p6Text = p6.v >= 0
    ? L(`${p6.year} war ich sogar ${lenWord(p6.v)} länger als ${y0}.`, `In ${p6.year} I was even ${lenWord(p6.v)} longer than in ${y0}.`)
    : L(`${p6.year} war ich schon <b>${lenWord(p6.v)}</b> kürzer als ${y0}.`, `By ${p6.year} I was already <b>${lenWord(p6.v)}</b> shorter than in ${y0}.`);
  const steps = [
    {
      title: L(`Meine Zunge, ${y0}.`, `My tongue, ${y0}.`),
      text: L(
        `Bei der ersten Messung reichte ich bis hier ins Tal: die <b>Null</b> oben links. Je tiefer die Linie später liegt, desto kürzer bin ich. Das <b class="t-ice">Blau</b> darunter ist das Eis, das noch da ist.${oldOnly ? ` Meine Zunge wurde nur bis ${last} gemessen.` : ''}`,
        `At the first measurement I reached this far down the valley: the <b>zero</b> at the top left. The lower the line lies later, the shorter I am. The <b class="t-ice">blue</b> below it is the ice that is still there.${oldOnly ? ` My tongue was only measured until ${last}.` : ''}`,
      ),
    },
    {
      title: L('Jede Messung ein Punkt.', 'Each measurement a dot.'),
      text: L(`Immer wieder misst jemand, wo ich unten aufhöre. ${p6Text}`, `Again and again someone measures where I end at the bottom. ${p6Text}`),
    },
    {
      title: L(`Bis ${cut}.`, `Up to ${cut}.`),
      text: L(
        `Jeder Knick ist eine Messung. Bis ${cut} war meine Zunge <b>${lenWord(cutV)}</b> kürzer als ${y0}.`,
        `Each bend is a measurement. By ${cut} my tongue was <b>${lenWord(cutV)}</b> shorter than in ${y0}.`,
      ),
    },
    { title: L('Zeichne selber weiter.', 'Draw it yourself.'), text: '', extra: true },
    { title: L('Gemessen.', 'Measured.'), text: '', extra: true },
    {
      extra: true,   // V13: drehen und eigener Startort
      title: L(`${len(real)} ab dem Zürich HB.`, `${len(real)} from Zurich HB.`),
      text: L(
        `Stell dir vor, meine Zunge hätte ${y0} am <b>Zürcher Hauptbahnhof</b> geendet. ${oldOnly ? `${last}, bei der letzten Messung, endete sie` : `${last} endet sie`} <b>${howFar()}</b>, ${len(real)} weiter, Luftlinie. Zu Fuss wären das rund <b>${walk} Minuten</b>. Jeder Strich ist ${decade === 10 ? 'ein Jahrzehnt' : 'fünf Jahre'}: Je weiter die Striche auseinanderliegen, desto schneller habe ich mich zurückgezogen.`,
        `Imagine my tongue had ended at <b>Zurich main station</b> in ${y0}. ${oldOnly ? `In ${last}, at the last measurement, it ended` : `In ${last} it ends`} <b>${howFar()}</b>, ${len(real)} further, as the crow flies. On foot that would take about <b>${walk} minutes</b>. Each tick is ${decade === 10 ? 'a decade' : 'five years'}: the further apart the ticks, the faster I retreated.`,
      ),
    },
  ];
  const until = [0.11, 0.24, 0.4, 0.64, 0.8, 1.01];
  const DRAW = 3, MEAS = 4, MAP = 5;

  /** Text zum Zeichnen und zur Auflösung */
  function guessText() {
    if (!store.lrevealed) {
      return {
        title: L('Zeichne selber weiter.', 'Draw it yourself.'),
        text: L(
          `Wie ging es mit mir nach ${cut} weiter? Die <b>schwarze Linie</b> zeigt, wie viel kürzer meine Zunge bis ${cut} war. Zieh sie im Diagramm als <span class="hot">deine Linie</span> weiter bis ${last} und drück dann <b>Prüfen</b>. Danach siehst du, was gemessen wurde und wie die Personen vor dir geschätzt haben.`,
          `What happened to me after ${cut}? The <b>black line</b> shows how much shorter my tongue was by ${cut}. Continue it in the chart as <span class="hot">your line</span> up to ${last}, then press <b>Check</b>. Afterwards you will see what was measured and how the people before you guessed.`,
        ),
      };
    }
    const g = store.lfinal;
    const tol = Math.max(Math.abs(real - cutV) * 0.15, km ? 0.05 : 15);
    const head = `<span class="verdict">${len(real)}</span>`;
    const others = crowdVerdict();
    if (g == null) return { title: L(`Gemessen: ${len(real)} kürzer.`, `Measured: ${len(real)} shorter.`), text: `${head}${L(`Von ${len(cutV)} im Jahr ${cut} auf ${len(real)} im Jahr ${last}.`, `From ${len(cutV)} in ${cut} to ${len(real)} in ${last}.`)} ${tempo()}${others}${legend(false)}` };
    const you = L(`Du hast <span class="hot">${len(g)}</span> geschätzt, gemessen sind <b>${len(real)}</b>.`, `You guessed <span class="hot">${len(g)}</span>; the measurement is <b>${len(real)}</b>.`);
    if (g > real + tol) return { title: L('Unterschätzt.', 'Underestimated.'), text: `${head}${you} ${tempo()}${others}${legend(true)}` };
    if (g < real - tol) return { title: L('Schwärzer gesehen.', 'Darker than reality.'), text: `${head}${you} ${L('Du hast mehr Rückzug erwartet. Viel ist es trotzdem.', 'You expected more retreat. It is still a lot.')}${others}${legend(true)}` };
    return { title: L('Gut geschätzt.', 'Good guess.'), text: `${head}${you} ${L(`Du lagst ${len(g - real)} daneben.`, `You were ${len(g - real)} off.`)} ${tempo()}${others}${legend(true)}` };
  }

  // ---------- Ausschnitt pro Schritt (Jahre, Werte) und Ziel je nach Scroll (wie bars.js)
  const fullX = [y0 - span * 0.015, last + span * 0.015], fullY = [lo, hi];
  function domOf(i) {
    switch (i) {
      // V14: Die erste Messung steht von Anfang an links (vorher mitten im Bild), der Ausschnitt wächst nach rechts
      case 0: return { x: [y0 - span * 0.004, y0 + span * 0.1], y: fullY };
      case 1: return { x: [y0 - span * 0.004, p6.year + span * 0.04], y: fullY };
      case DRAW: return { x: [cut - nGuess * 0.5, last + nGuess * 0.05], y: [lo, cutV + (cutV - lo) * 0.14] };
      default: return { x: fullX, y: fullY };
    }
  }
  function target(p, i) {
    const s0 = i > 0 ? until[i - 1] : 0, t = clamp((p - s0) / ((until[i] > 1 ? 1 : until[i]) - s0));
    const A = domOf(Math.max(0, i - 1)), B = domOf(i), z = i === 0 ? 1 : ease(clamp(t / 0.45));
    const dom = { x: [lerp(A.x[0], B.x[0], z), lerp(A.x[1], B.x[1], z)], y: [lerp(A.y[0], B.y[0], z), lerp(A.y[1], B.y[1], z)] };
    let upto;
    if (i === 0) upto = y0;
    else if (i === 1) upto = lerp(y0, p6.year, ease(clamp((t - 0.15) / 0.7)));
    else if (i === 2) upto = lerp(p6.year, cut, clamp((t - 0.1) / 0.75));
    else upto = cut;
    return { dom, upto };
  }

  // ---------- Zeichnen
  let F, x, y, hsb, api, box, chartEl, mapEl, stageEl, map = null;
  const els = {};
  let curP = 0, curI = 0, lastI = -1, anim = null, drawing = false;
  let dom = null, goal = null, uptoNow = y0, raf = 0, lastT = 0;
  const reduce = prefersReducedMotion();
  const list = G.hotspots.length;
  const byYear = new Map(pts.map((p) => [p.year, p.v]));
  const hasGuessAll = () => guess[last] != null;
  // V15: «Für diesen Gletscher schon einmal fertig gezeichnet», pro Besuch (sessionStorage, übersteht Neuladen)
  const DRAWN_KEY = 'tales-drawn';
  const drawnSet = () => { try { return new Set(JSON.parse(sessionStorage.getItem(DRAWN_KEY) || '[]')); } catch { return new Set(); } };
  const wasDrawn = () => !!store.ldrawn || drawnSet().has(slug);
  const markDrawn = () => {
    store.ldrawn = true;
    try { const s = drawnSet(); s.add(slug); sessionStorage.setItem(DRAWN_KEY, JSON.stringify([...s])); } catch { /* privat: nur im Speicher */ }
  };

  /** Bedienung in Schritt 3 und 4 (gleicher Zustand): Neu zeichnen, Prüfen, Regler; nach dem Auflösen «Nochmals zeichnen» */
  function buildUi(container) {
    container.replaceChildren();
    const ui = h('div', { class: 'guess-ui' });
    const row = h('div', { class: 'btn-row' });
    const again = h('button', { type: 'button', class: 'btn-line' }, L('Neu zeichnen', 'Redraw'));
    const check = h('button', { type: 'button', class: 'btn-line btn-line--solid' }, L('Prüfen', 'Check'));
    const redo = h('button', { type: 'button', class: 'btn-line' }, L('Nochmals zeichnen', 'Draw again'));
    again.addEventListener('click', () => reset());
    check.addEventListener('click', () => reveal());
    redo.addEventListener('click', () => reset());
    row.append(again, check, redo);
    const lab = h('label', { class: 'guess-range' });
    const out = h('span', {}, '');
    const range = h('input', { type: 'range', min: String(lo), max: String(cutV), step: String(km ? 0.05 : 5), value: String(cutV) });
    range.addEventListener('input', () => {
      const v = Number(range.value);
      for (let yr = cut + 1; yr <= last; yr++) guess[yr] = cutV + ((v - cutV) * (yr - cut)) / (last - cut);
      update(); kick();
      if (!range.dataset.done) { range.dataset.done = '1'; setTexts(); }
    });
    lab.append(out, range);
    // V14: Hinweis, wenn man ohne fertige Linie weiterscrollen will (Sperre, siehe maxP)
    const gate = h('p', { class: 'guess-gate', role: 'status' });
    gate.hidden = true;
    ui.append(row, lab, gate);
    container.append(ui);
    return { again, check, redo, range, out, lab, gate };
  }
  function mountUi() {
    els.uis = [buildUi(api.extraEl(DRAW)), buildUi(api.extraEl(MEAS))];
    mountExplore(api.extraEl(MAP));
    update();
  }

  // ---------- V13: Strecke drehen und eigener Startort
  // Start (anchor), Richtung (dir, Einheitsvektor Ost/Nord) und Jahr an der Spitze überleben den Neubau der Karte.
  const HB = { lon: hb.lon, lat: hb.lat, name: 'Zürich HB', hb: true };
  let anchor = HB, dir = null, routeS = 0, routeYear = '', ex = null, lookup = 0, everTurned = false;
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const GEO = 'https://api3.geo.admin.ch/rest/services';
  const COMPASS = [['Norden', 'north'], ['Nordosten', 'north-east'], ['Osten', 'east'], ['Südosten', 'south-east'], ['Süden', 'south'], ['Südwesten', 'south-west'], ['Westen', 'west'], ['Nordwesten', 'north-west']];
  const compass = (d) => { const b = (Math.atan2(d.ex, d.ny) * 180) / Math.PI; return L(...COMPASS[((Math.round(b / 45) % 8) + 8) % 8]); };
  const metersTo = (a, p) => Math.hypot((p.lon - a.lon) * 111320 * Math.cos((a.lat * Math.PI) / 180), (p.lat - a.lat) * 110574);

  function buildMap() {
    const halfM = rM * 1.12;
    const local = data.karten.karten[mapKey];
    // lokale Kacheln, wenn sie den ganzen Umkreis abdecken, sonst live von swisstopo (gleiche graue Karte)
    const tiles = anchor.hb && tilesCover(local, anchor.lon, anchor.lat, halfM * 1.08) ? local : liveTiles(anchor.lon, anchor.lat, halfM * 1.6, local.z);
    map = createMap(mapEl, {
      key: mapKey, tiles, focus: { center: [anchor.lon, anchor.lat], halfM }, fit: 0.96,
      places: anchor.hb ? zh.filter((p) => p.main || p === goalPlace || p.d < rM * 1.3) : [{ name: anchor.name.length > 30 ? `${anchor.name.slice(0, 29)}…` : anchor.name, lon: anchor.lon, lat: anchor.lat, main: true }],
      route: { from: anchor, to: goalPlace, dir, total: rM, marks, turned: everTurned },
      onTurn: (d) => { dir = { ex: d.ex, ny: d.ny }; everTurned = true; readout(d.done); },
    });
    map.setRoute(routeS, routeYear);
    mapEl.setAttribute('aria-label', L(`Karte: eine Strecke von ${len(real)} ab ${anchor.name}`, `Map: a distance of ${len(real)} from ${anchor.name}`));
    readout(true);
  }

  /** Was liegt an der Spitze? Start, Richtung, nächster bekannter Ort (nur um den HB) und PLZ-Ort (swisstopo) */
  function readout(done) {
    if (!ex || !map) return;
    const e = map.end(), d = map.dir();
    const near = anchor.hb ? zh.filter((p) => !p.main).map((p) => ({ p, m: metersTo(e, p) })).sort((a, b) => a.m - b.m)[0] : null;
    const nearTxt = near && near.m < Math.max(250, rM * 0.15) ? esc(near.p.name) : '';
    ex.start.innerHTML = anchor.mine ? `<b>${esc(anchor.name)}</b>, ${esc(anchor.plz)}` : `<b>${esc(anchor.name)}</b>`;
    ex.dir.textContent = compass(d);
    if (!done) { ex.tip.textContent = nearTxt ? near.p.name : '…'; return; }
    ex.tip.innerHTML = nearTxt ? `<b>${nearTxt}</b>` : '…';
    const n = ++lookup;
    const u = `${GEO}/all/MapServer/identify?geometry=${e.lon.toFixed(5)},${e.lat.toFixed(5)}&geometryType=esriGeometryPoint&layers=all:ch.swisstopo-vd.ortschaftenverzeichnis_plz&tolerance=0&sr=4326&returnGeometry=false`;
    fetch(u).then((r) => (r.ok ? r.json() : null)).then((j) => {
      if (n !== lookup) return;
      const a = j?.results?.[0]?.attributes;
      const place = a ? `${a.plz} ${a.langtext}` : L('ausserhalb der Schweiz', 'outside Switzerland');
      ex.tip.innerHTML = nearTxt ? `<b>${nearTxt}</b>, ${esc(place)}` : `<b>${esc(place)}</b>`;
    }).catch(() => { if (n === lookup && !nearTxt) ex.tip.textContent = '–'; });
  }

  /** PLZ-Ort an einem Punkt (swisstopo): «8050 Zürich», null ausserhalb der Schweiz, undefined bei Netzfehler */
  async function plzAt(lon, lat) {
    try {
      const u = `${GEO}/all/MapServer/identify?geometry=${lon},${lat}&geometryType=esriGeometryPoint&layers=all:ch.swisstopo-vd.ortschaftenverzeichnis_plz&tolerance=0&sr=4326&returnGeometry=false`;
      const r = await fetch(u);
      if (!r.ok) return undefined;
      const a = (await r.json())?.results?.[0]?.attributes;
      return a ? `${a.plz} ${a.langtext}` : null;
    } catch { return undefined; }
  }

  function setAnchor(p) {
    anchor = p;
    if (map) dir = map.dir();
    ex.back.hidden = !!p.hb;
    mapTexts();
    if (map) buildMap();
  }
  /** Titel und Text des Kartenschritts: beim HB wie in V12, bei einem eigenen Start mit dessen Namen */
  function mapTexts() {
    if (!api) return;
    if (anchor.hb) { api.setTitle(MAP, steps[MAP].title); api.setText(MAP, steps[MAP].text); return; }
    const n = esc(anchor.name);
    const short = !anchor.mine && anchor.name.length <= 18;
    api.setTitle(MAP, short ? L(`${len(real)} ab ${anchor.name}.`, `${len(real)} from ${anchor.name}.`) : L(`${len(real)} ab deinem Ort.`, `${len(real)} from your place.`));
    api.setText(MAP, L(
      `Stell dir vor, meine Zunge hätte ${y0} ${anchor.mine ? `<b>bei dir</b> (${esc(anchor.plz)})` : `bei <b>${n}</b>`} geendet. ${oldOnly ? `${last}, bei der letzten Messung, endete sie` : `${last} endet sie`} <b>${len(real)} weiter</b>, Luftlinie. Zu Fuss wären das rund <b>${walk} Minuten</b>. Jeder Strich ist ${decade === 10 ? 'ein Jahrzehnt' : 'fünf Jahre'}.`,
      `Imagine my tongue had ended ${anchor.mine ? `<b>where you are</b> (${esc(anchor.plz)})` : `at <b>${n}</b>`} in ${y0}. ${oldOnly ? `In ${last}, at the last measurement, it ended` : `In ${last} it ends`} <b>${len(real)} further</b>, as the crow flies. On foot that would take about <b>${walk} minutes</b>. Each tick is ${decade === 10 ? 'a decade' : 'five years'}.`,
    ));
  }

  async function searchPlaces(q) {
    const u = `${GEO}/api/SearchServer?type=locations&sr=4326&limit=6&lang=${L('de', 'en')}&searchText=${encodeURIComponent(q)}`;
    const r = await fetch(u);
    if (!r.ok) throw new Error(String(r.status));
    const j = await r.json();
    const plain = (html) => new DOMParser().parseFromString(html, 'text/html').body.textContent.replace(/\s+/g, ' ').trim();
    // Bezirke, Kantone und Parzellen sind kein Startpunkt; « - Gemeinden» hinter Ortsnamen weglassen
    const rows = (j.results || []).filter((x) => x.attrs && Number.isFinite(x.attrs.lat) && !['parcel', 'district', 'kantone'].includes(x.attrs.origin))
      .map((x) => {
        const name = plain(x.attrs.label).replace(/ - .*$/, '');
        return { name, base: name.replace(/\s*\(.*$/, '').trim(), origin: x.attrs.origin, cls: x.attrs.objectclass, lon: x.attrs.lon, lat: x.attrs.lat };
      });
    // Gemeinde: Mitte der Fläche liegt oft im Wald (Chur). Besser der Siedlungspunkt mit gleichem Namen (Ortsmitte).
    for (const r of rows) {
      if (r.origin !== 'gg25') continue;
      const s2 = rows.find((q) => q.cls === 'TLM_SIEDLUNGSNAME' && q.base === r.base);
      if (s2) { r.lon = s2.lon; r.lat = s2.lat; r.merged = true; }
    }
    const seen = new Set();
    return rows.filter((r) => {
      if (rows.some((q) => q.merged && q !== r && q.base === r.base && r.cls === 'TLM_SIEDLUNGSNAME')) return false;
      if (seen.has(r.name)) return false;
      seen.add(r.name);
      return true;
    }).map(({ name, lon, lat }) => ({ name, lon, lat }));
  }

  function mountExplore(c) {
    if (!c) return;
    c.replaceChildren();
    const id = `len-q-${slug}`;
    const wrap = h('div', { class: 'len-explore' });
    const facts = h('dl', { class: 'len-facts' });
    const row = (k) => { const dt = h('dt', {}, k), dd = h('dd', {}); facts.append(dt, dd); return dd; };
    const start = row(L('Start', 'Start')), dirEl = row(L('Richtung', 'Direction')), tip = row(L('Spitze bei', 'Tip near'));
    const form = h('form', { class: 'len-search', role: 'search' });
    const head = h('div', { class: 'len-search-head' });
    const lab = h('label', { class: 'len-search-lab', for: id }, L('Starte bei dir:', 'Start where you are:'));
    const field = h('div', { class: 'len-search-row' });
    const input = h('input', { id, type: 'search', placeholder: L('Ort oder Adresse in der Schweiz', 'Place or address in Switzerland'), autocomplete: 'off', spellcheck: 'false', 'aria-autocomplete': 'list', 'aria-controls': `${id}-list` });
    const go = h('button', { type: 'submit', class: 'btn-line btn-line--solid' }, L('Suchen', 'Search'));
    const list = h('ul', { class: 'len-results', id: `${id}-list`, role: 'listbox' });
    list.hidden = true;
    const msg = h('p', { class: 'len-msg', 'aria-live': 'polite' });
    // V14: eigener Standort über den Browser (Freigabe nötig). Die Koordinaten bleiben im Browser, nur für den PLZ-Ort
    // fragt die Seite swisstopo an, gerundet auf rund 100 m.
    const here = h('button', { type: 'button', class: 'btn-line len-here' }, L('Meinen Standort verwenden', 'Use my location'));
    const back = h('button', { type: 'button', class: 'len-back' }, L('← Zürich HB', '← Zurich HB'));
    back.setAttribute('aria-label', L('Zurück zum Zürich HB', 'Back to Zurich HB'));
    back.hidden = true;
    const src = h('p', { class: 'len-src' }, L('Suche, Standort und Karte: swisstopo. Deine Eingabe und dein ungefährer Standort gehen nur dorthin.', 'Search, location and map: swisstopo. What you type and your approximate location go only there.'));
    field.append(input, go, list);
    head.append(lab, back);
    form.append(head, field, here, msg, src);
    wrap.append(facts, form);
    c.append(wrap);
    ex = { start, dir: dirEl, tip, back };

    let found = [], q0 = '', t = 0, seq = 0;
    const show = (items) => {
      found = items;
      list.replaceChildren(...items.map((p, i) => {
        const b = h('button', { type: 'button', class: 'len-result', role: 'option' }, p.name);
        b.addEventListener('click', () => pick(i));
        const li = h('li', { role: 'presentation' });
        li.append(b);
        return li;
      }));
      list.hidden = !items.length;
    };
    const pick = (i) => {
      const p = found[i];
      if (!p) return;
      show([]);
      input.value = p.name;
      msg.textContent = '';
      setAnchor({ ...p, hb: false });
    };
    const run = async (q) => {
      const n = ++seq;
      try {
        const items = await searchPlaces(q);
        if (n !== seq) return null;
        show(items);
        msg.textContent = items.length ? '' : L('Nichts gefunden. Versuch einen Ort oder eine Adresse in der Schweiz.', 'Nothing found. Try a place or address in Switzerland.');
        return items;
      } catch {
        if (n === seq) msg.textContent = L('Die Suche ist gerade nicht erreichbar.', 'The search is not reachable right now.');
        return null;
      }
    };
    input.addEventListener('input', () => {
      const q = input.value.trim();
      clearTimeout(t);
      if (q.length < 2) { show([]); msg.textContent = ''; return; }
      if (q === q0) return;
      t = setTimeout(() => { q0 = q; run(q); }, 260);
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' && !list.hidden) { list.querySelector('button')?.focus(); e.preventDefault(); }
      if (e.key === 'Escape') show([]);
    });
    list.addEventListener('keydown', (e) => {
      const bs = [...list.querySelectorAll('button')], i = bs.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { bs[Math.min(bs.length - 1, i + 1)]?.focus(); e.preventDefault(); }
      if (e.key === 'ArrowUp') { (i <= 0 ? input : bs[i - 1]).focus(); e.preventDefault(); }
      if (e.key === 'Escape') { show([]); input.focus(); }
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const q = input.value.trim();
      if (q.length < 2) return;
      clearTimeout(t);
      const items = q === q0 && found.length ? found : (q0 = q, await run(q));
      if (items?.length) { found = items; pick(0); }
    });
    back.addEventListener('click', () => { input.value = ''; show([]); msg.textContent = ''; setAnchor(HB); });
    here.addEventListener('click', () => {
      if (!navigator.geolocation) { msg.textContent = L('Dein Browser kann keinen Standort angeben.', 'Your browser cannot provide a location.'); return; }
      here.disabled = true;
      show([]);
      msg.textContent = L('Standort wird gesucht …', 'Finding your location …');
      navigator.geolocation.getCurrentPosition(async (pos) => {
        const lon = pos.coords.longitude, lat = pos.coords.latitude;
        const plz = await plzAt(Math.round(lon * 1000) / 1000, Math.round(lat * 1000) / 1000);
        here.disabled = false;
        if (plz === undefined) { msg.textContent = L('Die Ortsabfrage ist gerade nicht erreichbar.', 'The place lookup is not reachable right now.'); return; }
        if (!plz) { msg.textContent = L('Dein Standort liegt ausserhalb der Schweiz. Die Karte gibt es nur für die Schweiz.', 'Your location is outside Switzerland. The map only covers Switzerland.'); return; }
        msg.textContent = '';
        input.value = '';
        setAnchor({ name: L('Dein Standort', 'Your location'), plz, lon, lat, hb: false, mine: true });
      }, (err) => {
        here.disabled = false;
        msg.textContent = err.code === 1
          ? L('Der Zugriff auf deinen Standort ist nicht erlaubt. Du kannst ihn in den Einstellungen des Browsers freigeben oder einen Ort suchen.', 'Access to your location is not allowed. You can allow it in your browser settings or search for a place.')
          : L('Dein Standort ist gerade nicht verfügbar. Versuch es nochmals oder such einen Ort.', 'Your location is not available right now. Try again or search for a place.');
      }, { enableHighAccuracy: false, timeout: 12000, maximumAge: 60000 });
    });
    readout(true);
  }
  function update() {
    if (!els.uis) return;
    const done = !!store.lrevealed;
    const v = guess[last] ?? cutV;
    for (const u of els.uis) {
      u.check.disabled = !hasGuessAll();
      u.again.disabled = Object.keys(guess).length === 0;
      u.again.hidden = done; u.check.hidden = done; u.lab.hidden = done;
      u.redo.hidden = !done;
      if (document.activeElement !== u.range) u.range.value = String(v);
      u.out.textContent = L(`Oder mit dem Regler: ${last} bei ${len(v)} kürzer`, `Or with the slider: ${last} at ${len(v)} shorter`);
      if (hasGuessAll() || done) u.gate.hidden = true;
    }
  }
  function setTexts() {
    if (!api) return;
    const t = guessText();
    for (const i of [DRAW, MEAS]) { api.setTitle(i, t.title); api.setText(i, t.text); }
    update();
  }
  function reset() {
    for (const k2 of Object.keys(guess)) delete guess[k2];
    store.lrevealed = false; store.lfinal = null; store.lsaved = false; anim = null;
    els.uis?.forEach((u) => { delete u.range.dataset.done; });
    setTexts(); kick();
  }
  function reveal() {
    if (store.lrevealed) return;
    if (hasGuessAll()) markDrawn();   // V15: nur eine fertige Linie zählt als «gezeichnet»
    store.lrevealed = true;
    store.lfinal = guess[last] ?? null;
    box.classList.remove('is-drawing');
    setTexts();
    if (reduce) { kick(); return; }
    anim = { t0: performance.now(), dur: 1700 };
    const loop = () => {
      if (!anim) return;
      draw();
      if (performance.now() - anim.t0 >= anim.dur) { anim = null; draw(); return; }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  function lineUpto(upto) {
    const line = [];
    for (let i = 0; i < pts.length; i++) {
      const q = pts[i];
      if (q.year > upto) {
        const a = pts[i - 1];
        const v = lerp(a.v, q.v, (upto - a.year) / (q.year - a.year || 1));
        line.push([x(upto), y(v)]);
        return { line, tip: { year: upto, v }, n: i };
      }
      line.push([x(q.year), y(q.v)]);
    }
    return { line, tip: pts[pts.length - 1], n: pts.length };
  }

  /** Skalen aus dem angezeigten Ausschnitt */
  function scales() {
    const W = F.W(), H = F.H();
    const [a, b] = dom.x, [c, d] = dom.y;
    x = (yr) => PAD.l + ((yr - a) / (b - a)) * (W - PAD.l - PAD.r);
    x.inv = (px) => a + ((px - PAD.l) / (W - PAD.l - PAD.r)) * (b - a);
    y = (v) => PAD.t + ((d - v) / (d - c)) * (H - PAD.t - PAD.b);
    y.inv = (py) => d - ((py - PAD.t) / (H - PAD.t - PAD.b)) * (d - c);
  }

  function drawAxes() {
    const W = F.W(), H = F.H();
    // y: wenige runde Werte im Ausschnitt; Texte und Linien aus einem Vorrat, nur verschoben
    const tv = ticks(dom.y[0], dom.y[1], 4).filter((v) => v <= 0.0001);
    els.yTicks.forEach((t, i) => {
      const v = tv[i];
      const on = v != null && Math.abs(v) > 1e-9;
      t.line.style.display = on ? '' : 'none';
      t.text.style.display = on ? '' : 'none';
      if (!on) return;
      const yy = y(v).toFixed(1);
      t.line.setAttribute('y1', yy); t.line.setAttribute('y2', yy);
      t.text.setAttribute('y', (y(v) + 4).toFixed(1));
      t.text.textContent = `−${fmt(Math.abs(v), Number.isInteger(v) ? 0 : 1)} ${unit}`;
    });
    const zy = y(0);
    const zeroOn = zy >= PAD.t - 2 && zy <= H - PAD.b;
    els.zero.style.display = zeroOn ? '' : 'none';
    els.zeroText.style.display = zeroOn ? '' : 'none';
    if (zeroOn) { els.zero.setAttribute('y1', zy); els.zero.setAttribute('y2', zy); els.zeroText.setAttribute('y', zy + 4); }
    // x: Jahreszahlen so dicht, wie Platz ist
    const unitPx = x(1) - x(0);
    const every = [1, 2, 5, 10, 20, 25, 50].find((s) => s * unitPx >= (W < 520 ? 64 : 52)) || 50;
    for (const [yr, t] of els.yearText) {
      const on = yr % every === 0 && yr >= dom.x[0] && yr <= dom.x[1] && x(yr) >= PAD.l - 4 && x(yr) <= W - PAD.r + 4;
      if (on !== t.on) { t.el.style.display = on ? '' : 'none'; t.on = on; }
      if (on) { t.el.setAttribute('x', x(yr).toFixed(1)); t.el.setAttribute('y', H - 6); }
    }
  }

  function drawCrowd() {
    if (!els.crowd) return;
    const inStep = curI >= DRAW && curI <= MEAS && crowd.list.length > 0;
    els.crowd.style.display = inStep ? '' : 'none';
    // V11: blendet erst nach «Prüfen» ein
    els.crowd.classList.toggle('is-on', inStep && crowdOn());
    if (!inStep) return;
    const paths = crowd.list.slice(-60).map((v) => {
      let d = `M${x(cut).toFixed(1)},${y(cutV).toFixed(1)}`;
      v.forEach((m, j) => { d += `L${x(cut + 1 + j).toFixed(1)},${y(m).toFixed(1)}`; });
      return d;
    });
    while (els.crowdPaths.length < paths.length) els.crowdPaths.push(svgEl('path', { class: 'c-crowd' }, els.crowd));
    els.crowdPaths.forEach((p, j) => { p.setAttribute('d', paths[j] || ''); });
  }

  function draw() {
    if (!F || !dom) return;
    scales();
    const W = F.W(), H = F.H();
    drawAxes();
    let upto = uptoNow;
    if (store.lrevealed && curI >= DRAW) upto = anim ? lerp(cut, last, 1 - (1 - clamp((performance.now() - anim.t0) / anim.dur)) ** 3) : last;

    const L0 = lineUpto(upto);
    els.line.setAttribute('d', pathOf(L0.line));
    // Blau UNTER der Linie: das Eis, das noch da ist (bis zum unteren Rand)
    const bottom = H - PAD.b;
    els.area.setAttribute('d', L0.line.length > 1 ? `${pathOf([[L0.line[0][0], bottom], ...L0.line, [L0.line[L0.line.length - 1][0], bottom]])}Z` : '');
    // Messpunkte: so gross, wie Platz ist
    const unitPx = x(1) - x(0);
    const r = clamp(unitPx * 0.22, 0, 3.2);
    els.dots.forEach((c, i) => {
      const q = pts[i];
      const on = r >= 1.3 && i < L0.n && q.year <= upto + 1e-6;
      c.style.display = on ? '' : 'none';
      if (on) { c.setAttribute('cx', x(q.year).toFixed(1)); c.setAttribute('cy', y(q.v).toFixed(1)); c.setAttribute('r', r.toFixed(1)); }
    });
    const tx = x(L0.tip.year), ty = y(L0.tip.v);
    els.tip.setAttribute('cx', tx); els.tip.setAttribute('cy', ty);
    els.tipLabel.setAttribute('x', tx + 10); els.tipLabel.setAttribute('y', ty + (curI === 0 ? -10 : 5));
    // Spitze ohne Beschriftung, wenn dort ein Punkt mit Jahreszahl steht
    const onHot = list.some((hs) => Math.abs(L0.tip.year - hs.year) < 0.05 && hs.year <= upto + 0.01 && (store.lrevealed || hs.year <= cut));
    els.tipLabel.textContent = onHot || curI === MAP ? '' : curI === 0 ? L(`${y0}: erste Messung`, `${y0}: first measurement`) : `${Math.round(L0.tip.year)}: ${sl(L0.tip.v)}`;
    // V14: rechts zu wenig Platz (Handy, Spitze am rechten Rand): Beschriftung links vom Punkt (Breite geschätzt, 15 px Schrift)
    const left = tx + 10 + els.tipLabel.textContent.length * 8.2 > F.W() - 4;
    els.tipLabel.setAttribute('x', left ? tx - 10 : tx + 10);
    els.tipLabel.setAttribute('text-anchor', left ? 'end' : 'start');
    els.tip.style.opacity = onHot ? 0 : 1;

    // Zeichenzone
    const zoneOn = !store.lrevealed && curI === DRAW;
    els.zone.style.display = zoneOn ? '' : 'none';
    box.classList.toggle('is-drawing', zoneOn);
    if (zoneOn) {
      els.zoneRect.setAttribute('x', x(cut)); els.zoneRect.setAttribute('width', Math.max(0, x(last) - x(cut)));
      els.zoneRect.setAttribute('y', PAD.t); els.zoneRect.setAttribute('height', H - PAD.t - PAD.b);
      els.zoneEdge.setAttribute('x1', x(cut)); els.zoneEdge.setAttribute('x2', x(cut));
      els.zoneEdge.setAttribute('y1', PAD.t); els.zoneEdge.setAttribute('y2', H - PAD.b);
      const narrow = x(last) - x(cut) < 240;
      const zx = narrow ? x(last) - 6 : (x(cut) + x(last)) / 2, zy = PAD.t + (H - PAD.t - PAD.b) * 0.72, anchor = narrow ? 'end' : 'middle';
      els.zoneText.style.display = guess[cut + 1] == null ? '' : 'none';
      els.zoneT1.setAttribute('x', zx); els.zoneT1.setAttribute('y', zy); els.zoneT1.setAttribute('text-anchor', anchor);
      els.zoneT2.setAttribute('x', zx); els.zoneT2.setAttribute('y', zy + 22); els.zoneT2.setAttribute('text-anchor', anchor);
      // schmale Zone (Handy): kurzer Hinweis
      const t1 = narrow ? L('Zeichne hier weiter', 'Draw on here') : L(`Zeichne hier weiter bis ${last}`, `Draw on here up to ${last}`);
      const t2 = narrow ? L(`bis ${last}`, `up to ${last}`) : L('mit der Maus oder dem Finger', 'with the mouse or a finger');
      if (els.zoneT1.textContent !== t1) { els.zoneT1.textContent = t1; els.zoneT2.textContent = t2; }
    }
    drawCrowd();

    // Schätzung
    let d = '';
    const has = guess[cut + 1] != null && curI >= DRAW;
    if (has) {
      d = `M${x(cut).toFixed(1)},${y(cutV).toFixed(1)}`;
      let yr = cut + 1;
      for (; yr <= last && guess[yr] != null; yr++) d += `L${x(yr).toFixed(1)},${y(guess[yr]).toFixed(1)}`;
      const endY = yr - 1, endV = guess[endY];
      els.gTip.setAttribute('cx', x(endY)); els.gTip.setAttribute('cy', y(endV));
      const right = x(endY) < W - PAD.r - 70;
      els.gLabel.setAttribute('x', x(endY) + (right ? 10 : -10)); els.gLabel.setAttribute('text-anchor', right ? 'start' : 'end');
      els.gLabel.setAttribute('y', y(endV) + (endV > real ? -10 : 18));
      els.gLabel.textContent = L(`Du: ${sl(endV)}`, `You: ${sl(endV)}`);
    }
    els.guess.setAttribute('d', d);
    els.gTip.style.display = has ? '' : 'none';
    els.gLabel.style.display = has ? '' : 'none';

    for (const hs of list) {
      const v = byYear.get(hs.year);
      if (v == null) continue;
      const px = x(hs.year), py = y(v);
      hsb.place(hs.id, px, py, px > W - PAD.r - 90 ? 'left' : 'right');
      const inView = px >= PAD.l - 2 && px <= W - PAD.r + 2 && py >= PAD.t - 4 && py <= H - PAD.b + 2;
      const shown = inView && hs.year <= upto + 0.01 && curI >= 1 && (store.lrevealed || hs.year <= cut) && !drawing && curI !== MAP && !(curI === DRAW && !store.lrevealed);
      hsb.show(hs.id, shown);
    }
    hsb.tidy();
    alignNote(F.svg, F.W());   // V15: «Angaben ohne Gewähr» bündig mit der letzten Jahreszahl
  }

  // weiches Nachführen von Ausschnitt und Linie (Zeitkonstante 0.08 s), schläft im Stillstand
  function frame(now) {
    raf = 0;
    const dt = lastT ? Math.min(0.1, (now - lastT) / 1000) : 0;
    lastT = now;
    const f = reduce || !dom ? 1 : 1 - Math.exp(-dt / 0.08);
    if (!dom) dom = { x: goal.dom.x.slice(), y: goal.dom.y.slice() };
    for (const a of ['x', 'y']) for (const j of [0, 1]) dom[a][j] += (goal.dom[a][j] - dom[a][j]) * f;
    uptoNow += (goal.upto - uptoNow) * f;
    const near = (a, b, e) => Math.abs(a - b) < e;
    const ex = (dom.x[1] - dom.x[0]) * 0.001, ey = Math.abs(dom.y[1] - dom.y[0]) * 0.001;
    const done = near(dom.x[0], goal.dom.x[0], ex) && near(dom.x[1], goal.dom.x[1], ex) && near(dom.y[0], goal.dom.y[0], ey) && near(dom.y[1], goal.dom.y[1], ey) && near(uptoNow, goal.upto, 0.005);
    if (done) { dom = { x: goal.dom.x.slice(), y: goal.dom.y.slice() }; uptoNow = goal.upto; }
    draw();
    if (!done) raf = requestAnimationFrame(frame);
    else lastT = 0;
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };

  function layout() {
    const W = F.W(), H = F.H();
    const svg = F.svg;
    svg.replaceChildren();
    const defs = svgEl('defs', {}, svg);
    const clipId = `len-clip-${slug}`, gradId = `len-ice-${slug}`;
    svgEl('rect', { x: PAD.l, y: PAD.t - 8, width: W - PAD.l - PAD.r + 30, height: H - PAD.t - PAD.b + 10 }, svgEl('clipPath', { id: clipId }, defs));
    const grad = svgEl('linearGradient', { id: gradId, x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    svgEl('stop', { offset: '0%', style: 'stop-color: var(--ice-2); stop-opacity: 0.95' }, grad);
    svgEl('stop', { offset: '100%', style: 'stop-color: var(--ice-2); stop-opacity: 0.22' }, grad);
    // V15: «Zungenlänge» steht jetzt unter dem Diagramm (axisLabel, story.js figNote)
    els.yTicks = Array.from({ length: 8 }, () => ({
      line: svgEl('line', { class: 'ax-grid', x1: PAD.l, x2: W - PAD.r + 20 }, svg),
      text: svgText(svg, { class: 'ax-label', x: PAD.l - 10, 'text-anchor': 'end' }, ''),
    }));
    els.years = svgEl('g', {}, svg);
    els.yearText = new Map();
    for (let yr = y0; yr <= last; yr++) {
      const el = svgText(els.years, { class: 'ax-label', 'text-anchor': 'middle' }, String(yr));
      el.style.display = 'none';
      els.yearText.set(yr, { el, on: false });
    }
    const plot = svgEl('g', { 'clip-path': `url(#${clipId})` }, svg);
    els.zone = svgEl('g', {}, plot);
    els.zoneRect = svgEl('rect', { class: 'c-zone' }, els.zone);
    els.zoneEdge = svgEl('line', { class: 'c-zone-edge' }, els.zone);
    els.zoneText = svgEl('g', {}, els.zone);
    els.zoneT1 = svgText(els.zoneText, { class: 'c-zone-text' }, L(`Zeichne hier weiter bis ${last}`, `Draw on here up to ${last}`));
    els.zoneT2 = svgText(els.zoneText, { class: 'c-zone-sub' }, L('mit der Maus oder dem Finger', 'with the mouse or a finger'));
    els.area = svgEl('path', { class: 'c-area c-area--ice', style: `fill: url(#${gradId})` }, plot);
    els.crowd = svgEl('g', { class: 'c-crowd-g' }, plot);
    els.crowdPaths = [];
    els.zero = svgEl('line', { class: 'ax-zero', x1: PAD.l, x2: W - PAD.r + 20 }, svg);
    els.zeroText = svgText(svg, { class: 'ax-label ax-label--zero', x: PAD.l - 10, 'text-anchor': 'end' }, '0');
    els.line = svgEl('path', { class: 'c-line' }, plot);
    els.dots = pts.map(() => svgEl('circle', { class: 'c-dot' }, plot));
    els.guess = svgEl('path', { class: 'c-guess' }, plot);
    els.gTip = svgEl('circle', { class: 'c-guess-tip', r: 4.5 }, svg);
    els.gLabel = svgText(svg, { class: 'c-guess-label' }, '');
    els.tip = svgEl('circle', { class: 'c-tip', r: 5 }, svg);
    els.tipLabel = svgText(svg, { class: 'c-tip-label' }, '');
    draw();
  }

  // Schätzung zeichnen (aus V4 guessAt): Lücken zwischen Jahren linear füllen
  function guessAt(px, py) {
    const yr = clamp(Math.round(x.inv(px)), cut + 1, last);
    const v = clamp(y.inv(py), lo, cutV + Math.abs(lo) * 0.05);
    const known = Object.keys(guess).map(Number).filter((q) => guess[q] != null);
    const lastK = Math.max(cut, ...known);
    const lastV = lastK === cut ? cutV : guess[lastK];
    const to = Math.min(last, yr);
    if (to > lastK) for (let q = lastK + 1; q <= to; q++) guess[q] = lastV + ((v - lastV) * (q - lastK)) / (to - lastK);
    else guess[to] = v;
    update();
    draw();
  }
  const localPt = (e) => { const r = chartEl.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };

  return {
    id: 'length', view: 'length', height: 560,
    axisLabel: L('Zungenlänge, verglichen mit der ersten Messung', 'Tongue length compared with the first measurement'),
    caption: null,   // V8: keine Zeile über dem Diagramm (Feedback mit Screenshot)
    guide: 'length',
    steps, until,
    /**
     * V14: Weiter geht es erst mit einer fertigen Linie (bis zum letzten Jahr, auch über den Regler). Gilt nur, wenn
     * man vom Zeichnen her kommt (lastI ≤ DRAW), nicht bei einem Sprung über einen Link. story.js scrollt zurück.
     */
    maxP() {
      // V15: pro Gletscher einmal fertig zeichnen (Merker gilt für den Besuch), egal wie man ankommt; danach frei
      if (wasDrawn() || hasGuessAll()) return null;
      return until[DRAW] - 0.004;
    },
    onBlocked() {
      if (!els.uis) return;
      for (const u of els.uis) {
        u.gate.hidden = false;
        u.gate.textContent = L(`Zeichne zuerst deine Linie bis ${last} (oder nimm den Regler). Dann geht es weiter.`, `First draw your line up to ${last} (or use the slider). Then you can continue.`);
        u.gate.classList.remove('is-nudge'); void u.gate.offsetWidth; u.gate.classList.add('is-nudge');
      }
    },
    mount(b, a) {
      box = b; api = a;
      box.replaceChildren();
      box.classList.add('len-box');
      stageEl = box.closest('.stage');
      chartEl = h('div', { class: 'len-chart' });
      mapEl = h('div', { class: 'len-map', role: 'group', 'aria-label': L(`Karte: eine Strecke von ${len(real)} ab dem Zürich HB Richtung ${goalPlace.name}`, `Map: a distance of ${len(real)} from Zurich HB towards ${goalPlace.name}`) });
      box.append(chartEl, mapEl);
      F = mountFrame(chartEl, () => layout());
      hsb = hotspotButtons(F.layer, list, { label: (hs) => String(hs.year), aria: ariaFor('length'), onClick: (hs, btn) => onHotspot('length', hs.id, btn) });
      goal = target(0, 0);
      dom = { x: goal.dom.x.slice(), y: goal.dom.y.slice() };
      uptoNow = goal.upto;
      layout();
      mountUi();
      setTexts();
      chartEl.addEventListener('pointerdown', (e) => {
        if (store.lrevealed || curI !== DRAW || e.target.closest('.hs')) return;
        drawing = true;
        chartEl.setPointerCapture(e.pointerId);
        guessAt(...localPt(e));
        e.preventDefault();
      });
      chartEl.addEventListener('pointermove', (e) => { if (drawing) guessAt(...localPt(e)); });
      const end = () => { if (!drawing) return; drawing = false; draw(); setTexts(); };
      chartEl.addEventListener('pointerup', end);
      chartEl.addEventListener('pointercancel', end);
    },
    resize() { if (F) { F.measure(); layout(); } map?.resize(); },
    render(p, i) {
      curP = p; curI = i;
      // Wer ohne «Prüfen» weiterscrollt, bekommt die Auflösung trotzdem (sonst bleibt die Story hängen)
      if (i >= MEAS && lastI <= DRAW && lastI >= 0 && !store.lrevealed) reveal();
      if (i === MAP && !map) buildMap();
      if (i >= MAP && !store.lrevealed) reveal();
      lastI = i;
      box.classList.toggle('is-map', i === MAP);
      // beim Zeichnen bekommt das Diagramm mehr Platz
      stageEl?.classList.toggle('is-wide', i === DRAW || i === MEAS);
      if (map) {
        // V12: das Jahr läuft mit dem Scrollen von der ersten bis zur letzten Messung
        const t = clamp((p - until[MEAS]) / ((1 - until[MEAS]) * 0.78));
        const yr = y0 + (last - y0) * (reduce ? 1 : ease(t) * 0.25 + t * 0.75);
        routeS = sAt(yr); routeYear = String(Math.round(yr));
        map.setRoute(routeS, routeYear);
      }
      goal = target(p, i);
      kick();
    },
    button: (id) => hsb?.button(id),
    setActive: (id) => hsb?.active(id),
    destroy() { cancelAnimationFrame(raf); raf = 0; },
  };
}
