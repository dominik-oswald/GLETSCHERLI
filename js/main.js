// Entry point and app flow.
//   map     01_overview: static top view, glaciers can be hovered and selected
//   detail  02_glacier_selected: one glacier, or two compared (split by the
//           middle axis), grow from the tilted map; dragging adds depth (volume);
//           clicking another glacier opens a popup: compare, or look at it alone
//   moving  any transition between the two (input is ignored meanwhile)
import { TIMING, HOVER_PX, GRAPH } from './config.js';
import { C, reducedMotion, onTheme, setTheme, theme } from './tokens.js';
import { loadData } from './data.js';
import { createMap } from './map.js';
import { createGraph, fmtM, fmtVol } from './graph.js';
import { createCamera } from './camera.js';
import { createOverlay } from './overlay.js';
import { loadSizes, createAdmin } from './admin.js';

const $ = id => document.getElementById(id);
const stage = $('stage'), status = $('status');
loadSizes();

// ---------- Tweens (driven by the render loop) ----------
const tweens = new Set();
const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
function tween(ms, step, done) {
  tweens.add({ start: performance.now(), ms: reducedMotion ? 0 : ms, step, done });
}
function runTweens(now) {
  tweens.forEach(tw => {
    const t = tw.ms ? Math.min(1, (now - tw.start) / tw.ms) : 1;
    tw.step(ease(t), t);
    if (t >= 1) { tweens.delete(tw); tw.done?.(); }
  });
}

// ---------- Theme button ----------
const bTheme = $('bTheme');
function syncThemeButton() {
  const light = theme() === 'light';
  bTheme.textContent = light ? 'Dunkel' : 'Hell';
  bTheme.setAttribute('aria-pressed', light);
  bTheme.setAttribute('aria-label', light ? 'Dunklen Modus einschalten' : 'Hellen Modus einschalten');
}
bTheme.addEventListener('click', () => setTheme(theme() === 'light' ? 'dark' : 'light'));
onTheme(syncThemeButton);
syncThemeButton();

