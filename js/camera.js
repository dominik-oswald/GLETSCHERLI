// Camera rig. The camera sits on a sphere around a target:
//   map view:    straight above the map centre (the map reads as a flat 2D map)
//   detail view: low and in front of the selected glacier (the map is a tilted baseplate)
// Moving between them is what makes the map "tilt backwards".
import { FOV, GRAPH, DETAIL_POLAR, RELIEF } from './config.js';

const TOP = 0.0001;   // polar angle of the top view (0 is a singularity for lookAt)

// Distance between neighbouring graphs when three or more stand in a row
export const rowSpacing = () => GRAPH.width * 2.4;

export function createCamera(renderer, plate) {
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 400);
  const controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enabled = false;
  controls.enableDamping = true; controls.dampingFactor = 0.09;
  controls.enablePan = false;
  controls.minPolarAngle = 0.15; controls.maxPolarAngle = 86 * Math.PI / 180;
  controls.rotateSpeed = 0.6;
  controls.screenSpacePanning = false;   // pan along the ground (3D view only)

  const tanHalf = () => Math.tan(FOV * Math.PI / 360);
  const rig = { target: new THREE.Vector3(), polar: TOP, azimuth: 0, radius: 30, sx: 0, sy: 0 };
  const size = { w: 1, h: 1 };

  function apply(r = rig) {
    const s = Math.sin(r.polar);
    camera.position.set(
      r.target.x + r.radius * s * Math.sin(r.azimuth),
      r.target.y + r.radius * Math.cos(r.polar),
      r.target.z + r.radius * s * Math.cos(r.azimuth));
    camera.lookAt(r.target);
    // sx, sy (px): move the picture right / up, to centre it in the space beside
    // or above the detail panel
    if (Math.abs(r.sx) > 0.5 || Math.abs(r.sy) > 0.5) camera.setViewOffset(size.w, size.h, -r.sx, r.sy, size.w, size.h);
    else camera.clearViewOffset();
  }

  // Leave room for the header (top) and the legend/panel (bottom).
  function mapView() {
    const t = tanHalf();
    const radius = Math.max((plate.d / 2) / (t * 0.78), (plate.w / 2) / (t * camera.aspect * 0.92));
    return { target: new THREE.Vector3(0, 0, 0), polar: TOP, azimuth: 0, radius, sx: 0, sy: 0 };
  }
  // 3D view: the whole country from the south at an angle, so the relief shows
  function reliefView() {
    const m = mapView();
    return { target: new THREE.Vector3(0, 0, plate.d * 0.04), polar: RELIEF.polar, azimuth: 0, radius: m.radius * 0.92, sx: 0, sy: 0 };
  }
  // One glacier: from the south (azimuth 0). Two: from the side that shows them
  // next to each other (perpendicular to the line between them, from the south).
  // reserve: { left, bottom } px taken by the detail panel
  function detailView(list, reserve = { left: 0, bottom: 0 }) {
    const t = tanHalf();
    const free = Math.max(0.4, (size.h - reserve.bottom) / size.h);
    const freeW = Math.max(0.4, (size.w - reserve.left) / size.w);
    // Three or more: from the south, the graphs stand in a row (see rowSpacing)
    const [a, b] = list;
    let azimuth = 0, halfW = GRAPH.width * 1.7;
    const cx = d3.mean(list, g => g.x), cz = d3.mean(list, g => g.z);
    if (list.length === 2) {
      const dx = b.x - a.x, dz = b.z - a.z;
      azimuth = Math.atan2(dx, dz) + Math.PI / 2;
      if (Math.cos(azimuth) < 0) azimuth -= Math.PI;   // stay on the south side
      halfW += Math.hypot(dx, dz) / 2;
    } else if (list.length > 2) {
      const spreadX = d3.max(list, g => Math.abs(g.x - cx));
      halfW = Math.max(spreadX, (list.length * rowSpacing()) / 2) + GRAPH.width * 0.7;
    }
    const tall = GRAPH.lift + GRAPH.height;
    const radius = Math.max((tall * 0.6) / (t * free), halfW / (t * camera.aspect * freeW));
    return { target: new THREE.Vector3(cx, tall * 0.5, cz), polar: DETAIL_POLAR, azimuth, radius, sx: reserve.left / 2, sy: reserve.bottom / 2 };
  }

  // Current rig read back from the camera (after the user orbited).
  function current() {
    const off = new THREE.Vector3().subVectors(camera.position, controls.target);
    const sph = new THREE.Spherical().setFromVector3(off);
    return { target: controls.target.clone(), polar: sph.phi, azimuth: sph.theta, radius: sph.radius, sx: rig.sx, sy: rig.sy };
  }

  // Interpolated rig between a and b at t (0..1)
  function mix(a, b, t) {
    let da = b.azimuth - a.azimuth;
    da = Math.atan2(Math.sin(da), Math.cos(da));   // shortest way round
    return {
      target: a.target.clone().lerp(b.target, t),
      polar: a.polar + (b.polar - a.polar) * t,
      azimuth: a.azimuth + da * t,
      radius: a.radius + (b.radius - a.radius) * t,
      sx: a.sx + (b.sx - a.sx) * t,
      sy: a.sy + (b.sy - a.sy) * t,
    };
  }

  function set(r) {
    Object.assign(rig, { target: r.target.clone(), polar: r.polar, azimuth: r.azimuth, radius: r.radius, sx: r.sx, sy: r.sy });
    apply();
    controls.target.copy(rig.target);
  }

  function resize(w, h) {
    size.w = w; size.h = h;
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  // free: the 3D map view (zoom in close, pan); otherwise orbit around the graph
  function enableOrbit(on, free = false) {
    controls.enabled = on;
    controls.enablePan = on && free;
    if (on) {
      controls.target.copy(rig.target);
      controls.minDistance = rig.radius * (free ? 0.12 : 0.55); controls.maxDistance = rig.radius * (free ? 1.5 : 1.8);
      controls.update();
    }
  }

  return { camera, controls, mapView, reliefView, detailView, current, mix, set, resize, enableOrbit };
}
