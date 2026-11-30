"""
Analyse der GLAMOS Daten für die Story «Zwei Gletscher» (Aletsch und Pizol).

Liest die Original-CSVs aus V2/data/GLAMOS und schreibt nach V3_Zwei_Gletscher/data:

  kandidaten.json        alle Gletscher mit Massenbilanz: Länge und Lücken der Reihen (Begründung der Wahl)
  aletsch.json           Faktenblatt Grosser Aletschgletscher (Reihen + Eckwerte)
  pizol.json             Faktenblatt Pizolgletscher (Reihen + Eckwerte)
  vergleich.json         beide Gletscher im selben Jahr (Massenbilanz 2007–2021, Länge ab 1894)
  auffaelligkeiten.json  die Ereignisse aus Kapitel 3, jeweils mit den Werten, auf die sie sich stützen

Nur Python Standardbibliothek. Aufruf aus dem Ordner V3_Zwei_Gletscher:

    python3 scripts/analyse.py            # schreibt JSON und druckt einen Bericht

Regel: Es wird nichts erfunden. Fehlt ein Wert in GLAMOS, fehlt er auch hier.
Jahr = hydrologisches Jahr, benannt nach seinem Ende (2022 = 1.10.2021 bis 30.9.2022).
"""

import csv
import json
import statistics as st
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT.parent / "V2" / "data" / "GLAMOS"
OUT = ROOT / "data"

ALETSCH = "B36-26"
PIZOL = "A50d-01"

CITATIONS = {
    "massbalance": "GLAMOS (2025). Swiss Glacier Mass Balance, release 2025, doi:10.18750/massbalance.2025.r2025",
    "lengthchange": "GLAMOS (2025). Swiss Glacier Length Change, release 2025, doi:10.18750/lengthchange.2025.r2025",
    "volumechange": "GLAMOS (2024). Swiss Glacier Volume Change, release 2025, doi:10.18750/volumechange.2025.r2025",
    "glacier_list": "GLAMOS (1881-2025). The Swiss Glaciers 1880-2022/23, doi:10.18752/glrep_series",
}


# ---------------------------------------------------------------- Einlesen

def read_glamos(name, header_start):
    lines = (SRC / name).read_text(encoding="utf-8").splitlines()
    i = next(n for n, line in enumerate(lines) if line.startswith(header_start))
    header = [h.strip() for h in next(csv.reader([lines[i]]))]
    rows = []
    for rec in csv.reader(lines[i + 1:]):
        if not rec or not rec[0].strip():
            continue
        rows.append({h: (v.strip() if v else "") for h, v in zip(header, rec)})
    return rows


def num(v):
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def ymd(d):
    """'19279999' -> '1927', '20230823' -> '2023-08-23'"""
    if "-" in d:
        return d
    if d[4:] == "9999":
        return d[:4]
    return f"{d[:4]}-{d[4:6]}-{d[6:]}"


GLIST = read_glamos("glacier_list.csv", "glacier name")
MB = read_glamos("massbalance_fixdate.csv", "glacier name")
LC = read_glamos("lengthchange.csv", "glacier name")
VC = read_glamos("volumechange.csv", "SGI-ID")


def massbalance(gid):
    out = []
    for r in MB:
        if r["glacier id"] != gid:
            continue
        out.append({
            "year": int(r["end date of observation"][:4]),
            "winter_mm": num(r["winter mass balance"]),
            "summer_mm": num(r["summer mass balance"]),
            "annual_mm": num(r["annual mass balance"]),
            "ela_m": num(r["equilibrium line altitude"]),
            "aar_pct": num(r["accumulation area ratio"]),
            "area_km2": num(r["glacier area"]),
            "h_min_m": num(r["minimum elevation of glacier"]),
            "h_max_m": num(r["maximum elevation of glacier"]),
        })
    out.sort(key=lambda x: x["year"])
    cum = 0.0
    for x in out:
        cum += x["annual_mm"]
        x["cumulative_m_we"] = round(cum / 1000, 3)
    return out


