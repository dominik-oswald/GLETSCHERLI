// Einheiten: ein Quadrat = eine Messung. Zeichnet Raster in SVG, färbt sie je nach Szene um
// und kümmert sich um Tooltip, Tastatur und «Frag nach».
//
//   const g = new UnitGrid(svg, { cell: 16, gap: 4 });
//   g.set(items, { width, height, labels });       // items: { key, x, y, tip?: () => ({ title, rows, ask }) }
//   g.paint((item, i) => ({ fill, stroke, dash, opacity, delay, frac }));
//   g.ring(['a2022']);                              // Markierung von Auffälligkeiten

import { svgEl, h } from './util.js';
import { L } from './i18n.js';

// ---------- Tooltip (eines für die ganze Seite)
let tipEl, tipTitle, tipRows, tipAsk, pinnedBy = null, current = null;

function tipInit() {
  if (tipEl) return;
  tipEl = document.querySelector('[data-tip]');
  tipTitle = tipEl.querySelector('[data-tip-title]');
  tipRows = tipEl.querySelector('[data-tip-rows]');
  tipAsk = tipEl.querySelector('[data-tip-ask]');
  tipAsk.addEventListener('click', () => {
    if (current?.ask) ask(current.ask);
    hideTip(true);
  });
  document.addEventListener('pointerdown', (e) => {
    if (pinnedBy && !tipEl.contains(e.target) && !pinnedBy.contains(e.target)) hideTip(true);
  });
  window.addEventListener('scroll', () => { if (!pinnedBy) hideTip(); }, { passive: true });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hideTip(true); });
}

function showTip(content, anchor, { pin = false, owner = null } = {}) {
  tipInit();
  if (pinnedBy && !pin) return;
  current = content;
  tipTitle.textContent = content.title;
  tipRows.replaceChildren();
  for (const [k, v] of content.rows || []) {
    tipRows.append(h('dt', {}, k), h('dd', {}, v));
  }
  tipEl.classList.toggle('is-pinned', pin);
  tipEl.classList.toggle('has-ask', !!content.ask && pin);
  tipAsk.hidden = !content.ask;
  if (content.ask) tipAsk.textContent = content.ask.duo ? L('Beide fragen', 'Ask both') : L('Frag nach', 'Ask about this');
  tipEl.hidden = false;
  pinnedBy = pin ? owner : null;
  const r = anchor.getBoundingClientRect();
  const t = tipEl.getBoundingClientRect();
  let left = r.left + r.width / 2 - t.width / 2;
  left = Math.max(8, Math.min(window.innerWidth - t.width - 8, left));
  let top = r.top - t.height - 10;
  if (top < 64) top = r.bottom + 10;
  tipEl.style.left = `${Math.round(left)}px`;
  tipEl.style.top = `${Math.round(top)}px`;
}

export function hideTip(force = false) {
  if (!tipEl || (pinnedBy && !force)) return;
  tipEl.hidden = true;
  pinnedBy = null;
  current = null;
}

/** Frage an den Chat übergeben. point = { glacier, series, year }, q = Text, duo = an beide */
export function ask({ point, q, duo = false }) {
  document.dispatchEvent(new CustomEvent('glacier:ask', { detail: { point, q, duo } }));
}

// ---------- Raster
export class UnitGrid {
  constructor(svg, { cell = 16, gap = 4, interactive = true, label = '' } = {}) {
    this.svg = svg;
    this.cell = cell;
    this.gap = gap;
    this.interactive = interactive;
    this.items = [];
    this.rects = [];
    this.active = -1;
    this.labelFn = typeof label === 'function' ? label : () => label;
    svg.setAttribute('role', 'img');
    if (interactive) this.#bind();
  }

  get step() { return this.cell + this.gap; }

  set(items, { width, height, labels = [] } = {}) {
    const { svg } = this;
    svg.replaceChildren();
    this.defs = svgEl('defs', {}, svg);
    this.items = items;
    const s = this.step;
    const w = width ?? (Math.max(...items.map((it) => it.x)) + 1) * s - this.gap;
    const hgt = height ?? (Math.max(...items.map((it) => it.y)) + 1) * s - this.gap;
    svg.setAttribute('viewBox', `0 0 ${w} ${hgt}`);
    svg.style.maxWidth = `${w * 1.25}px`;
    this.labelLayer = svgEl('g', {}, svg);
    this.setLabels(labels);
    const layer = svgEl('g', {}, svg);
    this.rects = items.map((it, i) => {
      const r = svgEl('rect', {
        class: 'u', x: it.px ?? it.x * s, y: it.py ?? it.y * s, width: it.w ?? this.cell, height: it.h ?? this.cell,
        'data-i': i, 'pointer-events': 'all',
      }, layer);
      r.style.fill = 'transparent';
      return r;
    });
    this.ringLayer = svgEl('g', {}, svg);
    this.rings = items.map((it) => svgEl('rect', {
      class: 'u-ring', x: (it.px ?? it.x * s) - 3, y: (it.py ?? it.y * s) - 3,
      width: (it.w ?? this.cell) + 6, height: (it.h ?? this.cell) + 6,
    }, this.ringLayer));
    this.activeEl = svgEl('rect', { class: 'u-active', width: this.cell + 4, height: this.cell + 4, visibility: 'hidden' }, svg);
    this.updateAria();
  }

  setLabels(labels) {
    this.labelLayer.replaceChildren();
    for (const l of labels) {
      const t = svgEl('text', { x: l.x, y: l.y, class: `u-label ${l.strong ? 'u-label--strong' : ''}`, 'text-anchor': l.anchor || 'start' }, this.labelLayer);
      t.textContent = l.text;
    }
  }

