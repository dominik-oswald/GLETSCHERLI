# 02 – Glacier selected

![Screen](screen.jpg)

- **Description:** The map has tilted back into a baseplate seen in perspective; the mountain triangles stand up. From the pinned glacier point the glacier's record grows upward: a vertical time axis (1845 at the bottom, 2025 at the top) with one flat rectangular plate every 5 years. Plate width = metres longer than at the shortest measured state. The graph first appears flat (plates seen as lines). A panel shows name, length and volume change.
- **Trigger:** Click and drag to rotate; scroll to zoom; hover a plate; click another glacier on the baseplate; "Zur Karte" or Escape.
- **Response:**
  - First drag: the plates open backwards, behind the graph: depth = ice volume lost since that year. A label at the deepest plate gives the total loss (e.g. "6.15 km³ Eis verloren seit 1927").
  - Hover a plate: it turns red; tooltip with year, length and volume.
  - Click another glacier: a popup in the middle of the screen asks "Vergleichen" or "Einzeln anschauen". Comparing puts both on one graph standing between them: the middle line splits it, the glacier on the left (as seen) on the left half, the other on the right, same scale; dashed lines on the ground lead from each glacier to it. With two shown, a new comparison keeps the first one.
  - "Zur Karte" / Escape: the graphs sink back, the map tilts back to the top view → `01_overview`.
- **Data:** `data/GLAMOS/lengthchange.csv` → glacier id, start/end date of observation, length change; `data/GLAMOS/volumechange.csv` → SGI-ID, date_start, date_end, dV; `data/GLAMOS/glacier_list.csv` → name, position.
- **States:** Opening (tilt) / Growing / Flat / With depth (after the first drag) / Plate hovered / Popup open / Comparing two / Glacier without volume data (plates stay flat, panel says "nicht gemessen") / Closing.
- **Remarks:** The URL holds the selection (`#<id>` or `#<id>+<id>`), so a link opens a glacier or a comparison directly. Replace `screen.jpg` with a photo of the paper prototype.