def length(gid):
    out = []
    for r in LC:
        if r["glacier id"] != gid:
            continue
        out.append({
            "from": r["start date of observation"],
            "to": r["end date of observation"],
            "year": int(r["end date of observation"][:4]),
            "date_exact": r["quality of end date"] != "x",
            "dL_m": num(r["length change"]),
            "tongue_m": num(r["elevation of glacier tongue"]),
        })
    out.sort(key=lambda x: x["to"])
    cum, prev_to = 0.0, None
    for x in out:
        cum += x["dL_m"] or 0
        x["cumulative_m"] = round(cum, 1)
        x["years_covered"] = int(x["to"][:4]) - int(x["from"][:4])
        if prev_to and x["from"][:10] != prev_to[:10]:
            x["gap_before"] = True
        prev_to = x["to"]
    return out


def volume(gid):
    rows = [r for r in VC if r["SGI-ID"] == gid]
    if not rows:
        return []
    first = min(r["date_start"] for r in rows)
    out = []
    for r in rows:
        if r["date_start"] != first:
            continue
        out.append({
            "from": ymd(r["date_start"]), "to": ymd(r["date_end"]),
            "area_start_km2": num(r["A_start"]), "area_end_km2": num(r["A_end"]),
            "dV_km3": num(r["dV"]), "dh_mean_m": num(r["dh_mean"]),
            "bgeod_m_we_per_year": num(r["Bgeod"]), "sigma_m_we": num(r["sigma"]),
            "covered_pct": num(r["covered"]),
        })
    out.sort(key=lambda x: x["to"])
    return out


def glist(gid):
    r = next(r for r in GLIST if r["glacier id"] == gid)
    return {"name": r["glacier name"], "area_km2": num(r["glacier area"]),
            "area_year": r["survey year for glacier area"],
            "coord_lv95": [int(r["coordx"]), int(r["coordy"])]}


# ---------------------------------------------------------------- Kandidaten

def kandidaten():
    ids = {}
    for r in MB:
        ids.setdefault(r["glacier id"], r["glacier name"])
    rows = []
    for gid, name in ids.items():
        mb = massbalance(gid)
        ys = [x["year"] for x in mb]
        ln = length(gid)
        vol = volume(gid)
        g = next((r for r in GLIST if r["glacier id"] == gid), None)
        recent = [x["annual_mm"] for x in mb if x["year"] >= 2015]
        rows.append({
            "name": name, "id": gid,
            "area_km2": num(g["glacier area"]) if g else None,
            "mb_first": ys[0], "mb_last": ys[-1], "mb_years": len(ys),
            "mb_missing_years": ys[-1] - ys[0] + 1 - len(ys),
            "mb_with_winter": sum(1 for x in mb if x["winter_mm"] is not None),
            "h_min_m": mb[-1]["h_min_m"], "h_max_m": mb[-1]["h_max_m"],
            "length_first": ln[0]["year"] if ln else None, "length_last": ln[-1]["year"] if ln else None,
            "length_obs": len(ln), "length_cum_m": ln[-1]["cumulative_m"] if ln else None,
            "length_advances": sum(1 for x in ln if (x["dL_m"] or 0) > 0),
            "area_change_pct": (round(100 * (vol[-1]["area_end_km2"] / vol[0]["area_start_km2"] - 1))
                                if vol else None),
            "area_change_span": f'{vol[0]["from"][:4]}–{vol[-1]["to"][:4]}' if vol else None,
            "annual_mean_mm_2015_on": round(st.mean(recent)) if recent else None,
        })
    rows.sort(key=lambda r: -r["mb_years"])
    return rows


# ---------------------------------------------------------------- Eckwerte

def period_means(mb, a, b):
    xs = [x for x in mb if a <= x["year"] <= b]
    f = lambda k: round(st.mean(x[k] for x in xs if x[k] is not None))
    return {"period": f"{a}–{b}", "n": len(xs), "winter_mm": f("winter_mm"), "summer_mm": f("summer_mm"),
            "annual_mm": f("annual_mm"), "ela_m": f("ela_m"), "aar_pct": f("aar_pct"),
            "positive_years": sum(1 for x in xs if x["annual_mm"] > 0)}


