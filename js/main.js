// Einstieg: Daten laden, Kapitel starten.

import { GLACIER_ORDER, TICKER, SCALE_SOURCES, VOLUMES } from './config.js';
import { initTicker, onTick, tickerState } from './ticker.js';
import { createScene } from './scene.js';
import { initScale } from './scale.js';
import { initCurve } from './curve.js';
import { initBars, initSeasons, initSnowline, initTongue } from './story.js';
import { initFour } from './four.js';
import { initChat } from './chat.js';
import { fmt, sourceItems } from './util.js';
import { initLang, onLang, L } from './i18n.js';

const getJSON = (url) => fetch(url).then((r) => {
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return r.json();
});

// Sprache setzen, bevor etwas gezeichnet wird
initLang();

// 1 Ticker sofort starten, er braucht keine Daten
initTicker();

// Würfel im Hero wächst mit dem persönlichen Zähler. Zwei Mal pro Sekunde zeichnen genügt.
const heroScene = createScene(document.querySelector('[data-scene="live"]'));
const caption = document.querySelector('[data-scene-caption]');
const visitEl = caption.querySelector('[data-visit]');
const carsEl = caption.querySelector('[data-cars]');
const mini = document.querySelector('[data-mini]');
const miniVisit = document.querySelector('[data-mini-visit]');
let sinceDraw = 1;
let carsShown = -1;
let heroInView = true;
onTick((s, dt) => {
  sinceDraw += dt;
  if (sinceDraw < 0.25) return;
  sinceDraw = 0;
  miniVisit.textContent = fmt(s.visit);
  if (!heroInView) return;
  visitEl.textContent = fmt(s.visit);
  heroScene.update(s.visit);
  const cars = Math.floor(s.visit / VOLUMES.car);
  if (cars !== carsShown && cars >= 1) {
    carsShown = cars;
    carsEl.textContent = carsText(cars);
  }
});
function carsText(cars) {
  return ` ${L(`So viel passt in ${fmt(cars)} Autos.`, `That would fit into ${fmt(cars)} ${cars === 1 ? 'car' : 'cars'}.`)}`;
}
onLang(() => {
  const { visit } = tickerState();
  visitEl.textContent = fmt(visit);
  miniVisit.textContent = fmt(visit);
  heroScene.update(visit);
  if (carsShown >= 1) carsEl.textContent = carsText(carsShown);
});

// Mini-Ticker einblenden, sobald der Hero aus dem Bild ist
new IntersectionObserver(([e]) => {
  heroInView = e.isIntersecting;
  mini.classList.toggle('on', !e.isIntersecting && e.boundingClientRect.top < 0);
}).observe(document.querySelector('#top'));

initScale();

// Alle Quellen im Abspann
const allSources = [
  ...TICKER.sources,
  ...SCALE_SOURCES,
  { label: 'GLAMOS Daten, Release 2025', labelEn: 'GLAMOS data, release 2025', url: 'https://doi.glamos.ch/index.html' },
  { label: 'GLAMOS Bericht Claridenfirn', labelEn: 'GLAMOS report on the Claridenfirn', url: 'https://doi.glamos.ch/pubs/intrep/intrep_1.html' },
  { label: 'Griessfirn verschwunden (blue News)', labelEn: 'Griessfirn has disappeared (blue News)', url: 'https://www.bluewin.ch/en/news/switzerland/there-s-nothing-left-of-the-griess-glacier-li.3607111' },
];
const renderSources = () => { document.querySelector('[data-all-sources]').innerHTML = sourceItems(allSources); };
renderSources();
onLang(renderSources);

// Die übrigen Kapitel brauchen die JSON Dateien aus scripts/build_data.py
Promise.all([getJSON('data/curve.json'), getJSON('data/story.json'), ...GLACIER_ORDER.map((s) => getJSON(`data/glaciers/${s}.json`))])
  .then(([curve, story, ...glaciers]) => {
    initCurve(curve);
    initBars(curve, story);
    initSeasons(story);
    initSnowline(story);
    initTongue(story, glaciers.find((g) => g.slug === 'aletsch'));
    const openChat = initChat(glaciers);
    initFour(glaciers, openChat, story);
  })
  .catch((err) => {
    console.error(err);
    document.querySelector('#curve .stage-text').insertAdjacentHTML('beforeend',
      `<p class="msg-error">${L('Die Daten konnten nicht geladen werden. Läuft die Seite über einen Server (npm start)?', 'The data could not be loaded. Is the page running through a server (npm start)?')}</p>`);
  });
