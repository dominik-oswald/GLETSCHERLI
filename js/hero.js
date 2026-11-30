// Einstieg: Zähler, «Nicht wegen dir» und genau EINE Wasserfläche.
//
// Wasser: Nach dem Laden steigt eine Fläche mit einer Wellenkante weich von unten auf (2.6 s) und
// kommt auf Höhe der Zahlenmitte zur Ruhe. Dort bleibt sie und wellt nur noch langsam. Dieselbe Welle
// schneidet die Ziffern zu: darüber trocken, darunter blau und verzerrt. Es gibt keinen zweiten
// Wasserstand. Die Fläche hängt an den Ziffern, rückt also mit dem Zähler nach oben.
// Der Knopf unten rechts hält nur die Wellen an, nicht den Wasserstand.
// Bei «weniger Bewegung»: Wasser sofort im Endzustand, ohne Anstieg und ohne Wellen.
//
// Scrollen (Fortschritt p der hohen Hero-Sektion): Der Zähler rückt von der Mitte nach oben,
// aus der Notiz wird ein Banner, Titel und Würfel blenden ein.

import { clamp, prefersReducedMotion } from './util.js';

const RISE_MS = 2600;
const RISE_DELAY = 350;
const LEVEL = 0.52;          // Wasserlinie bei 52 % der Ziffernhöhe
const FRAME_MS = 1000 / 30;  // Wellen 30× pro Sekunde reichen

const smooth = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

