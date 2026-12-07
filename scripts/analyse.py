"""
tales V7 (Basis V5/V6): Daten für vier Gletscher (Aletsch, Silvretta, Clariden, Pizol).

Liest die Original-CSVs aus V2/data/GLAMOS und schreibt nach V7/data:

  <slug>.json        Faktenblatt pro Gletscher: Reihen, Eckwerte, Hotspots pro Diagramm
  vergleich.json     Flächen der vier, Paare für das Kapitel «Gleiche Sommer»
  llm_kontext.json   kompakter Kontext für das Gespräch (alle vier + Hintergrund + extern)

Nur Python Standardbibliothek. Aufruf aus dem Ordner V7:

    python3 scripts/analyse.py

Regeln:
- Es wird nichts erfunden. Fehlt ein Wert in GLAMOS, fehlt er auch hier.
- Jahr = hydrologisches Jahr, benannt nach seinem Ende (2022 = 1.10.2021 bis 30.9.2022).
- Lücken (Claridenfirn 1994 und 1995) bleiben Lücken. Die Summe zählt nur gemessene Jahre
  und sagt das (cumulative_note).
- Die Hotspots werden nach festen Regeln aus den Daten gewählt (siehe hotspots_*), nicht von Hand.
"""

import csv
import json
import statistics as st
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT.parent / "V2" / "data" / "GLAMOS"
V3 = ROOT.parent / "V3_Zwei_Gletscher"
OUT = ROOT / "data"

GLACIERS = {
    "aletsch": {"id": "B36-26", "name": "Grosser Aletschgletscher", "short": "Aletsch", "canton": "VS"},
    "silvretta": {"id": "A10g-05", "name": "Silvrettagletscher", "short": "Silvretta", "canton": "GR"},
    "clariden": {"id": "A50i-19", "name": "Claridenfirn", "short": "Clariden", "canton": "GL/UR"},
    "pizol": {"id": "A50d-01", "name": "Pizolgletscher", "short": "Pizol", "canton": "SG"},
}
ORDER = list(GLACIERS)
# Wer im Kapitel «Gleiche Sommer» der Vergleich ist (gleich lange Reihe, wo möglich)
PARTNER = {"aletsch": "silvretta", "silvretta": "aletsch", "clariden": "silvretta", "pizol": "aletsch"}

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
            "from": r["start date of observation"], "to": r["end date of observation"],
            "year": int(r["end date of observation"][:4]),
            "date_exact": r["quality of end date"] != "x",
            "dL_m": num(r["length change"]),
        })
    out.sort(key=lambda x: x["to"])
    cum = 0.0
    for x in out:
        cum += x["dL_m"] or 0
        x["cumulative_m"] = round(cum, 1)
        x["years_covered"] = int(x["to"][:4]) - int(x["from"][:4])
    return out


def volume(gid):
    rows = [r for r in VC if r["SGI-ID"] == gid]
    first = min(r["date_start"] for r in rows)
    out = []
    for r in rows:
        if r["date_start"] != first:
            continue
        out.append({
            "from": ymd(r["date_start"]), "to": ymd(r["date_end"]),
            "area_start_km2": num(r["A_start"]), "area_end_km2": num(r["A_end"]),
            "dV_km3": num(r["dV"]), "dh_mean_m": num(r["dh_mean"]),
            "bgeod_m_we_per_year": num(r["Bgeod"]),
        })
    out.sort(key=lambda x: x["to"])
    return out


def glist(gid):
    r = next(r for r in GLIST if r["glacier id"] == gid)
    return {"area_km2": num(r["glacier area"]), "area_year": int(r["survey year for glacier area"])}


# ---------------------------------------------------------------- Eckwerte

def r0(v):
    return round(v)


def period_means(mb, a, b):
    xs = [x for x in mb if a <= x["year"] <= b]
    f = lambda k: r0(st.mean(x[k] for x in xs if x[k] is not None))
    return {"from": a, "to": b, "n": len(xs), "winter_mm": f("winter_mm"), "summer_mm": f("summer_mm"),
            "annual_mm": f("annual_mm"), "ela_m": f("ela_m"), "aar_pct": f("aar_pct"),
            "positive_years": sum(1 for x in xs if x["annual_mm"] > 0)}


