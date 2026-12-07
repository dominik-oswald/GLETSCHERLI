// Kapitel «Vergleich und Massstab» (V7, Aufbau nach dem Figma-Screen): oben mittig «So viel Eis verliere ich in:»,
// darunter riesig die Zeit und gross der Verlust, dann die Zeitachse (V8: welche Zeitspanne gerade gilt) und die
// Szene (Eiswürfel neben Mensch, Auto, Bus, Haus, Olympiabecken …), unten der Vergleich und «Woher kommt diese Zahl?».
// Die Zeit springt beim Scrollen in festen Stufen: 1 Minute → 1 Stunde → 1 Tag → 1 Woche → 1 Monat → 1 Jahr,
// danach das schlimmste Messjahr. Grundlage: Eisverlust im letzten Messjahr = Wasserschicht × Fläche ÷
// Eisdichte (scripts/analyse.py → v6.scale). Der Würfel gleitet weich (eigene Bildschleife, schläft im Stillstand).

import { VOLUMES as V } from '../config.js';
import { createScene, overtaken } from './scene.js';
import { fmt, fmtMeters, fmtVolume, splitWords, prefersReducedMotion } from '../util.js';
import { L } from '../i18n.js';

const YEAR_S = 365.25 * 24 * 3600;
const STOPS = [
  { s: 60, de: '1 Minute', en: '1 minute', short: ['1 Min.', '1 min'] },
  { s: 3600, de: '1 Stunde', en: '1 hour', short: ['1 Std.', '1 h'] },
  { s: 86400, de: '1 Tag', en: '1 day', short: ['1 Tag', '1 day'] },
  { s: 7 * 86400, de: '1 Woche', en: '1 week', short: ['1 Woche', '1 week'] },
  { s: 30.44 * 86400, de: '1 Monat', en: '1 month', short: ['1 Monat', '1 month'] },
  { s: YEAR_S, de: '1 Jahr', en: '1 year', short: ['1 Jahr', '1 year'] },
];
const times = (n) => (n < 10 ? fmt(n, 1) : fmt(n));
const fold = (n) => `${times(n)}${L('-mal', ' times')}`;

/** Passender Vergleich zu einem Volumen (aus V2): { key: Objekt in der Grafik, text } */
export function compare(v) {
  if (v < 0.5 * V.car) return { key: 'car', text: L(`Das sind ${fmt(v * 1000 / 10)} Eimer voll.`, `That is ${fmt(v * 1000 / 10)} buckets full.`) };
  if (v < 2 * V.bus) return { key: 'car', text: L(`So viel passt in ${fmt(Math.max(1, v / V.car))} ${v / V.car < 1.5 ? 'Auto' : 'Autos'}.`, `That would fit into ${fmt(Math.max(1, v / V.car))} ${v / V.car < 1.5 ? 'car' : 'cars'}.`) };
  if (v < 2 * V.house) return { key: 'bus', text: L(`So viel passt in ${fmt(v / V.bus)} Busse.`, `That would fit into ${fmt(v / V.bus)} buses.`) };
  if (v < 2 * V.block) return { key: 'house', text: L(`Damit liessen sich ${fmt(v / V.house)} Einfamilienhäuser bis unters Dach füllen.`, `It could fill ${fmt(v / V.house)} detached houses up to the roof.`) };
  if (v < 5 * V.block) return { key: 'block', text: L(`Damit liessen sich ${times(v / V.block)} Wohnblöcke bis unters Dach füllen.`, `It could fill ${times(v / V.block)} apartment blocks up to the roof.`) };
  // V8: Volumen mit Volumen vergleichen (Olympiabecken), nicht mit einer Fläche (Fussballfeld)
  const pools = L(`Damit liessen sich ${times(v / V.pool)} Olympiabecken füllen (je 2’500 m³).`, `It could fill ${times(v / V.pool)} Olympic pools (2,500 m³ each).`);
  if (v < 4e5) return { key: 'pool', text: pools };
  if (v < 2 * V.damConcrete) return { key: 'tower', text: pools };
  if (v < V.lake) return { key: 'dam', text: L(`Das ist ${fold(v / V.damConcrete)} so viel wie aller Beton in der Staumauer Grande Dixence.`, `That is ${fold(v / V.damConcrete)} as much as all the concrete in the Grande Dixence dam.`) };
  return { key: 'dam', text: L(`Das ist ${fold(v / V.lake)} so viel, wie der Stausee hinter der Grande Dixence fasst.`, `That is ${fold(v / V.lake)} as much as the reservoir behind the Grande Dixence holds.`) };
}