def summary_aletsch(mb, ln, vol):
    s = {}
    by = sorted(mb, key=lambda x: x["annual_mm"])
    s["mb_first_year"], s["mb_last_year"] = mb[0]["year"], mb[-1]["year"]
    s["cumulative_m_we"] = mb[-1]["cumulative_m_we"]
    s["worst_years"] = [{"year": x["year"], "annual_mm": x["annual_mm"]} for x in by[:6]]
    s["best_years"] = [{"year": x["year"], "annual_mm": x["annual_mm"]} for x in by[::-1][:5]]
    pos = [x["year"] for x in mb if x["annual_mm"] > 0]
    s["positive_years"] = pos
    s["last_positive_year"] = pos[-1]
    s["negative_streak_since"] = pos[-1] + 1
    s["negative_streak_years"] = mb[-1]["year"] - pos[-1]
    s["positive_per_decade"] = {}
    for d in range(1910, 2030, 10):
        xs = [x for x in mb if d <= x["year"] < d + 10]
        if xs:
            s["positive_per_decade"][f"{d}er"] = f'{sum(1 for x in xs if x["annual_mm"] > 0)} von {len(xs)}'
    s["periods"] = [period_means(mb, 1915, 1944), period_means(mb, 1955, 1984), period_means(mb, 1996, 2025)]
    s["record_summer"] = min(({"year": x["year"], "summer_mm": x["summer_mm"]} for x in mb), key=lambda r: r["summer_mm"])
    s["driest_winter"] = min(({"year": x["year"], "winter_mm": x["winter_mm"]} for x in mb), key=lambda r: r["winter_mm"])
    s["highest_ela"] = max(({"year": x["year"], "ela_m": x["ela_m"]} for x in mb), key=lambda r: r["ela_m"])
    s["lowest_aar"] = min(({"year": x["year"], "aar_pct": x["aar_pct"]} for x in mb), key=lambda r: r["aar_pct"])
    # Länge
    s["length_first_obs"], s["length_last_obs"] = ln[0]["from"], ln[-1]["to"]
    s["length_obs"] = len(ln)
    s["length_cum_m"] = ln[-1]["cumulative_m"]
    s["length_advances"] = [{"to": x["to"], "dL_m": x["dL_m"]} for x in ln if x["dL_m"] > 0]
    big = sorted(ln, key=lambda x: x["dL_m"])[:3]
    s["length_biggest_retreats"] = [{"from": x["from"], "to": x["to"], "dL_m": x["dL_m"]} for x in big]
    s["length_gaps"] = [x["from"] for x in ln if x.get("gap_before")]
    since2000 = [x for x in ln if x["to"] >= "2000"]
    s["length_since_2000_m"] = round(sum(x["dL_m"] for x in since2000), 1)
    s["tongue_elevation"] = {"first": next(x for x in ln if x["tongue_m"])["tongue_m"],
                             "first_date": next(x for x in ln if x["tongue_m"])["to"],
                             "last": [x for x in ln if x["tongue_m"]][-1]["tongue_m"],
                             "last_date": [x for x in ln if x["tongue_m"]][-1]["to"]}
    # Volumen / Fläche
    v0, v1 = vol[0], vol[-1]
    s["volume"] = {"from": v0["from"], "to": v1["to"], "area_start_km2": v0["area_start_km2"],
                   "area_end_km2": v1["area_end_km2"],
                   "area_change_pct": round(100 * (v1["area_end_km2"] / v0["area_start_km2"] - 1), 1),
                   "dV_km3": v1["dV_km3"], "dh_mean_m": v1["dh_mean_m"]}
    s["mb_area"] = {"first": [mb[0]["year"], mb[0]["area_km2"]], "last": [mb[-1]["year"], mb[-1]["area_km2"]]}
    return s


