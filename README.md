# Gletscherli V5

V5 verbindet die zwei bisherigen Versionen:

- **Hauptstory aus V2.** Man scrollt durch die Geschichte eines Gletschers: pro Abschnitt eine Headline und zwei bis drei Sätze. Daneben steht ein Diagramm, das beim Scrollen stehen bleibt und sich zum Text verändert.
- **Detailebene aus V4.** Jedes Diagramm hat etwa vier nummerierte Punkte. Ein Klick darauf (oder auf einen unterstrichenen Fakt im Text) öffnet ein Panel von rechts, auf dem Handy als Blatt von unten. Es zeigt den Gletscher in der Ich-Form, Kennzahlen und «Warum?» mit Balken.
- **Design aus V4.** Palette, Schriften, weisse Panels, Knöpfe, Kopf mit Live-Zähler, DE/EN, «Fragen KI».

V2 und V4 bleiben unverändert in ihren Ordnern.

## Aufbau der Seite

1. **Zähler.** Der Einstieg aus V4: genau eine Wasserfläche, die einmal aufsteigt und auf Höhe des Zählers sanft wellt. Darunter erscheint der Banner «Nicht wegen dir.», ohne Punkt.
2. **Vier Gletscher.** Vier gleich grosse Bilder im weissen Panel, je mit Name und Charakter-Zeile:
   - Aletsch, der Archivar
   - Silvretta, der Wetterfrosch
   - Clariden, der Zähe
   - Pizol, der Seismograf

   Ein Klick zoomt in etwa einer Sekunde ins Bild, die anderen Bilder blenden aus, danach blendet die Seite in die Story über. Bei «weniger Bewegung» gibt es nur einen kurzen Fade.
3. **Story.** Oben steht eine Leiste, über die man jederzeit den Gletscher wechseln kann. Daneben zeigen die Kapitel den Fortschritt. Über den Headlines steht keine Kapitelzeile. Die Kapitel:

   | Kapitel | Inhalt |
   |---|---|
   | Vier Gletscher | Flächen im Massstab |
   | Ein Quadrat pro Jahr | Raster |
   | Wie viel | Balken mit Rekord-Treppe |
   | Das Warum | Winter/Sommer |
   | Alles zusammen | Summenkurve |
   | Kein Oben mehr | Schneegrenze vor dem Höhenbereich |
   | Die Zunge | Länge |
   | Gleiche Sommer | Vergleich mit einem zweiten Gletscher |
   | Was bleibt | Aletsch: Modell-Szenarien; die anderen: gemessene Fläche |

4. **Detail-Panel.** Es zeigt das gewählte Jahr als eigenes Label, die Überschrift und den Gletscher mit einem Farbmarker. Darunter stehen Text, Kennzahlen, «Warum?» und die Links:
   - «Hintergrund lesen» (nur wo es einen Text aus V3 gibt)
   - «Mehr fragen» (KI)
   - «Wie lese ich dieses Diagramm?»

   Im Panel blättert man mit den Pfeilen (auch ← →) durch die Punkte des Diagramms. Man schliesst es mit X, ESC oder einem Klick daneben. Danach steht man an derselben Scrollposition, und der Fokus ist wieder auf dem Punkt. Solange das Panel offen ist, scrollt die Story nicht.

## Deep Links

- `?g=aletsch` öffnet die Story des Aletsch.
- `?g=aletsch&punkt=bars-2022` öffnet zusätzlich das Panel zu diesem Punkt.

`punkt` ist `<ansicht>-<id>`. Erlaubt ist auch nur die ID, z. B. `punkt=2022`: Dann gilt der erste Punkt mit dieser ID in der Reihenfolge der Kapitel. Mit `&lang=en` startet die Seite auf Englisch.

Die Ansichten heissen `areas`, `grid`, `bars`, `split`, `cum`, `snow`, `length`, `compare` und `future`.

## Daten

`scripts/analyse.py` liest die GLAMOS-CSVs aus `../V2/data/GLAMOS`, rechnet alle Kennwerte und wählt die Hotspots nach festen Regeln:

| Diagramm | Hotspots |
|---|---|
| Raster | Messbeginn, bestes Jahr, letztes Plus (oder letztes Messjahr), grösster Verlust |
| Balken | die letzten Rekorde, der Hitzesommer 2003, sonst die grössten Verluste |
| Winter/Sommer | wenigster Schnee, mildester Sommer, meister Schnee, meiste Schmelze |
| Summe | Ende der besten Zwölfjahresphase («Pause»), Hälfte des Verlusts, grösster Schritt, Stand heute |
| Schneegrenze | tiefste, zweithöchste, höchste; Jahr über dem höchsten Punkt (oder Vergleich mit dem Pizol) |
| Länge | erste Messung, grösster Rückzug, Vorstoss, letzte Messung |
| Gleiche Sommer | Jahr, in dem der Gletscher viel besser bzw. viel schlechter wegkam; letztes Plus; gemeinsamer Rekord |
| Was bleibt | erste Vermessung, um 2000, schnellster Schwund, letzte Vermessung (Aletsch: vier Szenarien) |

