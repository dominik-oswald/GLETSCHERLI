# Data

Put the data files you downloaded from GLAMOS (https://doi.glamos.ch/index.html) here.

Refer to these files by their exact names in the screen descriptions.

## `GLAMOS/`: the only data source

The app reads these files directly, as downloaded (no preprocessing). To update, replace a file with a newer GLAMOS release under the same name.

| file | used for |
| ---- | -------- |
| `GLAMOS/glacier_list.csv` | the glaciers on the map: name, glacier id, coordx/coordy (LV95), glacier area, which data is available |
| `GLAMOS/lengthchange.csv` | width of the plates (length change) |
| `GLAMOS/volumechange.csv` | depth of the plates (volume change) |
| `GLAMOS/massbalance_fixdate.csv` | the glacier window (click a block): annual, winter and summer mass balance, equilibrium line altitude |

Citations are in the first lines of each file; the app shows "Daten: GLAMOS (glamos.ch)".

## How the app reads them

**Glaciers (`glacier_list.csv`).** 168 glaciers. A dot and a mountain triangle each; triangle height from `glacier area` (7 glaciers have no area and get the smallest triangle).

**Length (`lengthchange.csv`).** Cumulative length change per glacier, built from the yearly observations:

- Starting from the newest observation, the app walks back through observations that join up (end of one = start of the next, allowing up to 400 days for different survey dates; `GRAPH.joinDays` in `js/config.js`).
- Where a real gap opens, the change during the gap was not measured, so the series stops there. Nothing is filled in.
- Plate width = how many metres longer the tongue was than at its shortest measured state.
- A glacier can be selected when its series shows any change: 154 glaciers.

**Volume (`volumechange.csv`).** The file lists the change between every pair of surveys. The rows that start at a glacier's earliest survey give its cumulative change directly (km³).

- Plate depth = how much more ice the glacier had than at its smallest measured volume, i.e. the ice lost since that year.
- The deepest plate shows the total loss: e.g. Grosser Aletschgletscher, 6.15 km³ since 1927.
- Plates outside the years covered by volume surveys stay flat (no depth): no value is invented.

**Plates.** One every 5 years, plus the first and last length measurement and the first and last volume survey. Values between two measured years are interpolated linearly; the tooltip marks those as "interpoliert".

**Scales.** Height = year on a shared axis 1845–2025. Width and depth are scaled per glacier; when two glaciers are compared, both use the same scale.
