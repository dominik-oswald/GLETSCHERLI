// Entry point and app flow.
//   map      01_overview: static top view, glaciers can be hovered and selected
//   opening  the map tilts back into a baseplate, camera moves to the glacier
//   detail   02_glacier_selected: the graph grows from the pin; dragging adds depth
//   closing  back to the map
import { TIMING, HOVER_PX, DOT_MIN, DOT_K } from './config.js';
import { C, reducedMotion } from './tokens.js';
import { loadData } from './data.js';
import { createMap } from './map.js';
import { createGraph } from './graph.js';
import { createCamera } from './camera.js';
import { createOverlay } from './overlay.js';

const $ = id => document.getElementById(id);
const nf = new Intl.NumberFormat('de-CH', { maximumFractionDigits: 0 });
const stage = $('stage'), status = $('status');

// ---------- Tweens (driven by the render loop) ----------
const tweens = new Set();
const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
function tween(ms, step, done) {
  const tw = { start: performance.now(), ms: reducedMotion ? 0 : ms, step, done };
  tweens.add(tw);
  return tw;
}
function runTweens(now) {
  tweens.forEach(tw => {
    const t = tw.ms ? Math.min(1, (now - tw.start) / tw.ms) : 1;
    tw.step(ease(t), t);
    if (t >= 1) { tweens.delete(tw); tw.done?.(); }
  });
}

