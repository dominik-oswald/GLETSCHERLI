// Admin-Fenster, Teil 2 (V8): schwebendes Panel unten links, um Farben, Schriften, Grössen und Diagramm-Details
// selbst anzupassen. Alles läuft über CSS-Variablen aus css/tokens.css, live auf <html>. Gespeichert wird nur in
// diesem Browser (localStorage 'tales-v10-theme'); js/theme-boot.js setzt die Werte beim nächsten Laden vor dem
// ersten Bild. Export und Import als JSON, Zurücksetzen pro Gruppe oder ganz.
// Öffnen: Shift+A oder ?admin in der URL. ESC (im Panel) oder × schliesst.

const KEY = 'tales-v10-theme';
const root = document.documentElement;

// ---------- Was sich einstellen lässt
const COLORS = [
  ['--accent', 'Akzent (Flächen, Linien, grosse Zahlen)'],
  ['--accent-text', 'Akzent für kleinen Text'],
  ['--loss', 'Verlust (Balken)'],
  ['--gain', 'Zuwachs (Balken)'],
  ['--ssp-green', 'Szenario grün (Pariser Ziele)'],
  ['--ssp-orange', 'Szenario orange (Mittel)'],
  ['--ssp-red', 'Szenario rot (Worst Case)'],
  ['--ice-1', 'Eis 1 (hell)'],
  ['--ice-2', 'Eis 2 (Flächen, Zunge)'],
  ['--ice-3', 'Eis 3'],
  ['--ice-4', 'Eis 4 (dunkel)'],
  ['--water', 'Wasser'],
  ['--dust', 'Saharastaub'],
  ['--circle-color', 'Kreislinie (Zürich HB)'],
  ['--ch-fill', 'Schweiz: Fläche (Hero)'],
  ['--ch-line', 'Schweiz: Umriss (Hero)'],
  ['--lake', 'Seen (Hero)'],
  ['--map-bg', 'Hintergrund der Karte (Hero)'],
  ['--ink', 'Text'],
  ['--ink-2', 'Text, zweite Stufe'],
  ['--mute', 'Grau (Beschriftungen)'],
  ['--line', 'Linien'],
  ['--bg', 'Hintergrund'],
];
const TEXT_FONTS = [
  ['Inter Tight', null],   // lädt die Seite schon
  ['Inter', 'Inter:wght@400;500;600;700'],
  ['DM Sans', 'DM+Sans:wght@400;500;600;700'],
  ['Work Sans', 'Work+Sans:wght@400;500;600;700'],
  ['IBM Plex Sans', 'IBM+Plex+Sans:wght@400;500;600;700'],
  ['Space Grotesk', 'Space+Grotesk:wght@400;500;600;700'],
];
const NUM_FONTS = [
  ['Instrument Serif', null],
  ['DM Serif Display', 'DM+Serif+Display'],
  ['Fraunces', 'Fraunces:wght@400;600'],
  ['Playfair Display', 'Playfair+Display:wght@400;600'],
  ['wie Text', null],
];
// Grössen: Regler auf den Höchstwert in rem; daraus wird dasselbe clamp() wie in tokens.css
const SIZES = [
  { v: '--font-scale', label: 'Grundgrösse', min: 0.85, max: 1.25, step: 0.01, def: 1, out: (x) => `× ${x.toFixed(2)}`, css: (x) => String(x) },
  { v: '--text-body', label: 'Fliesstext neben den Diagrammen', min: 0.9, max: 1.4, step: 0.0125, def: 1.0625, out: (x) => `${Math.round(x * 16)} px`, css: (x) => `${x}rem` },
  { v: '--text-title', label: 'Titel der Schritte', min: 2.25, max: 5, step: 0.05, def: 3.5, out: (x) => `bis ${Math.round(x * 16)} px`, css: (x) => `clamp(${(x * 0.643).toFixed(3)}rem, ${(x * 1.057).toFixed(3)}vw, ${x}rem)` },
  { v: '--text-num', label: 'Grosse Zahlen', min: 3, max: 6, step: 0.05, def: 4, out: (x) => `bis ${Math.round(x * 16)} px`, css: (x) => `clamp(${(x * 0.6875).toFixed(3)}rem, ${(x * 1.25).toFixed(3)}vw, ${x}rem)` },
  { v: '--text-time', label: 'Massstab: Zeit («1 Minute»)', min: 5, max: 11, step: 0.1, def: 8, out: (x) => `bis ${Math.round(x * 16)} px`, css: (x) => `clamp(${(x * 0.406).toFixed(3)}rem, ${(x * 1.0625).toFixed(3)}vw, ${x}rem)` },
];
const CHART = [
  { v: '--bar-opacity', label: 'Deckkraft der Balken', min: 0.3, max: 1, step: 0.05, def: 0.85, out: (x) => `${Math.round(x * 100)} %`, css: (x) => String(x) },
  { v: '--line-w', label: 'Linie der Zunge', min: 1, max: 5, step: 0.25, def: 2, out: (x) => `${x} px`, css: (x) => String(x) },
  { v: '--ssp-line-w', label: 'Linien der Szenarien', min: 1, max: 5, step: 0.25, def: 2.25, out: (x) => `${x} px`, css: (x) => String(x) },
  { v: '--hs-size', label: 'Punkte zum Anklicken', min: 6, max: 18, step: 1, def: 10, out: (x) => `${x} px`, css: (x) => `${x}px` },
  { v: '--circle-w', label: 'Kreis: Dicke der Kreislinie', min: 0.5, max: 6, step: 0.25, def: 2, out: (x) => `${x} px`, css: (x) => String(x) },
  { v: '--circle-dash', label: 'Kreis: Strichlänge (0 = durchgezogen)', min: 0, max: 20, step: 1, def: 7, out: (x) => (x ? `${x} px` : 'durchgezogen'), css: (x) => String(x) },
  { v: '--spoke-w', label: 'Kreis: Dicke der Radiuslinie', min: 1, max: 8, step: 0.5, def: 4, out: (x) => `${x} px`, css: (x) => String(x) },
  { v: '--map-fade', label: 'Karte: Breite des Verlaufs', min: 0, max: 35, step: 1, def: 14, out: (x) => `${x} %`, css: (x) => `${x}%` },
  { v: '--map-dim', label: 'Karte: um den Kreis abdunkeln', min: 0, max: 0.6, step: 0.02, def: 0.3, out: (x) => `${Math.round(x * 100)} %`, css: (x) => String(x) },
  { v: '--relief', label: 'Hero-Karte: Stärke des Reliefs', min: 0, max: 1, step: 0.05, def: 0.9, out: (x) => `${Math.round(x * 100)} %`, css: (x) => String(x) },
];

