"""Relief der Schweiz für den Hero (V10): Reliefschattierung swissALTI3D von oben, auf die Landesgrenze zugeschnitten.

- Kacheln: swisstopo WMTS, Ebene «swissALTI3D Reliefschattierung monodirektional» (Licht von Nordwesten),
  EPSG:3857, Zoomstufe 10. Die Kacheln sind PNG mit Alphakanal.
- Die PNG werden ohne Bibliothek gelesen (zlib + Zeilenfilter), der Alphakanal wird auf Weiss gelegt, das Ergebnis
  ist ein Graustufenbild.
- Alles ausserhalb der Landesgrenze (data/schweiz.json → grenze, aus scripts/schweiz.py) wird weiss. Auf der Seite
  liegt das Bild mit mix-blend-mode: multiply über der Karte: Weiss verschwindet, nur die Schattierung bleibt.
- Ausgabe: assets/relief/schweiz.jpg (gross) und schweiz-klein.jpg (halbe Grösse, Handy), data/relief.json mit der
  Lage in Weltpixeln (Web Mercator, Zoomstufe 10).
- V13: dazu schweiz-detail.jpg, der Ausschnitt um die vier Gletscher in Zoomstufe 11 (für die Fokus-Ansicht scharf).

Nur Python-Standardbibliothek und «sips» (macOS). Aufruf: python3 scripts/relief.py  (etwa eine Minute)
"""

import json
import math
import os
import struct
import subprocess
import sys
import tempfile
import time
import urllib.request
import zlib

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..')
UA = {'User-Agent': 'tales-v10-schulprojekt (ZHdK Data Visualization)'}
LAYER = 'ch.swisstopo.swissalti3d-reliefschattierung_monodirektional'
URL = 'https://wmts.geo.admin.ch/1.0.0/' + LAYER + '/default/current/3857/{z}/{x}/{y}.png'
Z = 10
TILE = 256
BOX = (5.956, 45.818, 10.492, 47.808)   # lon0 lat0 lon1 lat1, wie js/hero-map.js
PAD = 6                                  # Rand in Pixeln um die Schweiz
FLAT_TO = 244                            # Grauwert für flaches Land (hell wie die Seite)
CONTRAST = 1.05                          # Schatten: Abstand zum flachen Land × Faktor
QUALITY = '80'                           # JPEG-Qualität (V13: 80 statt 66, weniger Blockartefakte)
DZ = 11                                  # V13: Detailbild um die Gletscher, doppelte Auflösung
DBOX = (7.55, 46.30, 10.45, 47.15)       # lon0 lat0 lon1 lat1, etwas grösser als GBOX in js/hero-map.js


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


def world_px(lon, lat, z=Z):
    n = TILE * 2 ** z
    s = math.sin(math.radians(lat))
    return (lon + 180) / 360 * n, (0.5 - math.log((1 + s) / (1 - s)) / (4 * math.pi)) * n


# ---------- PNG lesen (8 bit, Farbtypen 0, 2, 3, 4, 6, ohne Interlace) → Graustufen auf Weiss
def png_gray(data):
    if data[:8] != b'\x89PNG\r\n\x1a\n':
        raise ValueError('kein PNG')
    i, idat, plte, trns = 8, b'', None, None
    w = h = bd = ct = il = None
    while i < len(data):
        n = struct.unpack('>I', data[i:i + 4])[0]
        t = data[i + 4:i + 8]
        body = data[i + 8:i + 8 + n]
        if t == b'IHDR':
            w, h, bd, ct, _, _, il = struct.unpack('>IIBBBBB', body)
        elif t == b'PLTE':
            plte = body
        elif t == b'tRNS':
            trns = body
        elif t == b'IDAT':
            idat += body
        i += 12 + n
    if bd != 8 or il:
        raise ValueError(f'nicht unterstützt: Bittiefe {bd}, Interlace {il}')
    bpp = {0: 1, 2: 3, 3: 1, 4: 2, 6: 4}[ct]
    raw = zlib.decompress(idat)
    stride = w * bpp
    out = bytearray(w * h)
    prev = bytearray(stride)
    pos = 0
    for y in range(h):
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
        row = y * w
        if ct == 6:
            for x in range(w):
                k = x * 4
                lum = (line[k] * 54 + line[k + 1] * 183 + line[k + 2] * 19) >> 8
                al = line[k + 3]
                out[row + x] = 255 - (al * (255 - lum)) // 255
        elif ct == 4:
            for x in range(w):
                lum, al = line[x * 2], line[x * 2 + 1]
                out[row + x] = 255 - (al * (255 - lum)) // 255
        elif ct == 2:
            for x in range(w):
                k = x * 3
                out[row + x] = (line[k] * 54 + line[k + 1] * 183 + line[k + 2] * 19) >> 8
        elif ct == 3:
            for x in range(w):
                q = line[x]
                lum = (plte[q * 3] * 54 + plte[q * 3 + 1] * 183 + plte[q * 3 + 2] * 19) >> 8
                al = trns[q] if trns and q < len(trns) else 255
                out[row + x] = 255 - (al * (255 - lum)) // 255
        else:
            out[row:row + w] = line
    return w, h, out


