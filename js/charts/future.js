// Kapitel «Was bleibt».
// Aletsch: 100 Quadrate = sein Eis beim Start der Modellrechnung (2017). Pro Schritt ein Szenario von
//   Jouvet & Huss (2019): Klima wie heute, Pariser Ziele, mittlere, sehr hohe Emissionen. Verlorene
//   Quadrate werden hell, von der Zunge (unten) her. Quelle und Werte: data/extern.json.
// Andere: gemessene Fläche bei jeder Vermessung (GLAMOS Volumen), Linie wächst beim Scrollen.

import { L } from '../i18n.js';
import { fmt, clamp, lerp, svgEl, svgText } from '../util.js';
import { PAD, scale, ticks, mountFrame, pathOf, hotspotButtons } from './frame.js';

const SCEN = ['now', 'paris', 'mid', 'high'];
const SCEN_SHORT = {
  now: () => L('Klima wie heute', 'Climate as today'),
  paris: () => L('Pariser Ziele', 'Paris targets'),
  mid: () => L('Mittlere Emissionen', 'Medium emissions'),
  high: () => L('Sehr hohe Emissionen', 'Very high emissions'),
};

export function futureChapter(ctx) {
  return ctx.slug === 'aletsch' ? scenarios(ctx) : areas(ctx);
}

function scenarios({ data, short, ariaFor, onHotspot }) {
  const v = data.scenarios.werte;
  const lostOf = (k) => (v[k] == null ? 97 : v[k]); // «nur kleine Eisreste»: als 97 gezeichnet, im Text ohne Zahl
  const steps = [
    { k: 'now', title: L('Schon festgelegt.', 'Already settled.'), text: L(`Selbst wenn das Klima so bliebe wie 2008 bis 2018, ginge bis 2100 etwa <b>die Hälfte</b> des Eises verloren. Eine Modellrechnung, keine Messung.`, `Even if the climate stayed as it was in 2008 to 2018, about <b>half</b> of the ice would be gone by 2100. A model calculation, not a measurement.`) },
    { k: 'paris', title: L('Mit den Pariser Zielen.', 'With the Paris targets.'), text: L(`Hält die Welt die Klimaziele ein, verliert der ${short} bis 2100 rund <b>${v.paris} %</b> seines Eises.`, `If the world meets the climate targets, the ${short} loses about <b>${v.paris} %</b> of its ice by 2100.`) },
    { k: 'mid', title: L('Weiter wie bisher.', 'Carrying on.'), text: L(`Mit mittleren Emissionen sind es im Median <b>${v.mid} %</b>, je nach Rechnung ${v.mid_spanne[0]} bis ${v.mid_spanne[1]} %.`, `With medium emissions it is a median of <b>${v.mid} %</b>, ${v.mid_spanne[0]} to ${v.mid_spanne[1]} % depending on the run.`) },
    { k: 'high', title: L('Oder fast nichts.', 'Or almost nothing.'), text: L('Mit sehr hohen Emissionen bleiben bis 2100 nur kleine Eisreste in den höchsten Lagen. Die Punkte im Diagramm öffnen die Szenarien.', 'With very high emissions only small remnants of ice remain in the highest parts by 2100. The dots in the chart open the scenarios.') },
  ];
  const until = [0.25, 0.5, 0.75, 1.01];
  const list = data.aletsch.hotspots.future;
  let F, hsb, sq = [], label, curI = 0;

  function layout() {
    const W = F.W(), H = F.H();
    const side = Math.min(H - 40, W - 230);
    const cell = side / 10, gap = Math.max(2, cell * 0.12);
    const x0 = 0, y0 = (H - side) / 2;
    F.svg.replaceChildren();
    sq = [];
    // Reihenfolge des Verlusts: unten zuerst (Zunge), in jeder Reihe von links
    for (let i = 0; i < 100; i++) {
      const row = 9 - Math.floor(i / 10), col = i % 10;
      sq.push(svgEl('rect', { class: 'sq', x: x0 + col * cell, y: y0 + row * cell, width: cell - gap, height: cell - gap }, F.svg));
    }
    label = svgText(F.svg, { class: 'sq-label', x: x0, y: y0 - 12 }, '');
    const lx = x0 + side + 28;
    SCEN.forEach((k, i) => hsb.place(k, lx, y0 + 12 + i * Math.min(56, side / 4.5), 'right'));
    draw();
  }
  function draw() {
    if (!F) return;
    const k = steps[curI].k;
    const lost = lostOf(k);
    sq.forEach((r, i) => r.classList.toggle('lost', i < lost));
    label.textContent = v[k] == null
      ? L('2100: nur kleine Reste', '2100: only small remnants')
      : L(`2100: ${100 - lost} von 100 Teilen bleiben`, `2100: ${100 - lost} of 100 parts remain`);
    SCEN.forEach((s, i) => hsb.show(s, i <= curI));
    hsb.active(k);
  }
  return {
    id: 'future', view: 'future', height: 380,
    caption: L('Eis des Aletsch beim Start der Modellrechnung (2017) = 100 Quadrate. Jouvet & Huss (2019)', 'Aletsch ice at the start of the model run (2017) = 100 squares. Jouvet & Huss (2019)'),
    guide: 'future',
    steps, until,
    mount(box) {
      F = mountFrame(box);
      hsb = hotspotButtons(F.layer, list, { label: (hs) => SCEN_SHORT[hs.id](), aria: ariaFor('future'), onClick: (hs, btn) => onHotspot('future', hs.id, btn) });
      layout();
    },
    resize() { if (F) layout(); },
    render(p, i) { curI = i; draw(); },
    button: (id) => hsb?.button(id),
    setActive: () => {},
  };
}

