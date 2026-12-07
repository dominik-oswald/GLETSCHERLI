// Baut dist/ für Netlify: nur die Dateien, die die Seite im Browser lädt (wie PUBLIC in server.js).
// Kein server.js, keine .env, kein node_modules, keine Skripte und Prompts. Die Seite ist rein statisch,
// der Chat (/api/chat) wird im Browser nirgends aufgerufen. assets/photos braucht die Seite nicht.
// Start: npm run dist  → Ordner dist/ auf https://app.netlify.com/drop ziehen

import { rm, mkdir, cp, writeFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'dist');
const COPY = ['index.html', 'ticker.html', 'css', 'js', 'data', 'assets/relief', 'assets/tiles', 'assets/logo'];   // V15: ohne Wappen, mit Logo

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
for (const p of COPY) await cp(path.join(ROOT, p), path.join(OUT, p), { recursive: true, filter: (src) => !path.basename(src).startsWith('.') });

// Netlify: Kacheln und Relief ändern sich nie → lange cachen; HTML, JS, CSS und Daten immer frisch prüfen.
// Neue Bilder in assets/ brauchen darum eine neue Adresse (Relief: ?v=13 in data/relief.json).
await writeFile(path.join(OUT, '_headers'), `/assets/*
  Cache-Control: public, max-age=31536000, immutable

/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
`);

async function size(dir) {
  let n = 0, files = 0;
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) { const s = await size(f); n += s.n; files += s.files; } else { n += (await stat(f)).size; files++; }
  }
  return { n, files };
}
const s = await size(OUT);
console.log(`dist/ fertig: ${s.files} Dateien, ${(s.n / 1e6).toFixed(1)} MB`);
