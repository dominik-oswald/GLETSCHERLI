# tales – Gletscher erzählen ihre Geschichte

**Live: [glaciertales.netlify.app](https://glaciertales.netlify.app)**

![Startseite von tales: Reliefkarte der Schweiz mit den vier Gletschern, die Persona-Karte des Aletsch ist offen](docs/screenshot.png)

*tales* ist eine Scrollytelling-Seite über vier Schweizer Gletscher. Jeder Gletscher erzählt in der Ich-Form seine eigenen Messdaten. Entstanden ist sie im Modul Data Visualization, ZHdK, 3. Semester (Herbst 2026).

| Gletscher | Charakter | Was ihn ausmacht |
|---|---|---|
| Aletsch | der Archivar | ruhig, denkt in Jahrzehnten, 111 Jahre Massenbilanz ohne Lücke |
| Clariden | der Zähe | 50 Jahre mit Zuwachs, so viele wie keiner der vier, das letzte 2013 |
| Pizol | der Geist | kein einziges Plus-Jahr, gilt seit 2022 als erloschen |
| Silvretta | der Wetterfrosch | die grösste Spanne zwischen bestem Jahr (1948) und schlimmstem (2022) |

## Ablauf der Seite

1. **Hero:** Ein Liveticker zählt das Eis, das die Schweizer Gletscher seit 2000 verloren haben. Beim Scrollen fliegt man unter ihm durch die Wolken auf eine Reliefkarte der Schweiz.
2. **Wahl:** Auf der Karte wählt man einen der vier Gletscher. Das ist Pflicht, ohne Wahl gibt es keine Geschichte.
3. **Übersicht:** Steckbrief und Karte mit dem Umriss des Gletschers.
4. **Vier Kapitel**, deren Diagramme sich beim Scrollen aufbauen:
   - **Massstab:** Ein Würfel zeigt das Eis, das der Gletscher in einer Stunde, einem Tag oder einem Jahr verliert. Daneben stehen Mensch, Auto, Bus, Bundeshaus und Burj Khalifa.
   - **Plus und Minus:** die Massenbilanz Jahr für Jahr, mit Highlights wie dem Rekordjahr 2022 (Saharastaub). Ein Klick auf die Punkte öffnet eine Info-Spalte.
   - **Die Zunge:** Man zeichnet selbst, wie stark sich die Zunge zurückgezogen hat, und prüft dann gegen die Messung. Zum Schluss wird die verlorene Länge als Strecke ab dem Zürich HB gezeigt oder ab einem selbst gewählten Ort.
   - **Lebenserwartung:** wie viel Eis bis 2100 bleibt, je nach Klimaszenario (SSP1-2.6, SSP2-4.5, SSP5-8.5). Beim Pizol steht hier die gemessene Fläche bis zum Erlöschen.
5. **Loop:** Am Seitenende fliegt man durch die Wolken zurück zum Hero und wählt den nächsten Gletscher.

Dazu kommt eine Unterseite zum Ticker (`ticker.html`), die erklärt, wie die Zahl gerechnet ist. Die Seite gibt es auf Deutsch und Englisch.

## Daten

- **GLAMOS**, Release 2025: Massenbilanz, Längenänderung, Volumen und Gletscherliste ([glamos.ch](https://www.glamos.ch)). Umrisse aus dem SGI2016 (Linsbauer et al. 2021).
- **Szenarien:** GloGEM CMIP6 (Zekollari et al. 2024, Zenodo 17632573). Pro Szenario gibt es 12 Klimamodelle, gezeigt werden der Median und das 17.–83. Perzentil.
- **swisstopo:** Reliefschattierung swissALTI3D, Landeskarte grau, Landesgrenze swissBOUNDARIES3D, Ortssuche. Seen aus VEC25 (BAFU).
- **Vergleiche:** Bundeshaus 120’000 m³ (BBL), Burj Khalifa 828 m (CTBUH), Zürichsee 3.36 km³.

Nichts ist erfunden: Fehlt ein Wert in GLAMOS, fehlt er auch auf der Seite. Eine Ausnahme sind die drei blassen Linien «der Personen vor dir» im Kapitel Zunge. Sie sind simuliert und werden bei jedem Laden neu erzeugt (`fakeStriche()` in `js/charts/striche.js`).

## Lokal starten

Die Seite ist rein statisch und braucht weder ein Framework noch einen Build für den Browser.

```
npm start         # http://localhost:8000 (anderer Port: PORT=8010 npm start)
```

Node 22 oder neuer. Ohne Internet läuft alles ausser Google Fonts und der Ortssuche im Kapitel Zunge.

**Deep Links:** `?g=aletsch` öffnet direkt die Geschichte. `?g=aletsch&punkt=bars-2022` öffnet zusätzlich die Info-Spalte. `&lang=en` startet auf Englisch.

**Admin-Fenster:** Mit Shift+A oder `?admin` öffnet sich ein Fenster für Farben, Schriften und Diagramm-Details. Die Einstellungen gelten nur im eigenen Browser.

## Veröffentlichen (Netlify)

Netlify liefert den Ordner `dist/` aus und baut selbst nichts (`netlify.toml`). Nach jeder Änderung:

```
npm run dist      # baut dist/ neu, dist/ wird mit eingecheckt
```

`dist/_headers` lässt Netlify `/assets/*` ein Jahr lang cachen. Ändert sich ein Bild in `assets/`, muss die Versionsnummer `?v=` in `data/relief.json` erhöht werden.

## Aufbau

```
index.html, ticker.html   Seiten
css/                      style.css, tokens.css (Farben und Grössen als CSS-Variablen), admin.css
js/main.js                Hero, Wahl, Loop
js/hero-map.js            Flug auf die Reliefkarte
js/story.js               Übersicht und Kapitel (feste Bühne, Schritte nach Scrollposition)
js/charts/                scale + scene (Massstab), bars, length + striche (Zunge), future
js/personas.js            Icons, Stimme und Sätze der vier Gletscher
js/i18n.js, js/en.js      Deutsch / Englisch
data/                     fertig gerechnete JSON-Dateien
assets/                   Relief, Kartenkacheln, Fotos, Logo
scripts/                  Python-Skripte, die data/ und assets/ erzeugen
Icons/                    Quell-SVGs der Gletscher-Icons
```

Die Daten liegen schon fertig im Ordner. Neu rechnen muss man nur, wenn sich etwas ändern soll:

```
npm run data                    # data/<gletscher>.json aus den GLAMOS-CSVs (erwartet sie in ../V2/data/GLAMOS)
npm run karten                  # Kartenkacheln, Umrisse, Orte
npm run schweiz                 # Landesgrenze, Seen, Orte der Hero-Karte
npm run relief                  # Reliefbilder der Hero-Karte
python3 scripts/icons.py        # Icons/*.svg → js/persona-icons.js
python scripts/szenarien.py     # GloGEM-Szenarien (braucht h5py und numpy)
```

Die Skripte brauchen nur die Python-Standardbibliothek und `sips` (macOS). Die Ausnahme sind die Szenarien.

`api/` und `prompts/` stammen aus einer früheren Version mit Chat, die Seite benutzt sie nicht mehr.

## Versionen

`main` zeigt den aktuellen Stand (V15). Jede Zwischenversion hat einen eigenen Branch, von `V1_Gletscherli` bis `V15_Logo_Feinschliff`. Die wichtigsten Schritte:

- **V2–V6:** Scrollytelling, Detail-Panel, Personas, Diagramme, die sich selbst aufbauen
- **V7–V9:** Liveticker, Kartenübersicht, Szenarien, Massstab-Szene
- **V10–V13:** Flug auf die swisstopo-Reliefkarte, Pflichtwahl, Loop, Zunge als Strecke
- **V14–V15:** Pizol als «der Geist», Logo, neue Icons, Feinschliff für Mobile
