// Kapitel «Lebenserwartung» (V7): Wie lange lebt der Gletscher noch? 100 % = sein Eis heute (2025).
// Drei Linien nach den IPCC-Szenarien, als Ampel: grün SSP1-2.6 (Pariser Ziele), orange SSP2-4.5 (Mittel),
// rot SSP5-8.5 (Worst Case). Median von 12 Klimamodellen, der helle Streifen ist die Spanne der mittleren
// zwei Drittel. Quelle: GloGEM pro Gletscher (Zekollari et al. 2024), scripts/szenarien.py → data/szenarien.json.
// «Tot» heisst: Der Median fällt unter 10 % des heutigen Eises.
//   0  Achsen erklären   1 grün   2 orange   3 rot   4  Lebenserwartung, Punkte zum Anklicken
// Pizol: Er gilt seit 2022 als erloschen. Statt Szenarien die gemessene Fläche bis zum Ende.

import { L } from '../i18n.js';
import { fmt, clamp, lerp, svgEl, svgText } from '../util.js';
import { SSP } from '../config.js';
import { scale, ticks, mountFrame, pathOf, hotspotButtons, alignNote } from './frame.js';

const PAD = { l: 64, r: 120, t: 40, b: 30 };
const round5 = (y) => Math.round(y / 5) * 5;

export function futureChapter(ctx) {
  return ctx.slug === 'pizol' ? extinct(ctx) : lifeExpectancy(ctx);
}

/** Lebenserwartung als Satzteil: «um 2070 praktisch verschwunden» oder «2100 noch 34 %» */
export function fate(s) {
  return s.tot
    ? L(`um ${round5(s.tot)} praktisch verschwunden`, `practically gone around ${round5(s.tot)}`)
    : L(`2100 noch ${fmt(s.rest_2100)}\u00a0% übrig`, `${fmt(s.rest_2100)}\u00a0% left in 2100`);
}

