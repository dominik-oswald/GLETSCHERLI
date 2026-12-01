// Kapitel «Ein Jahr im Massstab» (aus V2): Beim Scrollen läuft die Zeit logarithmisch von 1 Sekunde bis
// 1 Jahr. Der Eiswürfel wächst mit, Referenzobjekte (Auto … Prime Tower … Grande Dixence) blenden ein.
// Grundlage: Eisverlust des Gletschers im letzten Messjahr = Wasserschicht × Fläche ÷ Eisdichte
// (scripts/analyse.py → v6.scale). Für den kleinen Pizol erscheinen von selbst nur kleine Objekte.
// Gegen Ruckeln: Der Scroll setzt nur ein Ziel. Eine eigene Bildschleife führt die Zeit (log) weich
// nach, auch wenn das Mausrad in groben Stufen scrollt, und schläft, sobald alles angekommen ist.

import { SCALE_SPAN, VOLUMES as V } from '../config.js';
import { createScene, overtaken } from './scene.js';
import { fmt, fmtMeters, fmtVolume, fmtDuration, lerp, clamp, prefersReducedMotion } from '../util.js';
import { L } from '../i18n.js';

const YEAR_S = 365.25 * 24 * 3600;
const times = (n) => (n < 10 ? fmt(n, 1) : fmt(n));
const fold = (n) => `<span class="nowrap">${times(n)}${L('-mal', ' times')}</span>`;

/** Passender Vergleich zu einem Volumen (aus V2): { key: Objekt in der Grafik, text } */
export function compare(v) {
  if (v < 0.5 * V.car) return { key: 'car', text: L(`Das ist ${fmt(v * 1000)} Liter Eis, etwa ${fmt(v * 1000 / 10)} Eimer voll.`, `That is ${fmt(v * 1000)} litres of ice, about ${fmt(v * 1000 / 10)} buckets full.`) };
  if (v < 2 * V.bus) return { key: 'car', text: L(`So viel passt in ${fmt(Math.max(1, v / V.car))} ${v / V.car < 1.5 ? 'Auto' : 'Autos'}.`, `That would fit into ${fmt(Math.max(1, v / V.car))} ${v / V.car < 1.5 ? 'car' : 'cars'}.`) };
  if (v < 2 * V.house) return { key: 'bus', text: L(`So viel passt in ${fmt(v / V.bus)} Busse.`, `That would fit into ${fmt(v / V.bus)} buses.`) };
  if (v < 2 * V.block) return { key: 'house', text: L(`Damit liessen sich ${fmt(v / V.house)} Einfamilienhäuser bis unters Dach füllen.`, `It could fill ${fmt(v / V.house)} detached houses up to the roof.`) };
  if (v < 5 * V.fieldArea) return { key: 'block', text: L(`Damit liessen sich ${times(v / V.block)} Wohnblöcke bis unters Dach füllen.`, `It could fill ${times(v / V.block)} apartment blocks up to the roof.`) };
  const stack = v / V.fieldArea;
  if (stack < V.towerHeight) return { key: 'field', text: L(`Auf einem Fussballfeld läge das Eis ${times(stack)} m hoch.`, `Spread over a football pitch, the ice would be ${times(stack)} m deep.`) };
  if (v < 2 * V.damConcrete) return { key: 'tower', text: L(`Auf ein Fussballfeld gestapelt, wäre das ${fold(stack / V.towerHeight)} so hoch wie der Prime Tower.`, `Stacked on a football pitch, it would be ${fold(stack / V.towerHeight)} as high as the Prime Tower.`) };
  if (v < V.lake) return { key: 'dam', text: L(`Das ist ${fold(v / V.damConcrete)} so viel wie aller Beton in der Staumauer Grande Dixence.`, `That is ${fold(v / V.damConcrete)} as much as all the concrete in the Grande Dixence dam.`) };
  return { key: 'dam', text: L(`Das ist ${fold(v / V.lake)} so viel, wie der Stausee hinter der Grande Dixence fasst.`, `That is ${fold(v / V.lake)} as much as the reservoir behind the Grande Dixence holds.`) };
}

