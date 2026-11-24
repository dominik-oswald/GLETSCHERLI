// The data marks: rings (torus or hand-drawn), dots, or spiral lines.
// buildMarks() throws away the old marks and rebuilds them from state.
import { state } from './state.js';

const sphereGeo = new THREE.SphereGeometry(1, 14, 10);
const dummy = new THREE.Object3D();

// Seeded random, so the sketch wobbles the same way on every rebuild.
function mulberry(a) {
  return () => {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// Hand-drawn circle: slightly out of round, drawn a bit past its start.
function sketchCurve(r, start, arc, half, seed) {
  const rand = mulberry(seed);
  const over = half ? 0.06 : 0.25 + rand() * 0.2;
  const s0 = start - (half ? 0.03 : 0), len = arc + over, n = half ? 40 : 72;
  const p1 = rand() * 6.28, p2 = rand() * 6.28, amp = 0.02 + rand() * 0.02;
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = s0 + i / n * len, k = i / n;
    const rr = r * (1 + amp * Math.sin(a * 2 + p1) + 0.01 * Math.sin(a * 5 + p2)) + (half ? 0 : k * 0.04);
    pts.push(new THREE.Vector3(Math.cos(a) * rr, 0.025 * Math.sin(a * 3 + p2), Math.sin(a) * rr));
  }
  return new THREE.CatmullRomCurve3(pts);
}

function disposeChildren(obj) {
  obj.children.forEach(o => { if (o.geometry !== sphereGeo) o.geometry.dispose(); o.material.dispose(); });
  obj.clear();
}

// Spiral: vertical lines around the axis that twist upwards.
// In graph mode the lines swing back and forth within their own half.
const tri = u => 1 - Math.abs(((u % 2) + 2) % 2 - 1);
function buildSpiral(world, g) {
  const { rV, hY } = world.model;
  if (!g.spiral) { g.spiral = new THREE.Group(); g.group.add(g.spiral); }
  const half = state.mode === 'graph', n = state.lines;
  const start = g.side > 0 ? -Math.PI / 2 : Math.PI / 2;
  const curve = new THREE.CatmullRomCurve3(g.data.map(d => new THREE.Vector3(rV(d.value), hY(d.year), 0)));
  const prof = curve.getPoints(140);
  const y0 = prof[0].y, y1 = prof[prof.length - 1].y;
  const base = new THREE.Color(g.color);
  for (let k = 0; k < n; k++) {
    const pts = prof.map(p => {
      const t = (p.y - y0) / (y1 - y0);
      const a = half
        ? start + Math.PI * tri(k / Math.max(1, n - 1) + state.twist * 2 * t)
        : k / n * Math.PI * 2 + state.twist * Math.PI * 2 * t;
      return new THREE.Vector3(Math.cos(a) * p.x, p.y, Math.sin(a) * p.x);
    });
    const mat = state.sketch
      ? new THREE.MeshBasicMaterial({ color: 0x111111 })
      : new THREE.MeshStandardMaterial({ color: base, roughness: 0.4, emissive: base, emissiveIntensity: 0.15 });
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 140, Math.max(0.006, state.thick * (state.sketch ? 0.2 : 0.3)), 5, false), mat);
    m.userData = { g, d: null };
    g.spiral.add(m); world.pickables.push(m);
  }
}

export function buildMarks(world) {
  const { glaciers, rings, pickables } = world;
  const sketch = state.sketch;
  pickables.length = 0;
  glaciers.forEach(g => { if (g.spiral) disposeChildren(g.spiral); });

  if (state.style === 'spiral') {
    rings.forEach(R => disposeChildren(R.holder));
    glaciers.forEach(g => buildSpiral(world, g));
    return;
  }

  rings.forEach((R, idx) => {
    disposeChildren(R.holder);
    const mat = sketch
      ? new THREE.MeshBasicMaterial({ color: 0x111111 })
      : new THREE.MeshStandardMaterial({ color: R.c, roughness: 0.35, metalness: 0.1, emissive: R.c, emissiveIntensity: 0.12 });
    // Graph mode: only the glacier's own half. Vadret left (x<0), Fee right (x>0).
    const half = state.mode === 'graph';
    const start = half ? (R.g.side > 0 ? -Math.PI / 2 : Math.PI / 2) : 0;
    const arc = half ? Math.PI : Math.PI * 2;
    let m;
    if (state.style === 'ring' && sketch) {
      const curve = sketchCurve(R.r, start, arc, half, idx * 7 + 3);
      m = new THREE.Mesh(new THREE.TubeGeometry(curve, half ? 60 : 110, Math.max(0.006, state.thick * 0.22), 5, false), mat);
    } else if (state.style === 'ring') {
      m = new THREE.Mesh(new THREE.TorusGeometry(R.r, state.thick, 14, half ? 64 : 120, arc), mat);
      m.rotation.set(Math.PI / 2, 0, start);
    } else {
      const n = half ? Math.max(3, Math.round(state.dots / 2) + 1) : state.dots, s = state.thick * (sketch ? 0.9 : 1.5);
      const rand = mulberry(idx * 11 + 5), jit = sketch ? 0.03 : 0;
      m = new THREE.InstancedMesh(sphereGeo, mat, n);
      for (let i = 0; i < n; i++) {
        const a = half ? start + i / (n - 1) * arc : i / n * arc;
        const rr = R.r * (1 + (rand() - 0.5) * jit * 2);
        dummy.position.set(Math.cos(a) * rr, (rand() - 0.5) * jit, Math.sin(a) * rr);
        dummy.scale.setScalar(s * (1 + (rand() - 0.5) * jit * 8)); dummy.updateMatrix();
        m.setMatrixAt(i, dummy.matrix);
      }
      m.instanceMatrix.needsUpdate = true;
    }
    m.userData = { g: R.g, d: R.d };
    R.holder.add(m); pickables.push(m);
  });
}
