// Kapitel 1: Live Ticker. Grosse Zahl (Verlust seit 2000). Die Zahl gibt es zweimal übereinander:
// trocken und darunter blau verzerrt («nass»). Wo die Wasserlinie liegt, entscheidet js/hero.js:
// Dort gibt es genau EINE Wasserfläche, die beide Ziffernreihen an ihrer Welle zuschneidet.
//
// verlust(t) = start + rate × t. Die Zahl wird 10× pro Sekunde gesetzt, nicht bei jedem Bild.

import { TICKER } from './config.js';
import { fmt, sourceItems } from './util.js';
import { L, onLang } from './i18n.js';

const TICK_MS = 100;
const listeners = [];
const state = {
  total: 0,       // m³ seit 2000
  visit: 0,       // m³ seit dem Öffnen der Seite
  seconds: 0,     // Sekunden auf der Seite
  rate: TICKER.rateM3PerSecond,
  heroVisible: true,
};

/** Andere Module (Würfel, Mini-Ticker, Chat) hören hier mit. Aufruf 10× pro Sekunde. */
export function onTick(fn) { listeners.push(fn); }
export function tickerState() { return state; }

export function initTicker() {
  const root = document.querySelector('[data-ticker]');
  const dry = root.querySelector('[data-digits]');
  const wet = root.querySelector('[data-digits-wet]');
  const srText = root.querySelector('[data-ticker-text]');
  const summer = document.querySelector('[data-summer]');
  const displace = document.querySelector('#ripple feDisplacementMap');

  const renderSources = () => { document.querySelector('[data-ticker-sources]').innerHTML = sourceItems(TICKER.sources); };
  renderSources();
  summer.addEventListener('change', () => {
    state.rate = summer.checked ? TICKER.summerRateM3PerSecond : TICKER.rateM3PerSecond;
  });

  const elapsed = (Date.now() - new Date(TICKER.startDate).getTime()) / 1000;
  state.total = TICKER.startLossM3 + TICKER.rateM3PerSecond * Math.max(0, elapsed);

  // ---------- Ziffern als feste Zellen, damit die Zahl beim Zählen nicht wackelt
  let lastText = '';
  function renderDigits(text) {
    if (text === lastText) return;
    if (text.length !== lastText.length) {
      const html = [...text].map((c) => `<span class="${/\d/.test(c) ? 'd' : 's'}">${c}</span>`).join('');
      dry.innerHTML = html;
      wet.innerHTML = html;
    } else {
      const a = dry.children, b = wet.children;
      for (let i = 0; i < text.length; i++) {
        if (text[i] !== lastText[i]) { a[i].textContent = text[i]; b[i].textContent = text[i]; }
      }
    }
    lastText = text;
  }

  // Verzerrung der nassen Ziffern im Verhältnis zur Schriftgrösse, damit die Zahl auf dem Handy lesbar bleibt
  const measure = () => displace.setAttribute('scale', (parseFloat(getComputedStyle(root).fontSize) * 0.1).toFixed(1));
  new IntersectionObserver(([e]) => { state.heroVisible = e.isIntersecting; }).observe(root);
  window.addEventListener('resize', measure);
  document.fonts?.ready.then(measure);

  const srSentence = () => L(`${fmt(state.total)} Kubikmeter Eis seit dem Jahr 2000.`, `${fmt(state.total)} cubic metres of ice since the year 2000.`);
  onLang(() => {
    renderSources();
    renderDigits(fmt(state.total)); // anderes Tausenderzeichen
    srText.textContent = srSentence();
  });

  // ---------- Zähltakt
  let last = performance.now();
  let srTimer = 0;
  function tick() {
    const now = performance.now();
    const dt = Math.min(1, (now - last) / 1000); // Hintergrund-Tab: Browser drosselt, wir holen nach
    last = now;
    state.seconds += dt;
    state.total += state.rate * dt;
    state.visit += state.rate * dt;
    if (state.heroVisible) renderDigits(fmt(state.total));
    if (now - srTimer > 10000) {
      srTimer = now;
      srText.textContent = srSentence();
    }
    for (const fn of listeners) fn(state, dt);
  }
  tick();
  measure();
  setInterval(tick, TICK_MS);
}
