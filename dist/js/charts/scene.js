// Aus V2 übernommen. Grössenvergleich (Diagramm): Eiswürfel neben Objekten mit bekannter Grösse, Seitenansicht.
// Die Kante ist die dritte Wurzel des Volumens (ehrlicher Vergleich, nicht linear skaliert).
//
// Jedes Objekt wird EINMAL in Metern gezeichnet (y nach oben negativ, Boden bei 0).
// Pro Update ändert sich nur ein transform pro Gruppe: das spart Rechenleistung.
// V6: Massstab und Boden gleiten weich zum Ziel (kein Springen, wenn ein Objekt dazukommt), Objekte
// blenden nach Grösse ein und aus, und die Masse der Fläche werden nur bei resize gelesen.
// V10: Der Würfel steht anfangs mittig und gleitet nach links, wenn die Vergleiche kommen (update(…, shift)).
// Bundeshaus (schräg wie der Würfel) statt Olympiabecken, dazu der Burj Khalifa für den letzten Schritt.

import { REFERENCES } from '../config.js';
import { svgEl, svgText, fmtMeters, clamp } from '../util.js';
import { L, onLang } from '../i18n.js';
import { PANORAMA } from './panorama.js';

const DEPTH = 0.34; // Tiefe der schrägen Würfelseiten (Anteil der Kante)
// Bundeshaus, schematisch: Front 90 m, Tiefe 40 m schräg nach hinten, Kuppel in der Mitte
const BH = { w: 90, d: 40, body: 24, mid: 31, dome: 64 };
const BH_DX = BH.d * DEPTH, BH_DY = BH.d * DEPTH * 0.6;
const NS = { 'vector-effect': 'non-scaling-stroke' };
const PUDDLE_L = 0.24; // Überstand der Pfütze links (Anteil der Kante)
const PUDDLE_R = 1.62; // rechter Rand der Pfütze
let sceneCount = 0;

