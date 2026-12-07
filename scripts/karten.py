"""Karten für V7: Gletscher-Übersicht (Lage) und Umkreis um den Zürich HB (verlorene Länge).

Alles wird einmal geladen und liegt danach im Ordner, damit die Seite offline läuft:
  - Kacheln der grauen Landeskarte swissTLM3D (swisstopo WMTS, EPSG:3857) → assets/tiles/<karte>/
    PNG wird mit «sips» (macOS) zu JPEG verkleinert, sonst bleibt es PNG.
  - Umrisse der vier Gletscher aus dem Schweizer Gletscherinventar SGI2016 (GLAMOS), Shapefile in LV95,
    mit einem kleinen eigenen Leser, nach WGS84 umgerechnet und vereinfacht → data/karten.json
  - Koordinaten bekannter Orte über die Suche von geo.admin.ch (gesendet werden nur Ortsnamen)
  - Kantonswappen von Wikimedia Commons (gemeinfrei) → assets/wappen/

Nur Python-Standardbibliothek. Aufruf: python3 scripts/karten.py
"""

import io
import json
import math
import os
import shutil
import struct
import subprocess
import sys
import time
import urllib.parse
import urllib.request
import zipfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..')
UA = {'User-Agent': 'tales-v7-schulprojekt (ZHdK Data Visualization)'}
TILE_URL = 'https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.swisstlm3d-karte-grau/default/current/3857/{z}/{x}/{y}.png'
# V10: Lücken der grauen Landeskarte (leere, durchsichtige Kacheln, z. B. bei Brig auf Zoom 12, und das Ausland)
# füllt die Reliefschattierung des Höhenmodells DHM25 (deckt auch über die Grenze hinaus, anders als swissALTI3D und die
# Relief-Basiskarte, die an denselben Stellen Lücken haben), in der Helligkeit an die Landeskarte angeglichen
FILL_URL = 'https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.digitales-hoehenmodell_25_reliefschattierung/default/current/3857/{z}/{x}/{y}.png'
SGI_URL = 'https://doi.glamos.ch/data/inventory/inventory_sgi2016_r2020.zip'
SEARCH = 'https://api3.geo.admin.ch/rest/services/api/SearchServer'
HB = (8.540218, 47.378178)   # Zürich HB (geo.admin, Haltestelle 8503000)

# Kartenausschnitte: rect = [lon0, lat0, lon1, lat1], z = Zoomstufe der Kacheln
# V10: cover = (Seitenverhältnis min, max, Rand): Die Übersichtskarte ist so hoch wie die Tabelle daneben, ihre Box
# ist je nach Bildschirm 0.85- bis 2.1-mal so breit wie hoch. Die Kacheln reichen für jedes dieser Formate, damit
# der ganze Ausschnitt rect mit Rand sichtbar bleibt. Dafür eine Zoomstufe tiefer als in V7 (Aletsch, Clariden, Pizol).
COVER = (0.85, 2.1, 1.22)
MAPS = {
    'aletsch': {'rect': [7.875, 46.362, 8.145, 46.585], 'z': 12, 'cover': COVER, 'sgi': 'B36-26', 'tol': 22,
                'places': ['Jungfraujoch', 'Konkordiaplatz', 'Eggishorn', 'Riederalp', 'Bettmeralp', 'Mönch']},
    'silvretta': {'rect': [10.01, 46.826, 10.135, 46.879], 'z': 14, 'cover': COVER, 'sgi': 'A10g-05', 'tol': 5,
                  'places': ['Silvrettahütte SAC', 'Piz Buin', 'Silvrettahorn', 'Signalhorn', 'Egghorn']},
    'clariden': {'rect': [8.828, 46.800, 8.952, 46.878], 'z': 13, 'cover': COVER, 'sgi': 'A50i-19', 'tol': 6,
                 'places': ['Clariden', 'Planurahütte SAC', 'Klausenpass', 'Tödi', 'Gemsfairenstock']},
    'pizol': {'rect': [9.366, 46.946, 9.432, 46.986], 'z': 14, 'cover': COVER, 'sgi': 'A50d-01', 'tol': 1.5,
              'places': ['Pizol', 'Wildsee', 'Pizolhütte', 'Wildseeluggen', 'Schwarzsee']},
    # Umkreis um den Zürich HB: gross für den Aletsch (3.4 km), klein für die anderen (0.4 bis 0.6 km)
    'zh_gross': {'center': HB, 'half_km': 4.8, 'z': 14},
    'zh_klein': {'center': HB, 'half_km': 1.15, 'z': 16},
}
# (Beschriftung, Suchbegriff): manche Orte findet die Suche nur über die Adresse oder die Haltestelle
ZH_PLACES = ['Zürich HB', 'Toni-Areal', ('Prime Tower', 'Hardstrasse 201 8005 Zürich'), ('Bellevue', 'Zürich, Bellevue'),
             ('ETH Zürich', 'ETH Zürich Hauptgebäude'), 'Stadion Letzigrund', 'Zoo Zürich', 'Hallenstadion', 'Landesmuseum',
             'Grossmünster', 'Paradeplatz', 'Central', ('Lindenhof', 'Zürich Lindenhof'), 'Uetliberg', 'Chinagarten']

