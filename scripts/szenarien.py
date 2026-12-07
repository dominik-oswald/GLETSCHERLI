"""Szenarien pro Gletscher bis 2100 für das Kapitel «Lebenserwartung» (V7).

Quelle: GloGEM CMIP6 global glacier projections (Zekollari et al. 2024, Zenodo 17632573).
Pro Gletscher (RGI 6.0) das Volumen von 2015 bis 2100 unter den IPCC-Szenarien SSP1-2.6, SSP2-4.5
und SSP5-8.5, je mit 12 Klimamodellen. Wir rechnen jedes Modell in Prozent seines eigenen Volumens 2025
um («100 % = sein Eis heute») und speichern pro Jahr den Median und die Spanne der mittleren zwei
Drittel der Modelle (17. bis 83. Perzentil).

Aus dem Archiv (3.4 GB) wird nur die Datei der Region 11 (Mitteleuropa, 45 MB) per HTTP-Range geladen.
Zum Lesen braucht es h5py und numpy (einmalig, z. B. in einer venv: pip install h5py numpy).

Zuordnung RGI 6.0 ↔ GLAMOS (geprüft über Koordinaten, Fläche und Höhe 2003 und den SGI2016-Umriss):
  Aletsch   RGI60-11.01450  (82.2 km², GLAMOS 2003: 83.0 km²)
  Silvretta RGI60-11.00804  (2.88 km², heisst im RGI «Silvretta»)
  Clariden  RGI60-11.00817 + 00819 + 00843 + 00878 (RGI teilt den Claridenfirn in vier Fliessgebiete;
            alle vier Mittelpunkte liegen im SGI2016-Umriss A50i-19; zusammen 5.26 km², GLAMOS 2003: 5.13 km²)
  Pizol     RGI60-11.00638  (0.082 km², GLAMOS 2010: 0.081 km²)

Aufruf:  python scripts/szenarien.py   (schreibt data/szenarien.json)
"""

import json
import os
import struct
import sys
import tempfile
import urllib.request
import zlib

try:
    import h5py
    import numpy as np
except ImportError:
    sys.exit('Dieses Skript braucht h5py und numpy: pip install h5py numpy')

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'data', 'szenarien.json')
URL = 'https://zenodo.org/api/records/17632573/files/GloGEM_CMIP6_global_glacier_projections_glacier-specific-output.zip/content'
ENTRY = 'RGI_region_11.nc'
RGI = {
    'aletsch': ['RGI60-11.01450'],
    'silvretta': ['RGI60-11.00804'],
    'clariden': ['RGI60-11.00817', 'RGI60-11.00819', 'RGI60-11.00843', 'RGI60-11.00878'],
    'pizol': ['RGI60-11.00638'],
}
SSPS = {'ssp126': 'SSP1-2.6', 'ssp245': 'SSP2-4.5', 'ssp585': 'SSP5-8.5'}
BASE = 2025          # «heute»
DEAD = 0.10          # «Lebenserwartung»: ab diesem Anteil des heutigen Eises gilt der Gletscher als praktisch verschwunden


def rng(a, b):
    req = urllib.request.Request(URL, headers={'Range': f'bytes={a}-{b}', 'User-Agent': 'tales-v7-schulprojekt'})
    with urllib.request.urlopen(req, timeout=900) as r:
        return r.read(), r.headers.get('Content-Range')