// center: Reihe senkrecht in die Fläche setzen und Objekte weglassen, die nur noch Punkte wären
export function createScene(svg, { minViewM = 4, center = false } = {}) {
  svg.innerHTML = '';
  // V13: Bühne (Berge im Hintergrund, Boden mit Tiefe und Meter-Raster), damit nichts mehr in der Luft hängt
  const stage = center ? buildStage(svg) : null;
  const ground = svgEl('line', { class: 'ground' }, svg);
  const refsG = svgEl('g', {}, svg);
  const cube = buildCube(svgEl('g', {}, svg));
  const cubeLabel = svgEl('text', { class: 'scene-label strong', 'text-anchor': 'middle' }, svg);

  const refs = REFERENCES.map((r) => {
    const g = svgEl('g', { class: 'ref-group' }, refsG);
    const body = svgEl('g', {}, g);
    // V13: Schatten auf dem Boden (Grundfläche nach hinten, etwas nach rechts geworfen), vor dem Objekt gezeichnet
    const sh = SHADOW[r.key];
    if (sh != null) {
      const dx = sh * DEPTH, dy = sh * DEPTH * 0.6, cast = r.h * 0.1, m = Math.max(0.05, r.w * 0.03);
      svgEl('path', { class: 'obj-shadow', d: `M${-m},0.02 L${r.w + m + cast},0.02 L${r.w + m + cast + dx},${-dy} L${-m + dx},${-dy} Z` }, body);
    }
    DRAW[r.key](body);
    const label = svgEl('text', { class: 'scene-label', 'text-anchor': 'middle' }, g);
    label.textContent = L(r.label, r.labelEn);
    return { ...r, text: label, g, body, lw: 0 };
  });

  let measured = false;
  function measureLabels() {
    for (const r of refs) r.lw = r.text.getComputedTextLength() || r.text.textContent.length * 7;
    measured = refs.every((r) => r.lw > 0);
  }
  let W = 0, H = 0;
  const readSize = () => { W = svg.clientWidth || 600; H = svg.clientHeight || 300; };
  const view = { k: 0, g: 0, ox: null };   // angezeigter Massstab (px pro m), Boden (px), Versatz des Würfels (px)

  /** Grösster Massstab, bei dem die sichtbare Reihe in die Breite passt (stetig, per Halbierung) */
  function fitK(edge, k0, current) {
    if (rowWidth(edge, k0, W, current) <= W) return k0;
    let lo = k0 * 0.02, hi = k0;
    for (let i = 0; i < 18; i++) { const m = Math.sqrt(lo * hi); if (rowWidth(edge, m, W, current) <= W) lo = m; else hi = m; }
    return lo;
  }

  /**
   * Würfel mit diesem Volumen zeichnen, `current` hervorheben. dt = Sekunden seit dem letzten Bild
   * (0 = sofort ans Ziel). Gibt { edge, settled } zurück; settled = Massstab und Boden sind angekommen.
   */
  // V9: allow = Liste der Objekte, die gezeigt werden dürfen (Aufbau im Massstab); null = alle
  // V10: shift = 0 Würfel mittig … 1 links (Platz für die Vergleiche), gleitet wie Massstab und Boden
  // V11: force = Objekte, die zusätzlich zur normalen Reihe immer dabei sind (Burj Khalifa nach der Staumauer)
  let allowSet = null, forceSet = null;
  function update(volumeM3, current, dt = 0, allow = null, shift = 1, force = null) {
    allowSet = allow ? new Set(allow) : null;
    forceSet = force ? new Set(force) : null;
    if (!W) readSize();
    if (!measured) measureLabels();
    const edge = Math.cbrt(Math.max(0, volumeM3));
    const padTop = 30, padBottom = center ? 54 : 36;   // V13: unten Platz für die Quellenzeile der Bühne
    const baseY = H - padBottom;
    // V10: ausdrücklich erlaubte Objekte (Burj Khalifa) passen immer ganz ins Bild, auch neben einem kleinen Würfel
    const pinned = (r) => allowSet?.has(r.key) || forceSet?.has(r.key);
    const refTall = Math.max(0, ...refs.filter(pinned).map(drawnHeight));
    const viewM = Math.max(edge * (1 + DEPTH) / 0.6, minViewM, refTall / 0.9);
    // Pixel pro Meter: nach Höhe, aber der Würfel nimmt höchstens die halbe Breite ein (Handy)
    const k0 = Math.min((baseY - padTop) / viewM, (W * 0.5) / Math.max(edge * (PUDDLE_L + PUDDLE_R), 0.001));
    const kT = fitK(edge, k0, current);
    // Boden: unten, oder so, dass die Reihe in der Mitte steht
    let gT = baseY;
    if (center) {
      const tallest = Math.max(
        edge * kT * (1 + DEPTH * 0.6) + 28,
        ...refs.filter((r) => isShown(r, edge, kT, current)).map((r) => drawnHeight(r) * kT + 24),
      );
      gT = Math.min(baseY, Math.round((H + tallest) / 2));
    }
    // weich nachführen (Massstab im Log-Raum), Zeitkonstante 0.22 s
    const f = dt > 0 && view.k > 0 ? 1 - Math.exp(-dt / 0.12) : 1;
    view.k = view.k > 0 ? Math.exp(Math.log(view.k) + (Math.log(kT) - Math.log(view.k)) * f) : kT;
    view.g += (gT - view.g) * f;
    // V10: zuerst steht der Würfel allein in der Mitte (shift 0), dann die ganze Reihe mit den Vergleichen (shift 1).
    // So wandert der Würfel nach links, und rechts bleibt keine leere Fläche.
    const cubeC = Math.max(0, (W - edge * kT * (PUDDLE_L + PUDDLE_R)) / 2 - 4);
    const rowC = Math.max(0, (W - rowWidth(edge, kT, W, current) - 4) / 2);
    const oxT = cubeC + (rowC - cubeC) * shift;
    view.ox = view.ox == null || f === 1 ? oxT : view.ox + (oxT - view.ox) * f;
    const settled = Math.abs(Math.log(view.k / kT)) < 0.002 && Math.abs(view.g - gT) < 0.3 && Math.abs(view.ox - oxT) < 0.3;
    if (settled) { view.k = kT; view.g = gT; view.ox = oxT; }
    const k = view.k, groundY = Math.round(view.g * 10) / 10;

    ground.setAttribute('x2', W);
    ground.setAttribute('y1', groundY); ground.setAttribute('y2', groundY);

    // Würfel
    const e = Math.max(edge * k, 0.01);
    const x0 = 4 + e * PUDDLE_L + view.ox;
    stage?.update(W, H, groundY, k, x0, e);
    cube.g.setAttribute('transform', `translate(${x0.toFixed(1)},${groundY}) scale(${e.toFixed(3)})`);
    cube.detail.style.display = e > 40 ? '' : 'none';
    cubeLabel.textContent = edge > 0.05 ? `${fmtMeters(edge)} ${L('Kante', 'edge')}` : '';
    cubeLabel.setAttribute('x', (x0 + e * (0.5 + DEPTH / 2)).toFixed(1));
    cubeLabel.setAttribute('y', Math.max(14, groundY - e * (1 + DEPTH * 0.6) - 10).toFixed(1));

    // Referenzen rechts vom Würfel; jedes bekommt so viel Platz wie seine Beschriftung
    let x = x0 + e * PUDDLE_R + Math.max(12, e * 0.06);
    for (const r of refs) {
      r.g.classList.toggle('is-current', r.key === current);
      // V10: in der Mitte-Ansicht ist ein Objekt ganz da oder gar nicht (keine halb durchsichtigen Reste im
      // Stillstand). Es erscheint, wenn es gross genug ist (isShown), und blendet dann in der Zeit ein (CSS).
      const t = allowSet || forceSet?.has(r.key) || r.show === 0 || center ? 1 : clamp((edge - r.show) / (r.show * 0.35));
      const w = r.w * k, h = r.h * k;
      if (t <= 0 || !isShown(r, edge, k, current)) { if (r.on !== false) { r.g.style.display = 'none'; r.on = false; } continue; }
      if (r.on !== true) {
        r.g.style.display = ''; r.on = true;
        if (center) { r.g.style.opacity = '0'; requestAnimationFrame(() => requestAnimationFrame(() => { if (r.on) r.g.style.opacity = '1'; })); }
      }
      // ohne Mitte-Ansicht: kleine Objekte blenden nach ihrer Grösse in Pixeln aus, statt plötzlich zu verschwinden
      const px = Math.max(w, h), min = minPx(r, current);
      if (!center) r.g.style.opacity = (t * (r.key === current ? 1 : clamp((px - min) / (min * 1.5)))).toFixed(3);
      const big = px > 16 || !!allowSet || !!forceSet?.has(r.key);
      if (r.big !== big) { r.text.style.display = big ? '' : 'none'; r.big = big; }
      const slot = Math.max(w, big ? r.lw : 0);
      const ox = x + (slot - w) / 2;
      r.body.setAttribute('transform', `translate(${ox.toFixed(1)},${groundY}) scale(${k.toFixed(4)})`);
      const lx = Math.max(r.lw / 2, Math.min(x + slot / 2, W - r.lw / 2 - 4));
      // Beschriftung, die auf den Würfel rutschen würde, weglassen
      if (big && lx - r.lw / 2 < x0 + e * (1 + DEPTH) + 4) { r.text.style.display = 'none'; r.big = null; }
      r.text.setAttribute('x', lx.toFixed(1));
      r.text.setAttribute('y', (groundY - drawnHeight(r) * k - 8).toFixed(1));
      x += slot + Math.max(12, 0.02 * W);
    }
    return { edge, settled };
  }

  const minPx = (r, current) => (center && r.key !== current ? 18 : 1.2);
  /** Ist das Objekt bei diesem Massstab im Bild? */
  function isShown(r, edge, k, current) {
    if (forceSet?.has(r.key)) return true;
    if (allowSet) return allowSet.has(r.key);
    // V10: in der Mitte-Ansicht kommen Vergleiche erst, wenn der Würfel sie klar überholt (früher: Einblenden nach Grösse)
    if (r.show > 0 && edge <= r.show * (center && r.key !== current ? 1.35 : 1)) return false;
    // Schmaler Bildschirm: neben dem Würfel nur das Objekt, von dem der Text spricht
    if (center && W < 600) return r.key === current;
    return Math.max(r.w, r.h) * k >= minPx(r, current);
  }

  /** Breite der ganzen Reihe in Pixeln bei diesem Massstab (gleiche Abstände wie beim Zeichnen) */
  function rowWidth(edge, k, W, current) {
    const e = edge * k;
    let x = 4 + e * (PUDDLE_L + PUDDLE_R) + Math.max(12, e * 0.06);
    for (const r of refs) {
      const w = r.w * k, h = r.h * k;
      if (!isShown(r, edge, k, current)) continue;
      x += Math.max(w, Math.max(w, h) > 16 ? r.lw : 0) + Math.max(12, 0.02 * W);
    }
    return x - Math.max(12, 0.02 * W);
  }

  window.addEventListener('resize', () => { measured = false; W = 0; });
  onLang(() => {
    for (const r of refs) r.text.textContent = L(r.label, r.labelEn);
    measured = false;
  });
  return { update };
}

