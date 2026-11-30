# Gletscherli V4

Mischung aus V2 und V3:

- **Aus V2** kommen der Zähler im Schmelzwasser (Ziffern in Bricolage, Wellen, verzerrte Ziffern unter Wasser) und der Eiswürfel neben Mensch, Auto und Bus. Beides ist hier in die helle Palette übersetzt.
- **Aus V3** kommen die zwei Gletscher Aletsch («der Archivar») und Pizol («der Seismograf») mit ihren Daten, Stimmen und Hintergrundtexten, dazu die Palette «glacier», die Schriften und die Quadrate.

Neu ist der Aufbau als **Onepager mit einer Bühne**. Nach dem Zähler bleibt die Ansicht stehen: links der Text, in der Mitte ein Diagramm, rechts die Antwort. Beim Scrollen wechselt nur der Inhalt. Das Diagramm verwandelt sich animiert von Schritt zu Schritt: Aus Quadraten werden Balken, die Balken teilen sich in Winter und Sommer und werden danach zu Punkten auf der Summenkurve.

## Überarbeitung (30.11.2026)

- **Ruhiger Einstieg.** Zuerst sind nur der Zähler und «Nicht wegen dir» zu sehen. Beim Scrollen rückt der Zähler nach oben, die Notiz wird zu einem kleinen Banner; «Mehr dazu» öffnet sie ganz, mit Quelle und Sommerrate (`js/hero.js`).
- **Eine Wasserfläche.** Es gibt genau eine Fläche mit einer Wellenkante. Nach dem Laden steigt sie in 2.6 s auf die Zahlenmitte und bleibt dort, mit langsamen Wellen. Dieselbe Welle schneidet die Ziffern zu (darüber trocken, darunter blau). Die Fläche hängt an der Zahl und rückt beim Scrollen mit. Unter der Kante liegt ein Verlauf, der nach unten ausläuft. Der Pausenknopf hält nur die Wellen an. Bei «weniger Bewegung» steht das Wasser sofort still im Endzustand.
- **Zwei Wege.** Schritt 0 zeigt beide Gletscher mit Foto und einer Begrüssung. Ein Klick wählt, wer durch die Geschichte führt. Der Aletsch-Weg ist die bisherige Geschichte. Der Pizol-Weg ist neu und nutzt seine Messreihen: 15 Jahre Massenbilanz, Winter/Sommer, Summe, Schneegrenze, Zunge und Fläche 1961/2022. Der andere Gletscher kommt jeweils als Vergleich vor. Oben links lässt sich der Weg jederzeit wechseln (`js/story.js` `buildRoutes`, `js/stage.js` `setRoute`).
- **Aufgeräumte Bühne.**
  - Der Obertitel steht direkt über dem Titel, oben ausgerichtet.
  - Es gibt keine Trennlinien und keine Gitterlinien mehr, beim Winter/Sommer-Diagramm nur noch zwei Mittel.
  - Diagramm und Antwort liegen auf einer Fläche. Die Antwort ist eine Sprechblase, die aufs Diagramm zeigt, mit der Zeile «Du hast 2022 gewählt».
- **Feinschliff (UI-Liste):**
  - Mehr Abstand unter der Kapitelleiste; Text und Board beginnen auf derselben Oberkante.
  - Kein Kapitel-Obertitel mehr über den Schritt-Titeln.
  - Antwort-Box: oben der gewählte Wert als Chip, darunter der Gletscher mit einem Farbmarker. Der Text ist auf vier Zeilen begrenzt («Ganzer Text» klappt auf). «Warum?» ist in HTML gesetzt und gut lesbar. Unten eine ruhige Aktionszeile.
  - Bildwahl: Die Fotos bewegen sich nicht, sie blenden nur aus. Animiert wird die Seite, auf der man landet (wie Auto-Animate): Textzeilen gestaffelt von unten, das Board gleitet hoch, die Antwort kommt von rechts. Bei «weniger Bewegung» gibt es nur einen kurzen Fade.
  - Banner «Nicht wegen dir» ohne Punkt.
- **Fotos:**
  - `assets/photos/aletsch.jpg`: Meizhi Lang, Unsplash License (aus V3).
  - `assets/photos/pizol.jpg`: David Büsser, Wikimedia Commons, CC BY-SA 3.0, «Pizol2.JPG», Herbst 2006.

## Umgesetzte Punkte aus der ersten Besprechung

