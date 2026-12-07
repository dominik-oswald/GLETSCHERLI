// Kapitel «Die Zunge» (V7): wie viel kürzer die Gletscherzunge ist als bei der ersten Messung, mit eigener
// Schätzung (Zeichnen aus V4/V6) und einem Umkreis um den Zürich HB statt des Prime-Tower-Vergleichs.
//   0  Achsen erklären, nur der Startpunkt             1  Linie wächst bis zum Stichjahr (v7.length_cut)
//   2  «Zeichne selber weiter»: Zone ab dem Stichjahr; Knöpfe «Neu zeichnen» und «Prüfen», Regler als Alternative
//   3  Auflösung: gemessene Linie zeichnet sich ein, Urteil   4  Karte: Kreis mit Radius = verlorene Länge
// Beim Clariden wurde die Zunge nur bis 1942 gemessen; das Kapitel zeigt 1893–1942 und sagt das.

import { L } from '../i18n.js';
import { fmt, clamp, lerp, svgEl, svgText, h, prefersReducedMotion } from '../util.js';
import { scale, ticks, mountFrame, pathOf, hotspotButtons } from './frame.js';
import { createMap } from '../map.js';

const PAD = { l: 92, r: 70, t: 40, b: 30 };

export function lengthChapter({ data, G, short, store, ariaFor, onHotspot }) {
  const Ls = G.summary.length, ln = G.length, C = G.v7.length_cut;
  const y0 = Number(C.first_from), last = C.last, cut = C.year;
  const km = Math.abs(C.last_m) >= 1000;
  const unit = km ? 'km' : 'm';
  const k = km ? 1000 : 1;                                   // Meter → Anzeigeeinheit
  const pts = [{ year: y0, v: 0 }, ...ln.map((o) => ({ year: o.year, v: o.cumulative_m / k }))];
  const real = C.last_m / k, cutV = C.cum_m / k;
  const dig = km ? 1 : 0;
  const len = (v) => `${fmt(Math.abs(v), dig)} ${unit}`;
  const lenWord = (v) => (km ? L(`${fmt(Math.abs(v), 1)} Kilometer`, `${fmt(Math.abs(v), 1)} kilometres`) : L(`${fmt(Math.abs(v))} Meter`, `${fmt(Math.abs(v))} metres`));
  const minV = Math.min(...pts.map((p) => p.v));
  const lo = minV * 1.35, hi = Math.abs(minV) * 0.06;
  const oldOnly = last < 2000;
  if (!store.lguess) store.lguess = {};
  const guess = store.lguess;

  // ---------- Umkreis: Radius = ganze verlorene Länge, Kreis um den Zürich HB
  const rM = Math.abs(C.last_m);
  const mapKey = rM >= 1500 ? 'zh_gross' : 'zh_klein';
  const hb = data.karten.hb;
  const dist = (p) => {
    const dx = (p.lon - hb.lon) * 111320 * Math.cos((hb.lat * Math.PI) / 180), dy = (p.lat - hb.lat) * 110574;
    return Math.hypot(dx, dy);
  };
  const zh = data.karten.orte.zh.map((p) => ({ ...p, d: dist(p), main: p.name === 'Zürich HB' }));
  const inside = zh.filter((p) => !p.main && p.d <= rM).sort((a, b) => b.d - a.d).slice(0, 2).map((p) => p.name);
  const outside = zh.filter((p) => !p.main && p.d > rM).sort((a, b) => a.d - b.d)[0]?.name;
  const mapText = () => {
    // Ortsnamen ohne Artikel: «Im Kreis: A und B. Knapp ausserhalb: C.»
    const within = inside.length ? L(`Im Kreis: ${inside.join(' und ')}.`, `Inside the circle: ${inside.join(' and ')}.`) : '';
    const out = outside ? L(` Knapp ausserhalb: ${outside}.`, ` Just outside: ${outside}.`) : '';
    return `${within}${out}`.trim();
  };

  // ---------- Texte
  const tempo = () => {
    const before = cutV / (cut - y0), after = (real - cutV) / (last - cut);
    const f = after / before;
    if (f >= 1.3) return L(`Seit ${cut} zieht sich die Zunge <b>${fmt(f, 1)}-mal so schnell</b> zurück wie davor.`, `Since ${cut} the tongue has been retreating <b>${fmt(f, 1)} times as fast</b> as before.`);
    return L(`Nach ${cut} ging es etwa im gleichen Tempo weiter.`, `After ${cut} it continued at about the same pace.`);
  };
  const steps = [
    {
      title: L('Die Zunge.', 'The tongue.'),
      text: L(
        `Seit ${y0} wird gemessen, wo der ${short} unten aufhört. Die Linie zeigt, <b>wie viel kürzer</b> er seither geworden ist. Oben bei null: das Zungenende von ${y0}.${oldOnly ? ` Beim ${short} wurde die Zunge nur bis ${last} gemessen.` : ''}`,
        `Since ${y0} people have measured where the ${short} ends at the bottom. The line shows <b>how much shorter</b> it has become. At the top, at zero: where the tongue ended in ${y0}.${oldOnly ? ` For the ${short} the tongue was only measured until ${last}.` : ''}`,
      ),
    },
    {
      title: L(`Bis ${cut}.`, `Up to ${cut}.`),
      text: L(
        `Jeder Knick ist eine Messung. Bis ${cut} war die Zunge <b>${lenWord(cutV)}</b> kürzer als ${y0}.`,
        `Each bend is a measurement. By ${cut} the tongue was <b>${lenWord(cutV)}</b> shorter than in ${y0}.`,
      ),
    },
    { title: L('Zeichne selber weiter.', 'Draw it yourself.'), text: '', extra: true },
    { title: L('Gemessen.', 'Measured.'), text: '', extra: true },
    {
      title: L(`${len(real)} um den Zürich HB.`, `${len(real)} around Zurich HB.`),
      text: L(
        `So weit ist die Zunge des ${short} ${oldOnly ? `von ${y0} bis ${last}` : `seit ${y0}`} zurückgewichen. Als Kreis um den Zürcher Hauptbahnhof: ${mapText()}`,
        `That is how far the ${short}’s tongue has retreated ${oldOnly ? `from ${y0} to ${last}` : `since ${y0}`}. As a circle around Zurich main station: ${mapText()}`,
      ),
    },
  ];
  const until = [0.15, 0.32, 0.6, 0.78, 1.01];

  /** Text zum Zeichnen und zur Auflösung */
  function guessText() {
    if (!store.lrevealed) {
      return {
        title: L('Zeichne selber weiter.', 'Draw it yourself.'),
        text: L(
          `Wie geht es nach ${cut} weiter? Zieh die Linie im Diagramm bis ${last} und drück dann <b>Prüfen</b>.`,
          `What happens after ${cut}? Drag the line in the chart up to ${last}, then press <b>Check</b>.`,
        ),
      };
    }
    const g = store.lfinal;
    const tol = Math.max(Math.abs(real - cutV) * 0.15, km ? 0.05 : 15);
    const head = `<span class="verdict">${len(real)}</span>`;
    if (g == null) return { title: L(`Gemessen: ${len(real)} kürzer.`, `Measured: ${len(real)} shorter.`), text: `${head}${L(`Von ${len(cutV)} im Jahr ${cut} auf ${len(real)} im Jahr ${last}.`, `From ${len(cutV)} in ${cut} to ${len(real)} in ${last}.`)} ${tempo()}` };
    const you = L(`Du hast <span class="hot">${len(g)}</span> geschätzt, gemessen sind <b>${len(real)}</b>.`, `You guessed <span class="hot">${len(g)}</span>; the measurement is <b>${len(real)}</b>.`);
    if (g > real + tol) return { title: L('Unterschätzt.', 'Underestimated.'), text: `${head}${you} ${tempo()}` };
    if (g < real - tol) return { title: L('Schwärzer gesehen.', 'Darker than reality.'), text: `${head}${you} ${L('Du hast mehr Rückzug erwartet. Viel ist es trotzdem.', 'You expected more retreat. It is still a lot.')}` };
    return { title: L('Gut geschätzt.', 'Good guess.'), text: `${head}${you} ${L(`Du lagst ${len(g - real)} daneben.`, `You were ${len(g - real)} off.`)} ${tempo()}` };
  }

  // ---------- Zeichnen
  let F, x, y, hsb, api, box, chartEl, mapEl, map = null;
  const els = {};
  let curP = 0, curI = 0, lastI = -1, anim = null, drawing = false;
  const list = G.hotspots.length;
  const byYear = new Map(pts.map((p) => [p.year, p.v]));
  const hasGuessAll = () => guess[last] != null;

  /** Bedienung in Schritt 2 und 3 (gleicher Zustand): Neu zeichnen, Prüfen, Regler; nach dem Auflösen «Nochmals zeichnen» */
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
      update(); draw();
    });
    lab.append(out, range);
    ui.append(row, lab);
    container.append(ui);
    return { again, check, redo, range, out, lab };
  }
  function mountUi() {
    els.uis = [buildUi(api.extraEl(2)), buildUi(api.extraEl(3))];
    update();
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
    }
  }
  function setTexts() {
    const t = guessText();
    api.setTitle(2, t.title);
    api.setText(2, t.text);
    api.setTitle(3, t.title);
    api.setText(3, t.text);
    update();
  }
  function reset() {
    for (const k2 of Object.keys(guess)) delete guess[k2];
    store.lrevealed = false; store.lfinal = null; anim = null;
    setTexts(); draw();
  }
  function reveal() {
    if (store.lrevealed) return;
    store.lrevealed = true;
    store.lfinal = guess[last] ?? null;
    box.classList.remove('is-drawing');
    setTexts();
    if (prefersReducedMotion()) { draw(); return; }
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
        line.push([x(upto), y(lerp(a.v, q.v, (upto - a.year) / (q.year - a.year || 1)))]);
        return { line, tip: { year: upto, v: lerp(a.v, q.v, (upto - a.year) / (q.year - a.year || 1)) } };
      }
      line.push([x(q.year), y(q.v)]);
    }
    return { line, tip: pts[pts.length - 1] };
  }

  function draw() {
    if (!F) return;
    const W = F.W();
    const s0 = until[0];
    let upto;
    if (curI === 0) upto = y0;
    else if (curI === 1) upto = lerp(y0, cut, clamp((curP - s0) / ((until[1] - s0) * 0.85)));
    else if (!store.lrevealed) upto = cut;
    else if (anim) upto = lerp(cut, last, 1 - (1 - clamp((performance.now() - anim.t0) / anim.dur)) ** 3);
    else upto = last;

    const L0 = lineUpto(upto);
    els.line.setAttribute('d', pathOf(L0.line));
    els.area.setAttribute('d', `${pathOf([[x(y0), y(0)], ...L0.line, [L0.line[L0.line.length - 1][0], y(0)]])}Z`);
    const tx = x(L0.tip.year), ty = y(L0.tip.v);
    els.tip.setAttribute('cx', tx); els.tip.setAttribute('cy', ty);
    els.tipLabel.setAttribute('x', tx + 10); els.tipLabel.setAttribute('y', ty + 5);
    // Spitze ohne Beschriftung, wenn dort ein Punkt mit Jahreszahl steht
    const onHot = list.some((hs) => hs.year === Math.round(L0.tip.year) && Math.abs(L0.tip.year - hs.year) < 0.05 && hs.year <= upto + 0.01 && (store.lrevealed || hs.year <= cut));
    els.tipLabel.textContent = curI === 0 || onHot ? '' : `${Math.round(L0.tip.year)}: ${len(L0.tip.v)}`;
    els.tip.style.opacity = onHot ? 0 : 1;

    const zoneOn = !store.lrevealed && curI >= 2 && curI <= 3;
    els.zone.style.display = zoneOn ? '' : 'none';
    box.classList.toggle('is-drawing', zoneOn);
    els.zoneText.style.display = zoneOn && guess[cut + 1] == null ? '' : 'none';

    // Schätzung
    let d = '';
    const has = guess[cut + 1] != null;
    if (has) {
      d = `M${x(cut).toFixed(1)},${y(cutV).toFixed(1)}`;
      let yr = cut + 1;
      for (; yr <= last && guess[yr] != null; yr++) d += `L${x(yr).toFixed(1)},${y(guess[yr]).toFixed(1)}`;
      const endY = yr - 1, endV = guess[endY];
      els.gTip.setAttribute('cx', x(endY)); els.gTip.setAttribute('cy', y(endV));
      els.gLabel.setAttribute('x', x(endY) + 10); els.gLabel.setAttribute('y', y(endV) + (endV > real ? -10 : 18));
      els.gLabel.textContent = L(`Du: ${len(endV)}`, `You: ${len(endV)}`);
    }
    els.guess.setAttribute('d', d);
    els.gTip.style.display = has ? '' : 'none';
    els.gLabel.style.display = has ? '' : 'none';

    for (const hs of list) {
      const v = byYear.get(hs.year);
      if (v == null) continue;
      const px = x(hs.year);
      hsb.place(hs.id, px, y(v), px > W - PAD.r - 90 ? 'left' : 'right');
      const shown = hs.year <= upto + 0.01 && curI >= 1 && (store.lrevealed || hs.year <= cut) && !drawing && curI !== 4;
      hsb.show(hs.id, shown);
    }
    hsb.tidy();
  }

  function layout() {
    const W = F.W(), H = F.H();
    x = scale(y0, last, PAD.l, W - PAD.r);
    y = scale(hi, lo, PAD.t, H - PAD.b);
    const svg = F.svg;
    svg.replaceChildren();
    for (const v of ticks(lo, 0, 4)) {
      if (Math.abs(v) < 1e-9) continue;
      svgEl('line', { class: 'ax-grid', x1: PAD.l, x2: W - PAD.r + 20, y1: y(v), y2: y(v) }, svg);
      svgText(svg, { class: 'ax-label', x: PAD.l - 10, y: y(v) + 4, 'text-anchor': 'end' }, L(`${fmt(Math.abs(v), Number.isInteger(v) ? 0 : 1)} ${unit} kürzer`, `${fmt(Math.abs(v), Number.isInteger(v) ? 0 : 1)} ${unit} shorter`));
    }
    svgText(svg, { class: 'ax-title', x: PAD.l - 10, y: 14 }, L(`Wie viel kürzer die Zunge ist als ${y0}`, `How much shorter the tongue is than in ${y0}`));
    const span = last - y0;
    const decade = (span > 90 ? 20 : span > 40 ? 10 : 5) * (W < 520 ? 2 : 1);
    for (let yr = Math.ceil(y0 / decade) * decade; yr <= last; yr += decade) svgText(svg, { class: 'ax-label', x: x(yr), y: H - 6, 'text-anchor': 'middle' }, String(yr));
    els.zone = svgEl('g', {}, svg);
    svgEl('rect', { class: 'c-zone', x: x(cut), y: PAD.t, width: x(last) - x(cut), height: H - PAD.t - PAD.b }, els.zone);
    svgEl('line', { class: 'c-zone-edge', x1: x(cut), x2: x(cut), y1: PAD.t, y2: H - PAD.b }, els.zone);
    els.zoneText = svgEl('g', {}, els.zone);
    const narrow = x(last) - x(cut) < 240;
    const zx = narrow ? x(last) - 6 : (x(cut) + x(last)) / 2, zy = y(lo * 0.25), anchor = narrow ? 'end' : 'middle';
    svgText(els.zoneText, { class: 'c-zone-text', x: zx, y: zy, 'text-anchor': anchor }, narrow ? L('Zeichne hier weiter', 'Draw on here') : L(`Zeichne hier weiter bis ${last}`, `Draw on here up to ${last}`));
    svgText(els.zoneText, { class: 'c-zone-sub', x: zx, y: zy + 22, 'text-anchor': anchor }, narrow ? L(`bis ${last}`, `up to ${last}`) : L('mit der Maus oder dem Finger', 'with the mouse or a finger'));
    els.area = svgEl('path', { class: 'c-area' }, svg);
    svgEl('line', { class: 'ax-zero', x1: PAD.l, x2: W - PAD.r + 20, y1: y(0), y2: y(0) }, svg);
    svgText(svg, { class: 'ax-label ax-label--zero', x: PAD.l - 10, y: y(0) + 4, 'text-anchor': 'end' }, W < 520 ? L(`Ende ${y0}`, `End ${y0}`) : L(`Zungenende ${y0}`, `Tongue end ${y0}`));
    els.line = svgEl('path', { class: 'c-line' }, svg);
    els.guess = svgEl('path', { class: 'c-guess' }, svg);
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
    id: 'length', view: 'length', height: 470,
    caption: L(`Länge der Zunge des ${short}, verglichen mit ${y0}`, `Length of the ${short}’s tongue compared with ${y0}`),
    guide: 'length',
    steps, until,
    mount(b, a) {
      box = b; api = a;
      box.replaceChildren();
      box.classList.add('len-box');
      chartEl = h('div', { class: 'len-chart' });
      mapEl = h('div', { class: 'len-map', role: 'img', 'aria-label': L(`Karte: Kreis mit ${len(real)} Radius um den Zürich HB`, `Map: circle with a radius of ${len(real)} around Zurich HB`) });
      box.append(chartEl, mapEl);
      F = mountFrame(chartEl);
      hsb = hotspotButtons(F.layer, list, { label: (hs) => String(hs.year), aria: ariaFor('length'), onClick: (hs, btn) => onHotspot('length', hs.id, btn) });
      layout();
      mountUi();
      setTexts();
      chartEl.addEventListener('pointerdown', (e) => {
        if (store.lrevealed || curI < 2 || curI > 3 || e.target.closest('.hs')) return;
        drawing = true;
        chartEl.setPointerCapture(e.pointerId);
        guessAt(...localPt(e));
        e.preventDefault();
      });
      chartEl.addEventListener('pointermove', (e) => { if (drawing) guessAt(...localPt(e)); });
      const end = () => { if (!drawing) return; drawing = false; draw(); };
      chartEl.addEventListener('pointerup', end);
      chartEl.addEventListener('pointercancel', end);
    },
    resize() { if (F) { F.measure(); layout(); } map?.resize(); },
    render(p, i) {
      curP = p; curI = i;
      // Wer ohne «Prüfen» weiterscrollt, bekommt die Auflösung trotzdem (sonst bleibt die Story hängen)
      if (i >= 3 && lastI <= 2 && lastI >= 0 && !store.lrevealed) reveal();
      if (i === 4 && !map) {
        map = createMap(mapEl, {
          key: mapKey, tiles: data.karten.karten[mapKey], focus: { center: [hb.lon, hb.lat], halfM: Math.max(rM * 1.4, 520) },
          places: zh, circle: { lon: hb.lon, lat: hb.lat },
        });
      }
      if (i >= 4 && !store.lrevealed) reveal();
      lastI = i;
      box.classList.toggle('is-map', i === 4);
      api.setCaption(i === 4
        ? L(`Kreis um den Zürich HB, Radius ${len(real)}: so viel kürzer ist die Zunge des ${short}`, `Circle around Zurich HB, radius ${len(real)}: this much shorter is the ${short}’s tongue`)
        : L(`Länge der Zunge des ${short}, verglichen mit ${y0}`, `Length of the ${short}’s tongue compared with ${y0}`));
      if (map) {
        const t = clamp((p - until[3]) / ((1 - until[3]) * 0.6));
        const e = 1 - (1 - t) ** 3;
        map.setCircle(rM * e, len(real * e));
      }
      draw();
    },
    button: (id) => hsb?.button(id),
    setActive: (id) => hsb?.active(id),
  };
}