// V13: Tiefe der Grundfläche in Metern für den Schatten (Staumauer: keiner, sie steht zwischen Felsflanken)
const SHADOW = { person: 0.5, car: 1.8, bus: 2.6, house: 8, block: 12, bundeshaus: 40, tower: 30, burj: 70 };
const NICE = [1, 2, 5];
/** kleinste «runde» Länge (1, 2, 5 × 10ⁿ m), die mindestens px Pixel lang ist */
function niceStep(k, px) {
  let p = 10 ** Math.floor(Math.log10(px / k));
  for (;;) { for (const n of NICE) if (n * p * k >= px) return n * p; p *= 10; }
}
const fmtStep = (m) => (m >= 1000 ? `${m / 1000} km` : `${m} m`);

/**
 * V13: Bühne hinter der Reihe, alles in Bildschirmpixeln:
 * - zwei Bergketten im Dunst (fern, fest wie ein Horizont, wachsen nicht mit dem Massstab)
 * - der Boden als Fläche mit Tiefe in derselben Schrägsicht wie der Würfel, nach hinten ausgeblendet
 * - darauf ein Raster in runden Metern (1, 2, 5 × 10ⁿ) ab der Vorderkante des Würfels, feinere Linien blenden
 *   weich ein und aus, wenn der Massstab wechselt; rechts unten steht, wie gross ein Feld ist
 * - unter der Vorderkante ein schmaler Erdschnitt, links und rechts blendet alles weich aus
 */
