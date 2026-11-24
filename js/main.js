// Entry point and app flow.
//   map     01_overview: static top view, glaciers can be hovered and selected
//   detail  02_glacier_selected: one glacier, or two compared, grow from the
//           tilted map; dragging adds depth (volume); clicking another glacier
//           opens a popup: compare, or show it alone
//   moving  any transition between the two (input is ignored meanwhile)
import { TIMING, HOVER_PX, GRAPH } from './config.js';
import { C, reducedMotion, onTheme, setTheme, theme } from './tokens.js';
import { loadData } from './data.js';
import { createMap } from './map.js';
import { createGraph, fmtM, fmtVol } from './graph.js';
import { createCamera } from './camera.js';
import { createOverlay } from './overlay.js';

const $ = id => document.getElementById(id);
const stage = $('stage'), status = $('status');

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
  const map = createMap(scene, model);
  const overlay = createOverlay(stage, camera);

  const app = { view: 'map', tilt: 0, shown: [], graphs: [], depth: 0, hover: null, plate: null };
  const setView = v => { app.view = v; };
  const setPanels = on => { document.body.dataset.view = on ? 'detail' : 'map'; };

  // ---------- Layout ----------
  // The camera frames the graphs in the space the detail panel leaves free:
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

  // ---------- Graphs ----------
  function buildGraphs(list, view) {
    const kR = GRAPH.width / Math.max(...list.map(g => g.range));
    const maxV = Math.max(...list.map(g => g.vRange || 0));
    const kV = maxV > 0 ? GRAPH.depth / maxV : 0;
    // year ticks only once, beside the graph on the right
    const rightX = Math.cos(view.azimuth), rightZ = -Math.sin(view.azimuth);
    const score = g => g.x * rightX + g.z * rightZ;
    const tickOn = list.reduce((a, b) => (score(b) > score(a) ? b : a));
    return list.map(g => createGraph(scene, g, { az: view.azimuth, kR, kV, ticks: g === tickOn }));
  }
  function dropGraphs(graphs) {
    if (!graphs.length) return;
    graphs.forEach(gr => gr.labels.forEach(l => l.el.classList.remove('on')));
    tween(TIMING.shrink, e => graphs.forEach(gr => gr.grow(1 - e)), () => graphs.forEach(gr => gr.dispose()));
  }

  // Go to a set of glaciers ([] = the map). Handles every transition.
  function goTo(list) {
    if (app.view === 'moving') return;
    closePopup();
    const from = app.view === 'map' ? rig.mapView() : rig.current();
    const fromTilt = app.tilt;
    setView('moving');
    rig.enableOrbit(false);
    app.graphs.forEach(gr => gr.highlight(null)); app.plate = null; app.hover = null; overlay.tipOff();
    dropGraphs(app.graphs); app.graphs = [];
    app.shown = list; map.select(list);
    history.replaceState(null, '', list.length ? '#' + list.map(g => encodeURIComponent(g.id)).join('+') : location.pathname + location.search);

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
      app.graphs = buildGraphs(list, to);
      app.graphs.forEach(gr => { gr.grow(0); gr.depth(0); });
      const graphs = app.graphs;
      tween(TIMING.grow, (e, t) => graphs.forEach(gr => gr.grow(1 - Math.pow(1 - t, 3))));
    });
  }

  // First drag in the detail view: the third axis (depth = volume) appears.
  // ('start' fires on any press, so wait until the camera actually moves.)
  let dragging = false;
  controls.addEventListener('start', () => { dragging = true; closePopup(); });
  controls.addEventListener('end', () => { dragging = false; });
  controls.addEventListener('change', () => {
    if (!dragging || app.view !== 'detail' || app.depth > 0) return;
    app.depth = 0.0001;
    const graphs = app.graphs;
    tween(TIMING.depth, e => { app.depth = e; graphs.forEach(gr => gr.depth(e)); });
  });

  // ---------- Popup: compare or show alone ----------
  const popup = $('popup');
  function openPopup(g, x, y) {
    $('pTitle').textContent = g.name;
    const actions = [];
    app.shown.forEach(s => actions.push([`Mit ${s.name} vergleichen`, 'primary', () => goTo([s, g])]));
    actions.push([`Nur ${g.name} ansehen`, '', () => goTo([g])]);
    actions.push(['Abbrechen', 'quiet', closePopup]);
    $('pActions').replaceChildren(...actions.map(([text, cls, fn]) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'btn ' + cls; b.textContent = text; b.onclick = fn;
      return b;
    }));
    popup.hidden = false;
    const w = popup.offsetWidth, h = popup.offsetHeight;
    popup.style.transform = `translate(${Math.min(x + 16, stage.clientWidth - w - 16)}px, ${Math.max(16, Math.min(y + 16, stage.clientHeight - h - 16))}px)`;
    popup.querySelector('button').focus();
    overlay.tipOff();
  }
  function closePopup() { if (!popup.hidden) { popup.hidden = true; } }
  const popupOpen = () => !popup.hidden;

  // ---------- Pointer ----------
  const ground = g => overlay.project(new THREE.Vector3(g.x, 0, g.z));
  function nearest(x, y, radius) {
    let best = null, bestD = Infinity;
    model.glaciers.forEach(g => {
      const s = ground(g); if (!s) return;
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
    if (!g) { overlay.tipOff(); return; }
    const s = ground(g);
    overlay.cursorAt(s.x, s.y, g.selectable && !app.shown.includes(g));
    overlay.tipAt(hoverText(g), s.x, s.y);
  }

  const pointer = { x: -1, y: -1, downX: 0, downY: 0, type: 'mouse', inside: false };
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const radiusFor = type => (type === 'touch' ? 24 : HOVER_PX);

  stage.addEventListener('pointermove', e => {
    Object.assign(pointer, { x: e.clientX, y: e.clientY, type: e.pointerType, inside: true });
    if (app.view === 'moving' || popupOpen()) { overlay.cursorAt(e.clientX, e.clientY, false); return; }
    const g = nearest(e.clientX, e.clientY, radiusFor(e.pointerType));
    setHover(g);
    if (!g) overlay.cursorAt(e.clientX, e.clientY, !!app.plate);
  });
  stage.addEventListener('pointerleave', () => { pointer.inside = false; overlay.cursorOff(); overlay.tipOff(); app.hover = null; });
  stage.addEventListener('pointerdown', e => { pointer.downX = e.clientX; pointer.downY = e.clientY; });
  stage.addEventListener('pointerup', e => {
    if (Math.hypot(e.clientX - pointer.downX, e.clientY - pointer.downY) > 5) return;   // a drag, not a click
    if (popupOpen()) { closePopup(); return; }
    if (app.view === 'moving') return;
    const g = nearest(e.clientX, e.clientY, radiusFor(e.pointerType));
    if (!g?.selectable || app.shown.includes(g)) return;
    if (app.view === 'map') goTo([g]);
    else { const s = ground(g); openPopup(g, s.x, s.y); }
  });

  // Plate hover in the detail view (checked every frame, the camera may move)
  function updatePlateHover() {
    if (app.view !== 'detail' || !pointer.inside || pointer.type === 'touch' || app.hover || popupOpen()) {
      if (app.plate) { app.plate.graph.highlight(null); app.plate = null; if (!app.hover) overlay.tipOff(); }
      return;
    }
    ndc.set(pointer.x / stage.clientWidth * 2 - 1, -(pointer.y / stage.clientHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    let hit = null;
    for (const gr of app.graphs) { const P = gr.pick(ray, camera); if (P) { hit = { graph: gr, P }; break; } }
    if (app.plate && (!hit || hit.P !== app.plate.P)) app.plate.graph.highlight(null);
    app.plate = hit;
    if (hit) { hit.graph.highlight(hit.P); overlay.tipAt(hit.graph.describe(hit.P), pointer.x, pointer.y); }
    else overlay.tipOff();
  }

  // ---------- Keyboard ----------
  // Map: arrows move between selectable glaciers, Enter opens. Escape closes the popup, then goes back.
  stage.addEventListener('keydown', e => {
    if (app.view !== 'map') return;
    const dirs = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (dirs[e.key]) {
      e.preventDefault();
      const [dx, dy] = dirs[e.key];
      const from = app.hover ? ground(app.hover) : { x: stage.clientWidth / 2, y: stage.clientHeight / 2 };
      let best = null, bestScore = Infinity;
      model.selectable.forEach(g => {
        if (g === app.hover) return;
        const s = ground(g), vx = s.x - from.x, vy = s.y - from.y;
        const along = vx * dx + vy * dy; if (along <= 0) return;
        const score = along + 2.5 * Math.abs(vx * dy - vy * dx);   // prefer straight ahead
        if (score < bestScore) { best = g; bestScore = score; }
      });
      if (best) setHover(best);
    } else if (e.key === 'Enter' && app.hover?.selectable) {
      overlay.cursorOff(); goTo([app.hover]);
    }
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (popupOpen()) { closePopup(); stage.focus(); } else if (app.view === 'detail') goTo([]);
  });
  document.addEventListener('pointerdown', e => { if (popupOpen() && !popup.contains(e.target) && !stage.contains(e.target)) closePopup(); });
  $('bBack').addEventListener('click', () => goTo([]));

  // ---------- URL: #<id> or #<id>+<id> ----------
  const fromHash = () => decodeURIComponent(location.hash.slice(1)).split('+')
    .map(id => model.selectable.find(g => g.id === id)).filter(Boolean).slice(0, 2);
  window.addEventListener('hashchange', () => {
    const list = fromHash();
    if (list.map(g => g.id).join('+') !== app.shown.map(g => g.id).join('+')) goTo(list);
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
    app.graphs.forEach(gr => overlay.labels(gr));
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