def png_write(path, w, h, gray):
    raw = bytearray()
    for y in range(h):
        raw.append(0)
        raw += gray[y * w:(y + 1) * w]
    def chunk(t, body):
        return struct.pack('>I', len(body)) + t + body + struct.pack('>I', zlib.crc32(t + body) & 0xffffffff)
    with open(path, 'wb') as f:
        f.write(b'\x89PNG\r\n\x1a\n')
        f.write(chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 0, 0, 0, 0)))
        f.write(chunk(b'IDAT', zlib.compress(bytes(raw), 9)))
        f.write(chunk(b'IEND', b''))


def area(z, box, pad, rings):
    """Kacheln der Zoomstufe z im Ausschnitt box (lon0 lat0 lon1 lat1) holen; ausserhalb der Grenze weiss."""
    ax, ay = world_px(box[0], box[3], z)
    bx, by = world_px(box[2], box[1], z)
    X0, Y0 = int(ax) - pad, int(ay) - pad
    W, H = int(bx) + pad - X0, int(by) + pad - Y0
    tx0, ty0, tx1, ty1 = X0 // TILE, Y0 // TILE, (X0 + W) // TILE, (Y0 + H) // TILE
    print(f'Zoom {z}: Ausschnitt {W} × {H} px, Kacheln x {tx0}–{tx1}, y {ty0}–{ty1}')

    # Grenze in Bildpixeln; Kacheln ganz ausserhalb werden gar nicht geladen
    poly = [[(world_px(lon, lat, z)[0] - X0, world_px(lon, lat, z)[1] - Y0) for lon, lat in r] for r in rings]
    edges = []
    for r in poly:
        for k in range(len(r)):
            (x1, y1), (x2, y2) = r[k], r[(k + 1) % len(r)]
            if y1 != y2:
                edges.append((x1, y1, x2, y2))

    def spans(yc):
        xs = sorted(x1 + (yc - y1) * (x2 - x1) / (y2 - y1) for x1, y1, x2, y2 in edges if (y1 <= yc < y2) or (y2 <= yc < y1))
        return [(xs[i], xs[i + 1]) for i in range(0, len(xs) - 1, 2)]

    def touches(tx, ty):
        left, top = tx * TILE - X0, ty * TILE - Y0
        for yy in range(int(top), int(top) + TILE, 16):
            for a, b in spans(yy + 0.5):
                if b >= left and a <= left + TILE:
                    return True
        return False

    img = bytearray(b'\xff' * (W * H))
    n = 0
    for ty in range(ty0, ty1 + 1):
        for tx in range(tx0, tx1 + 1):
            if not touches(tx, ty):
                continue
            tw, th, g = png_gray(get(URL.format(z=z, x=tx, y=ty)))
            ox, oy = tx * TILE - X0, ty * TILE - Y0
            for yy in range(th):
                Y = oy + yy
                if Y < 0 or Y >= H:
                    continue
                a = max(0, -ox)
                b = min(tw, W - ox)
                if b <= a:
                    continue
                img[Y * W + ox + a:Y * W + ox + b] = g[yy * tw + a:yy * tw + b]
            n += 1
            print(f'  Kachel {n}: {tx}/{ty}', end='\r')
    print(f'\n{n} Kacheln gelesen')
    return X0, Y0, W, H, img, spans


