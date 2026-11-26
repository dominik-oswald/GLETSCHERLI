// Kapitel 4 bis 7: zusätzliche Fakten aus den GLAMOS Daten, für ein breites Publikum.
// Alle Zahlen kommen aus data/story.json, data/curve.json und den Faktenblättern
// (erzeugt von scripts/build_data.py). Hier wird nur gerechnet und gezeichnet.

import { svgEl, signed, fmt, fmt1 } from './util.js';
import { L, onLang } from './i18n.js';

// ---------- 4 Jedes Jahr ein Balken
export function initBars(curve, story) {
  const title = document.querySelector('[data-years-title]');
  const renderTitle = () => { title.textContent = L(`Das letzte Plusjahr war ${story.last_plus_year}.`, `The last year with a gain was ${story.last_plus_year}.`); };
  renderTitle();
  const fig = document.querySelector('[data-bars]');
  const svg = fig.querySelector('svg');
  const tip = fig.querySelector('.tooltip');
  const pts = curve.points;
  const records = new Set(curve.records);
  const M = { top: 12, right: 8, bottom: 66, left: 44 };
  const yMax = 1, yMin = Math.floor(Math.min(...pts.map((p) => p.annual_m_we)) * 2) / 2;

  function draw() {
    const W = svg.clientWidth, H = svg.clientHeight;
    svg.innerHTML = '';
    const band = (W - M.left - M.right) / pts.length;
    const sx = (i) => M.left + i * band;
    const sy = (v) => M.top + ((yMax - v) / (yMax - yMin)) * (H - M.top - M.bottom);
    const axis = svgEl('g', { class: 'axis' }, svg);
    for (let v = yMax; v >= Math.ceil(yMin); v -= 1) {
      svgEl('line', { x1: M.left, x2: W - M.right, y1: sy(v), y2: sy(v), class: v === 0 ? 'zero' : '' }, axis);
      svgEl('text', { x: M.left - 8, y: sy(v) + 4, 'text-anchor': 'end' }, axis).textContent = v === 0 ? '0 m' : signed(v, 0);
    }
    const bars = svgEl('g', {}, svg);
    pts.forEach((p, i) => {
      const v = p.annual_m_we;
      const cls = records.has(p.year) ? 'bar-record' : v > 0 ? 'bar-plus' : 'bar-minus';
      const y = Math.min(sy(0), sy(v));
      svgEl('rect', { class: cls, x: sx(i) + band * 0.14, y, width: Math.max(1, band * 0.72), height: Math.max(1, Math.abs(sy(v) - sy(0))), rx: Math.min(2, band * 0.2) }, bars);
    });
    // Jahrzehnte: wie viele Jahre mit Zuwachs
    const dec = svgEl('g', {}, svg);
    for (const d of story.decades) {
      const i0 = pts.findIndex((p) => p.year >= d.decade);
      const i1 = i0 + d.years;
      const cx = (sx(i0) + sx(i1)) / 2;
      svgEl('line', { x1: sx(i0) + 2, x2: sx(i1) - 2, y1: H - M.bottom + 14, y2: H - M.bottom + 14, class: 'axis-dec', stroke: 'currentColor', opacity: 0.25 }, dec);
      // Schmaler Bildschirm: nur die Anzahl und das Jahr, sonst überlappen die Beschriftungen
      const narrow = W < 600 ? ' is-narrow' : '';
      svgEl('text', { class: `decade-count${narrow}`, x: cx, y: H - M.bottom + 40, 'text-anchor': 'middle' }, dec).textContent = narrow ? d.plus : `${d.plus}/${d.years}`;
      // die angebrochenen Jahrzehnte am Rand etwas nach aussen rücken
      const nudge = !narrow ? 0 : d === story.decades[0] ? -5 : d === story.decades[story.decades.length - 1] ? 5 : 0;
      svgEl('text', { class: `decade-label${narrow}`, x: cx + nudge, y: H - 4, 'text-anchor': 'middle' }, dec).textContent = narrow ? d.decade : `${d.decade}${L('er', 's')}`;
    }
    // Hover: ein Treffer-Streifen pro Jahr
    const hits = svgEl('g', {}, svg);
    pts.forEach((p, i) => {
      const r = svgEl('rect', { class: 'bar-hit', x: sx(i), y: M.top, width: band, height: H - M.top - M.bottom }, hits);
      r.addEventListener('pointerenter', () => {
        tip.hidden = false;
        tip.style.left = `${sx(i) + band / 2}px`;
        tip.style.top = `${Math.min(sy(0), sy(p.annual_m_we))}px`;
        tip.innerHTML = `<b>${p.year}</b>${signed(p.annual_m_we, 2)}&nbsp;m ${L('Wasser', 'of water')}`;
      });
    });
    hits.addEventListener('pointerleave', () => { tip.hidden = true; });
  }
  draw();
  window.addEventListener('resize', debounce(draw));
  onLang(() => { tip.hidden = true; renderTitle(); draw(); });
}