// ---------- Speicher
function load() {
  try {
    const t = JSON.parse(localStorage.getItem(KEY) || 'null');
    return t && typeof t === 'object' ? { vars: t.vars || {}, fonts: t.fonts || {}, raw: t.raw || {} } : { vars: {}, fonts: {}, raw: {} };
  } catch { return { vars: {}, fonts: {}, raw: {} }; }
}
let theme = load();
let saveT = 0;
function save() {
  clearTimeout(saveT);
  saveT = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(theme)); } catch { /* ohne Speicher */ } }, 250);
}
let resizeT = 0;
function changed(layout = false) {
  window.dispatchEvent(new Event('theme'));
  if (layout) {
    clearTimeout(resizeT);
    resizeT = setTimeout(() => (document.fonts?.ready || Promise.resolve()).then(() => window.dispatchEvent(new Event('resize'))), 220);
  }
}
function setVar(name, value, layout = false) {
  if (value == null) { root.style.removeProperty(name); delete theme.vars[name]; }
  else { root.style.setProperty(name, value); theme.vars[name] = value; }
  save();
  changed(layout);
}

// ---------- Farben lesen: der Browser löst var() und color-mix() auf
const probe = () => {
  let el = document.querySelector('[data-admin-probe]');
  if (!el) { el = document.createElement('i'); el.setAttribute('data-admin-probe', ''); el.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none'; document.body.append(el); }
  return el;
};
function rgbOf(name) {
  const el = probe();
  el.style.color = `var(${name})`;
  const m = getComputedStyle(el).color.match(/[\d.]+/g) || ['0', '0', '0'];
  return m.slice(0, 3).map(Number);
}
const hexOf = (name) => `#${rgbOf(name).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
function luminance([r, g, b]) {
  const f = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
const contrast = (a, b) => { const [x, y] = [luminance(rgbOf(a)), luminance(rgbOf(b))].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

// ---------- Schriften
function fontHref(text, num) {
  const fam = [TEXT_FONTS.find((f) => f[0] === text)?.[1], NUM_FONTS.find((f) => f[0] === num)?.[1]].filter(Boolean);
  return fam.length ? `https://fonts.googleapis.com/css2?${fam.map((f) => `family=${f}`).join('&')}&display=swap` : null;
}
function applyFonts(text, num) {
  theme.fonts = { text, num };
  const href = fontHref(text, num);
  document.querySelectorAll('link[data-admin-font]').forEach((l) => l.remove());
  if (href) {
    theme.fonts.href = href;
    const l = document.createElement('link');
    l.rel = 'stylesheet'; l.href = href; l.setAttribute('data-admin-font', '');
    document.head.append(l);
  }
  if (text === 'Inter Tight') { root.style.removeProperty('--font-text'); delete theme.vars['--font-text']; }
  else setVar('--font-text', `"${text}", "Helvetica Neue", Arial, sans-serif`);
  if (num === 'Instrument Serif') { root.style.removeProperty('--font-num'); delete theme.vars['--font-num']; }
  else setVar('--font-num', num === 'wie Text' ? 'var(--font-text)' : `"${num}", Georgia, serif`);
  save();
  changed(true);
}

