# tales (V9)

V9 baut auf V8 auf und setzt die zweite Feedback-Runde um. V2 bis V8 bleiben unverändert.

## Was neu ist in V9

- **Hero: durch die Wolken auf die Schweiz** (`js/hero-map.js`, ohne three.js)
  - Zuerst schwebt der Liveticker in den Wolken.
  - Beim Scrollen fliegt man durch eine Wolkenbank, dann klart es zu einer abstrakten Schweizer Karte auf: Landesgrenze, grosse Seen, die vier Gletscher als feine Outlines.
  - Hover oder Fokus malt die Fläche leicht aus und zeigt die Persona-Karte.
  - Beschriftet sind nur die nächsten Orte: Riederalp, Linthal, Bad Ragaz, Klosters.
  - Die Gletscher sind einzeln vergrössert, damit alle vier sichtbar sind. Ein Hinweis auf der Karte sagt «nicht massstäblich».
- **Massstab baut sich auf** wie die anderen Diagramme:
  1. Erst der Würfel einer Minute.
  2. Dann ein Mensch daneben.
  3. Dann Auto und Bus.
  4. Danach die Zeitstufen bis 1 Jahr.

  Das Rekordjahr 2022 ist hier weg. Pro Schritt steht ein klarer Satz, wann wie viel schmilzt. Die Zeitachse liegt unter den Objekten und wächst Strich für Strich mit dem Scroll. «Woher kommt diese Zahl?» öffnet eine schwebende Karte, es verschiebt sich nichts.
- **Info-Spalte statt Panel** (`js/info.js`)
  - Ein Klick auf einen Punkt öffnet eine dritte Spalte direkt neben dem Diagramm, im Stil der linken Spalte: Jahr, Titel, Kurzbeschrieb. Bei 2022 kommt ein Satz zum Saharastaub mit Quelle dazu.
  - «+ Was zeigt das Diagramm?» öffnet die Erklärung in derselben Spalte.
  - Handy: Die Spalte ersetzt den Text unter dem Diagramm.
- **Zitate am Sticky-Icon** (`js/persona-fab.js`): Die Sprecher-Badges sind weg. Unten links steht das Persona-Icon. Ein Klick zeigt das Zitat zum Abschnitt in der Bildmitte.
- **Plus/Minus:** keine Zeile «Massenbilanz pro Jahr» und kein Saharastaub-Symbol mehr im Diagramm. Im Text bleibt der Staub.
- **Zunge:**
  - Die Linien «der drei Personen vor dir» sind **simuliert** (`js/charts/striche.js`). Sie entstehen bei jedem Laden zufällig, mit vielen Formen und Handschrift-Zittern.
  - Server und Speicher aus V8 fallen weg.
- **Karte Zürich HB:** In der Mitte weich abgedunkelt, damit der gestrichelte Kreis hervortritt.
- **Admin-Fenster:** neu Kreislinie (Farbe, Dicke), Abdunkeln der Karte, Farben der Schweizer Karte.

## V8, kurz

Akzent Blau `#009BF4`, Ich-Form, Olympiabecken statt Fussballfeld, Plus/Minus in Rot und Grün, Zunge mit Zoom und blauer Fläche unter der Linie, gestrichelter Kreis, «Angaben ohne Gewähr», Admin-Fenster (Shift+A oder `?admin`).

## Starten

```
npm install       # nur beim ersten Mal (für den Chat in api/, die Seite selbst braucht nichts)
npm run data      # rechnet data/<gletscher>.json aus ../V2/data/GLAMOS neu
npm start         # http://localhost:8000 (anderer Port: PORT=8009 npm start)
```

Karten, Umrisse, Orte, Wappen und Szenarien liegen schon im Ordner. Neu laden muss man sie nur, wenn sich etwas ändern soll:

```
npm run karten                  # Kacheln, SGI2016-Umrisse, Orte, Wappen (nur Python-Standardbibliothek + sips)
npm run schweiz                 # Hero-Karte: Landesgrenze, Seen ab 5 km², nächste Orte → data/schweiz.json
python3 scripts/icons.py        # Persona-Icons aus V7/Icons → js/persona-icons.js (nach jeder Änderung an den SVGs)
python scripts/szenarien.py     # GloGEM-Szenarien, braucht h5py und numpy (z. B. venv mit Python 3.13)
```

Die Seite läuft offline. Einzige Ausnahme sind die Schriften von Google Fonts.

## Aufbau

1. **Hero** (`js/hero-map.js`, `js/main.js`, `js/ticker.js`)
   - Der Liveticker schwebt zwischen Canvas-Wolken (`makeCloud()` aus V7), vordere Wolken liegen über ihm.
   - Beim Scrollen (`heroScroll().z`):
     1. Die Wolken wachsen je nach Tiefe und weichen nach aussen aus.
     2. Eine Wolkenbank wird dicht und öffnet sich wieder.
     3. Die Karte setzt sich (Skala 1.2 → 1).
   - Es laufen nur `transform` und `opacity`.
   - **Karte (SVG):**
     - Die Projektion ist equirektangulär mit cos(46.8°).
     - Daten: `data/schweiz.json` für Grenze und Seen, `data/karten.json` → `umrisse` für die Gletscher (SGI2016).
     - Jeder Gletscher wird um seinen Schwerpunkt auf eine Zielgrösse vergrössert (Aletsch 112 px, Clariden 64, Silvretta 58, Pizol 40, gestrichelt).
     - Ortsnamen suchen sich eine freie Lage: rechts, links, unten oder oben.
     - Im Hochformat ist die Karte grösser und auf die vier Gletscher gerückt.
   - Hover oder Fokus auf einem Gletscher: ausgemalte Fläche und Persona-Karte. Klick: Die Karte zoomt hinein, dann deckt der Nebel zu.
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

