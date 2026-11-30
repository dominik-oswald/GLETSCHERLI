// Kapitel 4: Dasselbe Klima, zwei Reaktionen (2007–2021, beide jedes Jahr gemessen).
//  0  zwei gleich grosse Quadrate: Verlust pro Quadratmeter fast gleich
//  1  Umschalten auf echte Fläche (2021): Aletsch gross, Pizol ein Punkt   (wie both-sides: «gleich gross / Massstab»)
//  2  100 Quadrate = Fläche 2007: was 2021 noch da ist
//  3  100 Quadrate = Fläche: Anteil mit Altschnee im Herbst (Nährgebiet), Mittel 2007–2021
//  4  Jahr für Jahr nebeneinander, 2014 und 2021 hervorgehoben

import { UnitGrid, legend, ask } from '../units.js';
import { scene } from '../scene.js';
import { L, onLang } from '../i18n.js';
import { fmt, signed, svgEl } from '../util.js';
import { COLOR, NAME, mm } from '../data.js';

export function initCompare(root, data) {
  const v = data.vergleich;
  const years = v.years;
  const first = years[0], lastY = years[years.length - 1];
  const area = { aletsch: lastY.aletsch.area_km2, pizol: lastY.pizol.area_km2 };
  const titleEl = root.querySelector('[data-compare-title]');
  const toggle = root.querySelector('[data-scale-toggle]');
  const layers = Object.fromEntries([...root.querySelectorAll('[data-layer]')].map((el) => [el.dataset.layer, el]));

  // ---------- Quadrate, gleich gross oder massstäblich
  const sq = { aletsch: root.querySelector('[data-sq="aletsch"]'), pizol: root.querySelector('[data-sq="pizol"]') };
  const sqVal = { aletsch: root.querySelector('[data-sq-val="aletsch"]'), pizol: root.querySelector('[data-sq-val="pizol"]') };
  let scale = 'equal';
  function drawSquares() {
    const stageW = layers.squares.clientWidth || 600;
    const big = Math.round(Math.min(360, stageW * 0.62, window.innerHeight * 0.42));
    const equal = Math.round(Math.min(200, big * 0.6));
    layers.squares.style.setProperty('--sq-h', `${big}px`);
    const side = scale === 'equal'
      ? { aletsch: equal, pizol: equal }
      : { aletsch: big, pizol: Math.max(2, big * Math.sqrt(area.pizol / area.aletsch)) };
    for (const s of ['aletsch', 'pizol']) {
      resize(sq[s], side[s], big);
      sq[s].parentElement.style.width = `${side[s]}px`;
      sqVal[s].textContent = scale === 'equal'
        ? L(`${signed(v.mean_annual_mm[s])} mm pro Jahr`, `${signed(v.mean_annual_mm[s])} mm per year`)
        : `${area[s] < 1 ? fmt(area[s], 3) : fmt(area[s], 1)} km²`;
    }
    for (const b of toggle.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.scale === scale));
    titleEl.textContent = scale === 'equal'
      ? L(`Verlust pro Quadratmeter, Mittel ${first.year} bis ${lastY.year}`, `Loss per square metre, mean ${first.year} to ${lastY.year}`)
      : L(`Fläche ${lastY.year}, im richtigen Verhältnis`, `Area in ${lastY.year}, to scale`);
  }
  /**
   * Grösse wechseln, ohne width/height zu animieren: Während des Übergangs skaliert nur transform,
   * danach steht die Endgrösse fest (scharf auch bei 5 px).
   */
  function resize(el, target, big) {
    const cur = el.getBoundingClientRect().width;
    if (!cur || Math.abs(cur - target) < 0.5) { setFinal(el, target); return; }
    el.style.transition = 'none';
    el.style.width = `${big}px`;
    el.style.height = `${big}px`;
    el.style.transform = `scale(${cur / big})`;
    void el.offsetWidth;
    el.style.transition = '';
    el.style.transform = `scale(${target / big})`;
    const done = () => { el.removeEventListener('transitionend', done); setFinal(el, target); };
    el.addEventListener('transitionend', done);
  }
  function setFinal(el, size) {
    el.style.transition = 'none';
    el.style.width = `${size}px`;
    el.style.height = `${size}px`;
    el.style.transform = 'none';
    void el.offsetWidth;
    el.style.transition = '';
  }
  toggle.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-scale]');
    if (!b) return;
    scale = b.dataset.scale;
    drawSquares();
  });
  window.addEventListener('resize', () => { if (!layers.squares.hidden) drawSquares(); });

  // ---------- 100 Quadrate je Gletscher
  const hundreds = {};
  for (const s of ['aletsch', 'pizol']) {
    const g = new UnitGrid(root.querySelector(`[data-grid="h-${s}"]`), { cell: 16, gap: 4, interactive: false });
    g.set(Array.from({ length: 100 }, (_, i) => ({ key: i, x: i % 10, y: Math.floor(i / 10) })));
    hundreds[s] = g;
  }
  const hSum = (s, text) => { root.querySelector(`[data-h-sum="${s}"]`).textContent = text; };
  function drawArea() {
    for (const s of ['aletsch', 'pizol']) {
      const left = (area[s] / first[s].area_km2) * 100;      // noch da, in Prozent der Fläche 2007
      hundreds[s].paint((it, i) => paintShare(i, left, COLOR[s], { stroke: 'var(--rule-2)', strokeWidth: 1.2, dash: '3 2.5' }));
      hSum(s, `${signed(v.area_change_pct[s], 1)} %`);
      hundreds[s].svg.setAttribute('aria-label', L(
        `${NAME[s]}: Fläche ${first.year} = 100 Quadrate, ${lastY.year} noch ${fmt(left, 1)}.`,
        `${NAME[s]}: area in ${first.year} = 100 squares, ${fmt(left, 1)} left in ${lastY.year}.`,
      ));
    }
    titleEl.textContent = L(`Fläche ${first.year} = 100 Quadrate. Was ${lastY.year} noch da war`, `Area in ${first.year} = 100 squares. What was left in ${lastY.year}`);
    legend(toggleLegend(), [
      { ramp: ['#1A47AA', '#ED5217'], text: L('noch da', 'still there') },
      { cls: 'sw--dashed', text: L(`seit ${first.year} verloren`, `lost since ${first.year}`) },
    ]);
  }
  function drawAar() {
    for (const s of ['aletsch', 'pizol']) {
      const share = v.mean_aar_pct[s];
      hundreds[s].paint((it, i) => paintShare(i, share, COLOR[s], { fill: s === 'aletsch' ? 'var(--a-1)' : 'var(--p-1)' }));
      hSum(s, L(`Ø ${fmt(share)} %`, `avg ${fmt(share)} %`));
      hundreds[s].svg.setAttribute('aria-label', L(
        `${NAME[s]}: im Mittel ${fmt(share, 1)} Prozent der Fläche mit Altschnee im Herbst.`,
        `${NAME[s]}: on average ${fmt(share, 1)} per cent of the area still snow-covered in autumn.`,
      ));
    }
    titleEl.textContent = L(`Fläche mit Schnee vom Winter am Ende des Sommers, Mittel ${first.year} bis ${lastY.year}`, `Area still covered by winter snow at the end of summer, mean ${first.year} to ${lastY.year}`);
    legend(toggleLegend(), [
      { ramp: ['#1A47AA', '#ED5217'], text: L('Altschnee: hier entsteht neues Eis', 'Old snow: new ice forms here') },
      { ramp: ['#B5D2FF', '#FFBAA2'], text: L('blankes Eis: schmilzt nur', 'Bare ice: only melts') },
    ]);
  }
  // Die Legende sitzt im Kopf der Bühne, an der Stelle des Umschalters
  const capLegend = document.createElement('span');
  capLegend.className = 'legend';
  const toggleLegend = () => capLegend;
  toggle.after(capLegend);

  // ---------- Jahr für Jahr
  const pairs = pairChart(root.querySelector('[data-chart="pairs"]'), years);

  const steps = ['equal', 'area', 'loss', 'aar', 'pairs'];
  let last = 0;
  function show(i) {
    last = i;
    const s = steps[i];
    if (!s) return;
    layers.squares.hidden = !(s === 'equal' || s === 'area');
    layers.hundreds.hidden = !(s === 'loss' || s === 'aar');
    layers.pairs.hidden = s !== 'pairs';
    toggle.hidden = layers.squares.hidden;
    capLegend.hidden = !toggle.hidden;
    if (s === 'equal' || s === 'area') { scale = s; drawSquares(); }
    if (s === 'loss') drawArea();
    if (s === 'aar') drawAar();
    if (s === 'pairs') {
      titleEl.textContent = L(`Jahresbilanz ${first.year} bis ${lastY.year}, beide Gletscher`, `Annual balance ${first.year} to ${lastY.year}, both glaciers`);
      legend(capLegend, [{ fill: COLOR.aletsch, text: 'Aletsch' }, { fill: COLOR.pizol, text: 'Pizol' }]);
      pairs.draw();
    }
  }
  scene(root, show);
  onLang(() => { pairs.render(); show(last); });
}

