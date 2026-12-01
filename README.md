# Gletscherli V6

V6 setzt das Style Sheet «Berg Hero nach Tres Mares» (Notion) um und erzählt pro Besuch nur **einen** Gletscher.

- **Hero mit Bergen.** Die Kulissen sind in three.js aus Rauschen gerechnet (nach der «Berg Hero Studie»). Es gibt Wolken, Nebelbank, Maus-Parallax, Scroll-Zoom und Wolken, die man wegbläst.
  - Die Hauptkette hat vier Gipfel, je einen pro Gletscher, von West nach Ost: Aletsch, Clariden, Pizol, Silvretta.
  - Die Gipfelhöhe folgt dem höchsten Punkt des Gletschers (GLAMOS).
  - Über jedem Gipfel steht ein Schild mit dem Verlust seit Messbeginn.
  - Ein Klick fliegt zum Gipfel, Nebel deckt zu, danach erscheint die Story des Gletschers.
- **Story wie V2.** Jedes Kapitel hat eine stehende Bühne: links ein Titel und ein, zwei Sätze, rechts ein schlichtes Diagramm, das sich beim Scrollen selbst aufbaut.
- **Eigene Prognose wie V4.** Die Linie wird mit der Maus, dem Finger oder einem Regler bis heute weitergezogen.
- **Details wie V5.** Ein Klick auf einen Punkt öffnet das Panel von rechts (auf dem Handy von unten).

V2 bis V5 bleiben unverändert.

## Starten

```
npm install       # nur beim ersten Mal (three.js liegt zusätzlich fertig in js/vendor)
npm run data      # rechnet data/*.json aus ../V2/data/GLAMOS neu
npm start         # http://localhost:8000 (anderer Port: PORT=8006 npm start)
```

Die Seite braucht den Server, weil sie die JSON-Dateien per fetch lädt.

## Aufbau der Seite

1. **Hero** (`js/hero.js`). Der Startwert ist fest, darum sieht jeder Besuch dieselben Berge. Gerendert wird nur, solange der Hero sichtbar ist. Bei «weniger Bewegung» steht das Bild still. Ohne WebGL erscheinen die vier Gletscher als Liste unter dem Text.
   - Alle drei Ketten werden beim Laden einmal auf der Grafikkarte gerechnet (Shader `BAKE_FS`, «gebacken»), so breit, wie sie auf dem Bildschirm erscheinen (Hauptkette bis 4096 px). Das geschieht in Streifen über mehrere Bilder, die Seite bleibt bedienbar. Danach kostet jedes Bild nur noch Texturzugriffe.
   - Fels: Rippen und Rinnen in der Falllinie vom Grat nach unten, dazu kleinere, gebrochene Rippen und schräge Felsbänder als Stufen. Licht von links oben auf die Normale, Rinnen dunkler. Schnee liegt oben, auf Stufen und in hohen Rinnen.
   - Hintere Ketten: spitze Gipfel, gröbere Formen und Luftperspektive. Nur der Grat ist klar, nach unten verschwinden sie im Dunst. Sie bleiben tiefer als die vier Gletschergipfel.
   - Im Hochformat ist nur ein Teil der Kulisse sichtbar, darum wird der Fels dort feiner gerechnet.
   - Die Wolken haben doppelte Auflösung und Quellränder. Kein Bällchen ragt über den Texturrand, sonst entstünde eine gerade Kante.
2. **Kopf der Story.** Er zeigt den Namen, zwei Sätze und das Zahlenraster nach Tres Mares (2 Spalten, rechte versetzt, rote Serif-Zahlen).
3. **Kapitel** (`js/story.js`, `js/charts/`):

   | Kapitel | Diagramm | baut sich auf durch |
   |---|---|---|
   | Ein Jahr im Massstab | Eiswürfel neben Mensch, Auto, Bus, Haus, Wohnblock, Fussballfeld, Prime Tower, Grande Dixence (aus V2) | Zeit läuft logarithmisch von 1 Sekunde bis 1 Jahr; zuletzt das schlimmste Messjahr. Zeit, Massstab und Boden gleiten weich nach (kein Springen beim Mausrad), Objekte blenden nach Grösse ein |
   | Hundert Jahre Buchhaltung | Summenkurve in Meter Wasser | Linie wächst bis zum Stichjahr |
   | Und jetzt du | dieselbe Kurve, leere Zone ab Stichjahr | Zeichnen (überall im Diagramm ansetzbar, die Punkte sind solange weg) oder Regler; Auflösen beim Loslassen, per Knopf oder beim Weiterscrollen |
   | Die zweite Hälfte, Seit 2000 | dieselbe Kurve, ganz | Text aus den Daten |
   | Das letzte Plus | Jahresbalken | Balken wachsen von links nach rechts, dann Klammer über die Minus-Serie, dann Rekordjahr in Rot |
   | Die Zunge | Länge in km (nur wenn bis 2000 oder später gemessen, also nicht beim Clariden) | Linie wächst; Vergleich in Prime Towern |
   | Was bleibt | Aletsch: 100 Quadrate, Szenarien Jouvet & Huss (2019); die anderen: gemessene Fläche | Quadrate verblassen pro Szenario bzw. Linie wächst |