def summary(mb, ln, vol, inv):
    s = {}
    years = [x["year"] for x in mb]
    first, last = years[0], years[-1]
    s["first"], s["last"], s["n"] = first, last, len(mb)
    s["gaps"] = [y for y in range(first, last + 1) if y not in years]
    s["cumulative_m_we"] = mb[-1]["cumulative_m_we"]
    s["cumulative_note"] = ("Summe der gemessenen Jahre; " + " und ".join(map(str, s["gaps"])) + " fehlen") if s["gaps"] else None
    s["mean"] = {k: r0(st.mean(x[k] for x in mb)) for k in ("annual_mm", "winter_mm", "summer_mm", "ela_m")}
    s["sd_annual_mm"] = r0(st.pstdev(x["annual_mm"] for x in mb))
    by = sorted(mb, key=lambda x: x["annual_mm"])
    s["worst"] = [{"year": x["year"], "annual_mm": x["annual_mm"]} for x in by[:5]]
    s["best"] = [{"year": x["year"], "annual_mm": x["annual_mm"]} for x in by[::-1][:5]]
    pos = [x["year"] for x in mb if x["annual_mm"] > 0]
    s["positive_years"] = pos
    s["last_positive_year"] = pos[-1] if pos else None
    s["negative_streak_years"] = (last - pos[-1]) if pos else len(mb)
    pick = lambda key, fn: (lambda x: {"year": x["year"], key: x[key]})(fn(mb, key=lambda x: x[key]))
    s["record_summer"] = pick("summer_mm", min)        # meiste Schmelze
    s["mildest_summer"] = pick("summer_mm", max)       # wenigste Schmelze
    s["driest_winter"] = pick("winter_mm", min)
    s["snowiest_winter"] = pick("winter_mm", max)
    ela = sorted(mb, key=lambda x: x["ela_m"])
    s["lowest_ela"] = {"year": ela[0]["year"], "ela_m": ela[0]["ela_m"]}
    s["highest_ela"] = [{"year": x["year"], "ela_m": x["ela_m"]} for x in ela[::-1][:3]]
    above = [x["year"] for x in mb if x["ela_m"] > x["h_max_m"]]
    s["ela_above_top_years"] = above
    # Perioden: lange Reihen früh gegen spät (je 30 Jahre), kurze Reihen ganz
    if len(mb) >= 60:
        s["periods"] = [period_means(mb, first, first + 29), period_means(mb, last - 29, last)]
    else:
        s["periods"] = [period_means(mb, first, last)]
    # Rekordfolge: Jahre, die beim Eintreten den bisher grössten Verlust brachten
    recs, low = [], None
    for x in mb:
        if low is None:
            low = x["annual_mm"]
            continue
        if x["annual_mm"] < low and x["annual_mm"] < 0:
            recs.append({"year": x["year"], "annual_mm": x["annual_mm"], "previous": low})
            low = x["annual_mm"]
    for i, r in enumerate(recs):
        r["held_until"] = recs[i + 1]["year"] if i + 1 < len(recs) else None
        r["held_years"] = (recs[i + 1]["year"] - r["year"]) if i + 1 < len(recs) else last - r["year"]
        r["previous_year"] = recs[i - 1]["year"] if i else None
    s["records"] = recs
    # Hälfte des Verlusts
    total = mb[-1]["cumulative_m_we"]
    s["half_year"] = next(x["year"] for x in mb if x["cumulative_m_we"] <= total / 2) if total < 0 else None
    # Pause: zwölf aufeinanderfolgende Messjahre mit der besten Summe (nur lange Reihen)
    s["pause"] = None
    if len(mb) >= 60:
        best = None
        for i in range(len(mb) - 11):
            win = mb[i:i + 12]
            if win[-1]["year"] - win[0]["year"] != 11:
                continue
            sm = sum(x["annual_mm"] for x in win)
            if best is None or sm > best[0]:
                best = (sm, win[0]["year"], win[-1]["year"])
        before = next((x["cumulative_m_we"] for x in mb if x["year"] == best[1] - 1), 0.0)
        end = next(x["cumulative_m_we"] for x in mb if x["year"] == best[2])
        s["pause"] = {"from": best[1], "to": best[2], "sum_mm": r0(best[0]), "cum_before_m": before, "cum_end_m": end}
    # Länge
    if ln:
        s["length"] = {
            "first_from": ln[0]["from"], "first_year": ln[0]["year"], "last_to": ln[-1]["to"], "last_year": ln[-1]["year"],
            "obs": len(ln), "cum_m": ln[-1]["cumulative_m"],
            "advances": sum(1 for x in ln if (x["dL_m"] or 0) > 0),
            "biggest_retreat": min(({"year": x["year"], "from": x["from"], "to": x["to"], "dL_m": x["dL_m"], "years_covered": x["years_covered"]} for x in ln), key=lambda r: r["dL_m"]),
            "biggest_advance": max(({"year": x["year"], "from": x["from"], "to": x["to"], "dL_m": x["dL_m"], "years_covered": x["years_covered"]} for x in ln), key=lambda r: r["dL_m"]),
            "since_2000_m": round(sum(x["dL_m"] for x in ln if x["to"] >= "2000"), 1),
        }
    # Volumen und Fläche (geodätisch, alle Perioden ab der ersten Vermessung)
    v0, v1 = vol[0], vol[-1]
    s["volume"] = {"from": v0["from"], "to": v1["to"], "area_start_km2": v0["area_start_km2"], "area_end_km2": v1["area_end_km2"],
                   "area_change_pct": round(100 * (v1["area_end_km2"] / v0["area_start_km2"] - 1), 1),
                   "dV_km3": v1["dV_km3"], "dh_mean_m": v1["dh_mean_m"], "first_rate": v0["bgeod_m_we_per_year"],
                   "last_rate": v1["bgeod_m_we_per_year"]}
    s["inventory"] = inv
    s["h_range"] = {"year": mb[-1]["year"], "h_min_m": mb[-1]["h_min_m"], "h_max_m": mb[-1]["h_max_m"]}
    return s