def summary_pizol(mb, ln, vol):
    s = {}
    s["mb_first_year"], s["mb_last_year"] = mb[0]["year"], mb[-1]["year"]
    s["cumulative_m_we"] = mb[-1]["cumulative_m_we"]
    s["mean_annual_mm"] = round(st.mean(x["annual_mm"] for x in mb))
    s["mean_winter_mm"] = round(st.mean(x["winter_mm"] for x in mb))
    s["mean_summer_mm"] = round(st.mean(x["summer_mm"] for x in mb))
    by = sorted(mb, key=lambda x: x["annual_mm"])
    s["worst_years"] = [{"year": x["year"], "annual_mm": x["annual_mm"]} for x in by[:3]]
    s["least_negative_years"] = [{"year": x["year"], "annual_mm": x["annual_mm"]} for x in by[::-1][:3]]
    s["positive_years"] = [x["year"] for x in mb if x["annual_mm"] > 0]
    s["aar_mean_pct"] = round(st.mean(x["aar_pct"] for x in mb), 1)
    s["aar_zero_years"] = [x["year"] for x in mb if x["aar_pct"] == 0]
    s["aar_max"] = max(({"year": x["year"], "aar_pct": x["aar_pct"]} for x in mb), key=lambda r: r["aar_pct"])
    s["ela_above_top_years"] = [x["year"] for x in mb if x["ela_m"] > x["h_max_m"]]
    s["mb_area"] = {"first": [mb[0]["year"], mb[0]["area_km2"]], "last": [mb[-1]["year"], mb[-1]["area_km2"]],
                    "change_pct": round(100 * (mb[-1]["area_km2"] / mb[0]["area_km2"] - 1), 1)}
    s["h_max"] = {"first": [mb[0]["year"], mb[0]["h_max_m"]], "last": [mb[-1]["year"], mb[-1]["h_max_m"]]}
    s["h_min"] = {"first": [mb[0]["year"], mb[0]["h_min_m"]], "last": [mb[-1]["year"], mb[-1]["h_min_m"]]}
    s["record_summer"] = min(({"year": x["year"], "summer_mm": x["summer_mm"]} for x in mb), key=lambda r: r["summer_mm"])
    # Länge
    s["length_first_obs"], s["length_last_obs"] = ln[0]["from"], ln[-1]["to"]
    s["length_obs"] = len(ln)
    s["length_cum_m"] = ln[-1]["cumulative_m"]
    adv = [x for x in ln if x["dL_m"] > 0]
    s["length_advance_count"] = len(adv)
    s["length_advances_1960_1999"] = [{"from": x["from"], "to": x["to"], "dL_m": x["dL_m"]}
                                      for x in adv if "1960" <= x["to"] < "2000"]
    s["length_biggest_advance"] = max(({"from": x["from"], "to": x["to"], "dL_m": x["dL_m"]} for x in ln),
                                      key=lambda r: r["dL_m"])
    s["length_biggest_retreat"] = min(({"from": x["from"], "to": x["to"], "dL_m": x["dL_m"]} for x in ln),
                                      key=lambda r: r["dL_m"])
    s["length_dates_inexact_until"] = max(x["to"] for x in ln if not x["date_exact"])
    s["length_multi_year_obs"] = sum(1 for x in ln if x["years_covered"] > 1)
    dec = {}
    for x in ln:
        dec.setdefault(f'{x["year"] // 10 * 10}er', 0.0)
        dec[f'{x["year"] // 10 * 10}er'] += x["dL_m"]
    s["length_per_decade_m"] = {k: round(v, 1) for k, v in dec.items()}
    # Volumen / Fläche
    v0, v1 = vol[0], vol[-1]
    s["volume"] = {"from": v0["from"], "to": v1["to"], "area_start_km2": v0["area_start_km2"],
                   "area_end_km2": v1["area_end_km2"],
                   "area_change_pct": round(100 * (v1["area_end_km2"] / v0["area_start_km2"] - 1), 1),
                   "dV_km3": v1["dV_km3"], "dh_mean_m": v1["dh_mean_m"]}
    s["first_volume_period"] = {"from": vol[0]["from"], "to": vol[0]["to"], "dh_mean_m": vol[0]["dh_mean_m"]}
    return s


# ---------------------------------------------------------------- Vergleich

