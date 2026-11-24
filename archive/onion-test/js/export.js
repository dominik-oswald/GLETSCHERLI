// "Als Bild zum Drucken": renders the current view at high resolution,
// draws the HTML labels onto it and shows the image in an overlay.
import { state } from './state.js';

export function initExport(world, labels) {
  const { stage, renderer, scene, camera } = world;
  const shot = document.getElementById('shot'), shotImg = document.getElementById('shotImg');

  document.getElementById('shotClose').onclick = () => { shot.hidden = true; };
  shot.addEventListener('click', e => { if (e.target === shot) shot.hidden = true; });

  document.getElementById('bShot').onclick = async () => {
    try { await document.fonts.load('20px "Architects Daughter"'); } catch (e) {}
    const w = stage.clientWidth, h = stage.clientHeight, pr = renderer.getPixelRatio();
    renderer.setPixelRatio(3); renderer.setSize(w, h, false);
    renderer.render(scene, camera);
    const src = renderer.domElement;
    const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
    const ctx = c.getContext('2d');
    ctx.fillStyle = state.sketch ? '#ffffff' : '#0b1119'; ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(src, 0, 0);
    const k = c.width / w;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    labels.forEach(l => {
      if (l.el.style.display === 'none') return;
      const cs = getComputedStyle(l.el);
      ctx.font = `${cs.fontWeight} ${parseFloat(cs.fontSize) * k}px ${cs.fontFamily}`;
      ctx.fillStyle = cs.color;
      const txt = cs.textTransform === 'uppercase' ? l.el.textContent.toUpperCase() : l.el.textContent;
      ctx.fillText(txt, parseFloat(l.el.style.left) * k, parseFloat(l.el.style.top) * k);
    });
    renderer.setPixelRatio(pr); renderer.setSize(w, h, false);
    shotImg.src = c.toDataURL('image/png');
    shot.hidden = false;
  };
}
