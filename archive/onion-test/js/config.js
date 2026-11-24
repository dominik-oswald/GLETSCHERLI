// Central settings. Change values here, not inside the modules.

export const DATA_FILE = 'data/sketch_values.csv';

// Glaciers shown, in order. `id` must match `glacier_id` in the data file.
// side: -1 = left half in graph mode, +1 = right half.
export const GLACIERS = [
  { id: 'vadret', name: 'Vadret da Sge', color: 0x8fd8ff, cssClass: 'ice', side: -1 },
  { id: 'fee',    name: 'Feegletscher',  color: 0xff9a76, cssClass: 'fee', side:  1 },
];

// Common year grid both glaciers are resampled onto, so rings line up.
export const YEAR_FROM = 1940;
export const YEAR_TO = 2025;
export const YEAR_STEP = 5;

// Year labels next to the axis.
export const LABEL_YEARS = [1950, 1975, 2000, 2025];

// Scene geometry (three.js units).
export const H = 8;        // height of the time axis
export const RMAX = 2.4;   // radius of the largest value
export const GAP = 3.2;    // x offset of each glacier in "Nebeneinander" mode

// Initial values of the panel controls (keep in sync with index.html).
export const DEFAULT_OPTS = { style: 'ring', thick: 0.07, dots: 36, lines: 16, twist: 0.5 };