function buildStage(svg) {
  const id = ++sceneCount;
  const defs = svgEl('defs', {}, svg);
  const grad = (gid, stops, attrs) => {
    const gr = svgEl('linearGradient', { id: gid, ...attrs }, defs);
    for (const [o, c, a] of stops) svgEl('stop', { offset: o, 'stop-color': c, 'stop-opacity': a }, gr);
    return gr;
  };
  // links und rechts weich ausblenden
  grad(`stH${id}`, [[0, '#fff', 0], [0.1, '#fff', 1], [0.9, '#fff', 1], [1, '#fff', 0]], { x1: 0, x2: 1, y1: 0, y2: 0 });
  const maskH = svgEl('mask', { id: `stM${id}`, maskUnits: 'userSpaceOnUse' }, defs);
  const maskRect = svgEl('rect', { fill: `url(#stH${id})` }, maskH);
  // Boden: vorne getönt, nach hinten im Dunst; Raster ebenso; Erdschnitt nach unten
  const floorG = grad(`stF${id}`, [[0, 'var(--floor)', 1], [1, 'var(--floor)', 0]], { gradientUnits: 'userSpaceOnUse', x1: 0, x2: 0 });
  const gridG = grad(`stG${id}`, [[0, '#fff', 1], [1, '#fff', 0]], { gradientUnits: 'userSpaceOnUse', x1: 0, x2: 0 });
  const maskG = svgEl('mask', { id: `stGm${id}`, maskUnits: 'userSpaceOnUse' }, defs);
  const maskGRect = svgEl('rect', { fill: `url(#stG${id})` }, maskG);
  const cutG = grad(`stC${id}`, [[0, 'var(--floor-cut)', 1], [1, 'var(--floor-cut)', 0]], { gradientUnits: 'userSpaceOnUse', x1: 0, x2: 0 });

  const root = svgEl('g', { class: 'stage', mask: `url(#stM${id})` }, svg);
  // V13: echte Silhouette (scripts/panorama.py): vier Ketten vom Niederhorn aus, fern (hell) bis nah (dunkler)
  const mtnG = svgEl('g', { class: 'stage-mtns' }, root);
  const ranges = PANORAMA.bands.map((_, k) => svgEl('path', { class: `stage-mtn stage-mtn--${k}` }, mtnG)).reverse();
  const peakG = svgEl('g', { class: 'stage-peaks' }, mtnG);
  const floor = svgEl('rect', { fill: `url(#stF${id})` }, root);
  const cut = svgEl('rect', { fill: `url(#stC${id})` }, root);
  const gridWrap = svgEl('g', { mask: `url(#stGm${id})` }, root);
  const fine = svgEl('path', { class: 'stage-grid' }, gridWrap);
  const coarse = svgEl('path', { class: 'stage-grid' }, gridWrap);
  const label = svgEl('text', { class: 'stage-label', 'text-anchor': 'end' }, svg);
  const credit = svgEl('text', { class: 'stage-label stage-credit' }, svg);
  const creditText = () => L(`Hintergrund: ${PANORAMA.view} → Eiger, Mönch, Jungfrau (berechnet aus Höhendaten)`, `Background: ${PANORAMA.view} → Eiger, Mönch, Jungfrau (computed from elevation data)`);

  /**
   * Ketten als Pfade bauen. Grad → Pixel: waagrecht ab dem linken Rand des Blickfelds, rechts wird abgeschnitten,
   * senkrecht überhöht auf hMax.
   */
  function buildMountains(W, hMax) {
    const [az0, az1] = PANORAMA.az, n = PANORAMA.bands[0].length;
    // links steht meist der Würfel: das Dreigestirn liegt rechts der Mitte
    const monch = PANORAMA.peaks.find((p) => p.name === 'Mönch').az;
    // 80° Blickfeld über die Breite (ab dem Wetterhorn), der Mönch bei 55 %
    const pxDeg = W / 80, azL = Math.max(az0, monch - 44);
    const x = (az) => (az - azL) * pxDeg;
    // Grundlinie 1.3° über dem Horizont: darunter liegen nur Thunersee und Vorland, sonst stünde eine flache Wand da
    const base = 1.3, top = Math.max(...PANORAMA.peaks.map((p) => p.a)) / 100;
    const yOf = (a) => -Math.max(0, (a / 100 - base) / (top - base)) * hMax;
    PANORAMA.bands.forEach((band, k) => {
      // das nächste Band (unter 5 km) ist der Grat, auf dem man steht: es stünde als Wand links im Bild
      if (k === 0) { ranges[ranges.length - 1].setAttribute('d', ''); return; }
      let d = `M${x(az0).toFixed(1)},0`;
      for (let i = 0; i < n; i++) d += `L${x(az0 + ((az1 - az0) * i) / (n - 1)).toFixed(1)},${yOf(band[i]).toFixed(1)}`;
      ranges[ranges.length - 1 - k].setAttribute('d', `${d}L${x(az1).toFixed(1)},0Z`);
    });
    peakG.replaceChildren();
    for (const p of PANORAMA.peaks) {
      if (!['Eiger', 'Mönch', 'Jungfrau'].includes(p.name)) continue;
      const px = x(p.az), py = yOf(p.a);
      svgEl('line', { x1: px, x2: px, y1: py - 4, y2: py - 9 }, peakG);
      svgText(peakG, { x: px, y: py - 12, 'text-anchor': 'middle' }, p.name);
    }
  }

  onLang(() => { credit.textContent = creditText(); });
  let lastW = 0, lastH = 0, lastKey = '';

  function update(W, H, g, k, x0, e = 0) {
    const FB = Math.round(Math.min(70, Math.max(30, H * 0.15)));   // Tiefe des Bodens in px
    const back = g - FB;
    if (W !== lastW || H !== lastH) {
      lastW = W; lastH = H;
      buildMountains(W, Math.min(170, Math.max(56, H * 0.4)));
      credit.textContent = creditText();
      credit.setAttribute('x', 6);
      for (const r of [maskRect, maskGRect]) { r.setAttribute('x', -20); r.setAttribute('width', W + 40); r.setAttribute('y', -20); r.setAttribute('height', H + 40); }
      maskRect.setAttribute('x', 0); maskRect.setAttribute('width', W);
      label.setAttribute('x', W - 6);
    }
    mtnG.setAttribute('transform', `translate(0,${(back + 2).toFixed(1)})`);
    floor.setAttribute('x', 0); floor.setAttribute('width', W); floor.setAttribute('y', back); floor.setAttribute('height', FB);
    floorG.setAttribute('y1', g); floorG.setAttribute('y2', back);
    gridG.setAttribute('y1', g); gridG.setAttribute('y2', back + FB * 0.15);
    cut.setAttribute('x', 0); cut.setAttribute('width', W); cut.setAttribute('y', g); cut.setAttribute('height', 12);
    cutG.setAttribute('y1', g); cutG.setAttribute('y2', g + 12);

    // Raster: Linien in die Tiefe (Schrägsicht wie der Würfel) und quer dazu, Abstand in runden Metern
    const big = niceStep(k, 34);
    const idx = NICE.indexOf(big / 10 ** Math.floor(Math.log10(big) + 1e-9));
    const small = idx === 1 ? big / 2 : idx === 2 ? big / 2.5 : big / 2;
    const a = Math.max(0, Math.min(1, (small * k - 9) / 16));   // feine Linien blenden mit dem Massstab ein
    const key = `${big}|${k.toFixed(4)}|${g}|${x0.toFixed(1)}|${W}`;
    if (key !== lastKey) {
      lastKey = key;
      const lines = (step) => {
        if (step * k < 4) return '';
        const px = step * k, run = FB / 0.6;     // Tiefe: pro Pixel nach oben 1/0.6 Pixel nach rechts
        let d = '';
        const i0 = Math.ceil((-run - x0) / px), i1 = Math.floor((W - x0) / px);
        for (let i = i0; i <= i1; i++) { const x = x0 + i * px; d += `M${x.toFixed(1)},${g}L${(x + run).toFixed(1)},${back}`; }
        for (let y = g - px * DEPTH * 0.6; y > back; y -= px * DEPTH * 0.6) d += `M0,${y.toFixed(1)}H${W}`;
        return d;
      };
      coarse.setAttribute('d', lines(big));
      fine.setAttribute('d', a > 0.01 ? lines(small) : '');
    }
    fine.style.opacity = (a * 0.55).toFixed(2);
    label.textContent = L(`1 Feld = ${fmtStep(big)}`, `1 square = ${fmtStep(big)}`);
    // Beschriftungen unter der Pfütze des Würfels (sie reicht bis rund 0.1 × Kante unter den Boden), mit Abstand
    const ty = Math.min(H - 6, g + Math.max(34, e * 0.12 + 22));
    label.setAttribute('y', ty.toFixed(1));
    credit.setAttribute('y', ty.toFixed(1));
  }
  return { update };
}

