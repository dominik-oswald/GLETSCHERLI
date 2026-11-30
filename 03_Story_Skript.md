# 3 · Story-Skript «Zwei Gletscher, ein Klima»

Kapiteltexte, Gletscherstimmen und Hintergrundtexte. Alle Zahlen aus `data/*.json` (GLAMOS Release 2025). **[extern]** = nicht aus GLAMOS, Quelle in `data/extern.json`.

**Konventionen**
- `ERZÄHLER` = neutrale Stimme der Seite (sachlich, kurz). `ALETSCH` / `PIZOL` = Ich-Form der Gletscher.
- `DATEN` = was in diesem Abschnitt sichtbar wird (nur als Hinweis für das spätere UI, keine Gestaltung).
- `→ Hintergrund: ID` = an dieser Stelle lässt sich die zweite Lesetiefe öffnen. `→ Frag nach` = vorbereitete Frage an den Chat mit diesem Datenpunkt.
- Die Hintergrundtexte stehen am Ende zwischen `<!-- hintergrund:ID -->` und `<!-- /hintergrund -->`. `scripts/analyse.py` liest sie von dort in `data/llm_kontext.json`. **Marker nicht löschen.**
- Zahlenformat de-CH: 1’234, Dezimalpunkt. Ein Jahr = hydrologisches Jahr (2022 = Okt. 2021 bis Sept. 2022).
- Englische Fassung: folgt, sobald der Text steht (V2-Regel: alle Texte DE und EN).

---

## Kapitel 1 · Einstieg

**Ziel:** Eine Zahl, die man nicht erwartet. Dann zwei Stimmen.

`DATEN` Eine einzige Zahl, gross: **66 Meter**.

`ERZÄHLER`
> 66 Meter.
> So viel dünner ist der Grosse Aletschgletscher seit 1927 geworden, im Mittel über seine ganze Fläche. Das fehlende Eis würde einen Würfel mit 1.8 Kilometern Kantenlänge füllen.

`DATEN` Daneben, klein: zwei Umrisse des Pizolgletschers, 1961 und 2022.

> Der Pizolgletscher hat seit 1961 86 Prozent seiner Fläche verloren. 1961 war er so gross wie rund 36 Fussballfelder, 2022 noch wie fünf.
>
> Zwei Gletscher, dasselbe Klima. Beide werden seit über hundert Jahren gemessen. Sie erzählen dir jetzt selbst, was in ihren Daten steht.

`ALETSCH`
> Grüss dich. Ich bin der Aletsch, der grösste Gletscher der Alpen: 75.8 Quadratkilometer, von 1’646 bis 4’113 Meter über Meer. Das Eis, das ich seit 1927 verloren habe, würde einen Würfel mit 1.8 Kilometern Kantenlänge füllen. Ich bin langsam. Das wirst du gleich sehen.

`PIZOL`
> Und ich bin der Pizol. St. Galler Oberland, zuletzt 2’646 bis 2’729 Meter. Ich bin ungefähr viertausendmal kleiner als er. Dafür schnell. Leider auch im Verschwinden.

`DATEN` Steckbriefe nebeneinander (aus `02_Persoenlichkeiten.md`).

---

## Kapitel 2 · Die lange Messreihe

**Ziel:** Man scrollt durch die Jahrzehnte, die Daten bauen sich auf. Erklärt wird nur so viel Methode, wie die Story braucht.

### 2.1 Was gemessen wird

`ERZÄHLER`
> Gletscher werden auf drei Arten vermessen. **Die Länge:** Wie weit ist die Zunge vorgerückt oder zurückgewichen? **Die Massenbilanz:** Wie viel Schnee kommt im Winter dazu, wie viel schmilzt im Sommer weg? **Das Volumen:** Alle paar Jahre wird der ganze Gletscher aus der Luft vermessen.

`ALETSCH`
> Im Frühling graben die Messteams Schächte in meinen Schnee und wiegen ihn. Das ist meine Winterbilanz. Im Herbst lesen sie an Stangen im Eis ab, wie viel weggeschmolzen ist. Das ist meine Sommerbilanz. Winter plus Sommer ergibt das Jahr. Ein Minus heisst: Ich habe mehr verloren, als ich bekommen habe.

`PIZOL`
> Bei mir genau gleich. Nur kürzer: Meine Massenbilanz gibt es von 2007 bis 2021. Meine Länge messen sie dafür seit 1894.

→ Hintergrund: keiner (Methode steht in `extern.json` → `messmethode`, das LLM kennt sie).

### 2.2 Die Länge, 1894 bis heute

`DATEN` Zwei Linien, kumulierte Längenänderung ab 1894, gleiche Zeitachse. Aletsch: fast gerade nach unten (−3’200 m). Pizol: klein, mit Zacken nach oben (−498 m).

`ERZÄHLER`
> Seit 1894 hat sich die Zunge des Aletsch um 3.2 Kilometer zurückgezogen, die des Pizol um rund 500 Meter. Aufschlussreicher als die Distanz ist der Weg dorthin.