// ---------- 5 Der Winter ist nicht schuld
export function initSeasons(story) {
  const box = langBox(document.querySelector('[data-seasons]'));
  const render = () => renderSeasons(box, story);
  render();
  onLang(render);
}

function renderSeasons(box, story) {
  const [aletsch] = story.seasons;
  const short = (n) => n.replace('Grosser Aletschgletscher', 'Aletsch');
  const rows = story.seasons.flatMap((s) => [
    { name: short(s.name), what: L('Schnee im Winter', 'Winter snow'), a: s.winter_early_m, b: s.winter_late_m, pct: s.winter_change_pct, summer: false },
    { name: short(s.name), what: L('Schmelze im Sommer', 'Summer melt'), a: s.summer_early_m, b: s.summer_late_m, pct: s.summer_change_pct, summer: true },
  ]);
  const max = Math.ceil(Math.max(...rows.map((r) => Math.max(r.a, r.b))) * 2) / 2;
  const pct = (v) => `${v === 0 ? '±0' : signed(v, 0)}${L('\u00a0', '')}%`;

  const range = (r) => r.replace('–', L(' bis ', ' to '));
  box.innerHTML = `
    <div class="well grained">
      <p class="big-figure">${pct(aletsch.summer_change_pct)}</p>
      <p class="big-figure-label">${L(
        `Schmelze im Sommer am Grossen Aletsch. Pro Quadratmeter gehen heute jeden Sommer ${fmt1(aletsch.summer_late_m)}&nbsp;m Wasser verloren, früher ${fmt1(aletsch.summer_early_m)}&nbsp;m.`,
        `Summer melt on the Great Aletsch. Today every square metre loses ${fmt1(aletsch.summer_late_m)}&nbsp;m of water each summer; it used to be ${fmt1(aletsch.summer_early_m)}&nbsp;m.`,
      )}</p>
    </div>
    <figure class="season-fig" style="margin:0">
      <table class="season-table">
        <thead><tr><th scope="col">${L('Gletscher', 'Glacier')}</th><th scope="col">${range(aletsch.early)} ${L('und', 'and')} ${range(aletsch.late)}</th><th scope="col" class="chg">${L('Änderung', 'Change')}</th></tr></thead>
        <tbody>${rows.map((r) => `
          <tr>
            <td class="name">${r.name}<i>${r.what}</i></td>
            <td class="dumb">${dumbbell(r, max)}</td>
            <td class="chg">${pct(r.pct)}</td>
          </tr>`).join('')}
        </tbody>
      </table>
    </figure>`;
}

function dumbbell(r, max) {
  const x = (v) => ((v / max) * 100).toFixed(1);
  const lo = Math.min(r.a, r.b), hi = Math.max(r.a, r.b);
  return `<div class="dumb-row" role="img" aria-label="${L(`${fmt1(r.a)} Meter, dann ${fmt1(r.b)} Meter`, `${fmt1(r.a)} metres, then ${fmt1(r.b)} metres`)}">
      <span class="dumb-track" style="left:${x(lo)}%;width:${(x(hi) - x(lo)).toFixed(1)}%"></span>
      <span class="dumb-dot dumb-early" style="left:${x(r.a)}%"></span>
      <span class="dumb-dot dumb-late${r.summer ? ' is-summer' : ''}" style="left:${x(r.b)}%"></span>
    </div><span class="dumb-vals">${fmt1(r.a)} → ${fmt1(r.b)}&nbsp;m</span>`;
}

