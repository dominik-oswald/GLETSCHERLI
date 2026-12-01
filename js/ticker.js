// Live-Ticker, klein (Tres Mares): im Hero unten rechts eine Karte mit Haarlinie; in der Story (und auf dem
// Handy immer) eine Zeile in der Kopfzeile, damit er keine Diagramme verdeckt.
//   Zeile 1  Eisverlust aller Schweizer Gletscher seit 2000, hochgerechnet bis jetzt (TICKER in config.js)
//   Zeile 2  «Seit du hier bist»: vor der Wahl für die ganze Schweiz, danach für den gewählten Gletscher
//            (Mittel seiner letzten zehn Messjahre, data/<slug>.json → v6.scale.rate_m3_s)
// Ein Klick klappt auf, wie gerechnet ist, mit Quellen. Die Zahl wird 10× pro Sekunde gesetzt, nicht pro Bild.

import { TICKER } from './config.js';
import { fmt, fmtVolume, sourceItems, prefersReducedMotion } from './util.js';
import { L, onLang } from './i18n.js';

export function initTicker(root, { current }) {
  const num = root.querySelector('[data-ticker-num]');
  const visit = root.querySelector('[data-ticker-visit]');
  const sr = root.querySelector('[data-ticker-sr]');
  const btn = root.querySelector('[data-ticker-toggle]');
  const more = root.querySelector('[data-ticker-more]');
  const note = root.querySelector('[data-ticker-note]');
  const t0 = performance.now();
  const startMs = new Date(TICKER.startDate).getTime();
  const total = () => TICKER.startLossM3 + TICKER.rateM3PerSecond * Math.max(0, (Date.now() - startMs) / 1000);

  btn.addEventListener('click', () => {
    const open = more.hidden;
    more.hidden = !open;
    btn.setAttribute('aria-expanded', String(open));
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !more.hidden) { more.hidden = true; btn.setAttribute('aria-expanded', 'false'); } });

  function renderNote() {
    const g = current();
    const extra = g
      ? L(` «Seit du hier bist» rechnet mit dem mittleren Verlust des ${g.name} in den Messjahren ${g.from} bis ${g.to}.`, ` “Since you arrived” uses the ${g.name}’s mean loss in the measured years ${g.from} to ${g.to}.`)
      : '';
    note.textContent = L(
      `Hochrechnung, keine Messung. Ende 2025 fehlten den Schweizer Gletschern rund 30 km³ Eis gegenüber dem Jahr 2000, im Jahr 2026 kamen rund 2.5 km³ dazu. Seither zählt der Ticker mit dem Jahresmittel weiter: ${TICKER.rateM3PerSecond} m³ pro Sekunde.${extra}`,
      `An estimate, not a measurement. By the end of 2025 Swiss glaciers had lost about 30 km³ of ice since 2000, and 2026 added about 2.5 km³. Since then the ticker counts on at the annual mean: ${TICKER.rateM3PerSecond} m³ per second.${extra}`,
    );
    root.querySelector('[data-ticker-sources]').innerHTML = sourceItems(TICKER.sources);
  }
  renderNote();
  onLang(renderNote);

  let lastNum = '', lastVisit = '', lastSr = 0, lastSlug = null;
  function tick() {
    const n = fmt(total());
    if (n !== lastNum) { num.textContent = n; lastNum = n; }
    const s = (performance.now() - t0) / 1000;
    const g = current();
    const html = g
      ? L(`Seit du hier bist, verlor der ${g.name} <b>${fmtVolume(g.rate * s)}</b>`, `Since you arrived, the ${g.name} lost <b>${fmtVolume(g.rate * s)}</b>`)
      : L(`Seit du hier bist: <b>${fmtVolume(TICKER.rateM3PerSecond * s)}</b>`, `Since you arrived: <b>${fmtVolume(TICKER.rateM3PerSecond * s)}</b>`);
    if (html !== lastVisit) { visit.innerHTML = html; lastVisit = html; }
    if ((g?.slug ?? null) !== lastSlug) { lastSlug = g?.slug ?? null; renderNote(); }
    const now = performance.now();
    if (now - lastSr > 15000) {
      lastSr = now;
      sr.textContent = L(`${n} Kubikmeter Eis haben die Schweizer Gletscher seit 2000 verloren, hochgerechnet bis jetzt.`, `Swiss glaciers have lost ${n} cubic metres of ice since 2000, estimated up to now.`);
    }
  }
  tick();
  setInterval(tick, prefersReducedMotion() ? 1000 : 100);
  onLang(() => { lastNum = ''; lastVisit = ''; lastSr = 0; tick(); });

  const close = () => { if (!more.hidden) { more.hidden = true; btn.setAttribute('aria-expanded', 'false'); } };
  let docked = null, swapping = 0, wantOn = false;
  return {
    /** sichtbar oder nicht (z. B. hinter dem Detail-Panel) */
    show(on) { wantOn = on; if (!swapping) root.classList.toggle('on', on); if (!on) close(); },
    /** in die Kopfzeile oder als Karte: kurz ausblenden, Platz wechseln, wieder einblenden */
    dock(d) {
      if (d === docked) return;
      const first = docked === null;
      docked = d;
      close();
      if (first || !root.classList.contains('on')) { root.classList.toggle('is-docked', d); return; }
      clearTimeout(swapping);
      root.classList.remove('on');
      swapping = setTimeout(() => { root.classList.toggle('is-docked', docked); swapping = 0; root.classList.toggle('on', wantOn); }, 350);
    },
  };
}