## Linien «der Personen vor dir» (Zunge, simuliert)

- Die drei blassen Linien im Zeichenschritt kommen **nicht** von echten Personen. `fakeStriche()` in `js/charts/striche.js` erzeugt sie bei jedem Laden neu:
  - Der Endpunkt ist geschichtet: eine Linie etwa richtig, eine unterschätzt, eine überschätzt, manchmal zwei ähnliche.
  - Die Form wechselt: gerade, beschleunigt, abflachend, S-Kurve, Plateau, Überschwinger oder wellig.
  - Dazu kommen geglättetes Zittern und manchmal ein Haken am Anfang.
- Das Label sagt «die Linien der drei Personen vor dir». Für eine öffentliche Version wäre ein Hinweis fair, dass sie simuliert sind.

## Admin-Fenster

- **Öffnen:** Shift+A oder `?admin` in der URL. Das Panel schwebt unten links.
- **Inhalt:**
  - Farben (alle Tokens) mit Kontrastanzeige
  - Text- und Zahlenschrift aus Google Fonts
  - Grössen: Grundgrösse, Titel, Zahlen, Massstab-Zeit, Fliesstext
  - Diagramm-Details: Deckkraft der Balken, Linienstärken, Punkte, Kreislinie (Dicke, Strich), Radiusdicke, Kartenverlauf, Abdunkeln der Karte
  - Farben der Hero-Karte: Schweiz Fläche und Umriss, Seen, Hintergrund
- **Wirkung:** Alles läuft über CSS-Variablen aus `css/tokens.css` und wirkt sofort.
- **Speichern:** nur in diesem Browser (`localStorage['tales-v9-theme']`). `js/theme-boot.js` setzt die Werte vor dem ersten Bild.
- Export und Import als JSON, zurücksetzen pro Gruppe oder ganz.
- Dateien: `js/theme-boot.js` (früh geladen, hört auf Shift+A und `?admin`), `js/admin.js` (lädt erst beim Öffnen), `css/admin.css`.

## Daten

- **GLAMOS** (`scripts/analyse.py`): wie V6, dazu `v7.length_cut` und `v7.status`.
- **Szenarien** (`scripts/szenarien.py` → `data/szenarien.json`): GloGEM CMIP6 pro Gletscher (Zekollari et al. 2024, Zenodo 17632573).
  - SSP1-2.6, SSP2-4.5 und SSP5-8.5 mit je 12 Klimamodellen. Jedes Modell wird in Prozent seines eigenen Volumens 2025 gerechnet. Gespeichert sind der Median und das 17.–83. Perzentil.
  - «Praktisch verschwunden» heisst: Der Median liegt unter 10 %.
  - Zuordnung im RGI 6.0: Aletsch 11.01450, Silvretta 11.00804, Pizol 11.00638. Der Clariden ist die Summe aus 11.00817, 00819, 00843 und 00878. Alle vier Mittelpunkte liegen im SGI2016-Umriss, zusammen 5.26 km², GLAMOS 2003: 5.13 km².
  - Aletsch-Abgleich mit Jouvet & Huss (2019): RCP2.6 rund 40 % übrig, GloGEM SSP1-2.6 34 %.
- **Hero-Karte** (`scripts/schweiz.py` → `data/schweiz.json`): Landesgrenze swissBOUNDARIES3D (swisstopo), Seen VEC25 (BAFU) ab 5 km², über die geo.admin API, mit Douglas-Peucker vereinfacht. Orte über die geo.admin-Suche, Typ «Ort».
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
- `?g=aletsch&punkt=bars-2022` öffnet zusätzlich die Info-Spalte. Die Ansichten heissen `bars`, `length` und `future`, zum Beispiel `future-ssp585`.
- `&lang=en` startet auf Englisch.

## Stil

#fff, Ink #2b2b2b, Akzent Blau #009BF4 (kleiner Text #0079C2), Inter Tight und Instrument Serif. Dazu kommen:

- Ampel für Szenarien: grün #2f8f5b, orange #e08a1e, rot #e41613. An jeder Linie steht der Name, damit sie auch ohne Farbe lesbar ist.
- Massstab nach Figma: Zeit in Inter Tight 700 riesig, Verlust in Instrument Serif in Akzentfarbe.
- Plus/Minus: Verlust im Rot, Zuwachs im Grün der Ampel.

`api/` und `prompts/` liegen noch im Ordner (Chat aus V5), die Seite benutzt sie nicht.

## Flüssiges Scrollen

- Kein Lesen von Layout-Massen beim Zeichnen.
  - Die Diagramme messen ihre Grösse mit einem ResizeObserver (`frame.js`).
  - Der Hero speichert seine Höhe zwischen und misst sie nur beim Ändern der Fenstergrösse neu.
  - Ein `offsetHeight` oder `clientWidth` mitten im Bild erzwingt sonst ein Layout der ganzen Seite.
- Massstab und Plus/Minus folgen dem Scroll stufenlos, statt nach Sprüngen nachzufedern.
  - Der Würfel gleitet in der ersten Hälfte jedes Zeitschritts von der vorigen Stufe zur neuen (V9).
  - Der Zoom läuft in den ersten 45 % des Schritts mit.
  - Nur das Mausrad wird kurz geglättet (70–80 ms).
- Kein `backdrop-filter` in der Kopfzeile. Der Kartenfilter liegt einmal auf der Ebene, nicht auf jeder Kachel.
- Jahreszahlen im Plus/Minus gibt es einmal; pro Bild werden sie nur verschoben.

## Prüfen

Headless Chrome über CDP (Node mit globalem WebSocket). Vor Screenshots vom Hero auf `<html data-hero="ready">` warten.
