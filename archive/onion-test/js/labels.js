// HTML labels (glacier names, years) placed over the 3D scene every frame.
import { H, RMAX, LABEL_YEARS } from './config.js';
import { state } from './state.js';

export function createLabels(world) {
  const { glaciers, model } = world;
  const { Y0, Y1, hY } = model;
  const labels = [];

  function addLabel(text, cls, getPos, owner) {
    const el = document.createElement('div');
    el.className = 'lbl ' + cls; el.textContent = text;
    document.body.appendChild(el);
    labels.push({ el, getPos, owner });
  }

  // Glacier names above each stack (labels[0] is the first glacier)
  glaciers.forEach(g => addLabel(g.name, 'name ' + g.cssClass, () =>
    new THREE.Vector3(state.mode === 'graph' ? g.side * (RMAX * 0.6) : g.group.position.x, H / 2 + 0.9, 0), g));

  // Year labels: beside the stack, or between the two stacks
  LABEL_YEARS.filter(y => y >= Y0 && y <= Y1).forEach(y =>
    addLabel(String(y), '', () => state.mode === 'graph' || state.mode === 'single'
      ? new THREE.Vector3(RMAX + 1.3, hY(y), 0)
      : new THREE.Vector3((glaciers[0].group.position.x + glaciers[1].group.position.x) / 2, hY(y), 0)));

  return labels;
}

const v = new THREE.Vector3();
export function updateLabels(world, labels) {
  const { stage, camera } = world;
  const w = stage.clientWidth, h = stage.clientHeight;
  labels.forEach(l => {
    v.copy(l.getPos()).project(camera);
    l.el.style.left = ((v.x + 1) / 2 * w) + 'px';
    l.el.style.top = ((1 - v.y) / 2 * h) + 'px';
    l.el.style.display = v.z < 1 && (!l.owner || l.owner.group.visible) ? 'block' : 'none';
  });
  // Onion mode: nudge the first name up so the two names don't overlap
  if (state.mode === 'onion') labels[0].el.style.top = (parseFloat(labels[0].el.style.top) - 20) + 'px';
}
