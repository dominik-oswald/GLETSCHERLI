// Camera rig. The camera sits on a sphere around a target:
//   map view:    straight above the map centre (the map reads as a flat 2D map)
//   detail view: low and in front of the selected glacier (the map is a tilted baseplate)
// Moving between them is what makes the map "tilt backwards".
import { FOV, GRAPH, DETAIL_POLAR } from './config.js';

const TOP = 0.0001;   // polar angle of the top view (0 is a singularity for lookAt)

export function createCamera(renderer, plate) {
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 400);
  const controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enabled = false;
  controls.enableDamping = true; controls.dampingFactor = 0.09;
  controls.enablePan = false;
  controls.minPolarAngle = 0.15; controls.maxPolarAngle = 86 * Math.PI / 180;
  controls.rotateSpeed = 0.6;

  const tanHalf = () => Math.tan(FOV * Math.PI / 360);
  const rig = { target: new THREE.Vector3(), polar: TOP, azimuth: 0, radius: 30, shift: 0 };
  const size = { w: 1, h: 1 };

  function apply(r = rig) {
    const s = Math.sin(r.polar);
    camera.position.set(
      r.target.x + r.radius * s * Math.sin(r.azimuth),
      r.target.y + r.radius * Math.cos(r.polar),
      r.target.z + r.radius * s * Math.cos(r.azimuth));
    camera.lookAt(r.target);
    // shift (px): move the picture up, to centre it in the space above a bottom panel
    if (r.shift > 0.5) camera.setViewOffset(size.w, size.h, 0, r.shift, size.w, size.h);
    else camera.clearViewOffset();
  }

  // Leave room for the header (top) and the legend/panel (bottom).
  function mapView() {
    const t = tanHalf();
    const radius = Math.max((plate.d / 2) / (t * 0.78), (plate.w / 2) / (t * camera.aspect * 0.92));
    return { target: new THREE.Vector3(0, 0, 0), polar: TOP, azimuth: 0, radius, shift: 0 };
  }
  // reservedPx: height of a panel covering the bottom of the screen (narrow layouts)
  function detailView(g, reservedPx = 0) {
    const t = tanHalf(), free = Math.max(0.4, (size.h - reservedPx) / size.h);
    const radius = Math.max((GRAPH.height * 0.66) / (t * free), (GRAPH.radius * 1.7) / (t * camera.aspect));
    return { target: new THREE.Vector3(g.x, GRAPH.height * 0.48, g.z), polar: DETAIL_POLAR, azimuth: 0, radius, shift: reservedPx / 2 };
  }

  // Current rig read back from the camera (after the user orbited).
  function current() {
    const off = new THREE.Vector3().subVectors(camera.position, controls.target);
    const sph = new THREE.Spherical().setFromVector3(off);
    return { target: controls.target.clone(), polar: sph.phi, azimuth: sph.theta, radius: sph.radius, shift: rig.shift };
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
      shift: a.shift + (b.shift - a.shift) * t,
    };
  }

  function set(r) {
    Object.assign(rig, { target: r.target.clone(), polar: r.polar, azimuth: r.azimuth, radius: r.radius, shift: r.shift });
    apply();
    controls.target.copy(rig.target);
  }

  function resize(w, h) {
    size.w = w; size.h = h;
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  function enableOrbit(on) {
    controls.enabled = on;
    if (on) {
      controls.target.copy(rig.target);
      controls.minDistance = rig.radius * 0.55; controls.maxDistance = rig.radius * 1.8;
      controls.update();
    }
  }

  return { camera, controls, mapView, detailView, current, mix, set, resize, enableOrbit };
}
