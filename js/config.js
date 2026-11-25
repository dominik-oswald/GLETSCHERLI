// Central settings. Change values here, not inside the modules.
// MAP, MOUNT and GRAPH can also be changed live in the admin panel (js/admin.js);
// its "Werte kopieren" button prints them in this format.

// All data comes from the GLAMOS files in data/GLAMOS (read as they are).
export const FILES = {
  list: 'data/GLAMOS/glacier_list.csv',      // glaciers, LV95 position, area, available data
  length: 'data/GLAMOS/lengthchange.csv',    // yearly length change at the tongue
  volume: 'data/GLAMOS/volumechange.csv',    // geodetic volume change between surveys
  mass: 'data/GLAMOS/massbalance_fixdate.csv', // glaciological mass balance per hydrological year (glacier window)
  map: 'assets/map_switzerland.svg',         // stylised outline of Switzerland
};

// The outline in the SVG is stylised, not georeferenced. Its bounding box is
// stretched onto Switzerland's extent in LV95 (EPSG:2056) so the glacier
// points (LV95 metres) land on it. Values: swisstopo national boundary extent.
export const LV95_EXTENT = { e0: 2485410, e1: 2833858, n0: 1075269, n1: 1295934 };

// Base map: swisstopo "Landeskarte grau" (as on map.geo.admin.ch), WMTS tiles in LV95.
// The tiles are cut to LV95_EXTENT, so they line up with the glacier triangles.
export const BASEMAP = {
  url: 'https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.pixelkarte-grau/default/current/2056/{z}/{x}/{y}.jpeg',
  origin: { e: 2420000, n: 1350000 },   // top-left corner of the LV95 tile grid
  res: { 14: 650, 15: 500, 16: 250, 17: 100, 18: 50 },   // metres per pixel per tile level
  tile: 256,
};

// World units (three.js). The map lies on the ground plane (x = east, -z = north).
export const MAP_WIDTH = 10;

export const MAP = {
  basemap: true,      // swisstopo grey national map on the plate (off, or tiles unreachable: plain plate, dot grid, outline)
  basemapZoom: 16,    // LV95 tile level: 15 = 500 m, 16 = 250 m, 17 = 100 m per pixel (sharper, 4x the tiles)
  gridKm: 5,         // spacing of the background dot grid (km)
  gridDot: 0.12,      // grid dot radius, as a share of the spacing
  showDots: false,    // extra dot at the foot of each glacier triangle
  dotR: 0.04,         // that dot's radius
};

// Glacier triangles: one per glacier, height from its area (km²)
// standScale: size once the map is tilted into the baseplate (share of the map size),
// so standing triangles don't crowd the graph
export const MOUNT = { base: 0.26, hMin: 0.14, hMax: 0.46, areaMax: 80, standScale: 0.5 };

// Graphs
export const GRAPH = {
  lift: 0.45,         // the graph floats this high above the map (x-axis readable above the triangles)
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

// Comparing: how many glaciers at once (two share one axis, more stand in a row)
export const MAX_COMPARE = 4;

// Camera
export const FOV = 30;
export const DETAIL_POLAR = 72 * Math.PI / 180;   // 0 = straight down, 90° = eye level

// Timing (ms). Set to 0 automatically with prefers-reduced-motion.
export const TIMING = { tilt: 1400, grow: 1800, depth: 700, close: 1100, shrink: 450 };

// Pointer
export const HOVER_PX = 18;   // how close (px) the pointer must be to a glacier
