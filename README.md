# Gletscher V2: Scrollytelling

Eine vertikal scrollende Seite über den Verlust der Schweizer Gletscher, gebaut nach dem Dokument «Gletscher Scrollytelling: Konzept und Umsetzungsplan» und mit dem Hallmark-Skill überarbeitet (Aufbau und Schriften aus dem Theme «Spore», Farben auf Wunsch kalt statt warm).

Kapitel: Ticker im Schmelzwasser · Massstab (Würfel neben Mensch, Auto, Bus, Haus, Wohnblock, Fussballfeld, Prime Tower, Grande Dixence) · Kurve seit 1914 · Jedes Jahr ein Balken · Der Winter ist nicht schuld · Die Schneegrenze klettert · Die Zunge zieht sich zurück · Vier Gletscher · Gespräch · Abspann.

## Starten

```
cd V2
npm install
cp .env.example .env      # API Schlüssel eintragen (nur für den Chat nötig)
npm start
```

Dann http://localhost:8000 öffnen. Ohne Schlüssel läuft alles ausser dem Chat; der Chat zeigt dann einen Hinweis.

`python -m http.server` reicht für Kapitel 1 bis 4, aber nicht für den Chat, weil der Chat den kleinen Server in `server.js` braucht.

## Sprachen

Deutsch (Standard) und Englisch, umschaltbar mit dem Knopf DE / EN oben rechts, ohne Neuladen. Die Wahl bleibt im Browser gespeichert; `?lang=en` am Ende der Adresse öffnet die Seite direkt auf Englisch.

Neue oder geänderte Texte immer in beiden Sprachen pflegen: feste Texte stehen auf Deutsch in `index.html` (mit `data-i18n`) und auf Englisch in `js/en.js`; Texte aus Scripts stehen dort als `L('Deutsch', 'English')`. Der Chat antwortet in der gewählten Sprache.

## Daten

Die Seite liest nur JSON Dateien, die ein Skript aus den GLAMOS CSVs erzeugt:

```
npm run data              # = python3 scripts/build_data.py
```

| Datei | Inhalt | Verwendet in |
| --- | --- | --- |
| `data/GLAMOS/*.csv` | Originaldateien GLAMOS (Release 2025), kopiert aus V1 | Skript |
| `data/curve.json` | Mittlere kumulierte Massenbilanz von Aletsch, Clariden, Silvretta (die drei Reihen seit 1914) | Kapitel 3 |
| `data/glaciers/<slug>.json` | Faktenblatt pro Gletscher: Massenbilanz (inkl. Schneegrenze, Schneeanteil, Höhen), Länge, Volumen, Fläche, Eckwerte | Vier Gletscher, Chat |
| `data/story.json` | Abgeleitete Fakten: Plusjahre pro Jahrzehnt, Winter- und Sommerbilanz früher/heute, Schneegrenze, Gries-Sommer ohne Schnee, Aletsch-Zunge | Kapitel 4 bis 7 |

Zahlen, die **nicht** aus GLAMOS kommen (Ticker: 32.5 km³ seit 2000, 79 m³/s, Sommerrate 277 m³/s), stehen mit Quelle in `js/config.js`. Wenn der GLAMOS Bericht 2026 erscheint, dort abgleichen. Dort stehen auch die Volumen der Vergleichsobjekte in Kapitel 2 (Bus, Haus und Wohnblock sind grob gerechnet; Staumauer und Stausee Grande Dixence mit Quelle).

## Aufbau

```
index.html          alle sechs Kapitel, Chat-Dialog
css/tokens.css      Farben (kalt), Schrift, Abstände (Hallmark-Scaffold) + Eis- und Wassertöne
css/base.css        Grundregeln aus dem Hallmark-Scaffold (nicht von Hand ändern)
css/style.css       Seite; die ersten Zeilen sind der Hallmark-Stempel mit allen Entscheiden
js/config.js        Ticker-Zahlen mit Quellen, Referenzobjekte, Gletscherauswahl
js/main.js          Einstieg: lädt Daten, startet die Kapitel
js/i18n.js          Sprachumschalter Deutsch / Englisch
js/en.js            englische Fassung der festen Texte aus index.html
js/ticker.js        Kapitel 1: Zähler, Wassereffekt, «seit du hier bist»
js/scene.js         Grössenvergleich: Eiswürfel neben Objekten, einmal in Metern gezeichnet (Kante = ∛Volumen)
js/scale.js         Kapitel 2: Zeit von 1 Sekunde bis 1 Jahr, per Scroll
js/curve.js         Kapitel 3: Kurve, die beim Scrollen gezeichnet wird; Texte aus den Daten berechnet
js/story.js         Balken pro Jahr, Winter/Sommer, Schneegrenze, Aletsch-Zunge (alles aus story.json)
js/four.js          Vier Gletscher (gleiche Achsen) und die Liste zum Chat
js/chat.js          Chat im Browser: Streaming, Einstiegsfragen, Mini-Charts, Mini-Ticker pro Gletscher
js/util.js          Zahlenformat (de-CH / en-GB), SVG-Helfer, Scroll-Fortschritt
api/chat.js         Serverfunktion: prüft die Anfrage, ruft Claude auf, streamt die Antwort
api/personas.js     System Prompts der vier Gletscher (Rolle, Ton, Regeln, Faktenblatt)
server.js           lokaler Server: statische Dateien + /api/chat
scripts/build_data.py   GLAMOS CSV → JSON
vercel.json         Deployment: api/chat.js als Serverless Funktion
```

