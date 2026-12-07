# tales (V8)

V8 baut auf V7 auf und setzt die Feedback-Runde zu V7 um. V2 bis V7 bleiben unverändert.

## Was neu ist in V8

- **Farben:** Akzent ist jetzt Blau `#009BF4`. Kleiner Text in Akzentfarbe nimmt `#0079C2`, weil `#009BF4` auf Weiss nur 3:1 Kontrast hat. Plus/Minus zeigt Verlust im Rot (`#e41613`) und Zuwachs im Grün (`#2f8f5b`) der Lebenserwartung.
- **Ich-Form und Personas:**
  - Der Gletscher spricht auf der ganzen Seite selbst: Hover-Karte, Übersicht, alle Kapitel, Guides und Panel.
  - Jede Bühne trägt ein Sprecher-Badge: Icon, Name, Rolle und ein Satz im Charakter. Die Sätze stehen in `js/personas.js` → `voice()` und richten sich nach `prompts/persona_*.md`.
  - Der gewählte Gletscher ist in der Kopfzeile eine gefüllte Pille mit Icon. Auf dem Handy erscheint er als Chip.
- **Massstab:**
  - Eine Zeitachse zeigt die Stufen 1 Min. → Rekordjahr. Der Marker folgt dem Scroll, ein Klick springt zur Stufe.
  - Der Untertitel sagt, dass das Tempo gleich bleibt und nur die Zeitspanne wächst.
  - Das **Olympiabecken** (2’500 m³) ersetzt das Fussballfeld, denn ein Feld ist eine Fläche, kein Volumen.
- **Plus/Minus:** Im Rekordschritt erscheint der **Saharastaub 2022** (UZH, 28.09.2022) als Hinweis am Balken 2022. Jeder Punkt 2022 zeigt im Panel einen Block «Saharastaub» mit Quelle.
- **Detail-Panel als dritte Spalte:**
  - Kein Overlay mehr: Das Panel fährt von rechts herein, die Bühne macht Platz, und das Diagramm rechnet sich auf die neue Breite um (`mountFrame(box, onResize)`).
  - Der gewählte Punkt und sein Balken bleiben sichtbar und sind markiert.
  - Man kann weiterscrollen. Verlässt das Kapitel den Bildschirm, schliesst das Panel.
  - Handy: Blatt von unten, das Diagramm oben bleibt frei.
- **Zunge:**
  - Aufbau wie Plus/Minus, mit gleitendem Ausschnitt: Startpunkt → erste Messungen → bis zum Stichjahr → Zoom auf eine grosse Zeichenzone → Auflösung und Zoom-out → Karte.
  - Keine Zeilen über dem Diagramm, die y-Achse heisst nur «Zungenlänge».
  - Das Blau liegt **unter** der Linie, also das Eis, das noch da ist.
  - **Striche anderer Personen** liegen blass im Hintergrund (siehe unten).
- **Karte:** Der Kreis um den Zürich HB ist nicht mehr gefüllt, sondern gestrichelt, mit fettem Radius. Der Verlauf blendet an allen vier Rändern gleich aus; vorher war er an den Seitenmitten hart abgeschnitten.
- **«Angaben ohne Gewähr»** steht unter jedem Diagramm, im Panel, im Footer, im Hero-Ticker und auf der Ticker-Seite.
- **Admin-Fenster** (Shift+A oder `?admin`): siehe unten.

## Starten

```
npm install       # nur beim ersten Mal (three.js liegt zusätzlich fertig in js/vendor)
npm run data      # rechnet data/<gletscher>.json aus ../V2/data/GLAMOS neu
npm start         # http://localhost:8000 (anderer Port: PORT=8008 npm start)
```

Karten, Umrisse, Orte, Wappen und Szenarien liegen schon im Ordner. Neu laden muss man sie nur, wenn sich etwas ändern soll:

