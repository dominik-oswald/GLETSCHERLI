"""
Liest die GLAMOS CSV Dateien in data/GLAMOS/ und schreibt kleine JSON Dateien
für die Website und den Chat:

  data/curve.json              Kurve (Kapitel 3): mittlere kumulierte Massenbilanz
                               der drei Gletscher mit Messreihe seit 1914
  data/glaciers/<slug>.json    Faktenblatt pro Gletscher (Kapitel 4 + Chat)

Nur Python Standardbibliothek. Aufruf aus dem Ordner V2:

    python3 scripts/build_data.py

Es wird nichts erfunden: fehlt ein Wert in GLAMOS, fehlt er auch im JSON.
"""

import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "data" / "GLAMOS"
OUT = ROOT / "data"

# Die vier Gletscher der Seite. Kanton und Rolle sind redaktionell, alles andere kommt aus GLAMOS.
GLACIERS = [
    {"slug": "aletsch", "id": "B36-26", "role": "Der Riese", "canton": "VS"},
    {"slug": "clariden", "id": "A50i-19", "role": "Der Chronist", "canton": "GL"},
    {"slug": "gries", "id": "B45-04", "role": "Der Sterbende", "canton": "VS"},
    {"slug": "griessfirn", "id": "A50i-07", "role": "Der Geist", "canton": "GL"},
]

# Gletscher mit Massenbilanz seit 1914 (Basis der Kurve in Kapitel 3)
CURVE_IDS = ["B36-26", "A50i-19", "A10g-05"]

CITATIONS = {
    "massbalance": "GLAMOS (2025). Swiss Glacier Mass Balance, release 2025, doi:10.18750/massbalance.2025.r2025",
    "lengthchange": "GLAMOS (2025). Swiss Glacier Length Change, release 2025, doi:10.18750/lengthchange.2025.r2025",
    "volumechange": "GLAMOS (2024). Swiss Glacier Volume Change, release 2025, doi:10.18750/volumechange.2025.r2025",
    "glacier_list": "GLAMOS (1881-2025). The Swiss Glaciers 1880-2022/23, doi:10.18752/glrep_series",
}


def read_glamos(name, header_start):
    """Liefert die Datenzeilen als dicts. Überspringt Zitat, Titel und Einheitenzeilen."""
    with open(SRC / name, newline="", encoding="utf-8") as f:
        lines = f.read().splitlines()
    i = next(n for n, line in enumerate(lines) if line.startswith(header_start))
    header = next(csv.reader([lines[i]]))
    rows = []
    for rec in csv.reader(lines[i + 1:]):
        if not rec or not rec[0].strip():
            continue  # Einheiten- und Leerzeilen
        rows.append({h.strip(): (v.strip() if v is not None else "") for h, v in zip(header, rec)})
    return rows


def num(v):
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def year_of(date):
    """'1914-10-01' oder '19279999' -> 1914 / 1927"""
    return int(date[:4])


