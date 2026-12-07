// Linien «vorheriger Personen» im Zungen-Diagramm (V9). SIMULIERT: Die Linien kommen nicht von echten Personen,
// sondern werden bei jedem Laden der Seite neu und zufällig erzeugt (Wunsch aus dem Feedback zu V8: drei Linien
// wie von den Personen vor dir, mit so vielen Varianten, dass es nicht auffällt). V8 speicherte echte Linien auf
// dem Server; das fällt weg.
//
// Jede Linie: Endpunkt = gemessene Veränderung × f (geschichtet gezogen, damit die drei verschieden sind), Form
// zufällig (gerade, beschleunigt, abflachend, S-Kurve, Plateau, kleiner Überschwinger), dazu Handschrift:
// geglättetes Zittern, manchmal ein Haken am Anfang, Werte auf ganze Jahre wie beim Zeichnen.
// Werte in Anzeigeeinheiten (m oder km, wie das Diagramm), ein Wert pro Jahr von Stichjahr+1 bis zur letzten Messung.

const gauss = (r) => { let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

const SHAPES = [
  (t) => t,                                                       // gerade
  (t, p) => t ** (1.3 + p * 1.2),                                 // beschleunigt
  (t, p) => 1 - (1 - t) ** (1.3 + p * 1.2),                       // abflachend
  (t) => t * t * (3 - 2 * t),                                     // S-Kurve
  (t, p) => { const a = 0.3 + p * 0.25, b = a + 0.2; return t < a ? (t / a) * 0.45 : t < b ? 0.45 + ((t - a) / (b - a)) * 0.08 : 0.53 + ((t - b) / (1 - b)) * 0.47; },   // mit Plateau
  (t, p) => Math.min(1.08, t * (1.1 + p * 0.15)) - Math.max(0, t - 0.85) * 0.5 * (p + 0.2),   // kleiner Überschwinger
  (t, p) => t + Math.sin(t * Math.PI * (2 + Math.round(p * 2))) * 0.04,   // leicht wellig
];

/** Drei zufällige Linien. lo = tiefster zeichenbarer Wert, top = höchster (wie guessAt in length.js) */
export function fakeStriche({ cut, last, cutV, real, lo, top }, r = Math.random) {
  const n = last - cut;
  const delta = real - cutV;
  // geschichtet: einer eher unter-, einer eher überschätzt, einer nahe dran, Reihenfolge zufällig
  const pools = [() => 1 + gauss(r) * 0.22, () => 0.6 + gauss(r) * 0.16, () => 1.5 + gauss(r) * 0.25];
  if (r() < 0.35) pools[r() < 0.5 ? 1 : 2] = () => 0.95 + gauss(r) * 0.3;     // manchmal zwei ähnliche
  const order = [0, 1, 2].sort(() => r() - 0.5);
  return order.map((k) => {
    const f = clamp(pools[k](), 0.12, 2.4);
    const end = clamp(cutV + delta * f, lo, top);
    const shape = SHAPES[Math.floor(r() * SHAPES.length)];
    const p = r();
    const jitter = Math.abs(delta) * (0.01 + r() * 0.04);
    const hook = r() < 0.25 ? (r() - 0.5) * Math.abs(delta) * 0.12 : 0;
    // Zittern: Zufall pro Jahr, mit gleitendem Mittel geglättet (eine Hand zieht nicht ruckartig)
    const raw = Array.from({ length: n + 2 }, () => gauss(r) * jitter);
    const smooth = raw.map((_, i) => (raw[Math.max(0, i - 1)] + raw[i] * 2 + raw[Math.min(raw.length - 1, i + 1)]) / 4);
    const vals = [];
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      let v = cutV + (end - cutV) * shape(t, p) + smooth[i] * Math.sin(Math.PI * t);
      if (i <= 2) v += hook * (1 - i / 3);
      vals.push(clamp(v, lo, top));
    }
    return vals;
  });
}