/** Anteil als Quadrate: die ersten floor(share) voll, eines anteilig, der Rest im Stil «rest» */
function paintShare(i, share, color, rest) {
  if (i < Math.floor(share)) return { fill: color };
  if (i === Math.floor(share) && share % 1 > 0.05) return { fill: color, frac: share % 1 };
  return rest;
}

/** Zwei Balken pro Jahr, nach unten (alle Jahre negativ). 2014 und 2021 hervorgehoben. */
function pairChart(svg, years) {
  const W = 560, H = 320, top = 50, bottom = 30, left = 44;
  const min = Math.min(...years.flatMap((y) => [y.aletsch.annual_mm, y.pizol.annual_mm]));
  const y = (v) => top + (v / min) * (H - top - bottom);
  const colW = (W - left) / years.length;
  const bw = Math.min(12, (colW - 6) / 2);
  const focus = new Set([2014, 2021]);
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.style.maxWidth = `${W * 1.2}px`;
  let bars = [];

  function render() {
    svg.replaceChildren();
    bars = [];
    for (const t of [0, -1000, -2000]) {
      svgEl('line', { class: t ? 'axis-line' : 'axis-zero', x1: left, x2: W, y1: y(t), y2: y(t) }, svg);
      const lab = svgEl('text', { class: 'bar-label bar-label--muted', x: left - 8, y: y(t) + 4, 'text-anchor': 'end' }, svg);
      lab.textContent = signed(t);
    }
    const unit = svgEl('text', { class: 'bar-label bar-label--muted', x: left - 8, y: 10, 'text-anchor': 'end' }, svg);
    unit.textContent = 'mm';
    years.forEach((yr, i) => {
      const cx = left + colW * i + colW / 2;
      const g = svgEl('g', { tabindex: '0', role: 'button', class: 'pair' }, svg);
      g.setAttribute('aria-label', L(
        `${yr.year}: Aletsch ${signed(yr.aletsch.annual_mm)} mm, Pizol ${signed(yr.pizol.annual_mm)} mm. Frag beide.`,
        `${yr.year}: Aletsch ${signed(yr.aletsch.annual_mm)} mm, Pizol ${signed(yr.pizol.annual_mm)} mm. Ask both.`,
      ));
      svgEl('rect', { x: cx - colW / 2, y: top, width: colW, height: H - top - bottom, fill: 'transparent' }, g);
      const a = svgEl('rect', { x: cx - bw - 1, y: y(0), width: bw, height: y(yr.aletsch.annual_mm) - y(0), fill: COLOR.aletsch }, g);
      const p = svgEl('rect', { x: cx + 1, y: y(0), width: bw, height: y(yr.pizol.annual_mm) - y(0), fill: COLOR.pizol }, g);
      for (const r of [a, p]) r.style.transition = 'opacity 480ms cubic-bezier(0.22, 1, 0.36, 1)';
      if (i % 7 === 0 || focus.has(yr.year)) {
        const t = svgEl('text', { class: 'bar-label bar-label--muted', x: cx, y: H - 8, 'text-anchor': 'middle' }, svg);
        t.textContent = String(yr.year);
      }
      if (focus.has(yr.year)) {
        // Werte gestapelt über der Nulllinie, mit Kennzeichen statt farbiger Schrift
        [['aletsch', 30], ['pizol', 14]].forEach(([s, dy]) => {
          const ty = y(0) - dy;
          svgEl('rect', { x: cx - 26, y: ty - 8, width: 8, height: 8, fill: COLOR[s] }, g);
          const t = svgEl('text', { class: 'bar-label', x: cx - 14, y: ty, 'text-anchor': 'start' }, g);
          t.textContent = signed(yr[s].annual_mm);
        });
      }
      const go = () => ask({
        point: { glacier: 'aletsch', series: 'massenbilanz', year: yr.year },
        q: L(`Warum habt ihr ${yr.year} so unterschiedlich verloren?`, `Why did you lose such different amounts in ${yr.year}?`),
        duo: true,
      });
      g.addEventListener('click', go);
      g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
      const tt = svgEl('title', {}, g);
      tt.textContent = `${yr.year}: Aletsch ${mm(yr.aletsch.annual_mm)}, Pizol ${mm(yr.pizol.annual_mm)}`;
      bars.push({ yr, a, p });
    });
    svg.setAttribute('aria-label', L('Jahresbilanz beider Gletscher 2007 bis 2021, jedes Jahr zwei Balken.', 'Annual balance of both glaciers 2007 to 2021, two bars per year.'));
  }
  render();
  return {
    render,
    draw() { for (const b of bars) { const o = focus.has(b.yr.year) ? 1 : 0.4; b.a.style.opacity = o; b.p.style.opacity = o; } },
  };
}
