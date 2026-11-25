// Admin panel: change colours and sizes live, for tuning the design.
// Open with ?admin in the URL (shows an "Admin" button) or Shift+A.
// Changes are saved in this browser only. "Werte kopieren" prints them in the
// format of css/tokens.css and js/config.js, to make them permanent in the code.
import { MAP, MOUNT, GRAPH } from './config.js';
import { EDITABLE, tokenValue, setColor, resetColors, colorOverrides, theme, onTheme, store } from './tokens.js';

const SIZES_KEY = 'gletscherli-sizes';
const DEFAULTS = { MAP: { ...MAP }, MOUNT: { ...MOUNT }, GRAPH: { ...GRAPH }, fsLabel: 14 };
const OBJ = { MAP, MOUNT, GRAPH };

// [object, key, label, min, max, step, what to rebuild]
const SIZE_CONTROLS = [
  ['Karte', [
    ['MOUNT', 'base', 'Dreieck: Breite', 0.08, 0.7, 0.01, 'map'],
    ['MOUNT', 'hMin', 'Dreieck: Höhe kleinster Gletscher', 0.04, 0.6, 0.01, 'map'],
    ['MOUNT', 'hMax', 'Dreieck: Höhe grösster Gletscher', 0.1, 1.2, 0.01, 'map'],
    ['MOUNT', 'standScale', 'Dreieck: Grösse auf der gekippten Karte', 0.2, 1, 0.05, 'map'],
    ['MAP', 'basemap', 'swisstopo-Karte im Hintergrund', null, null, null, 'map'],
    ['MAP', 'gridKm','Punktraster: Abstand (km)', 2, 15, 0.5, 'map'],
    ['MAP', 'gridDot', 'Punktraster: Punktgrösse', 0.04, 0.35, 0.01, 'map'],
    ['MAP', 'showDots', 'Punkt am Fuss jedes Gletschers', null, null, null, 'map'],
    ['MAP', 'dotR', 'Gletscherpunkt: Grösse', 0.02, 0.12, 0.005, 'map'],
  ]],
  ['Grafik', [
    ['GRAPH', 'lift', 'Abstand über der Karte', 0, 1.5, 0.05, 'graph'],
    ['GRAPH', 'height', 'Höhe (Zeit)', 1.5, 5, 0.1, 'graph'],
    ['GRAPH', 'width', 'Breite (Länge)', 0.5, 2.2, 0.05, 'graph'],
    ['GRAPH', 'depth', 'Tiefe (Volumen)', 0.4, 3, 0.05, 'graph'],
    ['GRAPH', 'edge', 'Linienstärke', 0.002, 0.025, 0.001, 'graph'],
  ]],
];
const COLOR_LABELS = {
  primary: 'Primär (Daten)', accent: 'Akzent (Auswahl)', 'ramp-old': 'Grafik: Farbe alte Jahre (unten)', 'ramp-new': 'Grafik: Farbe neue Jahre (oben)',
  glacier: 'Gletscher-Dreiecke', mount: 'Übrige Dreiecke',
  bg: 'Hintergrund', plate: 'Kartenfläche', 'map-paper': 'swisstopo-Karte: Fläche', 'map-ink': 'swisstopo-Karte: Linien und Schrift', grid:'Punktraster', outline: 'Umriss',
  surface: 'Panels', line: 'Rahmenlinien', ink: 'Text', 'ink-mute': 'Text sekundär',
};

// ---------- Saved sizes (applied before the scene is built) ----------
export function loadSizes() {
  const saved = store.get(SIZES_KEY);
  if (!saved) return;
  ['MAP', 'MOUNT', 'GRAPH'].forEach(k => Object.assign(OBJ[k], saved[k] || {}));
  if (saved.fsLabel) document.documentElement.style.setProperty('--fs-label', saved.fsLabel + 'px');
}
function saveSizes(fsLabel) {
  const pick = (o, d) => Object.fromEntries(Object.keys(d).filter(k => o[k] !== d[k]).map(k => [k, o[k]]));
  store.set(SIZES_KEY, { MAP: pick(MAP, DEFAULTS.MAP), MOUNT: pick(MOUNT, DEFAULTS.MOUNT), GRAPH: pick(GRAPH, DEFAULTS.GRAPH), fsLabel });
}