// ---------- Panel
let panel = null;
const el = (tag, attrs = {}, text) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (text != null) e.textContent = text;
  return e;
};

function colorRow(name, label) {
  const row = el('div', { class: 'adm-row adm-row--color' });
  const id = `adm${name.replace(/-/g, '_')}`;
  const lab = el('label', { for: id }, label);
  const pick = el('input', { type: 'color', id });
  const hex = el('input', { type: 'text', class: 'adm-hex', spellcheck: 'false', maxlength: '7', 'aria-label': `${label}, Hex` });
  const reset = el('button', { type: 'button', class: 'adm-x', title: 'Zurücksetzen', 'aria-label': `${label} zurücksetzen` }, '↺');
  const read = () => { const v = hexOf(name); if (document.activeElement !== pick) pick.value = v; if (document.activeElement !== hex) hex.value = v; reset.hidden = !(name in theme.vars); };
  pick.addEventListener('input', () => { setVar(name, pick.value); hex.value = pick.value; reset.hidden = false; refresh(); });
  hex.addEventListener('change', () => {
    const v = hex.value.trim();
    if (/^#[0-9a-f]{6}$/i.test(v)) { setVar(name, v.toLowerCase()); pick.value = v.toLowerCase(); reset.hidden = false; refresh(); } else read();
  });
  reset.addEventListener('click', () => { setVar(name, null); refresh(); });
  row.append(lab, pick, hex, reset);
  row.read = read;
  return row;
}

function sliderRow(d) {
  const row = el('div', { class: 'adm-row adm-row--range' });
  const id = `adm${d.v.replace(/-/g, '_')}`;
  const lab = el('label', { for: id }, d.label);
  const out = el('output', { for: id });
  const range = el('input', { type: 'range', id, min: String(d.min), max: String(d.max), step: String(d.step) });
  const reset = el('button', { type: 'button', class: 'adm-x', title: 'Zurücksetzen', 'aria-label': `${d.label} zurücksetzen` }, '↺');
  const valOf = () => (theme.vars[`${d.v}`] != null && theme.raw?.[d.v] != null ? theme.raw[d.v] : d.def);
  const read = () => { const v = Number(valOf()); range.value = String(v); out.textContent = d.out(v); reset.hidden = !(d.v in theme.vars); };
  range.addEventListener('input', () => {
    const v = Number(range.value);
    theme.raw = { ...(theme.raw || {}), [d.v]: v };
    setVar(d.v, d.css(v), true);
    out.textContent = d.out(v);
    reset.hidden = false;
  });
  reset.addEventListener('click', () => { if (theme.raw) delete theme.raw[d.v]; setVar(d.v, null, true); read(); });
  const top = el('div', { class: 'adm-range-top' });
  top.append(lab, out, reset);
  row.append(top, range);
  row.read = read;
  return row;
}

function selectRow(label, list, cur, onChange) {
  const row = el('div', { class: 'adm-row adm-row--select' });
  const id = `adm-${label.replace(/\W+/g, '-')}`;
  const lab = el('label', { for: id }, label);
  const sel = el('select', { id });
  for (const [name] of list) { const o = el('option', { value: name }, name); sel.append(o); }
  sel.value = cur;
  sel.addEventListener('change', () => onChange(sel.value));
  row.append(lab, sel);
  return { row, sel };
}

let rows = [];
let contrastEl = null;
function refresh() {
  rows.forEach((r) => r.read?.());
  if (contrastEl) {
    const c = contrast('--accent-text', '--bg'), c2 = contrast('--accent', '--bg');
    contrastEl.textContent = `Kontrast Akzent-Text zu Hintergrund: ${c.toFixed(1)}:1 ${c >= 4.5 ? '✓ reicht für Fliesstext' : '⚠ unter 4.5:1, kleiner Text wird schwer lesbar'} · Akzent: ${c2.toFixed(1)}:1 ${c2 >= 3 ? '✓' : '⚠ unter 3:1'}`;
    contrastEl.classList.toggle('is-warn', c < 4.5 || c2 < 3);
  }
}

function group(title, open, build, resetVars) {
  const d = el('details', { class: 'adm-group' });
  if (open) d.open = true;
  const sum = el('summary', {}, title);
  const body = el('div', { class: 'adm-group-body' });
  build(body);
  const reset = el('button', { type: 'button', class: 'adm-link' }, `${title} zurücksetzen`);
  reset.addEventListener('click', () => {
    resetVars().forEach((v) => { root.style.removeProperty(v); delete theme.vars[v]; if (theme.raw) delete theme.raw[v]; });
    if (title.startsWith('Schriften')) { theme.fonts = {}; document.querySelectorAll('link[data-admin-font]').forEach((l) => l.remove()); }
    save(); changed(true); refresh();
  });
  body.append(reset);
  d.append(sum, body);
  return d;
}

function build() {
  panel = el('aside', { class: 'admin', 'aria-label': 'Admin: Farben, Schriften und Diagramm-Details' });
  const head = el('div', { class: 'adm-head' });
  const title = el('p', { class: 'adm-title' });
  title.append(el('b', {}, 'Admin'), el('span', {}, 'Nur in diesem Browser gespeichert'));
  const min = el('button', { type: 'button', class: 'adm-icon', 'aria-expanded': 'true', 'aria-label': 'Einklappen' }, '–');
  const close = el('button', { type: 'button', class: 'adm-icon', 'aria-label': 'Admin schliessen' }, '×');
  head.append(title, min, close);
  const body = el('div', { class: 'adm-body' });
  rows = [];

  body.append(group('Farben', true, (b) => {
    contrastEl = el('p', { class: 'adm-contrast', 'aria-live': 'polite' });
    b.append(contrastEl);
    for (const [v, label] of COLORS) { const r = colorRow(v, label); rows.push(r); b.append(r); }
  }, () => COLORS.map((c) => c[0])));

  body.append(group('Schriften und Grössen', false, (b) => {
    const curText = () => theme.fonts.text || 'Inter Tight';
    const curNum = () => theme.fonts.num || 'Instrument Serif';
    const t = selectRow('Textschrift', TEXT_FONTS, curText(), (v) => applyFonts(v, curNum()));
    t.row.read = () => { t.sel.value = curText(); };
    const n = selectRow('Zahlenschrift', NUM_FONTS, curNum(), (v) => applyFonts(curText(), v));
    n.row.read = () => { n.sel.value = curNum(); };
    rows.push(t.row, n.row);
    b.append(t.row, n.row);
    for (const d of SIZES) { const r = sliderRow(d); rows.push(r); b.append(r); }
  }, () => ['--font-text', '--font-num', ...SIZES.map((d) => d.v)]));

  body.append(group('Diagramm-Details', false, (b) => {
    for (const d of CHART) { const r = sliderRow(d); rows.push(r); b.append(r); }
  }, () => CHART.map((d) => d.v)));

  // Export, Import, alles zurücksetzen
  const foot = el('div', { class: 'adm-foot' });
  const exp = el('button', { type: 'button', class: 'adm-btn' }, 'Export JSON');
  const imp = el('button', { type: 'button', class: 'adm-btn' }, 'Import JSON');
  const file = el('input', { type: 'file', accept: 'application/json,.json', hidden: '' });
  const all = el('button', { type: 'button', class: 'adm-btn adm-btn--warn' }, 'Alles zurücksetzen');
  const msg = el('p', { class: 'adm-msg', 'aria-live': 'polite' });
  exp.addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(theme, null, 2)], { type: 'application/json' });
    const a = el('a', { href: URL.createObjectURL(blob), download: 'tales-theme.json' });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    msg.textContent = 'tales-theme.json gespeichert.';
  });
  imp.addEventListener('click', () => file.click());
  file.addEventListener('change', async () => {
    const f = file.files?.[0];
    if (!f) return;
    try {
      const t = JSON.parse(await f.text());
      const vars = {};
      for (const [k, v] of Object.entries(t.vars || {})) if (/^--[a-z0-9-]+$/.test(k) && typeof v === 'string' && v.length < 200 && !/[;{}<>]/.test(v)) vars[k] = v;
      Object.keys(theme.vars).forEach((k) => root.style.removeProperty(k));
      theme = { vars, fonts: {}, raw: typeof t.raw === 'object' && t.raw ? t.raw : {} };
      for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
      const tf = TEXT_FONTS.find((x) => x[0] === t.fonts?.text)?.[0] || 'Inter Tight';
      const nf = NUM_FONTS.find((x) => x[0] === t.fonts?.num)?.[0] || 'Instrument Serif';
      applyFonts(tf, nf);
      save(); changed(true); refresh();
      msg.textContent = `${f.name} geladen.`;
    } catch {
      msg.textContent = 'Die Datei liess sich nicht lesen (kein gültiges JSON).';
    }
    file.value = '';
  });
  all.addEventListener('click', () => {
    Object.keys(theme.vars).forEach((k) => root.style.removeProperty(k));
    document.querySelectorAll('link[data-admin-font]').forEach((l) => l.remove());
    theme = { vars: {}, fonts: {}, raw: {} };
    try { localStorage.removeItem(KEY); } catch { /* egal */ }
    changed(true); refresh();
    msg.textContent = 'Alles auf die Werte von V8 zurückgesetzt.';
  });
  foot.append(exp, imp, all, file, msg);

  panel.append(head, body, foot);
  min.addEventListener('click', () => {
    const on = panel.classList.toggle('is-min');
    min.setAttribute('aria-expanded', String(!on));
    min.setAttribute('aria-label', on ? 'Aufklappen' : 'Einklappen');
    min.textContent = on ? '+' : '–';
  });
  close.addEventListener('click', () => toggleAdmin(false));
  panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); toggleAdmin(false); } });
  document.body.append(panel);
  refresh();
}

/** Panel zeigen oder verstecken (ohne Argument: umschalten) */
export function toggleAdmin(on) {
  const fresh = !panel;
  if (fresh) build();
  const show = on ?? (fresh ? true : panel.hidden);
  panel.hidden = !show;
  if (show) { refresh(); panel.querySelector('summary')?.focus({ preventScroll: true }); }
}