export function initHeroScroll() {
  const sec = document.querySelector('[data-hero]');
  const pin = sec.querySelector('[data-hero-pin]');
  const head = sec.querySelector('[data-hero-head]');
  const ticker = head.querySelector('[data-ticker]');
  const dry = ticker.querySelector('[data-digits]');
  const below = ticker.querySelector('.ticker-below');
  const unit = head.querySelector('.ticker-unit');
  const slot = sec.querySelector('[data-note-slot]');
  const note = sec.querySelector('[data-not-you]');
  const banner = sec.querySelector('[data-not-you-banner]');
  const body = sec.querySelector('[data-hero-body]');
  const water = sec.querySelector('[data-water]');
  const wsvg = water.querySelector('svg');
  const grad = wsvg.querySelector('#water-fill');
  const wbody = water.querySelector('.water-body');
  const wedge = water.querySelector('.water-edge');
  const cue = sec.querySelector('[data-scroll-cue]');
  const pauseBtn = document.querySelector('[data-pause]');
  const still = prefersReducedMotion();

  let W = 0, H = 0, startY = 0, p = 0;
  let rise = still ? 1 : 0;        // 0 = unter dem Bildrand, 1 = an der Zahl
  let riseStart = 0;
  let waveT = 0, paused = false, visible = true;
  let frame = 0, lastNow = 0, lastDraw = 0;

  // ---------- Wasser: eine Fläche, eine Welle (in Koordinaten von .hero-pin)
  function waveY(x, base, amp) {
    return base + amp * Math.sin(x * 0.006 + waveT * 0.55) + amp * 0.45 * Math.sin(x * 0.017 - waveT * 0.8);
  }
  function drawWater() {
    const pr = pin.getBoundingClientRect();
    const dr = dry.getBoundingClientRect();
    const tr = ticker.getBoundingClientRect();
    const digitH = dr.height || 100;
    const amp = still ? Math.max(2, digitH * 0.02) : Math.max(2.5, digitH * 0.028);
    const rest = dr.top - pr.top + digitH * LEVEL;          // Ruhelage: Mitte der Ziffern
    const startBase = H + amp * 3;                             // knapp unter dem unteren Rand
    const base = startBase + (rest - startBase) * easeInOutCubic(rise);
    const n = 48;
    const ox = tr.left - pr.left, oy = tr.top - pr.top;        // Pin → Zähler
    let edge = '', clipWet = '', clipDry = '';
    for (let i = 0; i <= n; i++) {
      const x = (i / n) * W;
      const y = waveY(x, base, amp);
      edge += `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`;
      const lx = (x - ox).toFixed(1), ly = (y - oy).toFixed(1);
      clipWet += `${lx}px ${ly}px,`;
      clipDry = `,${lx}px ${ly}px${clipDry}`;
    }
    wedge.setAttribute('d', edge);
    wbody.setAttribute('d', `${edge}L${W},${H + 2}L0,${H + 2}Z`);
    // Verlauf: an der Kante am kräftigsten, gegen unten ausgeblendet, damit es keine zweite Kante gibt
    grad.setAttribute('y1', (base - amp).toFixed(1));
    grad.setAttribute('y2', Math.max(base + 40, H).toFixed(1));
    const deep = tr.height * 4;
    below.style.clipPath = `polygon(${clipWet}${(W - ox).toFixed(1)}px ${deep}px,${(-ox).toFixed(1)}px ${deep}px)`;
    dry.style.clipPath = `polygon(${(-ox).toFixed(1)}px -${deep}px,${(W - ox).toFixed(1)}px -${deep}px${clipDry})`;
  }

  // ---------- Bewegung: läuft nur, solange der Hero sichtbar ist und sich etwas bewegt
  const rising = () => rise < 1;
  const waving = () => !still && !paused;
  function loop(now) {
    frame = 0;
    if (!visible) return;
    const wasRising = rising();
    if (wasRising) {
      if (!riseStart) riseStart = now;
      rise = clamp((now - riseStart - RISE_DELAY) / RISE_MS, 0, 1);
    }
    const dt = Math.min(100, now - (lastNow || now));
    lastNow = now;
    if (waving()) waveT += dt / 1000;
    // Anstieg in jedem Bild (weich), danach reichen 30 Bilder pro Sekunde für die Wellen
    if (wasRising || now - lastDraw >= FRAME_MS - 2) { lastDraw = now; drawWater(); }
    if (rising() || waving()) frame = requestAnimationFrame(loop);
  }
  function kick() { if (!frame && visible && (rising() || waving())) { lastNow = 0; frame = requestAnimationFrame(loop); } }

  pauseBtn.hidden = still;
  pauseBtn.addEventListener('click', () => {
    paused = !paused;
    pauseBtn.setAttribute('aria-pressed', String(paused));
    kick();
  });
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    pauseBtn.classList.toggle('is-away', !visible);
    kick();
  }).observe(pin);

  // ---------- Scroll: Zähler rückt nach oben, Notiz wird Banner
  /** Versatz, mit dem Zähler und Notiz zusammen in der Bildschirmmitte stehen */
  function measure() {
    W = pin.clientWidth; H = pin.clientHeight;
    wsvg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const group = head.offsetHeight - slot.offsetHeight + note.offsetTop + note.offsetHeight;
    startY = Math.max(0, (H - group) / 2 - head.offsetTop);
    update();
  }

  function progress() {
    const navH = parseFloat(getComputedStyle(pin).top) || 0; // sticky: so weit unter dem Fensterrand bleibt er stehen
    const travel = sec.offsetHeight - pin.offsetHeight;
    const top = sec.getBoundingClientRect().top;
    return travel > 0 ? clamp((navH - top) / travel, 0, 1) : 1;
  }

  /** Abschnitt a..b von p als 0..1; bei reduzierter Bewegung hart umschalten */
  const seg = (a, b) => {
    const v = clamp((p - a) / (b - a));
    return still ? (v >= 0.5 ? 1 : 0) : smooth(v);
  };

  function update() {
    p = progress();
    const move = seg(0.2, 0.6);
    const noteO = 1 - seg(0.08, 0.3);
    const bodyO = seg(0.5, 0.85);
    const bannerO = seg(0.55, 0.85);

    const shift = `translateY(${(startY * (1 - move)).toFixed(1)}px)`;
    for (const el of [ticker, unit, slot]) el.style.transform = shift;
    note.style.opacity = noteO;
    note.style.visibility = noteO < 0.02 ? 'hidden' : 'visible';
    banner.style.opacity = bannerO;
    body.style.opacity = bodyO;
    body.style.transform = `translateY(${((1 - bodyO) * 24).toFixed(1)}px)`;
    cue.style.opacity = 1 - seg(0, 0.05);
    // Was man nicht sieht, ist auch nicht mit der Tastatur erreichbar
    body.inert = bodyO < 0.5;
    banner.inert = bannerO < 0.5;
    note.setAttribute('aria-hidden', String(noteO < 0.5));
    drawWater(); // die Fläche hängt an den Ziffern
  }

  let ticking = false;
  window.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { ticking = false; update(); });
  }, { passive: true });
  window.addEventListener('resize', measure);
  document.fonts?.ready.then(measure);
  // Sprachwechsel ändert die Notiz, das Nachladen der Schrift die Zahl: dann neu messen und zeichnen
  const ro = new ResizeObserver(measure);
  ro.observe(note);
  ro.observe(dry);
  measure();
  kick();

  // «Mehr dazu» (Banner und Mini-Zähler in der Navigation): ganze Notiz mit Quelle im Dialog
  const dlg = document.querySelector('[data-notyou-dialog]');
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  for (const b of document.querySelectorAll('[data-notyou-open]')) {
    b.addEventListener('click', (e) => { e.preventDefault(); dlg.showModal(); });
  }
}
