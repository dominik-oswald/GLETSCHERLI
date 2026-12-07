"""V14: NICHT MEHR BENUTZT (die Bergkette ist auf Wunsch wieder entfernt). Bleibt als Werkzeug liegen.

Echte Bergsilhouette für die Bühne der Massstab-Szene (V13): Panorama vom Niederhorn (über dem Thunersee) auf
die Kette der Berner Alpen mit Eiger, Mönch und Jungfrau, rund 24 km entfernt. (Vom Männlichen aus, 6 bis 9 km, wirkten
die Gipfel auf der flachen Bühne wie runde Hügel.) Hinter der Jungfrau beginnt der Grosse Aletschgletscher.

- Höhen: Terrain Tiles (Mapzen / AWS Open Data, «terrarium»: Höhe = R·256 + G + B/256 − 32768), bis 20 km
  Zoomstufe 12 (rund 26 m), weiter weg Zoomstufe 11.
- Für jede Blickrichtung (Azimut) läuft ein Strahl vom Standort weg. Der Winkel über dem Horizont jedes Punkts ist
  atan((Höhe − Augenhöhe − Erdkrümmung) / Distanz), Krümmung mit Refraktion 0.13. Die Silhouette einer Ebene ist der
  grösste Winkel in einem Distanzband. Vier Bänder (nah bis fern) ergeben die gestaffelten Ketten im Dunst.
- Ausgabe: js/charts/panorama.js (Winkel in 1/100 Grad pro Band, Gipfel mit Richtung und Winkel).

Nur Python-Standardbibliothek. Aufruf: python3 scripts/panorama.py  (etwa eine halbe Minute)
"""

import json
import math
import os
import struct
import time
import urllib.request
import zlib

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..')
UA = {'User-Agent': 'tales-schulprojekt (ZHdK Data Visualization)'}
URL = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'
Z = 11
TILE = 256
R_EARTH = 6371000
VIEW = {'name': 'Niederhorn', 'lon': 7.7733, 'lat': 46.7106, 'eye': 4}   # Augenhöhe über Boden
AZ = (66, 214)           # Blickfeld in Grad (Osten = 90, Süden = 180)
N_AZ = 1400
BANDS = [(400, 5000), (5000, 13000), (13000, 30000), (30000, 90000)]
NEAR_M = 20000           # bis hier feinere Höhendaten
PEAKS = [
    ('Wetterhorn', 8.1158, 46.6375), ('Schreckhorn', 8.1181, 46.5900), ('Eiger', 8.0053, 46.5776),
    ('Mönch', 7.9973, 46.5586), ('Jungfrau', 7.9625, 46.5367), ('Blüemlisalp', 7.7709, 46.4900), ('Finsteraarhorn', 8.1261, 46.5372),
]


def get(url, tries=3):
    for k in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
                return r.read()
        except Exception as e:  # noqa: BLE001
            if k == tries - 1:
                raise
            print('  nochmals:', url, e)
            time.sleep(1.5)


def png_rgb(data):
    """PNG (8 bit, RGB oder RGBA, ohne Interlace) → (w, h, Bytes RGB)"""
    i, idat = 8, b''
    while i < len(data):
        n = struct.unpack('>I', data[i:i + 4])[0]
        t = data[i + 4:i + 8]
        body = data[i + 8:i + 8 + n]
        if t == b'IHDR':
            w, h, bd, ct, _, _, il = struct.unpack('>IIBBBBB', body)
        elif t == b'IDAT':
            idat += body
        i += 12 + n
    bpp = {2: 3, 6: 4}[ct]
    raw = zlib.decompress(idat)
    stride = w * bpp
    out = bytearray()
    prev = bytearray(stride)
    pos = 0
    for _ in range(h):
        f = raw[pos]
        line = bytearray(raw[pos + 1:pos + 1 + stride])
        pos += 1 + stride
        if f == 1:
            for x in range(bpp, stride):
                line[x] = (line[x] + line[x - bpp]) & 255
        elif f == 2:
            for x in range(stride):
                line[x] = (line[x] + prev[x]) & 255
        elif f == 3:
            for x in range(stride):
                a = line[x - bpp] if x >= bpp else 0
                line[x] = (line[x] + ((a + prev[x]) >> 1)) & 255
        elif f == 4:
            for x in range(stride):
                a = line[x - bpp] if x >= bpp else 0
                b = prev[x]
                c = prev[x - bpp] if x >= bpp else 0
                p = a + b - c
                pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
                line[x] = (line[x] + (a if pa <= pb and pa <= pc else b if pb <= pc else c)) & 255
        prev = line
        out += line if bpp == 3 else bytes(v for k, v in enumerate(line) if k % 4 != 3)
    return w, h, out


