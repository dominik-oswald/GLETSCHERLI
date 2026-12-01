// Kapitel «Hundert Jahre Buchhaltung» mit eigener Prognose (V2-Kurve + V4 «Zeichne weiter»).
//
// Schritt 0  Die Summenkurve wächst mit dem Scroll bis zum Stichjahr (Ende der «Pause», sonst Mitte).
// Schritt 1  Ab dem Stichjahr ist das Diagramm leer: Man zieht die Linie selbst weiter (Maus, Finger
//            oder Regler). Beim Loslassen am Ende, per Knopf oder beim Weiterscrollen löst sich das auf:
//            Die gemessene Linie zeichnet sich ein, der Text vergleicht mit der Schätzung.
// Schritt 2  Die zweite Hälfte des Verlusts.   Schritt 3  Anteil seit 2000 (nur lange Reihen).
// Die Punkte (data/<slug>.json → hotspots.cum) erscheinen, sobald die Linie sie erreicht.

import { L } from '../i18n.js';
import { fmt, signed, clamp, lerp, svgEl, svgText, h, prefersReducedMotion } from '../util.js';
import { PAD, scale, ticks, niceFloor, niceCeil, mountFrame, pathOf, hotspotButtons } from './frame.js';

const m1 = (v) => `${signed(v, 1)} m`;