// Wie hoch das gezeichnete Objekt ist (Staumauer mit Felsflanken höher als die Mauer, Bundeshaus mit Laterne)
const drawnHeight = (r) => (r.key === 'dam' ? 310 : r.key === 'bundeshaus' ? BH.dome + 4 : r.h);

// ---------- Eiswürfel: Einheitswürfel (Kante 1) in einer Schmelzwasserpfütze.
// Reihenfolge von hinten nach vorn: Pfütze, Würfel, Wasser über dem Fuss, Wellenringe.
function buildCube(g) {
  const d = DEPTH, dy = DEPTH * 0.6;
  const path = (cls, dAttr, parent = g, extra = {}) => svgEl('path', { class: cls, d: dAttr, ...extra }, parent);

  // Pfütze: unregelmässiger Rand, folgt der Grundfläche des Würfels
  const pool = 'M-0.2,0 C-0.24,0.07 -0.02,0.075 0.18,0.095 C0.38,0.115 0.52,0.085 0.72,0.1 C0.94,0.115 1.08,0.08 1.24,0.062 C1.42,0.045 1.36,0.005 1.5,-0.045 C1.66,-0.105 1.6,-0.19 1.42,-0.215 C1.24,-0.24 1.18,-0.285 0.94,-0.262 C0.72,-0.24 0.5,-0.275 0.3,-0.235 C0.08,-0.19 0.1,-0.11 -0.06,-0.085 C-0.18,-0.065 -0.18,-0.035 -0.2,0 Z';
  path('puddle', pool);
  path('puddle-rim', pool, g, NS);
  path('puddle-deep', `M0.02,0 Q0.5,0.04 1.0,0.005 L${1 + d + 0.04},${-dy} Q${0.8 + d},${-dy - 0.03} ${d},${-dy} Z`);
  // Spiegelung der Vorderseite im Wasser
  path('reflection', 'M0.06,0.012 L0.95,0.012 L0.9,0.045 L0.74,0.04 L0.7,0.072 L0.42,0.062 L0.38,0.082 L0.16,0.06 L0.12,0.038 Z');

  // Würfel mit abgerundeten, angeschmolzenen Kanten (unten stärker)
  const clipId = `iceClip${++sceneCount}`;
  const outline = roundedPath(
    [[0, 0], [1, 0], [1 + d, -dy], [1 + d, -1 - dy], [d, -1 - dy], [0, -1]],
    [0.11, 0.08, 0.07, 0.055, 0.06, 0.055],
  );
  const clip = svgEl('clipPath', { id: clipId }, svgEl('defs', {}, g));
  path('', outline, clip);
  const solid = svgEl('g', { 'clip-path': `url(#${clipId})` }, g);
  path('ice-side', outline, solid);
  path('ice-top', `M-0.05,-1 L${d - 0.03},${-1.02 - dy} L${1.03 + d},${-1.02 - dy} L1,-1 Z`, solid);
  svgEl('rect', { class: 'ice-front', x: -0.02, y: -1, width: 1.02, height: 1.02 }, solid);
  // unten dichteres, dunkleres Eis
  path('ice-depth', 'M-0.02,-0.2 C0.15,-0.26 0.27,-0.15 0.45,-0.19 C0.62,-0.23 0.78,-0.12 1,-0.18 L1,0.05 L-0.02,0.05 Z', solid);

  const detail = svgEl('g', {}, solid);
  path('ice-facet', 'M0.14,-1 L0.27,-1 L-0.02,-0.58 L-0.02,-0.76 Z', detail);
  path('ice-facet', 'M0.36,-1 L0.4,-1 L0.06,-0.5 L0.04,-0.53 Z', detail);
  path('ice-crack', 'M0.2,-0.8 L0.33,-0.66 L0.29,-0.52 L0.43,-0.38 L0.41,-0.3', detail, NS);
  path('ice-crack', 'M0.33,-0.66 L0.45,-0.64', detail, NS);
  path('ice-crack', 'M0.68,-0.96 L0.62,-0.8 L0.74,-0.66', detail, NS);
  path('ice-crack', 'M1.07,-0.9 L1.16,-0.66 L1.12,-0.46 L1.2,-0.34', detail, NS);
  for (const [cx, cy, r] of [[0.74, -0.42, 0.022], [0.8, -0.36, 0.012], [0.7, -0.33, 0.008], [0.2, -0.34, 0.014], [0.55, -0.74, 0.01]]) {
    svgEl('circle', { class: 'ice-bubble', cx, cy, r }, detail);
  }
  // Kantenlicht und ablaufende Tropfen
  path('ice-glint', 'M0.05,-0.9 L0.05,-0.4', detail, NS);
  path('ice-glint', 'M0.08,-0.985 L0.9,-0.985', detail, NS);
  path('ice-glint', 'M1.005,-0.94 L1.005,-0.5', detail, NS);
  path('ice-glint', 'M0.87,-0.62 L0.87,-0.5', detail, NS);
  path('ice-facet', 'M0.87,-0.52 C0.885,-0.49 0.9,-0.475 0.9,-0.455 A0.03,0.03 0 1 1 0.84,-0.455 C0.84,-0.475 0.855,-0.49 0.87,-0.52 Z', detail);

  // Wasser steht am Fuss des Würfels: Unterkante getönt, helle Wasserlinie mit kleinen Wellen
  const front = 'M-0.035,-0.03 C0.1,-0.058 0.2,-0.012 0.34,-0.034 C0.48,-0.056 0.6,-0.014 0.74,-0.036 C0.86,-0.054 0.94,-0.022 1.015,-0.036';
  const side = `C1.1,-0.1 1.14,-0.085 1.2,-0.15 C1.25,-0.205 1.29,-0.19 ${1 + d},${-dy - 0.035}`;
  path('submerged', `${front} ${side} L${1 + d + 0.01},${-dy + 0.03} L1.02,0.035 Q0.5,0.05 -0.01,0.028 Z`);
  path('waterline', `${front} ${side}`, g, NS);
  path('ripple-line', 'M-0.14,0.012 Q0.05,0.068 0.4,0.062', g, NS);
  path('ripple-line', 'M0.56,0.07 Q0.9,0.078 1.12,0.028', g, NS);
  path('ripple-line', 'M1.18,0.012 Q1.44,-0.05 1.5,-0.13', g, NS);
  svgEl('ellipse', { class: 'ripple-line', cx: 1.3, cy: 0.012, rx: 0.06, ry: 0.014, ...NS }, g);
  return { g, detail };
}

