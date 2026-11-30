// Entry point and app flow.
//   map     01_overview: static top view, glaciers can be hovered and selected
//   detail  02_glacier_selected: one glacier, or several compared, grow from the
//           tilted map; dragging adds depth (volume). Clicking another glacier
//           shows it alone, or adds it to the comparison when compare mode is on
//   moving  any transition between the two (input is ignored meanwhile)
import { TIMING, HOVER_PX, GRAPH, MAX_COMPARE } from './config.js';
import { C, reducedMotion, onTheme, setTheme, theme } from './tokens.js';
import { loadData } from './data.js';
import { createMap } from './map.js';
import { createTerrain } from './terrain.js';
import { createGraph, fmtM, fmtVol } from './graph.js';
import { createCamera, rowSpacing } from './camera.js';
import { createOverlay } from './overlay.js';
import { loadSizes, createAdmin } from './admin.js';
import { createDossier } from './dossier.js';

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
  // Light for the graph's solid blocks (the map uses unlit materials): soft fill
  // plus one light from the upper left front, so top, front and side faces differ.
  scene.add(new THREE.AmbientLight(0xffffff, 0.62));
  const sun = new THREE.DirectionalLight(0xffffff, 0.5); sun.position.set(-4, 8, 6); scene.add(sun);

  const rig = createCamera(renderer, model.plate);
  const { camera, controls } = rig;
  let map = createMap(scene, model);
  const overlay = createOverlay(stage, camera);

  const app = { view: 'map', tilt: 0, shown: [], graph: null, layout: null, depth: 0, hover: null, plate: null,
    relief: false, lift: 0 };   // relief: 3D button on; lift: 0..1 how far the relief is raised (only on the map)
  let terrain = null;
  const homeView = () => (app.relief ? rig.reliefView() : rig.mapView());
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
    if (app.view === 'map') { rig.set(homeView()); if (app.relief) rig.enableOrbit(true, true); }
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
    $('dScale').textContent = list.length > 2 ? 'Alle im gleichen Massstab.' : 'Beide im gleichen Massstab.';
  }

  // ---------- Graph ----------
  // One glacier: on its own point. Two: on the point between them, the middle
  // axis splits them (the left one, as the camera sees it, on the left). Three or
  // more: in a row between them, left to right as on the map, each on its axis.
  function layoutFor(list, view) {
    const az = view.azimuth;
    if (list.length === 1) return { at: { x: list[0].x, z: list[0].z }, items: [{ g: list[0], side: 0, ox: 0 }], az };
    const rx = Math.cos(az), rz = -Math.sin(az);   // camera right on the ground
    const sorted = list.slice().sort((a, b) => (a.x * rx + a.z * rz) - (b.x * rx + b.z * rz));
    const at = { x: d3.mean(list, g => g.x), z: d3.mean(list, g => g.z) };
    if (list.length === 2) return { at, items: [{ g: sorted[0], side: -1, ox: 0 }, { g: sorted[1], side: 1, ox: 0 }], az };
    const S = rowSpacing();
    return { at, items: sorted.map((g, i) => ({ g, side: 0, ox: (i - (sorted.length - 1) / 2) * S })), az };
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
    dossier.close();
    const from = app.view === 'map' && !app.relief ? rig.mapView() : rig.current();
    const fromTilt = app.tilt, fromLift = app.lift;
    setView('moving');
    rig.enableOrbit(false);
    app.graph?.highlight(null); app.plate = null; setHover(null);
    dropGraph(app.graph); app.graph = null;
    app.shown = list; map.select(list);
    history.replaceState(null, '', location.pathname + location.search + (list.length ? '#' + list.map(g => encodeURIComponent(g.id)).join('+') : ''));

    if (!list.length) {   // back to the map
      setPanels(false);
      const to = homeView();
      tween(TIMING.close, e => { rig.set(rig.mix(from, to, e)); app.tilt = fromTilt * (1 - e); app.lift = app.relief ? e : 0; }, () => {
        setView('map');
        if (app.relief) rig.enableOrbit(true, true);
      });
      return;
    }
    fillPanel(list); setPanels(true);
    const to = rig.detailView(list, reserve());
    tween(fromTilt < 1 ? TIMING.tilt : TIMING.close, e => { rig.set(rig.mix(from, to, e)); app.tilt = fromTilt + (1 - fromTilt) * e; app.lift = fromLift * (1 - e); }, () => {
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
  let buttonDown = false;
  stage.addEventListener('pointerdown', () => { buttonDown = true; });
  window.addEventListener('pointerup', () => { buttonDown = false; });
  window.addEventListener('pointercancel', () => { buttonDown = false; });
  controls.addEventListener('change', () => {
    if (!buttonDown || app.view !== 'detail' || app.depth > 0) return;
    app.depth = 0.0001;
    const graph = app.graph;
    tween(TIMING.depth, e => { app.depth = e; graph?.depth(e); });
  });

  // ---------- Compare mode (button on the left) ----------
  // On: each click adds a glacier (or removes a shown one), up to MAX_COMPARE;
  // the oldest drops out when one more is added. Off: a click shows only that glacier.
  const bCompare = $('bCompare'), hint = $('compareHint');
  $('maxCompare').textContent = MAX_COMPARE;
  function setCompare(on) {
    app.compare = on;
    bCompare.setAttribute('aria-pressed', on);
    hint.hidden = !on;
  }
  bCompare.addEventListener('click', () => setCompare(!app.compare));
  setCompare(false);

  function choose(g) {
    if (!g?.selectable || app.view === 'moving') return;
    const shown = app.shown;
    if (!app.compare) { if (!(shown.length === 1 && shown[0] === g)) goTo([g]); return; }
    if (shown.includes(g)) { if (shown.length > 1) goTo(shown.filter(s => s !== g)); return; }
    goTo([...shown, g].slice(-MAX_COMPARE));
  }

  // ---------- 3D view (button top right) ----------
  // On the map: the grey swisstopo relief rises, the camera tilts to an angle and
  // can be turned, zoomed and panned. With a glacier open the relief lies flat as
  // the baseplate under the graphs, and rises again on the way back to the map.
  const b3d = $('b3d'), credit3d = $('credit3d');
  function sync3dButton() {
    b3d.setAttribute('aria-pressed', app.relief);
    b3d.setAttribute('aria-label', app.relief ? '3D-Ansicht ausschalten' : '3D-Ansicht mit Relief einschalten');
  }
  async function toggle3d() {
    if (app.view === 'moving' || b3d.disabled) return;
    if (!terrain) {
      b3d.disabled = true; b3d.textContent = '3D lädt …';
      try {
        terrain = await createTerrain(scene, model, renderer);
        map.setGround(g => terrain.heightAt(g.x, g.z));
      } catch (err) {
        console.error(err);
        status.hidden = false; status.classList.add('error');
        status.textContent = `Das Relief konnte nicht geladen werden: ${err.message}`;
        setTimeout(() => { status.hidden = true; }, 5000);
        return;
      } finally { b3d.disabled = false; b3d.textContent = '3D'; }
    }
    app.relief = !app.relief;
    sync3dButton();
    credit3d.hidden = !app.relief;
    if (app.view !== 'map') return;   // a glacier is open: only the baseplate changes
    const from = rig.current(), to = homeView(), on = app.relief;
    setView('moving'); rig.enableOrbit(false); setHover(null); overlay.tipOff();
    tween(TIMING.tilt, e => { rig.set(rig.mix(from, to, e)); app.lift = on ? e : 1 - e; }, () => {
      setView('map');
      if (on) rig.enableOrbit(true, true);
    });
  }
  b3d.addEventListener('click', toggle3d);
  sync3dButton();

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
    if (!g.selectable) {
      const other = [g.has.mass && 'Massenbilanz', g.volume && 'Volumenänderung'].filter(Boolean);
      return `<b>${g.name}</b><span>keine Längenmessung${other.length ? ', aber ' + other.join(' und ') : ''}</span>`;
    }
    const span = `<span>Längenmessung ${g.firstYear} bis ${g.lastYear}</span>`;
    if (app.shown.includes(g)) return `<b>${g.name}</b>${span}<span>${app.compare && app.shown.length > 1 ? 'Klicken: aus dem Vergleich nehmen' : 'ausgewählt'}</span>`;
    if (app.compare && app.shown.length) return `<b>${g.name}</b>${span}<span>Klicken: zum Vergleich hinzufügen</span>`;
    return `<b>${g.name}</b>${span}`;
  }
  const clickable = g => g && g.selectable && (!app.shown.includes(g) || (app.compare && app.shown.length > 1));
  function setHover(g) {
    app.hover = g;
    map.hover(clickable(g) && !app.shown.includes(g) ? g : null);
  }

  const pointer = { x: -1, y: -1, downX: 0, downY: 0, type: 'mouse', inside: false };
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const radiusFor = type => (type === 'touch' ? 26 : HOVER_PX);

  stage.addEventListener('pointermove', e => {
    Object.assign(pointer, { x: e.clientX, y: e.clientY, type: e.pointerType, inside: true });
    overlay.cursorAt(e.clientX, e.clientY, false);
    if (app.view === 'moving') { setHover(null); overlay.tipOff(); return; }
    const g = nearest(e.clientX, e.clientY, radiusFor(e.pointerType));
    setHover(g);
    if (g) overlay.tipAt(hoverText(g), e.clientX, e.clientY);
    else if (!app.plate) overlay.tipOff();
    overlay.cursorAt(e.clientX, e.clientY, clickable(g) || !!app.plate);
  });
  stage.addEventListener('pointerleave', () => { pointer.inside = false; overlay.cursorOff(); overlay.tipOff(); setHover(null); });
  stage.addEventListener('pointerdown', e => { pointer.downX = e.clientX; pointer.downY = e.clientY; });
  stage.addEventListener('pointerup', e => {
    if (Math.hypot(e.clientX - pointer.downX, e.clientY - pointer.downY) > 5) return;   // a drag, not a click
    const g = nearest(e.clientX, e.clientY, radiusFor(e.pointerType));
    if (g) { choose(g); return; }
    // a block of the graph: open the window with all data of that glacier
    if (app.view !== 'detail' || !app.graph) return;
    const hit = app.plate || pickAt(e.clientX, e.clientY);
    if (hit) openDossier(hit);
  });

  // ---------- Glacier window (all data of the clicked block's glacier) ----------
  const dossier = createDossier();
  function pickAt(x, y) {
    ndc.set(x / stage.clientWidth * 2 - 1, -(y / stage.clientHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return app.graph.pick(ray, camera);
  }
  function openDossier({ part, B }) {
    app.graph.highlight(null); app.plate = null;
    pointer.inside = false; overlay.cursorOff(); overlay.tipOff();
    dossier.open(part.g, B.year, () => stage.focus({ preventScroll: true }));
  }

  // Block hover in the detail view (checked every frame, the camera may move)
  function updatePlateHover() {
    if (!app.graph || app.view !== 'detail' || !pointer.inside || pointer.type === 'touch' || app.hover) {
      if (app.plate) { app.graph?.highlight(null); app.plate = null; if (!app.hover) overlay.tipOff(); }
      return;
    }
    ndc.set(pointer.x / stage.clientWidth * 2 - 1, -(pointer.y / stage.clientHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = app.graph.pick(ray, camera);
    app.graph.highlight(hit);
    app.plate = hit;
    if (hit) overlay.tipAt(app.graph.describe(hit) + '<span class="tip-hint">Klicken: alle Daten</span>', pointer.x, pointer.y); else overlay.tipOff();
  }

  // ---------- Keyboard ----------
  // Map: arrows move between selectable glaciers, Enter opens (or adds, in compare mode). Escape goes back.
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
    } else if (e.key === 'Enter') {
      choose(app.hover);
    }
  });
  // Escape closes the glacier window first (the dialog handles that itself), then goes back to the map
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && app.view === 'detail' && !dossier.isOpen) goTo([]); });
  $('bBack').addEventListener('click', () => goTo([]));

  // ---------- URL: #<id>, #<id>+<id>, … (several turn compare mode on) ----------
  const fromHash = () => decodeURIComponent(location.hash.slice(1)).split('+')
    .map(id => model.selectable.find(g => g.id === id)).filter(Boolean).slice(0, MAX_COMPARE);
  window.addEventListener('hashchange', () => {
    const list = fromHash();
    if (list.length > 1) setCompare(true);
    if (list.map(g => g.id).join('+') !== app.shown.map(g => g.id).join('+')) goTo(list);
  });

  // ---------- Admin: rebuild after size changes ----------
  createAdmin({
    map() {
      map.dispose(); map = createMap(scene, model); map.select(app.shown);
      if (terrain) map.setGround(g => terrain.heightAt(g.x, g.z));
    },
    graph() {
      if (app.view !== 'detail' || !app.graph) return;
      app.graph.dispose();
      app.layout = layoutFor(app.shown, { azimuth: app.layout.az });   // row spacing follows the width
      app.graph = buildGraph(app.shown, app.layout);
      app.graph.grow(1); app.graph.depth(app.depth);
      resize();
    },
  });

  // ---------- Render loop ----------
  (function loop(now) {
    requestAnimationFrame(loop);
    runTweens(now ?? performance.now());
    if (controls.enabled) {
      if (controls.enablePan) {   // 3D view: keep the pivot on the map
        const { w, d } = model.plate, t = controls.target;
        t.x = Math.max(-w / 2, Math.min(w / 2, t.x)); t.z = Math.max(-d / 2, Math.min(d / 2, t.z));
      }
      controls.update();
    }
    const reliefOn = !!terrain && (app.relief || app.lift > 0);
    terrain?.setLift(app.lift, reliefOn);
    map.showPlate(!reliefOn);
    // standing triangles on the relief, lying flat on the 2D map
    map.update(Math.max(app.tilt, app.lift), camera, controls.target, app.lift);
    renderer.render(scene, camera);
    updatePlateHover();
    overlay.pinsAt(app.shown);
    if (app.graph) overlay.labels(app.graph);
  })();

  if (new URLSearchParams(location.search).has('3d')) toggle3d();   // ?3d opens in the 3D view
  const initial = fromHash();
  if (initial.length > 1) setCompare(true);
  if (initial.length) goTo(initial);
}

start().catch(err => {
  console.error(err);
  status.hidden = false;
  status.classList.add('error');
  status.textContent = `Die Daten konnten nicht geladen werden: ${err.message}`;
});