`ALETSCH`
> Schau dir meine Linie an. Sie geht fast jedes Jahr nach unten. 133 Mal wurde meine Zunge gemessen, 132 Mal war sie kürzer als im Jahr davor.

`PIZOL`
> Und meine zappelt. 37 Mal bin ich vorgestossen. 1947 minus 74 Meter, 1948 plus 53, 1949 minus 80. Ich reagiere halt.

→ Hintergrund: `1948`

### 2.3 Die Massenbilanz, Jahr für Jahr

`DATEN` Aletsch: ein Balken pro Jahr von 1915 bis 2025, Winter nach oben, Sommer nach unten, Jahr als Punkt. Baut sich beim Scrollen auf. Ab 2007 erscheinen daneben die Balken des Pizol.

`ERZÄHLER`
> Die Massenbilanz des Aletsch reicht lückenlos bis 1915 zurück, das ist die längste Reihe der Schweiz. In 18 von 111 Jahren hat er mehr Schnee bekommen, als geschmolzen ist.

`ALETSCH`
> Damals, in den 1910er Jahren, waren vier von fünf Jahren im Plus. In den Siebzigern und Achtzigern noch sieben. Seit 1990: keines mehr.

`ERZÄHLER`
> Über 30 Jahre gemittelt hat sich der Winter kaum verändert. Der Sommer schon.

`DATEN` Drei Perioden-Balken: 1915 bis 1944, 1955 bis 1984, 1996 bis 2025.

| | 1915 bis 1944 | 1955 bis 1984 | 1996 bis 2025 |
|---|---:|---:|---:|
| Winter | +1’085 mm | +1’107 mm | +1’194 mm |
| Sommer | −1’502 mm | −1’295 mm | −2’421 mm |

`ALETSCH`
> Ich bekomme heute im Mittel sogar ein wenig mehr Schnee als vor hundert Jahren. Aber im Sommer schmilzt 61 Prozent mehr weg. Am Winter liegt es nicht.

`PIZOL`
> Ich kann da nur fünfzehn Jahre mitreden. In keinem davon war ich im Plus. Kein einziges.

### 2.4 Die Schneegrenze

`DATEN` Schneegrenze Aletsch pro Jahr, dazu beim Pizol eine Linie für seinen höchsten Punkt.

`ERZÄHLER`
> Am Ende des Sommers gibt es auf jedem Gletscher eine Linie: Darüber liegt noch Schnee vom letzten Winter, darunter blankes Eis. Nur oberhalb dieser Schneegrenze kann neues Eis entstehen.

`ALETSCH`
> Meine Schneegrenze lag 1915 bis 1944 im Mittel auf 2’932 Metern, in den letzten dreissig Jahren auf 3’083. Ich reiche bis über 4’000 Meter. Oben habe ich noch Platz.

`PIZOL`
> Ich nicht. Mein höchster Punkt liegt bei 2’729 Metern. In elf von fünfzehn Jahren lag die Schneegrenze darüber. Dann hatte ich im Herbst keinen Quadratmeter Altschnee mehr.

→ Hintergrund: `2011`

---

## Kapitel 3 · Auffälligkeiten

**Ziel:** Die Jahre, die in den Daten herausstechen. Jede Station: ein Satz Erzähler, eine Stimme, ein Hintergrund. Reihenfolge chronologisch.

### 3.1 · 1921 · Der Winter, der fehlte

`DATEN` Aletsch 1921 hervorgehoben: Winterbalken fast null.

`ERZÄHLER`
> 1921 bekam der Aletsch so wenig Schnee wie in keinem anderen gemessenen Jahr: 261 Millimeter. Das Jahr endete mit −2’170 Millimetern. 96 Jahre lang blieb das sein Rekordverlust.

`ALETSCH`
> Damals war es nicht die Hitze. Es war der fehlende Schnee. Das ist bis heute mein Jahr mit dem wenigsten Winter.

→ Hintergrund: `1921` · → Frag nach: «Was war 1921 los?» (Aletsch)

### 3.2 · 1960 bis 1999 · Der Kleine stösst vor

`DATEN` Längenänderungen beider Gletscher als Balken 1960 bis 1999. Pizol: zwölf Balken nach oben. Aletsch: alle nach unten.

`ERZÄHLER`
> Zwischen 1960 und 1999 stiess der Pizol zwölfmal vor, einmal um 161 Meter in zwei Jahren (1964 bis 1966). Der Aletsch hatte in dieser Zeit neun Jahre mit positiver Massenbilanz. Seine Zunge ging trotzdem in jeder einzelnen Messung zurück.

`PIZOL`
> Meine Massenbilanz hat damals noch niemand gemessen. Aber beim Aletsch sieht man: In diesen Jahrzehnten schmolz im Sommer weniger. Mir hat das gereicht, und zack, ich wurde länger. 1961 bis 1968 bin ich sogar fast einen Meter dicker geworden.

