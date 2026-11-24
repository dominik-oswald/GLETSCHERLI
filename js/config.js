// Central settings. Change values here, not inside the modules.

// All data comes from the GLAMOS files in data/GLAMOS (read as they are).
export const FILES = {
  list: 'data/GLAMOS/glacier_list.csv',      // glaciers, LV95 position, area, available data
  length: 'data/GLAMOS/lengthchange.csv',    // yearly length change at the tongue
  volume: 'data/GLAMOS/volumechange.csv',    // geodetic volume change between surveys
  map: 'assets/map_switzerland.svg',         // stylised outline of Switzerland
};

// The outline in the SVG is stylised, not georeferenced. Its bounding box is
// stretched onto Switzerland's extent in LV95 (EPSG:2056) so the glacier
// points (LV95 metres) land on it. Values: swisstopo national boundary extent.
export const LV95_EXTENT = { e0: 2485410, e1: 2833858, n0: 1075269, n1: 1295934 };

// World units (three.js). The map lies on the ground plane (x = east, -z = north).
export const MAP_WIDTH = 10;
export const GRID_KM = 5;          // spacing of the background dot grid
export const DOT_R = 0.04;         // glacier dot radius

// Mountain triangles: one per glacier, height from its area (km²)
export const MOUNT = { base: 0.16, hMin: 0.08, hMax: 0.3, areaMax: 80 };

// Graphs
export const GRAPH = {
  height: 3.2,        // world height of the time axis
  width: 1.1,         // half width of the widest plate (length)
  depth: 1.6,         // depth of the deepest plate (volume), reaching back
  edge: 0.007,        // plate edge thickness
  yearFrom: 1845,     // shared time axis, so heights compare across glaciers
  yearTo: 2025,
  step: 5,            // a plate every 5 years (plus first and last measurement)
  tickYears: [1850, 1900, 1950, 2000],
  joinDays: 400,      // length surveys this close count as continuous
};

// Camera
export const FOV = 30;
export const DETAIL_POLAR = 72 * Math.PI / 180;   // 0 = straight down, 90° = eye level

// Timing (ms). Set to 0 automatically with prefers-reduced-motion.
export const TIMING = { tilt: 1400, grow: 1800, depth: 700, close: 1100, shrink: 450 };

// Pointer
export const HOVER_PX = 14;   // how close (px) the pointer must be to a dot
