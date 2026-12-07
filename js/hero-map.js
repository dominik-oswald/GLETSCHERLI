// Hero (V9): Der Liveticker schwebt in den Wolken. Beim Scrollen fliegt man durch die Wolken nach unten, und
// darunter liegt eine abstrakte Schweizer Karte: Landesgrenze, grosse Seen, die vier Gletscher als feine Outlines
// und nur die nächsten Orte. Hover auf einem Gletscher malt seine Fläche leicht aus (dazu die Persona-Karte aus
// main.js). Kein WebGL: Wolken sind Canvas-Bilder, die Karte ist SVG. Beim Scrollen ändern sich nur transform und
// opacity.
//
// Die Gletscher sind im echten Massstab sehr verschieden gross (Aletsch 76 km², Pizol 0.02 km²). Jeder wird darum
// um seinen Schwerpunkt auf eine eigene Grösse vergrössert, die Reihenfolge der Grössen bleibt. Ein Hinweis auf
// der Karte sagt «nicht massstäblich».
//
// Daten: data/schweiz.json (scripts/schweiz.py: swissBOUNDARIES3D, VEC25 Seen, geo.admin Suche),
//        data/karten.json → umrisse (SGI2016, GLAMOS).
// API wie der alte Hero: { ok, flyTo(slug), resetCamera(), highlight(i) }.

import { clamp, prefersReducedMotion, svgEl, svgText } from './util.js';
import { L, onLang } from './i18n.js';

const LAT0 = 46.8, COS = Math.cos((LAT0 * Math.PI) / 180);
const BOX = [5.956, 45.818, 10.492, 47.808];                       // Schweiz, lon0 lat0 lon1 lat1
const LON_C = (BOX[0] + BOX[2]) / 2, LAT_C = (BOX[1] + BOX[3]) / 2;
// Grösse auf dem Bildschirm (px bei voller Breite), Reihenfolge wie die Fläche
const TARGET = { aletsch: 112, clariden: 64, silvretta: 58, pizol: 40 };
const ease = (t) => t * t * (3 - 2 * t);
const smooth = (a, b, x) => ease(clamp((x - a) / (b - a)));

