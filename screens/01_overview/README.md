# 01 – Overview

![Screen](screen.jpg)

- **Description:** A static map of Switzerland (shape: `assets/map_switzerland.svg`) on a fine dot grid. Every GLAMOS glacier is a small triangle with a lit and a shaded face. Glaciers with a length record are blue and selectable; the others are grey. Nothing moves on this screen. Dark or white mode via the button top right.
- **Trigger:** Hover a glacier: its triangle turns red and a tooltip names it; the circular cursor stays at the pointer. Click a selectable glacier (or arrow keys + Enter).
- **Response:** The cursor circle stays pinned on the glacier and turns red; the map tilts backwards into a baseplate → see `02_glacier_selected`.
- **Data:** `data/GLAMOS/glacier_list.csv` → glacier name, glacier id, coordx, coordy (position), glacier area (triangle height), length change / mass balance / volume change flags. Selectable = `data/GLAMOS/lengthchange.csv` has a series with change.
- **States:** Loading data / Data could not be loaded / Glacier without length data (tooltip "keine Längenmessung", names other data it has, not selectable) / Glacier hovered.
- **Remarks:** The SVG outline is stylised, not georeferenced: its bounding box is stretched onto Switzerland's LV95 extent (`LV95_EXTENT` in `js/config.js`). Replace `screen.jpg` with a photo of the paper prototype.
