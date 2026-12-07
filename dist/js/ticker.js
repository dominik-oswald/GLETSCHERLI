// Live-Ticker (V7). Drei Orte, dieselbe Rechnung:
//   - gross im Hero: zuerst allein, beim Scrollen rückt er in den Himmel hinter die Berge (initHeroTicker)
//   - als Zeile in der Kopfzeile während der Story (initTicker, aus V6)
//   - als eigene Unterseite ticker.html (js/ticker-page.js)
// Zahl: Eisverlust aller Schweizer Gletscher seit 2000, hochgerechnet bis jetzt (TICKER in config.js).
// «Seit du hier bist» zählt ab der Ankunft (Neuladen = 0); die Zeit steht in sessionStorage, damit sie auf der
// Unterseite weiterläuft. Die Zahl wird 10× pro Sekunde gesetzt, nicht pro Bild.

import { TICKER } from './config.js';
import { fmt, fmtVolume, sourceItems, prefersReducedMotion } from './util.js';
import { L, onLang } from './i18n.js';
import { compare } from './charts/scale.js';

const KEY = 'tales-v7-arrival';
const startMs = new Date(TICKER.startDate).getTime();
let arrival = Date.now();
// V15: Neu laden (oder von aussen kommen) setzt «Seit du hier bist» auf 0. Nur wer innerhalb der Seite wechselt
// (Startseite ↔ ticker.html, auch mit Zurück), zählt weiter.
try {
  const nav = performance.getEntriesByType('navigation')[0];
  let inside = false;
  try { inside = !!document.referrer && new URL(document.referrer).origin === location.origin; } catch { /* kein Referrer */ }
  const keep = nav && nav.type !== 'reload' && inside;
  const saved = Number(sessionStorage.getItem(KEY));
  if (keep && saved && Date.now() - saved < 6 * 3600 * 1000) arrival = saved; else sessionStorage.setItem(KEY, String(arrival));
} catch { /* ohne Speicher: ab jetzt */ }

/** Eisverlust aller Schweizer Gletscher seit 2000 bis jetzt, m³. Hängt nur an der Uhrzeit: wächst also auch über
 *  ein Neuladen hinweg weiter und beginnt nie von vorn. */
export const tickerTotal = () => TICKER.startLossM3 + TICKER.rateM3PerSecond * Math.max(0, (Date.now() - startMs) / 1000);
/** Sekunden seit der Ankunft */
export const secondsHere = () => (Date.now() - arrival) / 1000;
export const tickEvery = () => (prefersReducedMotion() ? 1000 : 100);

/** Satz «Seit du hier bist: 245 m³ Eis. So viel passt in 20 Autos.» */
export function visitLine(v) {
  return L(`Seit du hier bist: <b>${fmtVolume(v)}</b> Eis. ${compare(v).text}`, `Since you arrived: <b>${fmtVolume(v)}</b> of ice. ${compare(v).text}`);
}

export function tickerNote(extra = '') {
  return L(
    `Hochrechnung, keine Messung. Ende 2025 fehlten den Schweizer Gletschern rund 30 km³ Eis gegenüber dem Jahr 2000, im Jahr 2026 kamen rund 2.5 km³ dazu. Seither zählt der Ticker mit dem Jahresmittel weiter: ${TICKER.rateM3PerSecond} m³ pro Sekunde.${extra}`,
    `An estimate, not a measurement. By the end of 2025 Swiss glaciers had lost about 30 km³ of ice since 2000, and 2026 added about 2.5 km³. Since then the ticker counts on at the annual mean: ${TICKER.rateM3PerSecond} m³ per second.${extra}`,
  );
}

/** Grosser Ticker im Hero */
export function initHeroTicker(root) {
  const num = root.querySelector('[data-ht-num]');
  const visit = root.querySelector('[data-ht-visit]');
  let lastNum = '', lastVisit = '';
  function tick() {
    const n = fmt(tickerTotal());
    if (n !== lastNum) { num.textContent = n; lastNum = n; }
    const html = visitLine(TICKER.rateM3PerSecond * secondsHere());
    if (html !== lastVisit) { visit.innerHTML = html; lastVisit = html; }
  }
  tick();
  setInterval(tick, tickEvery());
  onLang(() => { lastNum = ''; lastVisit = ''; tick(); });
}

