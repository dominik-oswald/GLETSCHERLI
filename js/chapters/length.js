// Kapitel 2, Szene «Länge»: jede Messung der Gletscherzunge ein Quadrat, chronologisch.
// Gefüllt = zurückgegangen, hohl = vorgestossen, grau = unverändert.

import { UnitGrid } from '../units.js';
import { scene } from '../scene.js';
import { L, onLang } from '../i18n.js';
import { fmtDate, prefersReducedMotion } from '../util.js';
import { NAME, COLOR, m } from '../data.js';

const COLS = 19;

export function initLength(root, data) {
  const grids = {};
  for (const slug of ['aletsch', 'pizol']) {
    const g = data[slug];
    const obs = g.length;
    const grid = new UnitGrid(root.querySelector(`[data-grid="len-${slug}"]`), {
      cell: 16, gap: 4,
      label: () => L(
        `${NAME[slug]}: ${obs.length} Längenmessungen, ${count(obs).back} zurückgegangen, ${count(obs).fwd} vorgestossen, ${count(obs).zero} unverändert.`,
        `${NAME[slug]}: ${obs.length} length measurements, ${count(obs).back} retreated, ${count(obs).fwd} advanced, ${count(obs).zero} unchanged.`,
      ),
    });
    grid.set(obs.map((o, i) => ({
      key: o.to, x: i % COLS, y: Math.floor(i / COLS), o,
      tip: () => ({
        title: `${NAME[slug]}, ${L('Zunge', 'tongue')} ${o.year}`,
        rows: [
          [L('Zeitraum', 'Period'), `${fmtDate(o.from, o.date_exact)} ${L('bis', 'to')} ${fmtDate(o.to, o.date_exact)}`],
          [L('Änderung', 'Change'), m(o.dL_m, o.dL_m % 1 ? 1 : 0)],
          [L(`Seit ${obs[0].from.slice(0, 4)}`, `Since ${obs[0].from.slice(0, 4)}`), m(o.cumulative_m)],
        ],
        ask: {
          point: { glacier: slug, series: 'laenge', year: o.year },
          q: L(`Was ist ${o.year} mit deiner Zunge passiert?`, `What happened to your tongue in ${o.year}?`),
        },
      }),
    })));
    grids[slug] = grid;
  }

  const sums = () => {
    for (const slug of ['aletsch', 'pizol']) {
      const c = count(data[slug].length);
      root.querySelector(`[data-len-sum="${slug}"]`).textContent = L(
        `${c.back} zurück, ${c.fwd} vor${c.zero ? `, ${c.zero} gleich` : ''}`,
        `${c.back} back, ${c.fwd} forward${c.zero ? `, ${c.zero} same` : ''}`,
      );
    }
  };
  sums();
  onLang(sums);

  const still = prefersReducedMotion();
  const paint = (slug, mode) => grids[slug].paint((it, i) => {
    const d = it.o.dL_m;
    const empty = { stroke: 'var(--rule)', strokeWidth: 1, opacity: 0.8 };
    if (mode === 'empty') return empty;
    const base = d < 0 ? { fill: COLOR[slug] } : d > 0 ? { fill: 'var(--paper-2)', stroke: 'var(--ink)' } : { fill: 'var(--rule)' };
    base.delay = still || mode !== 'build' ? 0 : i * 9;
    if (mode === 'advances') base.opacity = d > 0 ? 1 : 0.16;
    return base;
  });

  const state = [
    () => { paint('aletsch', 'empty'); paint('pizol', 'empty'); },
    () => { paint('aletsch', 'build'); paint('pizol', 'empty'); },
    () => { paint('aletsch', 'show'); paint('pizol', 'build'); },
    () => { paint('aletsch', 'advances'); paint('pizol', 'advances'); },
  ];
  scene(root, (i) => state[i]?.());
}

function count(obs) {
  return {
    back: obs.filter((o) => o.dL_m < 0).length,
    fwd: obs.filter((o) => o.dL_m > 0).length,
    zero: obs.filter((o) => o.dL_m === 0).length,
  };
}