def main():
    glist = read_glamos("glacier_list.csv", "glacier name")
    mb = read_glamos("massbalance_fixdate.csv", "glacier name")
    lc = read_glamos("lengthchange.csv", "glacier name")
    vc = read_glamos("volumechange.csv", "SGI-ID")

    # ---------- Massenbilanz pro Gletscher, nach Jahr (Jahr = Ende des hydrologischen Jahres)
    mb_by_id = {}
    for r in mb:
        gid = r["glacier id"]
        y = year_of(r["end date of observation"])
        mb_by_id.setdefault(gid, {})[y] = {
            "year": y,
            "start": r["start date of observation"],
            "annual_mm_we": num(r["annual mass balance"]),
            "winter_mm_we": num(r["winter mass balance"]),
            "summer_mm_we": num(r["summer mass balance"]),
            "ela_m": num(r["equilibrium line altitude"]),
            "area_km2": num(r["glacier area"]),
            "aar_percent": num(r["accumulation area ratio"]),
            "h_min_m": num(r["minimum elevation of glacier"]),
            "h_max_m": num(r["maximum elevation of glacier"]),
        }

    # ---------- Kurve: Mittel der drei langen Reihen, kumuliert
    years = sorted({y for gid in CURVE_IDS for y in mb_by_id.get(gid, {})})
    cum = 0.0
    curve = []
    for y in years:
        vals = [mb_by_id[g][y]["annual_mm_we"] for g in CURVE_IDS
                if y in mb_by_id.get(g, {}) and mb_by_id[g][y]["annual_mm_we"] is not None]
        if not vals:
            continue
        mean = sum(vals) / len(vals)
        cum += mean
        curve.append({"year": y, "annual_m_we": round(mean / 1000, 3),
                      "cumulative_m_we": round(cum / 1000, 3), "n": len(vals)})
    records = sorted(curve, key=lambda p: p["annual_m_we"])[:4]
    names = {r["glacier id"]: r["glacier name"] for r in glist}
    (OUT / "curve.json").write_text(json.dumps({
        "description": "Mittlere jährliche Massenbilanz (m Wasseräquivalent) der Gletscher mit Messreihe seit 1914, aufsummiert.",
        "glaciers": [names[g] for g in CURVE_IDS],
        "unit": "m w.e.",
        "first_year": curve[0]["year"],
        "last_year": curve[-1]["year"],
        "records": sorted(p["year"] for p in records),
        "points": curve,
        "source": CITATIONS["massbalance"],
    }, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"curve.json: {curve[0]['year']}–{curve[-1]['year']}, Rekorde {[p['year'] for p in records]}")

    # ---------- Faktenblätter
    for g in GLACIERS:
        gid = g["id"]
        meta = next(r for r in glist if r["glacier id"] == gid)

        # Massenbilanz
        mbs = [mb_by_id[gid][y] for y in sorted(mb_by_id.get(gid, {}))]
        cum = 0.0
        for p in mbs:
            if p["annual_mm_we"] is not None:
                cum += p["annual_mm_we"]
            p["cumulative_m_we"] = round(cum / 1000, 3)
        valid = [p for p in mbs if p["annual_mm_we"] is not None]

        # Längenänderung: kumuliert über alle Beobachtungen (Lücken werden markiert, nicht gefüllt)
        obs = sorted((r for r in lc if r["glacier id"] == gid), key=lambda r: r["start date of observation"])
        length = []
        total = 0.0
        prev_end = None
        for r in obs:
            d = num(r["length change"])
            if d is None:
                continue
            gap = prev_end is not None and r["start date of observation"][:4] != prev_end[:4] \
                and int(r["start date of observation"][:4]) - int(prev_end[:4]) > 1
            total += d
            length.append({"from": r["start date of observation"], "to": r["end date of observation"],
                           "change_m": d, "cumulative_m": round(total, 1), "gap_before": gap})
            prev_end = r["end date of observation"]

        # Volumenänderung: Zeilen ab der frühesten Vermessung = kumulierte Änderung
        vrows = [r for r in vc if r["SGI-ID"] == gid]
        volume = []
        if vrows:
            first = min(r["date_start"] for r in vrows)
            seen = set()
            for r in sorted((r for r in vrows if r["date_start"] == first), key=lambda r: r["date_end"]):
                y = year_of(r["date_end"])
                if y in seen:
                    continue
                seen.add(y)
                volume.append({"from": year_of(first), "to": y, "change_km3": num(r["dV"]),
                               "area_start_km2": num(r["A_start"]), "area_end_km2": num(r["A_end"]),
                               "mean_thickness_change_m": num(r["dh_mean"])})

        # Fläche: früheste bekannte Fläche (Massenbilanz oder Volumen) vs. Glacier List
        area_now = num(meta["glacier area"])
        area_year = int(meta["survey year for glacier area"]) if meta["survey year for glacier area"] else None
        candidates = [(p["year"], p["area_km2"]) for p in mbs if p["area_km2"]]
        candidates += [(v["from"], v["area_start_km2"]) for v in volume if v["area_start_km2"]]
        first_area = min(candidates) if candidates else None

        # Verlustrate der letzten zehn gemessenen Jahre (für den Mini-Ticker im Chat)
        last10 = [p for p in valid if p["year"] > valid[-1]["year"] - 10] if valid else []
        recent_rate = None
        if last10 and valid[-1]["year"] >= 2015 and area_now:
            mean_ba = sum(p["annual_mm_we"] for p in last10) / len(last10) / 1000  # m w.e. pro Jahr
            ice_m3_per_year = -mean_ba * area_now * 1e6 / 0.9                     # Eisdichte 900 kg/m³
            recent_rate = {
                "years": f"{last10[0]['year']}–{last10[-1]['year']}",
                "mean_annual_m_we": round(mean_ba, 3),
                "ice_m3_per_second": round(ice_m3_per_year / 31_557_600, 2),
                "note": "Mittel der Jahresbilanz der letzten zehn Messjahre mal heutige Fläche, umgerechnet mit 900 kg/m³ Eisdichte.",
            }

        summary = {
            "first_massbalance_start": valid[0]["start"] if valid else None,
            "first_massbalance_year": valid[0]["year"] if valid else None,
            "last_massbalance_year": valid[-1]["year"] if valid else None,
            "massbalance_years_measured": len(valid),
            "worst_year": min(valid, key=lambda p: p["annual_mm_we"])["year"] if valid else None,
            "worst_year_m_we": min(p["annual_mm_we"] for p in valid) / 1000 if valid else None,
            "best_year": max(valid, key=lambda p: p["annual_mm_we"])["year"] if valid else None,
            "best_year_m_we": max(p["annual_mm_we"] for p in valid) / 1000 if valid else None,
            "cumulative_massbalance_m_we": valid[-1]["cumulative_m_we"] if valid else None,
            "length_first_year": int(length[0]["from"][:4]) if length else None,
            "length_last_year": int(length[-1]["to"][:4]) if length else None,
            "length_change_total_m": length[-1]["cumulative_m"] if length else None,
            "length_series_has_gaps": any(p["gap_before"] for p in length),
            "volume_change_total_km3": volume[-1]["change_km3"] if volume else None,
            "volume_change_period": f"{volume[-1]['from']}–{volume[-1]['to']}" if volume else None,
            "area_first": {"year": first_area[0], "km2": first_area[1]} if first_area else None,
            "area_now": {"year": area_year, "km2": area_now},
            "area_loss_percent": round((1 - area_now / first_area[1]) * 100, 1) if first_area and area_now else None,
        }

        sheet = {
            "slug": g["slug"],
            "name": meta["glacier name"],
            "id": gid,
            "role": g["role"],
            "canton": g["canton"],
            "coord_lv95": [num(meta["coordx"]), num(meta["coordy"])],
            "summary": summary,
            "recent_rate": recent_rate,
            "massbalance": [{k: v for k, v in p.items() if v is not None and k != "start"} for p in mbs],
            "length": length,
            "volume": volume,
            "units": {
                "year": "Hydrologisches Jahr, benannt nach seinem Ende: 1915 = 1. Oktober 1914 bis 30. September 1915",
                "annual_mm_we": "Millimeter Wasseräquivalent pro Jahr (Jahresmassenbilanz)",
                "cumulative_m_we": "Meter Wasseräquivalent, aufsummiert seit der ersten Messung",
                "change_m": "Meter Längenänderung der Gletscherzunge",
                "change_km3": "Kubikkilometer Volumenänderung (Eis)",
                "ela_m": "Höhe der Gleichgewichtslinie (Schneegrenze am Ende des Sommers) in m ü. M.",
                "aar_percent": "Anteil der Gletscherfläche, auf dem am Ende des Sommers noch Schnee liegt (0 = nirgends)",
                "h_min_m": "tiefster Punkt des Gletschers in m ü. M.",
                "h_max_m": "höchster Punkt des Gletschers in m ü. M.",
            },
            "sources": [CITATIONS[k] for k in ("massbalance", "lengthchange", "volumechange", "glacier_list")],
        }
        (OUT / "glaciers" / f"{g['slug']}.json").write_text(
            json.dumps(sheet, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        s = summary
        print(f"{g['slug']:>10}: MB {s['first_massbalance_year']}–{s['last_massbalance_year']} ({s['massbalance_years_measured']} J.), "
              f"schlimmstes {s['worst_year']} ({s['worst_year_m_we']}), Länge {s['length_change_total_m']} m, "
              f"Fläche {s['area_first']} -> {s['area_now']} ({s['area_loss_percent']} %), Rate {recent_rate and recent_rate['ice_m3_per_second']} m³/s")

    build_story(curve, mb_by_id)


def mean(vals):
    vals = [v for v in vals if v is not None]
    return sum(vals) / len(vals) if vals else None


def build_story(curve, mb_by_id):
    """Abgeleitete Fakten für die Kapitel der Seite. Jede Zahl im Text kommt von hier."""
    names = {"B36-26": "Grosser Aletschgletscher", "A50i-19": "Claridenfirn", "B45-04": "Griesgletscher"}
    early, late = (1915, 1944), (1996, 2025)

    decades = {}
    for p in curve:
        d = p["year"] // 10 * 10
        e = decades.setdefault(d, {"decade": d, "plus": 0, "years": 0})
        e["years"] += 1
        e["plus"] += p["annual_m_we"] > 0
    plus_years = [p["year"] for p in curve if p["annual_m_we"] > 0]

    def period(gid, a, b, key):
        return mean([v[key] for y, v in mb_by_id[gid].items() if a <= y <= b])

    seasons = []
    for gid in ("B36-26", "A50i-19"):
        w0, w1 = period(gid, *early, "winter_mm_we"), period(gid, *late, "winter_mm_we")
        s0, s1 = period(gid, *early, "summer_mm_we"), period(gid, *late, "summer_mm_we")
        seasons.append({"name": names[gid], "early": f"{early[0]}–{early[1]}", "late": f"{late[0]}–{late[1]}",
                        "winter_early_m": round(w0 / 1000, 2), "winter_late_m": round(w1 / 1000, 2),
                        "summer_early_m": round(-s0 / 1000, 2), "summer_late_m": round(-s1 / 1000, 2),
                        "winter_change_pct": round((w1 / w0 - 1) * 100), "summer_change_pct": round((s1 / s0 - 1) * 100)})

    ela = []
    for gid in ("B36-26", "A50i-19"):
        e0, e1 = period(gid, *early, "ela_m"), period(gid, *late, "ela_m")
        ela.append({"name": names[gid], "early_m": round(e0), "late_m": round(e1), "rise_m": round(e1 - e0)})
    c22 = mb_by_id["A50i-19"][2022]

    gries = mb_by_id["B45-04"]
    since = 2000
    aar0 = [y for y, v in sorted(gries.items()) if y >= since and v["aar_percent"] == 0]
    measured = [y for y, v in gries.items() if y >= since and v["aar_percent"] is not None]

    # Zunge des Grossen Aletsch: kumulierte Längenänderung an Stichjahren
    lc = read_glamos("lengthchange.csv", "glacier name")
    obs = sorted((r for r in lc if r["glacier id"] == "B36-26"), key=lambda r: r["end date of observation"])
    total, marks = 0.0, [{"year": int(obs[0]["start date of observation"][:4]), "m": 0.0}]
    for r in obs:
        total += num(r["length change"]) or 0
        y = int(r["end date of observation"][:4])
        if y in (1900, 1925, 1950, 1975, 2000) or r is obs[-1]:
            marks.append({"year": y, "m": round(total)})
    m2000 = next(m for m in marks if m["year"] == 2000)
    last = marks[-1]

    story = {
        "decades": sorted(decades.values(), key=lambda d: d["decade"]),
        "plus_years_total": len(plus_years), "years_total": len(curve),
        "last_plus_year": max(plus_years),
        "plus_since_1990": [y for y in plus_years if y >= 1990],
        "seasons": seasons,
        "ela": ela,
        "clariden_2022": {"ela_m": c22["ela_m"], "h_max_m": c22["h_max_m"], "aar_percent": c22["aar_percent"]},
        "gries_aar0": {"since": since, "years": aar0, "measured": len(measured)},
        "aletsch_tongue": {"marks": marks, "since_2000_m": round(last["m"] - m2000["m"]),
                            "per_year_since_2000_m": round((last["m"] - m2000["m"]) / (last["year"] - 2000))},
        "source": CITATIONS["massbalance"] + "; " + CITATIONS["lengthchange"],
    }
    (OUT / "story.json").write_text(json.dumps(story, ensure_ascii=False, indent=1), encoding="utf-8")
    print("story.json:", json.dumps({k: story[k] for k in ("plus_since_1990", "seasons", "ela", "clariden_2022", "gries_aar0")}, ensure_ascii=False))
    print("tongue:", story["aletsch_tongue"])


if __name__ == "__main__":
    main()