| Punkt | Umsetzung |
|---|---|
| Punkt wählen, der Gletscher antwortet | Jeder Wert in jedem Diagramm ist anklickbar (auch mit den Pfeiltasten und Enter). Der Gletscher antwortet sofort aus seinen Messdaten (`js/answers.js`, ohne KI). Die Antwort erscheint getippt in der Spalte rechts, auf dem Handy als Blatt von unten. |
| Das Warum zeigen | Zu jedem Jahr gibt es «Warum?» als Wasserfall: Durchschnittsjahr, dann die Abweichung im Winter, dann die Abweichung im Sommer, das ergibt genau das gemessene Jahr. Daraus folgt ein Satz wie «Vor allem fehlte Schnee». Auffällige Jahre (mehr als 1.8 Standardabweichungen) haben im Balkendiagramm einen Punkt. Die Schritte zu 1921, 2022 und 2009 öffnen das Warum automatisch. |
| Visuell zentral, ganzer Onepager | Es gibt eine Bühne mit dem Diagramm in der Mitte und eine Kapitelleiste mit Fortschritt. Mit «Zurück» und «Weiter» oder durch Scrollen kommt man zum nächsten Schritt. |
| Der Zähler läuft nicht wegen dir | Im Hero steht der Kasten «Nicht wegen dir. … Er misst Zeit, nicht Schuld.». Der Mini-Zähler heisst «Während du liest» statt «Seit du hier bist», mit dem Zusatz «läuft auch ohne dich». Der Chat-Prompt sagt dasselbe. |
| Fragen zu Diagrammen mit KI | Jedes Diagramm hat «?» bzw. «Wie lese ich dieses Diagramm?». Dort gibt es eine Lesehilfe und Fragen mit einer Kurzantwort, die sofort ohne KI erscheint. «Das Team fragen» schickt die Frage an drei Stimmen: den neuen **Erklärer** (erklärt Diagramme und Methoden) sowie Aletsch und Pizol. Die drei antworten nebeneinander. Der Server weiss dabei, welches Diagramm man gerade sieht. |
| Mehr Interaktion mit der Geschichte | Es gibt eine Aufgabe («Finde das letzte hohle Quadrat»). Bei «Zeichne weiter» zeichnet man die Summenkurve ab 1980 selbst, danach wird aufgelöst und der Aletsch kommentiert die Schätzung. Die Schneegrenze lässt sich Jahr für Jahr abspielen, mit Regler. Den Pizol kann man vergrössern, und die Szenarien sind wählbar. |
| Diagramme verständlicher und animiert | Statt nur Farbklassen gibt es Achsen in Meter Wasser («−1 m heisst …»), direkte Beschriftungen an den wichtigen Jahren und Mittelwertlinien. Die Schneegrenze wird an einem Bergprofil gezeigt. Alle Übergänge sind animiert; bei «weniger Bewegung» im System stehen sie still. |

## Starten

```
cd V4
npm install
cp .env.example .env      # API-Schlüssel eintragen (nur für den Chat nötig)
npm start                 # http://localhost:8000
```

Ohne Schlüssel läuft alles ausser dem KI-Gespräch: Zähler, Diagramme, Antworten beim Klick, Warum, Lesehilfe und Kurzantworten. Das Gespräch zeigt dann einen Hinweis.

## Aufbau

```
index.html            Hero (Zähler, Würfel, «Nicht wegen dir»), Bühne, Abspann, Dialoge
css/tokens.css        Palette glacier (V3), Wasser- und Eistöne (V2 hell), Schriften
css/style.css         Layout: Bühne mit drei Spalten / zwei Spalten / Handy
js/main.js            verbindet alles: Antworten, Quiz, Zeichnen, Hintergrund, Tabelle
js/ticker.js          Zähler (Zahl trocken und nass übereinander; die Wasserlinie setzt hero.js)
js/hero.js            Einstieg: die eine Wasserfläche, Zähler rückt nach oben, Notiz → Banner
js/cube.js            Eiswürfel im Massstab (aus V2)
js/story.js           Schritt 0 und die zwei Wege (Aletsch 15, Pizol 10 Schritte), Lesehilfe und Fragen pro Diagramm
js/chart.js           das zentrale Diagramm mit allen Ansichten und Übergängen
js/answers.js         «Der Gletscher antwortet» und «Warum?» aus den Messdaten
js/panel.js           Antwortspalte: Leerlauf, Antwort, Lesehilfe
js/stage.js           festgehaltene Bühne, Scroll → Schritt, Kapitelleiste, Wegwahl
js/chat.js            KI-Gespräch als Seitenleiste (Aletsch, Pizol, Erklärer, alle drei)
js/tween.js           kleine Animationsmaschine (nur aktiv, solange sich etwas bewegt)
js/i18n.js, js/en.js  Deutsch / Englisch; js/hintergrund_en.js englische Hintergründe (aus V3)
api/chat.js           Serverfunktion (aus V3): Stimme, Datenpunkt, Diagramm, Team-Modus
api/prompt.js         System Prompt, Datenpunkte und Diagramm-Beschreibungen (serverseitig)
prompts/              basis.md (drei Stimmen), persona_aletsch/pizol/erklaerer.md, sprache_en.md
data/                 Kopie der V3-Daten (aus den GLAMOS CSVs gerechnet)
```

## Daten

Die Dateien in `data/` sind eine Kopie aus V3. Neu rechnen:

```
npm run data              # führt V3 scripts/analyse.py aus und kopiert die JSON-Dateien hierher
```

Zahlen im Text der Schritte, die sich aus den Daten ableiten lassen (z. B. «Hälfte des Verlusts erreicht 1999», «11 von 15 Jahren»), werden in `js/story.js` aus den Daten gebaut. Ein paar Ereignistexte (1921, 2022, 2009) nennen Werte direkt; sie stimmen mit GLAMOS Release 2025 überein. Fremde Zahlen (Zähler, Szenarien) stehen mit Quelle in `js/config.js` bzw. `data/extern.json`.

## Offen

- Chat mit echtem Schlüssel testen, besonders den Erklärer und den Team-Modus.
- Namen im Abspann.
- Die Einträge mit Status «prüfen» in `data/extern.json` (aus V3).
