// Kapitel «Plus und Minus» (V7): ein Balken pro Jahr, nach oben Zuwachs (eisblau), nach unten Verlust (grau).
// Das Diagramm baut sich Schritt für Schritt auf und erklärt sich dabei:
//   0  nur der erste Balken: «1 Balken = 1 Jahr»
//   1  Zoom-out, die nächsten drei Balken kommen dazu: nach oben Zuwachs, nach unten Verlust
//   2  das ganze Diagramm wächst von links nach rechts
//   3  das letzte Plus (Zoom auf die Minus-Serie, Klammer)       4  das Rekordjahr (rot, Zoom-in)
//   5  «Weitere Highlights entdecken»: Punkte (data/<slug>.json → hotspots.bars) zum Anklicken
// Der Zoom ist eine x-Domäne, die weich zum Ziel des Schritts gleitet (eigene Bildschleife, schläft im Stillstand).
// Die y-Achse bleibt fest, damit die Balken in jedem Schritt vergleichbar sind.

import { L } from '../i18n.js';
import { fmt, signed, clamp, lerp, svgEl, svgText, prefersReducedMotion } from '../util.js';
import { layer } from '../data.js';
import { ticks, mountFrame, hotspotButtons } from './frame.js';

const PAD = { l: 56, r: 24, t: 54, b: 30 };
const m2 = (v) => `${signed(v, Math.abs(v) < 10 ? 2 : 1)} m`;