// ---------- 6 Die Schneegrenze klettert (Claridenfirn) und Gries ohne Schnee
export function initSnowline(story) {
  const root = document.querySelector('[data-snowline]');
  const text = root.querySelector('.snowline-text');
  const c = story.ela.find((e) => e.name === 'Claridenfirn');
  const y22 = story.clariden_2022;
  const g = story.gries_aar0;
  const box = langBox(text);
  const renderFacts = () => {
    box.innerHTML = `
    <dl class="facts">
      <div><dt>${L('Claridenfirn, Mittel 1915 bis 1944', 'Claridenfirn, average 1915 to 1944')}</dt><dd>${fmt(c.early_m)}&nbsp;m</dd></div>
      <div><dt>${L('Mittel 1996 bis 2025', 'Average 1996 to 2025')}</dt><dd>${fmt(c.late_m)}&nbsp;m</dd></div>
      <div class="is-alarm"><dt>${L(`2022, über dem höchsten Punkt (${fmt(y22.h_max_m)}&nbsp;m)`, `2022, above the highest point (${fmt(y22.h_max_m)}&nbsp;m)`)}</dt><dd>${fmt(y22.ela_m)}&nbsp;m</dd></div>
    </dl>
    <p>${L(`Am Griesgletscher blieb seit ${g.since} in ${g.years.length} von ${g.measured} Sommern nirgends Schnee liegen.`, `On the Gries Glacier, no snow at all survived in ${g.years.length} of ${g.measured} summers since ${g.since}.`)}</p>`;
  };
  renderFacts();

  const fig = document.createElement('figure');
  fig.className = 'snow-figure';
  fig.innerHTML = '<svg class="diagram" role="img"></svg>';
  root.appendChild(fig);
  const svg = fig.querySelector('svg');
  const hMin = 2556; // tiefster Punkt 2022 laut GLAMOS (h_min)

  function draw() {
    const W = svg.clientWidth, H = svg.clientHeight;
    svg.innerHTML = '';
    svg.setAttribute('aria-label', L(
      `Höhenprofil: Claridenfirn zwischen ${fmt(hMin)} und ${fmt(y22.h_max_m)} Metern, mit der Schneegrenze ${fmt(c.early_m)} m, ${fmt(c.late_m)} m und ${fmt(y22.ela_m)} m im Jahr 2022.`,
      `Elevation profile: Claridenfirn between ${fmt(hMin)} and ${fmt(y22.h_max_m)} metres, with the snow line at ${fmt(c.early_m)} m, ${fmt(c.late_m)} m and ${fmt(y22.ela_m)} m in 2022.`,
    ));
    const lo = 2400, hi = 3450, padR = 150;
    const sy = (h) => H - ((h - lo) / (hi - lo)) * H;
    // schematischer Hang, Gipfel knapp über dem Gletscher
    const top = y22.h_max_m + 60;
    const hill = [[0, 2420], [0.18, 2520], [0.42, 2760], [0.62, 3020], [0.74, y22.h_max_m], [0.8, top], [0.9, 3080], [1, 2900]];
    const px = (t) => t * (W - padR);
    svgEl('path', { class: 'mountain', d: `M0,${H} ` + hill.map(([t, h]) => `L${px(t).toFixed(1)},${sy(h).toFixed(1)}`).join(' ') + ` L${px(1)},${H} Z` }, svg);
    // Gletscher auf dem Hang zwischen h_min und h_max
    const along = (h) => {
      for (let i = 1; i < hill.length; i++) {
        const [t0, h0] = hill[i - 1], [t1, h1] = hill[i];
        if (h >= h0 && h <= h1) return t0 + ((h - h0) / (h1 - h0)) * (t1 - t0);
      }
      return 0;
    };
    const steps = 14;
    const surf = [];
    for (let i = 0; i <= steps; i++) {
      const h = hMin + ((y22.h_max_m - hMin) * i) / steps;
      surf.push([px(along(h)), sy(h)]);
    }
    const thick = surf.map(([x, y], i) => [x, y - Math.sin((i / steps) * Math.PI) * 16]);
    svgEl('path', { class: 'glacier-body', d: 'M' + thick.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' L') + ' L' + surf.reverse().map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' L') + ' Z' }, svg);
    // Schneegrenzen
    const lines = [
      { h: c.early_m, cls: 'ela-early', label: `1915 ${L('bis', 'to')} 1944: ${fmt(c.early_m)} m` },
      { h: c.late_m, cls: 'ela-late', label: `1996 ${L('bis', 'to')} 2025: ${fmt(c.late_m)} m` },
      { h: y22.ela_m, cls: 'ela-2022', label: `2022: ${fmt(y22.ela_m)} m`, alarm: true },
    ];
    for (const l of lines) {
      svgEl('line', { class: l.cls, x1: 0, x2: W - padR + 8, y1: sy(l.h), y2: sy(l.h) }, svg);
      svgEl('text', { class: `ela-label${l.alarm ? ' is-alarm' : ''}`, x: W - padR + 14, y: sy(l.h) + 4 }, svg).textContent = l.label;
    }
    svgEl('text', { class: 'ela-label', x: px(along(hMin)) - 12, y: sy(hMin) + 4, 'text-anchor': 'end' }, svg).textContent = 'Claridenfirn 2022';
  }
  draw();
  window.addEventListener('resize', debounce(draw));
  onLang(() => { renderFacts(); draw(); });
}

