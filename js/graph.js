// The graph above the map. It floats GRAPH.lift above the ground (a stem leads
// down to the glacier) so the x-axis is readable above the triangles.
//   height = year (shared axis, labelled "Jahr")
//   width (x) = metres longer than at the shortest measured state (x-axis below says so)
//   depth (reaching back) = ice volume lost since that year
// Each year step is a solid block reaching up to the next step, in its own hue
// (old = bottom, recent = top). From the front the blocks read as a flat stepped
// graph; depth(d) opens the third axis.
// Parts: one glacier on both sides of its axis (side 0), two glaciers split by
// one axis (side -1 / +1), or several standing in a row (each on its own axis, ox).
// grow(p): 0..1, the graph rises out of the baseplate.
import { GRAPH } from './config.js';
import { C, bind, unbind, onTheme } from './tokens.js';

export const hY = year => (year - GRAPH.yearFrom) / (GRAPH.yearTo - GRAPH.yearFrom) * GRAPH.height;
const RISE = 0.35;   // how far the growth front runs ahead of a block before it is full size
const GAP = 0.1;     // share of each block's height left open, so the years stay apart
const nf = new Intl.NumberFormat('de-CH', { maximumFractionDigits: 0 });
const nf2 = new Intl.NumberFormat('de-CH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const fmtM = m => `${nf.format(m)} m`;
export const fmtVol = km3 => (Math.abs(km3) >= 1 ? `${nf2.format(km3)} km³` : `${nf.format(km3 * 1000)} Mio. m³`);

// Colour of a year: HCL between the two ramp tokens, on the shared time axis
function rampColor(year, out) {
  const t = Math.min(1, Math.max(0, (year - GRAPH.yearFrom) / (GRAPH.yearTo - GRAPH.yearFrom)));
  return out.set(d3.interpolateHcl(C.rampOld.getStyle(), C.rampNew.getStyle())(t));
}

/**
 * items: [{ g, side, ox }]  side 0 = both sides of the axis, -1 / +1 = left / right half;
 *                           ox = x of this glacier's axis in the graph's own space
 * opts:  { at: {x, z} centre on the map, az: rotation so the front faces the camera,
 *          kR: world units per metre (width), kV: world units per km³ (depth) }
 */
export function createGraph(scene, items, opts) {
  const L = GRAPH.lift, W = GRAPH.width, t = GRAPH.edge;
  const root = new THREE.Group();
  root.position.set(opts.at.x, 0, opts.at.z); root.rotation.y = opts.az;
  scene.add(root);
  const frame = new THREE.Group(); frame.position.y = L; root.add(frame);   // the graph proper
  const geos = [], mats = [], colors = [], extra = [];
  const basic = (key, params = {}) => { const m = new THREE.MeshBasicMaterial(params); mats.push(m); colors.push(bind(m.color, key)); return m; };
  const mesh = (geo, m) => { geos.push(geo); const o = new THREE.Mesh(geo, m); o.renderOrder = 5; return o; };
  const axisMat = basic('inkMute');
  const axes = [...new Set(items.map(i => i.ox))];

  // Local x-direction on the ground (for world positions of points on an axis)
  const ux = Math.cos(opts.az), uz = -Math.sin(opts.az);
  const worldOf = (ox, y) => new THREE.Vector3(opts.at.x + ox * ux, y, opts.at.z + ox * uz);

  // ---------- Axes: stem from the ground + time axis, and the x-axis ----------
  const stems = [], xAxes = [];
  const maxM = W / opts.kR;
  const ticks = d3.ticks(0, maxM, 3).filter(v => v > 0 && v <= maxM);
  axes.forEach(ox => {
    const geo = new THREE.CylinderGeometry(0.007, 0.007, 1, 6); geo.translate(0, 0.5, 0);
    const stem = mesh(geo, axisMat); stem.position.x = ox; root.add(stem); stems.push(stem);
    const xa = new THREE.Group(); xa.position.x = ox; frame.add(xa); xAxes.push(xa);
    const line = mesh(new THREE.BoxGeometry(2 * W, t, t), axisMat); line.position.y = 0.004; xa.add(line);
    ticks.forEach(v => [-1, 1].forEach(s => {
      const m = mesh(new THREE.BoxGeometry(t, 0.07, t), axisMat); m.position.set(s * v * opts.kR, -0.03, 0); xa.add(m);
    }));
  });

  // ---------- Blocks (inside `body`, whose z scale is the depth) ----------
  const body = new THREE.Group(); body.scale.z = 0.0001; frame.add(body);
  const unit = new THREE.BoxGeometry(1, 1, 1); geos.push(unit);
  const step = GRAPH.height / (GRAPH.yearTo - GRAPH.yearFrom) * GRAPH.step;
  const profiles = [];
  const parts = items.map(({ g, side, ox }) => {
    const blocks = g.plates.map((d, i) => {
      const y0 = hY(d.year), next = g.plates[i + 1];
      const y1 = next ? hY(next.year) : y0 + Math.max(t * 4, step * 0.35);
      const h = Math.max(t * 2, (y1 - y0) * (next ? 1 - GAP : 1));
      const w = Math.max(0.012, d.r * opts.kR);
      const x0 = side > 0 ? 0 : -w, x1 = side < 0 ? 0 : w;
      const dep = d.v == null ? 0.01 : Math.max(0.01, d.v * opts.kV);
      const holder = new THREE.Group(); holder.position.set(ox, y0, 0); holder.scale.set(0, 1, 0);
      const m = new THREE.MeshLambertMaterial(); mats.push(m);
      rampColor(d.year, m.color);
      const box = new THREE.Mesh(unit, m); box.renderOrder = 5;
      box.scale.set(x1 - x0, h, dep); box.position.set((x0 + x1) / 2, h / 2, -dep / 2);
      holder.add(box); body.add(holder);
      return { ...d, holder, mat: m, w, x0, x1, dep, y: y0, top: y0 + h };
    });
    // stepped outline along the outer edge(s), front
    (side === 0 ? [-1, 1] : [side]).forEach(s => {
      const pts = blocks.flatMap(B => [new THREE.Vector3(ox + s * B.w, B.y, 0.002), new THREE.Vector3(ox + s * B.w, B.top, 0.002)]);
      const geo = new THREE.BufferGeometry().setFromPoints(pts); geos.push(geo);
      const lm = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.6 }); mats.push(lm); colors.push(bind(lm.color, 'inkMute'));
      const l = new THREE.Line(geo, lm); l.renderOrder = 6; frame.add(l); profiles.push(l);
    });
    return { g, side, ox, blocks };
  });

  // Recolour the blocks when the theme or a ramp colour changes
  const offTheme = onTheme(() => parts.forEach(p => p.blocks.forEach(B => { if (B !== hot?.B) rampColor(B.year, B.mat.color); })));

  // Dashed lines on the ground from each glacier to its axis (when not standing on it)
  items.forEach(({ g, ox }) => {
    const foot = worldOf(ox, 0.003);
    if (Math.hypot(foot.x - g.x, foot.z - g.z) < 0.02) return;
    const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(g.x, 0.003, g.z), foot]); geos.push(geo);
    const m = new THREE.LineDashedMaterial({ dashSize: 0.06, gapSize: 0.05 }); colors.push(bind(m.color, 'inkMute')); mats.push(m);
    const l = new THREE.Line(geo, m); l.computeLineDistances(); l.renderOrder = 5;
    scene.add(l); extra.push(l);
  });

  // ---------- HTML labels ----------
  // kind 'cam':   world base + camera-right * side * off (stays beside the axis when turned)
  // kind 'local': a point in the graph's own space (inBody: follows the depth)
  // y: height in the graph (for growth); dy: extra screen offset in px (down)
  const labels = [];
  const label = (text, cls, spec) => {
    const el = document.createElement('div'); el.className = 'lbl ' + cls; el.textContent = text;
    document.body.appendChild(el);
    labels.push({ el, ...spec });
  };
  const rightAxis = Math.max(...axes);
  // y-axis: years and what they are (once, beside the rightmost axis)
  GRAPH.tickYears.forEach(yr => label(String(yr), '', { kind: 'cam', base: worldOf(rightAxis, L + hY(yr)), side: 1, off: W + 0.25, y: hY(yr) }));
  label('Jahr', 'caption', { kind: 'cam', base: worldOf(rightAxis, L + GRAPH.height), side: 1, off: W + 0.25, y: GRAPH.height });
  // x-axis: values under each axis, the caption once under the middle
  // (in a row of graphs only 0 and the largest tick, right side, so neighbours don't collide)
  const row = axes.length > 1;
  axes.forEach(ox => {
    label('0', '', { kind: 'local', local: new THREE.Vector3(ox, L, 0), y: 0, align: 'center', dy: 16 });
    (row ? ticks.slice(-1) : ticks).forEach(v => (row ? [1] : [-1, 1]).forEach(s =>
      label(nf.format(v), '', { kind: 'local', local: new THREE.Vector3(ox + s * v * opts.kR, L, 0), y: 0, align: 'center', dy: 16 })));
  });
  label('Meter länger als beim kürzesten gemessenen Stand', 'caption', { kind: 'local', local: new THREE.Vector3((Math.min(...axes) + rightAxis) / 2, L, 0), y: 0, align: 'center', dy: 38 });
  // names above each glacier's part
  parts.forEach(({ g, side, ox }) => label(g.name, 'name', { kind: 'local', local: new THREE.Vector3(ox + side * W * 0.5, L + GRAPH.height + 0.2, 0), y: GRAPH.height, align: 'center' }));
  // total ice loss at each glacier's deepest block (shown once the depth is open)
  parts.forEach(({ side, ox, blocks }) => {
    const deepest = blocks.reduce((a, b) => ((b.v ?? -1) > (a.v ?? -1) ? b : a));
    if (deepest.v == null || deepest.v <= 0) return;
    const s = side || 1;
    label(`${fmtVol(deepest.v)} Eis verloren seit ${deepest.year}`, 'value',
      { kind: 'local', inBody: true, local: new THREE.Vector3(ox + s * (deepest.w + 0.06), L + deepest.y, -deepest.dep), y: deepest.y, needsDepth: true, align: s < 0 ? 'right' : 'left' });
  });

  let p = 0, d = 0, hot = null;
  const tmp = new THREE.Vector3();
  const all = parts.flatMap(part => part.blocks.map(B => ({ part, B })));

  return {
    labels, root,
    grow(v) {
      p = v;
      const h = p * GRAPH.height;
      stems.forEach(s => { s.scale.y = Math.max(0.0001, L + h); });
      xAxes.forEach(x => { x.scale.x = Math.max(0.0001, Math.min(1, p * 4)); });
      all.forEach(({ B }) => {
        const s = Math.min(1, Math.max(0, (h - B.y) / RISE)), e = 1 - Math.pow(1 - s, 3);
        B.holder.scale.set(e, 1, e); B.holder.visible = s > 0;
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

    // Block under the pointer: intersect with the vertical plane through the
    // graph facing the camera, then find the block at that height and x.
    pick(ray, camera) {
      if (p < 1) return null;
      const n = new THREE.Vector3().subVectors(camera.position, root.position).setY(0).normalize();
      const hit = ray.ray.intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(n, root.position), new THREE.Vector3());
      if (!hit) return null;
      const lp = root.worldToLocal(hit.clone()); lp.y -= L;
      const reachZ = d * 0.5;
      for (const { part, B } of all) {
        if (lp.y < B.y || lp.y > B.top + step * GAP) continue;
        const x = lp.x - part.ox;
        if (x >= B.x0 - 0.06 - B.dep * reachZ && x <= B.x1 + 0.06 + B.dep * reachZ) return { part, B };
      }
      return null;
    },
    highlight(h) {
      if (hot?.B === h?.B) return;
      if (hot) rampColor(hot.B.year, hot.B.mat.color);
      hot = h;
      if (hot) hot.B.mat.color.copy(C.accent);
    },
    describe({ part, B }) {
      const est = m => (m ? '' : ' (interpoliert)');
      const len = B.r < 0.5 ? 'kürzester gemessener Stand' : `${fmtM(B.r)} länger als beim kürzesten Stand${est(B.rMeasured)}`;
      const vol = B.v == null ? 'kein Volumen gemessen' : B.v < 1e-6 ? 'kleinstes gemessenes Volumen' : `${fmtVol(B.v)} mehr Eis als beim kleinsten Stand${est(B.vMeasured)}`;
      return `<b>${part.g.name}, ${B.year}</b><span>${len}</span><span>${vol}</span>`;
    },
    dispose() {
      offTheme();
      scene.remove(root); extra.forEach(o => scene.remove(o));
      geos.forEach(x => x.dispose()); mats.forEach(x => x.dispose());
      unbind(colors);
      labels.forEach(l => l.el.remove());
    },
  };
}
