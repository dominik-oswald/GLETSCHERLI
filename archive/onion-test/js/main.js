// Entry point: load data, build the scene, wire up the UI, run the render loop.
import { DATA_FILE } from './config.js';
import { loadData } from './data.js';
import { createWorld } from './scene.js';
import { initCamera, resize, stepTween } from './camera.js';
import { buildMarks } from './marks.js';
import { createLabels, updateLabels } from './labels.js';
import { initTooltip } from './tooltip.js';
import { initExport } from './export.js';
import { initUI } from './ui.js';

const status = document.getElementById('status');

async function start() {
  const model = await loadData();
  status.hidden = true;

  const world = createWorld(document.getElementById('stage'), model);
  initCamera(world);
  const labels = createLabels(world);
  const tooltip = initTooltip(world);
  initExport(world, labels);

  const rebuild = () => { buildMarks(world); tooltip.clear(); };
  const ui = initUI(world, rebuild);
  ui.setMode('graph');
  resize(world);

  (function loop() {
    requestAnimationFrame(loop);
    world.glaciers.forEach(g => { g.group.position.x += (g.targetX - g.group.position.x) * 0.08; });
    stepTween(world);
    world.controls.update();
    world.renderer.render(world.scene, world.camera);
    updateLabels(world, labels);
  })();
}

start().catch(err => {
  console.error(err);
  status.classList.add('error');
  status.innerHTML = `Daten konnten nicht geladen werden (<code>${DATA_FILE}</code>).<br>${err.message}`;
});
