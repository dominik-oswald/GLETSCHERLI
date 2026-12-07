// Unterseite Liveticker (V7, überarbeitet): fünf ruhige Abschnitte, je eine Aussage.
//   1  Die Zahl: Eis seit 2000, alle Schweizer Gletscher, hochgerechnet bis jetzt
//   2  Seit du hier bist (Figma): der Würfel wächst live neben Mensch, Auto, Bus …
//   3  Als Wasser: dieselbe Menge × 0.85, als Becken von der Grösse des Zürichsees
//   4  Im Takt: pro Sekunde, Tag, Jahr, je ein Vergleich
//   5  So ist gerechnet: drei Schritte, Hinweis, Quellen
// Zahlen: TICKER und WATER in js/config.js. «Seit du hier bist» zählt über beide Seiten (sessionStorage, ticker.js), beginnt beim Neuladen aber bei 0.

import { initLang, L, onLang } from './i18n.js';
import { TICKER, WATER } from './config.js';
import { tickerTotal, secondsHere, tickerNote, tickEvery } from './ticker.js';
import { createScene, overtaken } from './charts/scene.js';
import { compare } from './charts/scale.js';
import { fmt, fmtVolume, fmtMeters, sourceItems, h, prefersReducedMotion } from './util.js';

initLang();
const $ = (s) => document.querySelector(s);
const W = WATER.iceToWater;
const R = TICKER.rateM3PerSecond;
const DAY = 86400, YEAR = 365.25 * DAY;
const reduce = prefersReducedMotion();
if (reduce) document.documentElement.classList.add('reduce');

/** Wasser in Worten: km³ ab einer Milliarde m³ */
const fmtWater = (m3) => (m3 >= 1e9 ? `${fmt(m3 / 1e9, 2)} km³` : fmtVolume(m3));

// ---------- feste Texte (Sprache)
function staticTexts() {
  $('[data-tp-lead]').innerHTML = L(
    `Alle Schweizer Gletscher, hochgerechnet aus den Messungen. Jede Sekunde kommen rund <b>${R}&nbsp;m³</b> dazu.`,
    `All Swiss glaciers, estimated from the measurements. About <b>${R}&nbsp;m³</b> more every second.`,
  );
  // Im Takt: drei Spalten
  const pace = [
    { k: L('pro Sekunde', 'per second'), n: `${R} m³`, t: L(`= ${fmt(R * W / WATER.bathtub)} Badewannen Wasser`, `= ${fmt(R * W / WATER.bathtub)} bathtubs of water`) },
    { k: L('pro Tag', 'per day'), n: L(`${fmt(R * DAY / 1e6, 1)} Mio. m³`, `${fmt(R * DAY / 1e6, 1)} million m³`), t: L(`= ${fmt(R * DAY * W / WATER.pool)} Olympiabecken`, `= ${fmt(R * DAY * W / WATER.pool)} Olympic pools`) },
    { k: L('pro Jahr', 'per year'), n: `${fmt(R * YEAR / 1e9, 1)} km³`, t: L(`= ${fmt(R * YEAR * W / WATER.zurichsee * 100)} % des Zürichsees`, `= ${fmt(R * YEAR * W / WATER.zurichsee * 100)} % of Lake Zurich`) },
  ];
  $('[data-tp-pace]').replaceChildren(...pace.map((c) => {
    const el = h('div', { class: 'tp-pace-col' });
    el.append(h('p', { class: 'tp-pace-k' }, c.k), h('p', { class: 'tp-pace-n' }, c.n), h('p', { class: 'tp-pace-t' }, c.t));
    return el;
  }));
  // So ist gerechnet: drei Schritte
  const steps = [
    { y: L('2000 bis 2025', '2000 to 2025'), n: '≈ 30 km³', t: L('Eis haben die Schweizer Gletscher bis Ende 2025 verloren (GLAMOS).', 'of ice lost by Swiss glaciers by the end of 2025 (GLAMOS).') },
    { y: '2026', n: '+ 2.5 km³', t: L('kamen im Gletscherjahr 2026 dazu (GLAMOS, Universität Freiburg).', 'added in the glacier year 2026 (GLAMOS, University of Fribourg).') },
    { y: L('seit Oktober 2026', 'since October 2026'), n: `${R} m³/s`, t: L('Mit diesem Jahresmittel zählt der Ticker weiter, Sekunde für Sekunde.', 'The ticker counts on at this annual mean, second by second.') },
  ];
  $('[data-tp-steps]').replaceChildren(...steps.map((s) => {
    const li = h('li', { class: 'tp-step' });
    li.append(h('p', { class: 'tp-step-y' }, s.y), h('p', { class: 'tp-step-n' }, s.n), h('p', { class: 'tp-step-t' }, s.t));
    return li;
  }));
  $('[data-tp-note]').textContent = L(
    'Eine Hochrechnung, keine Messung, Angaben ohne Gewähr. Für Wasser rechnen wir Eis × 0.85 (Eis wiegt rund 850 kg pro m³, Huss 2013). Zürichsee mit Obersee: 3.8 km³.',
    'An estimate, not a measurement, no guarantee. For water we use ice × 0.85 (ice weighs about 850 kg per m³, Huss 2013). Lake Zurich including the upper lake: 3.8 km³.',
  );
  $('[data-tp-sources]').innerHTML = sourceItems([...TICKER.sources, ...WATER.sources, { label: 'Huss (2013): Dichte für die Umrechnung Wasser in Eis, 850 kg/m³', labelEn: 'Huss (2013): density for converting water to ice, 850 kg/m³', url: 'https://doi.org/10.5194/tc-7-877-2013' }]);
  lastTanks = -1;
  renderTanks(tickerTotal());
}

