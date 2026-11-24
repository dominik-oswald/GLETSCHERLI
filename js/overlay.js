// HTML layer over the canvas: the custom circular cursor, the pin left on the
// selected glacier, the tooltip and projected labels. Everything moves with
// transform only.

const $ = id => document.getElementById(id);
const v = new THREE.Vector3(), right = new THREE.Vector3(), pos = new THREE.Vector3();

export function createOverlay(stage, camera) {
  const cursor = $('cursor'), pin = $('pin'), tip = $('tip');
  const place = (el, x, y) => { el.style.transform = `translate(${x}px, ${y}px)`; };

  // World point -> screen px (null when behind the camera)
  function project(p) {
    v.copy(p).project(camera);
    if (v.z > 1) return null;
    return { x: (v.x + 1) / 2 * stage.clientWidth, y: (1 - v.y) / 2 * stage.clientHeight };
  }

  return {
    project,
    cursorAt(x, y, hot) { place(cursor, x, y); cursor.classList.add('on'); cursor.classList.toggle('hot', !!hot); },
    cursorOff() { cursor.classList.remove('on'); },
    pinAt(p) {
      const s = p && project(p);
      pin.classList.toggle('on', !!s);
      if (s) place(pin, s.x, s.y);
    },
    tipAt(html, x, y) {
      if (tip.innerHTML !== html) tip.innerHTML = html;
      // keep the tooltip on screen
      const w = tip.offsetWidth, h = tip.offsetHeight;
      const tx = Math.min(x + 18, stage.clientWidth - w - 8), ty = Math.min(y + 18, stage.clientHeight - h - 8);
      place(tip, tx, ty); tip.classList.add('on');
    },
    tipOff() { tip.classList.remove('on'); },
    // Labels sit at base + camera-right * side * off
    labels(list) {
      right.setFromMatrixColumn(camera.matrixWorld, 0).setY(0).normalize();
      list.forEach(l => {
        pos.copy(l.base).addScaledVector(right, l.side * l.off);
        const s = l.shown !== false && project(pos);
        l.el.style.visibility = s ? 'visible' : 'hidden';
        if (s) place(l.el, s.x - (l.el.classList.contains('value') ? l.el.offsetWidth : 0), s.y - l.el.offsetHeight / 2);
      });
    },
  };
}