# ---------------------------------------------------------------- Hotspots
# Pro Diagramm etwa vier Punkte, jeder erzählt etwas Eigenes. Gleiche Jahre im selben Diagramm
# werden übersprungen; dann rückt der nächste Kandidat nach.

def take(cands, n=4):
    out, seen = [], set()
    for c in cands:
        if c is None or c["year"] in seen:
            continue
        seen.add(c["year"])
        out.append(c)
        if len(out) == n:
            break
    return sorted(out, key=lambda c: c["year"])


def hotspots(slug, mb, ln, vol, s, partner):
    by = {x["year"]: x for x in mb}
    hs = {}
    worst = [w["year"] for w in s["worst"]]
    best = [b["year"] for b in s["best"]]
    H = lambda kind, year, **kw: {"id": str(year), "kind": kind, "year": year, **kw}

    # Raster: Anfang, bestes Jahr, letztes Plus (oder letztes Messjahr), Rekord
    hs["grid"] = take([
        H("first", s["first"]), H("best", best[0]),
        H("lastplus", s["last_positive_year"]) if s["last_positive_year"] else H("last", s["last"]),
        H("worst", worst[0]), H("best", best[1]), H("worst", worst[1]),
    ])
    # Balken: die letzten drei Rekorde, der Hitzesommer 2003, sonst die nächstgrössten Verluste
    rec = [H("record", r["year"]) for r in s["records"][-3:]]
    hs["bars"] = take(rec[::-1] + ([H("y2003", 2003)] if 2003 in by else []) + [H("worst", y) for y in worst])
    # Winter/Sommer: wenigster Schnee, mildester Sommer, meister Schnee, meiste Schmelze
    hs["split"] = take([
        H("drywinter", s["driest_winter"]["year"]), H("mildsummer", s["mildest_summer"]["year"]),
        H("snowwinter", s["snowiest_winter"]["year"]), H("hotsummer", s["record_summer"]["year"]),
        H("worst", worst[1]), H("best", best[1]),
    ])
    # Summe: Pause (lange Reihen) bzw. Anfang, Hälfte, grösster Schritt, Stand heute
    cands = [H("pause", s["pause"]["to"]) if s["pause"] else H("start", s["first"]),
             H("half", s["half_year"]), H("total", s["last"]), H("step", worst[0]), H("step", worst[1])]
    hs["cum"] = take(cands)
    # Schneegrenze: tiefste, zweithöchste, höchste; dazu über dem Gipfel (eigene Jahre oder Vergleich)
    hi = s["highest_ela"]
    snow = [H("elalow", s["lowest_ela"]["year"]), H("elahigh", hi[0]["year"]), H("ela2", hi[1]["year"])]
    above = [y for y in s["ela_above_top_years"] if y not in (hi[0]["year"], hi[1]["year"], s["lowest_ela"]["year"])]
    if above:
        snow.append(H("abovetop", above[-1]))
    else:
        snow.append({"id": "pizol", "kind": "elacmp", "year": None, "other": "pizol"})
    hs["snow"] = sorted([h for h in snow if h["year"] is not None], key=lambda h: h["year"]) + [h for h in snow if h["year"] is None]
    # Länge: erste Messung, grösster Rückzug, Vorstoss, letzte Messung
    L = s["length"]
    lc = [H("lenfirst", L["first_year"]), H("lenmax", L["biggest_retreat"]["year"])]
    if L["biggest_advance"]["dL_m"] > 0:
        lc.append(H("lenadv", L["biggest_advance"]["year"]))
    lc.append(H("lenlast", L["last_year"]))
    lc += [H("lenmax", x["year"]) for x in sorted(ln, key=lambda x: x["dL_m"])[1:3]]
    hs["length"] = take(lc)
    # Gleiche Sommer: Vergleich mit dem Partner
    hs["compare"] = partner["hotspots"]
    # Was bleibt: Aletsch Szenarien (extern), sonst gemessene Fläche
    if slug == "aletsch":
        hs["future"] = [{"id": k, "kind": "scenario", "year": None} for k in ("paris", "mid", "high", "now")]
    else:
        pts = area_points(vol)
        mid = min(pts[1:-1] or pts, key=lambda p: abs(p["year"] - 2000))
        steps = [(pts[i]["year"], (pts[i - 1]["area_km2"] - pts[i]["area_km2"]) / max(1, pts[i]["year"] - pts[i - 1]["year"])) for i in range(1, len(pts))]
        fast = [t[0] for t in sorted(steps, key=lambda t: -t[1])]
        hs["future"] = take([H("areafirst", pts[0]["year"]), H("arealast", pts[-1]["year"]), H("area2000", mid["year"])] + [H("areafast", y) for y in fast])
    return hs