// ---------- 3 Als Wasser: Becken in Zürichsee-Grösse, füllen sich beim Hineinscrollen
const tanks = $('[data-tp-tanks]');
let lastTanks = -1, tanksIn = false;
function renderTanks(total) {
  const k = (total * W) / WATER.zurichsee;
  const n = Math.ceil(k);
  if (n !== lastTanks) {
    lastTanks = n;
    tanks.replaceChildren(...Array.from({ length: n }, (_, i) => {
      const t = h('div', { class: 'tp-tank' });
      const water = h('div', { class: 'tp-tank-water' });
      water.style.transitionDelay = `${i * 110}ms`;
      t.append(water, h('span', { class: 'tp-tank-n' }, String(i + 1)));
      return t;
    }));
  }
  [...tanks.children].forEach((t, i) => {
    const fill = Math.max(0, Math.min(1, k - i));
    t.firstChild.style.setProperty('--fill', tanksIn ? fill.toFixed(4) : '0');
  });
  $('[data-tp-water-text]').innerHTML = L(
    `Das ist <b>${fmt(k, 1)}-mal der Zürichsee</b>. Jedes Becken oben fasst so viel wie der ganze See. Oder ${fmt(total * W / WATER.bodensee * 100)} % des Bodensees.`,
    `That is <b>${fmt(k, 1)} times Lake Zurich</b>. Each basin above holds as much as the whole lake. Or ${fmt(total * W / WATER.bodensee * 100)} % of Lake Constance.`,
  );
}
new IntersectionObserver(([e]) => { if (e.isIntersecting && !tanksIn) { tanksIn = true; renderTanks(tickerTotal()); } }, { threshold: 0.35 }).observe(tanks);

// ---------- 2 Seit du hier bist: Würfel wächst live (eigene Bildschleife, nur solange sichtbar)
const sceneSvg = $('[data-tp-scene]');
const scene = createScene(sceneSvg, { center: true });
let sceneOn = false, raf = 0, lastT = 0;
function sceneFrame(now) {
  raf = 0;
  const dt = lastT ? Math.min(0.1, (now - lastT) / 1000) : 0;
  lastT = now;
  const v = R * secondsHere();
  scene.update(v, compare(v).key, reduce ? 0 : dt);
  if (sceneOn) raf = requestAnimationFrame(sceneFrame); else lastT = 0;
}
new IntersectionObserver(([e]) => {
  sceneOn = e.isIntersecting;
  if (sceneOn && !raf) raf = requestAnimationFrame(sceneFrame);
}).observe(sceneSvg);
window.addEventListener('resize', () => { if (!raf) raf = requestAnimationFrame(sceneFrame); });

// ---------- Zahlen, 10× pro Sekunde
let lastNum = '';
function tick() {
  const total = tickerTotal();
  const n = fmt(total);
  if (n !== lastNum) {
    lastNum = n;
    $('[data-tp-num]').textContent = n;
    $('[data-tp-water]').textContent = L(`${fmtWater(total * W)} Wasser`, `${fmtWater(total * W)} of water`);
  }
  const v = R * secondsHere();
  $('[data-tp-here]').textContent = L(`${fmtVolume(v)} Eis`, `${fmtVolume(v)} of ice`);
  const edge = Math.cbrt(v), ref = overtaken(edge);
  $('[data-tp-here-text]').innerHTML = L(
    `Als Würfel: <b>${fmtMeters(edge)} Kante</b>${ref ? `, ${ref.phrase}` : ''}. ${compare(v).text}`,
    `As a cube: <b>${fmtMeters(edge)} along each edge</b>${ref ? `, ${ref.phraseEn}` : ''}. ${compare(v).text}`,
  );
  if (tanksIn) renderTanks(total);
}

staticTexts();
tick();
setInterval(tick, tickEvery());
onLang(() => { lastNum = ''; staticTexts(); tick(); });
