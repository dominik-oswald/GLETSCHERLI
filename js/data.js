// Loads the GLAMOS files from data/GLAMOS as they are and the map outline, and
// turns them into glaciers with positions (world units) and per-year plates.
import { FILES, LV95_EXTENT, MAP_WIDTH, GRAPH } from './config.js';

// ---------- GLAMOS CSV ----------
// Each file starts with citation lines, then a header, then unit lines. Data
// rows are the ones whose id column holds an SGI id such as "B36-26".
const SGI_ID = /^[A-Z]\d+[a-z]?-\d+/;
async function readGlamos(url, headerStart, idCol) {
  const text = await (await fetch(url)).text();
  const lines = text.split(/\r?\n/);
  const h = lines.findIndex(l => l.startsWith(headerStart));
  if (h < 0) throw new Error(`Kopfzeile nicht gefunden in ${url}`);
  return d3.csvParseRows(lines.slice(h + 1).join('\n')).filter(r => SGI_ID.test((r[idCol] || '').trim()));
}

// ---------- Map outline ----------
async function loadOutline() {
  const text = await (await fetch(FILES.map)).text();
  const d = new DOMParser().parseFromString(text, 'image/svg+xml').querySelector('path')?.getAttribute('d');
  if (!d) throw new Error(`Kein Umriss in ${FILES.map}`);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('style', 'position:absolute;width:0;height:0;visibility:hidden');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', d); svg.appendChild(path); document.body.appendChild(svg);
  const len = path.getTotalLength(), n = 900, pts = [];
  for (let i = 0; i < n; i++) { const p = path.getPointAtLength(i / n * len); pts.push([p.x, p.y]); }
  svg.remove();
  return pts;
}

// ---------- Length: cumulative change, most recent unbroken run ----------
// Starting from the newest observation, walk back to the observation whose end
// meets this one's start (within GRAPH.joinDays). Where nothing meets it, the
// change before is unknown and the run stops. Nothing is filled in.
// A number from a CSV cell, or null when the cell is empty or not a number.
const num = s => { const t = String(s ?? '').trim(); return t === '' || !Number.isFinite(+t) ? null : +t; };

// Every length observation as it is in the file (also the ones outside the run).
function lengthObs(rows) {
  return rows.map(r => ({ s: new Date(r[2]), e: new Date(r[4]), dl: num(r[6]), h: num(r[7]) }))
    .filter(o => !isNaN(o.s) && !isNaN(o.e) && o.dl !== null).sort((a, b) => a.e - b.e);
}

function lengthSeries(obs) {
  const day = 864e5;
  if (!obs.length) return null;
  const run = [obs[obs.length - 1]];
  for (;;) {
    const start = run[run.length - 1].s;
    const prev = obs.filter(o => o.s < start && Math.abs(o.e - start) <= GRAPH.joinDays * day);
    if (!prev.length) break;
    run.push(prev.reduce((a, b) => (Math.abs(b.e - start) < Math.abs(a.e - start) ? b : a)));
  }
  run.reverse();
  const perYear = new Map([[run[0].s.getFullYear(), 0]]);
  let total = 0;
  run.forEach(o => { total += o.dl; perYear.set(o.e.getFullYear(), total); });
  const s = [...perYear].map(([year, value]) => ({ year, value })).sort((a, b) => a.year - b.year);
  return s.length > 1 ? s : null;
}

// ---------- Volume: cumulative change since the earliest survey ----------
// volumechange.csv lists the change between every pair of surveys. The rows
// that start at the earliest survey give the cumulative change directly.
function volumeSeries(rows) {
  const yr = s => +String(s).slice(0, 4);
  const first = rows.reduce((a, r) => (r[3] < a ? r[3] : a), rows[0][3]);   // yyyymmdd strings sort by date
  const perYear = new Map([[yr(first), 0]]);
  rows.filter(r => r[3] === first && Number.isFinite(+r[9]))
    .sort((a, b) => (a[4] < b[4] ? -1 : 1))
    .forEach(r => perYear.set(yr(r[4]), +r[9]));                              // km³
  const s = [...perYear].map(([year, value]) => ({ year, value })).sort((a, b) => a.year - b.year);
  return s.length > 1 ? s : null;
}

// Every volume survey pair, as listed (for the glacier window)
function volumeSurveys(rows) {
  const yr = s => +String(s).slice(0, 4);
  return rows.map(r => ({
    from: yr(r[3]), to: yr(r[4]), dV: num(r[9]), dh: num(r[10]), bgeod: num(r[11]),
    aStart: num(r[5]), aStartYear: num(r[6]), aEnd: num(r[7]), aEndYear: num(r[8]),
  })).sort((a, b) => a.from - b.from || a.to - b.to);
}

// Glaciological mass balance per hydrological year (mm w.e., ELA m a.s.l., area km²)
function massSeries(rows) {
  const s = rows.map(r => ({
    s: new Date(r[2]), e: new Date(r[4]),
    bw: num(r[5]), bs: num(r[6]), ba: num(r[7]), ela: num(r[8]), aar: num(r[9]), area: num(r[10]),
  })).filter(o => !isNaN(o.e) && !isNaN(o.s) && o.ba !== null).sort((a, b) => a.e - b.e);
  return s.length ? s : null;
}

