// Kapitel «Vergleich und Massstab» (V7, Aufbau nach dem Figma-Screen): oben mittig «So viel Eis schmilzt bei mir in:»,
// darunter riesig die Zeit, gross der Verlust und ein klarer Satz (V9). Dann die Szene (Eiswürfel neben Mensch,
// Auto, Bus, Haus, Bundeshaus …), darunter die Zeitachse (V9: unter den Objekten, wächst mit dem Scroll).
// V9: Der Vergleich baut sich auf wie die anderen Diagramme:
//   0  nur der Würfel (V10: mittig), er wächst auf das Eis einer Minute
//   1  ein Mensch kommt dazu, der Würfel gleitet nach links   2  Auto und Bus kommen dazu
//   3–7  1 Stunde, 1 Tag, 1 Woche, 1 Monat, 1 Jahr (V10: erst jetzt erscheint die Zeitachse, mit «1 Min.»)
//   8  V10: der Würfel eines Jahres neben dem Burj Khalifa (828 m). V11: die Reihe bleibt, der Burj kommt nach der Staumauer
// Kein Rekordjahr mehr (2022 fällt hier weg).
// Grundlage: Eisverlust im letzten Messjahr = Wasserschicht × Fläche ÷
// Eisdichte (scripts/analyse.py → v6.scale). Der Würfel gleitet weich (eigene Bildschleife, schläft im Stillstand).

import { VOLUMES as V } from '../config.js';
import { createScene, overtaken } from './scene.js';
import { fmt, fmtMeters, fmtVolume, splitWords, prefersReducedMotion, clamp } from '../util.js';
import { L } from '../i18n.js';

const YEAR_S = 365.25 * 24 * 3600;
const STOPS = [
  { s: 60, de: '1 Minute', en: '1 minute', short: ['1 Min.', '1 min'], in: ['In einer Minute', 'In one minute'] },
  { s: 3600, de: '1 Stunde', en: '1 hour', short: ['1 Std.', '1 h'], in: ['In einer Stunde', 'In one hour'] },
  { s: 86400, de: '1 Tag', en: '1 day', short: ['1 Tag', '1 day'], in: ['An einem Tag', 'In one day'] },
  { s: 7 * 86400, de: '1 Woche', en: '1 week', short: ['1 Woche', '1 week'], in: ['In einer Woche', 'In one week'] },
  { s: 30.44 * 86400, de: '1 Monat', en: '1 month', short: ['1 Monat', '1 month'], in: ['In einem Monat', 'In one month'] },
  { s: YEAR_S, de: '1 Jahr', en: '1 year', short: ['1 Jahr', '1 year'], in: ['In einem Jahr', 'In one year'] },
];
// Schritte: Aufbau bei 1 Minute (Würfel, Mensch, Fahrzeuge), dann eine Zeitstufe pro Schritt
const PHASES = [
  { stop: 0, allow: [] }, { stop: 0, allow: ['person'] }, { stop: 0, allow: ['person', 'car', 'bus'] },
  { stop: 1 }, { stop: 2 }, { stop: 3 }, { stop: 4 }, { stop: 5 },
  // V11: der Burj Khalifa steht nicht mehr allein, er kommt in der Reihe direkt nach der Staumauer dazu
  { stop: 5, burj: true },
];
const AXIS_FROM = 3;   // V10: Zeitachse erst ab «1 Stunde»
const times = (n) => (n < 10 ? fmt(n, 1) : fmt(n));
const fold = (n) => `${times(n)}${L('-mal', ' times')}`;

