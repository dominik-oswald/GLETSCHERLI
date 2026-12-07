// Zahlen, die NICHT aus den GLAMOS-Dateien kommen, jede mit Quelle.
// Alles andere rechnet scripts/analyse.py aus den GLAMOS-CSVs (data/<gletscher>.json).

// Referenzobjekte für den Eiswürfel (aus V2), in Metern. w = Breite im Bild, h = Höhe für den Vergleich,
// show = ab welcher Würfelkante (m) das Objekt einblendet. Masse gerundet.
// V10: Bundeshaus statt Olympiabecken (Feedback: ein Vergleich, der Höhe zeigt und räumlich wirkt). Schräg gezeichnet
// wie der Würfel; die Silhouette ist schematisch, belegt ist nur das Volumen (VOLUMES.bundeshaus), darum kein
// Satz «höher als». Burj Khalifa (828 m, CTBUH) nur im letzten Schritt des Massstabs (show: nie von selbst).
export const REFERENCES = [
  { key: 'person', label: 'Mensch', labelEn: 'Person', w: 0.6, h: 1.75, show: 0, phrase: 'höher als ein Mensch', phraseEn: 'taller than a person' },
  { key: 'car', label: 'Auto', labelEn: 'Car', w: 4.5, h: 1.5, show: 0, phrase: 'höher als ein Auto', phraseEn: 'taller than a car' },
  { key: 'bus', label: 'Bus', labelEn: 'Bus', w: 12, h: 3.2, show: 2.5, phrase: 'höher als ein Bus', phraseEn: 'taller than a bus' },
  { key: 'house', label: 'Einfamilienhaus', labelEn: 'Detached house', w: 10, h: 9, show: 5.5, phrase: 'höher als ein Einfamilienhaus', phraseEn: 'taller than a detached house' },
  { key: 'block', label: 'Wohnblock, 5 Stockwerke', labelEn: 'Apartment block, 5 storeys', w: 22, h: 16, show: 9, phrase: 'höher als ein fünfstöckiger Wohnblock', phraseEn: 'taller than a five-storey apartment block' },
  { key: 'bundeshaus', label: 'Bundeshaus, Bern', labelEn: 'Federal Palace, Bern', w: 104, h: 64, show: 30, phrase: null },
  { key: 'tower', label: 'Prime Tower', labelEn: 'Prime Tower', w: 38, h: 126, show: 55, phrase: 'höher als der Prime Tower in Zürich (126 m)', phraseEn: 'taller than the Prime Tower in Zurich (126 m)' },
  { key: 'dam', label: 'Staumauer Grande Dixence', labelEn: 'Grande Dixence dam', w: 935, h: 285, show: 130, phrase: 'höher als die Staumauer der Grande Dixence (285 m)', phraseEn: 'taller than the Grande Dixence dam (285 m)' },
  { key: 'burj', label: 'Burj Khalifa, 828 m', labelEn: 'Burj Khalifa, 828 m', w: 90, h: 828, show: 1e9, phrase: null },
];

// Vergleichsgrössen für die Texte, in m³ (gleiche Objekte wie in der Grafik, aus V2)
export const VOLUMES = {
  car: 12,             // Quader 4.5 × 1.8 × 1.5 m (Konzept V2)
  bus: 100,            // grob gerechnet: 12 × 2.55 × 3.2 m
  house: 600,          // grob gerechnet: Einfamilienhaus mit Satteldach, 10 × 8 m Grundfläche
  block: 4200,         // grob gerechnet: 22 × 12 × 16 m
  bundeshaus: 120000,  // m³, Parlamentsgebäude Bern, Gebäudevolumen nach SIA 416 (BBL, Bautendokumentation 11/2008)
  burj: 828,           // m, Höhe Burj Khalifa (CTBUH)
  towerHeight: 126,    // m, Prime Tower
  damConcrete: 6e6,    // Beton in der Staumauer Grande Dixence
  lake: 400e6,         // Speichervolumen Lac des Dix
};

