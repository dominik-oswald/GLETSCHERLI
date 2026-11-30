// Einstieg: Sprache, Daten laden, Kapitel starten, weiches Scrollen.

import { initLang, L } from './i18n.js';
import { loadData } from './data.js';
import { prefersReducedMotion } from './util.js';
import { initBackground, initTables, initNav } from './extras.js';
import { initLength } from './chapters/length.js';
import { initBalance, initEvents } from './chapters/balance.js';
import { initCompare } from './chapters/compare.js';
import { initOutlook } from './chapters/outlook.js';
import { initChat } from './chat.js';
import Lenis from './vendor/lenis.mjs';

initLang();
initNav();
const lenis = initScroll();

try {
  const data = await loadData();
  initLength(document.querySelector('[data-scene="length"]'), data);
  initBalance(document.querySelector('[data-scene="balance"]'), data);
  initEvents(document.querySelector('[data-scene="events"]'), data);
  initCompare(document.querySelector('[data-scene="compare"]'), data);
  initOutlook(document.querySelector('#ausblick'));
  initTables(data);
  initBackground(data.hintergrund);
  initChat(data);
} catch (err) {
  console.error(err);
  const p = document.createElement('p');
  p.className = 'container ask-error';
  p.setAttribute('role', 'alert');
  p.textContent = L(
    'Die Messdaten konnten nicht geladen werden. Öffne die Seite über «npm start» (siehe README).',
    'The measurement data could not be loaded. Open the page via “npm start” (see README).',
  );
  document.querySelector('main').prepend(p);
}

// Sprung zu einem Kapitel (z. B. «Frag nach» → Gespräch)
document.addEventListener('page:goto', (e) => {
  const { id, then } = e.detail;
  const el = document.getElementById(id);
  if (!el) return;
  if (lenis) lenis.scrollTo(el, { offset: -80, onComplete: then });
  else { el.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth' }); then?.(); }
});

/**
 * Lenis glättet das Scrollen. Die Animationsschleife läuft nur, solange gescrollt wird:
 * Im Stillstand braucht die Seite keine Rechenzeit (Wunsch aus V2: wenig CPU-Last).
 */
function initScroll() {
  if (prefersReducedMotion()) return null;
  const lenis = new Lenis({ autoRaf: false, anchors: { offset: -8 }, lerp: 0.12 });
  let running = false, idle = 0;
  const loop = (t) => {
    lenis.raf(t);
    idle = lenis.isScrolling ? 0 : idle + 1;
    if (idle > 20) { running = false; return; }
    requestAnimationFrame(loop);
  };
  const wake = () => {
    idle = 0;
    if (running) return;
    running = true;
    lenis.time = 0; // erster Schritt nach der Pause ohne Zeitsprung
    requestAnimationFrame(loop);
  };
  for (const type of ['wheel', 'touchstart', 'keydown', 'pointerdown']) window.addEventListener(type, wake, { passive: true });
  const scrollTo = lenis.scrollTo.bind(lenis);
  lenis.scrollTo = (...args) => { wake(); return scrollTo(...args); };
  return lenis;
}