function lifeExpectancy({ data, slug, ariaFor, onHotspot }) {
  const Z = data.szenarien, g = Z.gletscher[slug];
  const years = Z.jahre, base = Z.basis, thr = Z.schwelle * 100;
  const sc = (k) => g.szenarien[k];
  const [green, orange, red] = SSP.map((s) => ({ ...s, d: sc(s.key) }));

  const scenText = (s) => (s.d.tot
    ? L(`<b>${s.name}</b> (${s.ipcc}): ${s.what} Dann bin ich <b>um ${round5(s.d.tot)} praktisch verschwunden</b>.`, `<b>${s.nameEn}</b> (${s.ipcc}): ${s.whatEn} Then I am <b>practically gone around ${round5(s.d.tot)}</b>.`)
    : L(`<b>${s.name}</b> (${s.ipcc}): ${s.what} Dann sind 2100 noch <b>${fmt(s.d.rest_2100)}\u00a0%</b> meines Eises übrig.`, `<b>${s.nameEn}</b> (${s.ipcc}): ${s.whatEn} Then <b>${fmt(s.d.rest_2100)}\u00a0%</b> of my ice is left in 2100.`));
  const allDie = [green, orange, red].every((s) => s.d.tot);
  const lastStep = red.d.tot
    ? {
      title: L(`Im schlimmsten Fall bis etwa ${round5(red.d.tot)}.`, `In the worst case until about ${round5(red.d.tot)}.`),
      text: allDie
        ? L(`Selbst mit den Pariser Zielen bin ich um ${round5(green.d.tot)} praktisch verschwunden. Wie schnell es geht, entscheidet das Klima. Klick auf einen Punkt für die Zahlen.`, `Even with the Paris targets I am practically gone around ${round5(green.d.tot)}. How fast it happens depends on the climate. Click a dot for the numbers.`)
        : L(`Mit den Pariser Zielen bleiben 2100 noch ${fmt(green.d.rest_2100)}\u00a0% von mir, im schlimmsten Fall bin ich um ${round5(red.d.tot)} weg. Den Unterschied macht das Klima. Klick auf einen Punkt für die Zahlen.`, `With the Paris targets ${fmt(green.d.rest_2100)}\u00a0% of me is left in 2100; in the worst case I am gone around ${round5(red.d.tot)}. The climate makes the difference. Click a dot for the numbers.`),
    }
    : {
      title: L('Wie viel von mir bleibt.', 'How much of me remains.'),
      text: L(`Den Unterschied macht das Klima: 2100 bleiben zwischen ${fmt(green.d.rest_2100)}\u00a0% und ${fmt(red.d.rest_2100)}\u00a0% von mir. Klick auf einen Punkt für die Zahlen.`, `The climate makes the difference: in 2100 between ${fmt(green.d.rest_2100)}\u00a0% and ${fmt(red.d.rest_2100)}\u00a0% of me remains. Click a dot for the numbers.`),
    };
  const steps = [
    {
      title: L('Meine Lebenserwartung.', 'My life expectancy.'),
      text: L(
        `Wie lange lebe ich noch? Oben links, bei <b>100 %</b>, steht mein Eis heute (${base}). Jede Linie zeigt, wie viel davon in einem Klimaszenario übrig bleibt. Eine Modellrechnung, keine Messung.`,
        `How long will I live? At the top left, at <b>100 %</b>, is my ice today (${base}). Each line shows how much of it remains in a climate scenario. A model calculation, not a measurement.`,
      ),
    },
    { title: L('Grün: Pariser Ziele.', 'Green: Paris targets.'), text: scenText(green) },
    { title: L('Orange: Mittel.', 'Orange: middle road.'), text: scenText(orange) },
    { title: L('Rot: Worst Case.', 'Red: worst case.'), text: scenText(red) },
    lastStep,
  ];
  const until = [0.18, 0.38, 0.58, 0.78, 1.01];
  const list = data[slug].hotspots.future;

  let F, x, y, hsb, curI = 0, curP = 0;
  const els = {};
  const pt = (yr, v) => [x(yr), y(v)];
  function upto(i) {
    // Linie i (0 grün, 1 orange, 2 rot) wächst in ihrem Schritt von heute bis 2100
    const step = i + 1;
    if (curI < step) return null;
    if (curI > step) return 2100;
    const s0 = until[step - 1];
    return lerp(base, 2100, clamp((curP - s0) / ((until[step] - s0) * 0.8)));
  }

  function layout() {
    const W = F.W(), H = F.H();
    x = scale(base, 2100, PAD.l, W - PAD.r);
    y = scale(108, 0, PAD.t, H - PAD.b);
    const svg = F.svg;
    svg.replaceChildren();
    for (const v of [25, 50, 75, 100]) {
      svgEl('line', { class: 'ax-grid', x1: PAD.l, x2: W - PAD.r, y1: y(v), y2: y(v) }, svg);
      svgText(svg, { class: 'ax-label', x: PAD.l - 10, y: y(v) + 4, 'text-anchor': 'end' }, `${v} %`);
    }
    // V15: Beschriftung der y-Achse steht jetzt unter dem Diagramm (axisLabel, story.js figNote)
    for (const yr of [2025, 2050, 2075, 2100]) if (yr >= base) svgText(svg, { class: 'ax-label', x: x(yr), y: H - 6, 'text-anchor': 'middle' }, String(yr));
    svgEl('line', { class: 'ax-zero', x1: PAD.l, x2: W - PAD.r, y1: y(0), y2: y(0) }, svg);
    svgText(svg, { class: 'ax-label', x: PAD.l - 10, y: y(0) + 4, 'text-anchor': 'end' }, '0 %');
    // Schwelle «praktisch verschwunden»
    svgEl('line', { class: 'thr-line', x1: PAD.l, x2: W - PAD.r, y1: y(thr), y2: y(thr) }, svg);
    // V15 (Handy): im schmalen Diagramm kürzer, sonst läuft der Text in die Linien
    els.thrText = svgText(svg, { class: 'thr-text', x: PAD.l + 6, y: y(thr) - 6 }, W < 560
      ? L(`${thr} %: verschwunden`, `${thr} %: gone`)
      : L(`${thr} %: praktisch verschwunden`, `${thr} %: practically gone`));
    els.series = [green, orange, red].map((s) => {
      const gS = svgEl('g', { class: 'ssp', style: `--c:${s.color}` }, svg);
      return {
        s, band: svgEl('path', { class: 'ssp-band' }, gS), line: svgEl('path', { class: 'ssp-line' }, gS),
        tip: svgEl('circle', { class: 'ssp-tip', r: 4 }, gS), label: svgText(gS, { class: 'ssp-label' }, ''),
        dead: svgEl('g', { class: 'ssp-dead' }, gS),
      };
    });
    els.start = svgEl('circle', { class: 'c-tip', r: 5, cx: x(base), cy: y(100) }, svg);
    els.startLabel = svgText(svg, { class: 'c-tip-label', x: x(base) + 10, y: y(100) - 10 }, L('heute', 'today'));
    draw();
  }

  function draw() {
    if (!F) return;
    els.series.forEach((S, i) => {
      const u = upto(i);
      const d = S.s.d;
      if (u == null) { S.line.setAttribute('d', ''); S.band.setAttribute('d', ''); S.tip.style.opacity = 0; S.label.textContent = ''; S.dead.replaceChildren(); return; }
      const n = years.findIndex((yr) => yr > u);
      const idx = n === -1 ? years.length : n;
      const line = years.slice(0, idx).map((yr, j) => pt(yr, d.median[j]));
      const hiP = years.slice(0, idx).map((yr, j) => pt(yr, d.hi[j]));
      const loP = years.slice(0, idx).map((yr, j) => pt(yr, d.lo[j])).reverse();
      S.line.setAttribute('d', pathOf(line));
      S.band.setAttribute('d', line.length > 1 ? `${pathOf([...hiP, ...loP])}Z` : '');
      const end = line[line.length - 1];
      S.tip.setAttribute('cx', end[0]); S.tip.setAttribute('cy', end[1]);
      S.tip.style.opacity = 1;
      // Beschriftung rechts vom Ende (2100) bzw. an der Spitze
      S.label.setAttribute('x', end[0] + 8);
      S.label.setAttribute('y', end[1] + 4 + (i - 1) * 2);
      // im letzten Schritt tragen die Punkte die Beschriftung
      S.label.textContent = u >= 2099.5 && curI < 4 ? `${L(S.s.name, S.s.nameEn)}: ${fmt(d.rest_2100)}\u00a0%` : '';
      // Marke beim Unterschreiten der Schwelle, sobald die Linie dort ist
      S.dead.replaceChildren();
      if (d.tot && u >= d.tot) {
        const dx = x(d.tot), dy = y(thr);
        svgEl('line', { x1: dx, x2: dx, y1: dy - 18 - i * 16, y2: dy }, S.dead);
        svgText(S.dead, { x: dx, y: dy - 22 - i * 16, 'text-anchor': 'middle' }, `† ~${round5(d.tot)}`);
      }
    });
    // Labels rechts nicht übereinander: von oben nach unten mit Mindestabstand
    const labs = els.series.filter((S) => S.label.textContent).map((S) => ({ S, y: Number(S.label.getAttribute('y')) })).sort((a, b) => a.y - b.y);
    for (let i = 1; i < labs.length; i++) if (labs[i].y - labs[i - 1].y < 16) { labs[i].y = labs[i - 1].y + 16; labs[i].S.label.setAttribute('y', labs[i].y); }
    els.thrText.style.opacity = curI >= 1 ? 1 : 0;
    // Punkte: als Legende unten links (dort ist das Diagramm immer leer: alle Linien beginnen bei 100 %), erst im letzten Schritt
    // V15 (Handy): im schmalen Diagramm laufen dort die Linien, die Schwelle und «† ~2080» durch. Dann stehen die
    // Punkte oben rechts (die Linien sind dort längst unter 60 %), Beschriftung links vom Punkt.
    const narrow = F.W() < 560;
    [green, orange, red].forEach((s, i) => {
      if (narrow) hsb.place(s.key, F.W() - 14, y(100) + i * 26, 'left');
      else hsb.place(s.key, PAD.l + 14, y(42) + i * 30, 'right');
      hsb.show(s.key, curI >= 4);
    });
    hsb.tidy();
    alignNote(F.svg, F.W());   // V15: «Angaben ohne Gewähr» bündig mit der letzten Jahreszahl
  }

  return {
    id: 'future', view: 'future', height: 460,
    axisLabel: L(`Mein Eis in Prozent von heute (${base} = 100 %)`, `My ice as a percentage of today (${base} = 100 %)`),
    caption: null,   // V10: keine Zeile über dem Diagramm (Feedback)
    note: L('Modell GloGEM (Zekollari et al. 2024), keine Messung · Angaben ohne Gewähr', 'GloGEM model (Zekollari et al. 2024), not a measurement · No guarantee'),
    guide: 'future',
    steps, until,
    mount(box) {
      F = mountFrame(box, () => layout());
      hsb = hotspotButtons(F.layer, list, {
        label: (hs) => {
          const s = SSP.find((q) => q.key === hs.id), d = sc(hs.id);
          return `${L(s.name, s.nameEn)}: ${d.tot ? `† ~${round5(d.tot)}` : L(`${fmt(d.rest_2100)}\u00a0% übrig`, `${fmt(d.rest_2100)}\u00a0% left`)}`;
        },
        aria: ariaFor('future'), onClick: (hs, btn) => onHotspot('future', hs.id, btn),
      });
      F.layer.classList.add('hs-pulse');
      layout();
    },
    resize() { if (F) { F.measure(); layout(); } },
    render(p, i) { curI = i; curP = p; draw(); },
    button: (id) => hsb?.button(id),
    setActive: (id) => hsb?.active(id),
  };
}

