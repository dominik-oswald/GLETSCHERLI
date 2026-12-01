// Kapitel «Die Zunge»: Länge der Gletscherzunge im Vergleich zur ersten Messung (km), Linie wächst beim
// Scrollen. Danach ein Vergleich aus dem Massstab-Kapitel: so viele Prime Tower (126 m) hintereinander.
// Nur für Gletscher, deren Zunge bis mindestens 2000 gemessen wurde (nicht Clariden: bis 1942).

import { L } from '../i18n.js';
import { fmt, signed, clamp, lerp, svgEl, svgText } from '../util.js';
import { VOLUMES } from '../config.js';
import { PAD, scale, ticks, niceFloor, mountFrame, pathOf, hotspotButtons } from './frame.js';

export const hasLength = (G) => G.summary.length.last_year >= 2000;

export function lengthChapter({ G, short, ariaFor, onHotspot }) {
  const Ls = G.summary.length, ln = G.length;
  const y0 = Number(ln[0].from.slice(0, 4));
  const pts = [{ year: y0, v: 0 }, ...ln.map((o) => ({ year: o.year, v: o.cumulative_m / 1000 }))];
  const total = Ls.cum_m;
  const km = Math.abs(total) / 1000;
  const towers = Math.abs(total) / VOLUMES.towerHeight;
  const minV = Math.min(...pts.map((p) => p.v)), maxV = Math.max(0, ...pts.map((p) => p.v));
  const tk = ticks(minV, maxV, 4);
  const step = tk.length > 1 ? tk[1] - tk[0] : 0.5;
  const lo = niceFloor(minV * 1.12, step), hi = Math.max(maxV, step * 0.25);
  const lenTxt = km >= 1 ? L(`${fmt(km, 1)} Kilometer`, `${fmt(km, 1)} kilometres`) : L(`${fmt(Math.abs(total))} Meter`, `${fmt(Math.abs(total))} metres`);

  const steps = [
    {
      title: L('Die Zunge.', 'The tongue.'),
      text: L(
        `Seit ${y0} wird gemessen, wo der ${short} unten aufhört. Heute endet er <b>${lenTxt}</b> weiter oben als bei der ersten Messung.`,
        `Since ${y0} people have measured where the ${short} ends at the bottom. Today it ends <b>${lenTxt}</b> higher up than at the first measurement.`,
      ),
    },
    {
      title: towers >= 1.5 ? L(`${fmt(towers)} Prime Tower.`, `${fmt(towers)} Prime Towers.`) : L('Ein Prime Tower.', 'One Prime Tower.'),
      text: L(
        `Leg den Prime Tower (126 m) hin und reih ihn aneinander: ${towers >= 1.5 ? `${fmt(towers)}-mal` : 'etwa einmal'}, so lang ist das Stück Zunge, das seit ${y0} fehlt. Seit 2000 allein: ${fmt(Math.abs(Ls.since_2000_m))} m.`,
        `Lay the Prime Tower (126 m) on its side and line it up: ${towers >= 1.5 ? `${fmt(towers)} times` : 'about once'}, that is how long the missing piece of tongue is since ${y0}. Since 2000 alone: ${fmt(Math.abs(Ls.since_2000_m))} m.`,
      ),
    },
  ];
  const until = [0.55, 1.01];
  const list = G.hotspots.length;
  const byYear = new Map(pts.map((p) => [p.year, p.v]));

  let F, x, y, hsb, els = {}, curI = 0, lastP = 0;
  function layout() {
    const W = F.W(), H = F.H();
    x = scale(y0, Ls.last_year, PAD.l, W - PAD.r);
    y = scale(hi, lo, PAD.t, H - PAD.b);
    const svg = F.svg;
    svg.replaceChildren();
    for (const v of ticks(lo, hi, 4)) {
      if (Math.abs(v) < 1e-9) continue;
      svgEl('line', { class: 'ax-grid', x1: PAD.l, x2: W - PAD.r, y1: y(v), y2: y(v) }, svg);
      svgText(svg, { class: 'ax-label', x: PAD.l - 10, y: y(v) + 4, 'text-anchor': 'end' }, signed(v, Number.isInteger(v) ? 0 : 1));
    }
    const span = Ls.last_year - y0;
    const decade = span > 60 ? 20 : 10;
    for (let yr = Math.ceil(y0 / decade) * decade; yr <= Ls.last_year; yr += decade) svgText(svg, { class: 'ax-label', x: x(yr), y: H - 6, 'text-anchor': 'middle' }, String(yr));
    els.area = svgEl('path', { class: 'c-area' }, svg);
    svgEl('line', { class: 'ax-zero', x1: PAD.l, x2: W - PAD.r, y1: y(0), y2: y(0) }, svg);
    svgText(svg, { class: 'ax-label', x: PAD.l - 10, y: y(0) + 4, 'text-anchor': 'end' }, '0 km');
    els.line = svgEl('path', { class: 'c-line' }, svg);
    els.tip = svgEl('circle', { class: 'c-tip', r: 5 }, svg);
    els.tipLabel = svgText(svg, { class: 'c-tip-label' }, '');
    draw(lastP);
  }
  function draw(p) {
    lastP = p;
    if (!F) return;
    const upto = curI === 0 ? lerp(y0, Ls.last_year, clamp(p / (until[0] * 0.9))) : Ls.last_year;
    const line = [];
    for (let i = 0; i < pts.length; i++) {
      const q = pts[i];
      if (q.year > upto) {
        const a = pts[i - 1];
        const t = (upto - a.year) / (q.year - a.year || 1);
        line.push([x(upto), y(lerp(a.v, q.v, t))]);
        break;
      }
      line.push([x(q.year), y(q.v)]);
    }
    els.line.setAttribute('d', pathOf(line));
    els.area.setAttribute('d', `${pathOf([[x(y0), y(0)], ...line, [line[line.length - 1][0], y(0)]])}Z`);
    const tip = line[line.length - 1];
    els.tip.setAttribute('cx', tip[0]); els.tip.setAttribute('cy', tip[1]);
    els.tipLabel.setAttribute('x', tip[0] + 10); els.tipLabel.setAttribute('y', tip[1] + 5);
    els.tipLabel.textContent = String(Math.round(upto));
    const onHot = list.some((hs) => hs.year === Math.round(upto) && Math.abs(upto - hs.year) < 0.05);
    els.tip.style.opacity = onHot ? 0 : 1;
    els.tipLabel.style.opacity = onHot ? 0 : 1;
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
    id: 'length', view: 'length', height: 260,
    caption: L(`Länge der Zunge des ${short}, verglichen mit ${y0} (Kilometer)`, `Length of the ${short}’s tongue compared with ${y0} (kilometres)`),
    guide: 'length',
    steps, until,
    mount(box) {
      F = mountFrame(box);
      hsb = hotspotButtons(F.layer, list, { label: (hs) => String(hs.year), aria: ariaFor('length'), onClick: (hs, btn) => onHotspot('length', hs.id, btn) });
      layout();
    },
    resize() { if (F) layout(); },
    render(p, i) { curI = i; draw(p); },
    button: (id) => hsb?.button(id),
    setActive: (id) => hsb?.active(id),
  };
}
