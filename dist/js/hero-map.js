// Hero (V10): Zuerst schwebt der Liveticker in den Wolken. Beim Scrollen fliegt man unter ihm durch (main.js lässt
// ihn wachsen und oben aus dem Bild steigen), durch die Wolken, in denen schon die Umrisse der Karte durchscheinen,
// und landet auf einer Relief-Karte der Schweiz von oben. Die Karte zoomt dabei hinein. Steht die ganze Schweiz,
// schwenkt der Ausschnitt mit dem Claim nach unten rechts auf die vier Gletscher.
//
// Ebenen in .hm (selbst nicht transformiert, nur die Deckkraft ändert):
//   svg.hm-under  CH-Fläche weiss
//   img.hm-relief Reliefschattierung swissALTI3D (scripts/relief.py), mix-blend-mode: multiply: Weiss verschwindet
//   svg.hm-over   Seen, Landesgrenze, Gletscher-Umrisse (Strichstärke fest), darüber Ortsnamen und Hinweis
// Kamera { s, ox, oy }: Bildschirm = Weltpixel (Zoom 10, ab Bildecke des Reliefs) · s + o. Pro Bild ändern sich nur
// der transform des Bilds (Compositor), das transform-Attribut der zwei <g>, vier Ortsnamen und die Knöpfe.
// Das Relief wird nur verkleinert (s < 1), darum bleibt es scharf.
//
// Die Gletscher sind im echten Massstab sehr verschieden gross (Aletsch 76 km², Pizol 0.02 km²). Jeder wird um
// seinen Schwerpunkt auf eine eigene Grösse vergrössert (gemessen in der Fokus-Ansicht), die Reihenfolge bleibt.
// Ein Hinweis sagt «nicht massstäblich».
//
// Daten: data/relief.json + assets/relief/ (scripts/relief.py), data/schweiz.json (Grenze, Seen, Orte),
//        data/karten.json → umrisse (SGI2016, GLAMOS).
// API: { ok, flyTo(slug), resetCamera(), highlight(i) }. Zeitachse TL: siehe unten, main.js benutzt sie auch.

import { clamp, prefersReducedMotion, svgEl, svgText } from './util.js';
import { L, onLang } from './i18n.js';
import { worldPx } from './map.js';

const BOX = [5.956, 45.818, 10.492, 47.808];                       // Schweiz, lon0 lat0 lon1 lat1
// Ausschnitt der vier Gletscher (Fokus-Ansicht), lon0 lat0 lon1 lat1
const GBOX = [7.93, 46.42, 10.13, 47.02];
// Grösse in der Fokus-Ansicht (px bei grossem Bildschirm), Reihenfolge wie die Fläche
const TARGET = { aletsch: 150, clariden: 84, silvretta: 76, pizol: 52 };
const ease = (t) => t * t * (3 - 2 * t);
const smooth = (a, b, x) => ease(clamp((x - a) / (b - a)));

/**
 * Zeitachse des Heros, z = 0 … 1 linear über die ganze Höhe (main.js → heroScroll).
 * ticker: Flug unter dem Ticker; mapIn: Karte blendet ein und zoomt hinein; bank: Wolkenbank (ein, aus);
 * focus: Schwenk auf die Gletscher; claim: Claim erscheint; ready: Gletscher anklickbar.
 * loop: vom Seitenende durch die Wolken zurück (main.js), Sprung bei loopJ in der Wolkenbank.
 */
export const TL = {
  ticker: [0.02, 0.26], mapFaint: [0.1, 0.3], mapIn: [0.3, 0.55], zoom: [0.1, 0.56],
  bankIn: [0.16, 0.36], bankOut: [0.42, 0.6], focus: [0.64, 0.9], claim: 0.68, ready: 0.88,
  loopA: 0.27, loopJ: 0.42,
};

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
// Wolkenbank in der Mitte des Flugs: dünner als in V9, die Umrisse der Karte scheinen durch
const BANK = [{ x: 0.5, y: 0.5, w: 1.5 }, { x: 0.25, y: 0.62, w: 1.1 }, { x: 0.78, y: 0.4, w: 1.1 }];
const BANK_MAX = 0.62;