/** Vieleck mit runden Ecken als SVG Pfad (Radius je Ecke) */
function roundedPath(pts, radii) {
  const toward = (a, b, dist) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [a[0] + ((b[0] - a[0]) / len) * dist, a[1] + ((b[1] - a[1]) / len) * dist];
  };
  const f = (p) => `${p[0].toFixed(3)},${p[1].toFixed(3)}`;
  return pts.map((p, i) => {
    const prev = pts[(i + pts.length - 1) % pts.length], next = pts[(i + 1) % pts.length];
    return `${i ? 'L' : 'M'}${f(toward(p, prev, radii[i]))} Q${f(p)} ${f(toward(p, next, radii[i]))}`;
  }).join(' ') + ' Z';
}

// ---------- Objekte in Metern. Breite = REFERENCES.w, Boden y = 0.
const DRAW = {
  person(g) {
    svgEl('circle', { class: 'obj-2', cx: 0.3, cy: -1.62, r: 0.12 }, g);
    svgEl('path', { class: 'obj-2', d: 'M0.12,-1.45 Q0.3,-1.52 0.48,-1.45 L0.52,-0.85 L0.42,-0.85 L0.4,0 L0.31,0 L0.3,-0.75 L0.29,0 L0.2,0 L0.18,-0.85 L0.08,-0.85 Z' }, g);
  },
  car(g) {
    // Karosserie, Kabine, Fenster, Räder mit Felgen, Licht
    svgEl('path', { class: 'obj', d: 'M0.1,-0.35 Q0,-0.45 0.05,-0.75 L0.35,-0.85 L1.25,-0.9 L1.75,-1.38 Q1.85,-1.45 2,-1.45 L3.15,-1.45 Q3.3,-1.45 3.4,-1.35 L3.85,-0.92 L4.3,-0.85 Q4.48,-0.8 4.45,-0.55 L4.4,-0.35 Z' }, g);
    svgEl('path', { class: 'obj-3', d: 'M1.45,-0.92 L1.88,-1.33 L2.55,-1.33 L2.55,-0.92 Z M2.68,-0.92 L2.68,-1.33 L3.18,-1.33 Q3.25,-1.33 3.3,-1.28 L3.62,-0.92 Z' }, g);
    svgEl('path', { class: 'obj-line', d: 'M2.6,-0.9 L2.6,-0.4 M1.4,-0.9 L1.35,-0.45 M0.2,-0.62 L4.3,-0.62', ...NS }, g);
    for (const cx of [0.95, 3.55]) {
      svgEl('circle', { class: 'obj-3', cx, cy: -0.33, r: 0.33 }, g);
      svgEl('circle', { class: 'obj-2', cx, cy: -0.33, r: 0.17 }, g);
    }
    svgEl('rect', { class: 'obj-lit', x: 4.3, y: -0.78, width: 0.14, height: 0.1, rx: 0.03 }, g);
  },
  bus(g) {
    svgEl('path', { class: 'obj', d: 'M0,-0.35 L0,-2.95 Q0,-3.2 0.3,-3.2 L11.5,-3.2 Q11.9,-3.2 11.95,-2.8 L12,-0.35 Z' }, g);
    // Fensterband mit Holmen
    svgEl('rect', { class: 'obj-3', x: 0.4, y: -2.75, width: 11.2, height: 1.05 }, g);
    for (let x = 2; x < 11.5; x += 1.6) svgEl('rect', { class: 'obj', x, y: -2.75, width: 0.12, height: 1.05 }, g);
    svgEl('rect', { class: 'obj-lit', x: 9.6, y: -3.1, width: 1.9, height: 0.25 }, g);
    // Türen
    for (const x of [1.0, 6.0]) svgEl('rect', { class: 'obj-3', x, y: -2.6, width: 1.1, height: 2.2, opacity: 0.8 }, g);
    svgEl('path', { class: 'obj-line', d: 'M0.2,-1.2 L11.8,-1.2', ...NS }, g);
    for (const cx of [2.6, 9.6]) {
      svgEl('circle', { class: 'obj-3', cx, cy: -0.5, r: 0.5 }, g);
      svgEl('circle', { class: 'obj-2', cx, cy: -0.5, r: 0.25 }, g);
    }
  },
  house(g) {
    // Einfamilienhaus mit Satteldach, Kamin, Fenstern, Tür
    svgEl('rect', { class: 'obj', x: 0.6, y: -5.8, width: 8.8, height: 5.8 }, g);
    svgEl('rect', { class: 'obj-2', x: 7, y: -8.6, width: 0.7, height: 1.6 }, g);
    svgEl('path', { class: 'obj-2', d: 'M0,-5.6 L5,-9 L10,-5.6 L9.6,-5.3 L5,-8.4 L0.4,-5.3 Z' }, g);
    svgEl('path', { class: 'obj-2', d: 'M0.4,-5.3 L5,-8.4 L9.6,-5.3 Z', opacity: 0.55 }, g);
    for (const [x, y, lit] of [[1.6, -4.6, 0], [6.6, -4.6, 1], [1.6, -2.4, 1], [6.6, -2.4, 0]]) {
      svgEl('rect', { class: lit ? 'obj-lit' : 'obj-3', x, y, width: 1.6, height: 1.3 }, g);
      svgEl('path', { class: 'obj-line', d: `M${x + 0.8},${y} V${y + 1.3}`, ...NS }, g);
    }
    svgEl('rect', { class: 'obj-3', x: 4.3, y: -2.3, width: 1.3, height: 2.3 }, g);
  },
  block(g) {
    // Wohnblock: 5 Stockwerke, Balkone, Flachdach mit Brüstung, Eingang
    svgEl('rect', { class: 'obj', x: 0, y: -15.4, width: 22, height: 15.4 }, g);
    svgEl('rect', { class: 'obj-2', x: -0.3, y: -16, width: 22.6, height: 0.7 }, g);
    const lit = new Set([3, 8, 11, 17, 22, 26]);
    let n = 0;
    for (let f = 0; f < 5; f++) {
      const y = -3 * f - 2.4;
      for (let i = 0; i < 6; i++) {
        const x = 1.1 + i * 3.4;
        svgEl('rect', { class: lit.has(n++) ? 'obj-lit' : 'obj-3', x, y, width: 1.9, height: 1.5 }, g);
      }
      if (f > 0) svgEl('rect', { class: 'obj-2', x: 0.6, y: y + 1.5, width: 20.8, height: 0.3 }, g);
    }
    svgEl('rect', { class: 'obj-3', x: 9.9, y: -2.6, width: 2.2, height: 2.6 }, g);
  },
  bundeshaus(g) {
    // V10: Parlamentsgebäude in Bern, schematisch, in derselben Schrägsicht wie der Würfel (Tiefe nach hinten oben).
    // V11: fertig gebaut. Der Mittelbau ist ein eigener Körper (Seite und Dach über den Flügeln), der Tambour steht
    // auf seinem Dach, der Giebel davor deckt seinen Fuss ab, die Kuppel sitzt auf dem Tambour, darauf die Laterne.
    const { w, body, mid, dome } = BH, dx = BH_DX, dy = BH_DY;
    const ox = DEPTH, oy = DEPTH * 0.6;                       // Versatz pro Meter Tiefe
    const P = (x, z, yy) => `${(x + z * ox).toFixed(2)},${(-(yy + z * oy)).toFixed(2)}`;
    const poly = (cls, pts, extra = {}) => svgEl('path', { class: cls, d: `M${pts.join(' L')} Z`, ...extra }, g);
    // Flügel: Seitenwand, Dach, Front mit Fensterreihen, Sockel
    svgEl('path', { class: 'bh-side', d: `M${w},0 L${w + dx},${-dy} L${w + dx},${-body - dy} L${w},${-body} Z` }, g);
    svgEl('path', { class: 'bh-roof', d: `M0,${-body} L${dx},${-body - dy} L${w + dx},${-body - dy} L${w},${-body} Z` }, g);
    svgEl('rect', { class: 'bh-front', x: 0, y: -body, width: w, height: body }, g);
    let win = '';
    for (const y of [-6, -12.5, -19]) for (let x = 3.5; x < w - 3; x += 4.6) if (x < 28 || x > 60) win += `M${x.toFixed(1)},${y} h1.8 v-3.2 h-1.8 Z `;
    svgEl('path', { class: 'bh-win', d: win }, g);
    svgEl('rect', { class: 'bh-base', x: 0, y: -2.2, width: w, height: 2.2 }, g);
    svgEl('rect', { class: 'bh-cornice', x: -0.6, y: -body - 0.8, width: w + 1.2, height: 1.2 }, g);

    // Mittelbau als Körper: x 30 … 60, 30 m tief, ragt über die Flügel
    const m0 = 30, m1 = 60, mz = 30;
    poly('bh-side', [P(m1, 0, body), P(m1, 0, mid), P(m1, mz, mid), P(m1, mz, body)]);
    poly('bh-roof', [P(m0, 0, mid), P(m0, mz, mid), P(m1, mz, mid), P(m1, 0, mid)]);

    // Tambour (Zylinder) mitten auf dem Dach des Mittelbaus
    const [cx, base] = P(45, mz / 2, mid).split(',').map(Number);
    const r = 9, ry = 1.8, top = base - 12;
    svgEl('path', { class: 'bh-mid', d: `M${cx - r},${base} V${top} H${cx + r} V${base} A${r},${ry} 0 0 1 ${cx - r},${base} Z` }, g);
    svgEl('path', { class: 'bh-shade', d: `M${cx + r * 0.35},${base + ry * 0.94} V${top} H${cx + r} V${base} A${r},${ry} 0 0 1 ${cx + r * 0.35},${base + ry * 0.94} Z` }, g);
    let slits = '';
    for (const f of [-0.75, -0.42, -0.1, 0.22, 0.54]) slits += `M${(cx + f * r).toFixed(2)},${(top + 3).toFixed(2)} v5.5 h1.3 v-5.5 Z `;
    svgEl('path', { class: 'bh-win', d: slits }, g);
    svgEl('rect', { class: 'bh-cornice', x: cx - r - 1, y: top - 1.2, width: 2 * r + 2, height: 1.4 }, g);

    // Front des Mittelbaus mit Säulen, Giebel davor (deckt den Fuss des Tambours ab)
    svgEl('rect', { class: 'bh-mid', x: m0, y: -mid, width: m1 - m0, height: mid }, g);
    let cols = '';
    for (let x = 33; x <= 57; x += 4) cols += `M${x},-3 V${-mid + 6} `;
    svgEl('path', { class: 'bh-col', d: cols, 'vector-effect': 'non-scaling-stroke' }, g);
    svgEl('rect', { class: 'bh-cornice', x: m0 - 1, y: -mid - 0.6, width: m1 - m0 + 2, height: 1.2 }, g);
    const gy = -mid - 0.6, gt = gy - 6.5;
    poly('bh-roof', [`45,${gt}`, `${m1 + 2},${gy}`, P(m1 + 2, 5, -gy), P(45, 5, -gt)]);
    svgEl('path', { class: 'bh-gable', d: `M${m0 - 2},${gy} L45,${gt} L${m1 + 2},${gy} Z` }, g);
    svgEl('path', { class: 'bh-tymp', d: `M${m0 + 2.5},${gy - 0.7} L45,${gt + 1.6} L${m1 - 2.5},${gy - 0.7} Z` }, g);

    // Kuppel auf dem Tambour, Laterne mit kleiner Haube und Kugel
    const kb = top - 1.2, kh = 12.5;
    svgEl('path', { class: 'bh-dome', d: `M${cx - r - 0.5},${kb} C${cx - r - 0.5},${kb - kh * 1.33} ${cx + r + 0.5},${kb - kh * 1.33} ${cx + r + 0.5},${kb} Z` }, g);
    svgEl('path', { class: 'bh-dome-sh', d: `M${cx + 2},${kb} C${cx + 4.5},${kb - kh * 1.1} ${cx + r + 0.5},${kb - kh * 0.9} ${cx + r + 0.5},${kb} Z` }, g);
    svgEl('path', { class: 'bh-dome-hi', d: `M${cx - 6.5},${kb - 2} C${cx - 5.5},${kb - 9} ${cx - 1.5},${kb - 11.5} ${cx + 1.5},${kb - 12}`, 'vector-effect': 'non-scaling-stroke' }, g);
    const lb = kb - kh + 0.6, lt = -dome + 1.5;
    svgEl('rect', { class: 'bh-mid', x: cx - 1.8, y: lt, width: 3.6, height: lb - lt }, g);
    svgEl('rect', { class: 'bh-shade', x: cx + 0.4, y: lt, width: 1.4, height: lb - lt }, g);
    svgEl('path', { class: 'bh-dome', d: `M${cx - 2.4},${lt} C${cx - 2.4},${lt - 3} ${cx + 2.4},${lt - 3} ${cx + 2.4},${lt} Z` }, g);
    svgEl('circle', { class: 'bh-dome', cx, cy: lt - 3, r: 0.9 }, g);
  },
  burj(g) {
    // V10: Burj Khalifa (828 m) als gestufte Silhouette mit Spitze. Rechte Hälfte im Schatten.
    const steps = [[0, 90, 120], [120, 76, 260], [260, 62, 390], [390, 48, 500], [500, 34, 585], [585, 20, 640]];
    for (const [y0, wd, y1] of steps) {
      const x = 45 - wd / 2;
      svgEl('rect', { class: 'obj', x, y: -y1, width: wd, height: y1 - y0 }, g);
      svgEl('rect', { class: 'obj-2', x: 45, y: -y1, width: wd / 2, height: y1 - y0, opacity: 0.45 }, g);
    }
    svgEl('path', { class: 'obj', d: 'M38,-640 L52,-640 L46.5,-760 L45.6,-828 L44.4,-828 L43.5,-760 Z' }, g);
    svgEl('path', { class: 'obj-2', d: 'M45,-640 L52,-640 L46.5,-760 L45.6,-828 L45,-828 Z', opacity: 0.45 }, g);
    let floors = '';
    for (let y = -30; y > -640; y -= 30) floors += `M${(45 - 44 + (-y) * 0.055).toFixed(1)},${y} L${(45 + 44 - (-y) * 0.055).toFixed(1)},${y} `;
    svgEl('path', { class: 'obj-line', d: floors, 'vector-effect': 'non-scaling-stroke', opacity: 0.35 }, g);
  },
  tower(g) {
    // Prime Tower: wird nach oben leicht breiter, Glasfassade mit Geschosslinien
    svgEl('path', { class: 'obj', d: 'M4,0 L1,-121 L19,-126 L37,-121 L34,0 Z' }, g);
    svgEl('path', { class: 'obj-2', d: 'M19,-126 L37,-121 L34,0 L19,0 Z', opacity: 0.55 }, g);
    let floors = '';
    for (let y = -4; y > -120; y -= 4) {
      const inset = 4 - (3 * -y) / 121;
      floors += `M${inset.toFixed(2)},${y} L${(38 - inset).toFixed(2)},${y} `;
    }
    svgEl('path', { class: 'obj-line', d: floors, ...NS, opacity: 0.6 }, g);
    for (const [y, x] of [[-28, 8], [-52, 22], [-76, 12], [-96, 26], [-108, 6]]) {
      svgEl('rect', { class: 'obj-lit', x, y, width: 5, height: 2.6 }, g);
    }
  },
  dam(g) {
    // Staumauer zwischen zwei Felsflanken, von unten gesehen: oben breit (695 m), unten schmal
    svgEl('path', { class: 'obj', d: 'M0,0 L0,-300 L60,-310 L120,-285 L345,0 Z' }, g);
    svgEl('path', { class: 'obj', d: 'M935,0 L935,-300 L875,-310 L815,-285 L590,0 Z' }, g);
    svgEl('path', { class: 'obj-2', d: 'M120,-285 L815,-285 L590,0 L345,0 Z' }, g);
    let lifts = '';
    for (let y = -30; y > -285; y -= 30) {
      const xl = 345 - ((345 - 120) * -y) / 285, xr = 590 + ((815 - 590) * -y) / 285;
      lifts += `M${xl.toFixed(1)},${y} L${xr.toFixed(1)},${y} `;
    }
    svgEl('path', { class: 'obj-line', d: lifts, ...NS, opacity: 0.7 }, g);
    svgEl('rect', { class: 'obj-3', x: 120, y: -289, width: 695, height: 4 }, g);
  },
};

/** Welches Referenzobjekt hat der Würfel überholt (nach Höhe)? */
export function overtaken(edge) {
  return REFERENCES.filter((r) => r.phrase && edge > r.h).sort((a, b) => b.h - a.h)[0] || null;
}
