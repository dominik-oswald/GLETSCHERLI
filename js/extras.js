// Kleinere Teile: Hintergrund-Dialog, Tabellen, aktives Kapitel in der Navigation.

import { L, getLang, onLang } from './i18n.js';
import { h, signed, fmtDate } from './util.js';
import { HINTERGRUND_EN, BG_TITLES } from './en.js';

// ---------- Hintergrund (zweite Lesetiefe). Deutsch aus data/llm_kontext.json, Englisch aus js/en.js
export function initBackground(hintergrund) {
  const dlg = document.querySelector('[data-bg-dialog]');
  const title = dlg.querySelector('[data-bg-title]');
  const body = dlg.querySelector('[data-bg-body]');
  let opener = null;

  function open(id) {
    const text = getLang() === 'en' ? HINTERGRUND_EN[id] : hintergrund[id];
    if (!text) return;
    title.textContent = BG_TITLES[id] ? L(...BG_TITLES[id]) : id;
    body.replaceChildren(...paragraphs(text));
    dlg.showModal();
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-bg]');
    if (!b) return;
    opener = b;
    open(b.dataset.bg);
  });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener('close', () => opener?.focus());
}

/** '**Was ist passiert.** Text …' → <p><strong>Was ist passiert.</strong> Text …</p> (ohne innerHTML) */
function paragraphs(text) {
  return text.split(/\n{2,}/).map((para) => {
    const p = h('p');
    para.split(/(\*\*[^*]+\*\*)/).forEach((part) => {
      if (part.startsWith('**')) p.append(h('strong', {}, part.slice(2, -2)));
      else if (part) p.append(document.createTextNode(part));
    });
    return p;
  });
}

// ---------- Tabellen (barrierefreier Weg zu allen Werten der Raster)
export function initTables(data) {
  const box = document.querySelector('[data-table="balance"]');
  const render = () => {
    box.replaceChildren(
      h('h3', { class: 'col-label' }, L('Massenbilanz in mm Wasser', 'Mass balance in mm of water')),
      wrap(table(
        [L('Jahr', 'Year'), L('Aletsch Winter', 'Aletsch winter'), L('Aletsch Sommer', 'Aletsch summer'), L('Aletsch Jahr', 'Aletsch year'), L('Pizol Winter', 'Pizol winter'), L('Pizol Sommer', 'Pizol summer'), L('Pizol Jahr', 'Pizol year')],
        data.aletsch.massbalance.map((a) => {
          const p = data.pizol.mbByYear.get(a.year);
          return [a.year, signed(a.winter_mm), signed(a.summer_mm), signed(a.annual_mm),
            p ? signed(p.winter_mm) : '', p ? signed(p.summer_mm) : '', p ? signed(p.annual_mm) : ''];
        }),
      )),
      ...['aletsch', 'pizol'].flatMap((s) => [
        h('h3', { class: 'col-label' }, L(`Länge ${s === 'aletsch' ? 'Aletsch' : 'Pizol'} in m`, `Length ${s === 'aletsch' ? 'Aletsch' : 'Pizol'} in m`)),
        wrap(table(
          [L('von', 'from'), L('bis', 'to'), L('Änderung', 'change'), L('kumuliert', 'cumulative')],
          data[s].length.map((o) => [fmtDate(o.from, o.date_exact), fmtDate(o.to, o.date_exact), signed(o.dL_m, o.dL_m % 1 ? 1 : 0), signed(o.cumulative_m)]),
        )),
      ]),
    );
  };
  render();
  onLang(render);
}

function wrap(t) { const d = h('div', { class: 'table-wrap', tabindex: '0' }); d.append(t); return d; }
function table(head, rows) {
  const t = h('table');
  const tr = h('tr');
  head.forEach((c) => tr.append(h('th', { scope: 'col' }, c)));
  t.append(h('thead'));
  t.tHead.append(tr);
  const tb = h('tbody');
  for (const r of rows) {
    const row = h('tr');
    r.forEach((c, i) => row.append(h(i === 0 ? 'th' : 'td', i === 0 ? { scope: 'row' } : {}, String(c))));
    tb.append(row);
  }
  t.append(tb);
  return t;
}

// ---------- Navigation: aktuelles Kapitel markieren
export function initNav() {
  const links = [...document.querySelectorAll('.nav-links a')];
  const map = new Map(links.map((a) => [a.getAttribute('href').slice(1), a]));
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      for (const a of links) a.removeAttribute('aria-current');
      map.get(e.target.id)?.setAttribute('aria-current', 'true'); // im Hero (#top) bleibt keines markiert
    }
  }, { rootMargin: '-45% 0px -50% 0px' });
  for (const id of ['top', ...map.keys()]) {
    const sec = document.getElementById(id);
    if (sec) io.observe(sec);
  }
}

