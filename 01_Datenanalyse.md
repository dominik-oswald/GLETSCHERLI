# 1 · Datenanalyse: Welche zwei Gletscher, welche Auffälligkeiten

Alle Zahlen in diesem Dokument stammen aus den GLAMOS Dateien (Release 2025) und werden von `scripts/analyse.py` berechnet. Wer ein Ergebnis prüfen will, findet es in `data/*.json`. Angaben aus anderen Quellen stehen getrennt in `data/extern.json` und sind hier mit **[extern]** markiert.

**Lesehilfe**
- *Jahr* = hydrologisches Jahr, benannt nach seinem Ende: «2022» heisst 1. Oktober 2021 bis 30. September 2022.
- *Massenbilanz* in Millimeter Wasseräquivalent (mm w.e.) pro Quadratmeter. −1’000 mm heisst: Im Mittel über den ganzen Gletscher ist eine Wasserschicht von 1 m verschwunden, als Eis rund 1.1 m Dicke (Eisdichte 900 kg/m³).
- *Schneegrenze* (ELA) = Höhe, oberhalb der am Ende des Sommers noch Schnee vom letzten Winter liegt. *Nährgebiet* (AAR) = Anteil der Gletscherfläche oberhalb dieser Grenze. Ein Gletscher mit 0 % Nährgebiet hat am Ende des Sommers keinen Altschnee mehr und baut nirgends neues Eis auf.

---

## 1.1 Kandidaten

Die Story braucht zwei Gletscher, die sich stark unterscheiden und **über dieselben Jahre** gemessen wurden. Geprüft wurden alle 44 Gletscher mit Massenbilanz. Hier die mit mindestens 15 Messjahren (vollständige Liste in `data/kandidaten.json`):

| Gletscher | Fläche km² | Massenbilanz | Jahre / Lücken | Länge (Beob.) | Vorstösse | Flächenänderung | Ø Bilanz ab 2015 |
|---|---:|---|---:|---|---:|---|---:|
| Grosser Aletsch | 75.79 | 1915–2025 | 111 / 0 | 1870–2024 (133) | **1** | −18 % (1927–2023) | −1’496 |
| Silvretta | 2.44 | 1915–2025 | 111 / 0 | 1957–2024 (64) | 7 | −35 % (1938–2024) | −1’638 |
| Claridenfirn | 4.22 | 1915–2025 | 109 / 2 | 1894–1942 (23) | 7 | −31 % (1936–2022) | −1’329 |
| Gries | 3.44 | 1962–2025 | 64 / 0 | 1880–2024 (66) | 2 | −54 % (1923–2023) | −1’912 |
| Allalin | 8.67 | 1956–2025 | 70 / 0 | 1884–2023 (127) | 42 | −22 % (1860–2023) | −1’058 |
| Rhone | 13.58 | 1885–2025 | 44 / **97** | 1880–2024 (143) | 23 | −32 % (1874–2023) | −1’087 |
| Plaine Morte | 6.78 | 2010–2025 | 16 / 0 | 1928–2024 (75) | 3 | −25 % (1985–2023) | −2’056 |
| **Pizol** | **0.014** | **2007–2021** | 15 / 0 | 1894–2024 (109) | **37** | **−86 %** (1961–2022) | −1’175 * |

\* Pizol: Mittel 2015–2021, die Reihe endet 2021.

### Empfehlung: Grosser Aletschgletscher und Pizolgletscher

Das Paar aus dem Abstract hält dem Test stand, mit einer klaren Einschränkung (siehe unten).

**Warum Aletsch (der Grosse)**
- Längste lückenlose Massenbilanz der Schweiz (111 Jahre, 1915–2025, mit Winter- und Sommerwert in jedem Jahr) und die längste Längenreihe (133 Beobachtungen seit 1870).
- Grösster Gletscher der Alpen im Datensatz: 75.8 km² (2023), von 1’646 bis 4’113 m ü. M.
- Das Verhalten passt genau zu «träge und verzögert»: Seine Zunge ging in **132 von 133** Beobachtungen zurück. Auch in den 18 Jahren mit positiver Massenbilanz (zuletzt 1987) ist sie nie messbar vorgestossen. Das einzige Plus (+5.5 m, 2019) fällt in ein Jahr mit starkem Massenverlust (siehe 1.3).

**Warum Pizol (der Kleine)**
- Der kleinste Gletscher mit Massenbilanz und gleichzeitig langer Längenreihe: 0.014 km² (2022), zuletzt nur noch 83 Höhenmeter hoch (2’646–2’729 m, 2021).
- Das Verhalten passt zu «schnell, früh, nervös»: Seine Zunge ist in **37 von 109** Beobachtungen vorgestossen, die meisten Vorstösse 1960–1999 (zwölf). Im Zeitraum 1964–1966 kam er 161 m vorwärts, während die Aletschzunge 137 m zurückging.
- Grösster relativer Verlust aller Kandidaten: −86 % Fläche (1961–2022), −77 % allein zwischen 2007 und 2021.
- Die Messreihe selbst erzählt etwas: Die Massenbilanz endet 2021, die Länge wird bis 2024 weiter gemessen. Der Bruch in der Reihe ist Teil der Story.

