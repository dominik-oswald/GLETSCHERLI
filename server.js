// Lokaler Server: liefert die statische Seite aus und leitet POST /api/chat an api/chat.js weiter.
// Start: npm start  (liest ANTHROPIC_API_KEY aus .env, falls vorhanden)

import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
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
// Nur diese Ordner und Dateien werden ausgeliefert (kein server.js, keine .env, kein node_modules)
const PUBLIC = ['index.html', 'css/', 'js/', 'data/', 'assets/'];

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');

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
  console.log(`Zwei Gletscher (V3) läuft auf http://localhost:${PORT}`);
  if (!process.env.ANTHROPIC_API_KEY) console.log('Hinweis: ANTHROPIC_API_KEY fehlt. Die Seite läuft, der Chat nicht. Siehe README.');
});
