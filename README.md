# tales (V15)

V15 baut auf V14 auf. V2 bis V14 bleiben unverändert.

## Was neu ist in V15

- **Logo** oben links aus `Logo/Logo_Tales.svg` (als `assets/logo/tales.svg`), auch auf der Ticker-Seite.
- **Übersicht:** ohne Kantonswappen, der Name des Gletschers in Akzentfarbe.
- **Unter den Diagrammen:** links die Beschriftung der y-Achse und die Quelle, rechts «Angaben ohne Gewähr», bündig mit der letzten Jahreszahl (`axisLabel` am Kapitel, `figNote` in `js/story.js`, `alignNote` in `js/charts/frame.js`).
- **Highlights im Balkendiagramm:** kurze Texte ohne Ränge (was geschah, warum, was es heisst), Titel ohne Ränge. Beim Aufbau geht es pro Erklärungsschritt erst nach einer Sekunde weiter (`maxP` in `js/charts/bars.js`).
- **Zunge:** Pro Gletscher muss man die Linie einmal fertig zeichnen, egal wie man ankommt. Der Merker gilt für den Besuch (sessionStorage `tales-drawn`). Sind alle gezeichnet, scrollt man frei.
- **Schluss:** Gletscher in derselben Reihenfolge wie die Kopfzeile (`MENU_ORDER` in `js/data.js`), ohne «Zurück zu den Bergen». Am Seitenende ein Hinweis, dass der Loop weiterführt.

## Was neu war in V14

- **Pizol heisst «der Geist»** (statt Seismograf): Er gilt seit 2022 als erloschen.
- **Massstab ruhiger** (`js/charts/scene.js`, `js/charts/scale.js`): Der Massstab folgt dem Würfel ohne Verzögerung, nur der Sprung beim Dazukommen eines Objekts gleitet (0.28 s). Vorher wurde der Würfel bei jedem Zeitschritt kurz zu gross und zoomte zurück. Auto und Bus kommen nacheinander. Beim Burj bleibt der Würfel auf einem Jahr (vorher wuchs er nochmals vom Monat aus, und bei kleinen Gletschern verschwand dabei die Staumauer). Mensch, Auto und Bus bleiben nach dem Aufbau stehen, bis sie zu klein sind (vorher verschwand der Bus bei Silvretta, Clariden und Pizol mit «1 Stunde» und kam später wieder). Nach einer Pause gleitet die Szene im ersten Bild (vorher Zeitabstand 0 = sofortiger Sprung). Die Bergkette im Hintergrund ist wieder weg (`scripts/panorama.py` bleibt als Werkzeug liegen).
- **Highlights mit eigenen Titeln** (`lossTag` in `js/answers.js`): aus den Daten, z. B. «Kaum Schnee, Rekord für 96 Jahre» oder «Saharastaub und stärkste Schmelze, grösster Verlust».
- **Zunge:** Die erste Messung steht von Anfang an links. Weiter geht es erst mit einer fertigen Linie (oder dem Regler), sonst springt die Seite an das Ende des Zeichenschritts zurück (`maxP` im Kapitel, `progress` in `js/story.js`). Nach «Prüfen» blendet der gleiche Text beim Weiterscrollen nicht mehr neu ein, und unveränderte Titel werden nicht neu aufgebaut.
- **Strecke:** Knopf «Meinen Standort verwenden» (Browser-Standort, nur der PLZ-Ort geht gerundet an swisstopo; ausserhalb der Schweiz eine Meldung). Die Zürcher Orte liegen jetzt richtig auf der Karte (`ZH_FIXED` in `scripts/karten.py`): Die ETH war ein Areal beim Platzspitz, Zoo und Hallenstadion waren Haltestellen.
- **Lange Wörter:** Ein Titel, dessen längstes Wort nicht in die Spalte passt («Underestimated.»), wird verkleinert statt abgeschnitten. An der Spitze der Zungenlinie wechselt die Beschriftung nach links, wenn rechts der Platz fehlt (Handy).

## Was neu war in V13