def vergleich(mb_a, mb_p, ln_a, ln_p):
    A = {x["year"]: x for x in mb_a}
    years = []
    cum_a = cum_p = 0
    for p in mb_p:
        a = A[p["year"]]
        cum_a += a["annual_mm"]
        cum_p += p["annual_mm"]
        years.append({
            "year": p["year"],
            "aletsch": {k: a[k] for k in ("winter_mm", "summer_mm", "annual_mm", "ela_m", "aar_pct", "area_km2")},
            "pizol": {k: p[k] for k in ("winter_mm", "summer_mm", "annual_mm", "ela_m", "aar_pct", "area_km2", "h_max_m")},
            "diff_annual_mm": p["annual_mm"] - a["annual_mm"],
            "pizol_less_negative": p["annual_mm"] > a["annual_mm"],
        })
    xs = [y["aletsch"]["annual_mm"] for y in years]
    ys = [y["pizol"]["annual_mm"] for y in years]
    out = {
        "overlap": f'{years[0]["year"]}–{years[-1]["year"]}',
        "years": years,
        "cumulative_overlap_mm": {"aletsch": cum_a, "pizol": cum_p},
        "mean_annual_mm": {"aletsch": round(st.mean(xs)), "pizol": round(st.mean(ys))},
        "mean_winter_mm": {"aletsch": round(st.mean(y["aletsch"]["winter_mm"] for y in years)),
                           "pizol": round(st.mean(y["pizol"]["winter_mm"] for y in years))},
        "mean_summer_mm": {"aletsch": round(st.mean(y["aletsch"]["summer_mm"] for y in years)),
                           "pizol": round(st.mean(y["pizol"]["summer_mm"] for y in years))},
        "mean_aar_pct": {"aletsch": round(st.mean(y["aletsch"]["aar_pct"] for y in years), 1),
                         "pizol": round(st.mean(y["pizol"]["aar_pct"] for y in years), 1)},
        "correlation_annual": round(st.correlation(xs, ys), 2),
        "pizol_less_negative_years": [y["year"] for y in years if y["pizol_less_negative"]],
        "area_change_pct": {
            "aletsch": round(100 * (years[-1]["aletsch"]["area_km2"] / years[0]["aletsch"]["area_km2"] - 1), 1),
            "pizol": round(100 * (years[-1]["pizol"]["area_km2"] / years[0]["pizol"]["area_km2"] - 1), 1)},
        "note": "Massenbilanz ist spezifisch (pro Quadratmeter). Die Flächen stammen aus der Massenbilanz-Datei; "
                "GLAMOS aktualisiert sie nicht jedes Jahr.",
    }
    # Länge: Beobachtungen, die beim Pizol ein Plus zeigen, und was die Aletschzunge im selben Zeitraum tat
    pairs = []
    for p in ln_p:
        if p["dL_m"] <= 0 or not ("1960" <= p["to"] < "2000"):
            continue
        y0, y1 = int(p["from"][:4]), int(p["to"][:4])
        a = [x for x in ln_a if y0 < x["year"] <= y1]
        pairs.append({"pizol_from": p["from"], "pizol_to": p["to"], "pizol_dL_m": p["dL_m"],
                      "aletsch_dL_m_same_years": round(sum(x["dL_m"] for x in a), 1),
                      "aletsch_mb_same_years": {x["year"]: x["annual_mm"] for x in mb_a if y0 < x["year"] <= y1}})
    out["length_pizol_advances_vs_aletsch"] = pairs
    # Kumuliert ab 1894 (erste Pizol Beobachtung)
    def cum_from(ln, year0):
        return round(sum(x["dL_m"] for x in ln if x["year"] > year0), 1)
    out["length_cum_since_1894_m"] = {"aletsch": cum_from(ln_a, 1894), "pizol": cum_from(ln_p, 1894)}
    return out


# ---------------------------------------------------------------- Auffälligkeiten