// Linear interpolation inside the measured range only (null outside).
export function valueAt(series, year) {
  if (!series) return null;
  for (let i = 1; i < series.length; i++) {
    const a = series[i - 1], b = series[i];
    if (year >= a.year && year <= b.year) return a.value + (b.value - a.value) * (year - a.year) / (b.year - a.year || 1);
  }
  return null;
}

/**
 * Returns { outline, plate: {w,d}, glaciers, selectable }
 * glacier: { id, name, x, z, area, has: {length, mass, volume},
 *            length?: [{year, value m}], volume?: [{year, value km³}],
 *            plates?: [{year, r m, v km³|null}], range (m), vRange (km³), ... }
 *   r: metres longer than at the shortest measured state
 *   v: volume (km³) more than at the smallest measured state = lost since that year
 */
export async function loadData() {
  const [list, lengthRows, volumeRows, massRows, outlineSvg] = await Promise.all([
    readGlamos(FILES.list, 'glacier name,', 1),
    readGlamos(FILES.length, 'glacier name,', 1),
    readGlamos(FILES.volume, 'SGI-ID,', 0),
    readGlamos(FILES.mass, 'glacier name,', 1),
    loadOutline(),
  ]);

  // LV95 -> world: centred, true proportions (x = east, +z = south), MAP_WIDTH wide,
  // so the swisstopo base map (cut to the same extent) lines up with the glaciers.
  const { e0, e1, n0, n1 } = LV95_EXTENT;
  const k = MAP_WIDTH / (e1 - e0), D = (n1 - n0) * k;
  const project = (e, n) => [(e - (e0 + e1) / 2) * k, ((n0 + n1) / 2 - n) * k];
  // SVG outline -> world: its bounding box is stretched onto the same extent (used without the base map)
  const xs = outlineSvg.map(p => p[0]), ys = outlineSvg.map(p => p[1]);
  const bx0 = Math.min(...xs), bx1 = Math.max(...xs), by0 = Math.min(...ys), by1 = Math.max(...ys);
  const svgToWorld = ([x, y]) => [((x - bx0) / (bx1 - bx0) - 0.5) * MAP_WIDTH, ((y - by0) / (by1 - by0) - 0.5) * D];

  const lengthById = d3.group(lengthRows, r => r[1].trim());
  const volumeById = d3.group(volumeRows, r => r[0].trim());
  const massById = d3.group(massRows, r => r[1].trim());

  const glaciers = list.map(r => {
    const id = r[1].trim();
    const [x, z] = project(+r[2], +r[3]);
    const area = num(r[4]);
    const g = { id, name: r[0].trim() || id, x, z, area, areaYear: r[5], has: { length: r[6] === '1', mass: r[7] === '1', volume: r[8] === '1' } };

    g.lengthObs = lengthById.has(id) ? lengthObs(lengthById.get(id)) : [];
    g.length = lengthSeries(g.lengthObs);
    g.volume = volumeById.has(id) ? volumeSeries(volumeById.get(id)) : null;
    g.surveys = volumeById.has(id) ? volumeSurveys(volumeById.get(id)) : [];
    g.mass = massById.has(id) ? massSeries(massById.get(id)) : null;

    if (g.length) {
      const L = g.length, first = L[0].year, last = L[L.length - 1].year;
      const minL = d3.min(L, d => d.value);
      g.firstYear = first; g.lastYear = last;
      g.change = L[L.length - 1].value;            // m over the run
      g.range = d3.max(L, d => d.value) - minL;    // widest plate, m
      const minV = g.volume ? d3.min(g.volume, d => d.value) : 0;
      if (g.volume) {
        g.vFirst = g.volume[0].year; g.vLast = g.volume[g.volume.length - 1].year;
        g.vChange = g.volume[g.volume.length - 1].value;   // km³ since the first survey
      }
      const years = new Set([first, last]);
      for (let y = Math.ceil(first / GRAPH.step) * GRAPH.step; y < last; y += GRAPH.step) years.add(y);
      // also a plate at the first and last volume survey, so the deepest plate is a measured value
      [g.vFirst, g.vLast].forEach(y => { if (y > first && y < last) years.add(y); });
      g.plates = [...years].sort((a, b) => a - b).map(year => {
        const vc = valueAt(g.volume, year);
        return {
          year,
          r: valueAt(L, year) - minL,
          v: vc === null ? null : vc - minV,
          rMeasured: L.some(d => d.year === year),
          vMeasured: !!g.volume?.some(d => d.year === year),
        };
      });
      g.vRange = d3.max(g.plates, p => p.v ?? 0);  // deepest plate, km³
    }
    g.selectable = !!(g.plates && g.range > 0);    // a run without any change draws nothing
    return g;
  });

  return {
    outline: outlineSvg.map(svgToWorld),
    plate: { w: MAP_WIDTH, d: D },
    kmToWorld: MAP_WIDTH / ((e1 - e0) / 1000),
    glaciers,
    selectable: glaciers.filter(g => g.selectable),
  };
}
