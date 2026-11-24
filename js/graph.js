// The selected glacier's graph: a vertical time axis standing on the glacier's
// point, one ring per year step (radius = metres longer than at the shortest
// measured state), and the profile through the ring edges.
//   grow(p):  0..1, the graph rises out of the baseplate
//   depth(d): 0 = flat (rings seen as lines), 1 = full circles in depth
import { GRAPH } from './config.js';
import { C } from './tokens.js';

const hY = year => (year - GRAPH.yearFrom) / (GRAPH.yearTo - GRAPH.yearFrom) * GRAPH.height;
const RISE = 0.35;   // how far (world) the growth front runs ahead of a ring before it is full size
const nf = new Intl.NumberFormat('de-CH', { maximumFractionDigits: 0 });

export function createGraph(scene, g) {
  const root = new THREE.Group();
  root.position.set(g.x, 0, g.z);
  scene.add(root);
  const disposables = [];
  const track = o => { disposables.push(o.geometry, o.material); return o; };

  // Time axis, base at y = 0
  const axisGeo = new THREE.CylinderGeometry(0.006, 0.006, GRAPH.height, 6); axisGeo.translate(0, GRAPH.height / 2, 0);
  const axis = track(new THREE.Mesh(axisGeo, new THREE.MeshBasicMaterial({ color: C.inkMute })));
  axis.renderOrder = 5;
  root.add(axis);

  // Rings (inside `body`, whose z scale is the depth)
  const body = new THREE.Group(); body.scale.z = 0.0001; root.add(body);
  const scaleR = GRAPH.radius / g.range;
  const rings = g.rings.map(d => {
    const radius = Math.max(0.012, d.r * scaleR);
    const geo = new THREE.TorusGeometry(radius, GRAPH.tube, 6, 96); geo.rotateX(Math.PI / 2);
    const m = track(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: C.primary })));
    m.position.y = hY(d.year); m.renderOrder = 5; m.scale.set(0, 1, 0);
    body.add(m);
    return { ...d, mesh: m, radius, y: m.position.y };
  });

  // Profile through the ring edges, left and right
  const profile = [-1, 1].map(side => {
    const geo = new THREE.BufferGeometry().setFromPoints(rings.map(R => new THREE.Vector3(side * R.radius, R.y, 0)));
    const line = track(new THREE.Line(geo, new THREE.LineBasicMaterial({ color: C.primary, transparent: true, opacity: 0.45 })));
    line.renderOrder = 5;
    root.add(line);
    return line;
  });

  // HTML labels: year ticks to the right of the graph, size of the largest ring
  // to the left. "Right" is the camera's right, so they stay beside the axis
  // however the view is turned (see overlay.labels).
  const labels = [];
  const label = (text, cls, y, side, off) => {
    const el = document.createElement('div'); el.className = 'lbl ' + cls; el.textContent = text;
    document.body.appendChild(el);
    labels.push({ el, base: new THREE.Vector3(g.x, y, g.z), side, off, y });
  };
  GRAPH.tickYears.forEach(yr => label(String(yr), '', hY(yr), 1, GRAPH.radius + 0.22));
  const big = rings.reduce((a, b) => (b.r > a.r ? b : a));
  label(`${nf.format(g.range)} m`, 'value', big.y, -1, big.radius + 0.08);

  let p = 0, hot = null;

  return {
    glacier: g, rings, labels,
    grow(v) {
      p = v;
      const h = p * GRAPH.height;
      axis.scale.y = Math.max(0.0001, p);
      rings.forEach(R => {
        const s = Math.min(1, Math.max(0, (h - R.y) / RISE));
        const e = 1 - Math.pow(1 - s, 3);
        R.mesh.scale.set(e, 1, e);
        R.mesh.visible = s > 0;
      });
      const n = rings.filter(R => R.y <= h).length;
      profile.forEach(l => l.geometry.setDrawRange(0, n));
      labels.forEach(l => { l.shown = l.y <= h; });
    },
    depth(d) { body.scale.z = Math.max(0.0001, d); },

    // Ring under the pointer: intersect the ray with the vertical plane through
    // the axis that faces the camera, then match height and distance.
    pick(ray, camera) {
      if (p < 1) return null;
      const n = new THREE.Vector3().subVectors(camera.position, root.position).setY(0).normalize();
      const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(n, root.position);
      const hit = ray.ray.intersectPlane(plane, new THREE.Vector3());
      if (!hit) return null;
      const dx = Math.hypot(hit.x - root.position.x, hit.z - root.position.z);
      const step = GRAPH.height / (GRAPH.yearTo - GRAPH.yearFrom) * GRAPH.ringStep;
      let best = null, bestDy = step / 2;
      rings.forEach(R => {
        const dy = Math.abs(hit.y - R.y);
        if (dy < bestDy && dx <= R.radius + 0.12) { best = R; bestDy = dy; }
      });
      return best;
    },
    highlight(R) {
      if (hot === R) return;
      if (hot) hot.mesh.material.color.copy(C.primary);
      hot = R;
      if (hot) hot.mesh.material.color.copy(C.accent);
    },
    describe(R) {
      const measured = g.series.some(s => s.year === R.year);
      const what = R.r < 0.5 ? 'kürzester gemessener Stand' : `${nf.format(R.r)} m länger als beim kürzesten Stand`;
      return `<b>${R.year}${measured ? '' : ' (interpoliert)'}</b><span>${what}</span>`;
    },
    dispose() {
      scene.remove(root);
      disposables.forEach(x => x.dispose());
      labels.forEach(l => l.el.remove());
    },
  };
}
