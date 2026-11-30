// The map on the ground plane: country plate with a background dot grid and
// outline, and one triangle per glacier (the glacier's marker). tilt
// (0 = top view, 1 = baseplate) stands the triangles up as the map tilts back.
// Sizes come from MAP and MOUNT in config.js (editable in the admin panel; the
// map is rebuilt after a change).
import { MAP, MOUNT } from './config.js';
import { bind, unbind } from './tokens.js';

const Y_LINE = 0.001, Y_DOT = 0.004;
const STATE = { other: 0, glacier: 1, hot: 2 };   // triangle colour: no length data / selectable / selected or hovered

function inside(x, z, poly) {   // even-odd point in polygon
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c;
  }
  return c;
}

// Two faces split at the ridge (lit left, shaded right) so the triangle reads as
// a small 3D mountain, plus a thin edge in the plate colour so overlapping
// triangles stay apart. The edge width is constant in pixels (fwidth).
function triangleMaterial(colors) {
  const u = k => ({ value: colors[colors.push(bind(new THREE.Color(), k)) - 1] });
  return new THREE.ShaderMaterial({
    uniforms: { cOther: u('mount'), cGlacier: u('glacier'), cHot: u('accent'), cEdge: u('plate') },
    vertexShader: `
      attribute vec3 bary; attribute float state;
      varying vec3 vB; varying float vSide; varying float vState;
      void main(){
        vB = bary; vSide = position.x; vState = state;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 cOther; uniform vec3 cGlacier; uniform vec3 cHot; uniform vec3 cEdge;
      varying vec3 vB; varying float vSide; varying float vState;
      void main(){
        vec3 base = vState < 0.5 ? cOther : (vState < 1.5 ? cGlacier : cHot);
        vec3 col = vSide < 0.0 ? base : base * 0.66;
        float m = min(min(vB.x, vB.y), vB.z);
        gl_FragColor = vec4(mix(cEdge, col, smoothstep(0.0, fwidth(m) * 1.4, m)), 1.0);
      }`,
    side: THREE.DoubleSide,
    extensions: { derivatives: true },
  });
}