export const SCALE_SOURCES = [
  { label: 'Grande Dixence, technische Broschüre', labelEn: 'Grande Dixence, technical brochure (in German)', url: 'https://grande-dixence.ch/files/GD_Brochure_technique_A5_DE_BD.pdf' },
  { label: 'Historisches Lexikon, Grande Dixence', labelEn: 'Historical Dictionary of Switzerland, Grande Dixence (in German)', url: 'https://hls-dhs-dss.ch/de/articles/041946/' },
  { label: 'BBL, Bautendokumentation 11/2008: Parlamentsgebäude Bern, Gebäudevolumen 120’000 m³', labelEn: 'Swiss Federal Office for Buildings and Logistics, 2008: Federal Palace, building volume 120,000 m³ (in German)', url: 'https://www.bbl.admin.ch/dam/de/sd-web/ZVM9jCPnMRDv/20081101_Bern,%20Bundesplatz%203,%20Modernisierung%20Parlamentsgeb%C3%A4ude_DE.pdf' },
  { label: 'CTBUH Skyscraper Center: Burj Khalifa, 828 m', url: 'https://www.skyscrapercenter.com/building/burj-khalifa/3' },
  { label: 'Huss (2013): Dichte für die Umrechnung Wasser in Eis, 850 kg/m³', labelEn: 'Huss (2013): density for converting water to ice, 850 kg/m³', url: 'https://doi.org/10.5194/tc-7-877-2013' },
];

// Zeitstufen im Kapitel «Ein Jahr im Massstab» (Sekunden). Der Scroll läuft logarithmisch durch diese Spanne.
export const SCALE_SPAN = { from: 1, to: 365.25 * 24 * 3600 };

// Modellrechnung Aletsch bis 2100: Jouvet & Huss (2019), Werte in data/extern.json → aletsch_szenarien
export const SCENARIO_SOURCE = 'Jouvet, G. & Huss, M. (2019): Future retreat of Great Aletsch Glacier. Journal of Glaciology 65 (253), 869-872.';

// V8: Saharastaub 2022 (Feedback). UZH Geographisches Institut, 28.09.2022: Staub zwischen März und Mai, färbt den
// Schnee gelb-bräunlich, er reflektiert weniger Sonne und schmilzt schneller. Dazu Schneearmut und Hitzewellen ab Mai.
export const DUST_SOURCE = { label: 'UZH Geographisches Institut (28.09.2022): Rekordhohe Schweizer Gletscherschmelze 2022', labelEn: 'UZH Department of Geography (28 Sep 2022): record Swiss glacier melt 2022 (in German)', url: 'https://www.geo.uzh.ch/de/news/2022/schweizer-gletscherschmelze-2022.html' };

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

// ---------- V7

// Steckbrief: Ort und Region (Gletscherliste GLAMOS, Lage auf der Landeskarte swisstopo). wappen = Kantonskürzel.
export const PLACES = {
  aletsch: { wappen: ['VS'], ort: 'Wallis, Berner Alpen', ortEn: 'Valais, Bernese Alps', near: 'Riederalp, Bettmeralp, Fiesch' },
  silvretta: { wappen: ['GR'], ort: 'Graubünden, Silvretta', ortEn: 'Grisons, Silvretta range', near: 'Klosters' },
  clariden: { wappen: ['GL', 'UR'], ort: 'Glarus und Uri, Glarner Alpen', ortEn: 'Glarus and Uri, Glarus Alps', near: 'Klausenpass, Linthal' },
  pizol: { wappen: ['SG'], ort: 'St. Gallen, Pizolgebiet', ortEn: 'St. Gallen, Pizol area', near: 'Bad Ragaz, Wangs' },
};
export const CANTON = { VS: ['Wallis', 'Valais'], GR: ['Graubünden', 'Grisons'], GL: ['Glarus', 'Glarus'], UR: ['Uri', 'Uri'], SG: ['St. Gallen', 'St. Gallen'] };

export const MAP_SOURCES = [
  { label: 'Landeskarte swissTLM3D grau, © swisstopo', labelEn: 'National map swissTLM3D grey, © swisstopo', url: 'https://www.swisstopo.admin.ch/de/landeskarten-swisstlm3d' },
  { label: 'Gletscherumrisse: Schweizer Gletscherinventar SGI2016 (GLAMOS), Linsbauer et al. (2021)', labelEn: 'Glacier outlines: Swiss Glacier Inventory SGI2016 (GLAMOS), Linsbauer et al. (2021)', url: 'https://doi.org/10.3389/feart.2021.704189' },
  { label: 'Relief: swissALTI3D Reliefschattierung, © swisstopo', labelEn: 'Relief: swissALTI3D hillshade, © swisstopo', url: 'https://www.swisstopo.admin.ch/de/hoehenmodell-swissalti3d' },
  { label: 'Kantonswappen: Wikimedia Commons (gemeinfrei)', labelEn: 'Cantonal coats of arms: Wikimedia Commons (public domain)', url: 'https://commons.wikimedia.org/wiki/Category:SVG_coats_of_arms_of_cantons_of_Switzerland' },
];

