// Zahlen, die NICHT aus den GLAMOS-Dateien kommen, jede mit Quelle (aus V2 übernommen).
// Wenn der offizielle GLAMOS Bericht 2026 erscheint: Werte hier abgleichen.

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

// Referenzobjekte für den Eiswürfel im Hero, in Metern (aus V2). w = Breite im Bild, h = Höhe,
// show = ab welcher Würfelkante (m) das Objekt einblendet.
export const REFERENCES = [
  { key: 'person', label: 'Mensch', labelEn: 'Person', w: 0.6, h: 1.75, show: 0 },
  { key: 'car', label: 'Auto', labelEn: 'Car', w: 4.5, h: 1.5, show: 0 },
  { key: 'bus', label: 'Bus', labelEn: 'Bus', w: 12, h: 3.2, show: 2.5 },
  { key: 'house', label: 'Einfamilienhaus', labelEn: 'Detached house', w: 10, h: 9, show: 5.5 },
  { key: 'block', label: 'Wohnblock', labelEn: 'Apartment block', w: 22, h: 16, show: 9 },
];

// Auto als Vergleich im Hero: Quader 4.5 × 1.8 × 1.5 m (Konzept V2)
export const CAR_M3 = 12;

// Modellrechnung Aletsch bis 2100: Jouvet & Huss (2019), siehe data/extern.json → aletsch_szenarien
export const SCENARIO_SOURCE = 'Jouvet, G. & Huss, M. (2019): Future retreat of Great Aletsch Glacier. Journal of Glaciology 65 (253), 869-872.';

export const CHAT_ENDPOINT = '/api/chat';
