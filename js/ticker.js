// Kapitel 1: Live Ticker. Grosse Zahl (Verlust seit 2000), über die untere Hälfte legt sich
// Schmelzwasser mit Wellenkante, darunter ist die Zahl verzerrt.
//
// verlust(t) = start + rate × t. Rechenleistung sparen:
// - Zahl 10× pro Sekunde statt bei jedem Bild
// - Wellen 20× pro Sekunde, nur solange der Ticker sichtbar und nicht angehalten ist
// - Die Verzerrung ist ein fester Filter; die Welle ändert nur den Ausschnitt darüber

import { TICKER } from './config.js';
import { fmt, prefersReducedMotion, sourceItems } from './util.js';
import { L, onLang } from './i18n.js';

const TICK_MS = 100;
const WAVE_MS = 1000 / 20;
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
  const below = root.querySelector('.ticker-below');
  const glass = root.querySelector('.ticker-glass');
  const line = root.querySelector('.ticker-line');
  const linePath = line.querySelector('path');
  const srText = root.querySelector('[data-ticker-text]');
  const summer = document.querySelector('[data-summer]');
  const pauseBtn = document.querySelector('[data-pause]');
  const reduced = prefersReducedMotion();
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

  // ---------- Wasser: Wasserlinie steigt während des Besuchs langsam, zwei überlagerte Wellen
  let W = 0, H = 0, fullH = 0;
  function measure() {
    W = root.clientWidth;
    H = dry.offsetHeight;
    fullH = line.clientHeight || root.clientHeight;
    // Verzerrung im Verhältnis zur Schriftgrösse, damit die Zahl auf dem Handy lesbar bleibt
    displace.setAttribute('scale', (parseFloat(getComputedStyle(root).fontSize) * 0.1).toFixed(1));
  }
  function drawWater(t) {
    const rise = 1 - Math.exp(-state.seconds / 240);   // nach rund 4 Minuten fast oben
    const level = H * (0.6 - 0.22 * rise);             // von 60 % auf 38 % der Ziffernhöhe
    const amp = reduced ? 0 : Math.max(2, H * 0.025);
    const n = 48;
    let wave = '', clipDown = '', clipUp = '';
    for (let i = 0; i <= n; i++) {
      const x = (i / n) * W;
      const y = level + amp * Math.sin(x * 0.012 + t * 1.3) + amp * 0.5 * Math.sin(x * 0.031 - t * 2.1);
      const px = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
      wave += `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`;
      clipDown += `${px},`;
      clipUp = `,${px}${clipUp}`;
    }
    const under = `polygon(${clipDown}${W}px ${fullH}px,0px ${fullH}px)`;
    below.style.clipPath = under;
    glass.style.clipPath = under;
    dry.style.clipPath = `polygon(0px -50px,${W}px -50px${clipUp})`;
    linePath.setAttribute('d', wave);
  }

  // ---------- Wellenschleife: läuft nur, wenn man sie sieht
  let userPaused = false;
  let frameId = 0;
  let lastWave = 0;
  let waveTime = 0;
  const running = () => !reduced && !userPaused && state.heroVisible;
  function loop(now) {
    frameId = 0;
    if (!running()) return;
    const since = now - lastWave;
    if (since >= WAVE_MS - 2) {
      waveTime += Math.min(since, 100) / 1000;
      lastWave = now;
      drawWater(waveTime);
    }
    frameId = requestAnimationFrame(loop);
  }
  const resume = () => { if (!frameId && running()) frameId = requestAnimationFrame(loop); };

  pauseBtn.addEventListener('click', () => {
    userPaused = !userPaused;
    pauseBtn.setAttribute('aria-pressed', String(userPaused));
    resume();
  });
  if (reduced) pauseBtn.hidden = true;
  new IntersectionObserver(([e]) => {
    state.heroVisible = e.isIntersecting;
    pauseBtn.classList.toggle('is-away', !e.isIntersecting);
    resume();
  }).observe(root);

  const redraw = () => { measure(); drawWater(waveTime); };
  window.addEventListener('resize', redraw);
  document.fonts?.ready.then(redraw);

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
  redraw();
  resume();
  setInterval(tick, TICK_MS);
}