def area_points(vol):
    """Flächen der geodätischen Vermessungen: Startfläche, dann jede Endfläche (ein Wert pro Jahr)."""
    pts = [{"year": int(vol[0]["from"][:4]), "area_km2": vol[0]["area_start_km2"]}]
    for v in vol:
        y = int(v["to"][:4])
        if pts[-1]["year"] == y:
            pts[-1]["area_km2"] = v["area_end_km2"]
        else:
            pts.append({"year": y, "area_km2": v["area_end_km2"], "dh_mean_m": v["dh_mean_m"]})
    return pts


def pair(a_slug, b_slug, A, B):
    """Zwei Gletscher in denselben Jahren (Massenbilanz). a ist der, dessen Geschichte man hört."""
    Bb = {x["year"]: x for x in B}
    years = [x for x in A if x["year"] in Bb]
    rows = [{"year": x["year"], "a": x["annual_mm"], "b": Bb[x["year"]]["annual_mm"],
             "a_w": x["winter_mm"], "b_w": Bb[x["year"]]["winter_mm"], "a_s": x["summer_mm"], "b_s": Bb[x["year"]]["summer_mm"]}
            for x in years]
    first, last = rows[0]["year"], rows[-1]["year"]
    better = max(rows, key=lambda r: r["a"] - r["b"])
    worse = min(rows, key=lambda r: r["a"] - r["b"])
    lp_a = max((r["year"] for r in rows if r["a"] > 0), default=None)
    lp_b = max((r["year"] for r in rows if r["b"] > 0), default=None)
    worst_a = min(rows, key=lambda r: r["a"])["year"]
    worst_b = min(rows, key=lambda r: r["b"])["year"]
    cands = [{"id": str(better["year"]), "kind": "cmpbetter", "year": better["year"]},
             {"id": str(worse["year"]), "kind": "cmpworse", "year": worse["year"]}]
    if lp_a and lp_b and lp_a != lp_b:
        y = max(lp_a, lp_b)
        cands.append({"id": str(y), "kind": "cmplastplus", "year": y, "who": a_slug if y == lp_a else b_slug})
    if worst_a == worst_b:
        cands.append({"id": str(worst_a), "kind": "cmprecord", "year": worst_a})
    else:
        cands.append({"id": str(worst_a), "kind": "cmpworst", "year": worst_a})
    cands.append({"id": str(last), "kind": "cmplast", "year": last})
    xs, ys = [r["a"] for r in rows], [r["b"] for r in rows]
    return {
        "other": b_slug, "from": first, "to": last, "n": len(rows),
        "correlation": round(st.correlation(xs, ys), 2),
        "mean_mm": {"a": r0(st.mean(xs)), "b": r0(st.mean(ys))},
        "sum_m": {"a": round(sum(xs) / 1000, 1), "b": round(sum(ys) / 1000, 1)},
        "a_better_years": sum(1 for r in rows if r["a"] > r["b"]),
        "last_plus": {"a": lp_a, "b": lp_b},
        "rows": rows,
        "hotspots": take(cands),
    }


