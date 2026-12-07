// Karte ohne Bibliothek: Die Kacheln der grauen Landeskarte (swisstopo) liegen lokal in assets/tiles/<karte>/
// (scripts/karten.py) und werden als Bilder in ein Raster gesetzt. Darüber liegt ein SVG in Bildschirmpixeln:
// Gletscherumriss (rot), Orte, Massstab und für das Zungen-Kapitel ein Kreis um den Zürich HB.
// Die Ränder blenden mit einer Maske in die Fläche aus («Verlauf»).
// V10: Beim Kreis ist alles um den Kreis abgedunkelt, der Kreis selbst bleibt hell. Die Abdunklung liegt in der
// Kachelebene, damit sie mit dem Verlauf an den Rändern ausblendet. Ein ResizeObserver zeichnet die Karte neu,
// wenn ihre Box die Grösse ändert (Übersicht: Karte so hoch wie die Tabelle).
//
// createMap(box, { tiles, focus, outline, places, circle, minPlaces })
//   tiles   data.karten.karten[key] (z, x0..y1, ext, rect) und key = Ordnername
//   focus   { rect: [lon0, lat0, lon1, lat1] } oder { center: [lon, lat], halfM }: dieser Ausschnitt ist ganz zu sehen
//   outline Ringe [[lon, lat], …] (SGI2016), circle { lon, lat }: Mittelpunkt für setCircle(radiusM)
//   fit     Anteil der Box, den der Ausschnitt höchstens füllt (1 = randvoll)

import { svgEl, svgText, h, fmt } from './util.js';
import { L } from './i18n.js';

const TILE = 256;
const R = 6378137;
export const worldPx = (lon, lat, z) => {
  const n = TILE * 2 ** z;
  const s = Math.sin((lat * Math.PI) / 180);
  return [((lon + 180) / 360) * n, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n];
};
/** Meter pro Kachelpixel auf dieser Breite */
export const metersPerPx = (lat, z) => (2 * Math.PI * R * Math.cos((lat * Math.PI) / 180)) / (TILE * 2 ** z);

