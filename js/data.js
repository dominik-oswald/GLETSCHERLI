// Loads the data files and the map outline, and puts everything into world units.
import { FILES, LV95_EXTENT, MAP_WIDTH, GRAPH } from './config.js';

// Samples the SVG outline path into points (SVG user units).
async function loadOutline() {
  const text = await (await fetch(FILES.map)).text();
  const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
  const d = doc.querySelector('path')?.getAttribute('d');
  if (!d) throw new Error(`Kein Umriss in ${FILES.map}`);
  // getPointAtLength needs the path in the document
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('style', 'position:absolute;width:0;height:0;visibility:hidden');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', d);
  svg.appendChild(path); document.body.appendChild(svg);
  const len = path.getTotalLength(), n = 900, pts = [];
  for (let i = 0; i < n; i++) { const p = path.getPointAtLength(i / n * len); pts.push([p.x, p.y]); }
  svg.remove();
  return pts;
}

// Linear interpolation inside the measured range only (never beyond it).
function valueAt(series, year) {
  for (let i = 1; i < series.length; i++) {
    const a = series[i - 1], b = series[i];
    if (year >= a.year && year <= b.year) return a.value + (b.value - a.value) * (year - a.year) / (b.year - a.year || 1);
  }
  return null;
}

/**
 * Returns { outline: [[x,z]], plate: {w,d}, glaciers: [...], withLength: [...] }
 * Each glacier: { id, name, x, z, area, maslMax, series?, rings?, ... }
 *   series: [{year, value}] cumulative length change in m, as measured
 *   rings:  [{year, r}] r = metres longer than at the shortest measured state
 */
export async function loadData() {
  const [rows, lengthRows, outlineSvg] = await Promise.all([
    d3.csv(FILES.glaciers, d3.autoType),
    d3.csv(FILES.length, d3.autoType),
    loadOutline(),
  ]);

  // SVG outline -> world: centre on the outline, scale to MAP_WIDTH
  const xs = outlineSvg.map(p => p[0]), ys = outlineSvg.map(p => p[1]);
  const bx0 = Math.min(...xs), bx1 = Math.max(...xs), by0 = Math.min(...ys), by1 = Math.max(...ys);
  const k = MAP_WIDTH / (bx1 - bx0), cx = (bx0 + bx1) / 2, cy = (by0 + by1) / 2;
  const svgToWorld = ([x, y]) => [(x - cx) * k, (y - cy) * k];   // svg y down = world +z = south
  const outline = outlineSvg.map(svgToWorld);

  // LV95 -> SVG bbox -> world
  const { e0, e1, n0, n1 } = LV95_EXTENT;
  const project = (e, n) => svgToWorld([
    bx0 + (e - e0) / (e1 - e0) * (bx1 - bx0),
    by0 + (n1 - n) / (n1 - n0) * (by1 - by0),
  ]);

  const byId = d3.group(lengthRows, r => r.glacier_id);
  const glaciers = rows.map(r => {
    const [x, z] = project(r.x, r.y);
    const g = { id: r.glacier_id, name: r.name || 'Ohne Namen', x, z, area: r.area_km2 ?? 0, maslMax: r.masl_max };
    const s = byId.get(r.glacier_id);
    if (r.has_length && s && s.length > 1) {
      g.series = s.map(d => ({ year: d.year, value: d.cumulative_length })).sort((a, b) => a.year - b.year);
      const first = g.series[0].year, last = g.series[g.series.length - 1].year;
      const minV = d3.min(g.series, d => d.value), maxV = d3.max(g.series, d => d.value);
      g.firstYear = first; g.lastYear = last;
      g.change = g.series[g.series.length - 1].value;     // total change over the run, m
      g.range = maxV - minV;                              // largest ring, m
      const years = new Set([first, last]);
      for (let y = Math.ceil(first / GRAPH.ringStep) * GRAPH.ringStep; y < last; y += GRAPH.ringStep) years.add(y);
      g.rings = [...years].sort((a, b) => a - b).map(year => ({ year, r: valueAt(g.series, year) - minV }));
    }
    g.selectable = !!(g.rings && g.range > 0);   // a series without any change draws no rings
    return g;
  });

  return {
    outline,
    plate: { w: MAP_WIDTH, d: (by1 - by0) * k },
    glaciers,
    withLength: glaciers.filter(g => g.selectable),
  };
}
