// Admin-Fenster, Teil 1 (klassisches Skript im <head>, läuft vor dem ersten Bild):
// gespeicherte Farben, Schriften und Grössen aus localStorage setzen, damit nichts aufblitzt.
// Das Fenster selbst (js/admin.js) lädt erst, wenn man es öffnet: Shift+A oder ?admin in der URL.
(function () {
  var KEY = 'tales-v10-theme';
  var base = document.currentScript ? document.currentScript.src : location.href;
  var t = null;
  try { t = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { t = null; }
  if (t && t.vars) {
    var st = document.documentElement.style;
    for (var k in t.vars) {
      if (/^--[a-z0-9-]+$/.test(k) && typeof t.vars[k] === 'string') st.setProperty(k, t.vars[k]);
    }
  }
  if (t && t.fonts && typeof t.fonts.href === 'string' && /^https:\/\/fonts\.googleapis\.com\/css2\?/.test(t.fonts.href)) {
    var l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = t.fonts.href;
    l.setAttribute('data-admin-font', '');
    document.head.appendChild(l);
  }

  function open() {
    import(new URL('admin.js', base).href).then(function (m) { m.toggleAdmin(); }).catch(function (e) { console.error(e); });
  }
  document.addEventListener('keydown', function (e) {
    if (!e.shiftKey || e.metaKey || e.ctrlKey || e.altKey || (e.key !== 'A' && e.key !== 'a')) return;
    var el = e.target;
    if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
    e.preventDefault();
    open();
  });
  if (new URLSearchParams(location.search).has('admin')) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', open, { once: true });
    else open();
  }
})();
