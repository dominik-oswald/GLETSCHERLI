// Lokaler Server: liefert die statische Seite aus und leitet POST /api/chat an api/chat.js weiter.
// V8: GET/POST /api/striche für die Striche anderer Personen im Zungen-Diagramm (gespeichert in striche/striche.json,
// der Ordner wird nicht ausgeliefert).
// Start: npm start  (liest ANTHROPIC_API_KEY aus .env, falls vorhanden)

import { createServer } from 'node:http';
import { readFile, stat, writeFile, rename, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import chatHandler from './api/chat.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 8000;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2', '.csv': 'text/csv; charset=utf-8',
};
// Nur diese Ordner und Dateien werden ausgeliefert (kein server.js, keine .env, kein node_modules, keine striche/)
const PUBLIC = ['index.html', 'ticker.html', 'css/', 'js/', 'data/', 'assets/'];

// ---------- Striche (V8): pro Gletscher höchstens 400, ein Wert pro Jahr von Stichjahr+1 bis zur letzten Messung,
// in Metern. Geprüft werden Gletscher, Anzahl und Wertebereich (aus data/<gletscher>.json → v7.length_cut).
const STRICHE_DIR = path.join(ROOT, 'striche');
const STRICHE_FILE = path.join(STRICHE_DIR, 'striche.json');
const STRICHE_MAX = 400, STRICHE_SHOW = 60, STRICHE_PER_HOUR = 30;
const EXPECT = {};
for (const g of ['aletsch', 'silvretta', 'clariden', 'pizol']) {
  try {
    const C = JSON.parse(await readFile(path.join(ROOT, 'data', `${g}.json`), 'utf8')).v7.length_cut;
    const r = Math.abs(C.last_m);
    EXPECT[g] = { n: C.last - C.year, lo: -3 * r - 10, hi: r + 10 };
  } catch { /* ohne Daten kein Zeichnen für diesen Gletscher */ }
}
let striche = null;
async function strichListe() {
  if (striche) return striche;
  try { striche = JSON.parse(await readFile(STRICHE_FILE, 'utf8')); } catch { striche = {}; }
  return striche;
}
let saving = Promise.resolve();
function strichSpeichern() {
  saving = saving.then(async () => {
    await mkdir(STRICHE_DIR, { recursive: true });
    const tmp = `${STRICHE_FILE}.tmp`;
    await writeFile(tmp, JSON.stringify(striche));
    await rename(tmp, STRICHE_FILE);
  }).catch((e) => console.error('Striche speichern:', e.message));
  return saving;
}
const strichHits = new Map();
const json = (res, code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); };

async function strichApi(req, res, url) {
  const all = await strichListe();
  if (req.method === 'GET') {
    const g = url.searchParams.get('g');
    if (!EXPECT[g]) return json(res, 400, { error: 'gletscher' });
    const list = all[g] || [];
    return json(res, 200, { n: list.length, striche: list.slice(-STRICHE_SHOW).map((e) => e.v) });
  }
  if (req.method !== 'POST') return json(res, 405, { error: 'methode' });
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 20_000) return json(res, 413, { error: 'gross' });
  }
  let body;
  try { body = JSON.parse(raw); } catch { return json(res, 400, { error: 'json' }); }
  const ex = EXPECT[body?.g];
  const v = body?.v;
  if (!ex || !Array.isArray(v) || v.length !== ex.n || !v.every((x) => typeof x === 'number' && Number.isFinite(x) && x >= ex.lo && x <= ex.hi)) {
    return json(res, 400, { error: 'werte' });
  }
  const ip = req.socket.remoteAddress || '?';
  const now = Date.now();
  const hits = (strichHits.get(ip) || []).filter((t) => now - t < 3600_000);
  if (hits.length >= STRICHE_PER_HOUR) return json(res, 429, { error: 'zu viele' });
  hits.push(now);
  strichHits.set(ip, hits);
  all[body.g] = [...(all[body.g] || []), { v: v.map((x) => Math.round(x * 10) / 10), t: now }].slice(-STRICHE_MAX);
  await strichSpeichern();
  return json(res, 201, { ok: true, n: all[body.g].length });
}

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');

  if (url.pathname === '/api/striche') return strichApi(req, res, url);

  if (url.pathname === '/api/chat') {
    let raw = '';
    for await (const chunk of req) {
      raw += chunk;
      if (raw.length > 100_000) { res.writeHead(413).end(); return; }
    }
    req.body = raw;
    return chatHandler(req, res);
  }

  const rel = decodeURIComponent(url.pathname).replace(/^\/+/, '') || 'index.html';
  const file = path.join(ROOT, rel);
  if (!file.startsWith(ROOT + path.sep) || !PUBLIC.some((p) => rel === p || rel.startsWith(p))) {
    res.writeHead(404).end('Nicht gefunden');
    return;
  }
  try {
    if (!(await stat(file)).isFile()) throw new Error();
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
    res.end(await readFile(file));
  } catch {
    res.writeHead(404).end('Nicht gefunden');
  }
}).listen(PORT, () => {
  console.log(`tales V8 läuft auf http://localhost:${PORT}`);
});
