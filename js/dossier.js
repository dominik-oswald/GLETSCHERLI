// Glacier window: everything the GLAMOS files hold about one glacier, opened by
// clicking a block in the graph. The clicked year is marked in every chart.
// Pointing at a chart moves the mark in all charts at once; clicking a chart (or
// the arrow keys) picks that year. Nothing is invented: charts show measured
// values, readouts between two measurements say "interpoliert".
import { fmtM, fmtVol } from './graph.js';
import { valueAt } from './data.js';

const $ = id => document.getElementById(id);
const nf = new Intl.NumberFormat('de-CH', { maximumFractionDigits: 0 });
const nf2 = new Intl.NumberFormat('de-CH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const loc = d3.formatLocale({ decimal: '.', thousands: '’', grouping: [3], currency: ['', ''], minus: '−' });
const signed = (v, f) => (v < 0 ? '−' : v > 0 ? '+' : '±') + f(Math.abs(v));
const fmtKm2 = v => `${nf2.format(v)} km²`;
const fmtMwe = v => `${nf.format(v)} mm w.e.`;
const fmtAsl = v => `${nf.format(v)} m ü. M.`;
const decYear = d => d.getFullYear() + (d - new Date(d.getFullYear(), 0, 1)) / 31557600000;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------- What to chart for a glacier (only what it has) ----------
function chartsFor(g) {
  const out = [];
  const obs = g.lengthObs || [];
  if (g.length) out.push({
    title: 'Länge', unit: 'm', kind: 'line', zero: true, points: g.length,
    note: `Längenänderung der Zunge seit ${g.firstYear}, aufsummiert (durchgehende Messreihe)`,
    fmt: v => signed(v, fmtM),
  });
  if (obs.length) out.push({
    title: 'Längenänderung pro Messung', unit: 'm', kind: 'bars', zero: true,
    bars: obs.map(o => ({ x0: decYear(o.s), x1: decYear(o.e), year: o.e.getFullYear(), value: o.dl })),
    note: `${obs.length} Messungen, jede über ihren Zeitraum. Unter null: Rückzug`,
    fmt: v => signed(v, fmtM),
  });
  const tongue = obs.filter(o => o.h !== null).map(o => ({ year: o.e.getFullYear(), value: o.h }));
  if (tongue.length > 1) out.push({
    title: 'Höhe der Zunge', unit: 'm ü. M.', kind: 'line', points: dedupe(tongue),
    note: 'Tiefster Punkt des Gletschers bei der Längenmessung', fmt: fmtAsl,
  });
  if (g.volume) out.push({
    title: 'Eisvolumen', unit: 'km³', kind: 'line', zero: true, points: g.volume,
    note: `Volumenänderung seit ${g.vFirst}, geodätisch gemessen`,
    fmt: v => signed(v, fmtVol),
  });
  const area = [];
  g.surveys.forEach(s => {
    if (s.aStart !== null && s.aStartYear) area.push({ year: s.aStartYear, value: s.aStart });
    if (s.aEnd !== null && s.aEndYear) area.push({ year: s.aEndYear, value: s.aEnd });
  });
  if (g.area !== null && +g.areaYear) area.push({ year: +g.areaYear, value: g.area });
  if (dedupe(area).length > 1) out.push({
    title: 'Fläche', unit: 'km²', kind: 'line', points: dedupe(area),
    note: 'Fläche laut Gletscherumriss des jeweiligen Jahres', fmt: fmtKm2,
  });
  if (g.mass) {
    out.push({
      title: 'Massenbilanz', unit: 'mm w.e.', kind: 'bars', zero: true,
      bars: g.mass.map(o => ({ x0: decYear(o.s), x1: decYear(o.e), year: o.e.getFullYear(), value: o.ba })),
      faint: g.mass.flatMap(o => [o.bw, o.bs].filter(v => v !== null).map(value => ({ x0: decYear(o.s), x1: decYear(o.e), value }))),
      note: 'Jahresbilanz (kräftig), Winter und Sommer (hell), in mm Wasseräquivalent',
      fmt: v => signed(v, fmtMwe),
    });
    const ela = g.mass.filter(o => o.ela !== null).map(o => ({ year: o.e.getFullYear(), value: o.ela }));
    if (ela.length > 1) out.push({
      title: 'Gleichgewichtslinie', unit: 'm ü. M.', kind: 'line', points: ela,
      note: 'Höhe, über der im Jahr mehr Schnee liegen bleibt als schmilzt', fmt: fmtAsl,
    });
  }
  return out;
}
// one value per year (the last one listed wins), sorted
function dedupe(points) {
  return [...new Map(points.map(p => [p.year, p.value]))].map(([year, value]) => ({ year, value })).sort((a, b) => a.year - b.year);
}

// Value of a chart in a year: { v, text } or null
function readout(spec, year) {
  if (spec.kind === 'bars') {
    const b = spec.bars.filter(b => b.year === year);
    if (!b.length) return null;
    return { v: b[b.length - 1].value, text: spec.fmt(b[b.length - 1].value) };
  }
  const exact = spec.points.find(p => p.year === year);
  if (exact) return { v: exact.value, text: spec.fmt(exact.value) };
  const v = valueAt(spec.points, year);
  return v === null ? null : { v, text: `${spec.fmt(v)} (interpoliert)` };
}

// ---------- One chart ----------
function drawChart(card, spec, dom, sel) {
  const plot = card.querySelector('.dz-plot');
  const W = Math.max(200, plot.clientWidth), H = 150, m = { t: 8, r: 8, b: 22, l: 58 };
  const svg = d3.select(plot).select('svg').attr('width', W).attr('height', H).attr('viewBox', `0 0 ${W} ${H}`);
  svg.selectAll('*').remove();
  const x = d3.scaleLinear().domain(dom).range([m.l, W - m.r]);
  const vals = spec.kind === 'line' ? spec.points.map(p => p.value) : [...spec.bars, ...(spec.faint || [])].map(b => b.value);
  if (spec.zero) vals.push(0);
  let [lo, hi] = d3.extent(vals);
  if (lo === hi) { lo -= 1; hi += 1; }
  const y = d3.scaleLinear().domain([lo, hi]).nice(4).range([H - m.b, m.t]);
  const [y0, y1] = y.domain(), tf = loc.format(`,.${d3.precisionFixed(d3.tickStep(y0, y1, 4))}f`);

  const ax = svg.append('g').attr('class', 'dz-axis');
  y.ticks(4).forEach(v => {
    ax.append('line').attr('class', v === 0 ? 'zero' : 'grid').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(v)).attr('y2', y(v));
    ax.append('text').attr('x', m.l - 6).attr('y', y(v)).attr('dy', '0.32em').attr('text-anchor', 'end').text(tf(v));
  });
  x.ticks(Math.max(2, Math.floor((W - m.l - m.r) / 64))).filter(Number.isInteger).forEach(v => {
    ax.append('text').attr('x', x(v)).attr('y', H - 6).attr('text-anchor', 'middle').text(v);
  });

  const marks = svg.append('g');
  let barEls = null, dot = null;
  if (spec.kind === 'bars') {
    const rect = (b, cls) => marks.append('rect').attr('class', cls)
      .attr('x', x(b.x0)).attr('width', Math.max(1.5, x(b.x1) - x(b.x0) - 1))
      .attr('y', y(Math.max(0, b.value))).attr('height', Math.max(0.5, Math.abs(y(b.value) - y(0))));
    (spec.faint || []).forEach(b => rect(b, 'dz-bar faint'));
    barEls = spec.bars.map(b => ({ b, el: rect(b, 'dz-bar' + (b.value > 0 ? ' pos' : '')) }));
  } else {
    marks.append('path').attr('class', 'dz-line')
      .attr('d', d3.line().x(p => x(p.year)).y(p => y(p.value))(spec.points));
    if (spec.points.length <= 60) spec.points.forEach(p => marks.append('circle').attr('class', 'dz-pt').attr('cx', x(p.year)).attr('cy', y(p.value)).attr('r', 2));
    dot = svg.append('circle').attr('class', 'dz-dot').attr('r', 4);
  }
  const rule = svg.append('line').attr('class', 'dz-rule').attr('y1', m.t).attr('y2', H - m.b);

  // pointer: preview a year in all charts, click picks it
  const yearAt = ev => Math.round(Math.min(dom[1], Math.max(dom[0], x.invert(d3.pointer(ev)[0]))));
  svg.append('rect').attr('class', 'dz-hit').attr('x', m.l).attr('y', 0).attr('width', W - m.l - m.r).attr('height', H)
    .on('pointermove', ev => sel.preview(yearAt(ev)))
    .on('pointerleave', () => sel.preview(null))
    .on('click', ev => sel.pick(yearAt(ev)));

  const val = card.querySelector('.dz-val');
  return year => {
    rule.attr('x1', x(year)).attr('x2', x(year));
    const r = readout(spec, year);
    val.textContent = r ? r.text : 'keine Messung';
    val.classList.toggle('none', !r);
    if (dot) dot.attr('visibility', r ? 'visible' : 'hidden').attr('cx', x(year)).attr('cy', r ? y(r.v) : 0);
    barEls?.forEach(({ b, el }) => el.classed('on', b.year === year));
  };
}