```
npm run karten                  # Kacheln, SGI2016-Umrisse, Orte, Wappen (nur Python-Standardbibliothek + sips)
python3 scripts/icons.py        # Persona-Icons aus V7/Icons → js/persona-icons.js (nach jeder Änderung an den SVGs)
python scripts/szenarien.py     # GloGEM-Szenarien, braucht h5py und numpy (z. B. venv mit Python 3.13)
```

Die Seite läuft offline. Einzige Ausnahme sind die Schriften von Google Fonts.

## Aufbau

1. **Hero** (`js/hero.js`, `js/main.js`, `js/ticker.js`)
   - Zuerst steht nur der Liveticker da: Eisverlust aller Schweizer Gletscher seit 2000, «Seit du hier bist», ein Link zur Unterseite.
   - Beim Scrollen zoomt die Kamera heraus, und die Bergkette steigt auf. Der Ticker schrumpft in den Himmel und liegt hinter den Bergen. Der Canvas ist dort durchsichtig, Himmel und Ticker sind DOM dahinter.
   - Die vorderste Kette besteht aus vier einzelnen Bergen mit tiefen Tälern dazwischen. Jeder hat ungleiche Flanken, eine Schulter und einen gezackten Grat. Die hinteren Ketten laufen durch.
   - Auf jedem Berg liegt unter dem Gipfel ein Gletscher (Kar oben, Zunge unten), mit Spalten und Moränen; der Aletsch hat Mittelmoränen. Die Grösse folgt der Fläche (log), der Pizol ist nur ein grauer Rest.
   - Im Hochformat sind die Berge niedriger und breiter, damit es keine Nadeln werden.
   - Für einen echten Look sorgt vor allem das Licht pro Berg: Sonne von links, die rechte Flanke liegt im Schatten, und ein Grat schlängelt sich vom Gipfel nach unten. Dazu kommen Fels in Grau-Braun statt Blau, Schnee auf dem Fels erst weit oben (Sommer) und Eis aus der Ferne grauweiss: oben Firn, unten graue Zunge mit feinen Spalten und Moränen.
   - Hover oder Fokus auf einem Gletscher:
     - roter Umriss, gelesen aus dem G-Kanal der Höhenkarte
     - eine Karte mit Persona-Icon, Name, Rolle und einem Satz (`js/personas.js`)
   - Die Icons stammen aus `V7/Icons`. `scripts/icons.py` macht daraus Inline-SVG: dunkle Flächen werden zu `currentColor` (Farbe per CSS, Rot), helle Details bleiben weiss. Metadaten und Klassen fallen weg.
   - Touch: Der erste Tipp zeigt die Karte, der zweite öffnet die Geschichte.
2. **Ticker-Unterseite** `ticker.html` (`js/ticker-page.js`, `css/ticker-page.css`): fünf ruhige Abschnitte, mittig, je eine Aussage.
   1. Die Zahl: Eis seit 2000.
   2. Seit du hier bist: Der Würfel wächst live neben Mensch, Auto und Bus (wie im Figma-Screen).
   3. Als Wasser: km³ Wasser, dazu Becken, die sich füllen; jedes fasst so viel wie der Zürichsee.
   4. Im Takt: pro Sekunde, Tag und Jahr, je mit einem Vergleich.
   5. So ist gerechnet: drei Schritte, ein Hinweis, die Quellen aufklappbar.
3. **Übersicht** (`intro` in `js/story.js`, `js/map.js`)
   - Wappen, Name, Persona, Steckbrief: Ort, Messbeginn, aktueller Messstand, Höhe, Fläche.
   - Karte: graue Landeskarte, Ränder blenden aus. Der SGI2016-Umriss ist rot, bekannte Orte sind markiert.