// ---------- Contrast (WCAG) ----------
function contrast(a, b) {
  const lum = h => {
    const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(x => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

/** hooks: { map(): rebuild the map, graph(): rebuild the open graph } */
export function createAdmin(hooks) {
  const panel = document.getElementById('admin');
  let fsLabel = store.get(SIZES_KEY)?.fsLabel || 14;
  let timer = 0;
  const rebuildSoon = what => { clearTimeout(timer); timer = setTimeout(() => hooks[what]?.(), 120); };

  function render() {
    const t = theme();
    panel.innerHTML = `
      <div class="admin-head"><h2>Admin</h2><button class="btn" type="button" data-close>Schliessen</button></div>
      <p>Änderungen gelten sofort und bleiben in diesem Browser gespeichert. Farben gelten für den ${t === 'light' ? 'hellen' : 'dunklen'} Modus.</p>
      <section><h3>Farben</h3><div class="admin-grid" data-colors></div><ul class="contrast" data-contrast></ul></section>
      ${SIZE_CONTROLS.map(([title, rows]) => `<section><h3>${title}</h3><div class="admin-grid" data-sizes="${title}"></div></section>`).join('')}
      <section><h3>Schrift</h3><div class="admin-grid" data-font></div></section>
      <div class="admin-actions">
        <button class="btn" type="button" data-copy>Werte kopieren</button>
        <button class="btn" type="button" data-reset>Alles zurücksetzen</button>
      </div>
      <textarea class="admin-out" data-out readonly hidden aria-label="Werte zum Kopieren"></textarea>`;

    const colors = panel.querySelector('[data-colors]');
    EDITABLE.forEach(name => {
      const id = 'adm-c-' + name;
      const row = document.createElement('label');
      row.className = 'admin-row'; row.htmlFor = id;
      row.innerHTML = `<span>${COLOR_LABELS[name] || name}</span><input type="color" id="${id}" value="${tokenValue(name)}">`;
      row.querySelector('input').addEventListener('input', e => { setColor(name, e.target.value); showContrast(); });
      colors.appendChild(row);
    });
    showContrast();

    SIZE_CONTROLS.forEach(([title, rows]) => {
      const box = panel.querySelector(`[data-sizes="${title}"]`);
      rows.forEach(([obj, key, label, min, max, step, what]) => {
        const id = `adm-${obj}-${key}`, val = OBJ[obj][key];
        const row = document.createElement('label');
        row.className = 'admin-row'; row.htmlFor = id;
        if (typeof val === 'boolean') {
          row.innerHTML = `<span>${label}</span><input type="checkbox" id="${id}" ${val ? 'checked' : ''}>`;
          row.querySelector('input').addEventListener('change', e => { OBJ[obj][key] = e.target.checked; saveSizes(fsLabel); rebuildSoon(what); });
        } else {
          row.innerHTML = `<span>${label} <output>${val}</output></span><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${val}">`;
          const out = row.querySelector('output');
          row.querySelector('input').addEventListener('input', e => {
            OBJ[obj][key] = +e.target.value; out.textContent = e.target.value; saveSizes(fsLabel); rebuildSoon(what);
          });
        }
        box.appendChild(row);
      });
    });

    const font = panel.querySelector('[data-font]');
    font.innerHTML = `<label class="admin-row" for="adm-fs"><span>Beschriftung (px) <output>${fsLabel}</output></span><input type="range" id="adm-fs" min="11" max="20" step="1" value="${fsLabel}"></label>`;
    font.querySelector('input').addEventListener('input', e => {
      fsLabel = +e.target.value; font.querySelector('output').textContent = fsLabel;
      document.documentElement.style.setProperty('--fs-label', fsLabel + 'px'); saveSizes(fsLabel);
    });

    panel.querySelector('[data-close]').onclick = () => toggle(false);
    panel.querySelector('[data-reset]').onclick = () => {
      resetColors();
      ['MAP', 'MOUNT', 'GRAPH'].forEach(k => Object.assign(OBJ[k], DEFAULTS[k]));
      fsLabel = DEFAULTS.fsLabel; document.documentElement.style.removeProperty('--fs-label');
      store.del(SIZES_KEY);
      hooks.map?.(); hooks.graph?.(); render();
    };
    panel.querySelector('[data-copy]').onclick = () => {
      const out = panel.querySelector('[data-out]');
      out.value = exportText(); out.hidden = false; out.select();
      navigator.clipboard?.writeText(out.value).catch(() => {});
    };
  }

  function showContrast() {
    const bg = tokenValue('bg'), surface = tokenValue('surface');
    const rows = [['Primär auf Hintergrund', 'primary', bg, 4.5], ['Akzent auf Hintergrund', 'accent', bg, 4.5],
      ['Text auf Hintergrund', 'ink', bg, 4.5], ['Text sekundär auf Panel', 'ink-mute', surface, 4.5], ['Gletscher-Dreieck auf Karte', 'glacier', tokenValue('plate'), 3]];
    panel.querySelector('[data-contrast]').innerHTML = rows.map(([label, name, against, need]) => {
      const r = contrast(tokenValue(name), against);
      return `<li class="${r >= need ? 'ok' : 'bad'}">${label}: ${r.toFixed(1)}:1 ${r >= need ? '(AA erfüllt)' : `(unter ${need}:1, AA nicht erfüllt)`}</li>`;
    }).join('');
  }

  function exportText() {
    const ov = colorOverrides();
    const css = ['dark', 'light'].map(t => {
      const e = Object.entries(ov[t] || {});
      if (!e.length) return '';
      const sel = t === 'light' ? ':root[data-theme="light"]' : ':root';
      return `/* css/tokens.css, ${t === 'light' ? 'heller' : 'dunkler'} Modus */\n${sel}{\n${e.map(([n, v]) => `  --c-${n}: ${v};`).join('\n')}\n}`;
    }).filter(Boolean).join('\n\n');
    const js = ['MAP', 'MOUNT', 'GRAPH'].map(k => {
      const ch = Object.keys(DEFAULTS[k]).filter(x => OBJ[k][x] !== DEFAULTS[k][x]);
      return ch.length ? `// js/config.js, ${k}\n${ch.map(x => `${x}: ${JSON.stringify(OBJ[k][x])},`).join('\n')}` : '';
    }).filter(Boolean).join('\n\n');
    const fs = fsLabel !== DEFAULTS.fsLabel ? `/* css/tokens.css */\n--fs-label: ${fsLabel / 16}rem;  /* ${fsLabel}px */` : '';
    return [css, js, fs].filter(Boolean).join('\n\n') || 'Keine Änderungen gegenüber den Standardwerten.';
  }

  function toggle(on = panel.hidden) {
    panel.hidden = !on;
    if (on) { render(); panel.querySelector('button').focus(); }
  }
  onTheme(() => { if (!panel.hidden && !panel.contains(document.activeElement)) render(); else if (!panel.hidden) showContrast(); });

  // Access: ?admin shows a button; Shift+A toggles anywhere (not while typing)
  const btn = document.getElementById('bAdmin');
  if (new URLSearchParams(location.search).has('admin')) btn.hidden = false;
  btn.addEventListener('click', () => toggle());
  document.addEventListener('keydown', e => {
    if (e.key === 'A' && e.shiftKey && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) toggle();
  });
}