// ---------- The window ----------
export function createDossier() {
  const dlg = $('dossier');
  let ro = null, onClose = null, step = null;

  // close on the button, or a click on the backdrop (outside the window's box)
  dlg.addEventListener('click', e => {
    const r = dlg.getBoundingClientRect();
    const outside = e.target === dlg && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom);
    if (outside || e.target.closest('[data-close]')) dlg.close();
  });
  dlg.addEventListener('keydown', e => {
    if (step && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); step(e.key === 'ArrowLeft' ? -1 : 1); }
  });
  dlg.addEventListener('close', () => { ro?.disconnect(); ro = null; step = null; dlg.replaceChildren(); onClose?.(); });

  function open(g, year, done) {
    onClose = done;
    const specs = chartsFor(g);
    const xs = specs.flatMap(s => (s.kind === 'line' ? s.points.map(p => p.year) : s.bars.flatMap(b => [b.x0, b.x1])));
    const dom = [Math.floor(d3.min(xs)), Math.ceil(d3.max(xs))];
    const clampYear = y => Math.min(dom[1], Math.max(dom[0], y));
    const minL = g.length ? d3.min(g.length, d => d.value) : 0;
    const minV = g.volume ? d3.min(g.volume, d => d.value) : 0;

    const obs = g.lengthObs || [];
    const facts = [
      ['Gletscher-ID', esc(g.id)],
      ['Fläche', g.area !== null ? `${fmtKm2(g.area)} (${esc(g.areaYear)})` : 'nicht bekannt'],
      ['Längenmessungen', obs.length ? `${obs.length}, ${obs[0].s.getFullYear()} bis ${obs[obs.length - 1].e.getFullYear()}` : 'keine'],
      ['Längenänderung', g.length ? `${signed(g.change, fmtM)} (${g.firstYear} bis ${g.lastYear})` : 'nicht gemessen'],
      ['Volumenänderung', g.volume ? `${signed(g.vChange, fmtVol)} (${g.vFirst} bis ${g.vLast})` : 'nicht gemessen'],
      ['Massenbilanz', g.mass ? `${g.mass.length} Jahre, ${g.mass[0].e.getFullYear()} bis ${g.mass[g.mass.length - 1].e.getFullYear()}, im Mittel ${signed(d3.mean(g.mass, d => d.ba), fmtMwe)} pro Jahr` : 'nicht gemessen'],
    ];

    dlg.innerHTML = `
      <header class="dz-head">
        <div><p class="dz-kicker">Alle Daten</p><h2 id="dzTitle">${esc(g.name)}</h2></div>
        <button class="btn" type="button" data-close>Schliessen <kbd>Esc</kbd></button>
      </header>
      <dl class="facts dz-facts">${facts.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>
      <div class="dz-year">
        <button class="btn" type="button" data-step="-1" aria-label="Ein Jahr früher">←</button>
        <p><span class="dz-y" aria-live="polite"></span><span class="dz-block"></span></p>
        <button class="btn" type="button" data-step="1" aria-label="Ein Jahr später">→</button>
      </div>
      <p class="dz-hint">Auf ein Diagramm zeigen vergleicht ein anderes Jahr, klicken wählt es (oder Pfeiltasten).</p>
      <div class="dz-charts">${specs.map(s => `
        <figure class="dz-card">
          <figcaption><span class="dz-t">${s.title} <small>${s.unit}</small></span><span class="dz-val"></span></figcaption>
          <div class="dz-plot"><svg role="img" aria-label="${esc(s.title)}"></svg></div>
          <p>${esc(s.note)}</p>
        </figure>`).join('')}</div>
      ${g.surveys.length ? `<section class="dz-table"><h3>Volumenmessungen</h3><div class="dz-scroll"><table>
        <thead><tr><th>Zeitraum</th><th>Volumen</th><th>Dicke im Mittel</th><th>Fläche</th></tr></thead>
        <tbody>${g.surveys.map(s => `<tr data-from="${s.from}" data-to="${s.to}"><td>${s.from} bis ${s.to}</td>
          <td>${s.dV === null ? '–' : signed(s.dV, fmtVol)}</td><td>${s.dh === null ? '–' : signed(s.dh, v => `${nf2.format(v)} m`)}</td>
          <td>${s.aStart === null || s.aEnd === null ? '–' : `${nf2.format(s.aStart)} → ${fmtKm2(s.aEnd)}`}</td></tr>`).join('')}</tbody>
      </table></div></section>` : ''}
      <p class="dz-src">Daten: GLAMOS (glamos.ch), Gletscherliste, Längenänderung, Volumenänderung, Massenbilanz, Release 2025.</p>`;
    dlg.setAttribute('aria-labelledby', 'dzTitle');

    // selection shared by all charts
    let pinned = clampYear(year), updates = [];
    const sel = {
      preview(y) { show(y ?? pinned); },
      pick(y) { pinned = clampYear(y); show(pinned); },
    };
    const yEl = dlg.querySelector('.dz-y'), bEl = dlg.querySelector('.dz-block'), rows = [...dlg.querySelectorAll('tbody tr')];
    function show(y) {
      updates.forEach(u => u(y));
      yEl.textContent = y === pinned ? `Jahr ${y}` : `Jahr ${y} (gewählt: ${pinned})`;
      const r = valueAt(g.length, y), v = valueAt(g.volume, y);
      bEl.textContent = [
        r !== null && (r - minL < 0.5 ? 'kürzester gemessener Stand' : `${fmtM(r - minL)} länger als beim kürzesten Stand`),
        v !== null && v - minV > 1e-6 && `${fmtVol(v - minV)} mehr Eis als beim kleinsten Stand`,
      ].filter(Boolean).join(' · ');
      rows.forEach(tr => tr.classList.toggle('on', +tr.dataset.from <= y && y <= +tr.dataset.to));
    }
    const cards = [...dlg.querySelectorAll('.dz-card')];
    const draw = () => { updates = specs.map((s, i) => drawChart(cards[i], s, dom, sel)); show(pinned); };

    step = d => sel.pick(pinned + d);
    dlg.querySelectorAll('[data-step]').forEach(b => b.addEventListener('click', () => step(+b.dataset.step)));

    dlg.showModal();
    dlg.scrollTop = 0;
    draw();
    let lastW = 0;
    ro = new ResizeObserver(() => { const w = dlg.clientWidth; if (w !== lastW) { lastW = w; draw(); } });
    ro.observe(dlg);
  }

  return {
    open,
    close() { if (dlg.open) dlg.close(); },
    get isOpen() { return dlg.open; },
  };
}