export function cumChapter({ G, short, store, ariaFor, onHotspot }) {
  const S = G.summary, P6 = G.v6.prognose;
  const first = S.first, last = S.last, cut = P6.cut;
  const real = S.cumulative_m_we, cutV = P6.cut_m;
  const span = last - first + 1;
  const mb = G.massbalance;
  const at = (y) => G.mbByYear.get(y)?.cumulative_m_we;
  // Punkte der Linie: Start bei null im Jahr vor der ersten Messung. gap = Lücke davor (Clariden 1994/95)
  const pts = [{ year: first - 1, v: 0 }, ...mb.map((x, i) => ({ year: x.year, v: x.cumulative_m_we, gap: i > 0 && x.year - mb[i - 1].year > 1 }))];
  const vals = pts.map((p) => p.v);
  const minV = Math.min(...vals), maxV = Math.max(0, ...vals);
  const rangeV = maxV - minV;
  const step = ticks(minV - rangeV * 0.4, maxV + rangeV * 0.08, 5);
  const tStep = step.length > 1 ? step[1] - step[0] : 10;
  const lo = niceFloor(minV - rangeV * 0.4, tStep), hi = maxV + rangeV * 0.06;
  if (!store.guess) store.guess = {};

  // ---------- Texte
  const gapNote = S.gaps.length ? L(` ${S.gaps.join(' und ')} fehlen in der Messreihe; die Linie ist dort gestrichelt.`, ` ${S.gaps.join(' and ')} are missing from the record; the line is dashed there.`) : '';
  const half = S.half_year;
  const since2000 = first < 2000 && last > 2005 && at(1999) != null;
  const steps = [
    {
      title: span >= 100 ? L('Hundert Jahre Buchhaltung.', 'A hundred years of bookkeeping.') : L(`${span} Jahre Buchhaltung.`, `${span} years of bookkeeping.`),
      text: L(
        `Jedes Jahr wird der ${short} gewogen: Schnee im Winter dazu, Schmelze im Sommer weg. Die Linie zählt alles zusammen, als Wasserschicht über die ganze Fläche.${gapNote}`,
        `Every year the ${short} is weighed: winter snow added, summer melt taken away. The line adds it all up, as a layer of water across the whole glacier.${gapNote}`,
      ),
    },
    { title: L('Und jetzt du.', 'Your turn.'), text: '', extra: true },
  ];
  if (half && real < 0) {
    const h1 = half - first + 1, h2 = last - half;
    steps.push({
      title: L('Die zweite Hälfte.', 'The second half.'),
      text: L(
        `Die erste Hälfte des Verlusts brauchte ${h1} Jahre, von ${first} bis ${half}. Die zweite Hälfte kam in nur <b>${h2} Jahren</b>.`,
        `The first half of the loss took ${h1} years, from ${first} to ${half}. The second half came in just <b>${h2} years</b>.`,
      ),
    });
  }
  if (since2000) {
    const share = (real - at(1999)) / real;
    const n = last - 1999;
    steps.push(share > 1
      ? {
        title: L('Seit 2000: alles.', 'Since 2000: everything.'),
        text: L(
          `Bis 1999 lag der ${short} noch über seinem Stand von ${first}. Der ganze Verlust von ${m1(real)} kam in den ${n} Jahren seit 2000, und noch etwas mehr. Die Punkte im Diagramm lassen sich anklicken.`,
          `Until 1999 the ${short} was still above its ${first} level. The whole loss of ${m1(real)} came in the ${n} years since 2000, and a bit more. The dots in the chart can be clicked.`,
        ),
      }
      : {
        title: L(`Seit 2000: ${fmt(share * 100)} %.`, `Since 2000: ${fmt(share * 100)} %.`),
        text: L(
          `<b>${fmt(share * 100)} %</b> des ganzen Verlusts seit ${first} fallen in die ${n} Jahre seit 2000. Die Punkte im Diagramm lassen sich anklicken.`,
          `<b>${fmt(share * 100)} %</b> of the whole loss since ${first} falls in the ${n} years since 2000. The dots in the chart can be clicked.`,
        ),
      });
  } else if (steps.length > 2) {
    steps[steps.length - 1].text += L(' Die Punkte im Diagramm lassen sich anklicken.', ' The dots in the chart can be clicked.');
  }
  const until = steps.length === 4 ? [0.24, 0.5, 0.74, 1.01] : steps.length === 3 ? [0.3, 0.62, 1.01] : [0.4, 1.01];

  /** Tempo vor und nach dem Stichjahr, aus den Daten (Meter pro Jahr) */
  function pace() {
    const before = cutV / (cut - first + 1), after = (real - cutV) / (last - cut);
    if (cutV >= 0) return L(`Bis ${cut} hatte er unter dem Strich nichts verloren. Danach ging es nur noch bergab.`, `By ${cut} it had lost nothing overall. After that it only went downhill.`);
    const k = after / before;
    if (k >= 1.3) return L(`Nach ${cut} verlor er ${fmt(k, 1)}-mal so schnell wie davor.`, `After ${cut} it lost ice ${fmt(k, 1)} times as fast as before.`);
    return L(`Nach ${cut} ging der Verlust etwa im gleichen Tempo weiter.`, `After ${cut} the loss continued at about the same pace.`);
  }

  /** Prognose-Schritt: vor und nach dem Auflösen */
  function guessText() {
    if (!store.revealed) {
      return {
        title: L('Und jetzt du.', 'Your turn.'),
        text: L(
          `Bis ${cut} stand der ${short} bei <b>${m1(cutV)}</b>. Wo steht er ${last}? Zieh die Linie im Diagramm bis ${last} weiter.`,
          `By ${cut} the ${short} stood at <b>${m1(cutV)}</b>. Where is it in ${last}? Continue the line in the chart up to ${last}.`,
        ),
      };
    }
    const g = store.final;
    const tol = Math.max(1.5, Math.abs(real - cutV) * 0.15);
    if (g == null) {
      return { verdict: m1(real), title: L(`Gemessen: ${m1(real)}.`, `Measured: ${m1(real)}.`), text: `${L(`Von ${m1(cutV)} im Jahr ${cut} auf ${m1(real)} im Jahr ${last}.`, `From ${m1(cutV)} in ${cut} to ${m1(real)} in ${last}.`)} ${pace()}` };
    }
    const you = L(`Du hast <span class="hot">${m1(g)}</span> geschätzt, gemessen sind <b>${m1(real)}</b>.`, `You guessed <span class="hot">${m1(g)}</span>; the measurement is <b>${m1(real)}</b>.`);
    if (g > real + tol) return { verdict: m1(real), title: L('Unterschätzt.', 'Underestimated.'), text: `${you} ${pace()}` };
    if (g < real - tol) return { verdict: m1(real), title: L('Schwärzer gesehen.', 'Darker than reality.'), text: `${you} ${L('Du hast mehr Verlust erwartet. Schlimm genug ist es trotzdem.', 'You expected more loss. It is bad enough as it is.')}` };
    return { verdict: m1(real), title: L('Gut geschätzt.', 'Good guess.'), text: `${you} ${L(`Du lagst ${fmt(Math.abs(g - real), 1)} m daneben.`, `You were ${fmt(Math.abs(g - real), 1)} m off.`)}` };
  }

  // ---------- Zeichnen
  let F, x, y, hsb, api, box;
  let els = {};
  let curP = 0, curI = 0, anim = null, drawing = false;

  function mountGuessUi(extra) {
    extra.replaceChildren();
    if (store.revealed) return;
    const ui = h('div', { class: 'guess-ui' });
    const lab = h('label', { class: 'guess-range' });
    const out = h('span', {}, '');
    const range = h('input', { type: 'range', min: String(lo), max: String(Math.min(hi, cutV + Math.abs(rangeV) * 0.3)), step: '0.5', value: String(cutV) });
    const sync = () => { out.textContent = L(`Oder mit dem Regler: ${last} bei ${m1(Number(range.value))}`, `Or with the slider: ${last} at ${m1(Number(range.value))}`); };
    sync();
    range.addEventListener('input', () => {
      const v = Number(range.value);
      for (let yr = cut + 1; yr <= last; yr++) store.guess[yr] = cutV + ((v - cutV) * (yr - cut)) / (last - cut);
      sync();
      updateBtn();
      draw();
    });
    lab.append(out, range);
    const btn = h('button', { type: 'button', class: 'btn-line' });
    const updateBtn = () => { btn.textContent = store.guess[last] != null ? L('Auflösen', 'Reveal') : L('Überspringen und auflösen', 'Skip and reveal'); };
    updateBtn();
    btn.addEventListener('click', () => reveal());
    ui.append(lab, btn);
    extra.append(ui);
    els.updateBtn = updateBtn;
  }

  function setGuessStep() {
    const t = guessText();
    api.setTitle(1, t.title);
    api.setText(1, (t.verdict ? `<span class="verdict">${t.verdict}</span>` : '') + t.text, !!t.verdict);
    mountGuessUi(api.extraEl(1));
  }

  function reveal() {
    if (store.revealed) return;
    store.revealed = true;
    store.final = store.guess[last] ?? null;
    box.classList.remove('is-drawing');
    setGuessStep();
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
    let solid = '', gap = '';
    const area = [];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      if (p.year > upto) {
        const a = pts[i - 1];
        const t = (upto - a.year) / (p.year - a.year);
        const q = [x(upto), y(lerp(a.v, p.v, t))];
        if (p.gap) gap += `M${x(a.year).toFixed(1)},${y(a.v).toFixed(1)}L${q[0].toFixed(1)},${q[1].toFixed(1)}`;
        else solid += `L${q[0].toFixed(1)},${q[1].toFixed(1)}`;
        area.push(q);
        return { solid, gap, area, tip: { year: upto, v: lerp(a.v, p.v, t) } };
      }
      const q = [x(p.year), y(p.v)];
      const s = `${q[0].toFixed(1)},${q[1].toFixed(1)}`;
      if (i === 0) solid += `M${s}`;
      else if (p.gap) { gap += `M${x(pts[i - 1].year).toFixed(1)},${y(pts[i - 1].v).toFixed(1)}L${s}`; solid += `M${s}`; }
      else solid += `L${s}`;
      area.push(q);
    }
    return { solid, gap, area, tip: { year: pts[pts.length - 1].year, v: pts[pts.length - 1].v } };
  }

  function draw() {
    if (!F) return;
    const W = F.W(), H = F.H();
    let upto;
    if (!store.revealed) upto = curI === 0 ? lerp(first - 1, cut, clamp(curP / (until[0] * 0.92))) : cut;
    else if (anim) upto = lerp(cut, last, 1 - (1 - clamp((performance.now() - anim.t0) / anim.dur)) ** 3);
    else upto = curI === 0 ? lerp(first - 1, last, clamp(curP / (until[0] * 0.92))) : last;

    const L0 = lineUpto(upto);
    els.line.setAttribute('d', L0.solid);
    els.gap.setAttribute('d', L0.gap);
    const ar = [[x(first - 1), y(0)], ...L0.area, [x(upto), y(0)]];
    els.area.setAttribute('d', `${pathOf(ar)}Z`);
    const tx = x(L0.tip.year), ty = y(L0.tip.v);
    els.tip.setAttribute('cx', tx); els.tip.setAttribute('cy', ty);
    els.tipLabel.setAttribute('x', tx + 10); els.tipLabel.setAttribute('y', ty + 5);
    els.tipLabel.textContent = String(Math.round(L0.tip.year));
    const tipYear = Math.round(L0.tip.year);
    // Punkte sind nur vor dem Zeichnen und nach dem Auflösen da: Beim Zeichnen soll man keinen erwischen
    const hotOn = (hs) => store.revealed || (curI === 0 && hs.year <= cut);
    const onHot = G.hotspots.cum.some((hs) => hs.year === tipYear && Math.abs(L0.tip.year - tipYear) < 0.05 && hotOn(hs));
    const showTip = upto > first - 0.5 && !onHot;
    els.tip.style.opacity = showTip ? 1 : 0;
    els.tipLabel.style.opacity = showTip ? 1 : 0;

    // Zone zum Zeichnen
    const zoneOn = !store.revealed && curI >= 1;
    els.zone.style.display = zoneOn ? '' : 'none';
    box.classList.toggle('is-drawing', zoneOn);
    const hasGuess = store.guess[cut + 1] != null;
    els.zoneText.style.display = zoneOn && !hasGuess ? '' : 'none';

    // Schätzung
    let d = '';
    if (hasGuess) {
      d = `M${x(cut).toFixed(1)},${y(cutV).toFixed(1)}`;
      let yr = cut + 1;
      for (; yr <= last && store.guess[yr] != null; yr++) d += `L${x(yr).toFixed(1)},${y(store.guess[yr]).toFixed(1)}`;
      const endY = yr - 1, endV = store.guess[endY];
      els.gTip.setAttribute('cx', x(endY)); els.gTip.setAttribute('cy', y(endV));
      els.gLabel.setAttribute('x', x(endY) + 10); els.gLabel.setAttribute('y', y(endV) + (endV > real ? -10 : 18));
      els.gLabel.textContent = L(`Du: ${m1(endV)}`, `You: ${m1(endV)}`);
    }
    els.guess.setAttribute('d', d);
    els.gTip.style.display = hasGuess ? '' : 'none';
    els.gLabel.style.display = hasGuess ? '' : 'none';

    // Punkte
    for (const hs of G.hotspots.cum) {
      const v = at(hs.year);
      if (v == null) continue;
      const px = x(hs.year), py = y(v);
      hsb.place(hs.id, px, py, px > W - PAD.r - 90 ? 'left' : 'right');
      hsb.show(hs.id, hs.year <= upto + 0.01 && hotOn(hs) && !drawing);
    }
    hsb.tidy();
  }

  function layout() {
    const W = F.W(), H = F.H();
    x = scale(first - 1, last, PAD.l, W - PAD.r);
    y = scale(hi, lo, PAD.t, H - PAD.b);
    const svg = F.svg;
    svg.replaceChildren();
    const g = svgEl('g', {}, svg);
    for (const v of ticks(lo, hi, 5)) {
      if (Math.abs(v) < 1e-9) continue;
      svgEl('line', { class: 'ax-grid', x1: PAD.l, x2: W - PAD.r + 20, y1: y(v), y2: y(v) }, g);
      svgText(g, { class: 'ax-label', x: PAD.l - 10, y: y(v) + 4, 'text-anchor': 'end' }, fmt(v));
    }
    const decade = span > 60 ? 20 : span > 25 ? 10 : 2;
    for (let yr = Math.ceil(first / decade) * decade; yr <= last; yr += decade) {
      svgText(g, { class: 'ax-label', x: x(yr), y: H - 6, 'text-anchor': 'middle' }, String(yr));
    }
    els.zone = svgEl('g', {}, svg);
    svgEl('rect', { class: 'c-zone', x: x(cut), y: PAD.t, width: x(last) - x(cut), height: H - PAD.t - PAD.b }, els.zone);
    svgEl('line', { class: 'c-zone-edge', x1: x(cut), x2: x(cut), y1: PAD.t, y2: H - PAD.b }, els.zone);
    els.zoneText = svgEl('g', {}, els.zone);
    // schmale Zone (Handy): Text rechtsbündig an ihren Rand, sonst mittig
    const narrow = x(last) - x(cut) < 240;
    const zx = narrow ? x(last) - 6 : (x(cut) + x(last)) / 2, zy = y(lo + (hi - lo) * 0.25), anchor = narrow ? 'end' : 'middle';
    svgText(els.zoneText, { class: 'c-zone-text', x: zx, y: zy, 'text-anchor': anchor }, narrow ? L('Zeichne hier weiter', 'Draw on here') : L(`Zeichne hier weiter bis ${last}`, `Draw on here up to ${last}`));
    svgText(els.zoneText, { class: 'c-zone-sub', x: zx, y: zy + 22, 'text-anchor': anchor }, narrow ? L(`bis ${last}`, `up to ${last}`) : L('mit der Maus oder dem Finger', 'with the mouse or a finger'));
    els.area = svgEl('path', { class: 'c-area' }, svg);
    svgEl('line', { class: 'ax-zero', x1: PAD.l, x2: W - PAD.r + 20, y1: y(0), y2: y(0) }, svg);
    svgText(svg, { class: 'ax-label', x: PAD.l - 10, y: y(0) + 4, 'text-anchor': 'end' }, '0 m');
    els.gap = svgEl('path', { class: 'c-line c-line--gap' }, svg);
    els.line = svgEl('path', { class: 'c-line' }, svg);
    els.guess = svgEl('path', { class: 'c-guess' }, svg);
    els.gTip = svgEl('circle', { class: 'c-guess-tip', r: 4.5 }, svg);
    els.gLabel = svgText(svg, { class: 'c-guess-label' }, '');
    els.tip = svgEl('circle', { class: 'c-tip', r: 5 }, svg);
    els.tipLabel = svgText(svg, { class: 'c-tip-label' }, '');
    draw();
  }

  // ---------- Schätzung zeichnen (aus V4 guessAt): Lücken zwischen Jahren linear füllen
  function guessAt(px, py) {
    const yr = clamp(Math.round(x.inv(px)), cut + 1, last);
    const v = clamp(y.inv(py), lo, hi);
    const known = Object.keys(store.guess).map(Number).filter((k) => store.guess[k] != null);
    const lastK = Math.max(cut, ...known);
    const lastV = lastK === cut ? cutV : store.guess[lastK];
    const to = Math.min(last, yr);
    if (to > lastK) for (let k = lastK + 1; k <= to; k++) store.guess[k] = lastV + ((v - lastV) * (k - lastK)) / (to - lastK);
    else store.guess[to] = v;
    els.updateBtn?.();
    draw();
  }
  const localPt = (e) => { const r = box.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };

  return {
    id: 'cum', view: 'cum', height: steps.length * 105,
    caption: L(`Massenbilanz des ${short} seit ${first}, aufsummiert (Meter Wasser)`, `${short} mass balance since ${first}, added up (metres of water)`),
    guide: null,
    steps, until,
    mount(b, a) {
      box = b; api = a;
      F = mountFrame(box);
      hsb = hotspotButtons(F.layer, G.hotspots.cum, { label: (hs) => String(hs.year), aria: ariaFor('cum'), onClick: (hs, btn) => onHotspot('cum', hs.id, btn) });
      layout();
      setGuessStep();
      box.addEventListener('pointerdown', (e) => {
        if (store.revealed || curI < 1) return;
        const [px, py] = localPt(e);
        drawing = true;
        box.setPointerCapture(e.pointerId);
        guessAt(px, py);
        e.preventDefault();
      });
      box.addEventListener('pointermove', (e) => { if (drawing) guessAt(...localPt(e)); });
      const end = () => {
        if (!drawing) return;
        drawing = false;
        draw();
        if (store.guess[last] != null) setTimeout(reveal, 350);
      };
      box.addEventListener('pointerup', end);
      box.addEventListener('pointercancel', end);
    },
    resize() { if (F) layout(); },
    render(p, i) {
      curP = p; curI = i;
      if (i >= 2 && !store.revealed) reveal();
      draw();
    },
    button: (id) => hsb?.button(id),
    setActive: (id) => hsb?.active(id),
  };
}