def world_px(lon, lat, z):
    n = TILE * 2 ** z
    s = math.sin(math.radians(lat))
    return (lon + 180) / 360 * n, (0.5 - math.log((1 + s) / (1 - s)) / (4 * math.pi)) * n


tiles = {}


def tile(z, tx, ty):
    k = (z, tx, ty)
    if k not in tiles:
        w, h, rgb = png_rgb(get(URL.format(z=z, x=tx, y=ty)))
        tiles[k] = [rgb[j * 3] * 256 + rgb[j * 3 + 1] + rgb[j * 3 + 2] / 256 - 32768 for j in range(w * h)]
        print(f'  Kachel {len(tiles)}: {tx}/{ty}', end='\r')
    return tiles[k]


def elev_px(z, x, y):
    tx, ty = int(x // TILE), int(y // TILE)
    t = tile(z, tx, ty)
    fx, fy = x - tx * TILE, y - ty * TILE
    ix, iy = min(int(fx), TILE - 2), min(int(fy), TILE - 2)
    ax, ay = fx - ix, fy - iy
    a = t[iy * TILE + ix]
    b = t[iy * TILE + ix + 1]
    c = t[(iy + 1) * TILE + ix]
    d = t[(iy + 1) * TILE + ix + 1]
    return (a * (1 - ax) + b * ax) * (1 - ay) + (c * (1 - ax) + d * ax) * ay


def elev(lon, lat, z=Z + 1):
    return elev_px(z, *world_px(lon, lat, z))


def dest(lon, lat, az, d):
    a = math.radians(az)
    return lon + d * math.sin(a) / (111320 * math.cos(math.radians(lat))), lat + d * math.cos(a) / 110574


def angle(h0, h, d):
    drop = d * d / (2 * R_EARTH) * (1 - 0.13)
    return math.degrees(math.atan2(h - h0 - drop, d))


def main():
    lon0, lat0 = VIEW['lon'], VIEW['lat']
    h0 = elev(lon0, lat0) + VIEW['eye']
    print(f"Standort {VIEW['name']}: {h0:.0f} m")
    ds = []
    d = 200.0
    while d < BANDS[-1][1]:
        ds.append(d)
        d += max(40.0, d * 0.006)
    bands = [[] for _ in BANDS]
    for i in range(N_AZ):
        az = AZ[0] + (AZ[1] - AZ[0]) * i / (N_AZ - 1)
        best = [-90.0] * len(BANDS)
        for d in ds:
            lon, lat = dest(lon0, lat0, az, d)
            a = angle(h0, elev(lon, lat, Z + 1 if d < NEAR_M else Z), d)
            for k, (b0, b1) in enumerate(BANDS):
                if b0 <= d < b1 and a > best[k]:
                    best[k] = a
        for k in range(len(BANDS)):
            bands[k].append(round(best[k] * 100))
    print(f'\n{len(tiles)} Kacheln, {N_AZ} Richtungen × {len(ds)} Punkte')
    peaks = []
    for name, lon, lat in PEAKS:
        dx = (lon - lon0) * 111320 * math.cos(math.radians(lat0))
        dy = (lat - lat0) * 110574
        dist = math.hypot(dx, dy)
        az = (math.degrees(math.atan2(dx, dy)) + 360) % 360
        a = angle(h0, elev(lon, lat), dist)
        peaks.append({'name': name, 'az': round(az, 2), 'a': round(a * 100), 'km': round(dist / 1000, 1)})
        print(f'  {name}: Azimut {az:.1f}°, {a:.2f}° über dem Horizont, {dist / 1000:.1f} km')
    out = {
        'view': VIEW['name'], 'az': AZ, 'bands_km': [[b0 / 1000, b1 / 1000] for b0, b1 in BANDS],
        'bands': bands, 'peaks': peaks,
    }
    js = ('// Erzeugt von scripts/panorama.py: Silhouette vom Niederhorn auf Eiger, Mönch und Jungfrau.\n'
          '// Höhen: Terrain Tiles (Mapzen, AWS Open Data). Winkel in 1/100 Grad über dem Horizont, pro Distanzband\n'
          '// (nah → fern), gleichmässig über das Blickfeld az (Grad).\n'
          f'export const PANORAMA = {json.dumps(out, ensure_ascii=False, separators=(",", ":"))};\n')
    path = os.path.join(ROOT, 'js', 'charts', 'panorama.js')
    with open(path, 'w', encoding='utf-8') as f:
        f.write(js)
    print(path, os.path.getsize(path) // 1024, 'KB')


if __name__ == '__main__':
    main()