`ALETSCH`
> 1965 hatte ich plus 801 Millimeter. Meine Zunge: minus 63 Meter. Was oben dazukommt, braucht sehr lange, bis es unten ankommt. So erkläre ich es mir jedenfalls; aus meinen Zahlen allein lässt sich nicht ausrechnen, wie lange.

→ Hintergrund: `1960er` · → Frag nach: «Warum bist du in den 60ern gewachsen?» (Pizol)

### 3.3 · 1987 · Das letzte Plus

`DATEN` Aletsch-Balken, 1987 markiert, danach 38 rote Balken in Folge.

`ERZÄHLER`
> 1987 war das letzte Jahr, in dem der Aletsch zulegte: plus 25 Millimeter, knapp. Seit 1988 ist jedes Jahr negativ, 38 Jahre in Folge.

`ALETSCH`
> Plus 25 Millimeter. Das sind zweieinhalb Zentimeter Wasser. Ich wusste damals nicht, dass es das letzte Mal sein würde.

→ Hintergrund: `1987`

### 3.4 · 2003 · Der Hitzesommer

`ERZÄHLER`
> Im Hitzesommer 2003 verlor der Aletsch 2’015 Millimeter, damals der zweitgrösste Verlust seit 1915. Heute steht 2003 nur noch auf Platz vier. Beide Zungen zogen sich etwa gleich weit zurück: Aletsch 28 Meter, Pizol 30 Meter.

`PIZOL`
> Gleich viel wie der Grosse. Nur dass meine 30 Meter ein ordentliches Stück von mir waren.

→ Hintergrund: `2003`

### 3.5 · 2006 · Der grösste Sprung

`ERZÄHLER`
> 2006 zog sich die Aletschzunge um 114.6 Meter zurück, so weit wie in keinem anderen gemessenen Jahr. Die Massenbilanz war schlecht, aber kein Rekord: Platz 12.

`ALETSCH`
> Meine Zunge rechnet nicht mit dem Kalender. Was 2006 abbrach, war über viele Jahre vorbereitet. Mehr kann ich aus meinen Messungen dazu nicht sagen.

→ Hintergrund: `2006`

### 3.6 · 2009 · Rekordschnee, trotzdem Verlust

`ERZÄHLER`
> 2009 bekam der Aletsch den meisten Winterschnee seiner ganzen Reihe: 1’987 Millimeter. Im Sommer schmolz dann fast doppelt so viel weg (−3’667 Millimeter), die zweitstärkste Schmelze überhaupt. Der Pizol verlor im selben Jahr weniger als der Aletsch.

`PIZOL`
> Ausnahmsweise war ich mal besser dran. Minus 1’313 gegen minus 1’680. Ich nehme, was ich kriegen kann.

→ Hintergrund: `2009`

### 3.7 · 2019 · Ein Plus, das keines ist

`ERZÄHLER`
> In 133 Messungen ist die Aletschzunge genau einmal vorgestossen: 2019, um 5.5 Meter. Ausgerechnet in einem Jahr mit −1’708 Millimetern Massenbilanz.

`ALETSCH`
> Ich weiss nicht, warum. Meine Daten erklären es nicht. Ein Wachstum war es jedenfalls nicht, dafür habe ich in diesem Jahr zu viel verloren.

→ Hintergrund: `2019` · → Frag nach: «Wie kann deine Zunge 2019 länger geworden sein?» (Aletsch)

### 3.8 · 2022 · Das Rekordjahr

`DATEN` Aletsch 2022: längster Balken der Reihe. Pizol: leere Stelle, beschriftet «nicht mehr gemessen».

`ERZÄHLER`
> 2022 verlor der Aletsch 2’866 Millimeter, so viel wie nie seit 1915. Die Sommerschmelze war Rekord, die Schneegrenze lag mit 3’545 Metern so hoch wie nie, und nur 15 Prozent seiner Fläche hatten im Herbst noch Schnee vom Winter.

`ALETSCH`
> Meine Zunge hat es erst später gezeigt: minus 17 Meter bis Juli 2022, minus 37 im Jahr darauf, minus 64 im Jahr danach. Ich bin langsam. Aber ich vergesse nichts.

`PIZOL`
> Bei mir gibt es für 2022 keine Massenbilanz mehr. Nur noch die Zunge: minus 8.1 Meter. Dazu gleich mehr.

→ Hintergrund: `2022` · → Frag nach: «Was war 2022 los?» (beide)

---

## Kapitel 4 · Der Vergleich

**Ziel:** Dasselbe Klima, zwei völlig verschiedene Reaktionen. Hier wird der Kontrast zur Aussage.

### 4.1 Fast gleich viel pro Quadratmeter

`DATEN` 2007 bis 2021, beide Jahresbilanzen übereinander. Daneben zwei Mittelwerte.

