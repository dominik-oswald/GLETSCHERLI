"""Persona-Icons (Icons/*.svg, Pizol: Icons/Pizol_neu.svg) als Inline-SVG für die Seite aufbereiten → js/persona-icons.js

- Metadaten (XMP, Herkunftsangaben) und <style> fallen weg. Die Klassen .cls-N heissen in allen vier Dateien
  gleich und würden sich als Inline-SVG im Dokument gegenseitig überschreiben.
- Jede Klasse wird zu einem fill-Attribut. Dunkle Füllungen werden zu currentColor, so übernimmt das Icon die
  Textfarbe (CSS color). Helle Füllungen (Weiss, helles Grau) bleiben, wie sie sind: Das sind Details.
- Das Wurzel-<svg> bekommt fill="currentColor": Flächen ohne Klasse (z. B. in Pizol_neu.svg) wären sonst schwarz.

Nur Python-Standardbibliothek. Aufruf aus dem Ordner V7: python3 scripts/icons.py
"""

import json
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, '..', 'Icons')
OUT = os.path.join(HERE, '..', 'js', 'persona-icons.js')
FILES = {'aletsch': 'ALETSCH1.svg', 'clariden': 'CLARIDEN1.svg', 'pizol': 'Pizol_neu.svg', 'silvretta': 'SILVRETTA1.svg'}


def luminance(hex_):
    h = hex_.lstrip('#')
    if len(h) == 3:
        h = ''.join(c * 2 for c in h)
    r, g, b = (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def clean(svg):
    svg = re.sub(r'<\?xml[^>]*\?>', '', svg)
    svg = re.sub(r'<metadata>.*?</metadata>', '', svg, flags=re.S)
    styles = {}
    m = re.search(r'<style>(.*?)</style>', svg, flags=re.S)
    if m:
        for cls, body in re.findall(r'\.([\w-]+)\s*\{([^}]*)\}', m.group(1)):
            f = re.search(r'fill:\s*([^;]+)', body)
            styles[cls] = f.group(1).strip() if f else None
    svg = re.sub(r'<defs>.*?</defs>', '', svg, flags=re.S)

    def fill_for(cls):
        v = styles.get(cls)
        if v is None or v == 'none':
            return 'none'
        return 'currentColor' if luminance(v) < 0.35 else v

    svg = re.sub(r'class="([\w-]+)"', lambda mm: f'fill="{fill_for(mm.group(1))}"', svg)
    # Kopf: nur viewBox behalten, Klasse und aria für die Seite
    svg = re.sub(r'<svg[^>]*viewBox="([^"]+)"[^>]*>', r'<svg class="persona-icon" viewBox="\1" fill="currentColor" aria-hidden="true" focusable="false">', svg, count=1)
    svg = re.sub(r'\s(id|data-name)="[^"]*"', '', svg)
    svg = re.sub(r'>\s+<', '><', svg).strip()
    return svg


def main():
    icons = {}
    for slug, f in FILES.items():
        with open(os.path.join(SRC, f), encoding='utf-8') as fh:
            raw = fh.read()
        if '<script' in raw.lower() or 'href=' in raw.lower():
            raise SystemExit(f'{f}: enthält <script> oder Links, nicht übernommen')
        icons[slug] = clean(raw)
        print(f'{slug:9s} {len(raw):6d} → {len(icons[slug]):6d} Zeichen')
    with open(OUT, 'w', encoding='utf-8') as fh:
        fh.write('// Erzeugt von scripts/icons.py aus V7/Icons/*.svg. Nicht von Hand ändern.\n')
        fh.write('// Dunkle Flächen = currentColor (Farbe per CSS), helle Details bleiben.\n')
        fh.write(f'export const PERSONA_ICONS = {json.dumps(icons, ensure_ascii=False, indent=2)};\n')
    print('geschrieben:', os.path.relpath(OUT))


if __name__ == '__main__':
    main()
