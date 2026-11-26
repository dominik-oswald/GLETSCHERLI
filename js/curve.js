// Kapitel 3: Die Kurve. Mittlere kumulierte Massenbilanz der drei Gletscher mit Messreihe seit 1914.
// Wird beim Scrollen von links nach rechts gezeichnet; Rekordjahre leuchten auf.
// Alle Zahlen in den Texten werden aus data/curve.json berechnet.

import { onScrollProgress, svgEl, signed, clamp, fmt } from './util.js';
import { L, onLang, glacierName } from './i18n.js';

const M = { top: 28, right: 64, bottom: 34, left: 48 };

export function initCurve(data) {
  const section = document.querySelector('#curve');
  const fig = section.querySelector('[data-curve]');
  const svg = fig.querySelector('svg');
  const tip = fig.querySelector('.tooltip');
  const stepsEl = section.querySelector('[data-curve-steps]');
  const readEl = section.querySelector('[data-curve-read]');

  // Startpunkt 0 im Jahr vor der ersten Bilanz (Beginn der Messung)
  const pts = [{ year: data.first_year - 1, cumulative_m_we: 0, annual_m_we: null }, ...data.points];
  const at = (y) => data.points.find((p) => p.year === y);
  const last = data.points[data.points.length - 1];
  const p2000 = at(2000);
  const shareSince2000 = Math.round(((last.cumulative_m_we - p2000.cumulative_m_we) / last.cumulative_m_we) * 100);
  const peak = data.points.reduce((a, b) => (b.cumulative_m_we > a.cumulative_m_we ? b : a));
  const worst = data.points.reduce((a, b) => (b.annual_m_we < a.annual_m_we ? b : a));
  const p1950 = at(1950), p1985 = at(1985);

  // Bis zu welchem Scroll-Fortschritt gilt welcher Schritt
  const UNTIL = [0.25, 0.55, 0.85, 1.01];
  let stepLis = [];

  /** Texte neben der Kurve, in der aktuellen Sprache */
  function renderText() {
    const names = data.glaciers.map(glacierName).join(', ');
    const steps = [
      L(`${pts[0].year} beginnt die Buchhaltung. Bis ${peak.year} legen die Gletscher sogar zu: <b>${signed(peak.cumulative_m_we)}&nbsp;m</b>.`,
        `The bookkeeping starts in ${pts[0].year}. Until ${peak.year} the glaciers even grow: <b>${signed(peak.cumulative_m_we)}&nbsp;m</b>.`),
      L(`Von ${p1950.year} bis ${p1985.year} halten sich Gewinn und Verlust fast die Waage: ${signed(p1950.cumulative_m_we)} m, dann ${signed(p1985.cumulative_m_we)} m.`,
        `From ${p1950.year} to ${p1985.year} gains and losses almost balance out: ${signed(p1950.cumulative_m_we)} m, then ${signed(p1985.cumulative_m_we)} m.`),
      L(`Seit 2000 geht es fast nur noch abwärts. <b>${shareSince2000}&nbsp;%</b> des ganzen Verlusts seit ${pts[0].year} fallen in diese ${last.year - 2000} Jahre.`,
        `Since 2000 it has been downhill almost all the way. <b>${shareSince2000}%</b> of the entire loss since ${pts[0].year} falls into these ${last.year - 2000} years.`),
      L(`Das schlimmste Jahr der ganzen Reihe: <b>${worst.year}</b>, mit ${signed(worst.annual_m_we, 2)}&nbsp;m in einem einzigen Jahr. Insgesamt: <b>${signed(last.cumulative_m_we)}&nbsp;m</b>.`,
        `The worst year of the whole series: <b>${worst.year}</b>, with ${signed(worst.annual_m_we, 2)}&nbsp;m in a single year. In total: <b>${signed(last.cumulative_m_we)}&nbsp;m</b>.`),
    ];
    stepsEl.innerHTML = steps.map((s) => `<li>${s}</li>`).join('');
    stepLis = [...stepsEl.children];

    readEl.innerHTML = L(`
      <p>Die Massenbilanz sagt, wie viel Wasser ein Gletscher pro Quadratmeter in einem Jahr gewinnt oder verliert. Die Kurve zählt diese Jahreswerte zusammen.</p>
      <p>Gezeigt ist das Mittel von ${names}. Nur diese drei haben eine Messreihe seit ${pts[0].year}. ${signed(last.cumulative_m_we)}&nbsp;m heisst: Jeder Quadratmeter dieser Gletscher hat seit ${pts[0].year} im Mittel eine ${fmt(Math.abs(last.cumulative_m_we))}&nbsp;Meter hohe Wassersäule verloren.</p>
      <p>Das Jahr ${data.last_year} ist das letzte im Datensatz. 2026 fehlt noch, der GLAMOS Bericht dazu erscheint später.</p>
      <p class="small">Quelle: ${data.source}</p>`, `
      <p>The mass balance tells how much water a glacier gains or loses per square metre in one year. The curve adds up these annual values.</p>
      <p>Shown is the average of ${names}. Only these three have a measurement series going back to ${pts[0].year}. ${signed(last.cumulative_m_we)}&nbsp;m means: since ${pts[0].year}, every square metre of these glaciers has on average lost a column of water ${fmt(Math.abs(last.cumulative_m_we))}&nbsp;metres high.</p>
      <p>${data.last_year} is the last year in the dataset. 2026 is still missing; the GLAMOS report on it will be published later.</p>
      <p class="small">Source: ${data.source}</p>`);
  }
  renderText();

  // ---------- Chart aufbauen
  const axisG = svgEl('g', { class: 'axis' }, svg);
  const area = svgEl('path', { class: 'curve-area' }, svg);
  const line = svgEl('path', { class: 'curve-line' }, svg);
  const recG = svgEl('g', {}, svg);
  const cross = svgEl('line', { class: 'crosshair', visibility: 'hidden' }, svg);
  const tipDot = svgEl('circle', { class: 'curve-tip', r: 5 }, svg);
  const tipLabel = svgEl('text', { class: 'curve-tip-label' }, svg);
  const hit = svgEl('rect', { fill: 'transparent' }, svg);

  const x0 = pts[0].year, x1 = last.year;
  const yMax = Math.ceil(Math.max(...pts.map((p) => p.cumulative_m_we)) / 5) * 5;
  const yMin = Math.floor(Math.min(...pts.map((p) => p.cumulative_m_we)) / 10) * 10;
  let W, H, sx, sy, progress = 0, drawnYear = x0;

  const recordPts = data.records.map((y) => at(y));
  const recEls = recordPts.map((p) => {
    const g = svgEl('g', { class: 'record', opacity: 0 }, recG);
    svgEl('circle', { r: 5 }, g);
    // Beschriftung unten links: die Kurve kommt von oben links, dort ist Platz
    const t = svgEl('text', { 'text-anchor': 'end', x: -9, y: 19 }, g);
    t.textContent = p.year;
    return { p, g, t };
  });

  function layout() {
    W = svg.clientWidth; H = svg.clientHeight;
    sx = (y) => M.left + ((y - x0) / (x1 - x0)) * (W - M.left - M.right);
    sy = (v) => M.top + ((yMax - v) / (yMax - yMin)) * (H - M.top - M.bottom);
    axisG.innerHTML = '';
    for (let v = 0; v >= yMin; v -= 10) {
      const y = sy(v);
      svgEl('line', { x1: M.left, x2: W - M.right, y1: y, y2: y, class: v === 0 ? 'zero' : '' }, axisG);
      const t = svgEl('text', { x: M.left - 8, y: y + 4, 'text-anchor': 'end' }, axisG);
      t.textContent = v === 0 ? '0 m' : signed(v, 0);
    }
    const yLabel = svgEl('text', { x: M.left, y: M.top - 12 }, axisG);
    yLabel.textContent = L('Massenbilanz seit 1914, aufsummiert (Meter Wasser)', 'Cumulative mass balance since 1914 (metres of water)');
    for (let y = 1920; y <= x1; y += 20) {
      const t = svgEl('text', { x: sx(y), y: H - M.bottom + 20, 'text-anchor': 'middle' }, axisG);
      t.textContent = y;
    }
    hit.setAttribute('x', M.left); hit.setAttribute('y', M.top);
    hit.setAttribute('width', W - M.left - M.right); hit.setAttribute('height', H - M.top - M.bottom);
    for (const r of recEls) {
      r.g.setAttribute('transform', `translate(${sx(r.p.year)},${sy(r.p.cumulative_m_we)})`);
    }
    draw();
  }

  function draw() {
    const yEnd = x0 + (x1 - x0) * clamp(progress / 0.92);
    drawnYear = yEnd;
    const shown = pts.filter((p) => p.year <= yEnd);
    const nextP = pts.find((p) => p.year > yEnd);
    let tipPt = shown[shown.length - 1];
    let path = shown.map((p) => [sx(p.year), sy(p.cumulative_m_we)]);
    if (nextP && tipPt) {
      const f = (yEnd - tipPt.year) / (nextP.year - tipPt.year);
      const v = tipPt.cumulative_m_we + (nextP.cumulative_m_we - tipPt.cumulative_m_we) * f;
      path.push([sx(yEnd), sy(v)]);
    }
    const d = 'M' + path.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join('L');
    line.setAttribute('d', d);
    const [ex, ey] = path[path.length - 1];
    area.setAttribute('d', `${d}L${ex},${sy(0)}L${path[0][0]},${sy(0)}Z`);
    tipDot.setAttribute('cx', ex); tipDot.setAttribute('cy', ey);
    tipLabel.setAttribute('x', ex + 10); tipLabel.setAttribute('y', ey + 5);
    tipLabel.textContent = `${Math.floor(yEnd)}`;
    for (const r of recEls) r.g.setAttribute('opacity', r.p.year <= yEnd ? 1 : 0);
    stepLis.forEach((li, i) => li.classList.toggle('on', progress < UNTIL[i] && (i === 0 || progress >= UNTIL[i - 1])));
  }

  // Hover: Fadenkreuz und Tooltip auf dem gezeichneten Teil
  function hover(ev) {
    const r = svg.getBoundingClientRect();
    const mx = ev.clientX - r.left;
    const year = Math.round(x0 + ((mx - M.left) / (W - M.left - M.right)) * (x1 - x0));
    const p = data.points.find((q) => q.year === year);
    if (!p || year > drawnYear) return leave();
    const x = sx(p.year), y = sy(p.cumulative_m_we);
    cross.setAttribute('x1', x); cross.setAttribute('x2', x);
    cross.setAttribute('y1', M.top); cross.setAttribute('y2', H - M.bottom);
    cross.setAttribute('visibility', 'visible');
    tip.hidden = false;
    tip.style.left = `${x}px`; tip.style.top = `${y}px`;
    tip.innerHTML = `<b>${p.year}</b>${L('Jahresbilanz', 'Annual balance')} ${signed(p.annual_m_we, 2)}&nbsp;m<br>${L('Seit 1914', 'Since 1914')} ${signed(p.cumulative_m_we)}&nbsp;m`;
  }
  function leave() { cross.setAttribute('visibility', 'hidden'); tip.hidden = true; }
  hit.addEventListener('pointermove', hover);
  hit.addEventListener('pointerleave', leave);

  onScrollProgress(section, (p) => { progress = p; draw(); });
  window.addEventListener('resize', layout);
  onLang(() => { leave(); renderText(); layout(); });
  layout();
}
