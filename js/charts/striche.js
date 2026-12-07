// Striche anderer Personen im Zungen-Diagramm (V8). Wer «Prüfen» drückt, schickt seine Linie an den Server
// (server.js: POST /api/striche, gespeichert in striche/striche.json). Beim Zeichnen liegen die letzten Striche
// blass im Hintergrund (GET /api/striche?g=<slug>).
// Ohne Server (statisches Hosting, Datei geöffnet): Fallback auf localStorage. Dann sind es nur die früheren
// Versuche aus diesem Browser, und das Label sagt das so.
//
// Werte immer in Metern, ein Wert pro Jahr von Stichjahr+1 bis zur letzten Messung.

const KEY = 'tales-v8-striche';
const MAX_LOCAL = 40;

function readLocal() {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; }
}
function writeLocal(all) {
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* privates Fenster: ohne Speicher */ }
}

/** { list: [[m, …], …], shared: true = vom Server (andere Personen), false = nur dieser Browser } */
export async function loadStriche(slug, n) {
  try {
    const r = await fetch(`api/striche?g=${encodeURIComponent(slug)}`, { headers: { accept: 'application/json' } });
    if (!r.ok) throw new Error(String(r.status));
    const j = await r.json();
    if (!Array.isArray(j.striche)) throw new Error('format');
    return { list: j.striche.filter((v) => Array.isArray(v) && v.length === n), shared: true };
  } catch {
    const mine = readLocal()[slug] || [];
    return { list: mine.map((e) => e.v).filter((v) => Array.isArray(v) && v.length === n), shared: false };
  }
}

/** Strich speichern. Gibt true zurück, wenn der Server ihn angenommen hat. */
export async function saveStrich(slug, values, shared) {
  const v = values.map((x) => Math.round(x * 10) / 10);
  if (shared) {
    try {
      const r = await fetch('api/striche', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ g: slug, v }) });
      if (r.ok) return true;
    } catch { /* weiter mit dem Fallback */ }
  }
  const all = readLocal();
  all[slug] = [...(all[slug] || []), { v, t: Date.now() }].slice(-MAX_LOCAL);
  writeLocal(all);
  return false;
}

export const median = (xs) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