def auffaelligkeiten(mb_a, mb_p, ln_a, ln_p, sa, sp, vg):
    A = {x["year"]: x for x in mb_a}
    P = {x["year"]: x for x in mb_p}
    rank = {x["year"]: i + 1 for i, x in enumerate(sorted(mb_a, key=lambda x: x["annual_mm"]))}
    srank = {x["year"]: i + 1 for i, x in enumerate(sorted(mb_a, key=lambda x: x["summer_mm"]))}
    wrank = {x["year"]: i + 1 for i, x in enumerate(sorted(mb_a, key=lambda x: x["winter_mm"]))}
    n = len(mb_a)

    def a_year(y):
        x = A[y]
        return {**{k: x[k] for k in ("winter_mm", "summer_mm", "annual_mm", "ela_m", "aar_pct")},
                "rank_annual": f"{rank[y]} von {n} (1 = grösster Verlust)",
                "rank_summer": f"{srank[y]} von {n} (1 = stärkste Sommerschmelze)",
                "rank_winter": f"{wrank[y]} von {n} (1 = wenigster Winterschnee)"}

    def ln_obs(ln, y):
        return [{"from": x["from"], "to": x["to"], "dL_m": x["dL_m"]} for x in ln if x["year"] == y]

    ev = []
    ev.append({"id": "1921", "title": "Der Winter, der fehlte",
               "aletsch": a_year(1921), "note": "Bis 2017 der grösste Verlust der Aletsch-Reihe (96 Jahre lang). Wenigster Winterschnee der ganzen Reihe."})
    ev.append({"id": "1948", "title": "Das beste Jahr",
               "aletsch": a_year(1948), "pizol_length": ln_obs(ln_p, 1948), "aletsch_length": ln_obs(ln_a, 1948)})
    ev.append({"id": "1960er", "title": "Der Kleine stösst vor, der Grosse nicht",
               "pairs": vg["length_pizol_advances_vs_aletsch"],
               "aletsch_positive_years_1960_1999": [y for y in sa["positive_years"] if 1960 <= y <= 1999],
               "aletsch_length_advances_1960_1999": [x for x in sa["length_advances"] if "1960" <= x["to"] < "2000"]})
    ev.append({"id": "1987", "title": "Das letzte Plus",
               "aletsch": a_year(1987), "streak": f'{sa["negative_streak_years"]} Jahre in Folge negativ seit {sa["negative_streak_since"]}'})
    ev.append({"id": "2003", "title": "Der Hitzesommer",
               "aletsch": a_year(2003), "aletsch_length": ln_obs(ln_a, 2003), "pizol_length": ln_obs(ln_p, 2003)})
    ev.append({"id": "2006", "title": "Der grösste Sprung der Aletschzunge",
               "aletsch": a_year(2006), "aletsch_length": ln_obs(ln_a, 2006)})
    ev.append({"id": "2009", "title": "Rekordschnee, trotzdem Verlust",
               "aletsch": a_year(2009), "pizol": {k: P[2009][k] for k in ("winter_mm", "summer_mm", "annual_mm", "ela_m", "aar_pct", "h_max_m")}})
    ev.append({"id": "2011", "title": "Schneegrenze über dem Gipfel",
               "aletsch": a_year(2011), "pizol": {k: P[2011][k] for k in ("winter_mm", "summer_mm", "annual_mm", "ela_m", "aar_pct", "h_max_m")}})
    ev.append({"id": "2014-2021", "title": "Gute Jahre, nicht für alle",
               "aletsch": {"2014": a_year(2014), "2021": a_year(2021)},
               "pizol": {y: {k: P[y][k] for k in ("annual_mm", "winter_mm", "summer_mm", "aar_pct")} for y in (2014, 2021)},
               "ratio_pizol_to_aletsch": {y: round(P[y]["annual_mm"] / A[y]["annual_mm"], 1) for y in (2014, 2021)}})
    ev.append({"id": "2017-2018", "title": "Zwei Sommer, ein Absturz",
               "aletsch": {"2017": a_year(2017), "2018": a_year(2018)},
               "pizol": {y: {k: P[y][k] for k in ("annual_mm", "summer_mm", "aar_pct", "area_km2")} for y in (2016, 2017, 2018, 2019)},
               "pizol_length": [x for x in ln_p if x["to"].startswith("2018")],
               "aletsch_length": ln_obs(ln_a, 2017) + ln_obs(ln_a, 2018)})
    ev.append({"id": "2019", "title": "Ein Plus, das keines ist",
               "aletsch_length": ln_obs(ln_a, 2019), "aletsch": a_year(2019)})
    ev.append({"id": "2021-ende", "title": "Das letzte Messjahr des Pizol",
               "pizol": {k: P[2021][k] for k in ("winter_mm", "summer_mm", "annual_mm", "aar_pct", "area_km2", "h_min_m", "h_max_m")},
               "aletsch": a_year(2021),
               "after": {"pizol_mb": "keine Massenbilanz mehr ab 2022 (Release 2025)",
                         "pizol_length_last": ln_p[-1]["to"], "pizol_volume_last": volume(PIZOL)[-1]["to"]}})
    ev.append({"id": "2022", "title": "Das Rekordjahr",
               "aletsch": a_year(2022), "aletsch_length": ln_obs(ln_a, 2022) + ln_obs(ln_a, 2023),
               "pizol_length": ln_obs(ln_p, 2022), "pizol_mb": None})
    return ev