`ERZÄHLER`
> Von 2007 bis 2021 wurden beide Gletscher jedes Jahr gemessen. Pro Quadratmeter verloren sie im Mittel fast gleich viel: der Aletsch 1’252 Millimeter pro Jahr, der Pizol 1’188.

`PIZOL`
> Siehst du? Ich bin gar nicht schlechter im Gletschersein. Pro Quadratmeter.

### 4.1b Echte Grösse (Umschalter «Gleich gross / Echte Fläche»)

`DATEN` Die zwei gleich grossen Quadrate wechseln in den Flächenmassstab 2021: Aletsch 77.98 km², Pizol 0.019 km² (Massenbilanz-Datei). Seitenverhältnis √4’141 ≈ 64.

`ERZÄHLER`
> Gleich gross gezeichnet, sehen sie gleich aus. In echter Fläche war der Aletsch 2021 rund 4’100-mal grösser: 78 Quadratkilometer gegen 0.019. Der Pizol ist ein Punkt.

### 4.2 Aber nicht gleich viel vom Ganzen

`DATEN` Zwei Flächen, 2007 = 100 %. Aletsch sinkt auf 98.6 %, Pizol auf 23.3 %.

`ERZÄHLER`
> In denselben fünfzehn Jahren schrumpfte die Fläche des Aletsch um 1.4 Prozent. Die des Pizol um 77 Prozent.

`ALETSCH`
> Für mich war das ein Rand. Für ihn war es fast alles.

→ Hintergrund: `2017-2018`

### 4.3 Der Unterschied liegt oben

`DATEN` Nährgebiet (Anteil Fläche mit Altschnee im Herbst), 2007 bis 2021: Aletsch um 50 %, Pizol nahe 0 %.

`ERZÄHLER`
> Der Aletsch hatte in diesen Jahren im Mittel auf 54 Prozent seiner Fläche noch Schnee, wenn der Sommer zu Ende war. Dort kann neues Eis entstehen. Beim Pizol waren es 4 Prozent. Dabei bekam der Pizol im Winter sogar mehr Schnee (+1’467 gegen +1’345 Millimeter).

`PIZOL`
> Mehr Schnee als der Grosse. Und alles weggeschmolzen. Ich liege einfach zu tief für dieses Klima. Ich habe kein Oben mehr.

### 4.4 Gute Jahre sind nicht für alle gut

`ERZÄHLER`
> 2014 und 2021 waren für den Aletsch milde Jahre: −386 und −183 Millimeter. Der Pizol verlor in denselben Jahren 3.2- und 3.3-mal so viel.

`ALETSCH`
> In einem guten Jahr fülle ich oben etwas nach. Er hat kein Oben, wo er nachfüllen könnte.

→ Hintergrund: `2014-2021`

### 4.5 Zwei Zeitmassstäbe

`ERZÄHLER`
> Der Pizol reagiert in einem Jahr. Der Aletsch in Jahrzehnten. Darum zeigt der Kleine heute deutlich, was beim Grossen erst langsam sichtbar wird. Das ist eine Deutung, keine Messung, aber alle Daten oben passen dazu.

`PIZOL`
> Ich bin der Seismograf. Er ist das Archiv.

`ALETSCH`
> Und das Archiv schreibt gerade sehr dicke Kapitel.

---

## Kapitel 5 · Ausblick und Einordnung

**Ziel:** Was bedeuten die Daten für die Zukunft? Ohne Panik, ohne Verharmlosung. Gemessene Vergangenheit und Szenario sind sichtbar getrennt.

`DATEN` Zwei klar getrennte Bereiche: links «gemessen» (bis 2025), rechts «Modell» (bis 2100), anders dargestellt.

### 5.1 Was gemessen ist

`ERZÄHLER`
> Gemessen ist: In den letzten 30 Jahren verlor der Aletsch im Mittel 1’228 Millimeter pro Jahr, dreimal so viel wie 1915 bis 1944. Seit 1988 hatte er kein Jahr im Plus. Seine Zunge ist seit 2000 um einen Kilometer kürzer geworden.

### 5.2 Was ein Modell sagt **[extern]**

`ERZÄHLER`
> Ab hier sprechen nicht mehr die Messungen, sondern Modelle. Eine Studie von 2019 hat den Aletsch mit den Schweizer Klimaszenarien bis 2100 durchgerechnet:
> - **Wenn die Pariser Klimaziele eingehalten werden:** Er verliert rund 60 Prozent seines Volumens.
> - **Bei mittleren Emissionen:** rund 75 Prozent.
> - **Bei sehr hohen Emissionen:** Es bleiben nur kleine Eisreste ganz oben.
>
> Und selbst wenn das Klima so bliebe wie 2008 bis 2018, ginge etwa die Hälfte seines Volumens noch verloren.
>
> *Quelle: Jouvet & Huss (2019), Journal of Glaciology. Modellrechnung, keine Messung.*

`ALETSCH`
> Ich lese aus diesen Rechnungen zwei Dinge. Einiges ist schon entschieden, weil meine Zunge noch auf vergangene Jahrzehnte reagiert. Und wie viel von mir bleibt, ist nicht entschieden. Zwischen 40 Prozent und fast nichts liegt eine Wahl.

