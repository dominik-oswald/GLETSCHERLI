// Central settings. Change values here, not inside the modules.

export const FILES = {
  glaciers: 'data/glaciers.csv',          // built by tools/prepare_data.py
  length: 'data/length_change.csv',       // built by tools/prepare_data.py
  map: 'assets/map_switzerland.svg',      // stylised outline of Switzerland
};

// The outline in the SVG is stylised, not georeferenced. Its bounding box is
// stretched onto Switzerland's extent in LV95 (EPSG:2056) so the glacier
// points (LV95 metres) land on it. Values: swisstopo national boundary extent.
export const LV95_EXTENT = { e0: 2485410, e1: 2833858, n0: 1075269, n1: 1295934 };

// World units (three.js). The map lies on the ground plane (x = east, -z = north).
export const MAP_WIDTH = 10;

// Glacier dots: radius = DOT_MIN + sqrt(area km²) * DOT_K
export const DOT_MIN = 0.022;
export const DOT_K = 0.008;

// Mountain triangles: one per glacier, height from its highest point (masl_max)
export const MOUNT = { base: 0.11, hMin: 0.05, hMax: 0.2, mMin: 2400, mMax: 4600 };

// Graph of the selected glacier
export const GRAPH = {
  height: 3.2,        // world height of the time axis
  radius: 1.1,        // radius of the largest ring
  tube: 0.007,        // ring line thickness
  yearFrom: 1845,     // shared time axis, so heights compare across glaciers
  yearTo: 2025,
  ringStep: 5,        // a ring every 5 years (plus first and last measurement)
  tickYears: [1850, 1900, 1950, 2000],
};

// Camera
export const FOV = 30;
export const DETAIL_POLAR = 72 * Math.PI / 180;   // 0 = straight down, 90° = eye level

// Timing (ms). Set to 0 automatically with prefers-reduced-motion.
export const TIMING = { tilt: 1400, grow: 1800, depth: 700, close: 1100 };

// Pointer
export const HOVER_PX = 14;   // how close (px) the pointer must be to a dot