  updateAria() {
    this.svg.setAttribute('aria-label', this.labelFn());
  }

  /** fn(item, i) -> { fill, stroke, dash, opacity, delay, frac, hidden } */
  paint(fn) {
    this.items.forEach((it, i) => {
      const p = fn(it, i) || {};
      const r = this.rects[i];
      const sw = p.stroke ? (p.strokeWidth ?? 1.5) : 0;
      r.style.transitionDelay = p.delay ? `${p.delay}ms` : '0ms';
      r.style.fill = p.fill ?? 'transparent';
      r.style.stroke = p.stroke ?? 'none';
      r.style.strokeWidth = sw;
      r.style.strokeDasharray = p.dash ?? 'none';
      r.style.opacity = p.hidden ? 0 : (p.opacity ?? 1);
      r.style.pointerEvents = p.hidden ? 'none' : 'all';
      // Rand nach innen: Rechteck um die halbe Strichbreite verkleinern
      const s = this.step;
      const x0 = it.px ?? it.x * s, y0 = it.py ?? it.y * s, w0 = it.w ?? this.cell, h0 = it.h ?? this.cell;
      const frac = p.frac ?? 1;
      const hh = Math.max(0, h0 * frac - sw);
      r.setAttribute('x', x0 + sw / 2);
      r.setAttribute('width', Math.max(0, w0 - sw));
      r.setAttribute('y', y0 + h0 - h0 * frac + sw / 2);
      r.setAttribute('height', hh);
      it.hidden = !!p.hidden;
    });
    this.updateAria();
  }

  ring(keys = []) {
    const set = new Set(keys);
    this.items.forEach((it, i) => this.rings[i].classList.toggle('on', set.has(it.key)));
  }

  // ---------- Bedienung
  #bind() {
    const { svg } = this;
    svg.setAttribute('tabindex', '0');
    const idx = (e) => {
      const i = Number(e.target?.dataset?.i);
      return Number.isInteger(i) && !this.items[i]?.hidden ? i : -1;
    };
    svg.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      const i = idx(e);
      if (i < 0) { if (!pinnedBy) hideTip(); return; }
      this.#show(i, false);
    });
    svg.addEventListener('pointerleave', () => hideTip());
    svg.addEventListener('click', (e) => {
      const i = idx(e);
      if (i >= 0) this.#show(i, true);
    });
    svg.addEventListener('focus', () => {
      if (this.active < 0) this.active = this.items.findIndex((it) => !it.hidden);
      this.#moveActive(this.active);
    });
    svg.addEventListener('blur', () => {
      this.activeEl.setAttribute('visibility', 'hidden');
      if (!tipEl?.matches(':focus-within')) hideTip(true);
    });
    svg.addEventListener('keydown', (e) => {
      const dirs = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] };
      if (dirs[e.key]) {
        e.preventDefault();
        this.#moveActive(this.#neighbour(this.active, ...dirs[e.key]));
      } else if (e.key === 'Home' || e.key === 'End') {
        e.preventDefault();
        const vis = this.items.map((it, i) => (it.hidden ? -1 : i)).filter((i) => i >= 0);
        this.#moveActive(e.key === 'Home' ? vis[0] : vis[vis.length - 1]);
      } else if (e.key === 'Enter' || e.key === ' ') {
        const t = this.items[this.active]?.tip?.();
        if (t?.ask) { e.preventDefault(); ask(t.ask); }
      }
    });
  }

  #neighbour(i, dx, dy) {
    const a = this.items[i];
    if (!a) return i;
    let best = i, bestD = Infinity;
    this.items.forEach((b, j) => {
      if (j === i || b.hidden) return;
      const ddx = b.x - a.x, ddy = b.y - a.y;
      if (dx && Math.sign(ddx) !== dx) return;
      if (dy && Math.sign(ddy) !== dy) return;
      const d = dx ? Math.abs(ddx) * 10 + Math.abs(ddy) * 100 : Math.abs(ddy) * 10 + Math.abs(ddx) * 100;
      if (d < bestD) { bestD = d; best = j; }
    });
    return best;
  }

  #moveActive(i) {
    if (i < 0 || !this.items[i]) return;
    this.active = i;
    const r = this.rects[i];
    const s = this.step, it = this.items[i];
    this.activeEl.setAttribute('x', (it.px ?? it.x * s) - 2);
    this.activeEl.setAttribute('y', (it.py ?? it.y * s) - 2);
    this.activeEl.setAttribute('visibility', 'visible');
    this.#show(i, false, true);
    r.dispatchEvent(new Event('unitfocus'));
  }

  #show(i, pin, force = false) {
    const it = this.items[i];
    const content = it.tip?.();
    if (!content) return;
    if (force) hideTip(true);
    showTip(content, this.rects[i], { pin, owner: this.svg });
  }
}

/** Kleine Legende als DOM: [{ swatch: 'ramp-a' | {fill, stroke, dash}, text }] */
export function legend(el, entries) {
  el.replaceChildren();
  for (const e of entries) {
    const key = h('span', { class: 'key' });
    if (e.ramp) {
      const ramp = h('span', { class: 'sw-ramp', 'aria-hidden': 'true' });
      for (const c of e.ramp) { const i = h('i'); i.style.background = c; ramp.append(i); }
      key.append(ramp);
    } else {
      const i = h('i', { class: `sw ${e.cls || ''}`, 'aria-hidden': 'true' });
      if (e.fill) i.style.background = e.fill;
      key.append(i);
    }
    key.append(h('span', {}, e.text));
    el.append(key);
  }
}