### 5.3 Der Pizol: keine Prognose mehr nötig

`ERZÄHLER`
> Für den Pizol braucht es kein Szenario mehr. Seine Massenbilanz wurde 2021 zum letzten Mal gemessen. Fachleute haben 2019 entschieden, das Messprogramm auslaufen zu lassen; im selben Herbst gab es auf dem Gletscher eine öffentliche Abschiedsfeier. Seine Zunge wird weiter beobachtet, zuletzt 2024: minus 7 Meter. **[extern]**

`PIZOL`
> Ich gelte seit 2022 als erloschen, sagen die Fachleute. Gemessen werde ich trotzdem noch. Ich nehme das als Kompliment.

→ Hintergrund: `2021-ende`

---

## Kapitel 6 · Offener Schluss

**Ziel:** Einladung zum Gespräch. Niemand steht vor einem leeren Feld.

`ERZÄHLER`
> Du hast jetzt gesehen, was gemessen wurde. Vielleicht ist dir etwas aufgefallen, das wir nicht erklärt haben. Frag die beiden selbst. Sie antworten aus ihren Messdaten. Und wenn sie etwas nicht wissen, sagen sie es.

`ALETSCH`
> Frag mich nach einem Jahr, irgendeinem seit 1915. Ich habe es aufgeschrieben.

`PIZOL`
> Oder frag mich. Aber schnell.

**Einstiegsfragen** (klickbar)

*An den Aletsch*
- Was war dein schlimmstes Jahr?
- Warum bist du 1948 trotz Rekordplus kürzer geworden?
- Wie viel Eis hast du seit 1927 verloren?
- Bekommst du weniger Schnee als früher?

*An den Pizol*
- Wie fühlt es sich an, kein Nährgebiet zu haben?
- Warum bist du in den 1960ern gewachsen?
- Warum wirst du nicht mehr gemessen?
- Was ist von dir noch übrig?

*An beide*
- Was war 2022 bei euch los?
- Wer von euch hat 2009 mehr verloren und warum?
- Was könnt ihr voneinander lernen?
- Was wisst ihr über eure Zukunft?

---

# Hintergrund (zweite Lesetiefe)

Jeder Text hat drei Teile: **Was ist passiert** · **Einordnung** · **Messung und Sicherheit**. Wetter und Ursachen ausserhalb der GLAMOS Daten sind mit **[extern]** markiert und vor Veröffentlichung mit der Quelle in `data/extern.json` abzugleichen.

### 1921

<!-- hintergrund:1921 -->
**Was ist passiert.** Der Aletsch bekam im Winter 1920/21 nur 261 mm Wasseräquivalent an Schnee, so wenig wie in keinem anderen der 111 Messjahre. Die Sommerschmelze (−2’431 mm) war hoch, aber nicht extrem (Rang 17). Das Jahr endete mit −2’170 mm; die Schneegrenze lag auf 3’305 m, nur 34 % der Fläche hatten im Herbst noch Altschnee. [extern] 1921 war in weiten Teilen Europas ein ausgeprägtes Trockenjahr.

**Einordnung.** Rang 3 der grössten Verluste seit 1915, nach 2022 und 2017. Von 1921 bis 2017, also 96 Jahre lang, war es der Rekord. Anders als heute kam der Verlust vor allem vom fehlenden Schnee. Der Pizol hat für 1921 keine Massenbilanz; seine Zunge ging in jenem Jahr um 16 m zurück, die des Aletsch um 30 m.

**Messung und Sicherheit.** Die Aletsch-Werte aus dieser Zeit stützen sich auf wenige Messpunkte und werden von GLAMOS mit einem Modell auf den ganzen Gletscher hochgerechnet. Einzelne Jahre sind deshalb unsicherer als heute; dass 1921 ein extremes Jahr war, ist robust.
<!-- /hintergrund -->

### 1948

<!-- hintergrund:1948 -->
**Was ist passiert.** 1948 war das beste Jahr der ganzen Aletsch-Reihe: +1’030 mm. Viel Schnee (+1’574 mm) und ein sehr schwacher Sommer (−544 mm, nur drei Jahre schmolzen weniger). 77 % der Fläche blieben schneebedeckt. Ein Jahr zuvor, 1947, hatte der Aletsch noch −1’538 mm verloren.

**Einordnung.** Trotz des Rekordplus ging die Aletschzunge 1948 um 7 m zurück. Der Pizol stiess im selben Jahr um 53 m vor, nach −74 m im Jahr 1947 und vor −80 m im Jahr 1949. Das zeigt den Unterschied der beiden: Der Kleine reagiert sofort und in beide Richtungen, beim Grossen kommt ein einzelnes gutes Jahr an der Zunge nicht an.

