// Loads the data file and prepares it for the scene.
import { DATA_FILE, GLACIERS, YEAR_FROM, YEAR_TO, YEAR_STEP, H, RMAX } from './config.js';

// Linear interpolation over points sorted by year; clamps at both ends.
function interp(pts, yr) {
  if (yr <= pts[0].year) return pts[0].value;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    if (yr <= b.year) return a.value + (b.value - a.value) * (yr - a.year) / (b.year - a.year || 1);
  }
  return pts[pts.length - 1].value;
}

/**
 * Returns { glaciers, Y0, Y1, maxV, hY, rV }.
 * glaciers: copies of GLACIERS with `data: [{year, value}]` on the common year grid.
 * hY(year) -> y position, rV(value) -> ring radius.
 */
export async function loadData() {
  const rows = await d3.csv(DATA_FILE, d3.autoType);

  const years = [];
  for (let y = YEAR_FROM; y <= YEAR_TO; y += YEAR_STEP) years.push(y);

  const glaciers = GLACIERS.map(meta => {
    const pts = rows
      .filter(r => r.glacier_id === meta.id)
      .map(r => ({ year: r.year, value: r.value }))
      .sort((a, b) => a.year - b.year);
    if (!pts.length) throw new Error(`Keine Daten für "${meta.id}" in ${DATA_FILE}`);
    return { ...meta, data: years.map(year => ({ year, value: Math.round(interp(pts, year)) })) };
  });

  const allYears = glaciers.flatMap(g => g.data.map(d => d.year));
  const Y0 = Math.min(...allYears), Y1 = Math.max(...allYears);
  const maxV = Math.max(...glaciers.flatMap(g => g.data.map(d => d.value)));
  const hY = yr => (yr - Y0) / (Y1 - Y0) * H - H / 2;
  const rV = v => 0.15 + v / maxV * RMAX;

  return { glaciers, Y0, Y1, maxV, hY, rV };
}
