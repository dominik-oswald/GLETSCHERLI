// Zahlen, die NICHT aus den GLAMOS-Dateien kommen, jede mit Quelle.
// Alles andere rechnet scripts/analyse.py aus den GLAMOS-CSVs (data/<gletscher>.json).

// Referenzobjekte für den Eiswürfel (aus V2), in Metern. w = Breite im Bild, h = Höhe für den Vergleich,
// show = ab welcher Würfelkante (m) das Objekt einblendet. Masse gerundet, Fussballfeld nach FIFA 105 × 68 m.
export const REFERENCES = [
  { key: 'person', label: 'Mensch', labelEn: 'Person', w: 0.6, h: 1.75, show: 0, phrase: 'höher als ein Mensch', phraseEn: 'taller than a person' },
  { key: 'car', label: 'Auto', labelEn: 'Car', w: 4.5, h: 1.5, show: 0, phrase: 'höher als ein Auto', phraseEn: 'taller than a car' },
  { key: 'bus', label: 'Bus', labelEn: 'Bus', w: 12, h: 3.2, show: 2.5, phrase: 'höher als ein Bus', phraseEn: 'taller than a bus' },
  { key: 'house', label: 'Einfamilienhaus', labelEn: 'Detached house', w: 10, h: 9, show: 5.5, phrase: 'höher als ein Einfamilienhaus', phraseEn: 'taller than a detached house' },
  { key: 'block', label: 'Wohnblock, 5 Stockwerke', labelEn: 'Apartment block, 5 storeys', w: 22, h: 16, show: 9, phrase: 'höher als ein fünfstöckiger Wohnblock', phraseEn: 'taller than a five-storey apartment block' },
  { key: 'field', label: 'Fussballfeld', labelEn: 'Football pitch', w: 105, h: 0.4, show: 18, phrase: null },
  { key: 'tower', label: 'Prime Tower', labelEn: 'Prime Tower', w: 38, h: 126, show: 55, phrase: 'höher als der Prime Tower in Zürich (126 m)', phraseEn: 'taller than the Prime Tower in Zurich (126 m)' },
  { key: 'dam', label: 'Staumauer Grande Dixence', labelEn: 'Grande Dixence dam', w: 935, h: 285, show: 130, phrase: 'höher als die Staumauer der Grande Dixence (285 m)', phraseEn: 'taller than the Grande Dixence dam (285 m)' },
];

// Vergleichsgrössen für die Texte, in m³ (gleiche Objekte wie in der Grafik, aus V2)
export const VOLUMES = {
  car: 12,             // Quader 4.5 × 1.8 × 1.5 m (Konzept V2)
  bus: 100,            // grob gerechnet: 12 × 2.55 × 3.2 m
  house: 600,          // grob gerechnet: Einfamilienhaus mit Satteldach, 10 × 8 m Grundfläche
  block: 4200,         // grob gerechnet: 22 × 12 × 16 m
  fieldArea: 105 * 68, // m², Fussballfeld
  towerHeight: 126,    // m, Prime Tower
  damConcrete: 6e6,    // Beton in der Staumauer Grande Dixence
  lake: 400e6,         // Speichervolumen Lac des Dix
};

export const SCALE_SOURCES = [
  { label: 'Grande Dixence, technische Broschüre', labelEn: 'Grande Dixence, technical brochure (in German)', url: 'https://grande-dixence.ch/files/GD_Brochure_technique_A5_DE_BD.pdf' },
  { label: 'Historisches Lexikon, Grande Dixence', labelEn: 'Historical Dictionary of Switzerland, Grande Dixence (in German)', url: 'https://hls-dhs-dss.ch/de/articles/041946/' },
  { label: 'Huss (2013): Dichte für die Umrechnung Wasser in Eis, 850 kg/m³', labelEn: 'Huss (2013): density for converting water to ice, 850 kg/m³', url: 'https://doi.org/10.5194/tc-7-877-2013' },
];

// Zeitstufen im Kapitel «Ein Jahr im Massstab» (Sekunden). Der Scroll läuft logarithmisch durch diese Spanne.
export const SCALE_SPAN = { from: 1, to: 365.25 * 24 * 3600 };

// Modellrechnung Aletsch bis 2100: Jouvet & Huss (2019), Werte in data/extern.json → aletsch_szenarien
export const SCENARIO_SOURCE = 'Jouvet, G. & Huss, M. (2019): Future retreat of Great Aletsch Glacier. Journal of Glaciology 65 (253), 869-872.';

export const GLAMOS_SOURCE = { label: 'GLAMOS Daten, Release 2025 (Massenbilanz, Länge, Volumen)', labelEn: 'GLAMOS data, release 2025 (mass balance, length, volume)', url: 'https://doi.glamos.ch/index.html' };

// Live-Ticker (aus V5): Eisverlust aller Schweizer Gletscher seit 2000, hochgerechnet bis jetzt.
// Am Stichtag: 75.1 km³ (2000) − 45.1 km³ (Ende 2025) = 30 km³, plus rund 2.5 km³ im Jahr 2026.
// Danach 2.5 Mrd. m³ / 31.5 Mio. s ≈ 79 m³/s (Jahresmittel, Hochrechnung, kein Messwert).
export const TICKER = {
  startLossM3: 32.5e9,
  startDate: '2026-09-30T23:59:59+02:00',
  rateM3PerSecond: 79,
  sources: [
    { label: 'GLAMOS Zahlen 2025 (AFP)', labelEn: 'GLAMOS figures 2025 (AFP)', url: 'https://www.spacedaily.com/reports/Swiss_glaciers_shrank_by_a_quarter_in_past_decade_study_999.html' },
    { label: 'GLAMOS 2026 (Südostschweiz)', url: 'https://www.suedostschweiz.ch/schweiz-und-welt/hitzesommer-wieder-verheerendes-jahr-fuer-alpengletscher-2-2181453' },
    { label: 'Uni Freiburg, Gletscherjahr 2026', labelEn: 'University of Fribourg, glacier year 2026', url: 'https://www.unifr.ch/unicom/de/news-events/news/35266/die-schweizer-gletscher-verlieren-weitere-funf-prozent-ihres-volumens' },
  ],
};
