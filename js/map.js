// The dot map on the ground plane: country plate and outline, one mountain
// triangle and one dot per glacier, and a red marker for the selection.
// tilt (0 = top view, 1 = baseplate) stands the triangles up as the map tilts back.
import { DOT_MIN, DOT_K, MOUNT } from './config.js';
import { C } from './tokens.js';

const Y_PLATE = 0, Y_LINE = 0.001, Y_DOT = 0.003;

export function createMap(scene, model) {
  const group = new THREE.Group();
  scene.add(group);

  // ---------- Plate and outline ----------
  const shape = new THREE.Shape(model.outline.map(([x, z]) => new THREE.Vector2(x, z)));
  const plateGeo = new THREE.ShapeGeometry(shape, 1);
  plateGeo.rotateX(Math.PI / 2);   // shape x/y -> ground x/z
  const plate = new THREE.Mesh(plateGeo, new THREE.MeshBasicMaterial({ color: C.plate, side: THREE.DoubleSide }));
  plate.position.y = Y_PLATE; plate.renderOrder = 0;
  const linePts = model.outline.map(([x, z]) => new THREE.Vector3(x, Y_LINE, z));
  const outline = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(linePts), new THREE.LineBasicMaterial({ color: C.outline }));
  outline.renderOrder = 1;
  group.add(plate, outline);

  // ---------- Mountains: one triangle per glacier ----------
  // Base on local y = 0, apex up; drawn back to front without depth writes, so
  // overlapping triangles layer like a painted range instead of z-fighting.
  const glaciers = model.glaciers.filter(g => g.maslMax);
  const triGeo = new THREE.BufferGeometry();
  triGeo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0, 1, 0], 3));
  triGeo.setAttribute('color', new THREE.Float32BufferAttribute([...C.mountLo.toArray(), ...C.mountLo.toArray(), ...C.mountHi.toArray()], 3));
  const mountains = new THREE.InstancedMesh(triGeo,
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, depthWrite: false }), glaciers.length);
  mountains.renderOrder = 2;
  const heights = glaciers.map(g => {
    const t = Math.min(1, Math.max(0, (g.maslMax - MOUNT.mMin) / (MOUNT.mMax - MOUNT.mMin)));
    return MOUNT.hMin + t * (MOUNT.hMax - MOUNT.hMin);
  });
  group.add(mountains);

  // ---------- Dots ----------
  const disc = new THREE.CircleGeometry(1, 20); disc.rotateX(-Math.PI / 2);
  function dots(list, opacity) {
    const m = new THREE.InstancedMesh(disc, new THREE.MeshBasicMaterial({ color: C.primary, transparent: opacity < 1, opacity, depthWrite: false }), list.length);
    const o = new THREE.Object3D();
    list.forEach((g, i) => {
      o.position.set(g.x, Y_DOT, g.z); o.scale.setScalar(DOT_MIN + Math.sqrt(g.area) * DOT_K); o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.renderOrder = 3;
    group.add(m);
    return m;
  }
  dots(model.glaciers.filter(g => !g.selectable), 0.35);
  dots(model.glaciers.filter(g => g.selectable), 1);

  // Selection marker: a red dot over the chosen glacier
  const selected = new THREE.Mesh(disc, new THREE.MeshBasicMaterial({ color: C.accent, depthWrite: false }));
  selected.renderOrder = 4; selected.visible = false;
  group.add(selected);

  // ---------- Update the triangles for tilt and view direction ----------
  const o = new THREE.Object3D(), dir = new THREE.Vector3(), order = glaciers.map((_, i) => i);
  let lastKey = '';
  function update(tilt, camera, target) {
    // horizontal direction from target towards the camera; triangles face it
    dir.copy(camera.position).sub(target); dir.y = 0;
    if (dir.lengthSq() < 1e-8) dir.set(0, 0, 1);
    dir.normalize();
    const yaw = Math.atan2(dir.x, dir.z);
    const key = tilt.toFixed(4) + ':' + yaw.toFixed(4);
    if (key === lastKey) return;
    lastKey = key;
    // farther triangles first (painter's order); in the top view that is north first
    order.sort((a, b) => (glaciers[a].x * dir.x + glaciers[a].z * dir.z) - (glaciers[b].x * dir.x + glaciers[b].z * dir.z));
    const lie = -Math.PI / 2 * (1 - tilt);   // -90°: lying flat, apex pointing away from the camera (north)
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
    select(g) {
      selected.visible = !!g;
      if (g) { selected.position.set(g.x, Y_DOT + 0.001, g.z); selected.scale.setScalar(DOT_MIN + Math.sqrt(g.area) * DOT_K); }
    },
  };
}
