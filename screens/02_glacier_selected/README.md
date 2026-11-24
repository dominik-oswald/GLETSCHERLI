# 02 – Glacier selected

![Screen](screen.jpg)

- **Description:** The map has tilted back into a baseplate seen in perspective; the mountain triangles stand up. From the pinned glacier point, the glacier's length record grows upward: a vertical time axis (1845 at the bottom, 2025 at the top) with one ring every 5 years. Ring radius = metres longer than at the shortest measured state. The graph first appears flat (rings seen as lines). A panel bottom left shows name, measurement period and total length change.
- **Trigger:** Click and drag to rotate; scroll to zoom; hover a ring; "Zur Karte" button or Escape.
- **Response:** The first drag adds the third axis: the rings open into circles in depth. Hovering a ring highlights it red and shows year and value. "Zur Karte" / Escape: the graph sinks back, the map tilts back to the top view → `01_overview`.
- **Data:** `data/length_change.csv` → glacier_id, year, cumulative_length; `data/glaciers.csv` → name, x, y.
- **States:** Opening (tilt) / Growing / Flat / With depth (after the first drag) / Ring hovered / Closing.
- **Remarks:** The URL holds the selection (`#<glacier_id>`), so a link opens the glacier directly. Replace `screen.jpg` with a photo of the paper prototype.
