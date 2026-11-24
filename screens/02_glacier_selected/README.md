# 02 – Glacier selected

![Screen](screen.jpg)

- **Description:** The map has tilted back into a baseplate seen in perspective; the glacier triangles stand up. From the pinned glacier a stem rises to the graph, which floats above the map: a vertical time axis (1845 at the bottom, 2025 at the top, "Jahr") with one solid block per 5-year step, each in its own hue (purple = old, aqua = recent). Block width = metres longer than at the shortest measured state; the x-axis below the graph has metre ticks and the caption "Meter länger als beim kürzesten gemessenen Stand". The graph first appears flat (a stepped silhouette). A panel shows name, length and volume change. The "Vergleichen" button on the left switches compare mode.
- **Trigger:** Click and drag to rotate; scroll to zoom; hover a block; click another glacier on the baseplate; toggle "Vergleichen"; "Zur Karte" or Escape.
- **Response:**
  - First drag: the blocks open backwards, behind the graph: depth = ice volume lost since that year. A label at the deepest block gives the total loss (e.g. "6.15 km³ Eis verloren seit 1927").
  - Hover a block: it turns red; tooltip with year, length and volume.
  - Click another glacier, compare mode off: it is shown alone.
  - Compare mode on: a click adds the glacier (up to four; the oldest drops out after that), a click on a shown one removes it. Two glaciers share the middle line, one on each side; three or four stand in a row, west to east; all on the same scale, dashed lines lead from each glacier to its graph.
  - "Zur Karte" / Escape: the graph sinks back, the map tilts back to the top view → `01_overview`.
- **Data:** `data/GLAMOS/lengthchange.csv` → glacier id, start/end date of observation, length change; `data/GLAMOS/volumechange.csv` → SGI-ID, date_start, date_end, dV; `data/GLAMOS/glacier_list.csv` → name, position.
- **States:** Opening (tilt) / Growing / Flat / With depth (after the first drag) / Block hovered / Compare mode on or off / One, two, three or four glaciers / Glacier without volume data (thin blocks, panel says "nicht gemessen") / Closing.
- **Remarks:** The URL holds the selection (`#<id>` or `#<id>+<id>+…`), so a link opens a glacier or a comparison directly. Replace `screen.jpg` with a photo of the paper prototype.