def fetch_entry(dst):
    """Eine Datei aus dem Zip im Netz holen, ohne das ganze Zip zu laden (zentrales Verzeichnis am Ende)."""
    _, cr = rng(0, 0)
    size = int(cr.split('/')[1])
    tail, _ = rng(size - 70000, size - 1)
    i = tail.rfind(b'PK\x05\x06')
    cd_size, cd_off = struct.unpack('<II', tail[i + 12:i + 20])
    if cd_off == 0xFFFFFFFF:
        j = tail.rfind(b'PK\x06\x06')
        cd_size, cd_off = struct.unpack('<QQ', tail[j + 40:j + 56])
    cd, _ = rng(cd_off, cd_off + cd_size - 1)
    p = 0
    while cd[p:p + 4] == b'PK\x01\x02':
        csize = struct.unpack('<I', cd[p + 20:p + 24])[0]
        nl, el, cl = struct.unpack('<HHH', cd[p + 28:p + 34])
        off = struct.unpack('<I', cd[p + 42:p + 46])[0]
        name = cd[p + 46:p + 46 + nl].decode()
        if name.endswith(ENTRY):
            head, _ = rng(off, off + 29)
            n2, e2 = struct.unpack('<HH', head[26:30])
            start = off + 30 + n2 + e2
            data, _ = rng(start, start + csize - 1)
            with open(dst, 'wb') as f:
                f.write(zlib.decompress(data, -15))
            return
        p += 46 + nl + el + cl
    sys.exit(f'{ENTRY} nicht im Archiv gefunden')


def main():
    nc = os.path.join(tempfile.gettempdir(), 'glogem_' + ENTRY)
    if not os.path.exists(nc):
        print('lade', ENTRY, '(45 MB) …')
        fetch_entry(nc)
    f = h5py.File(nc, 'r')
    dec = lambda a: [x.decode() if isinstance(x, bytes) else str(x) for x in a]
    ids, ssps, gcms = dec(f['ID'][:]), dec(f['SSP'][:]), dec(f['GCM'][:])
    years = [int(y) for y in f['year'][:]]
    iy = years.index(BASE)
    out = {
        '_quelle': 'Zekollari, H. et al. (2024): Twenty-first century global glacier evolution under CMIP6 scenarios and the role of glacier-specific observations. The Cryosphere 18, 5045–5066. Daten: GloGEM CMIP6 global glacier projections, Zenodo, doi:10.5281/zenodo.17632573',
        '_hinweis': f'Modellrechnung, keine Messung. Prozent des eigenen Volumens {BASE} (jedes Klimamodell für sich), Median und 17.–83. Perzentil von {len(gcms)} Klimamodellen. «tot» = erstes Jahr, in dem der Median unter {int(DEAD * 100)} % fällt.',
        'basis': BASE, 'schwelle': DEAD, 'modelle': gcms, 'jahre': [y for y in years if y >= BASE],
        'gletscher': {},
    }
    V = f['Volume']
    for slug, parts in RGI.items():
        vol = sum(V[:, :, :, ids.index(r)].astype(float) for r in parts)       # Modell, SSP, Jahr
        g = {'rgi': parts, 'volumen_basis_km3': round(float(np.median(vol[:, 0, iy])) / 1e9, 4), 'szenarien': {}}
        for key, label in SSPS.items():
            k = ssps.index(key)
            rel = vol[:, k, :] / vol[:, k, iy][:, None]
            med = np.median(rel, axis=0)
            lo, hi = np.percentile(rel, 17, axis=0), np.percentile(rel, 83, axis=0)
            dead = next((years[j] for j in range(iy, len(years)) if med[j] < DEAD), None)
            g['szenarien'][key] = {
                'label': label,
                'median': [round(float(v) * 100, 1) for v in med[iy:]],
                'lo': [round(float(v) * 100, 1) for v in lo[iy:]],
                'hi': [round(float(v) * 100, 1) for v in hi[iy:]],
                'tot': dead,
                'rest_2100': round(float(med[-1]) * 100, 1),
            }
            print(f'{slug:9s} {label}: 2100 noch {med[-1] * 100:5.1f} %  unter {int(DEAD * 100)} % ab {dead}')
        out['gletscher'][slug] = g
    with open(OUT, 'w', encoding='utf-8') as fh:
        json.dump(out, fh, ensure_ascii=False, separators=(',', ':'))
    print('geschrieben:', os.path.relpath(OUT))


if __name__ == '__main__':
    main()
