// HTML layer over the canvas: the custom circular cursor (always exactly at the
// pointer), the pins left on the selected glaciers, the tooltip and projected
// labels. Everything moves with transform only.

const $ = id => document.getElementById(id);
const v = new THREE.Vector3(), right = new THREE.Vector3(), ground = new THREE.Vector3();

export function createOverlay(stage, camera) {
  const cursor = $('cursor'), tip = $('tip');
  const pins = [];   // created as needed, one per shown glacier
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
    // one pin per selected glacier, on its ground point
    pinsAt(list) {
      while (pins.length < list.length) {
        const el = document.createElement('div'); el.className = 'pin'; document.body.appendChild(el); pins.push(el);
      }
      pins.forEach((pin, i) => {
        const g = list[i], s = g && project(ground.set(g.x, 0, g.z));
        pin.classList.toggle('on', !!s);
        if (s) place(pin, s.x, s.y);
      });
    },
    tipAt(html, x, y) {
      if (tip.innerHTML !== html) tip.innerHTML = html;
      const w = tip.offsetWidth, h = tip.offsetHeight;   // keep it on screen
      place(tip, Math.min(x + 18, stage.clientWidth - w - 8), Math.min(y + 18, stage.clientHeight - h - 8));
      tip.classList.add('on');
    },
    tipOff() { tip.classList.remove('on'); },
    // graph labels; the graph decides where each one sits (or hides it)
    labels(graph) {
      right.setFromMatrixColumn(camera.matrixWorld, 0).setY(0).normalize();
      graph.labels.forEach(l => {
        const p = graph.labelPos(l, right), s = p && project(p);
        l.el.classList.toggle('on', !!s);
        if (!s) return;
        const dx = l.align === 'right' ? -l.el.offsetWidth : l.align === 'center' ? -l.el.offsetWidth / 2 : 0;
        place(l.el, s.x + dx, s.y - l.el.offsetHeight / 2 + (l.dy || 0));
      });
    },
  };
}