4. **Kapitel**

   | Kapitel | Datei | baut sich auf durch |
   |---|---|---|
   | Massstab (Figma) | `charts/scale.js` | Feste Stufen 1 Minute → Stunde → Tag → Woche → Monat → Jahr, danach das Rekordjahr. Zeit und Verlust stehen gross, darunter die Zeitachse (V8), dann Würfel und Objekte (Olympiabecken statt Fussballfeld). |
   | Plus und Minus | `charts/bars.js` | 1 Balken = 1 Jahr → Zoom-out mit drei Balken (oben Zuwachs grün, unten Verlust rot) → ganze Reihe → letztes Plus → Rekordjahr mit Saharastaub 2022 → «Weitere Highlights entdecken» mit Punkten. |
   | Die Zunge | `charts/length.js`, `charts/striche.js` | V8 mit gleitendem Ausschnitt: Startpunkt (Null = Zunge bei der ersten Messung) → erste Messungen als Punkte → Linie bis zum Stichjahr → Zoom auf die Zeichenzone, Striche anderer Personen dahinter («Neu zeichnen», «Prüfen», Regler) → Auflösung, Zoom-out → Kreis mit Radius = verlorene Länge um den Zürich HB. |
   | Lebenserwartung | `charts/future.js` | Achse (100 % = Eis 2025) → grün, orange, rot nacheinander → Lebenserwartung, Punkte öffnen das Panel. Pizol: gemessene Fläche bis «erloschen 2022». |

   Die Summenkurve aus V6 (Diagramm 1) ist weg, das Zeichnen steckt jetzt in «Die Zunge».
   - Stichjahr (`v7.length_cut`): 2000, wenn die Reihe vor 1985 beginnt und bis 2015 oder später läuft, sonst die mittlere Messung. Clariden: 1919, er wurde nur bis 1942 gemessen.
   - Wer ohne «Prüfen» weiterscrollt, bekommt die Auflösung trotzdem.

## Striche anderer Personen (Zunge)

- Bei «Prüfen» oder beim Weiterscrollen nach dem Zeichnen schickt die Seite die Linie an `POST /api/striche` (`server.js`).
  - Gesendet wird `{ g, v }`: ein Wert in Metern pro Jahr, vom Stichjahr+1 bis zur letzten Messung.
  - Der Server prüft Gletscher, Anzahl und Wertebereich aus `data/<gletscher>.json`.
  - Er speichert höchstens 400 Linien pro Gletscher in `striche/striche.json`, mit höchstens 30 Linien pro Stunde und IP.
  - Der Ordner wird nicht ausgeliefert und steht in `.gitignore`.
- `GET /api/striche?g=aletsch` liefert die letzten 60 Linien.
- Ohne Server (statisches Hosting) übernimmt localStorage. Dann sieht man nur die früheren Versuche aus diesem Browser, und der Text sagt das so.
- Zurücksetzen: Server stoppen und `striche/striche.json` löschen.

## Admin-Fenster

- **Öffnen:** Shift+A oder `?admin` in der URL. Das Panel schwebt unten links.
- **Inhalt:**
  - Farben (alle Tokens) mit Kontrastanzeige
  - Text- und Zahlenschrift aus Google Fonts
  - Grössen: Grundgrösse, Titel, Zahlen, Massstab-Zeit, Fliesstext
  - Diagramm-Details: Deckkraft der Balken, Linienstärken, Punkte, Kreis-Strich, Radiusdicke, Kartenverlauf
- **Wirkung:** Alles läuft über CSS-Variablen aus `css/tokens.css` und wirkt sofort, auch auf den Hero-Umriss.
- **Speichern:** nur in diesem Browser (`localStorage['tales-v8-theme']`). `js/theme-boot.js` setzt die Werte vor dem ersten Bild.
- Export und Import als JSON, zurücksetzen pro Gruppe oder ganz.
- Dateien: `js/theme-boot.js` (früh geladen, hört auf Shift+A und `?admin`), `js/admin.js` (lädt erst beim Öffnen), `css/admin.css`.

## Daten