Rechenleistung: Der Ticker zählt 10× pro Sekunde (nicht 60×), die Wellen laufen mit 20 Bildern pro Sekunde, die Verzerrung unter Wasser ist ein fester (nicht animierter) SVG-Filter, ausserhalb des Bildschirms und mit dem Pause-Knopf unten rechts steht alles still. Gemessen in Chrome ohne Fenster, 1440 × 900, im Hero: rund 23 % eines CPU-Kerns mit Wellen, rund 13 % angehalten.

Scroll-Mechanik: Jedes Kapitel ist mehrere Bildschirme hoch, die Bühne darin ist `position: sticky`. `onScrollProgress()` in `util.js` liefert pro Kapitel einen Wert von 0 bis 1. Keine externe Animationsbibliothek; GSAP ScrollTrigger kann später dazukommen, falls nötig.

## Chat

- Modell: `claude-opus-5-5`, Aufwand `low`, Antworten gestreamt. Anderes Modell über `CHAT_MODEL` in `.env`, z. B. `claude-haiku-5-5` (deutlich günstiger, Qualität vorher testen).
- System Prompt und Faktenblatt sind pro Gletscher gleich und werden gecacht.
- Regeln im Prompt: Zahlen nur aus dem Faktenblatt und mit Jahr, «Das weiss ich nicht, das wurde bei mir nicht gemessen», keine Prognosen, freundlich zurück zum Thema, keine Witze über den Verlust.
- Der Gletscher kann `[[kurve 1990-2025]]` schreiben; der Browser zeichnet daraus ein Mini-Chart aus den echten Daten.
- Schutz: 12 Fragen pro Gletscher und Besuch (Browser), 40 Anfragen pro IP und Stunde (Server), Fragen höchstens 600 Zeichen.
- Lehnt das Modell eine Frage aus Sicherheitsgründen ab, übernimmt serverseitig ein Ersatzmodell (`fallbacks: "default"`).

## Deployment (Vercel)

Ordner `V2` als Projekt importieren, `ANTHROPIC_API_KEY` als Environment Variable setzen. `api/chat.js` wird automatisch zur Funktion, alles andere ist statisch.

## Abweichungen vom Konzept (aus den Daten)

- **Rekordjahre:** Im Mittel der drei langen Reihen sind es 2022, 1947, 1921 und 2023, nicht 2003. 2026 ist noch nicht im GLAMOS Release 2025.
- **Clariden «ununterbrochen seit 1914»:** Im Datensatz fehlen bei Clariden zwei Jahre (109 von 111). Der Prompt sagt darum «eine der längsten Messreihen der Welt».
- **Griessfirn:** Massenbilanz nur 1948 bis 1985; Fläche und Volumen bis 2022, Länge bis 2024. «Verschwunden 2026» stammt aus blue News und ist so gekennzeichnet.
- **Clariden Länge:** Die Längenreihe endet 1942. Die Karte zeigt darum den Zeitraum (1893–1942).
- **Restlebenszeit:** Im Datensatz gibt es keine Prognose, darum fehlt diese Achse im Vergleich und der Chat nennt keine Jahreszahl für das Ende.
- **Fläche statt Umriss:** GLAMOS liefert keine Umrisse. Kapitel 4 zeigt die Fläche als Quadrat, erste Messung gestrichelt, heute gefüllt.

- **Schneegrenze und Jahreszeiten:** Nur Aletsch und Clariden haben Winter- und Sommerbilanzen seit 1915; die Vergleiche nutzen 1915 bis 1944 gegen 1996 bis 2025.

## Noch offen

- Eigene Fotos der vier Gletscher (die Hallmark-Bibliothek hat keine Schweizer Gletscher). Ein Foto pro Karte oder ein grosses beim Aletsch würde die Seite stark machen.

- Belegte Zahl zu Wasserkraft / Strom für den Abspann (`TODO Daten` in `index.html`).
- Teamnamen im Abspann.
- Test mit 30 Standardfragen pro Gletscher, sobald ein API Schlüssel da ist.
- Frage an die Glaziologin zur gleichmässigen Rate (Konzept).
