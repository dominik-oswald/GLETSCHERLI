// The graph above the map: a vertical time axis and one flat rectangular plate
// per year step.
//   height = year
//   width (x) = metres longer than at the shortest measured state (the x-axis below says so)
//   depth (reaching back, behind the graph plane) = ice volume lost since that year
// One glacier: plates on both sides of the axis. Two glaciers: the axis splits
// them, one glacier on each side, on the same scale.
// From the front the plates read as lines (a flat 2D graph); depth(d) opens the
// third axis. grow(p): 0..1, the graph rises out of the baseplate.
import { GRAPH } from './config.js';
import { bind, unbind } from './tokens.js';

export const hY = year => (year - GRAPH.yearFrom) / (GRAPH.yearTo - GRAPH.yearFrom) * GRAPH.height;
const RISE = 0.35;   // how far the growth front runs ahead of a plate before it is full size
const nf = new Intl.NumberFormat('de-CH', { maximumFractionDigits: 0 });
const nf2 = new Intl.NumberFormat('de-CH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const fmtM = m => `${nf.format(m)} m`;
export const fmtVol = km3 => (Math.abs(km3) >= 1 ? `${nf2.format(km3)} km³` : `${nf.format(km3 * 1000)} Mio. m³`);

/**
 * items: [{ g, side }]  side 0 = whole width (one glacier), -1 = left half, +1 = right half
 * opts:  { at: {x, z} foot of the axis, az: rotation so the front faces the camera,
 *          kR: world units per metre (width), kV: world units per km³ (depth) }
 */
export function createGraph(scene, items, opts) {
  const root = new THREE.Group();
  root.position.set(opts.at.x, 0, opts.at.z); root.rotation.y = opts.az;
  scene.add(root);
  const geos = [], mats = [], colors = [], extra = [];
  const mat = (M, params, key) => { const m = new M(params); mats.push(m); colors.push(bind(m.color, key)); return m; };
  const mesh = (geo, m) => { geos.push(geo); const o = new THREE.Mesh(geo, m); o.renderOrder = 5; return o; };
  const t = GRAPH.edge;
  const W = GRAPH.width;

  // ---------- Time axis (the middle line) ----------
  const axisGeo = new THREE.CylinderGeometry(0.007, 0.007, GRAPH.height, 6); axisGeo.translate(0, GRAPH.height / 2, 0);
  const axis = mesh(axisGeo, mat(THREE.MeshBasicMaterial, {}, 'inkMute'));
  root.add(axis);

  // ---------- x-axis on the ground: what the width means ----------
  const xAxis = new THREE.Group(); root.add(xAxis);
  const axisMat = mat(THREE.MeshBasicMaterial, {}, 'inkMute');
  const xLine = mesh(new THREE.BoxGeometry(2 * W, t, t), axisMat); xLine.position.y = 0.006; xAxis.add(xLine);
  const maxM = W / opts.kR;
  const ticks = d3.ticks(0, maxM, 3).filter(v => v > 0 && v <= maxM);

  // ---------- Plates (inside `body`, whose z scale is the depth) ----------
  const body = new THREE.Group(); body.scale.z = 0.0001; root.add(body);
  const line = (pts, opacity, parent) => {
    const geo = new THREE.BufferGeometry().setFromPoints(pts); geos.push(geo);
    const l = new THREE.Line(geo, mat(THREE.LineBasicMaterial, { transparent: true, opacity }, 'primary'));
    l.renderOrder = 5; parent.add(l); return l;
  };
  const profiles = [];
  const parts = items.map(({ g, side }) => {
    const plates = g.plates.map(d => {
      const w = Math.max(0.012, d.r * opts.kR);
      const x0 = side > 0 ? 0 : -w, x1 = side < 0 ? 0 : w;   // this glacier's span on x
      const dep = d.v == null ? 0 : d.v * opts.kV;
      const holder = new THREE.Group(); holder.position.y = hY(d.year); holder.scale.set(0, 1, 0);
      const frameMat = mat(THREE.MeshBasicMaterial, {}, 'primary');
      const bar = (sx, sz, x, z) => { const b = mesh(new THREE.BoxGeometry(sx, t, sz), frameMat); b.position.set(x, 0, z); holder.add(b); };
      const len = x1 - x0, cx = (x0 + x1) / 2;
      bar(len + t, t, cx, 0);                               // front edge: the line of the flat graph
      if (dep > 0.004) {
        bar(len + t, t, cx, -dep);                          // back edge
        bar(t, dep, x0, -dep / 2); bar(t, dep, x1, -dep / 2);
        const fill = mesh(new THREE.PlaneGeometry(len, dep).rotateX(-Math.PI / 2),
          mat(THREE.MeshBasicMaterial, { transparent: true, opacity: 0.07, side: THREE.DoubleSide, depthWrite: false }, 'primary'));
        fill.position.set(cx, 0, -dep / 2); holder.add(fill);
      }
      body.add(holder);
      return { ...d, holder, frameMat, w, dep, y: holder.position.y };
    });
    // profiles through the outer corners: front (always), back (opens with depth)
    const sides = side === 0 ? [-1, 1] : [side];
    sides.forEach(s => profiles.push(line(plates.map(P => new THREE.Vector3(s * P.w, P.y, 0)), 0.45, root)));
    const deep = plates.filter(P => P.dep > 0.004);
    if (deep.length > 1) sides.forEach(s => profiles.push(line(deep.map(P => new THREE.Vector3(s * P.w, P.y, -P.dep)), 0.3, body)));
    return { g, side, plates };
  });

  // tick marks on the x-axis, both sides
  ticks.forEach(v => [-1, 1].forEach(s => {
    const m = mesh(new THREE.BoxGeometry(t, 0.06, t), axisMat); m.position.set(s * v * opts.kR, 0.03, 0); xAxis.add(m);
  }));

  // Two glaciers: dashed lines on the ground from each glacier to the shared axis
  if (items.length > 1) items.forEach(({ g }) => {
    const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(g.x, 0.003, g.z), new THREE.Vector3(opts.at.x, 0.003, opts.at.z)]);
    const m = new THREE.LineDashedMaterial({ dashSize: 0.06, gapSize: 0.05 }); colors.push(bind(m.color, 'inkMute')); mats.push(m);
    const l = new THREE.Line(geo, m); l.computeLineDistances(); l.renderOrder = 5; geos.push(geo);
    scene.add(l); extra.push(l);
  });

  // ---------- HTML labels ----------
  // kind 'cam':   base + camera-right * side * off (stays beside the axis when turned)
  // kind 'local': a point in the graph's own space (inBody: follows the depth)
  // dy: extra screen offset in px (below the point)
  const labels = [];
  const label = (text, cls, spec) => {
    const el = document.createElement('div'); el.className = 'lbl ' + cls; el.textContent = text;
    document.body.appendChild(el);
    labels.push({ el, ...spec });
  };
  const at = y => new THREE.Vector3(opts.at.x, y, opts.at.z);
  // y-axis: years and what they are
  GRAPH.tickYears.forEach(yr => label(String(yr), '', { kind: 'cam', base: at(hY(yr)), side: 1, off: W + 0.25, y: hY(yr) }));
  label('Jahr', 'caption', { kind: 'cam', base: at(GRAPH.height), side: 1, off: W + 0.25, y: GRAPH.height });
  // x-axis: values and what they are
  label('0', '', { kind: 'local', local: new THREE.Vector3(0, 0, 0), y: 0, align: 'center', dy: 16 });
  ticks.forEach(v => [-1, 1].forEach(s => label(nf.format(v), '', { kind: 'local', local: new THREE.Vector3(s * v * opts.kR, 0, 0), y: 0, align: 'center', dy: 16 })));
  label('Meter länger als beim kürzesten gemessenen Stand', 'caption', { kind: 'local', local: new THREE.Vector3(0, 0, 0), y: 0, align: 'center', dy: 38 });
  // names: above the axis, or above each half
  parts.forEach(({ g, side }) => label(g.name, 'name', { kind: 'cam', base: at(GRAPH.height + 0.2), side: side || 0, off: W * 0.5, y: GRAPH.height, align: 'center' }));
  // total ice loss at each glacier's deepest plate (shown once the depth is open)
  parts.forEach(({ side, plates }) => {
    const deepest = plates.reduce((a, b) => ((b.v ?? -1) > (a.v ?? -1) ? b : a));
    if (deepest.dep <= 0.004) return;
    const s = side || 1;
    label(`${fmtVol(deepest.v)} Eis verloren seit ${deepest.year}`, 'value',
      { kind: 'local', inBody: true, local: new THREE.Vector3(s * (deepest.w + 0.06), deepest.y, -deepest.dep), y: deepest.y, needsDepth: true, align: s < 0 ? 'right' : 'left' });
  });

  let p = 0, d = 0, hot = null;
  const tmp = new THREE.Vector3();
  const allPlates = parts.flatMap(part => part.plates.map(P => ({ part, P })));

  return {
    labels, root,
    grow(v) {
      p = v;
      const h = p * GRAPH.height;
      axis.scale.y = Math.max(0.0001, p);
      xAxis.scale.x = Math.max(0.0001, Math.min(1, p * 4));
      allPlates.forEach(({ P }) => {
        const s = Math.min(1, Math.max(0, (h - P.y) / RISE)), e = 1 - Math.pow(1 - s, 3);
        P.holder.scale.set(e, 1, e); P.holder.visible = s > 0;
      });
      profiles.forEach(l => {
        const ys = l.geometry.attributes.position;
        let n = 0; while (n < ys.count && ys.getY(n) <= h) n++;
        l.geometry.setDrawRange(0, n);
      });
      labels.forEach(l => { l.grown = p > 0.02 && l.y <= h + 0.001; });
    },
    depth(v) { d = v; body.scale.z = Math.max(0.0001, v); },

    // World position of a label, or null when it should be hidden.
    labelPos(l, right) {
      if (!l.grown || (l.needsDepth && d < 0.6)) return null;
      if (l.kind === 'local') { tmp.copy(l.local); if (l.inBody) tmp.z *= body.scale.z; return root.localToWorld(tmp); }
      return tmp.copy(l.base).addScaledVector(right, l.side * l.off);
    },

    // Plate under the pointer: intersect with the vertical plane through the axis
    // facing the camera, then match height and (signed) distance from the axis.
    pick(ray, camera) {
      if (p < 1) return null;
      const n = new THREE.Vector3().subVectors(camera.position, root.position).setY(0).normalize();
      const hit = ray.ray.intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(n, root.position), new THREE.Vector3());
      if (!hit) return null;
      const local = root.worldToLocal(hit.clone());
      const step = GRAPH.height / (GRAPH.yearTo - GRAPH.yearFrom) * GRAPH.step;
      let best = null, bestDy = step / 2;
      allPlates.forEach(({ part, P }) => {
        if (part.side && Math.sign(local.x || 1) !== part.side) return;   // the half the pointer is on
        const dy = Math.abs(local.y - P.y), reach = Math.max(P.w, P.dep * d * 0.5);
        if (dy < bestDy && Math.abs(local.x) <= reach + 0.12) { best = { part, P }; bestDy = dy; }
      });
      return best;
    },
    highlight(hit) {
      if (hot?.P === hit?.P) return;
      const rebind = (c, key) => { unbind([c]); colors.push(bind(c, key)); };
      if (hot) rebind(hot.P.frameMat.color, 'primary');
      hot = hit;
      if (hot) rebind(hot.P.frameMat.color, 'accent');
    },
    describe({ part, P }) {
      const est = m => (m ? '' : ' (interpoliert)');
      const len = P.r < 0.5 ? 'kürzester gemessener Stand' : `${fmtM(P.r)} länger als beim kürzesten Stand${est(P.rMeasured)}`;
      const vol = P.v == null ? 'kein Volumen gemessen' : P.v < 1e-6 ? 'kleinstes gemessenes Volumen' : `${fmtVol(P.v)} mehr Eis als beim kleinsten Stand${est(P.vMeasured)}`;
      return `<b>${part.g.name}, ${P.year}</b><span>${len}</span><span>${vol}</span>`;
    },
    dispose() {
      scene.remove(root); extra.forEach(o => scene.remove(o));
      geos.forEach(x => x.dispose()); mats.forEach(x => x.dispose());
      unbind(colors);
      labels.forEach(l => l.el.remove());
    },
  };
}
