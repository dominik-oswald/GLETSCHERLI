// Shared, mutable UI state. Modules read it; only ui.js should change it.
import { DEFAULT_OPTS } from './config.js';

export const state = {
  mode: 'graph',     // 'graph' | 'side' | 'onion' | 'single'
  single: 0,         // index into glaciers for 'single' mode
  skinOn: true,      // translucent hull on/off
  sketch: false,     // sketch style (white paper, black ink)
  sideView: false,   // camera at eye level with narrow lens
  ...DEFAULT_OPTS,   // style, thick, dots, lines, twist
};
