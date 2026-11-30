# V3 · Zwei Gletscher, ein Klima

Scroll-Story aus dem Abstract «Story der Scroll-Webseite (Glacier)»: Zwei Schweizer Gletscher erzählen ihre eigenen GLAMOS-Messdaten und lassen sich per LLM befragen. Die Website folgt dem Moodboard im Figma-File «Gletscherli» (helle Palette «glacier», gepinnte Szenen, Daten als Einheiten).

**Gewählt:** Grosser Aletschgletscher («der Archivar») und Pizolgletscher («der Seismograf»). Begründung in `01_Datenanalyse.md`.

| Datei | Inhalt |
|---|---|
| `01_Datenanalyse.md` | Kandidatenvergleich, Begründung der Wahl, Kennzahlen, 13 Auffälligkeiten, Muster, Datenqualität |
| `02_Persoenlichkeiten.md` | Steckbriefe, Charakter mit Datenbeleg, Sprechweise, Haltung, Beispielsätze |
| `03_Story_Skript.md` | Kapitel 1–6 (Erzähler und Gletscherstimmen), Einstiegsfragen, 13 Hintergrundtexte (zweite Lesetiefe) |
| `04_LLM_Prompt_und_Datenkontext.md` | Aufbau des Prompts, Datenkontext, Fragen am Datenpunkt, Duo-Modus, Testfälle |
| `prompts/` | System Prompt: `basis.md` (gemeinsam) + `persona_aletsch.md` / `persona_pizol.md` + `sprache_en.md` |
| `scripts/analyse.py` | rechnet alles aus den GLAMOS CSVs (`../V2/data/GLAMOS`), nur Python Standardbibliothek |
| `data/*.json` | Ergebnisse: `kandidaten`, `aletsch`, `pizol`, `vergleich`, `auffaelligkeiten`, `llm_kontext` (alles erzeugt) |
| `data/extern.json` | Fakten, die **nicht** aus GLAMOS stammen, mit Quelle und Prüfstatus (von Hand gepflegt) |

## Website starten

```
cd V3_Zwei_Gletscher
npm install
cp .env.example .env           # API-Schlüssel eintragen (nur für den Chat nötig)
npm start                      # http://localhost:8000
```

Ohne Schlüssel läuft alles ausser dem Chat; der Chat zeigt dann einen Hinweis. Ein reiner Dateiserver reicht nicht für den Chat.

| Datei | Inhalt |
|---|---|
| `index.html` | alle Kapitel (Texte Deutsch, `data-i18n`) |
| `css/tokens.css` | Farben und Schriften aus dem Moodboard (Werte aus den Screenshots nachgemessen) |
| `css/style.css` | Layout: Haarlinien statt Karten, gepinnte Szenen, Einheiten, Protokoll-Chat |
| `js/units.js` | Einheiten-Raster (SVG): Färben, Tooltip, Tastatur (Pfeiltasten, Enter = fragen), «Frag nach» |
| `js/scene.js` | gepinnte Szene: Schritt aktiv in der Fenstermitte (Handy: unteres Drittel) |
| `js/chapters/*.js` | Länge, Jahrzehnt-Raster (Massenbilanz, Schneegrenze, Auffälligkeiten), Vergleich, Szenarien |
| `js/chat.js` | Gespräch: Aletsch, Pizol oder beide; Datenpunkt; «Antwortet euch»; Marker `[[zeige …]]` |
| `js/en.js` | englische Fassung aller Texte, auch der Hintergründe |
| `js/vendor/lenis.mjs` | weiches Scrollen (`npm run vendor` kopiert es aus node_modules); läuft nur während des Scrollens |
| `api/chat.js`, `api/prompt.js` | Chat-Server: System Prompt aus `prompts/` + `data/llm_kontext.json`, Datenpunkte serverseitig nachgeschlagen |
| `assets/photos/` | zwei Aletsch-Fotos von Unsplash (Meizhi Lang, Sam Ferrara), Unsplash License |

## Daten neu rechnen

```
python3 scripts/analyse.py     # schreibt data/*.json und druckt einen Bericht
```

Das Skript liest die Hintergrundtexte aus `03_Story_Skript.md` (Marker `<!-- hintergrund:ID -->`) und baut sie in `data/llm_kontext.json` ein. Nach Textänderungen also neu laufen lassen.

## Vor der Veröffentlichung offen

- Gesamtlänge beider Gletscher für den Steckbrief (nicht in GLAMOS): aus glamos.ch, in `data/extern.json` → `steckbrief_offen`.
- Einträge mit Status «prüfen» in `data/extern.json` (Wetter 1921, 2003, 2011, 2022; Methode) mit der Quelle abgleichen.
- Chat mit echtem Schlüssel testen: die 14 Testfälle aus `04_LLM_Prompt_und_Datenkontext.md`.
- Pizol-Foto: keines im Moodboard; die Seite zeigt den Pizol nur in Einheiten.
- Pizolfläche 2021/22: Je nach Datei 0.014, 0.019 oder 0.035 km². Im Text immer mit Quelle nennen.