export function createMap(scene, model) {
  const group = new THREE.Group();
  scene.add(group);
  const colors = [], geos = [], mats = [];
  const basic = (key, params = {}) => { const m = new THREE.MeshBasicMaterial(params); colors.push(bind(m.color, key)); mats.push(m); return m; };
  const disc = new THREE.CircleGeometry(1, 20); disc.rotateX(-Math.PI / 2); geos.push(disc);
  const o = new THREE.Object3D();

  // ---------- Plate, background dot grid, outline ----------
  const plateGeo = new THREE.ShapeGeometry(new THREE.Shape(model.outline.map(([x, z]) => new THREE.Vector2(x, z))), 1);
  plateGeo.rotateX(Math.PI / 2); geos.push(plateGeo);
  const plate = new THREE.Mesh(plateGeo, basic('plate', { side: THREE.DoubleSide }));

  const step = MAP.gridKm * model.kmToWorld, pts = [];
  const xs = model.outline.map(p => p[0]), zs = model.outline.map(p => p[1]);
  for (let z = Math.min(...zs) + step / 2; z < Math.max(...zs); z += step)
    for (let x = Math.min(...xs) + step / 2; x < Math.max(...xs); x += step)
      if (inside(x, z, model.outline)) pts.push([x, z]);
  const grid = new THREE.InstancedMesh(disc, basic('grid', { depthWrite: false }), pts.length);
  grid.renderOrder = 1;
  pts.forEach(([x, z], i) => { o.position.set(x, Y_LINE * 0.5, z); o.scale.setScalar(step * MAP.gridDot); o.updateMatrix(); grid.setMatrixAt(i, o.matrix); });

  const lineGeo = new THREE.BufferGeometry().setFromPoints(model.outline.map(([x, z]) => new THREE.Vector3(x, Y_LINE, z))); geos.push(lineGeo);
  const lineMat = new THREE.LineBasicMaterial(); colors.push(bind(lineMat.color, 'outline')); mats.push(lineMat);
  const outline = new THREE.LineLoop(lineGeo, lineMat); outline.renderOrder = 1;
  group.add(plate, grid, outline);

  // ---------- Glacier triangles ----------
  const glaciers = model.glaciers, n = glaciers.length;
  const triGeo = new THREE.BufferGeometry(); geos.push(triGeo);
  triGeo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0, 1, 0], 3));
  triGeo.setAttribute('bary', new THREE.Float32BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 1], 3));
  const stateAttr = new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
  triGeo.setAttribute('state', stateAttr);
  const triMat = triangleMaterial(colors); mats.push(triMat);
  const tris = new THREE.InstancedMesh(triGeo, triMat, n);
  tris.renderOrder = 2;
  group.add(tris);
  const heights = glaciers.map(g => MOUNT.hMin + Math.min(1, Math.sqrt((g.area ?? 0) / MOUNT.areaMax)) * (MOUNT.hMax - MOUNT.hMin));

  // Optional dot at each triangle's foot
  if (MAP.showDots) {
    const dots = new THREE.InstancedMesh(disc, basic('primary', { depthWrite: false }), n);
    glaciers.forEach((g, i) => { o.position.set(g.x, Y_DOT, g.z); o.rotation.set(0, 0, 0); o.scale.setScalar(MAP.dotR); o.updateMatrix(); dots.setMatrixAt(i, o.matrix); });
    dots.renderOrder = 3; group.add(dots);
  }

  // ---------- State and layout ----------
  let selected = [], hovered = null;
  const stateOf = g => (selected.includes(g) || g === hovered ? STATE.hot : g.selectable ? STATE.glacier : STATE.other);
  const order = glaciers.map((_, i) => i);
  const dir = new THREE.Vector3();
  let lastKey = '', tiltNow = 0, yawNow = 0, liftNow = 0, dirty = true;
  let ground = null;   // per glacier: ground height with the 3D relief up (js/terrain.js), or null
  const baseY = gi => Y_LINE + (ground ? ground[gi] * liftNow : 0);

  function writeStates() {
    order.forEach((gi, slot) => { stateAttr.array[slot] = stateOf(glaciers[gi]); });
    stateAttr.needsUpdate = true;
  }

  // lift: 0..1, how far the 3D relief is raised (the triangles stand on it)
  function update(tilt, camera, target, lift = 0) {
    dir.copy(camera.position).sub(target); dir.y = 0;
    if (dir.lengthSq() < 1e-8) dir.set(0, 0, 1);
    dir.normalize();
    const yaw = Math.atan2(dir.x, dir.z);
    const key = tilt.toFixed(4) + ':' + yaw.toFixed(4) + ':' + lift.toFixed(4);
    if (key === lastKey && !dirty) return;
    lastKey = key; dirty = false; tiltNow = tilt; yawNow = yaw; liftNow = lift;
    // Flat (top view): painter's order, no depth writes (they are coplanar).
    // Standing: solid, they hide what is behind them.
    tris.material.depthWrite = tilt > 0.5;
    order.sort((a, b) => (glaciers[a].x * dir.x + glaciers[a].z * dir.z) - (glaciers[b].x * dir.x + glaciers[b].z * dir.z));
    const lie = -Math.PI / 2 * (1 - tilt);   // -90°: lying flat, apex pointing away from the camera
    const k = 1 + (MOUNT.standScale - 1) * tilt;   // smaller when standing
    order.forEach((gi, slot) => {
      const g = glaciers[gi];
      o.position.set(g.x, baseY(gi), g.z);
      o.rotation.set(lie, yaw, 0, 'YXZ');
      o.scale.set(MOUNT.base * k, heights[gi] * k, 1);
      o.updateMatrix();
      tris.setMatrixAt(slot, o.matrix);
    });
    tris.instanceMatrix.needsUpdate = true;
    writeStates();
  }

  return {
    update,
    select(list) { selected = list.slice(); dirty = true; },
    hover(g) { if (g !== hovered) { hovered = g; dirty = true; } },
    // 3D relief: ground height per glacier (fn(g) -> world y), or null for the flat map
    setGround(fn) { ground = fn ? glaciers.map(fn) : null; dirty = true; },
    // the flat plate and dot grid make way for the relief
    showPlate(on) { plate.visible = grid.visible = outline.visible = on; },
    // Centre of a glacier's triangle (for picking), wherever the tilt has it
    centroid(g, out = new THREE.Vector3()) {
      const lie = -Math.PI / 2 * (1 - tiltNow), k = 1 + (MOUNT.standScale - 1) * tiltNow;
      const gi = glaciers.indexOf(g), h = heights[gi] * k / 3;
      return out.set(g.x + Math.sin(lie) * Math.sin(yawNow) * h, baseY(gi) + Math.cos(lie) * h, g.z + Math.sin(lie) * Math.cos(yawNow) * h);
    },
    dispose() {
      scene.remove(group);
      geos.forEach(x => x.dispose()); mats.forEach(x => x.dispose());
      grid.dispose(); tris.dispose();
      unbind(colors);
    },
  };
}
