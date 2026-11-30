// Kapitel 5: Modell, keine Messung. 100 Quadrate = Eisvolumen des Aletsch heute (Start der Rechnung 2017).
// Zahlen aus Jouvet & Huss (2019), siehe data/extern.json → aletsch_szenarien.
// Für sehr hohe Emissionen nennt die Studie keine Prozentzahl: dort zeigen wir keine Quadrate.

import { UnitGrid } from '../units.js';
import { L, onLang } from '../i18n.js';
import { svgEl } from '../util.js';

const SCENARIOS = {
  paris: {
    lost: 60,
    text: () => L('<strong>−60 %</strong>Volumen bis 2100, und 36 Prozent der Fläche. Selbst wenn die Pariser Klimaziele eingehalten werden.',
      '<strong>−60 %</strong>of the volume by 2100, and 36 per cent of the area. Even if the Paris climate targets are met.'),
  },
  mid: {
    lost: 75,
    text: () => L('<strong>−75 %</strong>im Median. Je nach Klimamodell liegt der Verlust zwischen 62 und 95 Prozent.',
      '<strong>−75 %</strong>in the median. Depending on the climate model, the loss lies between 62 and 95 per cent.'),
  },
  high: {
    lost: null,
    text: () => L('<strong>fast alles</strong>Nur kleine Eisreste in den höchsten Lagen bleiben. Die Studie nennt dazu keine Prozentzahl, darum zeigen wir hier keine Quadrate.',
      '<strong>almost everything</strong>Only small remnants of ice survive at the highest elevations. The study gives no percentage, so we draw no squares here.'),
  },
  now: {
    lost: 50,
    text: () => L('<strong>etwa die Hälfte</strong>ginge auch dann verloren, wenn das Klima so bliebe wie 2008 bis 2018. Dieser Teil ist schon festgelegt.',
      '<strong>about half</strong>would be lost even if the climate stayed as it was from 2008 to 2018. This part is already committed.'),
  },
};

export function initOutlook(root) {
  const svg = root.querySelector('[data-grid="scenario"]');
  const grid = new UnitGrid(svg, { cell: 20, gap: 4, interactive: false });
  grid.set(Array.from({ length: 100 }, (_, i) => ({ key: i, x: i % 10, y: Math.floor(i / 10) })));
  // Schraffur für «Modell: geht verloren»
  const pat = svgEl('pattern', { id: 'hatch', width: 5, height: 5, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, grid.defs);
  svgEl('rect', { width: 5, height: 5, fill: 'var(--paper-2)' }, pat);
  svgEl('line', { x1: 0, y1: 0, x2: 0, y2: 5, stroke: 'var(--ink-2)', 'stroke-width': 1.6 }, pat);

  const group = root.querySelector('[data-scenarios]');
  const textEl = root.querySelector('[data-scenario-text]');
  let current = 'paris';

  function draw() {
    const sc = SCENARIOS[current];
    grid.paint((it, i) => {
      if (sc.lost == null) return { stroke: 'var(--rule-2)', strokeWidth: 1.2, dash: '3 2.5' };
      return i < 100 - sc.lost ? { fill: 'var(--aletsch)' } : { fill: 'url(#hatch)', stroke: 'var(--ink-2)', strokeWidth: 1 };
    });
    svg.setAttribute('aria-label', sc.lost == null
      ? L('Keine Quadrate: Die Studie nennt für sehr hohe Emissionen keine Prozentzahl.', 'No squares: the study gives no percentage for very high emissions.')
      : L(`Modell: ${100 - sc.lost} von 100 Quadraten bleiben, ${sc.lost} gehen bis 2100 verloren.`, `Model: ${100 - sc.lost} of 100 squares remain, ${sc.lost} are lost by 2100.`));
    textEl.innerHTML = sc.text();   // fester Text aus diesem Modul, keine Daten von aussen
    for (const b of group.querySelectorAll('[data-sc]')) b.setAttribute('aria-checked', String(b.dataset.sc === current));
  }
  group.addEventListener('click', (e) => {
    const b = e.target.closest('[data-sc]');
    if (!b) return;
    current = b.dataset.sc;
    draw();
  });
  group.addEventListener('keydown', (e) => {
    const keys = Object.keys(SCENARIOS);
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!d) return;
    e.preventDefault();
    current = keys[(keys.indexOf(current) + d + keys.length) % keys.length];
    draw();
    group.querySelector(`[data-sc="${current}"]`).focus();
  });
  draw();
  onLang(draw);
}