- **Hero-Karte schärfer** (`scripts/relief.py`, `js/hero-map.js`): Über dem ganzen Relief liegt um die vier Gletscher ein Detailbild in doppelter Auflösung (Zoom 11), mit weichem Rand. Welches Bild lädt, hängt vom Bedarf ab (Kamera × Pixeldichte), nicht mehr von der Fenstergrösse. Ortsnamen stehen auf kleinen weissen Schildern.
- **Massstab mit Bühne** (`js/charts/scene.js`): Boden mit Tiefe und Meter-Raster («1 Feld = …»), Schatten unter den Objekten, dahinter die echte Silhouette der Berner Alpen vom Niederhorn mit Eiger, Mönch und Jungfrau (`scripts/panorama.py` → `js/charts/panorama.js`).
- **Plus/Minus:** Die drei grössten Plus-Jahre haben eigene Punkte. Das Panel erklärt sie aus Winter- und Sommerbilanz im Vergleich zum Mittel. Die Jahreszahlen sind kleine Knöpfe mit Pfeil, der Puls-Ring liegt über der Zahl, ein Hinweis «Klick auf die Punkte für weitere Infos» zeigt bis zum ersten Klick auf einen Punkt.
- **Zunge als Strecke:** Die Strecke lässt sich um den Start drehen (am blauen Punkt ziehen). Über ein Suchfeld wählt man einen eigenen Startort in der Schweiz (swisstopo-Suche). Die Karte lädt dann die graue Landeskarte live. Links stehen Start, Richtung und wo die Spitze liegt (PLZ-Ort von swisstopo).
- **Schrift:** Inter statt Inter Tight, alle Laufweiten normal.

## Auf Netlify

Die Seite ist rein statisch. Netlify liefert den Ordner `dist/` aus, gebaut wird dort nichts (`netlify.toml`).

```
npm run dist      # baut dist/ neu (nach jeder Änderung)
```

Dann eine der zwei Arten:
- **Netlify Drop:** den Ordner `dist/` auf https://app.netlify.com/drop ziehen. Für ein Update dasselbe in den «Deploys» der bestehenden Site.
- **Über Git:** den Ordner V13 als Repository mit Netlify verbinden. `dist/` muss mit eingecheckt sein, Base directory leer bzw. der Ordner mit `netlify.toml`.

Was die Seite von aussen lädt (alles ohne Schlüssel, im Browser erlaubt): Schriften von Google Fonts, und nur im Kapitel «Zunge» die swisstopo-Dienste auf `api3.geo.admin.ch` (Suche, PLZ-Ort an der Spitze) und `wmts.geo.admin.ch` (Kacheln für einen eigenen Startort). Ohne Internet funktioniert alles ausser diesen beiden Dingen.

`dist/_headers` lässt Netlify `/assets/*` ein Jahr lang cachen. Ändert sich ein Bild in `assets/`, braucht es darum eine neue Adresse: Die Relief-Bilder hängen `?v=13` an (in `data/relief.json`, von `scripts/relief.py` geschrieben). Bei einer neuen Version die Zahl erhöhen.

## Was neu war in V10

- **Hero: unter dem Ticker durch auf eine Relief-Karte** (`js/hero-map.js`, `js/main.js`)
  - Beim Scrollen fliegt man unter dem Liveticker durch. Er wird gross (um die grosse Zahl) und zieht oben aus dem Bild.
  - Schon in den Wolken scheinen Umrisse, Seen und Gletscher der Karte durch. Die Wolkenbank ist dafür durchsichtig.
  - Die Karte zoomt **hinein** (vorher heraus). Sie ist eine Reliefschattierung von swisstopo, von oben gesehen, hell eingefärbt und auf die Landesgrenze zugeschnitten. Darüber liegen Grenze, Seen und die vier Gletscher als Outlines.
  - Steht die ganze Schweiz, schwenkt der Ausschnitt mit dem Claim oben links nach unten rechts auf die vier Gletscher.