**Einschränkung, die die Story offen sagen muss**
- Massenbilanz des Pizol nur 15 Jahre (2007–2021). Ein direkter Jahresvergleich der Massenbilanz ist deshalb nur 2007–2021 möglich. Für das Rekordjahr 2022 gibt es beim Pizol keine Massenbilanz mehr, nur die Länge (−8.1 m).
- Davor vergleichen wir die Gletscher über die **Länge** (beide ab 1894) und die **Fläche/Dicke** (Vermessungen ab 1927 bzw. 1961).
- Die Pizol-Längenwerte bis 1998 haben ungenaue Daten (GLAMOS Markierung «x») und 18 Beobachtungen umfassen mehr als ein Jahr.

**Verworfene Alternativen**
- *Aletsch + Silvretta*: beste Datenlage (111 gemeinsame Jahre Massenbilanz), aber der Kontrast ist schwach. Silvretta ist mit 2.4 km² klein, aber nicht winzig, und reagiert ähnlich träge (7 Vorstösse in 64 Beobachtungen).
- *Aletsch + Gries*: 64 gemeinsame Jahre, Gries mit dem stärksten Verlust ab 2015 (−1’912 mm/Jahr) und −54 % Fläche. Aber Gries hat nur 2 Vorstösse; «schnell und nervös» lässt sich damit nicht belegen. Gries wäre die Wahl, falls die Story mehr Gewicht auf den Jahresvergleich der Massenbilanz legen soll.
- *Rhone*: 97 fehlende Jahre in der Massenbilanz. *Plaine Morte*: nur 16 Jahre und keine Vorstösse.

---

## 1.2 Die zwei Gletscher in Zahlen

### Grosser Aletschgletscher (VS)

| | Wert | Quelle |
|---|---|---|
| Fläche | 92.10 km² (1927) → 75.79 km² (2023), **−17.7 %** | Volumen |
| Mittlere Dickenänderung | **−66.3 m** (1927–2023) | Volumen |
| Volumenverlust | **−6.15 km³** (1927–2023), das entspricht einem Würfel mit 1.83 km Kantenlänge | Volumen |
| Massenbilanz kumuliert | −66.3 m w.e. (1915–2025) | Massenbilanz |
| Länge kumuliert | **−3’387 m** (1870–2024), davon −1’007 m seit 2000 | Länge |
| Zungenhöhe | 1’557 m (2000) → 1’602 m (2016, letzter Wert) | Länge |
| Höhenbereich | 1’646–4’113 m (2025) | Massenbilanz |
| Jahre mit Plus | 18 von 111, zuletzt **1987**, seither **38 Verlustjahre in Folge** | Massenbilanz |

Plusjahre pro Jahrzehnt: 1910er 4 von 5 · 1920er 0 · 1930er 0 · 1940er 2 · 1950er 3 · 1960er 2 · 1970er 3 · 1980er 4 · ab 1990 **0 von 36**.

Drei Perioden zu je 30 Jahren:

| | 1915–1944 | 1955–1984 | 1996–2025 |
|---|---:|---:|---:|
| Winterbilanz (Schnee) | +1’085 mm | +1’107 mm | **+1’194 mm** |
| Sommerbilanz (Schmelze) | −1’502 mm | −1’295 mm | **−2’421 mm** |
| Jahresbilanz | −418 mm | −188 mm | **−1’228 mm** |
| Schneegrenze | 2’932 m | 2’921 m | **3’083 m** |
| Nährgebiet | 62 % | 63 % | **52 %** |
| Plusjahre | 5 | 10 | **0** |

→ Der Winter bringt heute nicht weniger Schnee als früher. Der Unterschied liegt fast ganz im Sommer: 61 % mehr Schmelze als 1915–1944.

### Pizolgletscher (SG)