**Messung und Sicherheit.** Die Pizol-Längen aus dieser Zeit haben ungenaue Messdaten (Markierung «x» in GLAMOS). Ausschläge von einigen Dutzend Metern pro Jahr können bei sehr kleinen Gletschern auch von liegendem Lawinenschnee an der Zunge kommen; das ist eine mögliche Erklärung, die die Daten nicht belegen.
<!-- /hintergrund -->

### 1960 bis 1999: Vorstösse des Pizol

<!-- hintergrund:1960er -->
**Was ist passiert.** Zwischen 1960 und 1999 stiess die Pizolzunge in zwölf Beobachtungen vor, am stärksten 1964 bis 1966 (+161 m) und 1977 bis 1978 (+81 m). Die Vermessung 1961 bis 1968 zeigt, dass er im Mittel sogar 0.9 m dicker wurde. In denselben Jahren hatte der Aletsch neun Plusjahre (1960, 1965, 1975, 1977, 1978, 1980, 1981, 1984, 1987), seine Zunge ging aber in jeder Beobachtung zurück, 1964 bis 1966 zum Beispiel um 137 m.

**Einordnung.** Nach 1950 und bis Mitte der 1980er Jahre war das Klima für die Gletscher günstiger: Beim Aletsch lag die mittlere Bilanz 1955 bis 1984 bei −188 mm pro Jahr, 1915 bis 1944 waren es −418 mm. Kleine Gletscher wie der Pizol setzen eine solche Phase schnell in Länge um. Bei grossen Talgletschern braucht das Signal Jahrzehnte bis zur Zunge; darum ging der Aletsch einfach weiter zurück. Diese Erklärung ist eine Deutung aus der Glaziologie; die Daten zeigen das Muster, nicht die genaue Verzögerung. Seit 2000 kamen nur noch drei kleine positive Werte vor (+9.7 m 2004, +1.3 m 2014, +0.3 m 2016).

**Messung und Sicherheit.** Die Pizolwerte bis 1998 haben ungenaue Daten, und mehrere Beobachtungen umfassen zwei oder drei Jahre. Die Richtung (vor und zurück) ist klar, die einzelnen Meter sind unsicher.
<!-- /hintergrund -->

### 1987

<!-- hintergrund:1987 -->
**Was ist passiert.** 1987 schloss der Aletsch mit +25 mm ab, also praktisch ausgeglichen. Es ist das letzte Plusjahr seiner Reihe.

**Einordnung.** Seit 1988 sind alle 38 Jahre negativ. Zum Vergleich: Von 1955 bis 1984 waren 10 von 30 Jahren positiv, in den 1980ern noch 4 von 10. Seit 1990 ist es keines von 36. Der Pizol wurde in seinen 15 Messjahren (2007 bis 2021) nie positiv.

**Messung und Sicherheit.** +25 mm liegt innerhalb der Messunsicherheit; man kann 1987 auch «ausgeglichen» nennen. Die Folge von 38 Verlustjahren ist dagegen eindeutig.
<!-- /hintergrund -->

### 2003

<!-- hintergrund:2003 -->
**Was ist passiert.** Der Aletsch verlor 2003 −2’015 mm, mit einer Sommerschmelze von −3’090 mm. Der Winter war durchschnittlich (+1’075 mm). Die Schneegrenze stieg auf 3’275 m, nur 38 % der Fläche blieben schneebedeckt. [extern] Der Sommer 2003 war in der Schweiz damals der heisseste seit Messbeginn, mit langen Hitzewellen im Juni und August.

**Einordnung.** 2003 war damals der zweitgrösste Verlust seit 1915 (nach 1921). Inzwischen liegt es auf Rang 4, hinter 2022, 2017 und 1921. Die Zunge des Aletsch ging um 28 m zurück, die des Pizol um 30 m. Für den Pizol gibt es 2003 noch keine Massenbilanz.

**Messung und Sicherheit.** Für 2003 stützt sich die Aletsch-Reihe auf Feldmessungen, die Zunge wurde mit genauem Datum gemessen (ETH Zürich). Die Werte gelten als sicher.
<!-- /hintergrund -->

### 2006

<!-- hintergrund:2006 -->
**Was ist passiert.** Zwischen September 2005 und September 2006 zog sich die Aletschzunge um 114.6 m zurück, so weit wie in keiner anderen Beobachtung seit 1870. Die Massenbilanz 2006 war mit −1’660 mm schlecht, aber nicht extrem (Rang 12 von 111).

**Einordnung.** Der grösste Sprung der Zunge fällt nicht ins schlechteste Jahr. Das passt zur Trägheit: Die Zunge zeigt die Summe vieler Jahre, nicht das einzelne Jahr. Seit 2000 hat die Zunge insgesamt 1’007 m verloren, fast ein Drittel ihres ganzen Rückzugs seit 1870 (−3’387 m). Warum es gerade 2006 so viel war, zeigen die Daten nicht. Möglich ist, dass ein dünn gewordenes Stück der Zunge auf einmal wegfiel; das ist eine Vermutung.