/** Pizol: kein Szenario mehr, er gilt als erloschen. Gemessene Fläche bis zur letzten Vermessung. */
function extinct({ data, G, ariaFor, onHotspot }) {
  const pts = G.area_points;
  const a0 = pts[0], a1 = pts[pts.length - 1];
  const km2 = (v) => `${fmt(v, 3)} km²`;
  const m = data.szenarien.gletscher.pizol.szenarien;
  const dies = Object.values(m).map((s) => s.tot).filter(Boolean);
  const steps = [
    {
      title: L('Lebenserwartung.', 'Life expectancy.'),
      text: L(
        `Für mich kommt jede Prognose zu spät. ${a0.year} war ich noch ${km2(a0.area_km2)} gross, so viel Fläche wie etwa ${fmt(a0.area_km2 * 1e6 / 7140)} Fussballfelder.`,
        `For me every forecast comes too late. In ${a0.year} I still covered ${km2(a0.area_km2)}, as much area as about ${fmt(a0.area_km2 * 1e6 / 7140)} football pitches.`,
      ),
    },
    {
      title: L('Ich schrumpfte.', 'I shrank.'),
      text: L(
        `${a1.year} waren es noch ${km2(a1.area_km2)}, ${fmt((1 - a1.area_km2 / a0.area_km2) * 100)}\u00a0% weniger als ${a0.year}. Die Linie zeigt jede Vermessung.`,
        `In ${a1.year} only ${km2(a1.area_km2)} was left, ${fmt((1 - a1.area_km2 / a0.area_km2) * 100)}\u00a0% less than in ${a0.year}. The line shows each survey.`,
      ),
    },
    {
      title: L('Erloschen.', 'Extinct.'),
      text: L(
        `Seit 2022 gelte ich als erloschen. In 18 Jahren verlor ich 98 % meines Volumens, ein kleiner Rest liegt unter Schutt (Huss 2025). 2022 gab mir den Rest: wenig Schnee, <b class="t-dust">Saharastaub</b> im Frühling, Hitze ab Mai. Ein Klimamodell (GloGEM) rechnete für mich mit dem Ende zwischen ${Math.min(...dies)} und ${Math.max(...dies)}, je nach Szenario. Ich war schneller. Die Punkte lassen sich anklicken.`,
        `Since 2022 I have been considered extinct. In 18 years I lost 98 % of my volume; a small remnant lies under debris (Huss 2025). 2022 finished me off: little snow, <b class="t-dust">Saharan dust</b> in spring, heat from May. A climate model (GloGEM) expected my end between ${Math.min(...dies)} and ${Math.max(...dies)}, depending on the scenario. I was faster. The dots can be clicked.`,
      ),
    },
  ];
  const until = [0.3, 0.62, 1.01];
  const list = G.hotspots.future;
  const byYear = new Map(pts.map((p) => [p.year, p.area_km2]));
  let F, x, y, hsb, els = {}, curI = 0, curP = 0;

  function layout() {
    const W = F.W(), H = F.H();
    x = scale(a0.year, 2026, 72, W - 120);
    const top = Math.max(...pts.map((q) => q.area_km2)) * 1.12;
    y = scale(top, 0, 40, H - 30);
    F.svg.replaceChildren();
    for (const v of ticks(0, top, 4)) {
      if (v === 0) continue;
      svgEl('line', { class: 'ax-grid', x1: 72, x2: W - 120, y1: y(v), y2: y(v) }, F.svg);
      svgText(F.svg, { class: 'ax-label', x: 62, y: y(v) + 4, 'text-anchor': 'end' }, `${fmt(v, 2)} km²`);
    }
    for (const yr of [1960, 1980, 2000, 2020]) svgText(F.svg, { class: 'ax-label', x: x(yr), y: H - 6, 'text-anchor': 'middle' }, String(yr));
    els.area = svgEl('path', { class: 'c-area' }, F.svg);
    svgEl('line', { class: 'ax-zero', x1: 72, x2: W - 120, y1: y(0), y2: y(0) }, F.svg);
    svgText(F.svg, { class: 'ax-label', x: 62, y: y(0) + 4, 'text-anchor': 'end' }, '0');
    els.line = svgEl('path', { class: 'c-line' }, F.svg);
    els.end = svgEl('g', { class: 'ssp-dead is-extinct' }, F.svg);
    const yEnd = y(a1.area_km2) - 36;
    svgEl('line', { x1: x(2022), x2: x(2022), y1: y(0), y2: yEnd + 6 }, els.end);
    svgText(els.end, { x: x(2022) + 6, y: yEnd, 'text-anchor': 'start' }, L('† erloschen 2022', '† extinct 2022'));
    draw();
  }
  function draw() {
    if (!F) return;
    const W = F.W();
    const upto = curI === 0 ? a0.year : curI === 1 ? lerp(a0.year, a1.year, clamp((curP - until[0]) / ((until[1] - until[0]) * 0.85))) : a1.year;
    const line = [];
    for (let i = 0; i < pts.length; i++) {
      const q = pts[i];
      if (q.year > upto) {
        const a = pts[i - 1];
        line.push([x(upto), y(lerp(a.area_km2, q.area_km2, (upto - a.year) / (q.year - a.year)))]);
        break;
      }
      line.push([x(q.year), y(q.area_km2)]);
    }
    els.line.setAttribute('d', pathOf(line));
    els.area.setAttribute('d', `${pathOf([[x(a0.year), y(0)], ...line, [line[line.length - 1][0], y(0)]])}Z`);
    els.end.style.opacity = curI >= 2 ? 1 : 0;
    for (const hs of list) {
      const v = byYear.get(hs.year);
      if (v == null) continue;
      const px = x(hs.year);
      hsb.place(hs.id, px, y(v), px > W - 190 ? 'left' : 'right');
      hsb.show(hs.id, hs.year <= upto + 0.01 && curI >= 1);
    }
    hsb.tidy();
    alignNote(F.svg, F.W());   // V15: «Angaben ohne Gewähr» bündig mit der letzten Jahreszahl
  }
  return {
    id: 'future', view: 'future', height: 320,
    axisLabel: L('Meine Fläche in km²', 'My area in km²'),
    caption: null,   // V10: keine Zeile über dem Diagramm (Feedback)
    guide: ['Für mich gibt es keine Szenarien mehr: Ich gelte seit 2022 als erloschen. Die Linie zeigt meine gemessene Fläche bei jeder Vermessung, von 1961 bis zur letzten.', 'There are no scenarios left for me: I have been considered extinct since 2022. The line shows my measured area at each survey, from 1961 to the last.'],
    steps, until,
    mount(box) {
      F = mountFrame(box, () => layout());
      hsb = hotspotButtons(F.layer, list, { label: (hs) => String(hs.year), aria: ariaFor('future'), onClick: (hs, btn) => onHotspot('future', hs.id, btn) });
      layout();
    },
    resize() { if (F) { F.measure(); layout(); } },
    render(p, i) { curI = i; curP = p; draw(); },
    button: (id) => hsb?.button(id),
    setActive: (id) => hsb?.active(id),
  };
}
