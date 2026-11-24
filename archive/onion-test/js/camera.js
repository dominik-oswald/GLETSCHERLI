// Camera views: free orbit view and "Seitenansicht" (eye level, narrow lens),
// smooth transitions between them, and resizing.
import { H, RMAX, GAP } from './config.js';
import { state } from './state.js';

let tween = null;
const origin = new THREE.Vector3();

function sideTarget(world) {
  const fov = 14, t = Math.tan(fov * Math.PI / 360);
  const halfH = H / 2 + 1.5, halfW = state.mode === 'side' ? GAP + RMAX + 0.8 : RMAX + 1.4;
  const d = Math.max(halfH / t, halfW / (t * world.camera.aspect));
  const el = 5 * Math.PI / 180;
  return { pos: new THREE.Vector3(0, Math.sin(el) * d, Math.cos(el) * d), fov };
}

function freeTarget(world) {
  return { pos: new THREE.Vector3(0, 3.5, world.stage.clientWidth < 600 ? 24 : 17), fov: 40 };
}

const currentTarget = world => state.sideView ? sideTarget(world) : freeTarget(world);

// Animate the camera towards the view that matches state.sideView.
export function goToView(world) { tween = currentTarget(world); }

// Called every frame.
export function stepTween(world) {
  if (!tween) return;
  const { camera, controls } = world;
  camera.position.lerp(tween.pos, 0.09);
  camera.fov += (tween.fov - camera.fov) * 0.09;
  controls.target.lerp(origin, 0.09);
  camera.updateProjectionMatrix();
  if (camera.position.distanceTo(tween.pos) < 0.01 && Math.abs(camera.fov - tween.fov) < 0.01) {
    camera.position.copy(tween.pos); camera.fov = tween.fov; camera.updateProjectionMatrix(); tween = null;
  }
}

export function resize(world) {
  const { stage, renderer, camera } = world;
  const w = stage.clientWidth, h = stage.clientHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h;
  const t = currentTarget(world);
  camera.position.copy(t.pos); camera.fov = t.fov; tween = null;
  camera.updateProjectionMatrix();
}

export function initCamera(world) {
  // Dragging cancels a running transition.
  world.controls.addEventListener('start', () => { tween = null; });
  new ResizeObserver(() => resize(world)).observe(world.stage);
}