4. **Punkte und Panel.** Die Punkte stammen aus `data/<slug>.json → hotspots.cum | bars | length | future` und werden nach den Regeln von V5 gewählt. Sie erscheinen erst, wenn die Linie sie erreicht hat. Der Inhalt des Panels kommt aus `js/answers.js` (V5), ohne KI.
5. **Live-Ticker** (`js/ticker.js`). Im Hero steht er als kleine Karte unten rechts. In der Story und auf dem Handy dockt er als eine Zeile in die Kopfzeile, damit er keine Diagramme verdeckt.
   - Er zeigt den Eisverlust aller Schweizer Gletscher seit 2000, hochgerechnet bis jetzt (Zahlen und Quellen aus V5, `TICKER` in `js/config.js`).
   - Dazu «Seit du hier bist»: vor der Wahl für die ganze Schweiz, danach für den gewählten Gletscher (Mittel seiner letzten zehn Messjahre).
   - Ein Klick klappt auf, wie gerechnet ist. Das ist eine Hochrechnung, keine Messung, und so steht es dort.

Der Chat aus V5 ist in V6 weggelassen, um den Fokus zu halten. `api/` und `prompts/` liegen noch im Ordner, werden aber von der Seite nicht benutzt.

## Daten

`scripts/analyse.py` ist der Rechner aus V5. V6 ergänzt pro Gletscher das Feld `v6`:

- `scale`: letztes Messjahr, Eisvolumen dieses Jahres (Wasserschicht × Fläche ÷ 0.85), schlimmstes Jahr, Rate in m³/s der letzten 10 Messjahre
- `prognose`: das Stichjahr ist das Ende der «Pause», wenn danach noch mindestens 15 Jahre folgen, sonst die Mitte der Reihe. Aletsch und Silvretta 1985, Clariden 1976, Pizol 2014.
- `hero`: höchster Punkt (`h_max_m`)

Fremde Zahlen stehen mit Quelle in `js/config.js`:
- Objektmasse und Volumen aus V2
- Grande Dixence
- Eisdichte 850 kg/m³ (Huss 2013)
- Szenarien Jouvet & Huss (2019)
- Live-Ticker: GLAMOS 2025 und 2026 (AFP, Südostschweiz, Uni Freiburg)

Alle Texte rechnen ihre Zahlen zur Laufzeit aus den Daten. Sätze, die nicht für jeden Gletscher stimmen, haben Varianten, zum Beispiel:
- «Kein einziges Plus» beim Pizol
- «Bis 1973 wuchs er noch» bei der Pizol-Fläche
- «Bis 1976 hatte er unter dem Strich nichts verloren» beim Clariden

## Deep Links

- `?g=aletsch` öffnet direkt die Story, ohne Hero.
- `?g=aletsch&punkt=cum-2022` öffnet zusätzlich das Panel. Die Ansichten heissen `cum`, `bars`, `length` und `future`.
- `&lang=en` startet auf Englisch.

## Stil

| Rolle | Wert |
|---|---|
| Fläche, Text, Linien | #fff, #2b2b2b, #e5e5e5 |
| Akzent | #e41613, nur für grosse Zahlen, aktive Punkte und deine Prognose |
| Eisblau | nur für Flächen in Diagrammen und Bergen |
| Schriften | Inter Tight (Text), Instrument Serif (grosse Zahlen) |
| Bewegung | `cubic-bezier(.16,1,.3,1)`, Wörter gleiten aus einer Maske, Karten 40 px nach oben, Intro-Nebel 3 s |

three.js r171 liegt lokal in `js/vendor` (MIT-Lizenz in `three-LICENSE`), damit die Seite auch offline an der Präsentation läuft. GSAP und Lenis werden nicht verwendet; das hält die CPU-Last tief.