def whiten_outside(img, W, H, spans):
    """ausserhalb der Grenze weiss (Scanline, gerade-ungerade-Regel)"""
    white = b'\xff' * W
    for y in range(H):
        row = y * W
        last = 0
        for a, b in spans(y + 0.5):
            a, b = max(0, min(W, int(round(a)))), max(0, min(W, int(round(b))))
            if a > last:
                img[row + last:row + a] = white[:a - last]
            last = max(last, b)
        if last < W:
            img[row + last:row + W] = white[:W - last]


def main():
    if '--probe' in sys.argv:
        # eine Kachel mitten in den Alpen: Werte ansehen
        x, y = (int(v // TILE) for v in world_px(8.2, 46.6))
        w, h, g = png_gray(get(URL.format(z=Z, x=x, y=y)))
        print('Kachel', x, y, w, h, 'min', min(g), 'max', max(g), 'Mittel', sum(g) // len(g))
        return

    with open(os.path.join(ROOT, 'data', 'schweiz.json'), encoding='utf-8') as f:
        rings = json.load(f)['grenze']

    X0, Y0, W, H, img, spans = area(Z, BOX, PAD, rings)

    # Hell machen: Flaches Land (häufigster Grauwert) wird fast weiss, Schatten bleiben, Sonnenhänge werden weiss.
    # So bleibt die Karte so hell wie die Seite und wirkt trotzdem plastisch.
    hist = [0] * 256
    for v in img[::7]:
        hist[v] += 1
    hist[255] = 0
    flat = max(range(256), key=lambda v: hist[v])
    lut = bytes(max(0, min(255, round(FLAT_TO + (v - flat) * CONTRAST))) for v in range(256))
    img = bytearray(img.translate(lut))
    print(f'flaches Land: Grauwert {flat} → {FLAT_TO}')
    whiten_outside(img, W, H, spans)

    # V13: Detail um die vier Gletscher in Zoomstufe 11 (doppelte Auflösung), gleiche Tonkurve wie das Ganze.
    # Auf der Seite liegt es genau über dem grossen Bild, mit weichem Rand (CSS-Maske), damit keine Kante sichtbar ist.
    DX0, DY0, DW, DH, dimg, dspans = area(DZ, DBOX, 0, rings)
    dimg = bytearray(dimg.translate(lut))
    whiten_outside(dimg, DW, DH, dspans)

    out_dir = os.path.join(ROOT, 'assets', 'relief')
    os.makedirs(out_dir, exist_ok=True)
    big = os.path.join(out_dir, 'schweiz.jpg')
    small = os.path.join(out_dir, 'schweiz-klein.jpg')
    detail = os.path.join(out_dir, 'schweiz-detail.jpg')
    with tempfile.TemporaryDirectory() as tmp:
        png = os.path.join(tmp, 'schweiz.png')
        png_write(png, W, H, img)
        subprocess.run(['sips', '-s', 'format', 'jpeg', '-s', 'formatOptions', QUALITY, png, '--out', big], check=True, capture_output=True)
        subprocess.run(['sips', '-s', 'format', 'jpeg', '-s', 'formatOptions', QUALITY, '-Z', str(max(W, H) // 2), png, '--out', small], check=True, capture_output=True)
        dpng = os.path.join(tmp, 'detail.png')
        png_write(dpng, DW, DH, dimg)
        subprocess.run(['sips', '-s', 'format', 'jpeg', '-s', 'formatOptions', QUALITY, dpng, '--out', detail], check=True, capture_output=True)
    meta = {
        '_quelle': 'swissALTI3D Reliefschattierung monodirektional, © swisstopo (WMTS, EPSG:3857). Ausserhalb der Landesgrenze weiss. scripts/relief.py',
        'z': Z, 'x0': X0, 'y0': Y0, 'w': W, 'h': H,
        # ?v=13: /assets/* wird ein Jahr lang gecacht (dist/_headers), neue Bilder brauchen eine neue Adresse
        'files': {'gross': 'assets/relief/schweiz.jpg?v=13', 'klein': 'assets/relief/schweiz-klein.jpg?v=13'},
        'detail': {'z': DZ, 'x0': DX0, 'y0': DY0, 'w': DW, 'h': DH, 'file': 'assets/relief/schweiz-detail.jpg?v=13'},
    }
    with open(os.path.join(ROOT, 'data', 'relief.json'), 'w', encoding='utf-8') as f:
        json.dump(meta, f, ensure_ascii=False, indent=1)
    for p in (big, small, detail):
        print(p, os.path.getsize(p) // 1024, 'KB')


if __name__ == '__main__':
    main()
