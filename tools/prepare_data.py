"""
Builds the app's data files from the raw GLAMOS downloads in data/raw/.

    python tools/prepare_data.py

Inputs (data/raw/):
  lengthchange_2025_r2025.csv        GLAMOS length change, release 2025
  SGI_2016_glacier_locations.dbf     SGI 2016 location points (LV95 x/y, name, sgi-id)
  SGI_2016_glaciers.dbf              SGI 2016 outlines attributes (area, elevations)

Outputs (data/):
  glaciers.csv        one row per glacier: glacier_id, name, x, y, area_km2, masl_max, has_length
  length_change.csv   glacier_id, year, cumulative_length  (m, 0 at the first observation)

Only the Python standard library is used.
"""
import csv
import struct
import sys
from collections import defaultdict
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
OUT = ROOT / "data"


def read_dbf(path):
    """Minimal dBase III reader (character, numeric, float fields)."""
    with open(path, "rb") as f:
        head = f.read(32)
        n_rec, head_len, rec_len = struct.unpack("<xxxxIHH20x", head)
        fields = []
        while True:
            d = f.read(32)
            if d[0] == 0x0D:
                break
            name = d[:11].split(b"\x00")[0].decode("ascii")
            fields.append((name, chr(d[11]), d[16]))
        f.seek(head_len)
        rows = []
        for _ in range(n_rec):
            rec = f.read(rec_len)
            if rec[0:1] == b"*":  # deleted
                continue
            pos, row = 1, {}
            for name, typ, size in fields:
                raw = rec[pos:pos + size].decode("utf-8", errors="replace").strip()
                pos += size
                if typ in "NF":
                    row[name] = float(raw) if raw not in ("", "*" * size) else None
                else:
                    row[name] = raw
            rows.append(row)
        return rows


def read_length_change(path):
    """Returns {glacier_id: (name, [(start, end, dL), ...])} in file order."""
    with open(path, encoding="utf-8") as f:
        lines = f.read().splitlines()
    head = next(i for i, l in enumerate(lines) if l.startswith("glacier name,"))
    data = defaultdict(lambda: ["", []])
    for row in csv.reader(lines[head + 3:]):
        if len(row) < 7 or not row[1]:
            continue
        name, gid, start, _, end, _, dl = row[:7]
        if dl.strip() == "":
            continue
        data[gid][0] = name
        data[gid][1].append((start, end, float(dl)))
    return data


MAX_JOIN_DAYS = 400  # survey dates of consecutive observations may differ by weeks


def _date(s):
    return date.fromisoformat(s)


def cumulative(series):
    """Cumulative length change per year (m), 0 at the start of the run.

    Takes the most recent unbroken run of observations: starting from the
    newest one, walk back to the observation whose end date meets this one's
    start (within MAX_JOIN_DAYS). Where nothing meets it, the change before is
    unknown and the run stops there. Overlapping or duplicate periods are not
    chained. No value is filled in that was not measured.
    """
    obs = sorted(((_date(s), _date(e), dl) for s, e, dl in series), key=lambda r: r[1])
    run = [obs[-1]]
    while True:
        start = run[-1][0]
        prev = [o for o in obs if o[1] <= start + timedelta(days=MAX_JOIN_DAYS)
                and abs((o[1] - start).days) <= MAX_JOIN_DAYS and o[0] < start]
        if not prev:
            break
        run.append(min(prev, key=lambda o: abs((o[1] - start).days)))
    run.reverse()

    out, total = [(run[0][0].year, 0.0)], 0.0
    for _, end, dl in run:
        total += dl
        out.append((end.year, total))
    per_year = {}
    for y, v in out:  # one value per year: the last one of that year
        per_year[y] = v
    return sorted(per_year.items())


def main():
    loc = read_dbf(RAW / "SGI_2016_glacier_locations.dbf")
    outl = {r["sgi-id"]: r for r in read_dbf(RAW / "SGI_2016_glaciers.dbf")}
    lc = read_length_change(RAW / "lengthchange_2025_r2025.csv")

    length_rows, with_length = [], set()
    for gid, (_, series) in lc.items():
        cum = cumulative(series)
        if len(cum) < 2:
            continue
        with_length.add(gid)
        length_rows += [(gid, y, round(v, 1)) for y, v in cum]

    glacier_rows, missing_outline = [], 0
    for r in loc:
        gid = r["sgi-id"]
        o = outl.get(gid)
        if o is None:
            missing_outline += 1
        glacier_rows.append((
            gid, r["name"], round(r["xcoor"]), round(r["ycoor"]),
            "" if o is None else round(o["area_km2"], 3),
            "" if o is None or o["masl_max"] is None else round(o["masl_max"]),
            1 if gid in with_length else 0,
        ))

    with open(OUT / "glaciers.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["glacier_id", "name", "x", "y", "area_km2", "masl_max", "has_length"])
        w.writerows(sorted(glacier_rows))
    with open(OUT / "length_change.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["glacier_id", "year", "cumulative_length"])
        w.writerows(length_rows)

    located = {g[0] for g in glacier_rows}
    print(f"glaciers: {len(glacier_rows)} (no outline match: {missing_outline})")
    print(f"length series: {len(with_length)}, of which located: {len(with_length & located)}")
    print(f"not located: {sorted(with_length - located)}")


if __name__ == "__main__":
    sys.exit(main())
