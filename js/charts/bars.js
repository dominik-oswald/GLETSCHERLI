// Kapitel «Das letzte Plus»: ein Balken pro Jahr, nach oben Zuwachs (eisblau), nach unten Verlust (grau).
// Die Balken wachsen beim Scrollen von links nach rechts. Danach: Klammer über die Minus-Serie seit dem
// letzten Plus, zuletzt das schlimmste Jahr in Rot. Punkte: data/<slug>.json → hotspots.bars.

import { L } from '../i18n.js';
import { fmt, signed, clamp, lerp, svgEl, svgText } from '../util.js';
import { layer } from '../data.js';
import { PAD, scale, ticks, mountFrame, hotspotButtons } from './frame.js';

export function barsChapter({ G, short, ariaFor, onHotspot }) {
  const S = G.summary, mb = G.massbalance;
  const first = S.first, last = S.last;
  const worst = S.worst[0];
  const lp = S.last_positive_year;
  const nPos = S.positive_years.length;
  const vals = mb.map((x) => x.annual_mm / 1000);
  const lo = Math.min(...vals) * 1.08, hi = Math.max(0.2, ...vals) * 1.15;

  const steps = [
    {
      title: L('Plus und Minus.', 'Gains and losses.'),
      text: L(
        `Ein Balken pro Jahr. Nach oben: Der ${short} hat zugelegt, es kam mehr Schnee, als wegschmolz. Nach unten: Er hat verloren. ${nPos ? `${nPos} von ${S.n} Jahren waren ein Plus.` : ''}`,
        `One bar per year. Up: the ${short} gained, more snow fell than melted. Down: it lost. ${nPos ? `${nPos} of ${S.n} years were a gain.` : ''}`,
      ),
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
        text: L(`In allen ${S.n} Messjahren, ${first} bis ${last}, hat der ${short} verloren.`, `In all ${S.n} measured years, ${first} to ${last}, the ${short} lost ice.`),
      },
    {
      title: L(`Rekord: ${worst.year}.`, `Record: ${worst.year}.`),
      text: L(
        `${worst.year} verlor der ${short} eine Wasserschicht von <b>${layer(Math.abs(worst.annual_mm))}</b>, über den ganzen Gletscher verteilt. Kein Jahr seit ${first} war schlimmer. Die Punkte im Diagramm lassen sich anklicken.`,
        `In ${worst.year} the ${short} lost a layer of water <b>${layer(Math.abs(worst.annual_mm))}</b> deep across the whole glacier. No year since ${first} was worse. The dots in the chart can be clicked.`,
      ),
    },
  ];
  const until = [0.42, 0.7, 1.01];

  let F, x, y, bw, hsb, box, bars = [], bracket, bracketText, curI = 0;
  const list = G.hotspots.bars;

  function layout() {
    const W = F.W(), H = F.H();
    x = scale(first - 0.5, last + 0.5, PAD.l, W - PAD.r);
    y = scale(hi, lo, PAD.t + 26, H - PAD.b);
    bw = Math.max(1, (x(1) - x(0)) * 0.72);
    const svg = F.svg;
    svg.replaceChildren();
    for (const v of ticks(lo, hi, 5)) {
      if (Math.abs(v) < 1e-9) continue;
      svgEl('line', { class: 'ax-grid', x1: PAD.l, x2: W - PAD.r, y1: y(v), y2: y(v) }, svg);
      svgText(svg, { class: 'ax-label', x: PAD.l - 10, y: y(v) + 4, 'text-anchor': 'end' }, `${signed(v, Number.isInteger(v) ? 0 : 1)}`);
    }
    const span = last - first;
    const decade = span > 60 ? 20 : span > 25 ? 10 : 2;
    for (let yr = Math.ceil(first / decade) * decade; yr <= last; yr += decade) svgText(svg, { class: 'ax-label', x: x(yr), y: H - 6, 'text-anchor': 'middle' }, String(yr));
    bars = mb.map((m) => {
      const v = m.annual_mm / 1000;
      const r = svgEl('rect', { class: v > 0 ? 'bar-pos' : 'bar-neg', x: x(m.year) - bw / 2, width: bw, y: y(0), height: 0 }, svg);
      return { m, v, r };
    });
    svgEl('line', { class: 'ax-zero', x1: PAD.l, x2: W - PAD.r, y1: y(0), y2: y(0) }, svg);
    svgText(svg, { class: 'ax-label', x: PAD.l - 10, y: y(0) + 4, 'text-anchor': 'end' }, '0 m');
    // Klammer über die Minus-Serie seit dem letzten Plus
    const from = lp ? lp + 1 : first;
    bracket = svgEl('path', { class: 'ax-zero', fill: 'none', d: `M${x(from) - bw / 2},${PAD.t + 18} v-6 H${x(last) + bw / 2} v6` }, svg);
    bracketText = svgText(svg, { class: 'c-zone-text', x: (x(from) + x(last)) / 2, y: PAD.t + 4, 'text-anchor': 'middle' },
      lp ? L(`${last - lp} Jahre Minus`, `${last - lp} years of loss`) : L(`${S.n} von ${S.n} Jahren Minus`, `${S.n} of ${S.n} years of loss`));
    draw(lastP);
  }

  let lastP = 0;
  function draw(p) {
    lastP = p;
    if (!F) return;
    const upto = curI === 0 ? lerp(first - 1, last, clamp(p / (until[0] * 0.9))) : last + 1;
    for (const b of bars) {
      const grow = clamp(upto - b.m.year + 1);
      const v = b.v * grow;
      b.r.setAttribute('y', Math.min(y(0), y(v)));
      b.r.setAttribute('height', Math.abs(y(v) - y(0)));
      b.r.classList.toggle('bar-hot', curI >= 2 && b.m.year === worst.year);
    }
    bracket.style.opacity = curI === 1 ? 1 : 0;
    bracketText.style.opacity = curI === 1 ? 1 : 0;
    const W = F.W();
    for (const hs of list) {
      const m = G.mbByYear.get(hs.year);
      if (!m) continue;
      const v = m.annual_mm / 1000;
      const px = x(hs.year), py = v < 0 ? y(v) + 2 : y(v) - 2;
      hsb.place(hs.id, px, py, px > W - PAD.r - 70 ? 'left' : 'right');
      hsb.show(hs.id, hs.year < upto - 0.5);
    }
    hsb.tidy();
  }

  return {
    id: 'bars', view: 'bars', height: 320,
    caption: L(`Massenbilanz des ${short} pro Jahr (Meter Wasser)`, `${short} mass balance per year (metres of water)`),
    guide: 'bars',
    steps, until,
    mount(b, api) {
      box = b;
      F = mountFrame(box);
      hsb = hotspotButtons(F.layer, list, { label: (hs) => String(hs.year), aria: ariaFor('bars'), onClick: (hs, btn) => onHotspot('bars', hs.id, btn) });
      layout();
    },
    resize() { if (F) layout(); },
    render(p, i) { curI = i; draw(p); },
    button: (id) => hsb?.button(id),
    setActive: (id) => hsb?.active(id),
  };
}
