# 01 – Overview

![Screen](screen.jpg)

- **Description:** A static dot map of Switzerland (shape: `assets/map_switzerland.svg`). Every glacier is a dot on top of a small mountain triangle. Glaciers with a length record are light blue and selectable; the others are faint. Nothing moves on this screen.
- **Trigger:** Hover a glacier dot: the circular cursor snaps around it and a tooltip names it. Click a selectable glacier (or arrow keys + Enter).
- **Response:** The cursor circle stays pinned on the glacier and turns red; the map tilts backwards into a baseplate → see `02_glacier_selected`.
- **Data:** `data/glaciers.csv` → glacier_id, name, x, y (position), area_km2 (dot size), masl_max (triangle height), has_length (selectable or not).
- **States:** Loading data / Data could not be loaded / Glacier without length data (tooltip "keine Längenmessung", not selectable) / Glacier hovered.
- **Remarks:** The SVG outline is stylised, not georeferenced: its bounding box is stretched onto Switzerland's LV95 extent (`LV95_EXTENT` in `js/config.js`). Replace `screen.jpg` with a photo of the paper prototype.