/** Passender Vergleich zu einem Volumen (aus V2): { key: Objekt in der Grafik, text } */
export function compare(v) {
  if (v < 0.5 * V.car) return { key: 'car', text: L(`Das sind ${fmt(v * 1000 / 10)} Eimer voll.`, `That is ${fmt(v * 1000 / 10)} buckets full.`) };
  if (v < 2 * V.bus) {
    const c = Math.max(1, v / V.car), one = c < 1.05;
    return { key: 'car', text: L(`So viel passt in ${one ? 'ein Auto' : `${times(c)} Autos`}.`, `That would fit into ${one ? 'one car' : `${times(c)} cars`}.`) };
  }
  if (v < 2 * V.house) return { key: 'bus', text: L(`So viel passt in ${fmt(v / V.bus)} Busse.`, `That would fit into ${fmt(v / V.bus)} buses.`) };
  if (v < 2 * V.block) return { key: 'house', text: L(`Damit liessen sich ${fmt(v / V.house)} Einfamilienhäuser bis unters Dach füllen.`, `It could fill ${fmt(v / V.house)} detached houses up to the roof.`) };
  if (v < 0.5 * V.bundeshaus) return { key: 'block', text: L(`Damit liessen sich ${times(v / V.block)} Wohnblöcke bis unters Dach füllen.`, `It could fill ${times(v / V.block)} apartment blocks up to the roof.`) };
  // V10: Bundeshaus statt Olympiabecken, weiter Volumen mit Volumen (Gebäudevolumen 120’000 m³, BBL)
  const bh = v < 1.5 * V.bundeshaus
    ? L(`Damit liesse sich das Bundeshaus in Bern ${v < 0.95 * V.bundeshaus ? 'fast ' : ''}bis unters Dach füllen (rund 120’000 m³).`, `It could fill ${v < 0.95 * V.bundeshaus ? 'almost ' : ''}the Federal Palace in Bern up to the roof (about 120,000 m³).`)
    : L(`Damit liesse sich das Bundeshaus in Bern ${fold(v / V.bundeshaus)} bis unters Dach füllen (je rund 120’000 m³).`, `It could fill the Federal Palace in Bern ${fold(v / V.bundeshaus)} up to the roof (about 120,000 m³ each).`);
  if (v < 4e5) return { key: 'bundeshaus', text: bh };
  if (v < 2 * V.damConcrete) return { key: 'tower', text: bh };
  if (v < V.lake) return { key: 'dam', text: L(`Das ist ${fold(v / V.damConcrete)} so viel wie aller Beton in der Staumauer Grande Dixence.`, `That is ${fold(v / V.damConcrete)} as much as all the concrete in the Grande Dixence dam.`) };
  return { key: 'dam', text: L(`Das ist ${fold(v / V.lake)} so viel, wie der Stausee hinter der Grande Dixence fasst.`, `That is ${fold(v / V.lake)} as much as the reservoir behind the Grande Dixence holds.`) };
}