async function start() {
  const model = await loadData();
  status.hidden = true;
  $('nWith').textContent = model.withLength.length;

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(C.bg);
  stage.appendChild(renderer.domElement);
  const scene = new THREE.Scene();

  const rig = createCamera(renderer, model.plate);
  const { camera, controls } = rig;
  const map = createMap(scene, model);
  const overlay = createOverlay(stage, camera);

  const app = { view: 'map', tilt: 0, selected: null, graph: null, depth: 0, hover: null, ring: null, next: null };
  const setView = v => { app.view = v; document.body.dataset.view = v === 'opening' || v === 'detail' ? 'detail' : 'map'; };

  // ---------- Layout ----------
  // On narrow screens the detail panel spans the bottom; the camera frames the
  // graph in the space above it.
  const panel = document.querySelector('.panel');
  const reservedBottom = () => (panel.offsetWidth > stage.clientWidth * 0.6 ? panel.offsetHeight + 28 : 0);

  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    renderer.setSize(w, h, false); rig.resize(w, h);
    if (app.view === 'map') rig.set(rig.mapView());
    if (app.view === 'detail') {   // keep the user's angle, refit distance and shift
      const to = rig.detailView(app.selected, reservedBottom());
      rig.set({ ...rig.current(), radius: to.radius, shift: to.shift });
      rig.enableOrbit(true);
    }
  }
  new ResizeObserver(resize).observe(stage);
  resize();
  setView('map');

  // ---------- Open / close ----------
  function fillPanel(g) {
    $('dName').textContent = g.name;
    $('dSpan').textContent = `${g.firstYear} bis ${g.lastYear}`;
    $('dChange').textContent = `${g.change < 0 ? '−' : '+'}${nf.format(Math.abs(g.change))} m`;
  }

  function open(g) {
    if (app.view !== 'map') { app.next = g; close(); return; }
    setView('opening');
    app.selected = g; app.hover = null; overlay.tipOff();
    map.select(g); fillPanel(g);
    history.replaceState(null, '', '#' + encodeURIComponent(g.id));
    app.graph = createGraph(scene, g);
    app.graph.grow(0); app.depth = 0; app.graph.depth(0);
    const from = rig.mapView(), to = rig.detailView(g, reservedBottom());
    tween(TIMING.tilt, e => { rig.set(rig.mix(from, to, e)); app.tilt = e; }, () => {
      setView('detail');
      rig.enableOrbit(true);
      tween(TIMING.grow, (e, t) => app.graph?.grow(1 - Math.pow(1 - t, 3)));
    });
  }

  function close() {
    if (app.view !== 'detail') return;
    setView('closing');
    rig.enableOrbit(false);
    app.graph.highlight(null); overlay.tipOff();
    const graph = app.graph;
    tween(TIMING.close * 0.35, e => graph.grow(1 - e));
    const from = rig.current(), to = rig.mapView();
    tween(TIMING.close, e => { rig.set(rig.mix(from, to, e)); app.tilt = 1 - e; }, () => {
      graph.dispose(); app.graph = null; app.selected = null;
      map.select(null);
      history.replaceState(null, '', location.pathname + location.search);
      setView('map');
      if (app.next) { const n = app.next; app.next = null; open(n); }
    });
  }

  // First drag in the detail view: the third axis (depth) appears.
  // ('start' fires on any press, so wait until the camera actually moves.)
  let dragging = false;
  controls.addEventListener('start', () => { dragging = true; });
  controls.addEventListener('end', () => { dragging = false; });
  controls.addEventListener('change', () => {
    if (!dragging || app.view !== 'detail' || app.depth > 0) return;
    app.depth = 0.0001;
    tween(TIMING.depth, e => { app.depth = e; app.graph?.depth(e); });
  });

  // ---------- Pointer ----------
  const screenOf = g => overlay.project(new THREE.Vector3(g.x, 0, g.z));
  function nearest(x, y, radius) {
    let best = null, bestD = Infinity;
    const pxPerUnit = stage.clientWidth / (2 * Math.tan(camera.fov * Math.PI / 360) * camera.aspect * camera.position.y);
    model.glaciers.forEach(g => {
      const s = screenOf(g); if (!s) return;
      const r = radius + (DOT_MIN + Math.sqrt(g.area) * DOT_K) * pxPerUnit;
      // selectable glaciers win ties: measure them as slightly closer
      const d = Math.hypot(s.x - x, s.y - y) - (g.selectable ? 4 : 0);
      if (d < r && d < bestD) { best = g; bestD = d; }
    });
    return best;
  }
  const hoverText = g => g.selectable
    ? `<b>${g.name}</b><span>Messreihe ${g.firstYear} bis ${g.lastYear}</span>`
    : `<b>${g.name}</b><span>keine Längenmessung</span>`;

  function setHover(g) {
    app.hover = g;
    if (!g) { overlay.tipOff(); return; }
    const s = screenOf(g);
    overlay.cursorAt(s.x, s.y, g.selectable);
    overlay.tipAt(hoverText(g), s.x, s.y);
  }

  const pointer = { x: 0, y: 0, downX: 0, downY: 0, type: 'mouse' };
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();

  stage.addEventListener('pointermove', e => {
    pointer.x = e.clientX; pointer.y = e.clientY; pointer.type = e.pointerType;
    if (app.view === 'map') {
      const g = nearest(e.clientX, e.clientY, e.pointerType === 'touch' ? 24 : HOVER_PX);
      setHover(g);
      if (!g) overlay.cursorAt(e.clientX, e.clientY, false);
      return;
    }
    overlay.cursorAt(e.clientX, e.clientY, !!app.ring);
  });
  stage.addEventListener('pointerleave', () => { overlay.cursorOff(); overlay.tipOff(); if (app.view === 'map') app.hover = null; });
  stage.addEventListener('pointerdown', e => { pointer.downX = e.clientX; pointer.downY = e.clientY; });
  stage.addEventListener('pointerup', e => {
    if (Math.hypot(e.clientX - pointer.downX, e.clientY - pointer.downY) > 5) return;   // a drag, not a click
    if (app.view !== 'map') return;
    const g = nearest(e.clientX, e.clientY, e.pointerType === 'touch' ? 24 : HOVER_PX);
    if (g?.selectable) { overlay.cursorOff(); open(g); }
  });

  // Ring hover in the detail view (checked every frame, the camera may move)
  function updateRingHover() {
    if (app.view !== 'detail' || !app.graph || pointer.type === 'touch') return;
    ndc.set(pointer.x / stage.clientWidth * 2 - 1, -(pointer.y / stage.clientHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const R = app.graph.pick(ray, camera);
    app.ring = R; app.graph.highlight(R);
    if (R) overlay.tipAt(app.graph.describe(R), pointer.x, pointer.y); else overlay.tipOff();
  }

  // ---------- Keyboard ----------
  // Map: arrows move between selectable glaciers, Enter opens. Everywhere: Escape goes back.
  stage.addEventListener('keydown', e => {
    if (e.key === 'Escape') { close(); return; }
    if (app.view !== 'map') return;
    const dirs = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (dirs[e.key]) {
      e.preventDefault();
      const [dx, dy] = dirs[e.key];
      const from = app.hover ? screenOf(app.hover) : { x: stage.clientWidth / 2, y: stage.clientHeight / 2 };
      let best = null, bestScore = Infinity;
      model.withLength.forEach(g => {
        if (g === app.hover) return;
        const s = screenOf(g), vx = s.x - from.x, vy = s.y - from.y;
        const along = vx * dx + vy * dy; if (along <= 0) return;
        const score = along + 2.5 * Math.abs(vx * dy - vy * dx);   // prefer straight ahead
        if (score < bestScore) { best = g; bestScore = score; }
      });
      if (best) setHover(best);
    } else if (e.key === 'Enter' && app.hover?.selectable) {
      overlay.cursorOff(); open(app.hover);
    }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && document.activeElement !== stage) close(); });
  $('bBack').addEventListener('click', close);

  // ---------- URL: #<glacier_id> opens that glacier ----------
  const fromHash = () => model.withLength.find(g => g.id === decodeURIComponent(location.hash.slice(1)));
  window.addEventListener('hashchange', () => { const g = fromHash(); if (g && g !== app.selected) open(g); else if (!g) close(); });

  // ---------- Render loop ----------
  (function loop(now) {
    requestAnimationFrame(loop);
    runTweens(now ?? performance.now());
    if (controls.enabled) controls.update();
    map.update(app.tilt, camera, controls.target);
    renderer.render(scene, camera);
    updateRingHover();
    overlay.pinAt(app.selected && new THREE.Vector3(app.selected.x, 0, app.selected.z));
    if (app.graph) overlay.labels(app.graph.labels);
  })();

  const initial = fromHash();
  if (initial) open(initial);
}

start().catch(err => {
  console.error(err);
  status.hidden = false;
  status.classList.add('error');
  status.textContent = `Die Daten konnten nicht geladen werden: ${err.message}`;
});