- **Wahl ist Pflicht:** Ohne Gletscher keine Story. Story und Fuss sind versteckt, die Seite endet bei der Karte. Unten steht «Wähl einen Gletscher auf der Karte, um weiterzulesen». Wer trotzdem weiterscrollt, sieht die Punkte kurz anstupsen. Die Wahl über die Kopfzeile geht auch.
- **Loop:** Am Seitenende scheint die Hero-Szene durch, man fliegt durch die Wolken zurück. In der Wolkenbank springt die Seite unsichtbar in den Hero (gleiches Bild), die Wahl ist zurückgesetzt, man wählt neu.
- **Massstab:**
  - Der Würfel steht zuerst mittig und gleitet mit dem Menschen nach links.
  - Die Zeitachse mit «1 Min.» erscheint erst bei «1 Stunde».
  - Bundeshaus statt Olympiabecken: schräg gezeichnet wie der Würfel. Der Vergleich rechnet mit dem Gebäudevolumen von 120’000 m³ (BBL).
  - Neuer letzter Schritt: der Würfel eines Jahres neben dem Burj Khalifa (828 m).
- **Plus/Minus:**
  - Plus-Balken schwarz statt grün.
  - Die Info-Spalte springt nicht mehr. Die Bühne hat immer drei Spuren, Text und Info tauschen ihre Breite, das Diagramm behält seine Breite und gleitet nur. Es wird dabei nicht neu gezeichnet. Solange die Info offen ist, blendet der Schritttext aus.
- **Zunge:** Die Linien «der Personen vor dir» erscheinen erst, wenn die eigene Linie steht.
- **Kreis um den Zürich HB:** Abgedunkelt ist jetzt alles um den Kreis, der Kreis bleibt hell.
- **Lebenserwartung:** keine Zeile mehr über dem Diagramm.
- **Icons:** kein weisser Kreis mehr hinter den Persona-Icons (Kopfzeile, Schluss, Sticky-Icon). Über dem Fuss blendet das Sticky-Icon aus.
- **Übersicht:** Die Karte ist genau so hoch wie die Tabelle daneben und zeigt den ganzen Gletscher mit Rand, bei jeder Bildschirmbreite (Box 0.85- bis 2.1-mal so breit wie hoch).
  - Dafür gibt es breitere Kachelsätze: `python3 scripts/karten.py --uebersicht`.
  - Lücken der grauen Landeskarte werden mit der Reliefschattierung DHM25 gefüllt, in der Helligkeit angeglichen. Das sind leere Kacheln bei Brig und weisse Flächen im Ausland.
- **Kopfzeile:** Der Ticker überdeckt die Gletscher-Pillen nicht mehr. Passt er nicht, fällt zuerst «Seit du hier bist …», dann «Eis seit 2000» weg.
- **Massstab, Objekte:** Kein Vergleichsobjekt steht mehr halb durchsichtig da. Es ist ganz da und beschriftet, oder es fehlt. Die Reihe aus Würfel und Vergleichen steht mittig.
- **Admin:** neuer Regler «Hero-Karte: Stärke des Reliefs». «Karte: um den Kreis abdunkeln» statt «in der Mitte».

## V9, kurz

Ticker in den Wolken, Flug auf eine abstrakte Schweizer Karte, Massstab baut sich auf (Würfel, Mensch, Fahrzeuge, Zeitstufen), Info-Spalte neben dem Diagramm, Zitate am Sticky-Icon, simulierte Linien anderer Personen, Admin-Fenster (Shift+A oder `?admin`).

## Starten

```
npm install       # nur beim ersten Mal (für den Chat in api/, die Seite selbst braucht nichts)
npm run data      # rechnet data/<gletscher>.json aus ../V2/data/GLAMOS neu
npm start         # http://localhost:8000 (anderer Port: PORT=8010 npm start)
```

Karten, Umrisse, Orte, Wappen und Szenarien liegen schon im Ordner. Neu laden muss man sie nur, wenn sich etwas ändern soll:

```
npm run karten                  # Kacheln, SGI2016-Umrisse, Orte, Wappen (nur Python-Standardbibliothek + sips)
npm run schweiz                 # Hero-Karte: Landesgrenze, Seen ab 5 km², nächste Orte → data/schweiz.json
npm run relief                  # Hero-Karte: Reliefschattierung → assets/relief/, data/relief.json (braucht data/schweiz.json und sips)
python3 scripts/karten.py --uebersicht   # nur die Kacheln der vier Übersichtskarten neu (breit, Lücken mit Relief gefüllt)
python3 scripts/icons.py        # Persona-Icons aus V7/Icons → js/persona-icons.js (nach jeder Änderung an den SVGs)
python scripts/szenarien.py     # GloGEM-Szenarien, braucht h5py und numpy (z. B. venv mit Python 3.13)
```

npm run relief schreibt seit V13 auch das Detailbild `schweiz-detail.jpg`. Die Bergsilhouette der Massstab-Bühne: `python3 scripts/panorama.py` (Höhen aus den Terrain Tiles, AWS Open Data, etwa eine Minute).

Die Seite läuft offline, ausser Google Fonts und der Ortssuche im Kapitel «Zunge» (siehe «Auf Netlify»).

## Aufbau

1. **Hero** (`js/hero-map.js`, `js/main.js`, `js/ticker.js`)
   - Der Liveticker schwebt zwischen Canvas-Wolken (`makeCloud()` aus V7), vordere Wolken liegen über ihm.
   - Fortschritt `z` = linear über die ganze Hero-Höhe (420svh). Die Zeitachse steht als `TL` in `hero-map.js`:
     1. 0.02–0.26: unter dem Ticker durch (wächst um die Zahl, zieht oben hinaus).
     2. 0.10–0.55: Karte blendet ein (erst schwach, durch die Wolken) und zoomt hinein; Wolkenbank 0.16–0.60.
     3. 0.55–0.64: ganze Schweiz.
     4. 0.64–0.90: Schwenk auf die vier Gletscher, Claim ab 0.68; anklickbar ab 0.88.
   - **Karte:** Web Mercator (Zoom 10), damit Relief und Vektoren deckungsgleich sind.
     - Ebenen: weisse CH-Fläche (SVG), Reliefbild mit `mix-blend-mode: multiply`, darüber Seen, Grenze, Gletscher (SVG, `vector-effect: non-scaling-stroke`), Ortsnamen.
     - Kamera `{ s, ox, oy }`: Pro Bild ändern sich nur der `transform` des Bilds, das `transform`-Attribut zweier `<g>`, vier Ortsnamen und die Knöpfe. Das Relief wird nur verkleinert und bleibt scharf.
     - Jeder Gletscher wird um seinen Schwerpunkt auf eine Zielgrösse in der Fokus-Ansicht vergrössert (Aletsch 150 px, Clariden 84, Silvretta 76, Pizol 52, gestrichelt).
   - Hover oder Fokus auf einem Gletscher: ausgemalte Fläche und Persona-Karte. Klick: Die Kamera fliegt hinein, dann deckt der Nebel zu.
   - Touch: Der erste Tipp zeigt die Karte, der zweite öffnet die Geschichte.
   - **Pflichtwahl und Loop** (`main.js`): `body.is-choosing` versteckt Story, Fuss und Loop. Der Loop (`[data-loop]`) liefert in `heroScroll()` wieder z = 0.27 … 0.42; bei 0.42 springt die Seite an dieselbe Stelle im Hero und setzt die Wahl zurück.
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
   | Massstab (Figma) | `charts/scale.js`, `charts/scene.js` | Würfel mittig → Mensch (Würfel gleitet nach links) → Auto und Bus → Zeitstufen 1 Stunde bis 1 Jahr (Zeitachse erst jetzt) → Würfel eines Jahres neben dem Burj Khalifa. Objekte: Mensch, Auto, Bus, Haus, Wohnblock, Bundeshaus, Prime Tower, Grande Dixence. |
   | Plus und Minus | `charts/bars.js` | 1 Balken = 1 Jahr → Zoom-out mit drei Balken (oben Zuwachs schwarz, unten Verlust rot) → ganze Reihe → letztes Plus → Rekordjahr mit Saharastaub 2022 → «Weitere Highlights entdecken» mit Punkten. |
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
  - Farben der Hero-Karte: Schweiz Fläche und Umriss, Seen, Hintergrund; Stärke des Reliefs