/** Kamera zwischen a und b: Zoom geometrisch, Bildmitte linear (wirkt wie ein ruhiger Flug) */
function lerpCam(a, b, t, W, H) {
  const s = a.s * (b.s / a.s) ** t;
  const ca = [(W / 2 - a.ox) / a.s, (H / 2 - a.oy) / a.s], cb = [(W / 2 - b.ox) / b.s, (H / 2 - b.oy) / b.s];
  const cx = ca[0] + (cb[0] - ca[0]) * t, cy = ca[1] + (cb[1] - ca[1]) * t;
  return { s, ox: W / 2 - cx * s, oy: H / 2 - cy * s };
}

/**
 * scene: Container für Karte und Wolken (fixiert), glaciers: [{ slug, button }] West → Ost,
 * data: { schweiz, karten, relief }, opts.scroll() → { z, leave }
 */
export function initHeroMap(scene, glaciers, data, { scroll }) {
  const reduce = prefersReducedMotion();
  const S = data.schweiz, K = data.karten, R = data.relief;
  const Z = R.z;
  // Weltpixel (Zoom 10) relativ zur linken oberen Ecke des Reliefbilds
  const P = (lon, lat) => { const [x, y] = worldPx(lon, lat, Z); return [x - R.x0, y - R.y0]; };
  const pathOf = (rings, map = (p) => p) => rings.map((r) => r.map((q, i) => { const [x, y] = map(P(q[0], q[1])); return `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`; }).join('') + 'Z').join('');

  const mapWrap = document.createElement('div');
  mapWrap.className = 'hm';
  const under = svgEl('svg', { class: 'hm-svg hm-under', 'aria-hidden': 'true' });
  const gUnder = svgEl('g', {}, under);
  // V13: Relief als Gruppe (multiply als Ganzes): darin das ganze Land und darüber, mit weichem Rand, ein
  // Detailbild um die vier Gletscher in doppelter Auflösung. Beide liegen deckend übereinander, erst die Gruppe
  // wird mit der Karte multipliziert, so wird nichts doppelt dunkel.
  const relief = document.createElement('div');
  relief.className = 'hm-relief';
  const reliefImg = document.createElement('img');
  reliefImg.className = 'hm-relief-img';
  reliefImg.alt = ''; reliefImg.decoding = 'async'; reliefImg.draggable = false;
  // Masse immer in voller Auflösung (Weltpixel), auch für das kleine Bild: die Kamera rechnet nur damit
  relief.style.width = `${R.w}px`; relief.style.height = `${R.h}px`;
  relief.append(reliefImg);
  const over = svgEl('svg', { class: 'hm-svg hm-over', 'aria-hidden': 'true' });
  const gOver = svgEl('g', {}, over);
  const labels = svgEl('g', { class: 'hm-labels' }, over);
  mapWrap.append(under, relief, over);
  const back = document.createElement('div'); back.className = 'clouds clouds--back';
  const front = document.createElement('div'); front.className = 'clouds clouds--front';
  const mist = document.createElement('div'); mist.className = 'mist';
  scene.append(mapWrap, back, mist);
  // Die vorderen Wolken liegen über dem Ticker: eigener Container hinter dem Ticker im DOM
  document.querySelector('[data-hero-ticker]').after(front);

  // Relief: V13 nach Bedarf statt nach Fenstergrösse (vorher bekamen Fenster bis 1700 px ohne Retina nur das halbe Bild).
  // Bedarf = Bildpixel pro Weltpixel in der Fokus-Ansicht (Kamera × Pixeldichte). Stufe 0: klein (0.5), 1: gross (1),
  // 2: gross und Detail um die Gletscher (2). Es wird nur hochgestuft, nie zurück.
  let res = -1;
  const ready = () => { relief.classList.add('is-in'); document.documentElement.dataset.hero = 'ready'; };
  function ensureRes(focusS) {
    const need = focusS * Math.min(2, window.devicePixelRatio || 1);
    const want = need > 0.45 ? 2 : need > 0.25 ? 1 : 0;
    if (want <= res) return;
    const was = res;
    res = want;
    const src = want >= 1 ? R.files.gross : R.files.klein;
    if (was < 0) {
      reliefImg.src = src;
      (reliefImg.decode ? reliefImg.decode() : Promise.resolve()).then(ready, ready);
    } else if (was === 0) {
      // grosses Bild erst vorladen, dann tauschen (kein Aufblitzen)
      const pre = new Image();
      pre.src = src;
      (pre.decode ? pre.decode() : Promise.resolve()).then(() => { reliefImg.src = src; }, () => {});
    }
    if (want === 2 && R.detail && !relief.querySelector('.hm-relief-detail')) loadDetail();
  }
  // Detail (Zoomstufe 11) erst nach dem Ganzen laden
  function loadDetail() {
    const D = R.detail, f = 2 ** (Z - D.z);
    const det = document.createElement('img');
    det.className = 'hm-relief-detail';
    det.alt = ''; det.decoding = 'async'; det.draggable = false;
    Object.assign(det.style, { left: `${D.x0 * f - R.x0}px`, top: `${D.y0 * f - R.y0}px`, width: `${D.w * f}px`, height: `${D.h * f}px` });
    const show = () => { relief.append(det); requestAnimationFrame(() => det.classList.add('is-in')); };
    const load = () => { det.src = D.file; (det.decode ? det.decode() : Promise.resolve()).then(show, () => {}); };
    reliefImg.complete && reliefImg.naturalWidth ? load() : reliefImg.addEventListener('load', load, { once: true });
  }

  // ---------- Wolken: 4 Texturen, 10 Stück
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

  // ---------- Karte (Vektoren in Weltpixeln, einmal gebaut)
  svgEl('path', { class: 'hm-ch-fill', d: pathOf(S.grenze), 'fill-rule': 'evenodd' }, gUnder);
  for (const lake of S.seen) svgEl('path', { class: 'hm-lake', d: pathOf(lake.rings) }, gOver);
  svgEl('path', { class: 'hm-ch', d: pathOf(S.grenze), 'fill-rule': 'evenodd', 'vector-effect': 'non-scaling-stroke' }, gOver);
  const glac = glaciers.map((g) => {
    const rings = K.umrisse[g.slug].rings;
    const outer = rings.reduce((a, r) => (r.length > a.length ? r : a));
    const pts = outer.map((q) => P(q[0], q[1]));
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    const ext = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) || 0.01;
    const grp = svgEl('g', { class: `hm-g hm-g--${g.slug}` }, gOver);
    const path = svgEl('path', { class: 'hm-glacier', 'fill-rule': 'evenodd', 'vector-effect': 'non-scaling-stroke' }, grp);
    return { ...g, rings, cx, cy, ext, grp, path, r: 0 };
  });
  // Ortsnamen: Punkt und Text, Lage pro Bild aus der Kamera
  const places = [];
  for (const g of glac) {
    for (const o of S.orte[g.slug] || []) {
      const grp = svgEl('g', { class: 'hm-place' }, labels);
      // V13: Name auf einem kleinen weissen Schild statt mit weissem Rand (der Rand wirkte auf dem Relief wie ausgeschnitten)
      const tag = svgEl('rect', { class: 'hm-place-tag', rx: 4 }, grp);
      svgEl('circle', { cx: 0, cy: 0, r: 3 }, grp);
      const t = svgText(grp, { x: 10, y: 5 }, o.name);
      places.push({ g, o, grp, t, tag, ax: 0, ay: 0 });
    }
  }
  const note = svgText(over, { class: 'hm-note', 'text-anchor': 'end' }, '');
  const noteText = () => L('Gletscher vergrössert, nicht massstäblich · Relief und Karte: swisstopo', 'Glaciers enlarged, not to scale · Relief and map: swisstopo');
  note.textContent = noteText();

  // ---------- Ansichten
  let W = 0, H = 0, full = null, focus = null;
  const cs = (cam, x, y) => [x * cam.s + cam.ox, y * cam.s + cam.oy];

  function layout() {
    W = window.innerWidth; H = window.innerHeight;
    const wide = W >= 900;
    for (const svg of [under, over]) svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    // ganze Schweiz, mittig
    const [ax, ay] = P(BOX[0], BOX[3]), [bx, by] = P(BOX[2], BOX[1]);
    const top = wide ? 84 : 72, bottom = wide ? 48 : 40, mx = wide ? Math.max(48, W * 0.05) : 12;
    const sF = Math.min((W - 2 * mx) / (bx - ax), (H - top - bottom) / (by - ay));
    full = { s: sF, ox: W / 2 - ((ax + bx) / 2) * sF, oy: top + (H - top - bottom) / 2 - ((ay + by) / 2) * sF };
    // Fokus: die vier Gletscher im freien Feld neben dem Claim (Desktop rechts, Hochformat oben)
    const [gx0, gy0] = P(GBOX[0], GBOX[3]), [gx1, gy1] = P(GBOX[2], GBOX[1]);
    const rect = wide
      ? { x0: Math.max(W * 0.3, Math.min(W * 0.4, W * 0.08 + 360)), y0: 70, x1: W - Math.max(40, W * 0.04), y1: H - 64 }
      : { x0: 8, y0: 150, x1: W - 8, y1: H - 190 };   // Hochformat: unter dem Hinweis, über dem Claim
    const padX = wide ? 70 : 26, padY = wide ? 70 : 30;
    const sFoc = Math.min(sF * 2.6, (rect.x1 - rect.x0 - 2 * padX) / (gx1 - gx0), (rect.y1 - rect.y0 - 2 * padY) / (gy1 - gy0));
    focus = { s: sFoc, ox: (rect.x0 + rect.x1) / 2 - ((gx0 + gx1) / 2) * sFoc, oy: (rect.y0 + rect.y1) / 2 - ((gy0 + gy1) / 2) * sFoc };
    ensureRes(sFoc);

    // Gletscher in Weltpixeln vergrössern: Zielgrösse in der Fokus-Ansicht
    const k = clamp(Math.min(W, H * 1.4) / 1250, 0.55, 1);
    for (const g of glac) {
      const target = (TARGET[g.slug] * k) / sFoc;
      const f = Math.max(1, target / g.ext);
      g.path.setAttribute('d', pathOf(g.rings, ([x, y]) => [g.cx + (x - g.cx) * f, g.cy + (y - g.cy) * f]));
      g.r = (g.ext * f) / 2;
    }
    // Orte: echter Ort, aus dem vergrösserten Gletscher hinausgeschoben. Seite der Beschriftung in der
    // Fokus-Ansicht wählen: rechts, links, unten oder oben, die erste ohne Überlappung mit Gletschern und Namen
    const boxes = glac.map((g) => { const [x, y] = cs(focus, g.cx, g.cy), r = g.r * focus.s + 4; return { x: x - r, y: y - r, width: 2 * r, height: 2 * r }; });
    const overlap = (b) => boxes.reduce((sum, q) => sum + Math.max(0, Math.min(b.x + b.width, q.x + q.width) - Math.max(b.x, q.x)) * Math.max(0, Math.min(b.y + b.height, q.y + q.height) - Math.max(b.y, q.y)), 0);
    for (const p of places) {
      let [x, y] = P(p.o.lon, p.o.lat);
      let dx = x - p.g.cx, dy = y - p.g.cy, d = Math.hypot(dx, dy) || 1;
      const min = p.g.r + 10 / focus.s;
      if (d < min) { x = p.g.cx + (dx / d) * min; y = p.g.cy + (dy / d) * min; dx = x - p.g.cx; }
      p.ax = x; p.ay = y;
      const [sx, sy] = cs(focus, x, y);
      p.grp.setAttribute('transform', `translate(${sx.toFixed(1)},${sy.toFixed(1)})`);
      const cands = [[11, 5, 'start'], [-11, 5, 'end'], [0, 22, 'middle'], [0, -11, 'middle']];
      if (dx < 0) [cands[0], cands[1]] = [cands[1], cands[0]];
      let best = null;
      for (const [ox, oy, a] of cands) {
        p.t.setAttribute('x', ox); p.t.setAttribute('y', oy); p.t.setAttribute('text-anchor', a);
        const bb = p.t.getBBox(), b = { x: bb.x + sx, y: bb.y + sy, width: bb.width, height: bb.height }, o = overlap(b);
        if (!best || o < best.o) best = { ox, oy, a, o, b };
        if (o === 0) break;
      }
      p.t.setAttribute('x', best.ox); p.t.setAttribute('y', best.oy); p.t.setAttribute('text-anchor', best.a);
      const tb = p.t.getBBox();
      p.tag.setAttribute('x', (tb.x - 6).toFixed(1)); p.tag.setAttribute('y', (tb.y - 2.5).toFixed(1));
      p.tag.setAttribute('width', (tb.width + 12).toFixed(1)); p.tag.setAttribute('height', (tb.height + 5).toFixed(1));
      boxes.push(best.b);
    }
    note.setAttribute('x', W - 16);
    note.setAttribute('y', H - (wide ? 18 : 14));
    // Wolken: Lage und Grösse
    for (const c of [...clouds, ...bank]) {
      const w = c.w * Math.max(W, 700);
      c.el.style.width = `${w.toFixed(0)}px`;
      c.el.style.left = `${(c.x * W - w / 2).toFixed(0)}px`;
      c.el.style.top = `${(c.y * H - w * 0.19).toFixed(0)}px`;
      c.px = c.x * W; c.py = c.y * H;
    }
    last = -1;
    frame();
  }

  /** Kamera bei Fortschritt z: Anflug (hinein), ganze Schweiz, Schwenk auf die Gletscher */
  function camAt(z) {
    if (reduce) return focus;
    const k = 0.42 + 0.58 * smooth(TL.zoom[0], TL.zoom[1], z);
    let cam = { s: full.s * k, ox: W / 2 - (W / 2 - full.ox) * k, oy: H / 2 - (H / 2 - full.oy) * k };
    const f = smooth(TL.focus[0], TL.focus[1], z);
    if (f > 0) cam = lerpCam(cam, focus, f, W, H);
    return cam;
  }

  let camNow = null, stillT = 0;
  /** Kamera anwenden: Bild, zwei Gruppen, Ortsnamen, Knöpfe */
  function apply(cam) {
    camNow = cam;
    // V13: während der Bewegung ist das Relief eine eigene Ebene (flüssig), steht die Kamera 250 ms still,
    // fällt der Hinweis weg und der Browser zeichnet es in der echten Grösse neu: scharf statt hochgezogen
    relief.classList.remove('is-still');
    clearTimeout(stillT);
    stillT = setTimeout(() => relief.classList.add('is-still'), 250);
    const m = `matrix(${cam.s.toFixed(5)},0,0,${cam.s.toFixed(5)},${cam.ox.toFixed(1)},${cam.oy.toFixed(1)})`;
    gUnder.setAttribute('transform', m);
    gOver.setAttribute('transform', m);
    relief.style.transform = `translate(${cam.ox.toFixed(1)}px, ${cam.oy.toFixed(1)}px) scale(${cam.s.toFixed(5)})`;
    for (const p of places) {
      const [x, y] = cs(cam, p.ax, p.ay);
      p.grp.setAttribute('transform', `translate(${x.toFixed(1)},${y.toFixed(1)})`);
    }
    for (const g of glac) {
      const [x, y] = cs(cam, g.cx, g.cy);
      g.button.classList.toggle('peak--flip', x > W * 0.62);
      g.button.style.setProperty('--x', `${x.toFixed(1)}px`);
      g.button.style.setProperty('--y', `${y.toFixed(1)}px`);
      g.button.style.setProperty('--r', `${Math.max(22, g.r * cam.s + 8).toFixed(0)}px`);
    }
  }

  // ---------- Scroll: unter dem Ticker durch, durch die Wolken, Karte zoomt hinein, Schwenk
  let last = -1, flying = false;
  function frame() {
    const { z, leave } = scroll();
    const key = z * 1000 + leave;
    if (key === last || flying || !full) return;
    last = key;
    // nahe Wolken wachsen und weichen nach aussen, zuerst die nahen
    const f = reduce ? 1 : ease(clamp(z / 0.5));
    for (const c of clouds) {
      const sc = 1 + f * (0.8 + 3.5 * c.d);
      const dx = (c.px - W / 2) * (sc - 1) * 0.8, dy = (c.py - H * 0.45) * (sc - 1) * 0.8;
      const o = 1 - smooth(0.3 + 0.3 * (1 - c.d), 0.75 + 0.2 * (1 - c.d), f);
      c.el.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(${sc.toFixed(3)})`;
      c.el.style.opacity = o.toFixed(3);
      c.el.style.visibility = o < 0.01 ? 'hidden' : '';
    }
    // Wolkenbank: kommt näher, ist bei z ≈ 0.4 am dichtesten, bleibt aber durchsichtig
    const bo = reduce ? 0 : BANK_MAX * smooth(TL.bankIn[0], TL.bankIn[1], z) * (1 - smooth(TL.bankOut[0], TL.bankOut[1], z));
    mist.style.opacity = bo.toFixed(3);
    mist.style.visibility = bo < 0.01 ? 'hidden' : '';
    if (bo >= 0.01) {
      const bs = 0.7 + 1.6 * smooth(TL.bankIn[0], TL.bankOut[1], z);
      for (const c of bank) c.el.style.transform = `scale(${bs.toFixed(3)})`;
    }
    // Karte: schon in den Wolken schwach sichtbar, dann ganz
    const m = reduce ? 1 : 0.45 * smooth(TL.mapFaint[0], TL.mapFaint[1], z) + 0.55 * smooth(TL.mapIn[0], TL.mapIn[1], z);
    mapWrap.style.opacity = (m * (1 - clamp(leave * 1.4))).toFixed(3);
    mapWrap.style.visibility = m < 0.005 ? 'hidden' : '';
    labels.style.opacity = (reduce ? 1 : smooth(0.5, 0.62, z)).toFixed(3);
    note.style.opacity = labels.style.opacity;
    apply(camAt(z));
    scene.style.setProperty('--sky-fade', smooth(0.15, 0.6, reduce ? 1 : z).toFixed(3));
    scene.style.visibility = leave > 1 ? 'hidden' : '';
    front.style.visibility = leave > 1 || f > 0.99 ? 'hidden' : '';
  }
  let queued = false;
  window.addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; frame(); }); } }, { passive: true });
  let rt = 0;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(layout, 120); });
  onLang(() => { note.textContent = noteText(); });
  layout();
  document.fonts?.ready.then(() => { if (!flying) layout(); });

  /** Gletscher i hervorheben (Fläche leicht ausgemalt), -1 = keiner */
  function highlight(i) { glac.forEach((g, k) => g.grp.classList.toggle('is-on', k === i)); }

  /** Auswahl: Kamera fliegt in den Gletscher (Zoom ×3), dann deckt main.js mit dem Nebel zu */
  function flyTo(slug) {
    const g = glac.find((q) => q.slug === slug);
    if (!g || reduce || !camNow) return Promise.resolve();
    flying = true;
    const a = camNow, s = a.s * 3;
    const b = { s, ox: W / 2 - g.cx * s, oy: H / 2 - g.cy * s };
    const t0 = performance.now(), dur = 1100;
    return new Promise((res) => {
      const step = (now) => {
        const t = clamp((now - t0) / dur);
        const e = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
        apply(lerpCam(a, b, e, W, H));
        if (t < 1 && flying) requestAnimationFrame(step); else res();
      };
      requestAnimationFrame(step);
    });
  }
  function resetCamera() {
    flying = false;
    last = -1;
    frame();
  }
  return { ok: true, flyTo, resetCamera, highlight };
}
