// A glacier's graph: a vertical time axis standing on the glacier's point and
// one flat rectangular plate per year step.
//   width (x, both sides of the axis) = metres longer than at the shortest measured state
//   depth (reaching back, behind the graph plane) = volume lost since that year
// From the front the plates read as lines (a flat 2D graph); depth(d) opens the
// third axis, and the volume becomes visible.
//   grow(p): 0..1, the graph rises out of the baseplate
import { GRAPH } from './config.js';
import { bind, unbind } from './tokens.js';

export const hY = year => (year - GRAPH.yearFrom) / (GRAPH.yearTo - GRAPH.yearFrom) * GRAPH.height;
const RISE = 0.35;   // how far the growth front runs ahead of a plate before it is full size
const nf = new Intl.NumberFormat('de-CH', { maximumFractionDigits: 0 });
const nf2 = new Intl.NumberFormat('de-CH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const fmtM = m => `${nf.format(m)} m`;
export const fmtVol = km3 => (Math.abs(km3) >= 1 ? `${nf2.format(km3)} km³` : `${nf.format(km3 * 1000)} Mio. m³`);

/**
 * opts: { az: rotation (rad) so the graph's front faces the camera,
 *         kR: world units per metre (width), kV: world units per km³ (depth),
 *         ticks: show year ticks }
 */
export function createGraph(scene, g, opts) {
  const root = new THREE.Group();
  root.position.set(g.x, 0, g.z); root.rotation.y = opts.az;
  scene.add(root);
  const geos = [], mats = [], colors = [];
  const mat = (M, params, key) => { const m = new M(params); mats.push(m); colors.push(bind(m.color, key)); return m; };
  const mesh = (geo, m) => { geos.push(geo); const o = new THREE.Mesh(geo, m); o.renderOrder = 5; return o; };

  // Time axis, base at y = 0
  const axisGeo = new THREE.CylinderGeometry(0.006, 0.006, GRAPH.height, 6); axisGeo.translate(0, GRAPH.height / 2, 0);
  const axis = mesh(axisGeo, mat(THREE.MeshBasicMaterial, {}, 'inkMute'));
  root.add(axis);

  // Plates live in `body`, whose z scale is the depth (0 = flat)
  const body = new THREE.Group(); body.scale.z = 0.0001; root.add(body);
  const t = GRAPH.edge;
  const plates = g.plates.map(d => {
    const w = Math.max(0.012, d.r * opts.kR);           // half width
    const dep = d.v == null ? 0 : d.v * opts.kV;          // depth behind the front edge
    const holder = new THREE.Group(); holder.position.y = hY(d.year); holder.scale.set(0, 1, 0);
    const frameMat = mat(THREE.MeshBasicMaterial, {}, 'primary');
    const bar = (sx, sz, x, z) => { const b = mesh(new THREE.BoxGeometry(sx, t, sz), frameMat); b.position.set(x, 0, z); holder.add(b); };
    bar(2 * w + t, t, 0, 0);                              // front edge: the line of the flat graph
    if (dep > 0.004) {
      bar(2 * w + t, t, 0, -dep);                         // back edge
      bar(t, dep, -w, -dep / 2); bar(t, dep, w, -dep / 2);
      const fill = mesh(new THREE.PlaneGeometry(2 * w, dep).rotateX(-Math.PI / 2),
        mat(THREE.MeshBasicMaterial, { transparent: true, opacity: 0.07, side: THREE.DoubleSide, depthWrite: false }, 'primary'));
      fill.position.z = -dep / 2; holder.add(fill);
    }
    body.add(holder);
    return { ...d, holder, frameMat, w, dep, y: holder.position.y };
  });

  // Profiles through the plate corners: front (always) and back (opens with depth)
  const line = (pts, opacity, parent) => {
    const geo = new THREE.BufferGeometry().setFromPoints(pts); geos.push(geo);
    const l = new THREE.Line(geo, mat(THREE.LineBasicMaterial, { transparent: true, opacity }, 'primary'));
    l.renderOrder = 5; parent.add(l); return l;
  };
  const profiles = [-1, 1].map(s => line(plates.map(P => new THREE.Vector3(s * P.w, P.y, 0)), 0.45, root));
  const withDepth = plates.filter(P => P.dep > 0.004);
  if (withDepth.length > 1) [-1, 1].forEach(s => profiles.push(line(withDepth.map(P => new THREE.Vector3(s * P.w, P.y, -P.dep)), 0.3, body)));

  // ---------- HTML labels ----------
  // kind 'cam': base + camera-right * side * off (stays beside the axis when turned)
  // kind 'local': a point in the graph's own space (follows the plates)
  const labels = [];
  const label = (text, cls, spec) => {
    const el = document.createElement('div'); el.className = 'lbl ' + cls; el.textContent = text;
    document.body.appendChild(el);
    labels.push({ el, ...spec });
  };
  const at = y => new THREE.Vector3(g.x, y, g.z);
  if (opts.ticks) GRAPH.tickYears.forEach(yr => label(String(yr), '', { kind: 'cam', base: at(hY(yr)), side: 1, off: GRAPH.width + 0.22, y: hY(yr) }));
  label(g.name, 'name', { kind: 'cam', base: at(GRAPH.height + 0.18), side: 0, off: 0, y: GRAPH.height, align: 'center' });
  const widest = plates.reduce((a, b) => (b.r > a.r ? b : a));
  label(fmtM(g.range), 'value', { kind: 'cam', base: at(widest.y), side: -1, off: widest.w + 0.08, y: widest.y, align: 'right' });
  const deepest = plates.reduce((a, b) => ((b.v ?? -1) > (a.v ?? -1) ? b : a));
  if (deepest.dep > 0.004) {
    label(`${fmtVol(deepest.v)} Eis verloren seit ${deepest.year}`, 'value vol',
      { kind: 'local', local: new THREE.Vector3(deepest.w + 0.06, deepest.y, -deepest.dep), y: deepest.y, needsDepth: true });
  }

  let p = 0, d = 0, hot = null;
  const tmp = new THREE.Vector3();

  return {
    glacier: g, labels, root,
    grow(v) {
      p = v;
      const h = p * GRAPH.height;
      axis.scale.y = Math.max(0.0001, p);
      plates.forEach(P => {
        const s = Math.min(1, Math.max(0, (h - P.y) / RISE)), e = 1 - Math.pow(1 - s, 3);
        P.holder.scale.set(e, 1, e); P.holder.visible = s > 0;
      });
      const n = plates.filter(P => P.y <= h).length;
      profiles.forEach(l => l.geometry.setDrawRange(0, Math.min(n, l.geometry.attributes.position.count)));
      labels.forEach(l => { l.grown = l.y <= h + 0.001; });
    },
    depth(v) { d = v; body.scale.z = Math.max(0.0001, v); },

    // World position of a label, or null when it should be hidden.
    labelPos(l, right) {
      if (!l.grown || (l.needsDepth && d < 0.6)) return null;
      if (l.kind === 'local') { tmp.copy(l.local); tmp.z *= body.scale.z; return root.localToWorld(tmp); }
      return tmp.copy(l.base).addScaledVector(right, l.side * l.off);
    },

    // Plate under the pointer: intersect with the vertical plane through the axis
    // facing the camera, then match height and distance from the axis.
    pick(ray, camera) {
      if (p < 1) return null;
      const n = new THREE.Vector3().subVectors(camera.position, root.position).setY(0).normalize();
      const hit = ray.ray.intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(n, root.position), new THREE.Vector3());
      if (!hit) return null;
      const dx = Math.hypot(hit.x - root.position.x, hit.z - root.position.z);
      const step = GRAPH.height / (GRAPH.yearTo - GRAPH.yearFrom) * GRAPH.step;
      let best = null, bestDy = step / 2;
      plates.forEach(P => {
        const dy = Math.abs(hit.y - P.y), reach = Math.max(P.w, P.dep * d * 0.5);
        if (dy < bestDy && dx <= reach + 0.12) { best = P; bestDy = dy; }
      });
      return best;
    },
    highlight(P) {
      if (hot === P) return;
      const rebind = (c, key) => { unbind([c]); bind(c, key); };
      if (hot) rebind(hot.frameMat.color, 'primary');
      hot = P;
      if (hot) rebind(hot.frameMat.color, 'accent');
    },
    describe(P) {
      const est = m => (m ? '' : ' (interpoliert)');
      const len = P.r < 0.5 ? 'kürzester gemessener Stand' : `${fmtM(P.r)} länger als beim kürzesten Stand${est(P.rMeasured)}`;
      const vol = P.v == null ? 'kein Volumen gemessen' : P.v < 1e-6 ? 'kleinstes gemessenes Volumen' : `${fmtVol(P.v)} mehr Eis als beim kleinsten Stand${est(P.vMeasured)}`;
      return `<b>${g.name}, ${P.year}</b><span>${len}</span><span>${vol}</span>`;
    },
    dispose() {
      scene.remove(root);
      geos.forEach(x => x.dispose()); mats.forEach(x => x.dispose());
      unbind([...colors, ...plates.map(P => P.frameMat.color)]);
      labels.forEach(l => l.el.remove());
    },
  };
}
