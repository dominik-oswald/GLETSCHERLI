// Kapitel «Vergleich und Massstab» (V7, Aufbau nach dem Figma-Screen): oben mittig «Geschmolzenes Eis in:»,
// darunter riesig die Zeit und gross der Verlust, dann die Szene (Eiswürfel neben Mensch, Auto, Bus, Haus …),
// unten der Vergleich in Worten und «Woher kommt diese Zahl?».
// Die Zeit springt beim Scrollen in festen Stufen: 1 Minute → 1 Stunde → 1 Tag → 1 Woche → 1 Monat → 1 Jahr,
// danach das schlimmste Messjahr. Grundlage: Eisverlust im letzten Messjahr = Wasserschicht × Fläche ÷
// Eisdichte (scripts/analyse.py → v6.scale). Der Würfel gleitet weich (eigene Bildschleife, schläft im Stillstand).

import { VOLUMES as V } from '../config.js';
import { createScene, overtaken } from './scene.js';
import { fmt, fmtMeters, fmtVolume, splitWords, prefersReducedMotion } from '../util.js';
import { L } from '../i18n.js';

const YEAR_S = 365.25 * 24 * 3600;
const STOPS = [
  { s: 60, de: '1 Minute', en: '1 minute' },
  { s: 3600, de: '1 Stunde', en: '1 hour' },
  { s: 86400, de: '1 Tag', en: '1 day' },
  { s: 7 * 86400, de: '1 Woche', en: '1 week' },
  { s: 30.44 * 86400, de: '1 Monat', en: '1 month' },
  { s: YEAR_S, de: '1 Jahr', en: '1 year' },
];
const times = (n) => (n < 10 ? fmt(n, 1) : fmt(n));
const fold = (n) => `${times(n)}${L('-mal', ' times')}`;

/** Passender Vergleich zu einem Volumen (aus V2): { key: Objekt in der Grafik, text } */
export function compare(v) {
  if (v < 0.5 * V.car) return { key: 'car', text: L(`Das sind ${fmt(v * 1000 / 10)} Eimer voll.`, `That is ${fmt(v * 1000 / 10)} buckets full.`) };
  if (v < 2 * V.bus) return { key: 'car', text: L(`So viel passt in ${fmt(Math.max(1, v / V.car))} ${v / V.car < 1.5 ? 'Auto' : 'Autos'}.`, `That would fit into ${fmt(Math.max(1, v / V.car))} ${v / V.car < 1.5 ? 'car' : 'cars'}.`) };
  if (v < 2 * V.house) return { key: 'bus', text: L(`So viel passt in ${fmt(v / V.bus)} Busse.`, `That would fit into ${fmt(v / V.bus)} buses.`) };
  if (v < 2 * V.block) return { key: 'house', text: L(`Damit liessen sich ${fmt(v / V.house)} Einfamilienhäuser bis unters Dach füllen.`, `It could fill ${fmt(v / V.house)} detached houses up to the roof.`) };
  if (v < 5 * V.fieldArea) return { key: 'block', text: L(`Damit liessen sich ${times(v / V.block)} Wohnblöcke bis unters Dach füllen.`, `It could fill ${times(v / V.block)} apartment blocks up to the roof.`) };
  const stack = v / V.fieldArea;
  if (stack < V.towerHeight) return { key: 'field', text: L(`Auf einem Fussballfeld läge das Eis ${times(stack)} m hoch.`, `Spread over a football pitch, the ice would be ${times(stack)} m deep.`) };
  if (v < 2 * V.damConcrete) return { key: 'tower', text: L(`Auf ein Fussballfeld gestapelt, wäre das ${fold(stack / V.towerHeight)} so hoch wie der Prime Tower.`, `Stacked on a football pitch, it would be ${fold(stack / V.towerHeight)} as high as the Prime Tower.`) };
  if (v < V.lake) return { key: 'dam', text: L(`Das ist ${fold(v / V.damConcrete)} so viel wie aller Beton in der Staumauer Grande Dixence.`, `That is ${fold(v / V.damConcrete)} as much as all the concrete in the Grande Dixence dam.`) };
  return { key: 'dam', text: L(`Das ist ${fold(v / V.lake)} so viel, wie der Stausee hinter der Grande Dixence fasst.`, `That is ${fold(v / V.lake)} as much as the reservoir behind the Grande Dixence holds.`) };
}

