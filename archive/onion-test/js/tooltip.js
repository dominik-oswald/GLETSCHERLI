// Hover tooltip: raycast against the marks, highlight the hit, show year and value.

export function initTooltip(world) {
  const { renderer, camera, pickables, model } = world;
  const tip = document.getElementById('tip');
  const ray = new THREE.Raycaster();
  const mouse = new THREE.Vector2();
  let hovered = null;

  renderer.domElement.addEventListener('pointermove', e => {
    mouse.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    ray.setFromCamera(mouse, camera);
    const hit = ray.intersectObjects(pickables.filter(m => m.userData.g.group.visible))[0];
    if (hovered && (!hit || hit.object !== hovered)) {
      hovered.scale.setScalar(1); hovered.material.emissiveIntensity = 0.12; hovered = null;
    }
    if (hit) {
      hovered = hit.object; hovered.material.emissiveIntensity = 0.6;
      const { g, d } = hovered.userData;
      tip.innerHTML = d ? `<b>${g.name}</b> · ${d.year} · Wert ${(d.value / model.maxV).toFixed(2)}` : `<b>${g.name}</b>`;
      tip.style.display = 'block';
      tip.style.left = (e.clientX + 14) + 'px';
      tip.style.top = (e.clientY + 14) + 'px';
    } else tip.style.display = 'none';
  });
  renderer.domElement.addEventListener('pointerleave', () => { tip.style.display = 'none'; });

  // Call after the marks are rebuilt (old meshes are gone).
  return { clear() { hovered = null; tip.style.display = 'none'; } };
}