- **GLAMOS** (`scripts/analyse.py`): wie V6, dazu `v7.length_cut` und `v7.status`.
- **Szenarien** (`scripts/szenarien.py` → `data/szenarien.json`): GloGEM CMIP6 pro Gletscher (Zekollari et al. 2024, Zenodo 17632573).
  - SSP1-2.6, SSP2-4.5 und SSP5-8.5 mit je 12 Klimamodellen. Jedes Modell wird in Prozent seines eigenen Volumens 2025 gerechnet. Gespeichert sind der Median und das 17.–83. Perzentil.
  - «Praktisch verschwunden» heisst: Der Median liegt unter 10 %.
  - Zuordnung im RGI 6.0: Aletsch 11.01450, Silvretta 11.00804, Pizol 11.00638. Der Clariden ist die Summe aus 11.00817, 00819, 00843 und 00878. Alle vier Mittelpunkte liegen im SGI2016-Umriss, zusammen 5.26 km², GLAMOS 2003: 5.13 km².
  - Aletsch-Abgleich mit Jouvet & Huss (2019): RCP2.6 rund 40 % übrig, GloGEM SSP1-2.6 34 %.
- **Karten** (`scripts/karten.py` → `data/karten.json`, `assets/tiles/`, `assets/wappen/`)
  - Landeskarte swissTLM3D grau (swisstopo, OGD). Ausserhalb der Schweiz ist sie weiss, zum Beispiel nördlich des Silvretta.
  - Umrisse aus SGI2016 (GLAMOS, Linsbauer et al. 2021).
  - Orte über die geo.admin-Suche, Wappen von Wikimedia Commons.
- **Wasser-Vergleiche** (`WATER` in `js/config.js`): Zürichsee 3.36 km³ plus Obersee 0.47 km³, Bodensee 48 km³, Badewanne 150 l, Olympiabecken 2’500 m³.

Satzvarianten aus den Daten, wie in V6:
- Pizol: kein einziges Plus, erloschen, statt Szenarien die gemessene Fläche
- Clariden: Zunge nur bis 1942
- Lebenserwartung: Text für «2100 noch X %» oder «um 20XX verschwunden»

## Deep Links

- `?g=aletsch` öffnet die Story.
- `?g=aletsch&punkt=bars-2022` öffnet zusätzlich das Panel. Die Ansichten heissen `bars`, `length` und `future`, zum Beispiel `future-ssp585`.
- `&lang=en` startet auf Englisch.

## Stil

Wie in V6: #fff, Ink #2b2b2b, Rot #e41613, Inter Tight und Instrument Serif. Dazu kommen:

- Ampel für Szenarien: grün #2f8f5b, orange #e08a1e, rot #e41613. An jeder Linie steht der Name, damit sie auch ohne Farbe lesbar ist.
- Massstab nach Figma: Zeit in Inter Tight 700 riesig, Verlust in Instrument Serif rot.

`api/` und `prompts/` liegen noch im Ordner (Chat aus V5), die Seite benutzt sie nicht.

## Flüssiges Scrollen

- Kein Lesen von Layout-Massen beim Zeichnen.
  - Die Diagramme messen ihre Grösse mit einem ResizeObserver (`frame.js`).
  - Der Hero speichert seine Höhe zwischen und misst sie nur beim Ändern der Fenstergrösse neu.
  - Ein `offsetHeight` oder `clientWidth` mitten im Bild erzwingt sonst ein Layout der ganzen Seite.
- Massstab und Plus/Minus folgen dem Scroll stufenlos, statt nach Sprüngen nachzufedern.
  - Der Würfel gleitet in der zweiten Hälfte jedes Abschnitts zur nächsten Zeitstufe.
  - Der Zoom läuft in den ersten 45 % des Schritts mit.
  - Nur das Mausrad wird kurz geglättet (70–80 ms).
- Kein `backdrop-filter` in der Kopfzeile. Der Kartenfilter liegt einmal auf der Ebene, nicht auf jeder Kachel.
- Jahreszahlen im Plus/Minus gibt es einmal; pro Bild werden sie nur verschoben.

## Prüfen

Headless Chrome über CDP, mit Swiftshader. Vor Screenshots vom Hero auf `<html data-hero="ready">` warten.