# V14: feste, geprüfte Punkte. Die Suche nimmt sonst den Treffer, der dem HB am nächsten liegt: Das war bei der ETH ein
# Areal beim Platzspitz statt des Hauptgebäudes, beim Zoo und Hallenstadion die Haltestelle, beim Grossmünster die
# Mitte des Quartierteils. Quelle jeweils geo.admin-Suche (Adresse oder swissTLM3D-Objekt).
ZH_FIXED = {
    'ETH Zürich': (8.54827, 47.37648),          # Rämistrasse 101, Hauptgebäude
    'Grossmünster': (8.54399, 47.37025),        # Zwingliplatz 7, an der Kirche
    'Hallenstadion': (8.55167, 47.41146),       # Gebäude
    'Zoo Zürich': (8.57727, 47.38783),          # Zooareal
    'Paradeplatz': (8.53895, 47.36901),         # Platz
    'Lindenhof': (8.54074, 47.37297),           # Parkareal
    'Stadion Letzigrund': (8.50370, 47.38356),  # Gebäude
}

WAPPEN = {  # Kanton → Datei auf Wikimedia Commons (gemeinfrei)
    'VS': 'Wappen Wallis matt.svg', 'GL': 'Wappen Glarus matt.svg', 'UR': 'Wappen Uri matt.svg',
    'SG': 'Wappen St. Gallen matt.svg', 'GR': 'Wappen Graubünden matt.svg',
}


def get(url, tries=3):
    for k in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
                return r.read()
        except Exception as e:  # noqa: BLE001 – Netz: kurz warten und nochmals
            if k == tries - 1:
                raise
            print('  nochmals:', url, e)
            time.sleep(1.5)


# ---------- Projektionen
def lv95_to_wgs84(E, N):
    """Näherungsformeln von swisstopo (Genauigkeit ~1 m)"""
    y = (E - 2600000) / 1e6
    x = (N - 1200000) / 1e6
    lon = 2.6779094 + 4.728982 * y + 0.791484 * y * x + 0.1306 * y * x * x - 0.0436 * y ** 3
    lat = 16.9023892 + 3.238272 * x - 0.270978 * y * y - 0.002528 * x * x - 0.0447 * y * y * x - 0.0140 * x ** 3
    return lon * 100 / 36, lat * 100 / 36


def tile_xy(lon, lat, z):
    n = 2 ** z
    x = (lon + 180) / 360 * n
    y = (1 - math.log(math.tan(math.radians(lat)) + 1 / math.cos(math.radians(lat))) / math.pi) / 2 * n
    return x, y


# ---------- Shapefile (Polygone) und DBF lesen
def read_dbf(b):
    n, hl, rl = struct.unpack('<IHH', b[4:12])
    fields, p = [], 32
    while b[p] != 0x0D:
        fields.append((b[p:p + 11].split(b'\0')[0].decode(), b[p + 16]))
        p += 32
    rows = []
    for i in range(n):
        r, q, d = b[hl + i * rl: hl + (i + 1) * rl], 1, {}
        for name, ln in fields:
            d[name] = r[q:q + ln].decode('utf-8', 'replace').strip()
            q += ln
        rows.append(d)
    return rows