**Messung und Sicherheit.** Genaue Messung der ETH mit Datum (15.9.2005 bis 5.9.2006). Die Zungenhöhe stieg in diesem Jahr von 1’565 m auf 1’599 m.
<!-- /hintergrund -->

### 2009

<!-- hintergrund:2009 -->
**Was ist passiert.** Der Aletsch bekam im Winter 2008/09 +1’987 mm Schnee, den höchsten Winterwert der ganzen Reihe. Im Sommer schmolzen −3’667 mm weg, die zweitstärkste Schmelze seit 1915 (nur 2022 war stärker). Ergebnis: −1’680 mm. Der Pizol erhielt +1’723 mm, verlor im Sommer −3’036 mm und schloss mit −1’313 mm.

**Einordnung.** Ein Rekordwinter reicht nicht, wenn der Sommer so stark ist. 2009 ist eines von neun Jahren (von fünfzehn), in denen der Pizol pro Quadratmeter weniger verlor als der Aletsch. Eine mögliche Erklärung (Deutung): Der Aletsch hat eine lange Zunge bis rund 1’650 m hinab, wo die Schmelze in warmen Sommern sehr stark ist; der Pizol liegt ganz auf rund 2’600 bis 2’800 m. Trotzdem war das Nährgebiet des Pizol 2009 nur 1 %, das des Aletsch 50 %.

**Messung und Sicherheit.** Beide Gletscher wurden 2009 im Feld gemessen. Massenbilanz ist ein Wert pro Quadratmeter; daraus folgt nicht, dass der Pizol 2009 «besser» dastand. Er verlor im Verhältnis zu seiner Grösse viel mehr.
<!-- /hintergrund -->

### 2011

<!-- hintergrund:2011 -->
**Was ist passiert.** 2011 lag die Schneegrenze am Pizol auf 3’035 m, sein höchster Punkt auf 2’779 m. Die Grenze lag also 256 m über dem ganzen Gletscher; das Nährgebiet war 0 %. Der Winter war schwach (+939 mm), der Sommer stark (−3’129 mm). Mit −2’190 mm war es das schlechteste Pizol-Jahr der Reihe. Der Aletsch verlor −1’786 mm (Rang 7). [extern, prüfen] Der Frühling 2011 war in der Schweiz ausserordentlich warm und trocken.

**Einordnung.** Eine Schneegrenze über dem Gipfel heisst: Kein Schnee des letzten Winters hat den Sommer überlebt, nirgends kann neues Eis entstehen. Das war beim Pizol kein Ausnahmefall: In 11 von 15 Messjahren lag die Schneegrenze über seinem höchsten Punkt, im Mittel hatte er 4 % Nährgebiet. Beim Aletsch lag die Schneegrenze nie über seinem höchsten Punkt; selbst 2022 (3’545 m) blieben 15 % schneebedeckt.

**Messung und Sicherheit.** Bei einem so kleinen Gletscher wird die Schneegrenze aus den Messungen extrapoliert; ein Wert über dem Gipfel ist ein rechnerischer Wert. Die Aussage «kein Altschnee auf dem Gletscher» ist davon unabhängig gemessen (Nährgebiet 0 %).
<!-- /hintergrund -->

### 2014 und 2021

<!-- hintergrund:2014-2021 -->
**Was ist passiert.** 2014 (−386 mm) und 2021 (−183 mm) waren die beiden mildesten Aletsch-Jahre seit 2007; 2021 liegt in der ganzen Reihe nur auf Rang 78 von 111. Der Pizol verlor in denselben Jahren −1’253 mm und −611 mm. Sein Nährgebiet: 1 % (2014) und 2 % (2021). Das des Aletsch: 65 % und 60 %.

**Einordnung.** In milden Jahren bleibt beim Aletsch oben viel Schnee liegen, der zu Eis werden kann. Der Pizol hat dieses «Oben» nicht mehr; auch ein milder Sommer schmilzt fast seinen ganzen Winterschnee weg. Darum verlor er in diesen Jahren 3.2- und 3.3-mal so viel wie der Aletsch. Über alle 15 Jahre gemittelt verloren beide pro Quadratmeter fast gleich viel (Aletsch −1’252, Pizol −1’188 mm).

**Messung und Sicherheit.** Feldmessungen bei beiden. Die Jahreswerte der beiden Gletscher hängen nur mässig zusammen (Korrelation 0.57 über 2007 bis 2021).
<!-- /hintergrund -->

### 2016 bis 2019: Absturz des Pizol

<!-- hintergrund:2017-2018 -->
**Was ist passiert.** Die Fläche des Pizol sank laut Massenbilanz-Datei von 0.061 km² (2016/17) auf 0.037 km² (2018) und 0.026 km² (2019), ein Minus von 58 % in drei Jahren. 2017 (−1’586 mm) und 2018 (−1’731 mm, Sommer −3’671 mm, seine stärkste Schmelze) hatte er 0 % Nährgebiet. Die Zunge ging 2016 bis 2018 um 48 m zurück. Der Aletsch verlor 2017 −2’205 mm (Rang 2 seit 1915) und 2018 −1’287 mm; seine Zunge ging 80 m und 63 m zurück.