function areas({ G, short, ariaFor, onHotspot }) {
  const pts = G.area_points;
  const a0 = pts[0], a1 = pts[pts.length - 1];
  const pct = (1 - a1.area_km2 / a0.area_km2) * 100;
  const km2 = (v) => `${fmt(v, v < 1 ? 3 : 1)} km²`;
  // Wuchs er zwischendurch? Dann sagt der Text das, statt «jede Vermessung fand weniger»
  const top = pts.reduce((m, q) => (q.area_km2 > m.area_km2 ? q : m), a0);
  const shrinking = pts.every((q, i) => i === 0 || q.area_km2 <= pts[i - 1].area_km2);
  const after = shrinking
    ? L('Jede Vermessung danach fand weniger.', 'Every survey after that found less.')
    : top.year === a0.year
      ? L('Danach wurde er fast bei jeder Vermessung kleiner.', 'After that it got smaller at almost every survey.')
      : L(`Bis ${top.year} wuchs er noch auf ${km2(top.area_km2)}, danach schrumpfte er.`, `Until ${top.year} it still grew to ${km2(top.area_km2)}; after that it shrank.`);
  const steps = [
    {
      title: L('Was bleibt.', 'What remains.'),
      text: L(
        `${a0.year} wurde der ${short} zum ersten Mal genau vermessen: <b>${km2(a0.area_km2)}</b> Eis. ${after}`,
        `In ${a0.year} the ${short} was surveyed precisely for the first time: <b>${km2(a0.area_km2)}</b> of ice. ${after}`,
      ),
    },
    {
      title: L(`${fmt(pct)} % weg.`, `${fmt(pct)} % gone.`),
      text: L(
        `${a1.year}: noch ${km2(a1.area_km2)}. Von der Fläche aus dem Jahr ${a0.year} fehlen <b>${fmt(pct)} %</b>. Die Punkte im Diagramm lassen sich anklicken.`,
        `${a1.year}: ${km2(a1.area_km2)} left. Of the ${a0.year} area, <b>${fmt(pct)} %</b> is missing. The dots in the chart can be clicked.`,
      ),
    },
  ];
  const until = [0.55, 1.01];
  const list = G.hotspots.future;
  const byYear = new Map(pts.map((p) => [p.year, p.area_km2]));
  let F, x, y, hsb, els = {}, curI = 0, lastP = 0;
  function layout() {
    const W = F.W(), H = F.H();
    x = scale(a0.year, a1.year, PAD.l, W - PAD.r);
    const top = Math.max(...pts.map((q) => q.area_km2)) * 1.08;
    y = scale(top, 0, PAD.t, H - PAD.b);
    F.svg.replaceChildren();
    for (const v of ticks(0, top, 4)) {
      if (v === 0) continue;
      svgEl('line', { class: 'ax-grid', x1: PAD.l, x2: W - PAD.r, y1: y(v), y2: y(v) }, F.svg);
      svgText(F.svg, { class: 'ax-label', x: PAD.l - 10, y: y(v) + 4, 'text-anchor': 'end' }, fmt(v, v < 1 && v > 0 ? 2 : 0));
    }
    // Jahreszahlen nur, wo Platz ist (die letzte immer)
    let lastX = Infinity;
    for (const q of [...pts].reverse()) {
      if (lastX - x(q.year) < 44) continue;
      svgText(F.svg, { class: 'ax-label', x: x(q.year), y: H - 6, 'text-anchor': 'middle' }, String(q.year));
      lastX = x(q.year);
    }
    els.area = svgEl('path', { class: 'c-area' }, F.svg);
    svgEl('line', { class: 'ax-zero', x1: PAD.l, x2: W - PAD.r, y1: y(0), y2: y(0) }, F.svg);
    svgText(F.svg, { class: 'ax-label', x: PAD.l - 10, y: y(0) + 4, 'text-anchor': 'end' }, '0 km²');
    els.line = svgEl('path', { class: 'c-line' }, F.svg);
    draw(lastP);
  }
  function draw(p) {
    lastP = p;
    if (!F) return;
    const upto = curI === 0 ? lerp(a0.year, a1.year, clamp(p / (until[0] * 0.9))) : a1.year;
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
    const W = F.W();
    for (const hs of list) {
      const v = byYear.get(hs.year);
      if (v == null) continue;
      const px = x(hs.year);
      hsb.place(hs.id, px, y(v), px > W - PAD.r - 70 ? 'left' : 'right');
      hsb.show(hs.id, hs.year <= upto + 0.01);
    }
    hsb.tidy();
  }
  return {
    id: 'future', view: 'future', height: 260,
    caption: L(`Fläche des ${short} bei jeder Vermessung (km²)`, `${short} area at each survey (km²)`),
    guide: 'future',
    steps, until,
    mount(box) {
      F = mountFrame(box);
      hsb = hotspotButtons(F.layer, list, { label: (hs) => String(hs.year), aria: ariaFor('future'), onClick: (hs, btn) => onHotspot('future', hs.id, btn) });
      layout();
    },
    resize() { if (F) layout(); },
    render(p, i) { curI = i; draw(p); },
    button: (id) => hsb?.button(id),
    setActive: (id) => hsb?.active(id),
  };
}