export function scaleChapter({ G }) {
  const S6 = G.v6.scale;
  const rate = S6.ice_m3 / YEAR_S;
  const n = PHASES.length;
  const until = Array.from({ length: n }, (_, i) => (i === n - 1 ? 1.01 : (i + 1) / n));
  const reduce = prefersReducedMotion();
  const volAt = (k) => rate * STOPS[k].s;
  const ease = (t) => t * t * (3 - 2 * t);

  let scene = null, el = null, lastStep = -1, axis = null, jump = null, allow = [], shift = 0, burj = false, keep = null;
  // Ziel und angezeigter Wert, beide als log(Volumen). Das Ziel folgt dem Scroll stufenlos (siehe render),
  // die Bildschleife glättet nur die groben Schritte des Mausrads.
  let goal = null, shown = null, raf = 0, lastT = 0;

  function frame(now) {
    raf = 0;
    // V14: erstes Bild nach dem Schlafen mit einem normalen Bildabstand, nicht 0: 0 hiess für die Szene «sofort ans
    // Ziel», darum sprang jede Änderung nach einer Pause, statt zu gleiten
    const dt = lastT ? Math.min(0.1, (now - lastT) / 1000) : 1 / 60;
    lastT = now;
    if (shown == null || reduce) shown = goal;
    else shown += (goal - shown) * (1 - Math.exp(-dt / 0.07));
    if (Math.abs(goal - shown) < 0.002) shown = goal;
    const v = Math.exp(shown);
    const cur = burj ? 'burj' : allow && !allow.length ? null : compare(v).key;
    const { settled } = scene.update(v, cur, reduce ? 0 : dt, allow, shift, burj ? ['burj'] : null, keep);
    if (shown !== goal || !settled) raf = requestAnimationFrame(frame);
    else lastT = 0;
  }

  /** Ein klarer Satz pro Schritt: wann, was, wie viel */
  function lineOf(i) {
    const ph = PHASES[i], k = ph.stop, v = volAt(k), edge = Math.cbrt(v);
    const ref = overtaken(edge);
    const higher = ref ? L(` Der Würfel ist ${ref.phrase}.`, ` The cube is ${ref.phraseEn}.`) : '';
    if (i === 0) return L(`${STOPS[0].in[0]} schmelzen bei mir <b>${fmtVolume(v)} Eis</b>. Als Würfel: <b>${fmtMeters(edge)} Kante</b>.`, `${STOPS[0].in[1]} <b>${fmtVolume(v)} of my ice</b> melts. As a cube: <b>${fmtMeters(edge)} along each edge</b>.`);
    if (i === 1) {
      return edge > 1.75
        ? L(`Zum Vergleich steht ein Mensch daneben, 1.75 m gross. Mein Würfel ist <b>${times(edge / 1.75)}-mal so hoch</b>.`, `For comparison, a person stands next to it, 1.75 m tall. My cube is <b>${times(edge / 1.75)} times as tall</b>.`)
        : L(`Zum Vergleich steht ein Mensch daneben, 1.75 m gross. Mein Würfel ist kleiner als er.`, `For comparison, a person stands next to it, 1.75 m tall. My cube is smaller.`);
    }
    if (i === 2) return `${compare(v).text}${higher}`;
    if (ph.burj) {
      // V10: Würfel eines Jahres neben dem höchsten Gebäude der Welt
      const pct = (edge / V.burj) * 100, p = pct < 10 ? fmt(pct, 1) : fmt(pct);
      return pct >= 50
        ? L(`Neben dem Burj Khalifa in Dubai, dem höchsten Gebäude der Welt (828&nbsp;m): Mein Würfel eines Jahres wäre <b>${fmtMeters(edge)} hoch</b>, ${p} % davon.`, `Next to the Burj Khalifa in Dubai, the tallest building in the world (828&nbsp;m): my cube of one year would be <b>${fmtMeters(edge)} tall</b>, ${p} % of it.`)
        : L(`Neben dem Burj Khalifa in Dubai, dem höchsten Gebäude der Welt (828&nbsp;m), reicht mein Würfel eines Jahres bis auf <b>${p} %</b> seiner Höhe (${fmtMeters(edge)}).`, `Next to the Burj Khalifa in Dubai, the tallest building in the world (828&nbsp;m), my cube of one year reaches <b>${p} %</b> of its height (${fmtMeters(edge)}).`);
    }
    const last = k === STOPS.length - 1 ? L(` Gerechnet mit meinem Verlust von ${S6.year}, gleichmässig übers Jahr verteilt.`, ` Based on my loss in ${S6.year}, spread evenly over the year.`) : '';
    return L(`${STOPS[k].in[0]} schmelzen <b>${fmtVolume(v)}</b>. ${compare(v).text}${last}`, `${STOPS[k].in[1]} <b>${fmtVolume(v)}</b> melts. ${compare(v).text}${last}`);
  }

  /** Kopf für Schritt i setzen (nur beim Wechsel) */
  function writeStep(i) {
    const k = PHASES[i].stop, v = volAt(k);
    el.kicker.innerHTML = L('<span class="hot">So viel Eis</span> schmilzt bei mir in', '<span class="hot">This much of my ice</span> melts in');
    if (el.time.dataset.k !== String(k)) {
      el.time.dataset.k = String(k);
      splitWords(el.time, L(STOPS[k].de, STOPS[k].en));
      requestAnimationFrame(() => requestAnimationFrame(() => el.time.classList.add('in')));
    }
    el.loss.textContent = L(`${fmtVolume(v)} Eis`, `${fmtVolume(v)} of ice`);
    el.line.innerHTML = lineOf(i);
  }

  /**
   * V9: Zeitachse unter den Objekten. Feste Plätze, aber nur erreichte Stopps sind sichtbar: Zuerst steht nur der
   * Strich bei 1 Min., die Linie zieht mit dem Scroll weiter, dann erscheinen Strich und Label von 1 Std. usw.
   * Ein Klick auf einen Stopp scrollt dorthin. Beim Scrollen nur transform und Klassen.
   */
  function buildAxis(wrap) {
    if (!wrap) return null;
    wrap.replaceChildren();
    wrap.setAttribute('aria-label', L('Zeitspanne', 'Time span'));
    const track = document.createElement('div');
    track.className = 'sc-axis-track';
    const fill = document.createElement('span');
    fill.className = 'sc-axis-fill';
    const mk = document.createElement('span');
    mk.className = 'sc-axis-mk';
    mk.innerHTML = '<i></i>';
    track.append(fill, mk);
    const N = STOPS.length;
    const stops = STOPS.map((t, k) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'sc-axis-stop';
      b.style.setProperty('--p', String(k / (N - 1)));
      b.innerHTML = `<i aria-hidden="true"></i><span>${L(...t.short)}</span>`;
      b.setAttribute('aria-label', L(`Zu ${t.de} springen`, `Jump to ${t.en}`));
      // «1 Min.» springt an den Anfang der Zeitstufen (dort steht die Achse noch bei 1 Minute)
      b.addEventListener('click', () => jump?.(k === 0 ? (AXIS_FROM + 0.02) / n : (k + 2 + 0.6) / n));
      track.append(b);
      return b;
    });
    wrap.append(track);
    return {
      at(q) {
        const f = Math.max(0, Math.min(1, q / (N - 1)));
        fill.style.transform = `scaleX(${f.toFixed(4)})`;
        mk.style.transform = `translateX(${(f * 100).toFixed(2)}%)`;
        stops.forEach((b, k) => {
          const on = q >= k - 0.02;
          if (b.classList.contains('is-reached') !== on) { b.classList.toggle('is-reached', on); b.tabIndex = on ? 0 : -1; }
        });
      },
      current(k) { stops.forEach((b, j) => b.classList.toggle('is-on', j === k)); },
      /** V10: die ganze Achse (mit «1 Min.») erst zeigen, wenn die Zeitstufen beginnen */
      show(on) { if (wrap.classList.contains('is-on') !== on) { wrap.classList.toggle('is-on', on); stops.forEach((b) => { if (!on) b.tabIndex = -1; }); } },
    };
  }

  return {
    id: 'scale', view: null, layout: 'center', height: n * 58,
    steps: Array.from({ length: n }, () => ({})), until,
    guideLabel: L('Woher kommt diese Zahl?', 'Where does this number come from?'),
    guide: [
      `Meine Massenbilanz von ${S6.year} (${fmt(S6.annual_mm)} mm Wasser) mal meine Fläche (${fmt(S6.area_km2, S6.area_km2 < 1 ? 3 : 1)} km²) ergibt das Wasser, das ich verloren habe. Geteilt durch die Eisdichte (850 kg/m³) wird daraus Eis. Gleichmässig aufs Jahr verteilt sind das ${fmt(rate, rate < 1 ? 3 : 1)} m³ Eis pro Sekunde. Die Würfelkante ist die dritte Wurzel des Volumens, darum wächst der Würfel langsamer als die Zahl. Gerundet, ohne Gewähr.`,
      `My ${S6.year} mass balance (${fmt(S6.annual_mm)} mm of water) times my area (${fmt(S6.area_km2, S6.area_km2 < 1 ? 3 : 1)} km²) gives the water I lost. Divided by the ice density (850 kg/m³) that becomes ice. Spread evenly over the year that is ${fmt(rate, rate < 1 ? 3 : 1)} m³ of ice per second. The cube edge is the cube root of the volume, so the cube grows more slowly than the number. Rounded, no guarantee.`,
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
    render(p, i) {
      if (!scene) return;
      const s0 = i > 0 ? until[i - 1] : 0, t = clamp((p - s0) / ((until[i] > 1 ? 1 : until[i]) - s0));
      const ph = PHASES[i];
      allow = ph.allow ?? null;
      // V14: Was im Aufbau schon da war, bleibt, bis es zu klein wird (vorher verschwand der Bus bei kleinen
      // Gletschern mit «1 Stunde» und kam später wieder)
      keep = i >= 2 ? ['person', 'car', 'bus'] : null;
      // V14: Auto und Bus nicht gleichzeitig: zuerst das Auto, ab der Hälfte des Schritts der Bus
      if (i === 2) allow = t < 0.45 ? ['person', 'car'] : ['person', 'car', 'bus'];
      burj = !!ph.burj;
      // V10: Würfel zuerst mittig, mit dem Menschen gleitet er nach links
      shift = i === 0 ? 0 : i === 1 ? ease(clamp(t / 0.5)) : 1;
      // Stufe q (0 … 5) stufenlos: Schritt 0 lässt den Würfel wachsen, ab Schritt 3 gleitet er in der ersten
      // Hälfte des Schritts von der vorigen Zeitstufe zur neuen
      let lv;
      if (i === 0) lv = Math.log(volAt(0)) + Math.log(0.004) * (1 - ease(clamp(t / 0.7)));
      else if (ph.stop === 0) lv = Math.log(volAt(0));
      // V14: Beim Burj bleibt der Würfel auf einem Jahr. Vorher wuchs er hier nochmals vom Monat zum Jahr: Er war kurz
      // klein, und bei kleinen Gletschern verschwand dabei die Staumauer, bis er wieder gross war.
      else if (ph.burj) lv = Math.log(volAt(ph.stop));
      else {
        const a = Math.log(volAt(ph.stop - 1)), b = Math.log(volAt(ph.stop));
        lv = a + (b - a) * ease(clamp(t / 0.5));
      }
      goal = lv;
      const q = ph.stop === 0 ? 0 : ph.burj ? ph.stop : ph.stop - 1 + ease(clamp(t / 0.5));
      if (i !== lastStep) { lastStep = i; writeStep(i); axis?.current(ph.stop); }
      axis?.show(i >= AXIS_FROM);
      axis?.at(q);
      if (!raf) raf = requestAnimationFrame(frame);
    },
    destroy() { cancelAnimationFrame(raf); raf = 0; },
  };
}
