// The map on the ground plane: country plate with a background dot grid and
// outline, and one triangle per glacier (the glacier's marker). tilt
// (0 = top view, 1 = baseplate) stands the triangles up as the map tilts back.
// Sizes come from MAP and MOUNT in config.js (editable in the admin panel; the
// map is rebuilt after a change).
import { MAP, MOUNT, BASEMAP, LV95_EXTENT } from './config.js';
import { bind, unbind } from './tokens.js';

const Y_LINE = 0.001, Y_DOT = 0.004;

// ---------- swisstopo base map ----------
// The tiles covering LV95_EXTENT are drawn into one canvas, cut exactly to the
// extent (one canvas per tile level, kept across map rebuilds). Tiles arrive one
// by one; subscribers hear about each, and about the end ({ ok: tiles loaded }).
const basemaps = {};
function loadBasemap(z) {
  if (basemaps[z]) return basemaps[z];
  const res = BASEMAP.res[z], T = BASEMAP.tile * res, { e0, e1, n0, n1 } = LV95_EXTENT, O = BASEMAP.origin;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round((e1 - e0) / res); canvas.height = Math.round((n1 - n0) / res);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);   // white = paper until a tile lands
  const bm = { canvas, subs: new Set(), ok: 0, done: false };
  const c0 = Math.floor((e0 - O.e) / T), c1 = Math.floor((e1 - O.e) / T);
  const r0 = Math.floor((O.n - n1) / T), r1 = Math.floor((O.n - n0) / T);
  let left = (c1 - c0 + 1) * (r1 - r0 + 1);
  const finish = () => { if (--left === 0) { bm.done = true; bm.subs.forEach(f => f(bm)); } };
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      ctx.drawImage(img, (O.e + c * T - e0) / res, (n1 - (O.n - r * T)) / res);
      bm.ok++; bm.subs.forEach(f => f(bm)); finish();
    };
    img.onerror = finish;
    img.src = BASEMAP.url.replace('{z}', z).replace('{x}', c).replace('{y}', r);
  }
  return (basemaps[z] = bm);
}

// The map recoloured by the theme: white -> map-paper, black -> map-ink
function basemapMaterial(texture, colors) {
  const u = k => ({ value: colors[colors.push(bind(new THREE.Color(), k)) - 1] });
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: texture }, cPaper: u('mapPaper'), cInk: u('mapInk') },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform sampler2D map; uniform vec3 cPaper; uniform vec3 cInk; varying vec2 vUv;
      void main(){
        float l = dot(texture2D(map, vUv).rgb, vec3(0.299, 0.587, 0.114));
        gl_FragColor = vec4(mix(cInk, cPaper, l), 1.0);
      }`,
    side: THREE.DoubleSide,
  });
}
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

export function createMap(scene, model, renderer) {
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

  // ---------- swisstopo base map (replaces plate, grid and outline once a tile is in) ----------
  let offBasemap = () => {}, texture = null;
  if (MAP.basemap && BASEMAP.res[MAP.basemapZoom]) {
    const bm = loadBasemap(MAP.basemapZoom);
    texture = new THREE.CanvasTexture(bm.canvas);
    texture.anisotropy = renderer?.capabilities.getMaxAnisotropy() ?? 1;
    const geo = new THREE.PlaneGeometry(model.plate.w, model.plate.d); geo.rotateX(-Math.PI / 2); geos.push(geo);   // uv v = 1 at the north edge
    const mat = basemapMaterial(texture, colors); mats.push(mat);
    const base = new THREE.Mesh(geo, mat); base.visible = false;
    group.add(base);
    const show = b => {
      texture.needsUpdate = true;
      const on = b.ok > 0;   // nothing loaded (offline, blocked): keep the plain plate
      base.visible = on; plate.visible = grid.visible = outline.visible = !on;
    };
    bm.subs.add(show); offBasemap = () => bm.subs.delete(show);
    if (bm.ok) show(bm);
  }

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
  let lastKey = '', tiltNow = 0, yawNow = 0, dirty = true;

  function writeStates() {
    order.forEach((gi, slot) => { stateAttr.array[slot] = stateOf(glaciers[gi]); });
    stateAttr.needsUpdate = true;
  }

  function update(tilt, camera, target) {
    dir.copy(camera.position).sub(target); dir.y = 0;
    if (dir.lengthSq() < 1e-8) dir.set(0, 0, 1);
    dir.normalize();
    const yaw = Math.atan2(dir.x, dir.z);
    const key = tilt.toFixed(4) + ':' + yaw.toFixed(4);
    if (key === lastKey && !dirty) return;
    lastKey = key; dirty = false; tiltNow = tilt; yawNow = yaw;
    // Flat (top view): painter's order, no depth writes (they are coplanar).
    // Standing: solid, they hide what is behind them.
    tris.material.depthWrite = tilt > 0.5;
    order.sort((a, b) => (glaciers[a].x * dir.x + glaciers[a].z * dir.z) - (glaciers[b].x * dir.x + glaciers[b].z * dir.z));
    const lie = -Math.PI / 2 * (1 - tilt);   // -90°: lying flat, apex pointing away from the camera
    const k = 1 + (MOUNT.standScale - 1) * tilt;   // smaller when standing
    order.forEach((gi, slot) => {
      const g = glaciers[gi];
      o.position.set(g.x, Y_LINE, g.z);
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
    // Centre of a glacier's triangle (for picking), wherever the tilt has it
    centroid(g, out = new THREE.Vector3()) {
      const lie = -Math.PI / 2 * (1 - tiltNow), k = 1 + (MOUNT.standScale - 1) * tiltNow;
      const h = heights[glaciers.indexOf(g)] * k / 3;
      return out.set(g.x + Math.sin(lie) * Math.sin(yawNow) * h, Math.cos(lie) * h, g.z + Math.sin(lie) * Math.cos(yawNow) * h);
    },
    dispose() {
      scene.remove(group);
      offBasemap(); texture?.dispose();
      geos.forEach(x => x.dispose()); mats.forEach(x => x.dispose());
      grid.dispose(); tris.dispose();
      unbind(colors);
    },
  };
}