# ---------------------------------------------------------------- V6: Massstab, Prognose, Hero

ICE_DENSITY = 850   # kg/m³ für Wasser → Eis (Huss 2013, The Cryosphere 7, 877–887); Quelle auch in js/config.js
YEAR_S = 365.25 * 24 * 3600


def ice_m3(x):
    """Eisvolumen eines Messjahrs in m³: Wasserschicht × Fläche ÷ Eisdichte (positiv = Verlust)."""
    if x["annual_mm"] is None or x["area_km2"] is None:
        return None
    return -x["annual_mm"] / 1000 * x["area_km2"] * 1e6 * 1000 / ICE_DENSITY


def v6(mb, s):
    last = mb[-1]
    recent = [ice_m3(x) for x in mb[-10:] if ice_m3(x) is not None]
    rate = sum(recent) / len(recent) / YEAR_S
    worst = min(mb, key=lambda x: x["annual_mm"])
    # Prognose: die Linie steht bis zum Ende der «Pause» (lange Reihen), sonst bis zur Mitte
    years = [x["year"] for x in mb]
    cut = s["pause"]["to"] if s["pause"] and s["last"] - s["pause"]["to"] >= 15 else years[len(years) // 2]
    cut_x = next(x for x in mb if x["year"] == cut)
    return {
        "scale": {"year": last["year"], "ice_m3": round(ice_m3(last)), "annual_mm": last["annual_mm"], "area_km2": last["area_km2"],
                  "worst_year": worst["year"], "worst_ice_m3": round(ice_m3(worst)),
                  "rate_from": mb[-10]["year"], "rate_to": last["year"], "rate_m3_s": round(rate, 5),
                  "ice_density": ICE_DENSITY},
        "prognose": {"cut": cut, "cut_m": cut_x["cumulative_m_we"], "last": s["last"], "last_m": mb[-1]["cumulative_m_we"]},
        "hero": {"h_max_m": s["h_range"]["h_max_m"], "h_year": s["h_range"]["year"]},
    }


# ---------------------------------------------------------------- V7: Zunge zum Weiterzeichnen, Messstand

def v7(mb, ln, vol, s):
    """Stichjahr für «Zeichne die Zunge weiter»: 2000 (letzte Messung bis dahin), wenn die Reihe vor 1985
    beginnt und bis mindestens 2015 läuft; sonst die Messung in der Mitte der Reihe (Clariden: 1894–1942)."""
    first, last = ln[0]["year"], ln[-1]["year"]
    if first <= 1985 and last >= 2015:
        cut_x = [x for x in ln if x["year"] <= 2000][-1]
    else:
        cut_x = ln[len(ln) // 2]
    return {
        "length_cut": {"year": cut_x["year"], "cum_m": cut_x["cumulative_m"], "first_from": ln[0]["from"][:4],
                       "last": last, "last_m": ln[-1]["cumulative_m"]},
        "status": {"mb_last": mb[-1]["year"], "mb_last_mm": mb[-1]["annual_mm"], "length_last": last,
                   "length_last_dl": ln[-1]["dL_m"], "volume_last": vol[-1]["to"][:4] if vol else None},
    }


# ---------------------------------------------------------------- Ausgabe

def main():
    OUT.mkdir(exist_ok=True)
    raw = {}
    for slug, g in GLACIERS.items():
        raw[slug] = {"mb": massbalance(g["id"]), "ln": length(g["id"]), "vol": volume(g["id"]), "inv": glist(g["id"])}
    sheets = {}
    for slug, g in GLACIERS.items():
        r = raw[slug]
        s = summary(r["mb"], r["ln"], r["vol"], r["inv"])
        p = PARTNER[slug]
        pr = pair(slug, p, r["mb"], raw[p]["mb"])
        sheet = {
            "slug": slug, "name": g["name"], "short": g["short"], "id": g["id"], "canton": g["canton"],
            "summary": s, "massbalance": r["mb"], "length": r["ln"], "volume": r["vol"],
            "area_points": area_points(r["vol"]),
            "compare": {k: v for k, v in pr.items() if k != "hotspots"},
            "hotspots": hotspots(slug, r["mb"], r["ln"], r["vol"], s, pr),
            "sources": CITATIONS,
            "v6": v6(r["mb"], s),
            "v7": v7(r["mb"], r["ln"], r["vol"], s),
        }
        sheets[slug] = sheet
        (OUT / f"{slug}.json").write_text(json.dumps(sheet, ensure_ascii=False, indent=1), encoding="utf-8")

    # Flächen der vier im Vergleich (Gletscherliste) und die Startflächen der Vermessung
    vg = {"areas": [{"slug": s, "area_km2": sheets[s]["summary"]["inventory"]["area_km2"], "area_year": sheets[s]["summary"]["inventory"]["area_year"],
                     "first_area_km2": sheets[s]["summary"]["volume"]["area_start_km2"], "first_year": int(sheets[s]["summary"]["volume"]["from"][:4])}
                    for s in ORDER],
          "hotspots": [{"id": s, "kind": "area", "slug": s, "year": None} for s in ORDER]}
    (OUT / "vergleich.json").write_text(json.dumps(vg, ensure_ascii=False, indent=1), encoding="utf-8")

    # Kontext fürs Gespräch: Tabellen als Zeilen (wenig Tokens), Hintergrund und Fremdquellen aus V3
    def g(sh):
        return {"name": sh["name"], "kurz": sh["short"], "id": sh["id"], "kanton": sh["canton"], "eckwerte": sh["summary"],
                "vergleich_mit": {k: v for k, v in sh["compare"].items() if k != "rows"},
                "massenbilanz_spalten": ["Jahr", "Winter_mm", "Sommer_mm", "Jahr_mm", "Schneegrenze_m", "Nährgebiet_%", "Fläche_km2", "tiefster_Punkt_m", "höchster_Punkt_m", "kumuliert_m_we"],
                "massenbilanz": [[x["year"], x["winter_mm"], x["summer_mm"], x["annual_mm"], x["ela_m"], x["aar_pct"], x["area_km2"], x["h_min_m"], x["h_max_m"], x["cumulative_m_we"]] for x in sh["massbalance"]],
                "laenge_spalten": ["von", "bis", "Änderung_m", "kumuliert_m"],
                "laenge": [[x["from"], x["to"], x["dL_m"], x["cumulative_m"]] for x in sh["length"]],
                "flaeche_vermessung": sh["area_points"]}
    old = json.loads((V3 / "data" / "llm_kontext.json").read_text(encoding="utf-8"))
    ext = json.loads((OUT / "extern.json").read_text(encoding="utf-8"))
    ctx = {"stand": "GLAMOS Release 2025 (Massenbilanz bis 2025, Länge bis 2024, Volumen bis 2024)", "quellen": CITATIONS,
           "einheiten": {"mm": "Millimeter Wasseräquivalent pro Quadratmeter", "m_we": "Meter Wasseräquivalent", "jahr": "hydrologisches Jahr, benannt nach seinem Ende"},
           **{s: g(sheets[s]) for s in ORDER},
           "hintergrund": old.get("hintergrund", {}), "extern": ext["fakten"]}
    (OUT / "llm_kontext.json").write_text(json.dumps(ctx, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    # Bericht
    for s in ORDER:
        sh = sheets[s]
        print(f"\n== {sh['name']}  ({sh['summary']['first']}–{sh['summary']['last']}, n={sh['summary']['n']}, Lücken {sh['summary']['gaps']})")
        for chart, lst in sh["hotspots"].items():
            print(f"  {chart:8} " + ", ".join(f"{h['kind']}:{h['id']}" for h in lst))
        print("  records", [(r["year"], r["annual_mm"], r["held_years"]) for r in sh["summary"]["records"]][-4:])
        print("  pause", sh["summary"]["pause"], "half", sh["summary"]["half_year"], "sd", sh["summary"]["sd_annual_mm"], "mean", sh["summary"]["mean"])
        print("  v6", sh["v6"])
        print("  v7", sh["v7"])
        print("  partner", sh["compare"]["other"], "r", sh["compare"]["correlation"], "lastplus", sh["compare"]["last_plus"])
    print(f"\nllm_kontext.json: {len(json.dumps(ctx, ensure_ascii=False))} Zeichen")


if __name__ == "__main__":
    main()
