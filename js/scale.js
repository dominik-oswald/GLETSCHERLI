// Kapitel 2: Massstab. Beim Scrollen läuft die Zeit logarithmisch von 1 Sekunde bis 1 Jahr,
// der Würfel wächst mit, die Kamera zoomt heraus, Referenzobjekte blenden ein.
// Der Text vergleicht jeweils mit dem Objekt, das zur Menge passt, und hebt es in der Grafik hervor.

import { TICKER, SCALE_SPAN, VOLUMES as V, SCALE_SOURCES } from './config.js';
import { createScene, overtaken } from './scene.js';
import { onScrollProgress, fmtDuration, fmtVolume, fmtMeters, fmt, fmt1, lerp, sourceItems } from './util.js';
import { L, onLang } from './i18n.js';

// Zahl mit einer Nachkommastelle, solange sie klein ist
const times = (n) => (n < 10 ? fmt1(n) : fmt(n));
// «6.2-mal» bzw. «6.2 times» nie umbrechen
const fold = (n) => `<span class="nowrap">${times(n)}${L('-mal', ' times')}</span>`;

/** Passender Vergleich zu einem Volumen: { key: Objekt in der Grafik, text } */
export function compare(v) {
  if (v < 2 * V.bus) return { key: 'car', text: L(`So viel passt in ${fmt(v / V.car)} Autos.`, `That would fit into ${fmt(v / V.car)} cars.`) };
  if (v < 2 * V.house) return { key: 'bus', text: L(`So viel passt in ${fmt(v / V.bus)} Busse.`, `That would fit into ${fmt(v / V.bus)} buses.`) };
  if (v < 2 * V.block) return { key: 'house', text: L(`Damit liessen sich ${fmt(v / V.house)} Einfamilienhäuser bis unters Dach füllen.`, `It could fill ${fmt(v / V.house)} detached houses up to the roof.`) };
  if (v < 5 * V.fieldArea) return { key: 'block', text: L(`Damit liessen sich ${times(v / V.block)} Wohnblöcke bis unters Dach füllen.`, `It could fill ${times(v / V.block)} apartment blocks up to the roof.`) };
  const stack = v / V.fieldArea; // Höhe, wenn alles auf einem Fussballfeld läge
  if (stack < V.towerHeight) return { key: 'field', text: L(`Auf einem Fussballfeld läge das Eis ${times(stack)}\u00a0m hoch.`, `Spread over a football pitch, the ice would be ${times(stack)}\u00a0m deep.`) };
  if (v < 2 * V.damConcrete) return { key: 'tower', text: L(`Auf ein Fussballfeld gestapelt, wäre das ${fold(stack / V.towerHeight)} so hoch wie der Prime Tower.`, `Stacked on a football pitch, it would be ${fold(stack / V.towerHeight)} as high as the Prime Tower.`) };
  if (v < V.lake) return { key: 'dam', text: L(`Das ist ${fold(v / V.damConcrete)} so viel wie aller Beton in der Staumauer Grande Dixence.`, `That is ${fold(v / V.damConcrete)} as much as all the concrete in the Grande Dixence dam.`) };
  return { key: 'dam', text: L(`Das ist ${fold(v / V.lake)} so viel, wie der Stausee hinter der Grande Dixence fasst.`, `That is ${fold(v / V.lake)} as much as the reservoir behind the Grande Dixence holds.`) };
}

export function initScale() {
  const section = document.querySelector('#scale');
  const scene = createScene(section.querySelector('[data-scene="scroll"]'), { center: true });
  const readout = section.querySelector('[data-scale-readout]');
  const rate = TICKER.rateM3PerSecond;
  let lastKey = '';

  const renderSources = () => { section.querySelector('[data-scale-sources]').innerHTML = sourceItems(SCALE_SOURCES); };
  renderSources();

  let progress = 0;
  function render(p) {
    progress = p;
    // Zeit logarithmisch; die letzten 10 % bleibt das Jahr stehen
    const t = Math.exp(lerp(Math.log(SCALE_SPAN.from), Math.log(SCALE_SPAN.to), Math.min(1, p / 0.9)));
    const volume = rate * t;
    const like = compare(volume);
    const edge = scene.update(volume, like.key);

    const dur = fmtDuration(t);
    if (dur + like.key === lastKey) return;
    lastKey = dur + like.key;
    const ref = overtaken(edge);
    const higher = ref ? `, ${L(ref.phrase, ref.phraseEn)}` : '';
    readout.innerHTML = L(
      `In ${dur} schmelzen <b>${fmtVolume(volume)}</b> Eis. ${like.text} Als Würfel: ${fmtMeters(edge)} Kante${higher}.`,
      `In ${dur}, <b>${fmtVolume(volume)}</b> of ice melt away. ${like.text} As a cube: ${fmtMeters(edge)} along each edge${higher}.`,
    );
  }
  onScrollProgress(section, render);

  window.addEventListener('resize', () => { lastKey = ''; });
  onLang(() => {
    renderSources();
    lastKey = '';
    render(progress);
  });
}
