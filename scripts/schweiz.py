"""Abstrakte Schweizer Karte für den Hero (V9): Landesgrenze, grosse Seen, die nächsten Orte bei den Gletschern.

  - Landesgrenze: swissBOUNDARIES3D (swisstopo), geo.admin API «find», Layer ch.swisstopo.swissboundaries3d-land-flaeche.fill
  - Seen: VEC25 Seen (BAFU), geo.admin API «identify», nur Seen ab 5 km²
  - Orte: Suche von geo.admin.ch (gesendet werden nur Ortsnamen)
Alles in WGS84, mit Douglas-Peucker in Metern vereinfacht → data/schweiz.json

Nur Python-Standardbibliothek. Aufruf: python3 scripts/schweiz.py
"""

import json
import math
import os
import time
import urllib.parse
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..')
UA = {'User-Agent': 'tales-v9-schulprojekt (ZHdK Data Visualization)'}
API = 'https://api3.geo.admin.ch/rest/services/api/MapServer'
SEARCH = 'https://api3.geo.admin.ch/rest/services/api/SearchServer'
LAT0 = 46.8
# die nächsten Orte bei jedem Gletscher (Suchbegriff, Suchfenster lon0, lat0, lon1, lat1)
ORTE = {
    'aletsch': [('Riederalp', [7.9, 46.3, 8.2, 46.5])],
    'silvretta': [('Klosters', [9.8, 46.8, 10.0, 46.95])],
    'clariden': [('Linthal', [8.9, 46.85, 9.1, 46.95])],
    'pizol': [('Bad Ragaz', [9.45, 46.95, 9.55, 47.05])],
}


def get(url, tries=3):
    for k in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=90) as r:
                return r.read()
        except Exception as e:  # noqa: BLE001 – Netz: kurz warten und nochmals
            if k == tries - 1:
                raise
            print('  nochmals:', e)
            time.sleep(2)


def to_m(p):
    return (p[0] * 111320 * math.cos(math.radians(LAT0)), p[1] * 110574)


def simplify(pts, tol):
    """Douglas-Peucker; pts in Grad, tol in Metern. Geschlossene Ringe: Abstand zum Punkt statt zur Linie."""
    if len(pts) < 5:
        return pts
    m = [to_m(p) for p in pts]
    keep = [False] * len(pts)
    keep[0] = keep[-1] = True
    stack = [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop()
        (x1, y1), (x2, y2) = m[a], m[b]
        dx, dy = x2 - x1, y2 - y1
        L = math.hypot(dx, dy)
        best, bi = 0, -1
        for i in range(a + 1, b):
            d = abs(dy * m[i][0] - dx * m[i][1] + x2 * y1 - y2 * x1) / L if L > 1e-6 else math.hypot(m[i][0] - x1, m[i][1] - y1)
            if d > best:
                best, bi = d, i
        if best > tol:
            keep[bi] = True
            stack += [(a, bi), (bi, b)]
    return [p for p, k in zip(pts, keep) if k]


def area_m2(r):
    m = [to_m(p) for p in r]
    return abs(sum(m[i - 1][0] * m[i][1] - m[i][0] * m[i - 1][1] for i in range(len(m)))) / 2


def rings_of(geom):
    if geom['type'] == 'Polygon':
        return geom['coordinates']
    return [r for poly in geom['coordinates'] for r in poly]


def rnd(r):
    return [[round(p[0], 4), round(p[1], 4)] for p in r]


def grenze():
    print('Landesgrenze …')
    q = urllib.parse.urlencode({'layer': 'ch.swisstopo.swissboundaries3d-land-flaeche.fill', 'searchText': 'CH', 'searchField': 'id',
                                'returnGeometry': 'true', 'geometryFormat': 'geojson', 'sr': 4326, 'contains': 'false'})
    res = json.loads(get(f'{API}/find?{q}'))['results']
    rings = [r for f in res for r in rings_of(f['geometry'])]
    rings = [r for r in rings if area_m2(r) > 2e6]          # Exklaven und Splitter unter 2 km² weg
    out = [rnd(simplify(r, 220)) for r in rings]
    print(f'  {len(out)} Ringe, {sum(len(r) for r in out)} Punkte (vorher {sum(len(r) for r in rings)})')
    return out


def seen():
    print('Seen …')
    q = urllib.parse.urlencode({'geometryType': 'esriGeometryEnvelope', 'geometry': '5.9,45.8,10.5,47.9', 'imageDisplay': '1000,600,96',
                                'mapExtent': '5.9,45.8,10.5,47.9', 'tolerance': 0, 'layers': 'all:ch.bafu.vec25-seen', 'sr': 4326,
                                'returnGeometry': 'true', 'geometryFormat': 'geojson', 'limit': 200})
    res = json.loads(get(f'{API}/identify?{q}'))['results']
    out, seen_ids = [], set()
    for f in res:
        a = f.get('properties') or f.get('attributes') or {}
        if (a.get('seeflaeche_km2') or 0) < 5 or f['featureId'] in seen_ids:
            continue
        seen_ids.add(f['featureId'])
        rings = [rnd(simplify(r, 120)) for r in rings_of(f['geometry']) if area_m2(r) > 4e5]
        if rings:
            out.append({'name': a.get('name', '').strip(), 'km2': a.get('seeflaeche_km2'), 'rings': rings})
    print(f'  {len(out)} Seen, {sum(len(r) for s in out for r in s["rings"])} Punkte')
    return out


def orte():
    print('Orte …')
    out = {}
    for slug, lst in ORTE.items():
        out[slug] = []
        for name, rect in lst:
            url = SEARCH + '?' + urllib.parse.urlencode({'searchText': name, 'type': 'locations', 'sr': 4326, 'limit': 15})
            best = None
            for r in json.loads(get(url)).get('results', []):
                a = r['attrs']
                lon, lat = a.get('lon'), a.get('lat')
                if lon is None or not (rect[0] <= lon <= rect[2] and rect[1] <= lat <= rect[3]):
                    continue
                # das Dorf selbst («Ort» im Namensverzeichnis), nicht der Mittelpunkt der Gemeinde (gg25)
                label = a.get('label', '')
                rank = 0 if a.get('origin') == 'gazetteer' and '<i>Ort</i>' in label else 1 if a.get('origin') == 'gazetteer' else 2
                if best is None or rank < best[0]:
                    best = (rank, round(lon, 5), round(lat, 5))
            if best:
                out[slug].append({'name': name, 'lon': best[1], 'lat': best[2]})
                print(f'  {slug}: {name} {best[1]}, {best[2]}')
            else:
                print('  nicht gefunden:', name)
    return out


def main():
    data = {
        '_quelle': {
            'grenze': 'swissBOUNDARIES3D, © swisstopo (geo.admin API), vereinfacht',
            'seen': 'VEC25 Seen, BAFU/swisstopo (geo.admin API), Seen ab 5 km², vereinfacht',
            'orte': 'geo.admin.ch Suche',
        },
        'grenze': grenze(), 'seen': seen(), 'orte': orte(),
    }
    path = os.path.join(ROOT, 'data', 'schweiz.json')
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
    print('→', path, os.path.getsize(path) // 1024, 'kB')


if __name__ == '__main__':
    main()