def read_shp(b):
    p, out = 100, []
    while p < len(b):
        _, ln = struct.unpack('>II', b[p:p + 8])
        c = b[p + 8:p + 8 + ln * 2]
        p += 8 + ln * 2
        if struct.unpack('<i', c[:4])[0] not in (5, 15, 25):
            out.append(None)
            continue
        nparts, npts = struct.unpack('<ii', c[36:44])
        parts = list(struct.unpack(f'<{nparts}i', c[44:44 + 4 * nparts]))
        raw = struct.unpack(f'<{2 * npts}d', c[44 + 4 * nparts:44 + 4 * nparts + 16 * npts])
        pts = [(raw[2 * i], raw[2 * i + 1]) for i in range(npts)]
        out.append([pts[parts[i]:(parts[i + 1] if i + 1 < nparts else npts)] for i in range(nparts)])
    return out


def ring_area(r):
    return abs(sum(r[i - 1][0] * r[i][1] - r[i][0] * r[i - 1][1] for i in range(len(r)))) / 2


def simplify(pts, tol):
    """Douglas-Peucker in LV95-Metern"""
    if len(pts) < 4:
        return pts
    keep = [False] * len(pts)
    keep[0] = keep[-1] = True
    stack = [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop()
        (x1, y1), (x2, y2) = pts[a], pts[b]
        dx, dy = x2 - x1, y2 - y1
        L = math.hypot(dx, dy)
        best, bi = 0, -1
        for i in range(a + 1, b):
            # geschlossener Ring (Anfang = Ende): Abstand zum Punkt statt zur Linie
            d = abs(dy * pts[i][0] - dx * pts[i][1] + x2 * y1 - y2 * x1) / L if L > 1e-6 else math.hypot(pts[i][0] - x1, pts[i][1] - y1)
            if d > best:
                best, bi = d, i
        if best > tol:
            keep[bi] = True
            stack += [(a, bi), (bi, b)]
    return [p for p, k in zip(pts, keep) if k]


def outlines():
    print('SGI2016 laden …')
    z = zipfile.ZipFile(io.BytesIO(get(SGI_URL)))
    name = lambda ext: next(n for n in z.namelist() if n.endswith('SGI_2016_glaciers.' + ext))
    rows, geo = read_dbf(z.read(name('dbf'))), read_shp(z.read(name('shp')))
    idx = {r['sgi-id']: i for i, r in enumerate(rows)}
    res = {}
    for slug, m in MAPS.items():
        if 'sgi' not in m:
            continue
        i = idx[m['sgi']]
        rings = geo[i]
        outer = max(ring_area(r) for r in rings)
        keep = [r for r in rings if ring_area(r) >= max(outer * 0.0008, 200)]   # winzige Löcher weglassen
        res[slug] = {
            'sgi': m['sgi'], 'name': rows[i]['name'], 'jahr': int(rows[i]['year_acq']), 'area_km2': float(rows[i]['area_km2']),
            'rings': [[[round(v, 6) for v in lv95_to_wgs84(*p)] for p in simplify(r, m['tol'])] for r in keep],
        }
        print(f"  {slug}: {rows[i]['name']} ({rows[i]['year_acq']}), {len(keep)} Ringe, {sum(len(r) for r in res[slug]['rings'])} Punkte")
    return res


# ---------- Orte
def place(q, rect):
    label, q = q if isinstance(q, tuple) else (q, q)
    url = SEARCH + '?' + urllib.parse.urlencode({'searchText': q, 'type': 'locations', 'sr': 4326, 'limit': 15})
    res = json.loads(get(url)).get('results', [])
    cx, cy = (rect[0] + rect[2]) / 2, (rect[1] + rect[3]) / 2
    best = None
    for r in res:
        a = r['attrs']
        lon, lat = a.get('lon'), a.get('lat')
        if lon is None or not (rect[0] <= lon <= rect[2] and rect[1] <= lat <= rect[3]):
            continue
        d = math.hypot(lon - cx, lat - cy)
        if best is None or d < best[0]:
            best = (d, round(lon, 6), round(lat, 6))
    if not best:
        print('  nicht gefunden:', q)
        return None
    return {'name': label, 'lon': best[1], 'lat': best[2]}


# ---------- Kacheln
def rect_of(m):
    if 'rect' in m:
        return m['rect']
    lon, lat = m['center']
    dlat = m['half_km'] / 111.32
    dlon = m['half_km'] / (111.32 * math.cos(math.radians(lat)))
    return [lon - dlon, lat - dlat, lon + dlon, lat + dlat]


def filled_tiles(key, z, xs, ys, d):
    """Kacheln der Landeskarte laden und Durchsichtiges mit dem Relief füllen (nur Standardbibliothek + sips)"""
    import pngmini
    sips = shutil.which('sips')
    if not sips:
        raise SystemExit('Für die Übersichtskarten braucht es sips (macOS)')
    got = {}
    for x in xs:
        for y in ys:
            _, _, lum, alpha = pngmini.decode(get(TILE_URL.format(z=z, x=x, y=y)))
            try:
                _, _, rl, ra = pngmini.decode(get(FILL_URL.format(z=z, x=x, y=y)))
                rg = bytearray(255 - (a * (255 - v)) // 255 for v, a in zip(rl, ra))
            except Exception:  # noqa: BLE001 – ohne Relief bleibt die Lücke weiss
                rg = bytearray(b'\xff' * len(lum))
            got[(x, y)] = (lum, alpha, rg)
    # Helligkeit angleichen: Mittel und Streuung des Reliefs auf die der Landeskarte (wo beide Daten haben)
    n = st = st2 = sr = sr2 = 0
    for lum, alpha, rg in got.values():
        for i in range(0, len(lum), 11):
            if alpha[i] == 255 and lum[i] < 254 and rg[i] < 255:
                n += 1; st += lum[i]; st2 += lum[i] ** 2; sr += rg[i]; sr2 += rg[i] ** 2
    mt, mr = st / max(n, 1), sr / max(n, 1)
    dt = max(1.0, (st2 / max(n, 1) - mt ** 2) ** 0.5)
    dr = max(1.0, (sr2 / max(n, 1) - mr ** 2) ** 0.5)
    lut = bytes(255 if v == 255 else max(0, min(255, round(mt + (v - mr) * dt / dr))) for v in range(256))
    filled = 0
    for (x, y), (lum, alpha, rg) in got.items():
        # Lücke = durchsichtig oder reines Weiss (Ausland in einer Grenzkachel ist deckend weiss)
        if min(alpha) < 255 or max(lum) >= 254:
            rm = rg.translate(lut)
            lum = bytearray(r if l >= 254 else (a * l + (255 - a) * r) // 255 for l, a, r in zip(lum, alpha, rm))
            filled += 1
        dst = os.path.join(d, f'{z}_{x}_{y}.jpg')
        tmp = dst + '.png'
        pngmini.write_gray(tmp, 256, 256, lum)
        subprocess.run([sips, '-s', 'format', 'jpeg', '-s', 'formatOptions', '74', tmp, '--out', dst], check=True, capture_output=True)
        os.remove(tmp)
    print(f'  {key}: {filled} Kacheln mit Relief gefüllt (Angleich: Relief {mr:.0f}±{dr:.0f} → Karte {mt:.0f}±{dt:.0f})')


def tiles(key, m, rect):
    z = m['z']
    x0, y0 = tile_xy(rect[0], rect[3], z)
    x1, y1 = tile_xy(rect[2], rect[1], z)
    if 'cover' in m:
        # um den Ausschnitt so weit erweitern, dass jedes Seitenverhältnis der Box ihn ganz zeigen kann
        a_min, a_max, pad = m['cover']
        fw, fh = x1 - x0, y1 - y0
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        need_w, need_h = max(fw, a_max * fh) * pad, max(fh, fw / a_min) * pad
        x0, x1, y0, y1 = cx - need_w / 2, cx + need_w / 2, cy - need_h / 2, cy + need_h / 2
    x0, y0, x1, y1 = int(x0), int(y0), int(x1), int(y1)
    d = os.path.join(ROOT, 'assets', 'tiles', key)
    os.makedirs(d, exist_ok=True)
    if 'cover' in m:
        filled_tiles(key, z, range(x0, x1 + 1), range(y0, y1 + 1), d)
        print(f'  {key}: z{z}, {(x1 - x0 + 1) * (y1 - y0 + 1)} Kacheln')
        return {'z': z, 'x0': x0, 'y0': y0, 'x1': x1, 'y1': y1, 'ext': 'jpg', 'rect': [round(v, 6) for v in rect]}
    sips = shutil.which('sips')
    ext = 'jpg' if sips else 'png'
    n = 0
    for x in range(x0, x1 + 1):
        for y in range(y0, y1 + 1):
            dst = os.path.join(d, f'{z}_{x}_{y}.{ext}')
            if os.path.exists(dst):
                continue
            png = get(TILE_URL.format(z=z, x=x, y=y))
            if sips:
                tmp = dst + '.png'
                with open(tmp, 'wb') as f:
                    f.write(png)
                subprocess.run([sips, '-s', 'format', 'jpeg', '-s', 'formatOptions', '74', tmp, '--out', dst], check=True, capture_output=True)
                os.remove(tmp)
            else:
                with open(dst, 'wb') as f:
                    f.write(png)
            n += 1
    print(f'  {key}: z{z}, {(x1 - x0 + 1) * (y1 - y0 + 1)} Kacheln ({n} neu)')
    return {'z': z, 'x0': x0, 'y0': y0, 'x1': x1, 'y1': y1, 'ext': ext, 'rect': [round(v, 6) for v in rect]}


def wappen():
    d = os.path.join(ROOT, 'assets', 'wappen')
    os.makedirs(d, exist_ok=True)
    for k, f in WAPPEN.items():
        dst = os.path.join(d, f'{k}.svg')
        if os.path.exists(dst):
            continue
        svg = get('https://commons.wikimedia.org/wiki/Special:FilePath/' + urllib.parse.quote(f.replace(' ', '_')))
        if b'<script' in svg.lower():
            raise SystemExit(f'{f}: enthält <script>, nicht übernommen')
        with open(dst, 'wb') as fh:
            fh.write(svg)
        print('  Wappen', k)


def uebersicht():
    """Nur die Kacheln der vier Übersichtskarten neu laden (alte Dateien weg), data/karten.json nachführen"""
    path = os.path.join(ROOT, 'data', 'karten.json')
    with open(path, encoding='utf-8') as fh:
        out = json.load(fh)
    for key, m in MAPS.items():
        if 'cover' not in m:
            continue
        d = os.path.join(ROOT, 'assets', 'tiles', key)
        if os.path.isdir(d):
            shutil.rmtree(d)
        out['karten'][key] = tiles(key, m, rect_of(m))
    with open(path, 'w', encoding='utf-8') as fh:
        json.dump(out, fh, ensure_ascii=False, separators=(',', ':'))
    print('nachgeführt: data/karten.json')


def main():
    if '--uebersicht' in sys.argv:
        uebersicht()
        return
    out = {
        '_quelle': {
            'karte': 'Landeskarte swissTLM3D grau, © swisstopo (Open Government Data)',
            'umrisse': 'Schweizer Gletscherinventar SGI2016 (GLAMOS): Linsbauer, A. et al. (2021), Frontiers in Earth Science 9, 704189, doi:10.3389/feart.2021.704189',
            'orte': 'geo.admin.ch Suche (swissNAMES3D, Haltestellen)',
            'wappen': 'Wikimedia Commons, Kantonswappen (gemeinfrei)',
        },
        'hb': {'lon': HB[0], 'lat': HB[1]},
        'karten': {}, 'umrisse': outlines(), 'orte': {},
    }
    print('Kacheln …')
    for key, m in MAPS.items():
        out['karten'][key] = tiles(key, m, rect_of(m))
    print('Orte …')
    for key, m in MAPS.items():
        if 'places' in m:
            out['orte'][key] = [p for p in (place(q, m['rect']) for q in m['places']) if p]
    zr = rect_of(MAPS['zh_gross'])
    out['orte']['zh'] = [p for p in (place(q, zr) for q in ZH_PLACES) if p]
    for p in out['orte']['zh']:
        if p['name'] in ZH_FIXED:
            p['lon'], p['lat'] = ZH_FIXED[p['name']]
    print('Wappen …')
    wappen()
    with open(os.path.join(ROOT, 'data', 'karten.json'), 'w', encoding='utf-8') as fh:
        json.dump(out, fh, ensure_ascii=False, separators=(',', ':'))
    print('geschrieben: data/karten.json')


if __name__ == '__main__':
    main()