- **Wirkung:** Alles läuft über CSS-Variablen aus `css/tokens.css` und wirkt sofort.
- **Speichern:** nur in diesem Browser (`localStorage['tales-v10-theme']`). `js/theme-boot.js` setzt die Werte vor dem ersten Bild.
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
- **Wasser-Vergleiche** (`WATER` in `js/config.js`, Ticker-Unterseite): Zürichsee 3.36 km³ plus Obersee 0.47 km³, Bodensee 48 km³, Badewanne 150 l, Olympiabecken 2’500 m³.
- **Massstab-Vergleiche** (`VOLUMES`, `REFERENCES` in `js/config.js`):
  - Bundeshaus (Parlamentsgebäude): Gebäudevolumen 120’000 m³ nach SIA 416 (BBL, Bautendokumentation 11/2008). Die Zeichnung ist schematisch; eine Kuppelhöhe liess sich nicht belegen, darum steht keine im Text.
  - Burj Khalifa: 828 m (CTBUH).
- **Relief** (`scripts/relief.py` → `assets/relief/`, `data/relief.json`):
  - swissALTI3D Reliefschattierung monodirektional (swisstopo WMTS, EPSG:3857, Zoom 10), 83 Kacheln.
  - Die PNG haben einen Alphakanal. Das Skript liest sie ohne Bibliothek und legt sie auf Weiss.
  - Flaches Land wird auf Grauwert 244 gehoben, damit die Karte hell bleibt. Ausserhalb der Landesgrenze ist alles weiss.
  - Ausgabe: grosses Bild etwa 3300 × 2130 px (1.8 MB), dazu eine kleine Variante fürs Handy.
  - V13: Detailbild um die vier Gletscher in Zoom 11 (4223 × 1805 px, 3.2 MB), gleiche Tonkurve. JPEG-Qualität 80.
- **Bergsilhouette** (`scripts/panorama.py` → `js/charts/panorama.js`): Sichtlinien vom Niederhorn (1963 m) über 80–148° Blickfeld, Höhen aus Terrain Tiles (Mapzen, AWS Open Data; bis 20 km Zoom 12, weiter weg Zoom 11), Erdkrümmung mit Refraktion 0.13. Vier Distanzbänder, das nächste (der eigene Grat) wird nicht gezeigt.
- **Ortssuche, Zunge** (im Browser, live): swisstopo SearchServer (`type=locations`). Bei Gemeinden nimmt die Seite den Siedlungspunkt statt der Flächenmitte. Der Ort an der Spitze kommt vom PLZ-Verzeichnis (`ch.swisstopo-vd.ortschaftenverzeichnis_plz`).

Satzvarianten aus den Daten, wie in V6:
- Pizol: kein einziges Plus, erloschen, statt Szenarien die gemessene Fläche
- Clariden: Zunge nur bis 1942
- Lebenserwartung: Text für «2100 noch X %» oder «um 20XX verschwunden»

## Deep Links

- `?g=aletsch` öffnet die Story.
- `?g=aletsch&punkt=bars-2022` öffnet zusätzlich die Info-Spalte. Die Ansichten heissen `bars`, `length` und `future`, zum Beispiel `future-ssp585`.
- `&lang=en` startet auf Englisch.

## Stil

#fff, Ink #2b2b2b, Akzent Blau #009BF4 (kleiner Text #0079C2), Inter (seit V13, vorher Inter Tight) und Instrument Serif, Laufweite überall normal. Dazu kommen:

- Ampel für Szenarien: grün #2f8f5b, orange #e08a1e, rot #e41613. An jeder Linie steht der Name, damit sie auch ohne Farbe lesbar ist.
- Massstab nach Figma: Zeit in Inter 700 riesig, Verlust in Instrument Serif in Akzentfarbe.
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