export function createMap(box, { key, tiles, focus, outline = null, places = [], circle = null, label = null, fit = 1 }) {
  const z = tiles.z;
  box.classList.add('map');
  const wrap = h('div', { class: 'map-tiles', 'aria-hidden': 'true' });
  const layer = h('div', { class: 'map-layer' });
  for (let x = tiles.x0; x <= tiles.x1; x++) {
    for (let y = tiles.y0; y <= tiles.y1; y++) {
      const img = h('img', { src: `assets/tiles/${key}/${z}_${x}_${y}.${tiles.ext}`, alt: '', width: TILE, height: TILE, decoding: 'async', loading: 'lazy', draggable: 'false' });
      img.style.transform = `translate(${(x - tiles.x0) * TILE}px, ${(y - tiles.y0) * TILE}px)`;
      layer.append(img);
    }
  }
  wrap.append(layer);
  const dim = circle ? h('div', { class: 'map-dim' }) : null;
  if (dim) wrap.append(dim);
  const svg = svgEl('svg', { class: 'map-svg', 'aria-hidden': 'true' });
  box.replaceChildren(wrap, svg);

  // Ausschnitt in Weltpixeln
  const ox = tiles.x0 * TILE, oy = tiles.y0 * TILE;
  const tw = (tiles.x1 - tiles.x0 + 1) * TILE, th = (tiles.y1 - tiles.y0 + 1) * TILE;
  let f;
  if (focus.rect) {
    const [a, b] = [worldPx(focus.rect[0], focus.rect[3], z), worldPx(focus.rect[2], focus.rect[1], z)];
    f = { x0: a[0], y0: a[1], x1: b[0], y1: b[1] };
  } else {
    const [cx, cy] = worldPx(focus.center[0], focus.center[1], z);
    const half = focus.halfM / metersPerPx(focus.center[1], z);
    f = { x0: cx - half, y0: cy - half, x1: cx + half, y1: cy + half };
  }
  const midLat = focus.rect ? (focus.rect[1] + focus.rect[3]) / 2 : focus.center[1];

  let k = 1, tx = 0, ty = 0, W = 0, H = 0;
  const toScreen = (lon, lat) => { const [x, y] = worldPx(lon, lat, z); return [(x - ox) * k + tx, (y - oy) * k + ty]; };
  let circ = null, circR = 0;

  function layout() {
    W = box.clientWidth || 600; H = box.clientHeight || 500;
    const fw = f.x1 - f.x0, fh = f.y1 - f.y0;
    // Ausschnitt ganz zeigen (V10: mit Rand fit < 1, damit er nicht im Verlauf verschwindet), aber nie über die
    // geladenen Kacheln hinaus
    k = Math.max(Math.min(W / fw, H / fh) * fit, W / tw, H / th);
    const cx = (f.x0 + f.x1) / 2 - ox, cy = (f.y0 + f.y1) / 2 - oy;
    tx = Math.min(0, Math.max(W - tw * k, W / 2 - cx * k));
    ty = Math.min(0, Math.max(H - th * k, H / 2 - cy * k));
    layer.style.transform = `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px) scale(${k.toFixed(4)})`;
    draw();
  }

  function draw() {
    svg.replaceChildren();
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    if (outline) {
      const d = outline.map((ring) => ring.map((p, i) => { const [x, y] = toScreen(p[0], p[1]); return `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`; }).join('') + 'Z').join('');
      svgEl('path', { class: 'map-outline', d, 'fill-rule': 'evenodd' }, svg);
      if (label) {
        // Name des Gletschers neben dem Umriss: links, rechts, unten oder oben, wo er am weitesten von den Orten weg ist
        const pts = outline[0].map((p) => toScreen(p[0], p[1]));
        const by = (f) => pts.reduce((a, p) => (f(p) < f(a) ? p : a));
        const left = by((p) => p[0]), right = by((p) => -p[0]), low = by((p) => -p[1]), top = by((p) => p[1]);
        const cands = [
          { x: left[0] - 10, y: left[1] + 5, a: 'end' }, { x: right[0] + 10, y: right[1] + 5, a: 'start' },
          { x: low[0], y: low[1] + 20, a: 'middle' }, { x: top[0], y: top[1] - 10, a: 'middle' },
        ].filter((c) => c.x > 60 && c.x < W - 60 && c.y > 20 && c.y < H - 30);
        const sp = places.map((p) => toScreen(p.lon, p.lat));
        const free = (c) => Math.min(Infinity, ...sp.map((q) => Math.hypot(q[0] + 40 - c.x, q[1] - c.y)));
        const c = cands.sort((m, n) => free(n) - free(m))[0];
        if (c) svgText(svg, { class: 'map-glacier', x: c.x, y: c.y, 'text-anchor': c.a }, label);
      }
    }
    const placed = [];
    for (const p of places) {
      const [x, y] = toScreen(p.lon, p.lat);
      if (x < 12 || x > W - 12 || y < 14 || y > H - 22) continue;
      const right = x < W - 120;
      // zwei Beschriftungen nicht übereinander
      if (placed.some((q) => Math.abs(q[1] - y) < 16 && Math.abs(q[0] - x) < 110)) continue;
      placed.push([x, y]);
      const g = svgEl('g', { class: `map-place${p.main ? ' is-main' : ''}` }, svg);
      svgEl('circle', { cx: x, cy: y, r: p.main ? 4.5 : 3 }, g);
      svgText(g, { x: right ? x + 8 : x - 8, y: y + 4, 'text-anchor': right ? 'start' : 'end' }, p.name);
    }
    if (circle) {
      const g = svgEl('g', { class: 'map-circle' }, svg);
      circ = {
        g,
        disc: svgEl('circle', { class: 'map-disc' }, g),
        spoke: svgEl('line', { class: 'map-spoke' }, g),
        text: svgText(g, { class: 'map-radius', 'text-anchor': 'middle' }, ''),
        dot: svgEl('circle', { class: 'map-center', r: 5 }, g),
      };
      setCircle(circR);
    }
    scaleBar();
    svgText(svg, { class: 'map-attr', x: W - 8, y: H - 8, 'text-anchor': 'end' }, '© swisstopo');
  }

  function scaleBar() {
    const mpp = metersPerPx(midLat, z) / k;
    const target = Math.min(140, W * 0.25) * mpp;
    const nice = [50, 100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000].reduce((a, b) => (Math.abs(b - target) < Math.abs(a - target) ? b : a));
    const px = nice / mpp, x = 14, y = H - 14;
    const g = svgEl('g', { class: 'map-scale' }, svg);
    svgEl('path', { d: `M${x},${y - 5}V${y}H${x + px}V${y - 5}` }, g);
    svgText(g, { x: x + px + 6, y: y + 1 }, nice >= 1000 ? `${fmt(nice / 1000, nice % 1000 ? 1 : 0)} km` : `${nice} m`);
  }

  /** Kreis um circle mit diesem Radius in Metern (0 = versteckt) */
  function setCircle(rM, text) {
    circR = rM;
    if (!circ) return;
    const [x, y] = toScreen(circle.lon, circle.lat);
    const r = rM / (metersPerPx(circle.lat, z) / k);
    circ.disc.setAttribute('cx', x); circ.disc.setAttribute('cy', y); circ.disc.setAttribute('r', Math.max(0, r));
    // V10: aussen dunkel, innen hell (div.map-dim in der Kachelebene, CSS-Verlauf um den Mittelpunkt)
    dim.style.setProperty('--cx', `${x.toFixed(1)}px`);
    dim.style.setProperty('--cy', `${y.toFixed(1)}px`);
    dim.style.setProperty('--cr', `${Math.max(0, r).toFixed(1)}px`);
    dim.style.opacity = rM > 0 ? '1' : '0';
    circ.dot.setAttribute('cx', x); circ.dot.setAttribute('cy', y);
    // Speiche nach rechts oben, Beschriftung in der Mitte darüber
    const a = -Math.PI / 5;
    circ.spoke.setAttribute('x1', x); circ.spoke.setAttribute('y1', y);
    circ.spoke.setAttribute('x2', x + Math.cos(a) * r); circ.spoke.setAttribute('y2', y + Math.sin(a) * r);
    circ.text.setAttribute('x', x + Math.cos(a) * r * 0.55); circ.text.setAttribute('y', y + Math.sin(a) * r * 0.55 - 8);
    if (text != null) circ.text.textContent = text;
    circ.g.style.opacity = rM > 0 ? 1 : 0;
  }

  layout();
  // V10: neu zeichnen, wenn sich die Box ändert (Schriften geladen, Tabelle daneben höher oder tiefer)
  let raf = 0;
  new ResizeObserver(() => {
    const w = box.clientWidth, hh = box.clientHeight;
    if (Math.abs(w - W) < 1 && Math.abs(hh - H) < 1) return;
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(layout);
  }).observe(box);
  return { resize: layout, setCircle, metersPerScreenPx: () => metersPerPx(midLat, z) / k };
}

/** Rechteck um die Umriss-Ringe, mit Rand (Anteil) */
export function bboxOf(rings, pad = 0.3) {
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
  for (const r of rings) for (const [lon, lat] of r) { a = Math.min(a, lon); b = Math.min(b, lat); c = Math.max(c, lon); d = Math.max(d, lat); }
  const dx = (c - a) * pad, dy = (d - b) * pad;
  return [a - dx, b - dy, c + dx, d + dy];
}

export const mapAlt = (name) => L(`Karte: Lage des ${name}`, `Map: location of the ${name}`);