| | Wert | Quelle |
|---|---|---|
| Fläche | 0.259 km² (1961) → 0.035 km² (2022), **−86 %** | Volumen |
| Fläche (Massenbilanz-Datei) | 0.081 km² (2007) → 0.019 km² (2021), **−77 %** | Massenbilanz |
| Fläche (Gletscherliste) | 0.014 km² (2022) | Gletscherliste |
| Mittlere Dickenänderung | +0.9 m (1961–1968), dann **−12.6 m** bis 2022 | Volumen |
| Massenbilanz kumuliert | −17.8 m w.e. (2007–2021), Ø −1’188 mm pro Jahr, **kein einziges Plusjahr** | Massenbilanz |
| Nährgebiet | Ø **4 %**; 0 % in 2011, 2015, 2017, 2018, 2020; Maximum 22 % (2013) | Massenbilanz |
| Schneegrenze über dem höchsten Punkt | in **11 von 15** Jahren | Massenbilanz |
| Höhenbereich | 2’611–2’786 m (2007) → 2’646–2’729 m (2021) | Massenbilanz |
| Länge kumuliert | −490 m (1894–2024), davon −228 m seit 2000 | Länge |
| Vorstösse | 37 von 109 Beobachtungen; grösster +161 m (1964–1966) | Länge |

Achtung, drei Flächenangaben für 2021/2022: 0.019 km² (Massenbilanz 2021), 0.035 km² (Vermessung Juli 2022), 0.014 km² (Gletscherliste 2022). Die Dateien verwenden verschiedene Umrisse. Die Story nennt deshalb immer die Quelle oder spricht von «rund zwei bis fünf Fussballfeldern».

---

## 1.3 Auffälligkeiten

Ausgewählt nach Rang in der Reihe, nach dem Unterschied zwischen den beiden Gletschern und nach Brüchen. Rang = Platz unter 111 Aletsch-Jahren (1 = grösster Verlust bzw. stärkste Schmelze bzw. wenigster Schnee).

| ID | Jahr | Was die Daten zeigen | Warum auffällig |
|---|---|---|---|
| `1921` | 1921 | Aletsch: Winter nur **+261 mm** (Rang 1, wenigster Schnee der Reihe), Jahr −2’170 mm (Rang 3) | 96 Jahre lang der Rekordverlust, erst 2017 übertroffen. Ein Verlust aus fehlendem Schnee, nicht aus Hitze. |
| `1948` | 1948 | Aletsch +1’030 mm (bestes Jahr der Reihe). Pizolzunge +53 m, Aletschzunge −7 m | Selbst im besten Jahr zieht sich die grosse Zunge zurück. |
| `1960er` | 1960–1999 | Pizol: 12 Vorstösse, u. a. +161 m (1964–66), +81 m (1977–78). Aletsch im selben Zeitraum: in jeder Beobachtung Rückzug | Kernbeleg für «schnell gegen träge». Aletsch hatte in diesen Jahren neun Plusjahre (1960, 1965, 1975, 1977, 1978, 1980, 1981, 1984, 1987) und stiess trotzdem nie vor. |
| `1987` | 1987 | Aletsch +25 mm, letztes Plusjahr | Seit 1988: 38 Verlustjahre in Folge. |
| `2003` | 2003 | Aletsch −2’015 mm (Rang 4), Sommer −3’090 mm (Rang 7) | Bekanntester Hitzesommer. **[extern]** Wetter. Zungen: Aletsch −28 m, Pizol −30 m. |
| `2006` | 2006 | Aletschzunge **−114.6 m** in einem Jahr, grösster Rückzug der Reihe. Massenbilanz «nur» Rang 12 | Der grösste Sprung der Zunge fällt nicht ins schlechteste Jahr. |
| `2009` | 2009 | Aletsch: **Rekord-Winterschnee der Reihe** (+1’987 mm, Rang 111) und zweitstärkste Schmelze (−3’667 mm). Pizol −1’313 mm, weniger Verlust als Aletsch (−1’680) | Rekordschnee schützt nicht vor Verlust. Und hier verliert der Kleine weniger als der Grosse. |
| `2011` | 2011 | Pizol: Schneegrenze 3’035 m, **256 m über seinem höchsten Punkt** (2’779 m), Nährgebiet 0 %, schlechtestes Pizol-Jahr (−2’190 mm). Aletsch −1’786 mm (Rang 7) | Der Pizol liegt ganz im Zehrgebiet. |
| `2014-2021` | 2014, 2021 | Die zwei mildesten Aletsch-Jahre seit 2007 (−386 und −183 mm). Pizol im selben Jahr −1’253 und −611 mm, also **3.2- bzw. 3.3-mal so viel** | Gute Jahre helfen dem Grossen, kaum dem Kleinen. |
| `2017-2018` | 2016–2019 | Pizolfläche 0.061 → 0.037 → 0.026 km², **−58 %** in drei Jahren. Aletsch 2017 −2’205 mm (Rang 2), Zunge −80 m und −63 m | Absturz des Kleinen, Rekordnähe beim Grossen. |
| `2019` | 2019 | Aletschzunge **+5.5 m**, das einzige Plus in 133 Beobachtungen, im Jahr mit −1’708 mm (Rang 10) | Ausreisser. Die Daten erklären ihn nicht. |
| `2021-ende` | 2021 | Letztes Massenbilanz-Jahr des Pizol (−611 mm, Fläche 0.019 km²). Länge weiter bis 2024 | Bruch in der Messreihe. **[extern]** 2019 wurde beschlossen, die Messungen auslaufen zu lassen; Abschiedsfeier am 22.9.2019. |
| `2022` | 2022 | Aletsch **−2’866 mm** (Rang 1), Sommer **−3’941 mm** (Rang 1), Schneegrenze **3’545 m** (höchste), Nährgebiet **15 %** (tiefstes). Pizol: keine Massenbilanz mehr, Zunge −8.1 m | Rekordjahr. Die Aletschzunge zeigt es verzögert: −17 m (Messung bis 13.7.2022), −37 m (bis 2023), −64 m (bis 2024). |