export function scaleChapter({ G }) {
  const S6 = G.v6.scale;
  const rate = S6.ice_m3 / YEAR_S;
  const worst = S6.worst_year !== S6.year;
  const n = STOPS.length + (worst ? 1 : 0);
  const until = Array.from({ length: n }, (_, i) => (i === n - 1 ? 1.01 : (i + 1) / n));
  const reduce = prefersReducedMotion();

  let scene = null, el = null, lastStep = -1, axis = null, jump = null;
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
      ? L('<span class="hot">So viel Eis</span> verlor ich im Rekordjahr', '<span class="hot">This much ice</span> I lost in my record year')
      : L('<span class="hot">So viel Eis</span> verliere ich in', '<span class="hot">This much ice</span> I lose in');
    splitWords(el.time, isWorst ? String(S6.worst_year) : L(STOPS[i].de, STOPS[i].en));
    requestAnimationFrame(() => requestAnimationFrame(() => el.time.classList.add('in')));
    el.loss.textContent = L(`${fmtVolume(v)} Eis`, `${fmtVolume(v)} of ice`);
    if (isWorst) {
      const k = S6.worst_ice_m3 / S6.ice_m3;
      el.sub.textContent = k >= 1.95
        ? L(`${fmt(k, 1)}-mal so viel, wie ich ${S6.year} verlor`, `${fmt(k, 1)} times as much as I lost in ${S6.year}`)
        : L(`${fmt((k - 1) * 100)} % mehr, als ich ${S6.year} verlor`, `${fmt((k - 1) * 100)} % more than I lost in ${S6.year}`);
    } else {
      el.sub.textContent = L(`im Schnitt, gerechnet mit meinem Verlust von ${S6.year}. Das Tempo bleibt gleich, nur die Zeitspanne wächst.`, `on average, based on my loss in ${S6.year}. The pace stays the same, only the time span grows.`);
    }
    const higher = ref ? `, ${L(ref.phrase, ref.phraseEn)}` : '';
    el.compare.innerHTML = `${compare(v).text} ${L(`Als Würfel: <b>${fmtMeters(edge)} Kante</b>${higher}.`, `As a cube: <b>${fmtMeters(edge)} along each edge</b>${higher}.`)}`;
  }

  /**
   * V8: Zeitachse unter dem Kopf. Gleich weite Stopps (wie der Scroll), Füllung und Marker folgen stufenlos q.
   * Ein Klick auf einen Stopp scrollt dorthin. Nur transform beim Scrollen, kein Layout.
   */
  function buildAxis(wrap) {
    if (!wrap) return null;
    wrap.replaceChildren();
    const labels = [...STOPS.map((t) => L(...t.short)), ...(worst ? [L(`Rekord ${S6.worst_year}`, `Record ${S6.worst_year}`)] : [])];
    const lab = document.createElement('span');
    lab.className = 'sc-axis-label';
    lab.textContent = L('Zeitspanne', 'Time span');
    const track = document.createElement('div');
    track.className = 'sc-axis-track';
    const fill = document.createElement('span');
    fill.className = 'sc-axis-fill';
    const mk = document.createElement('span');
    mk.className = 'sc-axis-mk';
    mk.innerHTML = '<i></i>';
    track.append(fill, mk);
    const stops = labels.map((t, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `sc-axis-stop${i >= STOPS.length ? ' is-record' : ''}`;
      b.style.setProperty('--p', String(i / (labels.length - 1)));
      b.innerHTML = `<i aria-hidden="true"></i><span>${t}</span>`;
      b.setAttribute('aria-label', L(`Zu ${t} springen`, `Jump to ${t}`));
      // Mitte des Stopps: dort steht der Würfel still (erste Hälfte des Abschnitts)
      b.addEventListener('click', () => jump?.((i + 0.25) / n));
      track.append(b);
      return b;
    });
    wrap.append(lab, track);
    return {
      at(f) { const v = Math.max(0, Math.min(1, f)).toFixed(4); fill.style.transform = `scaleX(${v})`; mk.style.transform = `translateX(${(v * 100).toFixed(2)}%)`; },
      current(i) { stops.forEach((b, k) => { b.classList.toggle('is-on', k === i); b.classList.toggle('is-past', k < i); }); },
    };
  }

  return {
    id: 'scale', view: null, layout: 'center', height: n * 62,
    steps: Array.from({ length: n }, () => ({})), until,
    guideLabel: L('Woher kommt diese Zahl?', 'Where does this number come from?'),
    guide: [
      `Meine Massenbilanz von ${S6.year} (${fmt(S6.annual_mm)} mm Wasser) mal meine Fläche (${fmt(S6.area_km2, S6.area_km2 < 1 ? 3 : 1)} km²) ergibt das Wasser, das ich verloren habe. Geteilt durch die Eisdichte (850 kg/m³) wird daraus Eis. Verteilt aufs Jahr sind das ${fmt(rate, rate < 1 ? 3 : 1)} m³ Eis pro Sekunde. Die Zeitachse zeigt, über welche Zeitspanne gerechnet wird. Die Würfelkante ist die dritte Wurzel des Volumens, darum wächst der Würfel langsamer als die Zahl. Gerundet, ohne Gewähr.`,
      `My ${S6.year} mass balance (${fmt(S6.annual_mm)} mm of water) times my area (${fmt(S6.area_km2, S6.area_km2 < 1 ? 3 : 1)} km²) gives the water I lost. Divided by the ice density (850 kg/m³) that becomes ice. Spread over the year that is ${fmt(rate, rate < 1 ? 3 : 1)} m³ of ice per second. The time axis shows which time span is used. The cube edge is the cube root of the volume, so the cube grows more slowly than the number. Rounded, no guarantee.`,
    ],
    mount(box, api) {
      box.replaceChildren();
      el = api.el;
      jump = api.jumpTo;
      axis = buildAxis(api.el.axis);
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
      if (label !== lastStep) { lastStep = label; writeStep(label); axis?.current(label); }
      axis?.at(q / (n - 1));
      if (!raf) raf = requestAnimationFrame(frame);
    },
    destroy() { cancelAnimationFrame(raf); raf = 0; },
  };
}