/** Zeile in der Kopfzeile (V6): current() = gewählter Gletscher oder null */
export function initTicker(root, { current }) {
  const num = root.querySelector('[data-ticker-num]');
  const visit = root.querySelector('[data-ticker-visit]');
  const sr = root.querySelector('[data-ticker-sr]');
  const btn = root.querySelector('[data-ticker-toggle]');
  const more = root.querySelector('[data-ticker-more]');
  const note = root.querySelector('[data-ticker-note]');

  btn.addEventListener('click', () => {
    const open = more.hidden;
    more.hidden = !open;
    btn.setAttribute('aria-expanded', String(open));
    if (open) placeMore();
  });
  // Kasten mit der Erklärung mittig unter dem Ticker, aber auf ganzen Pixeln (sonst unscharf) und im Fenster
  function placeMore() {
    if (!root.classList.contains('is-docked')) { root.style.removeProperty('--more-left'); root.style.removeProperty('--more-shift'); return; }
    const r = root.getBoundingClientRect();
    const pw = more.offsetWidth;
    let x = Math.round((r.width - pw) / 2);
    x = Math.max(12 - Math.round(r.left), Math.min(x, window.innerWidth - 12 - Math.round(r.left) - pw));
    root.style.setProperty('--more-left', `${x}px`);
    root.style.setProperty('--more-shift', '0 0');
  }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !more.hidden) { more.hidden = true; btn.setAttribute('aria-expanded', 'false'); } });

  function renderNote() {
    const g = current();
    note.textContent = tickerNote(g
      ? L(` «Seit du hier bist» rechnet mit dem mittleren Verlust des ${g.name} in den Messjahren ${g.from} bis ${g.to}.`, ` “Since you arrived” uses the ${g.name}’s mean loss in the measured years ${g.from} to ${g.to}.`)
      : '');
    root.querySelector('[data-ticker-sources]').innerHTML = sourceItems(TICKER.sources);
  }
  renderNote();
  onLang(renderNote);

  // V10: In der Kopfzeile darf der Ticker weder das Logo noch die Gletscher-Pillen überdecken. V15: Er sitzt mittig;
  // reicht der Platz dort nicht, rückt er in die Mitte der Lücke zwischen Logo und Pillen. Erst wenn auch das nicht
  // reicht, fallen Teile weg: zuerst «Eis seit 2000», zuletzt «Seit du hier bist …». Gemessen wird nur bei
  // Grössenänderung, beim Wechsel des Gletschers und wenn der Text länger wird, nicht in jedem Bild.
  const headParts = () => ['.logo', '[data-head-nav]', '[data-head-current]', '.lang'].map((q) => document.querySelector(q)).filter(Boolean);
  function fit() {
    if (!root.classList.contains('is-docked')) { delete root.dataset.fit; root.style.removeProperty('--tk-left'); root.style.removeProperty('--tk-shift'); return; }
    const W = window.innerWidth;
    let left = 0, right = W;
    for (const el of headParts()) {
      const r = el.getBoundingClientRect();
      if (!r.width) continue;
      if (r.left + r.width / 2 < W / 2) left = Math.max(left, r.right + 16); else right = Math.min(right, r.left - 16);
    }
    for (let lvl = 0; lvl <= 2; lvl++) {
      root.dataset.fit = String(lvl);
      const w = root.getBoundingClientRect().width;
      if (w > right - left && lvl < 2) continue;
      let x = W / 2;
      if (x - w / 2 < left || x + w / 2 > right) x = (left + right) / 2;
      // linke Kante auf ganze Pixel, ohne −50 %: so liegt der Text nie auf halben Pixeln (unscharf)
      root.style.setProperty('--tk-left', `${Math.round(x - w / 2)}px`);
      root.style.setProperty('--tk-shift', '0 0');
      break;
    }
    if (!more.hidden) placeMore();
  }
  let fitT = 0;
  window.addEventListener('resize', () => { clearTimeout(fitT); fitT = setTimeout(fit, 120); });
  document.fonts?.ready.then(fit);

  let lastNum = '', lastVisit = '', lastSr = 0, lastSlug = null, lastLen = 0;
  function tick() {
    const n = fmt(tickerTotal());
    if (n !== lastNum) { num.textContent = n; lastNum = n; }
    const s = secondsHere();
    const g = current();
    const html = g
      ? L(`Seit du hier bist, verlor der ${g.name} <b>${fmtVolume(g.rate * s)}</b>`, `Since you arrived, the ${g.name} lost <b>${fmtVolume(g.rate * s)}</b>`)
      : L(`Seit du hier bist: <b>${fmtVolume(TICKER.rateM3PerSecond * s)}</b>`, `Since you arrived: <b>${fmtVolume(TICKER.rateM3PerSecond * s)}</b>`);
    if (html !== lastVisit) { visit.innerHTML = html; lastVisit = html; }
    if ((g?.slug ?? null) !== lastSlug) { lastSlug = g?.slug ?? null; renderNote(); requestAnimationFrame(fit); }
    // Text länger geworden (mehr Stellen): neu prüfen, ob er noch passt
    const len = n.length + visit.textContent.length;
    if (len !== lastLen) { lastLen = len; requestAnimationFrame(fit); }
    const now = performance.now();
    if (now - lastSr > 15000) {
      lastSr = now;
      sr.textContent = L(`${n} Kubikmeter Eis haben die Schweizer Gletscher seit 2000 verloren, hochgerechnet bis jetzt.`, `Swiss glaciers have lost ${n} cubic metres of ice since 2000, estimated up to now.`);
    }
  }
  tick();
  setInterval(tick, tickEvery());
  onLang(() => { lastNum = ''; lastVisit = ''; lastSr = 0; tick(); });

  const close = () => { if (!more.hidden) { more.hidden = true; btn.setAttribute('aria-expanded', 'false'); } };
  let docked = null, swapping = 0, wantOn = false;
  return {
    /** sichtbar oder nicht (z. B. hinter dem Detail-Panel) */
    show(on) { const was = wantOn; wantOn = on; if (!swapping) root.classList.toggle('on', on); if (!on) close(); if (on && !was) requestAnimationFrame(fit); },
    fit,
    /** in die Kopfzeile oder als Karte: kurz ausblenden, Platz wechseln, wieder einblenden */
    dock(d) {
      if (d === docked) return;
      const first = docked === null;
      docked = d;
      close();
      if (first || !root.classList.contains('on')) { root.classList.toggle('is-docked', d); requestAnimationFrame(fit); return; }
      clearTimeout(swapping);
      root.classList.remove('on');
      swapping = setTimeout(() => { root.classList.toggle('is-docked', docked); swapping = 0; root.classList.toggle('on', wantOn); }, 350);
    },
  };
}
