// Gemeinsames für die schlichten Diagramme: Masse, Skalen, Rasterlinien, Punkte zum Anklicken.
// Gezeichnet wird in Pixeln (SVG so gross wie die Box), damit Schrift und Linien nie verzerren.

import { svgEl, h } from '../util.js';

export const PAD = { l: 46, r: 64, t: 14, b: 30 };

export function scale(d0, d1, r0, r1) {
  const f = (v) => r0 + ((v - d0) / (d1 - d0 || 1)) * (r1 - r0);
  f.inv = (px) => d0 + ((px - r0) / (r1 - r0 || 1)) * (d1 - d0);
  f.domain = [d0, d1];
  return f;
}

/** Runde Rasterwerte zwischen lo und hi, etwa n Stück */
export function ticks(lo, hi, n = 4) {
  const raw = (hi - lo) / n;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) || 10 * mag;
  const out = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(Math.round(v / step) * step);
  return out;
}
export const niceFloor = (v, step) => Math.floor(v / step) * step;
export const niceCeil = (v, step) => Math.ceil(v / step) * step;

/**
 * SVG und Ebene für die Knöpfe in eine leere Box setzen. Breite und Höhe werden nur gemessen, wenn sich die Box
 * ändert (ResizeObserver), nie beim Zeichnen: Ein Lesen der Masse mitten im Scrollen erzwingt sonst ein neues
 * Layout der ganzen Seite, pro Diagramm und Bild (das liess die Diagramme ruckeln).
 */
export function mountFrame(box, onResize = null) {
  box.replaceChildren();
  const svg = svgEl('svg', { 'aria-hidden': 'true', focusable: 'false' });
  const layer = h('div', { class: 'hs-layer' });
  box.append(svg, layer);
  let w = box.clientWidth || 600, hh = box.clientHeight || 400;
  // V8: Ändert sich die Box (Panel als dritte Spalte fährt herein), zeichnet das Diagramm neu, sobald die Breite
  // steht (entprellt), statt in jedem Bild der Animation das ganze SVG neu aufzubauen.
  let t = 0;
  new ResizeObserver(([e]) => {
    const nw = e.contentRect.width || w, nh = e.contentRect.height || hh;
    const changed = Math.abs(nw - w) > 1 || Math.abs(nh - hh) > 1;
    w = nw; hh = nh;
    if (changed && onResize) { clearTimeout(t); t = setTimeout(onResize, 140); }
  }).observe(box);
  return { svg, layer, W: () => w, H: () => hh, measure: () => { w = box.clientWidth || w; hh = box.clientHeight || hh; } };
}

/**
 * V15: Die Zeile unter dem Diagramm (story.js figNote) hat rechts «Angaben ohne Gewähr». Sie endet dort, wo die
 * letzte sichtbare Jahreszahl der x-Achse endet. Breite der Zahl geschätzt (12 px Schrift), kein Lesen des Layouts.
 */
export function alignNote(svg, W) {
  const note = svg.closest('.fig')?.querySelector('.fig-note');
  if (!note) return;
  let right = 0;
  for (const t of svg.querySelectorAll('text.ax-label')) {
    if (t.style.display === 'none' || t.getAttribute('text-anchor') !== 'middle') continue;
    const x = Number(t.getAttribute('x'));
    if (!Number.isFinite(x) || x > W) continue;
    right = Math.max(right, x + t.textContent.length * 3.7);
  }
  if (!right) return;
  const v = Math.max(0, Math.round(W - right));
  if (note._r !== v) { note._r = v; note.style.setProperty('--note-r', `${v}px`); }
}

/** Polyline als Pfad, Punkte [[x, y], …] */
export const pathOf = (pts) => pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join('');

/**
 * Knöpfe für die Hotspots eines Diagramms. label(hs) = kurze Beschriftung (Jahr), aria(hs) = ganzer Satz.
 * Gibt { place(id, x, y, side), show(id, on), active(id), button(id), all } zurück.
 */
export function hotspotButtons(layer, list, { label, aria, onClick }) {
  const map = new Map();
  layer.replaceChildren();
  for (const hs of list) {
    const b = h('button', { type: 'button', class: 'hs', 'data-hs': hs.id, 'aria-label': aria(hs) });
    b.append(h('span', { class: 'hs-dot', 'aria-hidden': 'true' }), h('span', { class: 'hs-year', 'aria-hidden': 'true' }, label(hs)));
    b.addEventListener('click', () => onClick(hs, b));
    layer.append(b);
    map.set(hs.id, b);
  }
  return {
    place(id, x, y, side = 'right') {
      const b = map.get(id);
      if (!b) return;
      b.style.setProperty('--x', `${x.toFixed(1)}px`);
      b.style.setProperty('--y', `${y.toFixed(1)}px`);
      b.classList.toggle('hs--left', side === 'left');
    },
    show(id, on) {
      const b = map.get(id);
      if (!b) return;
      b.classList.toggle('on', on);
      b.tabIndex = on ? 0 : -1;
    },
    active(id) { for (const [k, b] of map) b.classList.toggle('is-active', k === id); },
    /** Zwei sichtbare Punkte zu nah beieinander: Beschriftung des linken nach links klappen */
    tidy() {
      const on = [...map.values()].filter((b) => b.classList.contains('on'))
        .map((b) => ({ b, x: parseFloat(b.style.getPropertyValue('--x')), y: parseFloat(b.style.getPropertyValue('--y')) }))
        .sort((a, c) => a.x - c.x);
      for (let i = 1; i < on.length; i++) {
        if (on[i].x - on[i - 1].x < 64 && Math.abs(on[i].y - on[i - 1].y) < 24) on[i - 1].b.classList.add('hs--left');
      }
    },
    button: (id) => map.get(id),
    all: map,
  };
}
