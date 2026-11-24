// The dot map on the ground plane: country plate with a background dot grid and
// outline, one solid mountain triangle and one dot per glacier, red markers for
// the selection. tilt (0 = top view, 1 = baseplate) stands the triangles up.
import { DOT_R, MOUNT, GRID_KM } from './config.js';
import { C, bind } from './tokens.js';

const Y_LINE = 0.001, Y_DOT = 0.004;

// Even-odd point in polygon
function inside(x, z, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c;
  }
  return c;
}

// Solid fill with a thin edge in the plate colour, so overlapping triangles stay
// readable as separate peaks. The edge width is constant in pixels (fwidth).
function mountainMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { fill: { value: bind(new THREE.Color(), 'mount') }, edge: { value: bind(new THREE.Color(), 'plate') } },
    vertexShader: `
      attribute vec3 bary; varying vec3 vB;
      void main(){ vB = bary; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform vec3 fill; uniform vec3 edge; varying vec3 vB;
      void main(){
        float m = min(min(vB.x, vB.y), vB.z);
        float t = smoothstep(0.0, fwidth(m) * 1.4, m);
        gl_FragColor = vec4(mix(edge, fill, t), 1.0);
      }`,
    side: THREE.DoubleSide,
    extensions: { derivatives: true },
  });
}

export function createMap(scene, model) {
  const group = new THREE.Group();
  scene.add(group);
  const disc = new THREE.CircleGeometry(1, 20); disc.rotateX(-Math.PI / 2);

  // ---------- Plate, background dot grid, outline ----------
  const shape = new THREE.Shape(model.outline.map(([x, z]) => new THREE.Vector2(x, z)));
  const plateGeo = new THREE.ShapeGeometry(shape, 1); plateGeo.rotateX(Math.PI / 2);
  const plate = new THREE.Mesh(plateGeo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  bind(plate.material.color, 'plate'); plate.renderOrder = 0;

  const step = GRID_KM * model.kmToWorld, pts = [];
  const xs = model.outline.map(p => p[0]), zs = model.outline.map(p => p[1]);
  for (let z = Math.min(...zs) + step / 2; z < Math.max(...zs); z += step)
    for (let x = Math.min(...xs) + step / 2; x < Math.max(...xs); x += step)
      if (inside(x, z, model.outline)) pts.push([x, z]);
  const grid = new THREE.InstancedMesh(disc, new THREE.MeshBasicMaterial({ depthWrite: false }), pts.length);
  bind(grid.material.color, 'grid'); grid.renderOrder = 1;
  const o = new THREE.Object3D();
  pts.forEach(([x, z], i) => { o.position.set(x, Y_LINE * 0.5, z); o.scale.setScalar(step * 0.12); o.updateMatrix(); grid.setMatrixAt(i, o.matrix); });

  const outline = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(model.outline.map(([x, z]) => new THREE.Vector3(x, Y_LINE, z))), new THREE.LineBasicMaterial());
  bind(outline.material.color, 'outline'); outline.renderOrder = 1;
  group.add(plate, grid, outline);

  // ---------- Mountains: one solid triangle per glacier ----------
  const glaciers = model.glaciers;
  const triGeo = new THREE.BufferGeometry();
  triGeo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0, 1, 0], 3));
  triGeo.setAttribute('bary', new THREE.Float32BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 1], 3));
  const mountains = new THREE.InstancedMesh(triGeo, mountainMaterial(), glaciers.length);
  mountains.renderOrder = 2;
  const heights = glaciers.map(g => MOUNT.hMin + Math.min(1, Math.sqrt((g.area ?? 0) / MOUNT.areaMax)) * (MOUNT.hMax - MOUNT.hMin));
  group.add(mountains);

  // ---------- Glacier dots ----------
  function dots(list, opacity) {
    const m = new THREE.InstancedMesh(disc, new THREE.MeshBasicMaterial({ transparent: opacity < 1, opacity, depthWrite: false }), list.length);
    bind(m.material.color, 'primary');
    list.forEach((g, i) => { o.position.set(g.x, Y_DOT, g.z); o.scale.setScalar(DOT_R); o.rotation.set(0, 0, 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    m.renderOrder = 3;
    group.add(m);
  }
  dots(glaciers.filter(g => !g.selectable), 0.4);
  dots(glaciers.filter(g => g.selectable), 1);

  // Selection markers (up to two)
  const markers = [0, 1].map(() => {
    const m = new THREE.Mesh(disc, new THREE.MeshBasicMaterial({ depthWrite: false }));
    bind(m.material.color, 'accent'); m.renderOrder = 4; m.visible = false; m.scale.setScalar(DOT_R * 1.35);
    group.add(m);
    return m;
  });

  // ---------- Triangles follow tilt and view direction ----------
  const dir = new THREE.Vector3(), order = glaciers.map((_, i) => i);
  let lastKey = '';
  function update(tilt, camera, target) {
    dir.copy(camera.position).sub(target); dir.y = 0;
    if (dir.lengthSq() < 1e-8) dir.set(0, 0, 1);
    dir.normalize();
    const yaw = Math.atan2(dir.x, dir.z);
    const key = tilt.toFixed(4) + ':' + yaw.toFixed(4);
    if (key === lastKey) return;
    lastKey = key;
    // Flat (top view): painter's order, no depth writes (they are coplanar).
    // Standing: solid, they hide what is behind them.
    mountains.material.depthWrite = tilt > 0.5;
    order.sort((a, b) => (glaciers[a].x * dir.x + glaciers[a].z * dir.z) - (glaciers[b].x * dir.x + glaciers[b].z * dir.z));
    const lie = -Math.PI / 2 * (1 - tilt);   // -90°: lying flat, apex pointing away from the camera
    order.forEach((gi, slot) => {
      const g = glaciers[gi];
      o.position.set(g.x, Y_LINE, g.z);
      o.rotation.set(lie, yaw, 0, 'YXZ');
      o.scale.set(MOUNT.base, heights[gi], 1);
      o.updateMatrix();
      mountains.setMatrixAt(slot, o.matrix);
    });
    mountains.instanceMatrix.needsUpdate = true;
  }

  return {
    group, update,
    select(list) {
      markers.forEach((m, i) => {
        const g = list[i];
        m.visible = !!g;
        if (g) m.position.set(g.x, Y_DOT + 0.001, g.z);
      });
    },
  };
}