// Lebenserwartung: GloGEM pro Gletscher (scripts/szenarien.py → data/szenarien.json). Ampel nach IPCC-Szenario.
export const SSP = [
  { key: 'ssp126', color: 'var(--ssp-green)', name: 'Pariser Ziele', nameEn: 'Paris targets', ipcc: 'SSP1-2.6', what: 'Starker Klimaschutz, rund 1.8 °C Erwärmung bis Ende Jahrhundert, nahe am Ziel von Paris (deutlich unter 2 °C).', whatEn: 'Strong climate action, about 1.8 °C of warming by the end of the century, close to the Paris goal (well below 2 °C).' },
  { key: 'ssp245', color: 'var(--ssp-orange)', name: 'Mittel', nameEn: 'Middle road', ipcc: 'SSP2-4.5', what: 'Klimaschutz etwa wie heute, rund 2.7 °C Erwärmung bis Ende Jahrhundert.', whatEn: 'Climate policy roughly as today, about 2.7 °C of warming by the end of the century.' },
  { key: 'ssp585', color: 'var(--ssp-red)', name: 'Worst Case', nameEn: 'Worst case', ipcc: 'SSP5-8.5', what: 'Sehr hohe Emissionen, rund 4.4 °C Erwärmung bis Ende Jahrhundert.', whatEn: 'Very high emissions, about 4.4 °C of warming by the end of the century.' },
];
export const SSP_SOURCES = [
  { label: 'Zekollari et al. (2024): Gletscher unter CMIP6-Szenarien, The Cryosphere 18', labelEn: 'Zekollari et al. (2024): glaciers under CMIP6 scenarios, The Cryosphere 18', url: 'https://doi.org/10.5194/tc-18-5045-2024' },
  { label: 'GloGEM CMIP6, Projektionen pro Gletscher (Zenodo)', labelEn: 'GloGEM CMIP6, per-glacier projections (Zenodo)', url: 'https://doi.org/10.5281/zenodo.17632573' },
  { label: 'IPCC AR6, Szenarien SSP (Zusammenfassung)', labelEn: 'IPCC AR6, SSP scenarios (summary)', url: 'https://www.ipcc.ch/report/ar6/wg1/chapter/summary-for-policymakers/' },
];
// Erwärmung je Szenario: IPCC AR6 WG1 SPM, Tabelle SPM.1 (beste Schätzung 2081–2100 gegenüber 1850–1900):
// SSP1-2.6 1.8 °C, SSP2-4.5 2.7 °C, SSP5-8.5 4.4 °C.

// Ticker-Unterseite: Wasser statt Eis (× 0.85) und Vergleiche. Grössen gerundet, mit Quelle.
export const WATER = {
  iceToWater: 0.85,          // 1 m³ Eis → 0.85 m³ Wasser (Dichte 850 kg/m³, Huss 2013)
  bathtub: 0.15,             // m³, volle Badewanne (rund 150 Liter)
  pool: 2500,                // m³, Olympiabecken 50 × 25 × 2 m (FINA-Mindestmass)
  zurichsee: 3.83e9,         // m³, Zürichsee mit Obersee: 3.364 km³ (Kanton Zürich) + 0.47 km³ (Kanton St. Gallen)
  bodensee: 48e9,            // m³, Bodensee (IGKB)
  sources: [
    { label: 'Zürichsee: 3.36 km³ (Kanton Zürich, Seen-Jahresbericht)', labelEn: 'Lake Zurich: 3.36 km³ (Canton of Zurich, lake report)', url: 'https://hydroproweb.zh.ch/Karten/JB%20Chemie%20Seen/Dokumente/01_Be.pdf' },
    { label: 'Zürich-Obersee: 0.47 km³ (Kanton St. Gallen)', labelEn: 'Upper Lake Zurich: 0.47 km³ (Canton of St. Gallen)', url: 'https://www.sg.ch/umwelt-natur/wasser/seen---weiher/gewaesserqualitaet/zuerich-obersee.html' },
    { label: 'Bodensee: 48 km³ (Bodensee, Zahlen und Fakten)', labelEn: 'Lake Constance: 48 km³ (facts and figures)', url: 'https://www.bodensee.de/region/facts-figures' },
  ],
};
