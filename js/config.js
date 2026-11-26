// Alle Zahlen, die NICHT aus den GLAMOS Dateien kommen, stehen hier, jede mit Quelle.
// Wenn der offizielle GLAMOS Bericht 2026 erscheint: Werte hier abgleichen (offene Frage im Konzept).

export const TICKER = {
  // Verlust seit 2000 am Stichtag: 75.1 km³ (2000) − 45.1 km³ (Ende 2025) = 30 km³, plus rund 2.5 km³ im Jahr 2026
  startLossM3: 32.5e9,
  startDate: '2026-09-30T23:59:59+02:00',
  // 2.5 Mrd. m³ / 31.5 Mio. s ≈ 79 m³/s (Jahresmittel, Hochrechnung, kein Messwert)
  rateM3PerSecond: 79,
  // Juli–September 2026: rund 2200 Mrd. Liter Schmelzwasser ≈ 277 m³/s
  summerRateM3PerSecond: 277,
  sources: [
    { label: 'GLAMOS Zahlen 2025 (AFP)', labelEn: 'GLAMOS figures 2025 (AFP)', url: 'https://www.spacedaily.com/reports/Swiss_glaciers_shrank_by_a_quarter_in_past_decade_study_999.html' },
    { label: 'GLAMOS 2026 (Südostschweiz)', url: 'https://www.suedostschweiz.ch/schweiz-und-welt/hitzesommer-wieder-verheerendes-jahr-fuer-alpengletscher-2-2181453' },
    { label: 'Uni Freiburg, Gletscherjahr 2026', labelEn: 'University of Fribourg, glacier year 2026', url: 'https://www.unifr.ch/unicom/de/news-events/news/35266/die-schweizer-gletscher-verlieren-weitere-funf-prozent-ihres-volumens' },
  ],
};

// Referenzobjekte für den Eiswürfel, in Metern. w = Breite im Bild, h = Höhe für den Vergleich,
// show = ab welcher Würfelkante (m) das Objekt einblendet. Masse gerundet, Fussballfeld nach FIFA 105 × 68 m.
export const REFERENCES = [
  { key: 'person', label: 'Mensch', labelEn: 'Person', w: 0.6, h: 1.75, show: 0, phrase: 'höher als ein Mensch', phraseEn: 'taller than a person' },
  { key: 'car', label: 'Auto', labelEn: 'Car', w: 4.5, h: 1.5, show: 0, phrase: 'höher als ein Auto', phraseEn: 'taller than a car' },
  { key: 'bus', label: 'Bus', labelEn: 'Bus', w: 12, h: 3.2, show: 2.5, phrase: 'höher als ein Bus', phraseEn: 'taller than a bus' },
  { key: 'house', label: 'Einfamilienhaus', labelEn: 'Detached house', w: 10, h: 9, show: 5.5, phrase: 'höher als ein Einfamilienhaus', phraseEn: 'taller than a detached house' },
  { key: 'block', label: 'Wohnblock, 5 Stockwerke', labelEn: 'Apartment block, 5 storeys', w: 22, h: 16, show: 9, phrase: 'höher als ein fünfstöckiger Wohnblock', phraseEn: 'taller than a five-storey apartment block' },
  { key: 'field', label: 'Fussballfeld', labelEn: 'Football pitch', w: 105, h: 0.4, show: 18, phrase: null },
  { key: 'tower', label: 'Prime Tower', labelEn: 'Prime Tower', w: 38, h: 126, show: 55, phrase: 'höher als der Prime Tower in Zürich (126\u00a0m)', phraseEn: 'taller than the Prime Tower in Zurich (126\u00a0m)' },
  { key: 'dam', label: 'Staumauer Grande Dixence', labelEn: 'Grande Dixence dam', w: 935, h: 285, show: 130, phrase: 'höher als die Staumauer der Grande Dixence (285\u00a0m)', phraseEn: 'taller than the Grande Dixence dam (285\u00a0m)' },
];

// Vergleichsgrössen für den Text in Kapitel 2, in m³ (gleiche Objekte wie in der Grafik)
export const VOLUMES = {
  car: 12,            // Quader 4.5 × 1.8 × 1.5 m (Konzept)
  bus: 100,           // grob gerechnet: 12 × 2.55 × 3.2 m
  house: 600,         // grob gerechnet: Einfamilienhaus mit Satteldach, 10 × 8 m Grundfläche
  block: 4200,        // grob gerechnet: 22 × 12 × 16 m
  fieldArea: 105 * 68, // m², Fussballfeld
  towerHeight: 126,   // m, Prime Tower
  damConcrete: 6e6,   // Beton in der Staumauer Grande Dixence
  lake: 400e6,        // Speichervolumen Lac des Dix
};

export const SCALE_SOURCES = [
  { label: 'Grande Dixence, technische Broschüre', labelEn: 'Grande Dixence, technical brochure (in German)', url: 'https://grande-dixence.ch/files/GD_Brochure_technique_A5_DE_BD.pdf' },
  { label: 'Historisches Lexikon, Grande Dixence', labelEn: 'Historical Dictionary of Switzerland, Grande Dixence (in German)', url: 'https://hls-dhs-dss.ch/de/articles/041946/' },
];

// Zeitstufen für Kapitel 2 (Sekunden). Der Scroll läuft logarithmisch durch diese Spanne.
export const SCALE_SPAN = { from: 1, to: 365.25 * 24 * 3600 };

export const GLACIER_ORDER = ['aletsch', 'clariden', 'gries', 'griessfirn'];

// Was der Chat-Server ist. Leer = gleiche Herkunft wie die Seite (node server.js).
export const CHAT_ENDPOINT = '/api/chat';