**Einordnung.** Für den Aletsch waren 2017 und 2018 schlimme Jahre, für den Pizol der Anfang vom Ende. [extern] 2019 wurde entschieden, das Messprogramm am Pizol auslaufen zu lassen, weil der Gletscher zu klein und zerfallen war, um noch repräsentative Daten zu liefern.

**Messung und Sicherheit.** Die Flächen in der Massenbilanz-Datei werden nicht jedes Jahr neu vermessen; 2016 und 2017 haben denselben Wert. Die Richtung ist eindeutig, die genaue Jahreszuordnung der Flächenabnahme nicht.
<!-- /hintergrund -->

### 2019

<!-- hintergrund:2019 -->
**Was ist passiert.** Zwischen dem 27.9.2018 und dem 4.9.2019 wurde die Aletschzunge um 5.5 m länger gemessen. Es ist der einzige positive Wert unter 133 Beobachtungen seit 1870. Die Massenbilanz 2019 war mit −1’708 mm stark negativ (Rang 10).

**Einordnung.** Ein echter Vorstoss ist bei so viel Massenverlust nicht plausibel; im Jahr darauf ging die Zunge wieder um 9 m zurück. Die GLAMOS Daten enthalten keine Erklärung. Denkbar sind ein abweichender Messzeitpunkt (die Messung 2018 war Ende September, 2019 Anfang September), Schutt oder Toteis an der Zungenspitze oder eine veränderte Lage des Messpunkts. Das sind Vermutungen.

**Messung und Sicherheit.** Genaue Messung mit Datum. Der Wert ist gemessen, aber seine Bedeutung ist unklar. Darum steht er in der Story als Ausreisser, nicht als Trendwende.
<!-- /hintergrund -->

### 2021 und danach: Ende der Pizol-Messungen

<!-- hintergrund:2021-ende -->
**Was ist passiert.** 2021 ist das letzte Jahr mit Massenbilanz für den Pizol: −611 mm, Fläche 0.019 km², Höhe 2’646 bis 2’729 m. Danach gibt es im GLAMOS Release 2025 keine Massenbilanz mehr. Die Längenänderung wird weiter gemessen: −8.1 m (2022), −5.2 m (2023), −7.0 m (2024). Die letzte Vermessung des Volumens ist vom 15.7.2022: Seit 1961 ist er im Mittel 12.6 m dünner geworden, die Fläche sank von 0.259 auf 0.035 km².

**Einordnung.** [extern] 2019 wurde entschieden, das Messprogramm auslaufen zu lassen. Am 22. September 2019 fand auf dem Gletscher eine öffentliche Abschiedsfeier mit rund 250 Teilnehmenden statt. Laut einer Fachpublikation von 2025 hat der Pizol in 18 Jahren 98 % seines Volumens verloren und gilt seit 2022 als erloschen; ein kleiner Eisrest liegt unter Schutt.

**Messung und Sicherheit.** Je nach Datei liegt die Fläche 2021/22 bei 0.014, 0.019 oder 0.035 km²; die Dateien verwenden unterschiedliche Umrisse. Das Ende der Massenbilanz ist kein Datenfehler, sondern ein Entscheid.
<!-- /hintergrund -->

### 2022

<!-- hintergrund:2022 -->
**Was ist passiert.** Der Aletsch verlor 2022 −2’866 mm, so viel wie nie seit 1915. Der Winter war durchschnittlich (+1’075 mm, Rang 48), der Sommer mit −3’941 mm der stärkste der Reihe. Die Schneegrenze lag auf 3’545 m, so hoch wie nie, und nur 15 % der Fläche hatten im Herbst noch Altschnee, so wenig wie nie. [extern] Für die ganze Schweiz war 2022 das Jahr mit dem grössten Gletscherverlust seit Messbeginn (rund 6 % des Eisvolumens): schneearmer Winter auf vielen Gletschern, Saharastaub im März, mehrere Hitzewellen.

**Einordnung.** Der Rekord von 2017 (−2’205 mm) wurde um rund 30 % übertroffen. Die Zunge reagierte verzögert: Die Messung vom 29.7.2021 bis 13.7.2022 zeigt −17 m (der Rekordsommer lag grösstenteils danach), dann −37 m bis August 2023 und −64 m bis August 2024. Für den Pizol gibt es 2022 keine Massenbilanz mehr; seine Zunge ging um 8.1 m zurück.

**Messung und Sicherheit.** Feldmessungen, von GLAMOS auf den festen Stichtag 30.9.2022 umgerechnet. Der Wert gilt als sicher. Die Zungenmessung 2022 wurde schon im Juli gemacht, darum zeigt sie den Sommer 2022 nur zum Teil.
<!-- /hintergrund -->
