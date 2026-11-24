# GLETSCHERLI

Prototype specification: Swiss Glaciers

## General

- **Project:** GLETSCHERLI, an interactive visualization of the glaciers in the Swiss Alps. A static dot map of Switzerland shows every glacier; selecting one tilts the map back into a baseplate and the glacier's length record grows upward out of it, ring by ring.
- **Technology:** Web prototype using **d3.js** (plain HTML, CSS and JavaScript, no build tools). d3 loads the data; **three.js r128** renders the map and the 3D graph. Libraries come from a CDN, so no install is needed.
- **Data:** All data files are in the `data/` folder. Use only this data; do not invent values. Sources and processing: `data/README.md`.

## Running the prototype

The page loads its data and JS modules with `fetch`/`import`, which browsers block when opening `index.html` by double-click. Start a local server in this folder instead:

```
python -m http.server 8000
```

Then open http://localhost:8000. In VS Code, the "Live Server" extension works too (right-click `index.html` → *Open with Live Server*).
A glacier can be opened directly by its id in the URL, e.g. http://localhost:8000/#B36-26 (Grosser Aletschgletscher).

## Design rules (from the brief)

- Dot map: each glacier is a dot; mountains are small triangles (one per glacier, height from its highest point), they may overlap.
- Map shape: `assets/map_switzerland.svg`.
- Clean, precise geometry; no hand-drawn look.
- Colours: light blue primary (AA contrast on the background), red accent only for selection, highlight and active state, otherwise neutrals. All colours are tokens in `css/tokens.css`; the 3D scene reads them from there.
- Minimal chrome: the map and the graph are the focus.

## Code structure

```
index.html            markup: header, legend (map), detail panel, cursor, pin, tooltip
assets/
  map_switzerland.svg the outline of Switzerland the map is drawn from
css/
  tokens.css          colours, font, sizes, durations (single source of truth)
  style.css           all styles
data/                 data files (see data/README.md)
js/
  main.js             app flow: map -> opening -> detail -> closing; pointer, keyboard, URL
  config.js           settings: files, map projection, sizes, graph, camera, timing
  tokens.js           reads the colour tokens for three.js
  data.js             loads CSVs + SVG outline, projects LV95 onto the map, builds the rings
  map.js              plate, outline, mountain triangles (stand up as the map tilts), dots
  graph.js            the selected glacier's graph: axis, rings, profile, growth, depth, ring hover
  camera.js           camera rig: top view <-> tilted view, orbit controls
  overlay.js          HTML layer: custom cursor, pin, tooltip, labels
tools/
  prepare_data.py     rebuilds data/glaciers.csv and data/length_change.csv from data/raw/
archive/
  onion-test/         the first 3D "onion" test prototype, kept for reference (runs on its own)
screens/              paper-prototype spec, one folder per screen
```

Typical changes: colours or font → `css/tokens.css`; sizes, timing, camera angle → `js/config.js`; new GLAMOS release → put the files in `data/raw/`, adjust the names in `tools/prepare_data.py`, run `python tools/prepare_data.py`.

## How this specification is organized

- Every screen of the prototype has its own folder in `screens/`, numbered in the order a user sees them (`01_overview`, `02_glacier_selected`, …).
- Each screen folder contains a `README.md` with the description of that screen, plus one or more photos of the paper prototype.
- **All images in a screen folder belong to that screen.** `screen.jpg` is the main photo; additional photos show other states of the same screen (e.g. `state_no-data.jpg`).