// ---------- Wolken (aus dem Hero V7, «Berg Hero Studie»)
function rng(seed) { return () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function makeCloud(r) {
  const CW = 1024, CH = 392, c = document.createElement('canvas'); c.width = CW; c.height = CH; const x = c.getContext('2d');
  const puff = (px, py, rad, a, hard) => {
    rad = Math.min(rad, px - 2, CW - 2 - px, py - 2, CH - 2 - py);
    if (rad < 4) return;
    const g = x.createRadialGradient(px, py, 0, px, py, rad);
    g.addColorStop(0, `rgba(255,255,255,${a})`);
    if (hard) { g.addColorStop(0.4, `rgba(255,255,255,${a * 0.8})`); g.addColorStop(0.72, `rgba(255,255,255,${a * 0.3})`); }
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.beginPath(); x.arc(px, py, rad, 0, 7); x.fill();
  };
  for (let k = 0; k < 70; k++) {
    const dx = (r() + r() + r() - 1.5) / 1.5, edge = 1 - Math.abs(dx);
    puff(CW / 2 + dx * 400, 260 - r() * r() * 190 * edge - 20, 56 + edge * 84 * r(), 0.5, false);
  }
  for (let k = 0; k < 110; k++) {
    const dx = (r() + r() - 1) / 1, edge = Math.max(0, 1 - Math.abs(dx));
    const top = 240 - 200 * edge ** 0.8;
    puff(CW / 2 + dx * 380, top + r() * 70 * (0.4 + edge), 14 + 34 * r() * (0.35 + edge), 0.46, true);
  }
  x.globalCompositeOperation = 'source-atop';
  const s = x.createLinearGradient(0, 110, 0, 350); s.addColorStop(0, 'rgba(0,0,0,0)'); s.addColorStop(1, 'rgba(62,72,86,.16)'); x.fillStyle = s; x.fillRect(0, 0, CW, CH);
  return c.toDataURL('image/png');
}
// Lage der Wolken um den Ticker: x, y (Anteil des Bildschirms, Mitte), Breite (Anteil), Tiefe 0 fern … 1 nah,
// front = vor dem Ticker. Die nahen fliegen beim Scrollen zuerst vorbei.
const CLOUDS = [
  { x: 0.16, y: 0.2, w: 0.5, d: 0.25, f: false }, { x: 0.84, y: 0.16, w: 0.48, d: 0.3, f: false },
  { x: 0.5, y: 0.06, w: 0.62, d: 0.15, f: false }, { x: 0.5, y: 0.94, w: 0.75, d: 0.5, f: false },
  { x: 0.0, y: 0.72, w: 0.52, d: 0.7, f: true }, { x: 1.0, y: 0.68, w: 0.54, d: 0.75, f: true },
  { x: 0.78, y: 1.06, w: 0.8, d: 0.9, f: true }, { x: 0.2, y: 1.1, w: 0.85, d: 1, f: true },
  { x: 0.08, y: 0.4, w: 0.36, d: 0.6, f: true }, { x: 0.93, y: 0.36, w: 0.34, d: 0.65, f: true },
];
// Wolkenbank, durch die man in der Mitte des Flugs schwebt (dichter Nebel, dann klart es zur Karte auf)
const BANK = [{ x: 0.5, y: 0.5, w: 1.5 }, { x: 0.25, y: 0.62, w: 1.1 }, { x: 0.78, y: 0.4, w: 1.1 }];

/**
 * scene: Container für Karte und Wolken (fixiert), glaciers: [{ slug, button }] West → Ost,
 * data: { schweiz, karten }, opts.scroll() → { z, leave }
 */
export function initHeroMap(scene, glaciers, data, { scroll }) {
  const reduce = prefersReducedMotion();
  const S = data.schweiz, K = data.karten;
  const mapWrap = document.createElement('div');
  mapWrap.className = 'hm';
  const svg = svgEl('svg', { class: 'hm-svg', 'aria-hidden': 'true' });
  mapWrap.append(svg);
  const back = document.createElement('div'); back.className = 'clouds clouds--back';
  const front = document.createElement('div'); front.className = 'clouds clouds--front';
  const mist = document.createElement('div'); mist.className = 'mist';
  scene.append(mapWrap, back, mist);
  // Die vorderen Wolken liegen über dem Ticker: eigener Container hinter dem Ticker im DOM
  const tickerEl = document.querySelector('[data-hero-ticker]');
  tickerEl.after(front);

  // Wolken: 4 Texturen, 9 Stück
  const tex = [11, 23, 37, 51].map((k) => makeCloud(rng(k * 977)));
  const clouds = CLOUDS.map((c, i) => {
    const el = document.createElement('div');
    el.className = 'cloud';
    el.style.setProperty('--dur', `${22 + (i % 4) * 7}s`);
    el.style.setProperty('--amp', `${14 + (i % 3) * 10}px`);
    const img = document.createElement('img');
    img.src = tex[i % tex.length]; img.alt = ''; img.decoding = 'async'; img.draggable = false;
    el.append(img);
    (c.f ? front : back).append(el);
    return { ...c, el };
  });

  const bank = BANK.map((c, i) => {
    const el = document.createElement('div');
    el.className = 'cloud cloud--bank';
    const img = document.createElement('img');
    img.src = tex[(i + 1) % tex.length]; img.alt = ''; img.decoding = 'async'; img.draggable = false;
    el.append(img);
    mist.append(el);
    return { ...c, el };
  });

  // ---------- Karte
  let W = 0, H = 0, s = 1, ox = 0, oy = 0;
  const P = (lon, lat) => [ox + (lon - LON_C) * COS * s, oy - (lat - LAT_C) * s];
  const pathOf = (rings, map = (p) => p) => rings.map((r) => r.map((q, i) => { const [x, y] = map(P(q[0], q[1])); return `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`; }).join('') + 'Z').join('');
  const glac = glaciers.map((g) => ({ ...g, rings: K.umrisse[g.slug].rings }));
  let gEls = [];

  function layout() {
    W = window.innerWidth; H = window.innerHeight;
    const wide = W >= 900;
    // «weniger Bewegung»: der Ticker steht klein oben, die Karte darunter
    const top = reduce ? Math.max(120, H * 0.3) : wide ? 96 : 110, bottom = wide ? 70 : 230;
    const mx = wide ? Math.max(60, W * 0.06) : 14;
    const spanX = (BOX[2] - BOX[0]) * COS, spanY = BOX[3] - BOX[1];
    s = Math.min((W - 2 * mx) / spanX, (H - top - bottom) / spanY);
    ox = W / 2 + (wide ? W * 0.04 : 0);
    oy = top + (H - top - bottom) / 2;
    // Hochformat: grösser und auf die vier Gletscher (zwischen Aletsch und Silvretta) gerückt; der Genfersee
    // fällt dafür links aus dem Bild
    if (!wide) { s *= 1.5; ox = W / 2 - (9.05 - LON_C) * COS * s; }
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.replaceChildren();
    const k = Math.min(1, s / 330);                                  // Gletschergrösse folgt der Kartengrösse

    svgEl('path', { class: 'hm-ch', d: pathOf(S.grenze), 'fill-rule': 'evenodd' }, svg);
    for (const lake of S.seen) svgEl('path', { class: 'hm-lake', d: pathOf(lake.rings) }, svg);

    gEls = glac.map((g) => {
      // Schwerpunkt und Ausdehnung des äusseren Rings, dann vergrössern
      const outer = g.rings.reduce((a, r) => (r.length > a.length ? r : a));
      const pts = outer.map((q) => P(q[0], q[1]));
      const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
      const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
      const ext = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) || 1;
      const target = Math.max(TARGET[g.slug] * k, g.slug === 'aletsch' ? 44 : 22);
      const f = Math.max(1, target / ext);
      const grp = svgEl('g', { class: `hm-g hm-g--${g.slug}` }, svg);
      const path = svgEl('path', { class: 'hm-glacier', d: pathOf(g.rings, ([x, y]) => [cx + (x - cx) * f, cy + (y - cy) * f]), 'fill-rule': 'evenodd' }, grp);
      return { ...g, cx, cy, r: (ext * f) / 2, grp, path };
    });

    // nächste Orte: echter Ort, aus dem vergrösserten Gletscher hinausgeschoben, Beschriftung nach aussen
    const labels = [];
    for (const g of gEls) {
      for (const o of S.orte[g.slug] || []) {
        let [x, y] = P(o.lon, o.lat);
        let dx = x - g.cx, dy = y - g.cy, d = Math.hypot(dx, dy) || 1;
        const min = g.r + 10;
        if (d < min) { x = g.cx + (dx / d) * min; y = g.cy + (dy / d) * min; dx = x - g.cx; dy = y - g.cy; d = min; }
        const right = dx >= 0;
        const grp = svgEl('g', { class: 'hm-place' }, svg);
        svgEl('circle', { cx: x.toFixed(1), cy: y.toFixed(1), r: 2.6 }, grp);
        const t = svgText(grp, { x: (x + (right ? 7 : -7)).toFixed(1), y: (y + 4).toFixed(1), 'text-anchor': right ? 'start' : 'end' }, o.name);
        labels.push({ t, x, y, right });
      }
    }
    // Beschriftungen: rechts, links, unten oder oben, die erste Lage ohne Überlappung (Gletscher und andere Namen),
    // sonst die mit der kleinsten Überlappung
    const boxes = gEls.map((g) => { const b = g.grp.getBBox(); return { x: b.x - 3, y: b.y - 3, width: b.width + 6, height: b.height + 6 }; });
    const overlap = (b) => boxes.reduce((sum, q) => sum + Math.max(0, Math.min(b.x + b.width, q.x + q.width) - Math.max(b.x, q.x)) * Math.max(0, Math.min(b.y + b.height, q.y + q.height) - Math.max(b.y, q.y)), 0);
    for (const l of labels) {
      const cands = [[7, 4, 'start'], [-7, 4, 'end'], [0, 17, 'middle'], [0, -8, 'middle']];
      if (!l.right) [cands[0], cands[1]] = [cands[1], cands[0]];
      let best = null;
      for (const [dx, dy, a] of cands) {
        l.t.setAttribute('x', (l.x + dx).toFixed(1)); l.t.setAttribute('y', (l.y + dy).toFixed(1)); l.t.setAttribute('text-anchor', a);
        const b = l.t.getBBox(), o = overlap(b);
        if (!best || o < best.o) best = { dx, dy, a, o, b };
        if (o === 0) break;
      }
      l.t.setAttribute('x', (l.x + best.dx).toFixed(1)); l.t.setAttribute('y', (l.y + best.dy).toFixed(1)); l.t.setAttribute('text-anchor', best.a);
      boxes.push(best.b);
    }
    // Hinweis und Quelle
    const [, by] = P(BOX[2], BOX[1]);
    const [rx] = P(BOX[2], BOX[1]);
    svgText(svg, { class: 'hm-note', x: Math.min(W - 16, rx).toFixed(1), y: Math.min(H - 18, by + 26).toFixed(1), 'text-anchor': 'end', 'data-hm-note': '' },
      L('Gletscher vergrössert, nicht massstäblich · Karte: swisstopo', 'Glaciers enlarged, not to scale · Map: swisstopo'));

    // Knöpfe auf die Gletscher setzen (Trefferfläche = vergrösserter Umriss)
    for (const g of gEls) {
      g.button.classList.toggle('peak--flip', g.cx > W * 0.62);
      g.button.style.setProperty('--x', `${g.cx.toFixed(1)}px`);
      g.button.style.setProperty('--y', `${g.cy.toFixed(1)}px`);
      g.button.style.setProperty('--r', `${Math.max(24, g.r + 8).toFixed(0)}px`);
    }
    // Wolken: Lage und Grösse
    for (const c of clouds) {
      const w = c.w * Math.max(W, 700);
      c.el.style.width = `${w.toFixed(0)}px`;
      c.el.style.left = `${(c.x * W - w / 2).toFixed(0)}px`;
      c.el.style.top = `${(c.y * H - w * 0.19).toFixed(0)}px`;
      c.px = c.x * W; c.py = c.y * H;
    }
    for (const c of bank) {
      const w = c.w * Math.max(W, 700);
      c.el.style.width = `${w.toFixed(0)}px`;
      c.el.style.left = `${(c.x * W - w / 2).toFixed(0)}px`;
      c.el.style.top = `${(c.y * H - w * 0.19).toFixed(0)}px`;
    }
    last = -1;
    frame();
  }

  // ---------- Scroll: durch die Wolken, Karte setzt sich
  let last = -1, flying = false;
  function frame() {
    const { z, leave } = scroll();
    const key = z * 1000 + leave;
    if (key === last || flying) return;
    last = key;
    // Flug: z 0 → 0.62. Die Wolken um den Ticker wachsen und weichen nach aussen, in der Mitte (z ≈ 0.3 bis 0.5)
    // schwebt man durch eine dichte Wolkenbank, dahinter klart es zur Karte auf.
    const f = reduce ? 1 : ease(clamp(z / 0.62));
    for (const c of clouds) {
      // nah = schneller grösser, früher weg
      const sc = 1 + f * (0.8 + 3.5 * c.d);
      const dx = (c.px - W / 2) * (sc - 1) * 0.8, dy = (c.py - H * 0.45) * (sc - 1) * 0.8;
      const o = 1 - smooth(0.3 + 0.3 * (1 - c.d), 0.75 + 0.2 * (1 - c.d), f);
      c.el.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(${sc.toFixed(3)})`;
      c.el.style.opacity = o.toFixed(3);
      c.el.style.visibility = o < 0.01 ? 'hidden' : '';
    }
    // Wolkenbank: kommt näher (wächst), ist bei z ≈ 0.4 am dichtesten, dann fliegt man hindurch
    const bIn = smooth(0.1, 0.36, z), bOut = smooth(0.42, 0.66, z);
    const bo = reduce ? 0 : bIn * (1 - bOut);
    mist.style.opacity = bo.toFixed(3);
    mist.style.visibility = bo < 0.01 ? 'hidden' : '';
    if (bo >= 0.01) {
      const bs = 0.7 + 1.6 * smooth(0.1, 0.66, z);
      for (const c of bank) c.el.style.transform = `scale(${bs.toFixed(3)})`;
    }
    const m = reduce ? 1 : smooth(0.4, 0.78, z);
    mapWrap.style.opacity = (m * (1 - clamp(leave * 1.4))).toFixed(3);
    mapWrap.style.transform = `scale(${(1.22 - 0.22 * m).toFixed(4)})`;
    scene.style.setProperty('--sky-fade', smooth(0.2, 0.75, reduce ? 1 : z).toFixed(3));
    scene.style.visibility = leave > 1 ? 'hidden' : '';
    front.style.visibility = leave > 1 || f > 0.99 ? 'hidden' : '';
  }
  let queued = false;
  window.addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; frame(); }); } }, { passive: true });
  let rt = 0;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(layout, 120); });
  onLang(() => { const n = svg.querySelector('[data-hm-note]'); if (n) n.textContent = L('Gletscher vergrössert, nicht massstäblich · Karte: swisstopo', 'Glaciers enlarged, not to scale · Map: swisstopo'); });
  layout();
  document.documentElement.dataset.hero = 'ready';

  /** Gletscher i hervorheben (Fläche leicht ausgemalt), -1 = keiner */
  function highlight(i) { gEls.forEach((g, k) => g.grp.classList.toggle('is-on', k === i)); }

  /** Auswahl: Karte zoomt in den Gletscher (CSS-Übergang), dann deckt main.js mit dem Nebel zu */
  function flyTo(slug) {
    const g = gEls.find((q) => q.slug === slug);
    if (!g || reduce) return Promise.resolve();
    flying = true;
    const z = 3.2;
    mapWrap.style.transformOrigin = `${g.cx.toFixed(1)}px ${g.cy.toFixed(1)}px`;
    mapWrap.classList.add('is-flying');
    mapWrap.style.transform = `scale(${z})`;
    return new Promise((res) => setTimeout(res, 1100));
  }
  function resetCamera() {
    flying = false;
    mapWrap.classList.remove('is-flying');
    mapWrap.style.transformOrigin = '';
    last = -1;
    frame();
  }
  return { ok: true, flyTo, resetCamera, highlight };
}