Kommt ein Jahr in einem Diagramm doppelt vor, rückt der nächste Kandidat nach.

```
npm run data      # = python3 scripts/analyse.py, schreibt data/*.json
```

Die Texte rechnen ihre Zahlen zur Laufzeit aus diesen Dateien (`js/story.js`, `js/answers.js`). Fremde Zahlen stehen mit Quelle in `js/config.js` und `data/extern.json`. Das sind die Hochrechnung des Zählers und die Szenarien des Aletsch (Jouvet & Huss 2019); deren Werte stehen strukturiert unter `aletsch_szenarien.werte`.

**Lücken.** Beim Claridenfirn fehlen 1994 und 1995. Im Raster erscheinen sie als gestrichelte Quadrate, in der Summenkurve als gestrichelter Abschnitt. Die Summe zählt nur gemessene Jahre, und das steht an jeder Stelle dabei. Seine Zunge wurde nur von 1893 bis 1942 gemessen.

**Charakter-Zeilen aus den Daten.**
- **Clariden, der Zähe:** 50 Plusjahre, mehr als jeder andere der vier, das letzte 2013. Bis 1990 lag er über seinem Stand von 1914.
- **Silvretta, der Wetterfrosch:** die grösste Spanne zwischen bestem und schlimmstem Jahr und der grösste Einjahresverlust aller vier (2022).

## Farben

| Gletscher | Farbe |
|---|---|
| Aletsch | #1A47AA |
| Silvretta | #008A70 |
| Clariden | #E04BA6 |
| Pizol | #ED5217 |

Jeder Gletscher hat dazu eine Rampe in sechs Stufen. Der dataviz-Validator ist für alle Paare auf #F4F6F9 und #FFFFFF bestanden.

## Fotos

- Aletsch: Meizhi Lang, Unsplash License (aus V3).
- Silvretta: 32-Fuß-Freak, Wikimedia Commons, CC BY-SA 4.0, «Silvrettagletscher.jpg», Juli 2020.
- Clariden: Capricorn4049, Wikimedia Commons, CC BY-SA 4.0, «Claridenfirn as seen from Gemsfairenstock.jpg», September 2018.
- Pizol: David Büsser, Wikimedia Commons, CC BY-SA 3.0, «Pizol2.JPG», Herbst 2006.

## Starten

```
cd V5
npm install
cp .env.example .env      # API-Schlüssel eintragen (nur für den Chat nötig)
npm start                 # http://localhost:8000
```

Ohne Schlüssel läuft alles ausser dem KI-Gespräch.

## Dateien

```
index.html            Zähler, vier Gletscher, Story (Leiste, Abschnitte, Diagramm), Panel, Dialoge
css/tokens.css        Palette (V4 + Silvretta, Clariden), Schriften (Basis: Montserrat), Abstände
css/style.css         V4-Teile (Grundlagen, Kopf, Zähler, Chat, Blätter) + V5 (Bildwahl, Scrollytelling, Hotspots, Panel)
js/main.js            verbindet alles: Bildwahl mit Zoom, Deep Links, Panel, Chat, Tabelle
js/scrolly.js         Abschnitte, aktiver Abschnitt beim Scrollen, Kapitel-Leiste, Gletscherwechsel
js/story.js           Kapitel und Abschnitte pro Gletscher (Texte DE/EN, Zahlen aus den Daten)
js/chart.js           das Diagramm mit allen Ansichten und den Hotspot-Knöpfen
js/answers.js         Inhalt des Panels pro Hotspot-Art; Lesehilfe pro Diagramm
js/detail.js          das Panel: öffnen, blättern, schliessen, Scroll-Sperre, Fokus
js/data.js            Daten laden, Farben, Namen, Charakter-Zeilen
js/hero.js, ticker.js, cube.js, tween.js, i18n.js, util.js, config.js   aus V4
js/chat.js            KI-Gespräch: vier Gletscher, Erklärer, Team (Gletscher, Vergleich, Erklärer)
api/                  Server für den Chat; Diagramm-Beschreibungen werden aus den Daten gebaut
prompts/              basis.md (fünf Stimmen), persona_*.md (neu: silvretta, clariden)
scripts/analyse.py    GLAMOS → data/*.json, Hotspots nach festen Regeln
```

## Offen

- Chat mit echtem Schlüssel testen (Silvretta, Clariden und Team sind neu).
- Namen im Abspann.
- Die Einträge mit Status «prüfen» in `data/extern.json` (aus V3).
