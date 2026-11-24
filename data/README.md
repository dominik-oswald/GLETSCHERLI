# Data

Put the data files you downloaded from GLAMOS (https://doi.glamos.ch/index.html) here.

Refer to these files by their exact names in the screen descriptions.

## Raw downloads (`raw/`)

Unchanged files from GLAMOS, both licensed CC BY 4.0 (credit shown in the app):

| file | source |
| ---- | ------ |
| `raw/lengthchange_2025_r2025.csv` | GLAMOS (2025). Swiss Glacier Length Change, release 2025. doi:10.18750/lengthchange.2025.r2025 |
| `raw/SGI_2016_glacier_locations.dbf` | GLAMOS (2020). Swiss Glacier Inventory 2016, release 2020. doi:10.18750/inventory.sgi2016.r2020 (location points) |
| `raw/SGI_2016_glaciers.dbf` | same inventory, attributes of the outlines (area, elevations) |
| `raw/SGI_2016_ReadMe.txt` | the inventory's own description of all fields |

Only the attribute tables (`.dbf`) of the inventory are kept; the location points carry their coordinates as fields, so the shapefile geometry is not needed.

## App files (built by `tools/prepare_data.py`)

Run `python tools/prepare_data.py` after changing anything in `raw/`.

### `glaciers.csv`: one row per glacier (1400)

| column | meaning |
| ------ | ------- |
| `glacier_id` | SGI id, e.g. `B36-26` |
| `name` | glacier name (empty for 141 unnamed glaciers) |
| `x`, `y` | location point, LV95 (EPSG:2056), metres |
| `area_km2` | area in km² (SGI 2016) |
| `masl_max` | highest point in m a.s.l. (sets the mountain triangle's height) |
| `has_length` | 1 if `length_change.csv` has a series for this glacier |

### `length_change.csv`: cumulative length change

| column | meaning |
| ------ | ------- |
| `glacier_id` | SGI id |
| `year` | year of the observation's end date |
| `cumulative_length` | metres, 0 at the start of the series, negative = retreat |

How the series are built from the yearly measurements:

- Starting from the newest measurement, the script walks back through observations that join up (end date of one = start date of the next, allowing up to 400 days for different survey dates).
- Where a real gap opens, the change during the gap was not measured, so the series stops there. Nothing is filled in.
- 156 glaciers have a series. 4 of them (`B60-20`, `C15-01`, `C35-03`, `C53-03`) have no location point in SGI 2016 and are not on the map. 2 more never changed length, so they draw no rings and can't be selected: 150 glaciers are selectable.

### How the app uses it

- **Ring radius** = how many metres longer the tongue was than at its shortest measured state. For 140 of the 156 series the shortest state is the latest measurement. Each glacier has its own scale; the panel shows the metres.
- **Height** = year, on a shared axis from 1845 to 2025 for every glacier, so heights compare.
- One ring every 5 years, plus the first and last measurement. Values between two measured years are interpolated linearly; the tooltip marks those as "interpoliert".