export function scaleChapter({ G, short }) {
  const S6 = G.v6.scale;
  const rate = S6.ice_m3 / YEAR_S;
  const worst = S6.worst_year !== S6.year;
  const n = STOPS.length + (worst ? 1 : 0);
  const until = Array.from({ length: n }, (_, i) => (i === n - 1 ? 1.01 : (i + 1) / n));
  const reduce = prefersReducedMotion();

  let scene = null, el = null, lastStep = -1;
  // Ziel und angezeigter Wert, beide als log(Volumen). Das Ziel folgt dem Scroll stufenlos (siehe render),
  // die Bildschleife glättet nur noch die groben Schritte des Mausrads.
  let goal = null, shown = null, raf = 0, lastT = 0;
  const volAt = (k) => (k >= STOPS.length ? S6.worst_ice_m3 : rate * STOPS[k].s);
  const ease = (t) => t * t * (3 - 2 * t);

  function frame(now) {
    raf = 0;
    const dt = lastT ? Math.min(0.1, (now - lastT) / 1000) : 0;
    lastT = now;
    if (shown == null || reduce) shown = goal;
    else shown += (goal - shown) * (1 - Math.exp(-dt / 0.07));
    if (Math.abs(goal - shown) < 0.002) shown = goal;
    const v = Math.exp(shown);
    const { settled } = scene.update(v, compare(v).key, reduce ? 0 : dt);
    if (shown !== goal || !settled) raf = requestAnimationFrame(frame);
    else lastT = 0;
  }

  /** Kopf und Vergleich für Stufe i setzen (nur beim Wechsel) */
  function writeStep(i) {
    const isWorst = i >= STOPS.length;
    const v = isWorst ? S6.worst_ice_m3 : rate * STOPS[i].s;
    const edge = Math.cbrt(v);
    const ref = overtaken(edge);
    el.kicker.innerHTML = isWorst
      ? L('<span class="hot">Geschmolzenes Eis</span> im Rekordjahr', '<span class="hot">Ice melted</span> in the record year')
      : L('<span class="hot">Geschmolzenes Eis</span> in', '<span class="hot">Ice melted</span> in');
    splitWords(el.time, isWorst ? String(S6.worst_year) : L(STOPS[i].de, STOPS[i].en));
    requestAnimationFrame(() => requestAnimationFrame(() => el.time.classList.add('in')));
    el.loss.textContent = L(`${fmtVolume(v)} Eis`, `${fmtVolume(v)} of ice`);
    if (isWorst) {
      const k = S6.worst_ice_m3 / S6.ice_m3;
      el.sub.textContent = k >= 1.95
        ? L(`${fmt(k, 1)}-mal so viel wie der ${short} ${S6.year} verlor`, `${fmt(k, 1)} times as much as the ${short} lost in ${S6.year}`)
        : L(`${fmt((k - 1) * 100)} % mehr als der ${short} ${S6.year} verlor`, `${fmt((k - 1) * 100)} % more than the ${short} lost in ${S6.year}`);
    } else {
      el.sub.textContent = L(`beim ${short}, gerechnet mit dem Verlust von ${S6.year}`, `from the ${short}, based on its loss in ${S6.year}`);
    }
    const higher = ref ? `, ${L(ref.phrase, ref.phraseEn)}` : '';
    el.compare.innerHTML = `${compare(v).text} ${L(`Als Würfel: <b>${fmtMeters(edge)} Kante</b>${higher}.`, `As a cube: <b>${fmtMeters(edge)} along each edge</b>${higher}.`)}`;
  }

  return {
    id: 'scale', view: null, layout: 'center', height: n * 62,
    steps: Array.from({ length: n }, () => ({})), until,
    guideLabel: L('Woher kommt diese Zahl?', 'Where does this number come from?'),
    guide: [
      `Die Massenbilanz von ${S6.year} (${fmt(S6.annual_mm)} mm Wasser) mal die Fläche (${fmt(S6.area_km2, S6.area_km2 < 1 ? 3 : 1)} km²) ergibt das verlorene Wasser. Geteilt durch die Eisdichte (850 kg/m³) wird daraus Eis. Verteilt aufs Jahr ergibt das ${fmt(rate, rate < 1 ? 3 : 1)} m³ Eis pro Sekunde. Die Würfelkante ist die dritte Wurzel des Volumens, darum wächst der Würfel langsamer als die Zahl.`,
      `The ${S6.year} mass balance (${fmt(S6.annual_mm)} mm of water) times the area (${fmt(S6.area_km2, S6.area_km2 < 1 ? 3 : 1)} km²) gives the water lost. Divided by the ice density (850 kg/m³) that becomes ice. Spread over the year that is ${fmt(rate, rate < 1 ? 3 : 1)} m³ of ice per second. The cube edge is the cube root of the volume, so the cube grows more slowly than the number.`,
    ],
    mount(box, api) {
      box.replaceChildren();
      el = api.el;
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('aria-hidden', 'true');
      box.append(svg);
      scene = createScene(svg, { center: true });
      shown = null; lastStep = -1;
    },
    resize() { shown = null; if (scene && goal != null && !raf) raf = requestAnimationFrame(frame); },
    render(p) {
      if (!scene) return;
      // Lage zwischen den Stufen: in jedem Abschnitt erst stehen (erste Hälfte), dann gleitet der Würfel mit
      // dem Scroll zur nächsten Stufe (zweite Hälfte). Kopf und Zahl zeigen die Stufe, der der Würfel am nächsten ist.
      const pos = Math.min(p, 0.9999) * n;
      const i = Math.floor(pos), t = pos - i;
      const q = Math.min(n - 1, i + (i < n - 1 ? ease(Math.max(0, (t - 0.5) / 0.5)) : 0));
      const a = Math.floor(q), f = q - a;
      goal = Math.log(volAt(a)) + (f > 0 ? (Math.log(volAt(a + 1)) - Math.log(volAt(a))) * f : 0);
      const label = Math.round(q);
      if (label !== lastStep) { lastStep = label; writeStep(label); }
      if (!raf) raf = requestAnimationFrame(frame);
    },
    destroy() { cancelAnimationFrame(raf); raf = 0; },
  };
}