export function scaleChapter({ G, short }) {
  const S6 = G.v6.scale;
  const rate = S6.ice_m3 / YEAR_S;
  const worst = S6.worst_year !== S6.year ? S6 : null;
  const steps = [
    { title: L('Ein Jahr im Massstab.', 'One year to scale.'), text: '', live: true },
  ];
  if (worst) {
    const k = S6.worst_ice_m3 / S6.ice_m3;
    const edge = Math.cbrt(S6.worst_ice_m3);
    const ref = overtaken(edge);
    const more = k >= 1.95
      ? L(`${fmt(k, 1)}-mal so viel wie ${S6.year}`, `${fmt(k, 1)} times as much as in ${S6.year}`)
      : L(`${fmt((k - 1) * 100)} % mehr als ${S6.year}`, `${fmt((k - 1) * 100)} % more than in ${S6.year}`);
    steps.push({
      title: L(`Und ${S6.worst_year}?`, `And ${S6.worst_year}?`),
      text: L(
        `Im schlimmsten Messjahr verlor der ${short} <b>${fmtVolume(S6.worst_ice_m3)}</b> Eis, ${more}. Als Würfel: ${fmtMeters(edge)} Kante${ref ? `, ${ref.phrase}` : ''}.`,
        `In its worst measured year the ${short} lost <b>${fmtVolume(S6.worst_ice_m3)}</b> of ice, ${more}. As a cube: ${fmtMeters(edge)} along each edge${ref ? `, ${ref.phraseEn}` : ''}.`,
      ),
    });
  }

  let scene = null, readout = null, capEl = null, lastKey = '', lastCap = '';
  const capFor = (yr) => L(`Eisverlust des ${short} im Jahr ${yr}, als Würfel neben bekannten Grössen`, `Ice lost by the ${short} in ${yr}, as a cube next to familiar sizes`);
  const reduce = prefersReducedMotion();
  // Ziel und angezeigter Wert, beide als log(Volumen)
  let goal = null, shown = null, worstMode = false, raf = 0, lastT = 0;

  function frame(now) {
    raf = 0;
    const dt = lastT ? Math.min(0.1, (now - lastT) / 1000) : 0;
    lastT = now;
    if (shown == null || reduce) shown = goal;
    else shown += (goal - shown) * (1 - Math.exp(-dt / 0.16));
    if (Math.abs(goal - shown) < 0.002) shown = goal;
    const v = Math.exp(shown);
    const like = compare(v);
    const { edge, settled } = scene.update(v, like.key, reduce ? 0 : dt);
    if (!worstMode) writeReadout(v, like, edge);
    if (shown !== goal || !settled) raf = requestAnimationFrame(frame);
    else lastT = 0;
  }
  function writeReadout(volume, like, edge) {
    const t = volume / rate;
    const dur = fmtDuration(t);
    const key = dur + like.key + fmtVolume(volume);
    if (key === lastKey) return;
    lastKey = key;
    const ref = overtaken(edge);
    const higher = ref ? `, ${L(ref.phrase, ref.phraseEn)}` : '';
    readout.innerHTML = L(
      `In ${dur} verliert der ${short} <b>${fmtVolume(volume)}</b> Eis. ${like.text} Als Würfel: ${fmtMeters(edge)} Kante${higher}.`,
      `In ${dur} the ${short} loses <b>${fmtVolume(volume)}</b> of ice. ${like.text} As a cube: ${fmtMeters(edge)} along each edge${higher}.`,
    );
  }

  return {
    id: 'scale', view: null, height: worst ? 420 : 360,
    caption: capFor(S6.year),
    guide: [
      `Die Massenbilanz von ${S6.year} (${fmt(S6.annual_mm)} mm Wasser) mal die Fläche (${fmt(S6.area_km2, S6.area_km2 < 1 ? 3 : 1)} km²) ergibt das verlorene Wasser. Geteilt durch die Eisdichte (850 kg/m³) wird daraus Eis. Die Würfelkante ist die dritte Wurzel des Volumens, darum wächst der Würfel langsamer als die Zahl.`,
      `The ${S6.year} mass balance (${fmt(S6.annual_mm)} mm of water) times the area (${fmt(S6.area_km2, S6.area_km2 < 1 ? 3 : 1)} km²) gives the water lost. Divided by the ice density (850 kg/m³) that becomes ice. The cube edge is the cube root of the volume, so the cube grows more slowly than the number.`,
    ],
    steps,
    until: worst ? [0.9, 1.01] : [1.01],
    mount(box, api) {
      box.replaceChildren();
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('aria-hidden', 'true');
      box.append(svg);
      scene = createScene(svg, { center: true });
      readout = api.textEl(0);
      capEl = box.parentElement.querySelector('.fig-cap');
      readout.classList.add('readout');
      lastKey = ''; lastCap = ''; shown = null;
    },
    resize() { shown = null; if (scene && goal != null && !raf) raf = requestAnimationFrame(frame); },
    render(p, i) {
      if (!scene) return;
      worstMode = i === 1 && !!worst;
      const cap = capFor(worstMode ? S6.worst_year : S6.year);
      if (cap !== lastCap) { capEl.textContent = cap; lastCap = cap; }
      // Zeit logarithmisch; die letzten Prozente bleibt das Jahr stehen
      const t = Math.exp(lerp(Math.log(SCALE_SPAN.from), Math.log(SCALE_SPAN.to), clamp(p / (worst ? 0.82 : 0.9))));
      goal = Math.log(worstMode ? S6.worst_ice_m3 : rate * t);
      if (!raf) raf = requestAnimationFrame(frame);
    },
  };
}