// ---------- 7 Die Zunge zieht sich zurück (Grosser Aletsch)
export function initTongue(story, aletsch) {
  const root = document.querySelector('[data-tongue]');
  const t = story.aletsch_tongue;
  const marks = t.marks;
  const total = -marks[marks.length - 1].m;
  const vol = aletsch.volume[aletsch.volume.length - 1];
  const perField = 105 / -t.per_year_since_2000_m;

  const box = langBox(root);
  box.innerHTML = `
    <figure class="tongue-figure">
      <svg class="diagram" role="img"></svg>
    </figure>
    <ul class="figures"></ul>`;
  const figures = box.querySelector('.figures');
  const renderFigures = () => {
    figures.innerHTML = `
      <li><strong>${signed(-total / 1000)}&nbsp;km</strong><span>${L(`Länge seit ${marks[0].year}. So weit liegt das Ende der Zunge heute weiter oben im Tal.`, `Length since ${marks[0].year}. That is how much further up the valley the tongue ends today.`)}</span></li>
      <li><strong>${fmt(-t.per_year_since_2000_m)}&nbsp;m</strong><span>${L(`Rückzug pro Jahr seit 2000. Alle ${fmt1(perField)} Jahre ein Fussballfeld.`, `Retreat per year since 2000. One football pitch every ${fmt1(perField)} years.`)}</span></li>
      <li><strong>${signed(vol.mean_thickness_change_m, 0)}&nbsp;m</strong><span>${L(`Eisdicke im Mittel, ${vol.from} bis ${vol.to}. Etwa so hoch wie ein Haus mit 20 Stockwerken.`, `Average ice thickness, ${vol.from} to ${vol.to}. About the height of a 20-storey building.`)}</span></li>`;
  };
  renderFigures();

  const svg = box.querySelector('.tongue-figure svg');
  function draw() {
    const W = svg.clientWidth, H = svg.clientHeight;
    svg.innerHTML = '';
    svg.setAttribute('aria-label', L(
      `Rückzug der Gletscherzunge des Grossen Aletsch von ${marks[0].year} bis ${marks[marks.length - 1].year}: ${fmt(total)} Meter.`,
      `Retreat of the Great Aletsch Glacier tongue from ${marks[0].year} to ${marks[marks.length - 1].year}: ${fmt(total)} metres.`,
    ));
    const keep = W * 0.16;                  // links: der Gletscher, der noch da ist
    const sx = (m) => keep + (m / total) * (W - keep - 8);
    const y0 = H * 0.42, h = H * 0.2;
    // heutiger Gletscher, mit abgerundeter Zunge
    svgEl('path', { class: 'tongue-ice', d: `M0,${y0 - h / 2} L${keep - 10},${y0 - h / 2} Q${keep + 4},${y0} ${keep - 10},${y0 + h / 2} L0,${y0 + h / 2} Z` }, svg);
    // verlorene Abschnitte: Ende 1870 ganz rechts, heutiges Ende links; der jüngste hervorgehoben
    for (let i = 1; i < marks.length; i++) {
      const from = total + marks[i - 1].m; // Abstand vom heutigen Ende
      const to = total + marks[i].m;
      const now = i === marks.length - 1;
      const x1 = sx(to), x2 = sx(from);
      svgEl('rect', { class: `tongue-seg${now ? ' is-now' : ''}`, x: x1, y: y0 - h / 2, width: Math.max(1, x2 - x1), height: h }, svg);
      svgEl('line', { class: 'tongue-tick', x1: x2, x2, y1: y0 - h / 2, y2: y0 + h / 2 }, svg);
    }
    for (const m of marks) {
      const x = sx(total + m.m);
      const anchor = m === marks[0] ? 'end' : 'middle';
      svgEl('text', { class: 'tongue-year', x, y: y0 - h / 2 - 12, 'text-anchor': anchor }, svg).textContent = m.year;
      if (m.m !== 0) svgEl('text', { class: 'tongue-m', x, y: y0 + h / 2 + 20, 'text-anchor': anchor }, svg).textContent = `${signed(m.m / 1000)} km`;
    }
    // Massstab: ein Fussballfeld
    const fx = sx(total) - (sx(105) - sx(0));
    svgEl('rect', { class: 'tongue-ice', x: fx, y: H - 20, width: sx(105) - sx(0), height: 6, opacity: 0.6 }, svg);
    svgEl('text', { class: 'tongue-m', x: fx - 8, y: H - 13, 'text-anchor': 'end' }, svg).textContent = L('Massstab: ein Fussballfeld, 105 m', 'Scale: one football pitch, 105 m');
  }
  draw();
  window.addEventListener('resize', debounce(draw));
  onLang(() => { renderFigures(); draw(); });
}

/** Hülle für Inhalte, die beim Sprachwechsel neu geschrieben werden; für das Layout unsichtbar */
function langBox(parent) {
  const box = document.createElement('div');
  box.style.display = 'contents';
  parent.appendChild(box);
  return box;
}

function debounce(fn, ms = 200) {
  let t = 0;
  return () => { clearTimeout(t); t = setTimeout(fn, ms); };
}