# ---------------------------------------------------------------- LLM Datenkontext

def hintergrund_texte():
    """Liest die Hintergrundtexte aus 03_Story_Skript.md (zwischen <!-- hintergrund:ID --> und <!-- /hintergrund -->).
    So gibt es die Texte nur einmal: im Skript für Menschen, im Kontext für das LLM."""
    p = ROOT / "03_Story_Skript.md"
    if not p.exists():
        return {}
    import re
    out = {}
    for m in re.finditer(r"^<!-- hintergrund:([\w-]+) -->(.*?)^<!-- /hintergrund -->", p.read_text(encoding="utf-8"), re.S | re.M):
        text = re.sub(r"\n{3,}", "\n\n", m.group(2)).strip()
        out[m.group(1)] = text
    return out


def llm_kontext(al, pz, vg, ev):
    """Ein gemeinsamer, kompakter Kontext für beide Gletscher (gleicher Text = Prompt Caching greift).
    Tabellen als Zeilen statt Objekte, damit es wenige Tokens sind."""
    def mb_rows(mb):
        return [[x["year"], x["winter_mm"], x["summer_mm"], x["annual_mm"], x["ela_m"], x["aar_pct"], x["area_km2"],
                 x["h_min_m"], x["h_max_m"], x["cumulative_m_we"]] for x in mb]

    def ln_rows(ln):
        return [[x["from"], x["to"], x["dL_m"], x["cumulative_m"], "genau" if x["date_exact"] else "ungefähr"] for x in ln]

    def vol_rows(vol):
        return [[x["from"], x["to"], x["area_start_km2"], x["area_end_km2"], x["dV_km3"], x["dh_mean_m"]] for x in vol]

    def g(sheet):
        return {"name": sheet["name"], "id": sheet["id"], "kanton": sheet["canton"], "inventar": sheet["inventory"],
                "eckwerte": sheet["summary"],
                "massenbilanz_spalten": ["Jahr", "Winter_mm", "Sommer_mm", "Jahr_mm", "Schneegrenze_m", "Anteil_Nährgebiet_%",
                                         "Fläche_km2", "tiefster_Punkt_m", "höchster_Punkt_m", "kumuliert_m_we"],
                "massenbilanz": mb_rows(sheet["massbalance"]),
                "laenge_spalten": ["von", "bis", "Änderung_m", "kumuliert_m", "Datum"],
                "laenge": ln_rows(sheet["length"]),
                "volumen_spalten": ["von", "bis", "Fläche_Start_km2", "Fläche_Ende_km2", "Volumenänderung_km3", "mittlere_Dickenänderung_m"],
                "volumen": vol_rows(sheet["volume"])}

    ext = json.loads((OUT / "extern.json").read_text(encoding="utf-8"))
    return {
        "stand": "GLAMOS Release 2025 (Massenbilanz bis 2025, Länge bis 2024, Volumen bis 2023/2022)",
        "quellen": CITATIONS,
        "einheiten": al["units"],
        "aletsch": g(al),
        "pizol": g(pz),
        "vergleich": {k: v for k, v in vg.items() if k != "years"},
        "auffaelligkeiten": ev,
        "hintergrund": hintergrund_texte(),
        "extern": ext["fakten"],
    }