export function barsChapter({ G, short, ariaFor, onHotspot }) {
  const S = G.summary, mb = G.massbalance;
  const first = S.first, last = S.last, n = S.n;
  const worst = S.worst[0];
  const lp = S.last_positive_year;
  const nPos = S.positive_years.length;
  const vals = mb.map((x) => x.annual_mm / 1000);
  const lo = Math.min(...vals) * 1.1, hi = Math.max(0.25, ...vals) * 1.25;
  const v0 = mb[0].annual_mm / 1000;
  const firstFour = mb.slice(0, 4);
  const up4 = firstFour.filter((x) => x.annual_mm > 0).length;
  const list = G.hotspots.bars;

  const steps = [
    {
      title: L('1 Balken = 1 Jahr.', '1 bar = 1 year.'),
      text: L(
        `Das ist ${first}, das erste Jahr, in dem der ${short} gewogen wurde. Der Balken zeigt, was am Ende des Jahres unter dem Strich blieb: <b>${m2(v0)}</b> Wasser, über den ganzen Gletscher verteilt.`,
        `This is ${first}, the first year the ${short} was weighed. The bar shows what was left at the end of the year: <b>${m2(v0)}</b> of water, spread across the whole glacier.`,
      ),
    },
    {
      title: L('Oben Zuwachs, unten Verlust.', 'Up is gain, down is loss.'),
      text: L(
        `Kam im Winter mehr Schnee, als im Sommer wegschmolz, zeigt der Balken nach oben. Sonst nach unten. ${up4 === 0 ? `Schon die ersten vier Jahre gingen alle nach unten.` : up4 === 4 ? `Die ersten vier Jahre gingen alle nach oben.` : `Von den ersten vier Jahren gingen ${up4} nach oben.`}`,
        `If more snow fell in winter than melted in summer, the bar points up. Otherwise down. ${up4 === 0 ? 'Even the first four years all pointed down.' : up4 === 4 ? 'The first four years all pointed up.' : `Of the first four years, ${up4} pointed up.`}`,
      ),
    },
    {
      title: n >= 100 ? L(`Alle ${n} Jahre.`, `All ${n} years.`) : L(`Alle ${n} Messjahre.`, `All ${n} measured years.`),
      text: nPos
        ? L(`So sieht die ganze Reihe aus, ${first} bis ${last}. <b>${nPos} von ${n}</b> Jahren waren ein Plus. Rechts werden die Balken länger.`, `This is the whole record, ${first} to ${last}. <b>${nPos} of ${n}</b> years were a gain. To the right the bars get longer.`)
        : L(`So sieht die ganze Reihe aus, ${first} bis ${last}. Kein einziger Balken zeigt nach oben.`, `This is the whole record, ${first} to ${last}. Not a single bar points up.`),
    },
    lp
      ? {
        title: L(`Das letzte Plus: ${lp}.`, `The last gain: ${lp}.`),
        text: S.negative_streak_years > 1
          ? L(`Seither war jedes Jahr ein Minus, <b>${S.negative_streak_years} Jahre in Folge</b>.`, `Every year since has been a loss, <b>${S.negative_streak_years} years in a row</b>.`)
          : L(`Danach kam nur noch ${last} dazu, ein Minus.`, `Only ${last} came after, a loss.`),
      }
      : {
        title: L('Kein einziges Plus.', 'Not a single gain.'),
        text: L(`In allen ${n} Messjahren, ${first} bis ${last}, hat der ${short} verloren.`, `In all ${n} measured years, ${first} to ${last}, the ${short} lost ice.`),
      },
    {
      title: L(`Rekord: ${worst.year}.`, `Record: ${worst.year}.`),
      text: L(
        `${worst.year} verlor der ${short} eine Wasserschicht von <b>${layer(Math.abs(worst.annual_mm))}</b>, über den ganzen Gletscher verteilt. Kein Jahr seit ${first} war schlimmer.`,
        `In ${worst.year} the ${short} lost a layer of water <b>${layer(Math.abs(worst.annual_mm))}</b> deep across the whole glacier. No year since ${first} was worse.`,
      ),
    },
    {
      title: L('Weitere Highlights entdecken.', 'Discover more highlights.'),
      text: L(
        `Die Punkte im Diagramm markieren besondere Jahre. <b>Klick auf einen Punkt</b>, um mehr zu erfahren: was in dem Jahr geschah und wie es im Vergleich dasteht.`,
        `The dots in the chart mark special years. <b>Click a dot</b> to find out more: what happened that year and how it compares.`,
      ),
    },
  ];
  const until = [0.13, 0.3, 0.5, 0.66, 0.82, 1.01];
  const full = [first - 0.6, last + 0.6];
  const clampDom = ([a, b]) => { const w = b - a; a = Math.max(full[0], Math.min(a, full[1] - w)); return [a, a + w]; };

  /** Ausschnitt (Jahre) pro Schritt */
  function domOf(i) {
    switch (i) {
      case 0: return [first - 2.5, first + 2.5];
      case 1: return [first - 0.8, first + 7.5];
      case 3: return lp ? clampDom([Math.max(first - 0.6, lp - 6.5), last + 0.6]) : full;
      case 4: return clampDom([worst.year - 7.5, worst.year + 7.5]);
      default: return full;
    }
  }
  const ease = (t) => t * t * (3 - 2 * t);
  /**
   * Ziel je nach Scroll: Der Zoom vom Ausschnitt des letzten Schritts zum neuen läuft in den ersten 45 % des
   * Schritts mit dem Scroll mit (rückwärts genauso), danach steht er. Auch das Wachsen der Balken folgt dem Scroll.
   */
  function target(p, i) {
    const s0 = i > 0 ? until[i - 1] : 0, t = clamp((p - s0) / ((until[i] > 1 ? 1 : until[i]) - s0));
    const A = domOf(Math.max(0, i - 1)), B = domOf(i), k = i === 0 ? 1 : ease(clamp(t / 0.45));
    const dom = [lerp(A[0], B[0], k), lerp(A[1], B[1], k)];
    const upto = i === 0 ? first : i === 1 ? first + 3 * ease(clamp((t - 0.2) / 0.7)) : i === 2 ? lerp(first + 3, last, clamp(t / 0.85)) : last;
    return { dom, upto };
  }

  let F, x, y, hsb, svg, gPlot, bars = [], els = {}, curI = 0, curP = 0;
  let dom = null, goal = null, raf = 0, lastT = 0, upto = first;
  const reduce = prefersReducedMotion();

  function layout() {
    const W = F.W(), H = F.H();
    svg = F.svg;
    svg.replaceChildren();
    y = (v) => PAD.t + ((hi - v) / (hi - lo)) * (H - PAD.t - PAD.b);
    const defs = svgEl('defs', {}, svg);
    const cp = svgEl('clipPath', { id: `bars-clip-${G.slug}` }, defs);
    svgEl('rect', { x: PAD.l, y: 0, width: W - PAD.l - PAD.r, height: H }, cp);
    for (const v of ticks(lo, hi, 5)) {
      if (Math.abs(v) < 1e-9) continue;
      svgEl('line', { class: 'ax-grid', x1: PAD.l, x2: W - PAD.r, y1: y(v), y2: y(v) }, svg);
      svgText(svg, { class: 'ax-label', x: PAD.l - 10, y: y(v) + 4, 'text-anchor': 'end' }, `${signed(v, Number.isInteger(v) ? 0 : 1)} m`);
    }
    // y-Achse in Worten, gleich über dem Diagramm
    svgText(svg, { class: 'ax-title', x: PAD.l - 10, y: 16 }, L('Meter Wasser pro Jahr, über den ganzen Gletscher', 'Metres of water per year, across the whole glacier'));
    els.years = svgEl('g', {}, svg);
    els.yearText = new Map();
    for (let yr = first; yr <= last; yr++) {
      const el = svgText(els.years, { class: 'ax-label', 'text-anchor': 'middle' }, String(yr));
      el.style.display = 'none';
      els.yearText.set(yr, { el, on: false });
    }
    gPlot = svgEl('g', { 'clip-path': `url(#bars-clip-${G.slug})` }, svg);
    bars = mb.map((m) => ({ m, v: m.annual_mm / 1000, r: svgEl('rect', { class: m.annual_mm > 0 ? 'bar-pos' : 'bar-neg' }, gPlot) }));
    els.bracket = svgEl('path', { class: 'bracket' }, svg);
    els.bracketText = svgText(svg, { class: 'c-zone-text', 'text-anchor': 'middle' }, lp ? L(`${last - lp} Jahre Minus`, `${last - lp} years of loss`) : L(`${n} von ${n} Jahren Minus`, `${n} of ${n} years of loss`));
    svgEl('line', { class: 'ax-zero', x1: PAD.l, x2: W - PAD.r, y1: y(0), y2: y(0) }, svg);
    svgText(svg, { class: 'ax-label', x: PAD.l - 10, y: y(0) + 4, 'text-anchor': 'end' }, '0 m');
    // Erklärung im Diagramm: nach oben Zuwachs, nach unten Verlust
    els.explain = svgEl('g', { class: 'bars-explain' }, svg);
    // rechts, wo in Schritt 1 noch keine Balken stehen
    // oben und unten rechts im Diagramm, wo in Schritt 1 und 2 keine Balken stehen
    svgText(els.explain, { class: 'ex-up', x: W - PAD.r - 4, y: PAD.t + 14, 'text-anchor': 'end' }, L('↑ Zuwachs: mehr Schnee als Schmelze', '↑ Gain: more snow than melt'));
    svgText(els.explain, { class: 'ex-down', x: W - PAD.r - 4, y: H - PAD.b - 10, 'text-anchor': 'end' }, L('↓ Verlust: mehr Schmelze als Schnee', '↓ Loss: more melt than snow'));
    els.note = svgText(svg, { class: 'bar-note', 'text-anchor': 'middle' }, '');
    draw();
  }

  function draw() {
    if (!F) return;
    const W = F.W();
    const [a, b] = dom;
    x = (yr) => PAD.l + ((yr - a) / (b - a)) * (W - PAD.l - PAD.r);
    const unit = x(1) - x(0);
    const bw = Math.max(1, Math.min(unit * 0.72, 120));
    // Jahreszahlen: so dicht, wie Platz ist. Die Texte gibt es einmal pro Jahr, pro Bild werden sie nur verschoben
    // oder versteckt (kein Neuaufbau im DOM während des Zooms)
    const every = [1, 2, 5, 10, 20, 25, 50].find((s) => s * unit >= 56) || 50;
    const yH = F.H() - 6;
    for (const [yr, t] of els.yearText) {
      const on = yr % every === 0 && yr >= a && yr <= b;
      if (on !== t.on) { t.el.style.display = on ? '' : 'none'; t.on = on; }
      if (on) { t.el.setAttribute('x', x(yr).toFixed(1)); t.el.setAttribute('y', yH); }
    }
    for (const r of bars) {
      const yr = r.m.year;
      const grow = clamp(upto - yr + 1);
      const v = r.v * grow;
      const xx = x(yr) - bw / 2;
      // ausserhalb des Ausschnitts ganz weg (sonst macht die Fläche die Seite auf dem Handy breiter)
      const out = xx > W || xx + bw < 0;
      r.r.style.display = out ? 'none' : '';
      if (out) continue;
      r.r.setAttribute('x', xx.toFixed(1)); r.r.setAttribute('width', bw.toFixed(1));
      r.r.setAttribute('y', Math.min(y(0), y(v)).toFixed(1));
      r.r.setAttribute('height', Math.abs(y(v) - y(0)).toFixed(1));
      r.r.classList.toggle('bar-hot', curI === 4 && yr === worst.year);
      r.r.classList.toggle('bar-mark', (curI === 3 && yr === lp) || (curI <= 1 && yr === first));
      r.r.classList.toggle('bar-dim', (curI === 3 && lp && yr < lp) || (curI === 4 && yr !== worst.year));
    }
    // Klammer über die Minus-Serie seit dem letzten Plus
    const from = lp ? lp + 1 : first;
    const top = PAD.t - 8;
    els.bracket.setAttribute('d', `M${x(from) - bw / 2},${top + 6} v-6 H${x(last) + bw / 2} v6`);
    els.bracketText.setAttribute('x', (Math.max(x(from), PAD.l) + Math.min(x(last), W - PAD.r)) / 2);
    els.bracketText.setAttribute('y', top - 8);
    const showBracket = curI === 3;
    els.bracket.style.opacity = showBracket ? 1 : 0;
    els.bracketText.style.opacity = showBracket ? 1 : 0;
    els.explain.style.opacity = curI === 1 || curI === 2 ? 1 : 0;
    // Beschriftung am Balken, von dem der Text spricht
    const noteYear = curI <= 1 ? first : curI === 3 ? lp : curI === 4 ? worst.year : null;
    const nm = noteYear != null ? G.mbByYear.get(noteYear) : null;
    if (nm && curI !== 1) {
      const v = nm.annual_mm / 1000;
      els.note.textContent = `${noteYear}: ${m2(v)}`;
      els.note.setAttribute('x', clamp(x(noteYear), PAD.l + 50, W - PAD.r - 50));
      els.note.setAttribute('y', v >= 0 ? y(v) - 10 : y(v) + 20);
      els.note.classList.toggle('is-hot', curI === 4);
      els.note.style.opacity = 1;
    } else els.note.style.opacity = 0;
    // Punkte: erst im letzten Schritt
    for (const hs of list) {
      const m = G.mbByYear.get(hs.year);
      if (!m) continue;
      const v = m.annual_mm / 1000;
      const px = x(hs.year), py = v < 0 ? y(v) + 2 : y(v) - 2;
      const inView = px >= PAD.l - 2 && px <= W - PAD.r + 2;
      hsb.place(hs.id, clamp(px, 0, W), py, px > W - PAD.r - 90 ? 'left' : 'right');
      hsb.show(hs.id, curI >= 5 && inView);
    }
    hsb.tidy();
  }

  // weiches Nachführen der Domäne (und des Wachstums), Zeitkonstante 0.3 s
  function frame(now) {
    raf = 0;
    const dt = lastT ? Math.min(0.1, (now - lastT) / 1000) : 0;
    lastT = now;
    const f = reduce || !dom ? 1 : 1 - Math.exp(-dt / 0.08);
    if (!dom) dom = goal.dom.slice();
    dom[0] += (goal.dom[0] - dom[0]) * f;
    dom[1] += (goal.dom[1] - dom[1]) * f;
    upto += (goal.upto - upto) * (reduce ? 1 : 1 - Math.exp(-dt / 0.08));
    const done = Math.abs(dom[0] - goal.dom[0]) < 0.005 && Math.abs(dom[1] - goal.dom[1]) < 0.005 && Math.abs(upto - goal.upto) < 0.002;
    if (done) { dom = goal.dom.slice(); upto = goal.upto; }
    draw();
    if (!done) raf = requestAnimationFrame(frame);
    else lastT = 0;
  }

  return {
    id: 'bars', view: 'bars', height: 540,
    caption: L(`Massenbilanz des ${short} pro Jahr`, `${short} mass balance per year`),
    guide: 'bars',
    steps, until,
    mount(box) {
      F = mountFrame(box);
      hsb = hotspotButtons(F.layer, list, { label: (hs) => String(hs.year), aria: ariaFor('bars'), onClick: (hs, btn) => onHotspot('bars', hs.id, btn) });
      F.layer.classList.add('hs-pulse');
      goal = target(0, 0);
      dom = goal.dom.slice();
      upto = goal.upto;
      layout();
    },
    resize() { if (F) { F.measure(); layout(); } },
    render(p, i) {
      curI = i; curP = p;
      goal = target(p, i);
      if (!raf) raf = requestAnimationFrame(frame);
    },
    button: (id) => hsb?.button(id),
    setActive: (id) => hsb?.active(id),
    destroy() { cancelAnimationFrame(raf); raf = 0; },
  };
}