### Muster über alle Jahre

1. **Gleicher Verlust pro Quadratmeter, völlig andere Folgen.** 2007–2021 verlor der Aletsch im Mittel −1’252 mm pro Jahr, der Pizol −1’188 mm. Fast gleich viel! Aber die Fläche des Aletsch sank in diesen Jahren um 1.4 %, die des Pizol um 77 %.
2. **Der Unterschied ist das Nährgebiet.** Aletsch hatte 2007–2021 im Mittel 54 % Nährgebiet, Pizol 4 %. Aletsch reicht bis 4’113 m, dort bleibt Schnee liegen und wird zu neuem Eis. Der Pizol hatte in 11 von 15 Jahren keine einzige Stelle, an der der Schnee den Sommer überstand.
3. **Der Pizol bekam sogar mehr Schnee.** Winterbilanz 2007–2021: Pizol +1’467 mm, Aletsch +1’345 mm. Am Schnee liegt es nicht.
4. **Die Jahreswerte schwanken unterschiedlich.** Die Korrelation der Jahresbilanzen 2007–2021 liegt bei 0.57. In 9 von 15 Jahren verlor der Pizol pro Quadratmeter *weniger* als der Aletsch. Mögliche Erklärung (Deutung, nicht belegt): Der Aletsch hat eine lange Zunge bis 1’650 m hinunter, die im Sommer stark schmilzt; der Pizol liegt ganz auf rund 2’650–2’750 m.
5. **Reaktionszeit.** Der Pizol reagiert in seiner Länge innerhalb von ein bis zwei Jahren und zappelt (z. B. −74 m, +53 m, −80 m in 1947, 1948, 1949). Die Aletschzunge zieht sich gleichmässig zurück und reagiert auf gute Jahre gar nicht. **Deutung:** Bei grossen Talgletschern braucht ein Signal Jahrzehnte, bis es an der Zunge ankommt. Die Daten zeigen das Muster; die Dauer der Verzögerung lässt sich aus ihnen allein nicht ausrechnen.

---

## 1.4 Datenqualität und Lücken

| Thema | Was die Daten zeigen | Was die Story daraus macht |
|---|---|---|
| Aletsch Massenbilanz vor ca. 1950 | Werte für ganze Jahrzehnte aus wenigen Messpunkten plus Modell (Schneegrenzen wiederholen sich, z. B. 2’865 m in zehn Jahren zwischen 1920 und 1954) **[extern: Methode]** | Im Hintergrund sagen: frühe Werte unsicherer, Trend robust |
| Aletsch Länge | Lücken 1881–1886 und 1887–1892; Daten bis 1999 ungenau («x»); ab 1999 genaue Messdaten der ETH | Zungen-Kurve ab 1892 durchgehend zeigen |
| Aletsch Fläche in der Massenbilanz-Datei | Treppenstufen (91.8 → 87.5 → 86.6 → 83.0 → 79.1 → …); GLAMOS aktualisiert die Fläche nur nach neuen Vermessungen | Für Flächen die Volumen-Datei verwenden |
| Pizol Massenbilanz | nur 2007–2021 | Offen sagen, Bruch erzählen |
| Pizol Länge | Daten bis 1998 ungenau, 18 Mehrjahresintervalle; bei sehr kleinen Gletschern kann liegender Lawinenschnee an der Zunge Messungen beeinflussen (Deutung) | Vorstösse als Muster zeigen, einzelne Meter nicht überinterpretieren |
| Pizol Fläche 2021/22 | drei verschiedene Werte (0.014 / 0.019 / 0.035 km²) | Quelle nennen |
| Gesamtlänge der Gletscher | nicht im Datensatz | Steckbrief: aus glamos.ch ergänzen (`data/extern.json` → `steckbrief_offen`) |
| Prognosen | keine in GLAMOS | Kapitel 5 nutzt nur das gekennzeichnete Szenario **[extern]** |

Reproduzieren: `python3 scripts/analyse.py` im Ordner `V3_Zwei_Gletscher`.
