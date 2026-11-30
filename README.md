# GLETSCHERLI

Prototype specification: Swiss Glaciers

## General

- **Project:** GLETSCHERLI, an interactive visualization of the glaciers in the Swiss Alps. A static dot map of Switzerland shows the GLAMOS glaciers; selecting one tilts the map back into a baseplate and the glacier's record grows upward out of it, plate by plate: width = length, depth (revealed by rotating) = ice volume lost. Two glaciers can be compared side by side.
- **Technology:** Web prototype using **d3.js** (plain HTML, CSS and JavaScript, no build tools). d3 loads the data; **three.js r128** renders the map and the 3D graphs. Libraries come from a CDN, so no install is needed.
- **Data:** Only the GLAMOS files in `data/GLAMOS/`, read as they are. Do not invent values. How they are used: `data/README.md`.

## Running the prototype

The page loads its data and JS modules with `fetch`/`import`, which browsers block when opening `index.html` by double-click. Start a local server in this folder instead:

```
python -m http.server 8000
```

Then open http://localhost:8000. In VS Code, the "Live Server" extension works too (right-click `index.html` → *Open with Live Server*).
The URL holds the selection: http://localhost:8000/#B36-26 opens Grosser Aletschgletscher, http://localhost:8000/#B36-26+B43-03 compares it with the Rhonegletscher (up to four ids joined with `+`).

## 3D view

The **3D** button (top right) raises the grey swisstopo relief (swissALTI3D Reliefschattierung, WMTS in LV95) over a terrain mesh and tilts the camera; drag to turn, scroll to zoom, right-drag to pan. Heights come from the open Terrain Tiles (Mapzen / AWS), since swisstopo publishes no raster height tiles. The tiles load from the internet on the first click. With a glacier open, the relief lies flat as the baseplate. http://localhost:8000/?3d opens directly in 3D. Settings (layer, resolution, exaggeration, angle): `RELIEF` in `js/config.js`; code: `js/terrain.js`.

## Admin panel

Open http://localhost:8000/?admin (shows an "Admin" button top right) or press **Shift+A**. It changes colours (per mode) and sizes live, shows whether the colours still meet the AA contrast rule, and keeps the changes in this browser. **Werte kopieren** prints the changed values in the format of `css/tokens.css` and `js/config.js`; paste them there to make them permanent for everyone. **Alles zurücksetzen** returns to the values in the code.

## Design rules (from the brief)

- Map: each glacier is a small blue triangle with a lit and a shaded face (height from the glacier's area); grey for glaciers without length data. Triangles may overlap. A fine dot grid gives the plate texture.
- Graph: floats above the map (a stem leads down to the glacier) so the x-axis stays readable. Each year step is a solid block in its own hue, purple (old, bottom) to aqua (recent, top), the same hue for the same year in every glacier. The middle line is the time axis ("Jahr"); the x-axis below has metre ticks and says what the width means; rotating opens the depth (ice volume lost).
- Comparing: the "Vergleichen" button on the left. On: each click on a glacier adds it (or removes a shown one), up to four. Two share the middle line, one on each side; three or four stand in a row, west to east. All on the same scale. Off: clicking another glacier shows only that one.
- Map shape: `assets/map_switzerland.svg`.
- Clean, precise geometry; no hand-drawn look.
- Colours: light blue primary (AA contrast on the background), red accent only for selection, highlight and active state, otherwise neutrals. Dark and white mode (button top right, remembered per browser). All colours are tokens in `css/tokens.css`; the 3D scene reads them from there. In white mode the primary is a deeper blue (`#1971c2`), the lightest blue that still meets AA on white.
- Minimal chrome: the map and the graphs are the focus.

## Code structure

```
index.html            markup: header + theme button, legend (map), detail panel, popup, cursor, pins, tooltip
assets/
  map_switzerland.svg the outline of Switzerland the map is drawn from
css/
  tokens.css          colours (dark + white mode), font, sizes, durations
  style.css           all styles
data/
  GLAMOS/             the GLAMOS files (see data/README.md)
js/
  main.js             app flow: goTo([...glaciers]) for map, one glacier, or two; popup; pointer, keyboard, URL, theme
  config.js           settings: files, map projection, sizes, graph, camera, timing
  tokens.js           colour tokens for three.js, theme switch
  data.js             reads the GLAMOS CSVs + SVG outline, builds length and volume series and the plates
  terrain.js          3D view: swisstopo relief texture on a terrain mesh
  map.js              plate, dot grid, outline, solid mountain triangles (stand up as the map tilts), dots
  graph.js            one glacier's graph: axis, plates (width = length, depth = volume), growth, hover
  camera.js           camera rig: top view <-> tilted view <-> compare view, orbit controls
  overlay.js          HTML layer: custom cursor, pins, tooltip, labels
  dossier.js          glacier window: click a block in the graph → all data of that glacier as 2D charts
  admin.js            admin panel: colours and sizes, saved per browser, export
archive/
  onion-test/         the first 3D "onion" test prototype, kept for reference (runs on its own)
screens/              paper-prototype spec, one folder per screen
```

Typical changes: colours or font → `css/tokens.css`; sizes, timing, camera angle → `js/config.js`; new GLAMOS release → replace the file in `data/GLAMOS/`.

## How this specification is organized

- Every screen of the prototype has its own folder in `screens/`, numbered in the order a user sees them (`01_overview`, `02_glacier_selected`, …).
- Each screen folder contains a `README.md` with the description of that screen, plus one or more photos of the paper prototype.
- **All images in a screen folder belong to that screen.** `screen.jpg` is the main photo; additional photos show other states of the same screen (e.g. `state_no-data.jpg`).
