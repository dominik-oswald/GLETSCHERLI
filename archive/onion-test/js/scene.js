// three.js setup: renderer, camera, lights, floor grid, one group per glacier
// (axis, ring holders, translucent hull, profile line) and the centre divider.
// Rings/dots/spirals themselves are built in marks.js.
import { H, RMAX } from './config.js';
import { state } from './state.js';

export function createWorld(stage, model) {
  const { glaciers, Y0, Y1, hY, rV } = model;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  stage.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
  camera.position.set(0, 3.5, 17);

  const controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.target.set(0, 0, 0);
  controls.autoRotate = true; controls.autoRotateSpeed = 0.8;
  controls.minDistance = 6; controls.maxDistance = 160;

  scene.add(new THREE.HemisphereLight(0xcfe6ff, 0x101820, 0.9));
  const key = new THREE.DirectionalLight(0xffffff, 0.9); key.position.set(5, 10, 7); scene.add(key);

  // Floor grid
  const grid = new THREE.GridHelper(16, 16, 0x22303f, 0x18222e);
  grid.position.y = -H / 2 - 0.4; scene.add(grid);

  // One group per glacier
  const rings = [];
  glaciers.forEach(g => {
    const grp = new THREE.Group();
    const base = new THREE.Color(g.color);

    // Axis
    const axis = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, H + 0.8, 8),
      new THREE.MeshBasicMaterial({ color: 0x3a4a5c }));
    grp.add(axis);

    // Ring holders: an empty group per year; marks.js fills them.
    g.data.forEach(d => {
      const t = (d.year - Y0) / (Y1 - Y0);
      const c = base.clone().lerp(new THREE.Color(0xffffff), t * 0.45);
      const holder = new THREE.Group();
      holder.position.y = hY(d.year);
      grp.add(holder);
      rings.push({ g, d, c, holder, r: rV(d.value) });
    });

    // Hull: surface of revolution through the rings (Catmull-Rom smoothed), full and half
    const curve = new THREE.CatmullRomCurve3(g.data.map(d => new THREE.Vector3(rV(d.value), hY(d.year), 0)));
    const prof = curve.getPoints(120).map(p => new THREE.Vector2(Math.max(p.x, 0.05), p.y));
    const skinMat = new THREE.MeshStandardMaterial({ color: base, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false, roughness: 0.6 });
    const skinFull = new THREE.Mesh(new THREE.LatheGeometry(prof, 96), skinMat);
    // Lathe: x = sin(phi) * r  ->  right half phi 0..PI, left half PI..2PI
    const skinHalf = new THREE.Mesh(new THREE.LatheGeometry(prof, 48, g.side > 0 ? 0 : Math.PI, Math.PI), skinMat);
    grp.add(skinFull, skinHalf);

    // Profile line (as in the sketch)
    const lineGeo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(120).map(p => new THREE.Vector3(p.x, p.y, 0)));
    const line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: base }));
    grp.add(line);

    // Ink line for sketch style
    const lineTube = new THREE.Mesh(new THREE.TubeGeometry(curve, 200, 0.016, 5, false), new THREE.MeshBasicMaterial({ color: 0x111111 }));
    grp.add(lineTube);

    Object.assign(g, { group: grp, axis, skinFull, skinHalf, line, lineTube, targetX: 0 });
    scene.add(grp);
  });

  // Centre divider (graph mode only): vertical plane through the axis
  const divider = new THREE.Group();
  const divW = (RMAX + 0.6) * 2, divH = H + 0.8;
  const divPlane = new THREE.Mesh(new THREE.PlaneGeometry(divW, divH),
    new THREE.MeshBasicMaterial({ color: 0xdfe9f3, transparent: true, opacity: 0.05, side: THREE.DoubleSide, depthWrite: false }));
  divPlane.rotation.y = Math.PI / 2;
  const divEdge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(divW, divH)),
    new THREE.LineBasicMaterial({ color: 0x5b6f85 }));
  divEdge.rotation.y = Math.PI / 2;
  const divAxis = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, divH, 8), new THREE.MeshBasicMaterial({ color: 0xdfe9f3 }));
  divider.add(divPlane, divEdge, divAxis);
  scene.add(divider);

  return {
    stage, renderer, scene, camera, controls, grid,
    divider: { group: divider, plane: divPlane, edge: divEdge, axis: divAxis },
    glaciers, rings, model,
    pickables: [],   // meshes the tooltip can hit; filled by marks.js
  };
}

// Show/hide and recolour static parts according to mode and style.
export function applyVisibility(world) {
  const { divider, grid, glaciers } = world;
  const graph = state.mode === 'graph', sketch = state.sketch;
  divider.group.visible = graph;
  divider.plane.visible = !sketch;
  divider.edge.material.color.set(sketch ? 0x111111 : 0x5b6f85);
  divider.axis.material.color.set(sketch ? 0x111111 : 0xdfe9f3);
  grid.visible = !sketch;
  document.body.classList.toggle('sketch', sketch);
  glaciers.forEach(g => {
    g.skinFull.visible = state.skinOn && !graph && !sketch;
    g.skinHalf.visible = state.skinOn && graph && !sketch;
    g.axis.material.color.set(sketch ? 0x111111 : 0x3a4a5c);
    // Profile line: in graph mode on the outer side, otherwise facing the neighbour
    g.line.scale.x = g.lineTube.scale.x = graph ? g.side : -g.side;
    g.line.visible = !sketch; g.lineTube.visible = sketch;
  });
}