# ---------------------------------------------------------------- Ausgabe

def sheet(gid, name, canton, summary_fn):
    mb, ln, vol = massbalance(gid), length(gid), volume(gid)
    return {
        "name": name, "id": gid, "canton": canton,
        "inventory": glist(gid),
        "summary": summary_fn(mb, ln, vol),
        "massbalance": mb, "length": ln, "volume": vol,
        "sources": CITATIONS,
        "units": {"mm": "Millimeter Wasseräquivalent pro Quadratmeter (mm w.e.)",
                  "m_we": "Meter Wasseräquivalent", "dL_m": "Längenänderung der Zunge in Meter",
                  "year": "hydrologisches Jahr, benannt nach seinem Ende"},
    }


def main():
    OUT.mkdir(exist_ok=True)
    k = kandidaten()
    al = sheet(ALETSCH, "Grosser Aletschgletscher", "VS", summary_aletsch)
    pz = sheet(PIZOL, "Pizolgletscher", "SG", summary_pizol)
    vg = vergleich(al["massbalance"], pz["massbalance"], al["length"], pz["length"])
    ev = auffaelligkeiten(al["massbalance"], pz["massbalance"], al["length"], pz["length"],
                          al["summary"], pz["summary"], vg)
    for name, obj in [("kandidaten", k), ("aletsch", al), ("pizol", pz), ("vergleich", vg), ("auffaelligkeiten", ev)]:
        (OUT / f"{name}.json").write_text(json.dumps(obj, ensure_ascii=False, indent=1), encoding="utf-8")
    ctx = llm_kontext(al, pz, vg, ev)
    (OUT / "llm_kontext.json").write_text(json.dumps(ctx, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f'llm_kontext.json: {len(json.dumps(ctx, ensure_ascii=False, separators=(",", ":")))} Zeichen, '
          f'{len(ctx["hintergrund"])} Hintergrundtexte')

    # Bericht
    print("KANDIDATEN (Massenbilanz ≥ 15 Jahre)")
    for r in k:
        if r["mb_years"] >= 15:
            print(f' {r["name"][:28]:28} {r["mb_first"]}–{r["mb_last"]} n={r["mb_years"]:3} Lücken={r["mb_missing_years"]:2} '
                  f'A={r["area_km2"]} km² Länge {r["length_first"]}–{r["length_last"]} n={r["length_obs"]} '
                  f'Σ={r["length_cum_m"]} m Vorstösse={r["length_advances"]} Fläche {r["area_change_pct"]} % ({r["area_change_span"]}) '
                  f'Ø2015+={r["annual_mean_mm_2015_on"]}')
    print("\nALETSCH", json.dumps(al["summary"], ensure_ascii=False, indent=1))
    print("\nPIZOL", json.dumps(pz["summary"], ensure_ascii=False, indent=1))
    vg2 = {k: v for k, v in vg.items() if k != "years"}
    print("\nVERGLEICH", json.dumps(vg2, ensure_ascii=False, indent=1))
    for y in vg["years"]:
        print(f' {y["year"]} A {y["aletsch"]["annual_mm"]:6.0f} (W {y["aletsch"]["winter_mm"]:5.0f} S {y["aletsch"]["summer_mm"]:6.0f} AAR {y["aletsch"]["aar_pct"]:3.0f}) '
              f'| P {y["pizol"]["annual_mm"]:6.0f} (W {y["pizol"]["winter_mm"]:5.0f} S {y["pizol"]["summer_mm"]:6.0f} AAR {y["pizol"]["aar_pct"]:3.0f} ELA {y["pizol"]["ela_m"]:.0f} top {y["pizol"]["h_max_m"]:.0f} A {y["pizol"]["area_km2"]})')
    print("\nAUFFÄLLIGKEITEN", json.dumps(ev, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
