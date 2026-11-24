// Buttons and sliders. Every handler updates `state`, then refreshes the scene.
import { GAP } from './config.js';
import { state } from './state.js';
import { applyVisibility } from './scene.js';
import { goToView } from './camera.js';

const $ = id => document.getElementById(id);
const press = (el, on) => el.setAttribute('aria-pressed', on);

/** rebuild(): rebuilds the marks after any change that affects them. */
export function initUI(world, rebuild) {
  const { glaciers, controls } = world;

  // ---------- View mode: Graph / Nebeneinander / Onion / Einzeln ----------
  const bGraph = $('bGraph'), bSide = $('bSide'), bOnion = $('bOnion'), bSingle = $('bSingle'), pick = $('pick');
  const bSkin = $('bSkin'), bSpin = $('bSpin'), bView = $('bView');

  function setMode(m) {
    state.mode = m;
    press(bGraph, m === 'graph'); press(bSide, m === 'side');
    press(bOnion, m === 'onion'); press(bSingle, m === 'single');
    pick.hidden = m !== 'single';
    // Single mode: only the chosen glacier, centred, with full rings
    glaciers.forEach((g, i) => {
      g.targetX = m === 'side' ? g.side * GAP : 0;
      g.group.visible = m !== 'single' || i === state.single;
    });
    pick.querySelectorAll('button').forEach(b => press(b, +b.dataset.i === state.single));
    applyVisibility(world);
    rebuild();
    if (state.sideView) goToView(world);
  }
  bGraph.onclick = () => setMode('graph');
  bSide.onclick = () => setMode('side');
  bOnion.onclick = () => setMode('onion');
  bSingle.onclick = () => setMode('single');
  pick.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (b) { state.single = +b.dataset.i; setMode('single'); }
  });

  // ---------- Hull, auto-rotate, side view ----------
  bSkin.onclick = () => { state.skinOn = !state.skinOn; press(bSkin, state.skinOn); applyVisibility(world); };

  bSpin.onclick = () => {
    controls.autoRotate = !controls.autoRotate; press(bSpin, controls.autoRotate);
    if (controls.autoRotate && state.sideView) { state.sideView = false; press(bView, false); goToView(world); }
  };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { controls.autoRotate = false; press(bSpin, false); }

  bView.onclick = () => {
    state.sideView = !state.sideView; press(bView, state.sideView);
    if (state.sideView) { controls.autoRotate = false; press(bSpin, false); }
    goToView(world);
  };

  // ---------- Mark style: Ringe / Punkte / Spirale ----------
  const bRing = $('bRing'), bDots = $('bDots'), bSpiral = $('bSpiral');
  function setStyle(st) {
    state.style = st;
    press(bRing, st === 'ring'); press(bDots, st === 'dots'); press(bSpiral, st === 'spiral');
    $('lDots').hidden = st !== 'dots';
    $('lLines').hidden = $('lTwist').hidden = st !== 'spiral';
    rebuild();
  }
  bRing.onclick = () => setStyle('ring');
  bDots.onclick = () => setStyle('dots');
  bSpiral.onclick = () => setStyle('spiral');

  // ---------- Sliders ----------
  const rThick = $('rThick'), rDots = $('rDots'), rLines = $('rLines'), rTwist = $('rTwist');
  rThick.oninput = () => { state.thick = rThick.value / 100; $('oThick').textContent = rThick.value; rebuild(); };
  rDots.oninput = () => { state.dots = +rDots.value; $('oDots').textContent = rDots.value; rebuild(); };
  rLines.oninput = () => { state.lines = +rLines.value; $('oLines').textContent = rLines.value; rebuild(); };
  rTwist.oninput = () => { state.twist = +rTwist.value; $('oTwist').textContent = (+rTwist.value).toFixed(2); rebuild(); };

  // ---------- Colour or sketch ----------
  const bColor = $('bColor'), bSketch = $('bSketch');
  function setSketch(on) {
    state.sketch = on;
    press(bColor, !on); press(bSketch, on);
    applyVisibility(world); rebuild();
  }
  bColor.onclick = () => setSketch(false);
  bSketch.onclick = () => setSketch(true);

  return { setMode };
}