async function start() {
  const model = await loadData();
  status.hidden = true;
  $('nWith').textContent = model.selectable.length;

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(C.bg);
  onTheme(() => renderer.setClearColor(C.bg));
  stage.appendChild(renderer.domElement);
  const scene = new THREE.Scene();

  const rig = createCamera(renderer, model.plate);
  const { camera, controls } = rig;
  let map = createMap(scene, model);
  const overlay = createOverlay(stage, camera);

  const app = { view: 'map', tilt: 0, shown: [], graph: null, layout: null, depth: 0, hover: null, plate: null };
  const setView = v => { app.view = v; };
  const setPanels = on => { document.body.dataset.view = on ? 'detail' : 'map'; };

  // ---------- Layout ----------
  // The camera frames the graph in the space the detail panel leaves free:
  // beside it on wide screens, above it on narrow ones (where it spans the bottom).
  const panel = document.querySelector('.corner.panel');
  const reserve = () => (panel.offsetWidth > stage.clientWidth * 0.6
    ? { left: 0, bottom: panel.offsetHeight + 28 }
    : { left: panel.offsetWidth + 32, bottom: 0 });
  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    renderer.setSize(w, h, false); rig.resize(w, h);
    if (app.view === 'map') rig.set(rig.mapView());
    if (app.view === 'detail') {   // keep the user's angle, refit distance and shift
      const to = rig.detailView(app.shown, reserve());
      rig.set({ ...rig.current(), radius: to.radius, sx: to.sx, sy: to.sy });
      rig.enableOrbit(true);
    }
  }
  new ResizeObserver(resize).observe(stage);
  resize();
  setView('map'); setPanels(false);

  // ---------- Panel ----------
  function fillPanel(list) {
    $('dCols').replaceChildren(...list.map(g => {
      const col = document.createElement('div');
      const vol = g.volume ? `${g.vChange < 0 ? '−' : '+'}${fmtVol(Math.abs(g.vChange))} (${g.vFirst} bis ${g.vLast})` : 'nicht gemessen';
      col.innerHTML = `<h2></h2><dl class="facts">
        <dt>Längenmessung</dt><dd>${g.firstYear} bis ${g.lastYear}</dd>
        <dt>Längenänderung</dt><dd>${g.change < 0 ? '−' : '+'}${fmtM(Math.abs(g.change))}</dd>
        <dt>Volumenänderung</dt><dd>${vol}</dd></dl>`;
      col.querySelector('h2').textContent = g.name;
      return col;
    }));
    $('dScale').hidden = list.length < 2;
  }

  // ---------- Graph ----------
  // One glacier: on its own point. Two: on the point between them, the left one
  // (as the camera sees it) on the left of the middle axis, the other on the right.
  function layoutFor(list, view) {
    if (list.length === 1) return { at: { x: list[0].x, z: list[0].z }, items: [{ g: list[0], side: 0 }], az: view.azimuth };
    const rx = Math.cos(view.azimuth), rz = -Math.sin(view.azimuth);   // camera right on the ground
    const [l, r] = list.slice().sort((a, b) => (a.x * rx + a.z * rz) - (b.x * rx + b.z * rz));
    return { at: { x: (l.x + r.x) / 2, z: (l.z + r.z) / 2 }, items: [{ g: l, side: -1 }, { g: r, side: 1 }], az: view.azimuth };
  }
  function buildGraph(list, layout) {
    const kR = GRAPH.width / Math.max(...list.map(g => g.range));
    const maxV = Math.max(...list.map(g => g.vRange || 0));
    return createGraph(scene, layout.items, { at: layout.at, az: layout.az, kR, kV: maxV > 0 ? GRAPH.depth / maxV : 0 });
  }
  function dropGraph(graph) {
    if (!graph) return;
    graph.labels.forEach(l => l.el.classList.remove('on'));
    tween(TIMING.shrink, e => graph.grow(1 - e), () => graph.dispose());
  }

  // Go to a set of glaciers ([] = the map). Handles every transition.
  function goTo(list) {
    if (app.view === 'moving') return;
    closePopup();
    const from = app.view === 'map' ? rig.mapView() : rig.current();
    const fromTilt = app.tilt;
    setView('moving');
    rig.enableOrbit(false);
    app.graph?.highlight(null); app.plate = null; setHover(null);
    dropGraph(app.graph); app.graph = null;
    app.shown = list; map.select(list);
    history.replaceState(null, '', location.pathname + location.search + (list.length ? '#' + list.map(g => encodeURIComponent(g.id)).join('+') : ''));

    if (!list.length) {   // back to the map
      setPanels(false);
      const to = rig.mapView();
      tween(TIMING.close, e => { rig.set(rig.mix(from, to, e)); app.tilt = fromTilt * (1 - e); }, () => setView('map'));
      return;
    }
    fillPanel(list); setPanels(true);
    const to = rig.detailView(list, reserve());
    tween(fromTilt < 1 ? TIMING.tilt : TIMING.close, e => { rig.set(rig.mix(from, to, e)); app.tilt = fromTilt + (1 - fromTilt) * e; }, () => {
      setView('detail');
      rig.enableOrbit(true);
      app.depth = 0;
      app.layout = layoutFor(list, to);
      const graph = app.graph = buildGraph(list, app.layout);
      graph.grow(0); graph.depth(0);
      tween(TIMING.grow, (e, t) => graph.grow(1 - Math.pow(1 - t, 3)));
    });
  }

  // First drag in the detail view: the third axis (depth = volume) appears.
  // Only a real drag counts: the button is down and the camera actually moves.
  // (Tracked here, not with the controls' start/end: those miss the release
  // when the popup disables the controls in between.)
  let buttonDown = false;
  stage.addEventListener('pointerdown', () => { buttonDown = true; });
  window.addEventListener('pointerup', () => { buttonDown = false; });
  window.addEventListener('pointercancel', () => { buttonDown = false; });
  controls.addEventListener('change', () => {
    if (!buttonDown || app.view !== 'detail' || app.depth > 0 || popupOpen()) return;
    app.depth = 0.0001;
    const graph = app.graph;
    tween(TIMING.depth, e => { app.depth = e; graph?.depth(e); });
  });

  // ---------- Popup (centred): compare, or look at the new glacier alone ----------
  const popup = $('popup'), scrim = $('scrim');
  let lastFocus = null;
  function openPopup(g) {
    const anchor = app.shown[0];   // with two shown, the first one is kept for the comparison
    $('pTitle').textContent = g.name;
    $('pText').textContent = `Mit ${anchor.name} vergleichen oder einzeln anschauen?`;
    const actions = [['Vergleichen', 'primary', () => goTo([anchor, g])], ['Einzeln anschauen', '', () => goTo([g])], ['Abbrechen', 'quiet', closePopup]];
    $('pActions').replaceChildren(...actions.map(([text, cls, fn]) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'btn ' + cls; b.textContent = text; b.onclick = fn;
      return b;
    }));
    lastFocus = document.activeElement;
    popup.hidden = false; scrim.hidden = false;
    overlay.tipOff(); overlay.cursorOff();
    controls.enabled = false;
    popup.querySelector('button').focus();
  }
  function closePopup() {
    if (popup.hidden) return;
    popup.hidden = true; scrim.hidden = true;
    if (app.view === 'detail') controls.enabled = true;
    lastFocus?.focus?.();
  }
  const popupOpen = () => !popup.hidden;
  scrim.addEventListener('click', closePopup);

  // ---------- Pointer: the cursor stays exactly at the pointer ----------
  const tmp = new THREE.Vector3();
  const screenOf = g => overlay.project(map.centroid(g, tmp));
  function nearest(x, y, radius) {
    let best = null, bestD = Infinity;
    model.glaciers.forEach(g => {
      const s = screenOf(g); if (!s) return;
      const d = Math.hypot(s.x - x, s.y - y) - (g.selectable ? 4 : 0);   // selectable glaciers win ties
      if (d < radius && d < bestD) { best = g; bestD = d; }
    });
    return best;
  }
  function hoverText(g) {
    if (app.shown.includes(g)) return `<b>${g.name}</b><span>ausgewählt</span>`;
    if (!g.selectable) {
      const other = [g.has.mass && 'Massenbilanz', g.volume && 'Volumenänderung'].filter(Boolean);
      return `<b>${g.name}</b><span>keine Längenmessung${other.length ? ', aber ' + other.join(' und ') : ''}</span>`;
    }
    return `<b>${g.name}</b><span>Längenmessung ${g.firstYear} bis ${g.lastYear}</span>`;
  }
  function setHover(g) {
    app.hover = g;
    map.hover(g && g.selectable && !app.shown.includes(g) ? g : null);
  }

  const pointer = { x: -1, y: -1, downX: 0, downY: 0, type: 'mouse', inside: false };
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const radiusFor = type => (type === 'touch' ? 26 : HOVER_PX);

  stage.addEventListener('pointermove', e => {
    Object.assign(pointer, { x: e.clientX, y: e.clientY, type: e.pointerType, inside: true });
    if (app.view === 'moving' || popupOpen()) { setHover(null); overlay.tipOff(); return; }
    const g = nearest(e.clientX, e.clientY, radiusFor(e.pointerType));
    setHover(g);
    if (g) overlay.tipAt(hoverText(g), e.clientX, e.clientY);
    else if (!app.plate) overlay.tipOff();
    overlay.cursorAt(e.clientX, e.clientY, (g && g.selectable && !app.shown.includes(g)) || !!app.plate);
  });
  stage.addEventListener('pointerleave', () => { pointer.inside = false; overlay.cursorOff(); overlay.tipOff(); setHover(null); });
  stage.addEventListener('pointerdown', e => { pointer.downX = e.clientX; pointer.downY = e.clientY; });
  stage.addEventListener('pointerup', e => {
    if (Math.hypot(e.clientX - pointer.downX, e.clientY - pointer.downY) > 5) return;   // a drag, not a click
    if (app.view === 'moving' || popupOpen()) return;
    const g = nearest(e.clientX, e.clientY, radiusFor(e.pointerType));
    if (!g?.selectable || app.shown.includes(g)) return;
    if (app.view === 'map') goTo([g]); else openPopup(g);
  });

  // Plate hover in the detail view (checked every frame, the camera may move)
  function updatePlateHover() {
    if (!app.graph || app.view !== 'detail' || !pointer.inside || pointer.type === 'touch' || app.hover || popupOpen()) {
      if (app.plate) { app.graph?.highlight(null); app.plate = null; if (!app.hover) overlay.tipOff(); }
      return;
    }
    ndc.set(pointer.x / stage.clientWidth * 2 - 1, -(pointer.y / stage.clientHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = app.graph.pick(ray, camera);
    app.graph.highlight(hit);
    app.plate = hit;
    if (hit) overlay.tipAt(app.graph.describe(hit), pointer.x, pointer.y); else overlay.tipOff();
  }

  // ---------- Keyboard ----------
  // Map: arrows move between selectable glaciers, Enter opens. Escape closes the popup, then goes back.
  stage.addEventListener('keydown', e => {
    if (app.view !== 'map') return;
    const dirs = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (dirs[e.key]) {
      e.preventDefault();
      const [dx, dy] = dirs[e.key];
      const from = app.hover ? screenOf(app.hover) : { x: stage.clientWidth / 2, y: stage.clientHeight / 2 };
      let best = null, bestScore = Infinity;
      model.selectable.forEach(g => {
        if (g === app.hover) return;
        const s = screenOf(g), vx = s.x - from.x, vy = s.y - from.y;
        const along = vx * dx + vy * dy; if (along <= 0) return;
        const score = along + 2.5 * Math.abs(vx * dy - vy * dx);   // prefer straight ahead
        if (score < bestScore) { best = g; bestScore = score; }
      });
      if (best) { setHover(best); const s = screenOf(best); overlay.tipAt(hoverText(best), s.x, s.y); }
    } else if (e.key === 'Enter' && app.hover?.selectable) {
      goTo([app.hover]);
    }
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (popupOpen()) closePopup(); else if (app.view === 'detail') goTo([]);
  });
  $('bBack').addEventListener('click', () => goTo([]));

  // ---------- URL: #<id> or #<id>+<id> ----------
  const fromHash = () => decodeURIComponent(location.hash.slice(1)).split('+')
    .map(id => model.selectable.find(g => g.id === id)).filter(Boolean).slice(0, 2);
  window.addEventListener('hashchange', () => {
    const list = fromHash();
    if (list.map(g => g.id).join('+') !== app.shown.map(g => g.id).join('+')) goTo(list);
  });

  // ---------- Admin: rebuild after size changes ----------
  createAdmin({
    map() { map.dispose(); map = createMap(scene, model); map.select(app.shown); },
    graph() {
      if (app.view !== 'detail' || !app.graph) return;
      app.graph.dispose();
      app.graph = buildGraph(app.shown, app.layout);
      app.graph.grow(1); app.graph.depth(app.depth);
      resize();
    },
  });

  // ---------- Render loop ----------
  (function loop(now) {
    requestAnimationFrame(loop);
    runTweens(now ?? performance.now());
    if (controls.enabled) controls.update();
    map.update(app.tilt, camera, controls.target);
    renderer.render(scene, camera);
    updatePlateHover();
    overlay.pinsAt(app.shown);
    if (app.graph) overlay.labels(app.graph);
  })();

  const initial = fromHash();
  if (initial.length) goTo(initial);
}

start().catch(err => {
  console.error(err);
  status.hidden = false;
  status.classList.add('error');
  status.textContent = `Die Daten konnten nicht geladen werden: ${err.message}`;
});
