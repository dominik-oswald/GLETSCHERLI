// Karte ohne Bibliothek: Die Kacheln der grauen Landeskarte (swisstopo) liegen lokal in assets/tiles/<karte>/
// (scripts/karten.py) und werden als Bilder in ein Raster gesetzt. Darüber liegt ein SVG in Bildschirmpixeln:
// Gletscherumriss (rot), Orte, Massstab und für das Zungen-Kapitel eine Strecke ab dem Zürich HB (V12, vorher Kreis).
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

export function createMap(box, { key, tiles, focus, outline = null, places = [], circle = null, route = null, label = null, fit = 1, onTurn = null }) {
  const z = tiles.z;
  box.classList.add('map');
  const wrap = h('div', { class: 'map-tiles', 'aria-hidden': 'true' });
  const layer = h('div', { class: 'map-layer' });
  for (let x = tiles.x0; x <= tiles.x1; x++) {
    for (let y = tiles.y0; y <= tiles.y1; y++) {
      // V13: tiles.url(z, x, y) = Kacheln live von swisstopo (eigener Standort), sonst die lokalen
      const src = tiles.url ? tiles.url(z, x, y) : `assets/tiles/${key}/${z}_${x}_${y}.${tiles.ext}`;
      const img = h('img', { src, alt: '', width: TILE, height: TILE, decoding: 'async', loading: 'lazy', draggable: 'false' });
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
  // V12: Strecke statt Kreis. route = { from: {lon, lat}, to: {lon, lat}, marks: [{ s, year, label }] }: eine Linie
  // vom Start Richtung Ziel, s Meter lang (setRoute). Die Striche sind Jahre, beschriftet nur die mit label.
  // V13: Die Richtung lässt sich drehen (am Ende der Strecke ziehen), der Start bleibt fest. route.dir = { ex, ny }
  // (Einheitsvektor Ost, Nord) setzt eine Richtung von Anfang an, sonst zeigt die Strecke zu route.to.
  let rt = null, rtS = 0, rtYear = '', turned = !!route?.turned;
  const rtDir = route ? (() => {
    const c = Math.cos((route.from.lat * Math.PI) / 180);
    if (route.dir) return { ex: route.dir.ex, ny: route.dir.ny, c };
    const dx = (route.to.lon - route.from.lon) * 111320 * c, dy = (route.to.lat - route.from.lat) * 110574, d = Math.hypot(dx, dy);
    return { ex: dx / d, ny: dy / d, c };
  })() : null;
  /** Punkt s Meter vom Start Richtung Ziel, in Bildschirmpixeln */
  const along = (s) => toScreen(route.from.lon + (rtDir.ex * s) / (111320 * rtDir.c), route.from.lat + (rtDir.ny * s) / 110574);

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
    // V12: Orte direkt an der Strecke weglassen (ausser Start und Ziel), sonst kollidieren sie mit den Jahreszahlen
    const nearRoute = route ? (() => {
      const [ax, ay] = along(0), [bx, by] = along(route.total ?? 0), vx = bx - ax, vy = by - ay, vv = vx * vx + vy * vy || 1;
      return (x, y) => { const t = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / vv)); return Math.hypot(x - ax - t * vx, y - ay - t * vy) < 70; };
    })() : null;
    for (const p of places) {
      const [x, y] = toScreen(p.lon, p.lat);
      if (x < 12 || x > W - 12 || y < 14 || y > H - 22) continue;
      if (nearRoute && !p.main && (turned || p.name !== route.to?.name) && nearRoute(x, y)) continue;
      // V13: den Start auf die Seite gegenüber der Strecke schreiben, sonst liegen die Striche darauf
      const right = p.main && rtDir && Math.abs(rtDir.ex) > 0.35 ? rtDir.ex < 0 : x < W - 120;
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
    if (route) {
      const g = svgEl('g', { class: 'map-route' }, svg);
      rt = {
        g,
        orbit: svgEl('circle', { class: 'map-route-orbit' }, g),
        ghost: svgEl('line', { class: 'map-route-ghost' }, g),
        line: svgEl('line', { class: 'map-route-line' }, g),
        ticks: svgEl('g', { class: 'map-route-ticks' }, g),
        start: svgEl('circle', { class: 'map-route-start', r: 5 }, g),
        // V13: breite, unsichtbare Linie und ein Griff am Ende: dort kann man die Strecke drehen
        hit: svgEl('line', { class: 'map-route-hit' }, g),
        turn: svgEl('path', { class: 'map-route-turn' }, g),
        handle: svgEl('circle', { class: 'map-route-handle map-route-hit', r: 13 }, g),
        tip: svgEl('circle', { class: 'map-route-tip', r: 7 }, g),
        year: svgText(g, { class: 'map-route-year' }, ''),
        hint: svgText(g, { class: 'map-route-hint' }, L('Zieh mich, um zu drehen', 'Drag me to turn')),
      };
      g.classList.toggle('was-turned', turned);
      if (onTurn) g.classList.add('is-turnable');
      setRoute(rtS, rtYear);
    }
    scaleBar();
    svgText(svg, { class: 'map-attr', x: W - 8, y: H - 8, 'text-anchor': 'end' }, '© swisstopo');
  }

  /**
   * V15 (Handy): «Zieh mich, um zu drehen» lief rechts aus der Karte. Passt der Hinweis nicht auf seine Seite, kommt er
   * auf die andere Seite, eine Zeile unter die Jahreszahl; zum Schluss wird er ganz in die Karte geschoben.
   */
  function fitHint(hx, hy, xe, ye, dir) {
    const tw = rt.hint.getComputedTextLength?.() || 0;
    if (!tw || !W) return;
    const m = 8;
    const left = (x, anchor) => (anchor === 'start' ? x : anchor === 'end' ? x - tw : x - tw / 2);
    let anchor = rt.hint.getAttribute('text-anchor'), x = hx, y = hy;
    const fits = (x0) => x0 >= m && x0 + tw <= W - m;
    if (!fits(left(x, anchor)) && anchor !== 'middle') {
      anchor = anchor === 'start' ? 'end' : 'start';
      x = xe - dir * 20; y = ye + 26;
    }
    const l = Math.min(Math.max(left(x, anchor), m), W - m - tw);
    rt.hint.setAttribute('text-anchor', 'start');
    rt.hint.setAttribute('x', l.toFixed(1)); rt.hint.setAttribute('y', y.toFixed(1));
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

  /** Strecke bis s Meter, Jahreszahl an der Spitze */
  function setRoute(sM, yearText = '') {
    rtS = sM; rtYear = yearText;
    if (!rt) return;
    const [x0, y0] = along(0), [x1, y1] = along(Math.max(0, sM)), [xe, ye] = along(route.total ?? sM);
    rt.ghost.setAttribute('x1', x0); rt.ghost.setAttribute('y1', y0); rt.ghost.setAttribute('x2', xe); rt.ghost.setAttribute('y2', ye);
    rt.line.setAttribute('x1', x0); rt.line.setAttribute('y1', y0); rt.line.setAttribute('x2', x1); rt.line.setAttribute('y2', y1);
    rt.start.setAttribute('cx', x0); rt.start.setAttribute('cy', y0);
    rt.tip.setAttribute('cx', x1); rt.tip.setAttribute('cy', y1);
    rt.hit.setAttribute('x1', x0); rt.hit.setAttribute('y1', y0); rt.hit.setAttribute('x2', xe); rt.hit.setAttribute('y2', ye);
    rt.handle.setAttribute('cx', xe); rt.handle.setAttribute('cy', ye);
    rt.orbit.setAttribute('cx', x0); rt.orbit.setAttribute('cy', y0); rt.orbit.setAttribute('r', Math.hypot(xe - x0, ye - y0).toFixed(1));
    {
      // Dreh-Pfeil am Ende: kurzer Bogen auf dem Umkreis, an beiden Enden eine Spitze
      const r = Math.hypot(xe - x0, ye - y0), a = Math.atan2(ye - y0, xe - x0), da = Math.min(0.6, 30 / (r || 1));
      const p = (t) => [x0 + Math.cos(a + t) * r, y0 + Math.sin(a + t) * r];
      const head = (t, sgn) => {
        const [x, y] = p(t), tx = -Math.sin(a + t) * sgn, ty = Math.cos(a + t) * sgn, nx = Math.cos(a + t), ny = Math.sin(a + t);
        const bx = x - tx * 6, by = y - ty * 6;
        return `M${(bx + nx * 4).toFixed(1)},${(by + ny * 4).toFixed(1)}L${x.toFixed(1)},${y.toFixed(1)}L${(bx - nx * 4).toFixed(1)},${(by - ny * 4).toFixed(1)}`;
      };
      const [ax, ay] = p(-da), [bx, by] = p(da);
      rt.turn.setAttribute('d', `M${ax.toFixed(1)},${ay.toFixed(1)}A${r.toFixed(1)},${r.toFixed(1)} 0 0 1 ${bx.toFixed(1)},${by.toFixed(1)}${head(da, 1)}${head(-da, -1)}`);
    }
    // Normale zur Linie (Bildschirm): Striche quer, Beschriftung links bzw. rechts davon
    const L0 = Math.hypot(xe - x0, ye - y0) || 1;
    const nx = -(ye - y0) / L0, ny = (xe - x0) / L0;
    const side = nx < 0 ? -1 : 1;                           // Beschriftung möglichst nach rechts
    rt.ticks.replaceChildren();
    for (const m of route.marks || []) {
      if (m.s > sM + 0.5) continue;
      const [x, y] = along(m.s), len = m.label ? 9 : 5;
      svgEl('line', { x1: x - nx * len, y1: y - ny * len, x2: x + nx * len, y2: y + ny * len, class: m.label ? 'is-lbl' : '' }, rt.ticks);
      if (m.label) svgText(rt.ticks, { x: x + side * nx * 16, y: y + side * ny * 16 + 4, 'text-anchor': side * nx >= 0 ? 'start' : 'end' }, m.label);
    }
    rt.year.setAttribute('x', x1 - side * nx * 16); rt.year.setAttribute('y', y1 - side * ny * 16 + 6);
    rt.year.setAttribute('text-anchor', side * nx >= 0 ? 'end' : 'start');
    rt.year.textContent = yearText;
    // V13: Hinweis am Griff, quer zur Strecke auf der Seite gegenüber der Jahreszahl (bis zum ersten Drehen)
    const hx = xe + side * nx * 20, hy = ye + side * ny * 20 + 4;
    rt.hint.setAttribute('x', hx.toFixed(1)); rt.hint.setAttribute('y', hy.toFixed(1));
    rt.hint.setAttribute('text-anchor', Math.abs(side * nx) < 0.3 ? 'middle' : side * nx > 0 ? 'start' : 'end');
    fitHint(hx, hy, xe, ye, side * nx);
    rt.g.style.opacity = sM > 0 || yearText ? 1 : 0;
  }

  // V13: Strecke drehen. Ziehen am Griff oder an der Linie setzt die Richtung vom Start zum Zeiger; der Start bleibt.
  let dragging = false;
  function turnTo(e) {
    const r = svg.getBoundingClientRect(), [ax, ay] = along(0);
    const dx = e.clientX - r.left - ax, dy = e.clientY - r.top - ay, d = Math.hypot(dx, dy);
    if (d < 6) return;
    rtDir.ex = dx / d; rtDir.ny = -dy / d;   // Mercator ist winkeltreu: Richtung am Bildschirm = Richtung im Gelände
    turned = true;
    rt?.g.classList.add('was-turned');
    setRoute(rtS, rtYear);
    onTurn?.({ ex: rtDir.ex, ny: rtDir.ny, done: false });
  }
  if (route && onTurn) {
    svg.addEventListener('pointerdown', (e) => {
      if (!e.target.closest?.('.map-route-hit')) return;
      dragging = true;
      svg.setPointerCapture(e.pointerId);
      box.classList.add('is-turning');
      turnTo(e);
      e.preventDefault();
    });
    svg.addEventListener('pointermove', (e) => { if (dragging) turnTo(e); });
    const end = () => {
      if (!dragging) return;
      dragging = false;
      box.classList.remove('is-turning');
      draw();   // Orte neben der neuen Richtung neu setzen
      onTurn?.({ ex: rtDir.ex, ny: rtDir.ny, done: true });
    };
    svg.addEventListener('pointerup', end);
    svg.addEventListener('pointercancel', end);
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
  return {
    resize: layout, setCircle, setRoute, metersPerScreenPx: () => metersPerPx(midLat, z) / k,
    /** V13: Ende der ganzen Strecke (lon, lat) und Richtung */
    end: () => (route ? { lon: route.from.lon + (rtDir.ex * route.total) / (111320 * rtDir.c), lat: route.from.lat + (rtDir.ny * route.total) / 110574 } : null),
    dir: () => (route ? { ex: rtDir.ex, ny: rtDir.ny } : null),
  };
}

/**
 * V13: Kachelbereich live von swisstopo (graue Landeskarte swissTLM3D, wie die lokalen Kacheln) um einen Ort,
 * halfM Meter in jede Richtung. Für den eigenen Standort im Zungen-Kapitel.
 */
export function liveTiles(lon, lat, halfM, z) {
  const [x, y] = worldPx(lon, lat, z), hh = halfM / metersPerPx(lat, z);
  return {
    z, ext: 'png',
    x0: Math.floor((x - hh) / TILE), x1: Math.floor((x + hh) / TILE), y0: Math.floor((y - hh) / TILE), y1: Math.floor((y + hh) / TILE),
    url: (zz, xx, yy) => `https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.swisstlm3d-karte-grau/default/current/3857/${zz}/${xx}/${yy}.png`,
  };
}
/** Deckt der Kachelbereich den Ort mit halfM Meter Rand ganz ab? */
export function tilesCover(t, lon, lat, halfM) {
  const [x, y] = worldPx(lon, lat, t.z), hh = halfM / metersPerPx(lat, t.z);
  return x - hh >= t.x0 * TILE && x + hh <= (t.x1 + 1) * TILE && y - hh >= t.y0 * TILE && y + hh <= (t.y1 + 1) * TILE;
}

/** Rechteck um die Umriss-Ringe, mit Rand (Anteil) */
export function bboxOf(rings, pad = 0.3) {
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
  for (const r of rings) for (const [lon, lat] of r) { a = Math.min(a, lon); b = Math.min(b, lat); c = Math.max(c, lon); d = Math.max(d, lat); }
  const dx = (c - a) * pad, dy = (d - b) * pad;
  return [a - dx, b - dy, c + dx, d + dy];
}

export const mapAlt = (name) => L(`Karte: Lage des ${name}`, `Map: location of the ${name}`);
