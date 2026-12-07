// Hero (V7): Berge und Wolken als Kulissen in three.js, nach dem Style Sheet «Berg Hero nach Tres Mares»
// und der «Berg Hero Studie». Kein 3D-Modell: flache Bilder stehen hintereinander im Raum.
// V7: Der Himmel ist durchsichtig (DOM dahinter, mit dem Liveticker). Beim Scrollen zoomt die Kamera heraus,
// die Kette steigt auf. Unter jedem der vier Gipfel liegt ein Gletscher (Firnbecken und Zunge), so gross wie
// seine Fläche (log), der Pizol nur als grauer Rest. Hover hebt einen Gletscher mit rotem Umriss hervor.
//
//   Tiefe 0.20  Himmel und ferne Kette        0.65  Wolken Mitte
//         0.35  Wolken hinten                 0.80  Hauptkette mit Höhenkarte (eigener Shader)
//         0.50  mittlere Kette                0.90 / 1.00  Wolken vorne,  1.20  Nebelbank
//
// Die Hauptkette hat vier Gipfel, einen pro Gletscher, von West nach Ost. Ihre Höhe folgt dem höchsten
// Punkt des Gletschers (GLAMOS, data/<slug>.json → v6.hero.h_max_m). Über jedem Gipfel steht ein Knopf.
// Alles ist aus Rauschen gerechnet, mit festem Startwert: Jeder Besuch sieht dieselben Berge.
// Auflösung: Die Hauptkette wird einmal auf der Grafikkarte gerechnet («gebacken»), so breit, wie sie auf
// diesem Bildschirm erscheint (bis 4096 px). Danach kostet jedes Bild nur noch einen Texturzugriff.

import * as THREE from 'three';
import { clamp, prefersReducedMotion, cssRgb } from './util.js';

const SEED = 20261130;
const ASPECT = 0.4;              // Höhe ÷ Breite jeder Kulisse, wie im Original (3200 × 1282)
const CAM_Z = 2800;
const P = {                      // Farbwelt «Gletscher» aus der Studie
  sky0: '#c9d9e6', sky1: '#eef4f8', far: '#b6c9d7', mid: '#93abbd',
  dark: [52, 53, 57], lit: [152, 150, 148], mist: '#f3f7fa', snow: 1, snowCol: [244, 248, 252],
};

// ---------- Zufall und Rauschen
function rng(seed) { return () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function noise(r) {
  const p = new Uint16Array(512), v = new Float32Array(256);
  for (let i = 0; i < 256; i++) { p[i] = i; v[i] = r(); }
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = p[i]; p[i] = p[j]; p[j] = t; }
  for (let i = 0; i < 256; i++) p[i + 256] = p[i];
  const f = (t) => t * t * (3 - 2 * t);
  const n1 = (x) => { const xi = Math.floor(x), a = v[p[xi & 255]], b = v[p[(xi + 1) & 255]]; return a + (b - a) * f(x - xi); };
  const n2 = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), u = f(x - xi), w = f(y - yi); const hh = (i, j) => v[p[p[i & 255] + (j & 255)]]; const a = hh(xi, yi), b = hh(xi + 1, yi), c = hh(xi, yi + 1), d = hh(xi + 1, yi + 1); return a + (b - a) * u + (c - a) * w + (a - b - c + d) * u * w; };
  const fbm1 = (x, o) => { let s = 0, a = 0.5, q = 1; for (let i = 0; i < o; i++) { s += a * n1(x * q); q *= 2; a *= 0.5; } return s; };
  const fbm2 = (x, y, o) => { let s = 0, a = 0.5, q = 1; for (let i = 0; i < o; i++) { s += a * n2(x * q, y * q); q *= 2.03; a *= 0.5; } return s; };
  return { n1, n2, fbm1, fbm2 };
}
const mix = (a, b, t) => a + (b - a) * t;
const lerpU = mix;
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const cv = (w) => { const c = document.createElement('canvas'); c.width = w; c.height = Math.round(w * ASPECT); return c; };

/** Höhe 0..1 pro Spalte. peaks: [{u, h, w}] setzt Gipfel an feste Stellen. */
function ridgeLine(N, o, peaks, W) {
  const r = new Float32Array(W);
  for (let x = 0; x < W; x++) {
    const u = x / W;
    let v = o.base + N.fbm1(u * o.freq + o.off, 5) * o.amp + (1 - Math.abs(2 * N.n1(u * 22 + o.off) - 1)) * 0.03;
    if (o.peak != null) v += Math.exp(-(((u - o.peak) / o.width) ** 2)) * o.peakH;
    if (o.jag) v += o.jag * (1 - Math.abs(2 * N.fbm1(u * o.jf + o.off + 5, 4) - 1)) ** 2;   // spitze Gipfel
    for (const pk of peaks) v += Math.exp(-(((u - pk.u) / pk.w) ** 2)) * pk.h;
    r[x] = v;
  }
  return r;
}
// Gratlinien der hinteren Kulissen (wie in der Studie). Das Bild rechnet BAKE_FS, mit mehr Dunst.
const BACK_RIDGE = { base: 0.13, freq: 3, off: 40, amp: 0.11, peak: 0.3, width: 0.25, peakH: 0.05, jag: 0.09, jf: 9 };
const MID_RIDGE = { base: 0.05, freq: 4, off: 90, amp: 0.14, peak: 0.7, width: 0.16, peakH: 0.05, jag: 0.07, jf: 12 };

/**
 * Vorderste Kette (V7): vier einzelne Berge statt einer durchgehenden Kette. Jeder Berg ist ein Kegel mit
 * gezacktem Grat und einer Schulter, dazwischen liegen tiefe Täler. So steht jeder Gletscher auf seinem eigenen
 * Berg. peaks: [{ u Mitte, h Höhe, w halbe Breite }]. Gibt Grat (eine Höhe pro Spalte) und Gipfelpunkte zurück.
 */
function makeFrontRidge(N, peaks, W) {
  const r = new Float32Array(W);
  const sides = peaks.map((pk, i) => ({
    l: pk.w * (0.85 + 0.3 * N.n1(i * 7.3 + 1)), r: pk.w * (0.85 + 0.3 * N.n1(i * 5.1 + 9)), sh: i % 2 ? -1 : 1,
    pl: 0.9 + 0.5 * N.n1(i * 3.7 + 4), pr: 0.9 + 0.5 * N.n1(i * 2.9 + 12),    // Flanke gewölbt (0.9) bis hohl (1.4)
  }));
  for (let x = 0; x < W; x++) {
    const u = x / W;
    // Talboden: tief und ruhig
    let v = 0.06 + N.fbm1(u * 3 + 11, 4) * 0.06;
    for (let i = 0; i < peaks.length; i++) {
      const pk = peaks[i], sd = sides[i], d = u - pk.u, w = d < 0 ? sd.l : sd.r;
      const t = Math.abs(d) / w;
      if (t >= 1) continue;
      // Berg: jede Flanke anders gewölbt; auf einer Seite ein Nebengipfel, auf der anderen eine Kerbe
      let shape = Math.pow(1 - t, d < 0 ? sd.pl : sd.pr);
      if (Math.sign(d) === sd.sh) shape += 0.17 * Math.exp(-(((t - 0.42) / 0.11) ** 2));
      else shape += 0.07 * Math.exp(-(((t - 0.2) / 0.05) ** 2)) - 0.07 * Math.exp(-(((t - 0.33) / 0.07) ** 2));   // Nebengipfel, dann Kerbe
      shape *= 1 + (N.fbm1(u * 11 + i * 9, 4) - 0.5) * 0.4 * t;      // unregelmässige Flanken
      // gezackter Grat, oben mehr Zacken
      const crest = (N.fbm1(u * 24 + i * 13, 5) - 0.5) * 0.09 * (0.3 + shape) + (1 - Math.abs(2 * N.n1(u * 70 + i * 3) - 1)) * 0.016 * shape;
      v = Math.max(v, 0.06 + pk.h * shape + crest);
    }
    r[x] = v;
  }
  // genaue Gipfel: höchste Spalte in der Nähe der gewünschten Stelle
  // Suchbereich nie bis zum Nachbarberg (sonst findet ein kleiner Berg den Hang des grossen daneben)
  const gapU = peaks.length > 1 ? Math.abs(peaks[1].u - peaks[0].u) : 1;
  const tops = peaks.map((pk) => {
    let best = Math.round(pk.u * W);
    const span = Math.round(Math.min(pk.w * 0.6, gapU * 0.3) * W);
    for (let x = Math.max(0, best - span); x < Math.min(W, best + span); x++) if (r[x] > r[best]) best = x;
    return { u: best / W, r: r[best] };
  });
  return { r, tops };
}

// Fels als Shader, für alle drei Ketten (pro Pixel auf der Grafikkarte, einmal beim Laden):
//  - Rippen und Rinnen laufen in der Falllinie vom Grat nach unten
//  - Schichtbänder geben Felsstufen; dort und in flachen Stellen bleibt Schnee liegen
//  - Licht von links oben auf die Normale der Felsoberfläche, dunkle Rinnen (Umgebungsverdeckung)
//  - Dunst: hintere Ketten verblassen zum Himmel, unten liegt Nebel
// uMode 0 = Farbe + Maske (Alpha), uMode 1 = Höhenkarte für die Maus-Parallaxe (nur Hauptkette).
const BAKE_FS = `
uniform sampler2D uRidge; uniform float uRW; uniform vec2 uRes; uniform vec4 uPk, uPw; uniform int uMode;
uniform vec3 uDark, uLit, uSnow, uShade, uMist, uSky0, uSky1;
uniform float uHaze, uScale, uSeed, uSky, uSnowLine, uMistOn, uMistY;
uniform vec4 uGa[4], uGb[4]; uniform int uGN;
varying vec2 vUv;
float hash(vec2 p){
  uvec2 q = uvec2(ivec2(p) + ivec2(8192));
  uint h = q.x * 1597334677u ^ q.y * 3812015801u;
  h ^= h >> 16; h *= 2246822519u; h ^= h >> 13; h *= 3266489917u; h ^= h >> 16;
  return float(h) / 4294967295.;
}
float n2(vec2 p){
  vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f);
  float a = hash(i), b = hash(i + vec2(1, 0)), c = hash(i + vec2(0, 1)), d = hash(i + vec2(1, 1));
  return a + (b - a) * u.x + (c - a) * u.y + (a - b - c + d) * u.x * u.y;
}
float fbm(vec2 p, int o){ float s = 0., a = .5; for (int i = 0; i < 8; i++) { if (i >= o) break; s += a * n2(p); p = p * 2.03 + vec2(1.7, 9.2); a *= .5; } return s; }
// Grate: «ridged» Rauschen mit weichem Betrag (grobe Oktaven rund, feine scharf)
float ridged(vec2 p){
  float s = 0., a = .55, w = 1.;
  for (int i = 0; i < 6; i++) {
    float t = 2. * n2(p) - 1., k = .05 * a;
    float n = 1. - sqrt(t * t + k) + sqrt(k); n *= n * w;
    w = smoothstep(0., 1., n * 1.6);
    s += a * n; p = p * 2.11 + vec2(3.1, 7.7); a *= .5;
  }
  return s;
}
// Grat (Höhe 0..1 von unten) an der Stelle u, linear zwischen den Spalten
float ridgeAt(float u){
  float x = clamp(u, 0., 1.) * uRW - .5, i = floor(x);
  float a = texelFetch(uRidge, ivec2(int(clamp(i, 0., uRW - 1.)), 0), 0).r;
  float b = texelFetch(uRidge, ivec2(int(clamp(i + 1., 0., uRW - 1.)), 0), 0).r;
  return mix(a, b, fract(x));
}
// Gletscher (V7): uGa = (u oben, yf oben, Breite oben in u, Länge in yf), uGb = (Krümmung, Seed, Schutt, Mittelmoräne)
// Rückgabe: x = Deckung 0..1, y = Lage entlang (0 Firn oben … 1 Zungenende), z = quer (-1..1), w = Nummer 1..4
vec4 glacier(vec2 q, out vec4 B){
  vec4 best = vec4(0.); B = vec4(0.);
  for (int i = 0; i < 4; i++) {
    if (i >= uGN) break;
    vec4 A = uGa[i], b = uGb[i];
    float t = (q.y - A.y) / A.w;
    if (t < -.35 || t > 1.15) continue;
    float tc = clamp(t, 0., 1.);
    float cx = A.x + b.x * sin(tc * 2.4 + b.y) * tc;
    float w = A.z * mix(.55, 1., smoothstep(0., .28, tc)) * mix(1., .32, smoothstep(.35, .88, tc));   // Kar oben, Zunge unten
    w *= 1. + (fbm(vec2(q.x * 46. + b.y * 3., q.y * 22.), 3) - .5) * .5;
    float s = (q.x - cx) / w;
    float top = smoothstep(-.3, .06, t);    // oben weich auslaufen (keine Kante, wo der Grat höher liegt)
    float snout = 1. - smoothstep(.9, 1., t + s * s * .2);
    float m = (1. - smoothstep(.9, 1., abs(s))) * top * snout;   // scharfer Eisrand
    if (m > best.x) { best = vec4(m, tc, s, float(i + 1)); B = b; }
  }
  return best;
}
// Felsoberfläche: x = Höhe (zum Betrachter), y = Rippe (1) oder Rinne (0), z = Feinkorn
vec3 rock(vec2 q){
  float d = ridgeAt(q.x) - (1. - q.y);                                       // Tiefe unter dem Grat
  vec2 b = vec2(q.x * uScale, d * uScale) + uSeed;
  vec2 w = vec2(fbm(b * vec2(9., 4.), 4), fbm(b * vec2(9., 4.) + 7.3, 4)) - .5;
  float ribs = ridged(vec2(b.x * 30. + w.x * 1.4, b.y * 5. + w.y * .8));         // grosse Rippen, Rinnen
  float ribs2 = ridged(vec2(b.x * 78. + w.y * 2.2, b.y * 15. + w.x * 1.3));      // kleine, gebrochen
  float mass = fbm(vec2(b.x * 6., b.y * 3.) + 11., 5);
  // Felsbänder: schräge Schichten als Stufen (Terrassen) – darauf bleibt Schnee liegen
  float st = b.y * 8. + b.x * 2.2 + mass * 2.2 + w.x * .8;
  float terr = floor(st) + smoothstep(.62, .98, fract(st));
  float grain = fbm(vec2(b.x * 120., b.y * 52.), 3);
  return vec3(ribs * .36 + ribs2 * .15 + mass * .26 + terr * .045 + grain * .05, ribs * .7 + ribs2 * .3, grain);
}
void main(){
  float u = vUv.x, yf = 1. - vUv.y;
  vec3 R = rock(vec2(u, yf));
  vec4 GB;
  vec4 Gl = uGN > 0 ? glacier(vec2(u, yf), GB) : vec4(0.);
  if (uMode == 1) {
    float near = 0.;
    for (int i = 0; i < 4; i++) { float t = (u - uPk[i]) / .09; near = max(near, exp(-t * t)); }
    // R: Höhe für die Maus-Parallaxe, G: Gletschernummer / 8 (für den Umriss beim Hover)
    gl_FragColor = vec4(clamp(.2 + yf * .65 + (R.x - .45) * .3 + near * .15, 0., 1.), Gl.x > .5 ? Gl.w / 8. : 0., 0., 1.);
    return;
  }
  float r = ridgeAt(u);
  float below = yf - 1. + r;                         // > 0 unter dem Grat
  float a = clamp(below * uRes.y + 1., 0., 1.);      // 1 Pixel Kantenglättung
  // Normale aus der Höhe (Bildschirm: x nach rechts, y nach oben, z zum Betrachter)
  vec2 e = vec2(1. / uRes.x, 1. / uRes.y) * 1.5;
  float hx = rock(vec2(u + e.x, yf)).x, hy = rock(vec2(u, yf - e.y)).x;
  float k = .045 / uScale;
  vec3 n = normalize(vec3(-(hx - R.x) / e.x * k, -(hy - R.x) / e.y * k * .4, 1.));
  float sl = (ridgeAt(u + .015) - ridgeAt(u - .015)) / .03;
  vec3 Ld = normalize(vec3(-.62, .5, .6));
  float lam = clamp(dot(n, Ld) * .8 + .32 + clamp(sl * .05, -.18, .18), 0., 1.);
  float ao = mix(.62, 1., smoothstep(.08, .42, R.y));
  // Licht pro Berg (nur vorderste Kette): Sonne von links. Linke Flanke im Licht, rechte im Schatten, dazwischen
  // ein Grat, der sich vom Gipfel nach unten schlängelt. An den Sätteln mischen sich die Nachbarn weich.
  float flank = 1.;
  if (uGN > 0) {
    float sw = 0., sf = 0.;
    for (int i = 0; i < 4; i++) {
      float t = (u - uPk[i]) / uPw[i];
      float wt = pow(max(0., 1. - abs(t)), 2.);
      if (wt <= 0.) continue;
      float depth = max(0., yf - (1. - ridgeAt(uPk[i])));
      float ar = (fbm(vec2(yf * 8. + float(i) * 5., 1.3 + float(i)), 3) - .5) * .5 * clamp(depth * 5., 0., 1.);
      float side = smoothstep(-.025, .025, t - ar);
      float Lf = mix(1.1 - .1 * clamp(-t, 0., 1.), .6 + .14 * clamp(t, 0., 1.), side);
      sw += wt; sf += wt * Lf;
    }
    flank = sw > 0. ? sf / sw : 1.;
  }
  vec3 c = mix(uDark, uLit, lam * ao) * flank;
  // Schnee: oben mehr, auf nach oben zeigenden Stellen (Stufen, Bänder), in hohen Rinnen
  float alt = clamp((uSnowLine - yf) * 3.2 + .5, 0., 1.);
  float snow = smoothstep(.42, .62, n.y * 1.6 + alt * .55 + (R.z - .5) * .35 + (1. - smoothstep(.1, .45, R.y)) * .25 * alt - (1. - alt) * .5);
  vec3 sc = mix(uShade * mix(.82, 1., clamp(flank, 0., 1.)), uSnow, clamp(dot(n, Ld) * .9 + .45 - (1. - flank) * 1.4, 0., 1.));
  c = mix(c, sc, snow);
  // Gletschereis: glatt, weiss bis eisblau, Querspalten, dunkle Seitenmoränen, beim Aletsch Mittelmoränen
  if (Gl.x > 0.) {
    float ice = fbm(vec2(u * 70., yf * 34.) + Gl.w * 7., 4);
    float ice2 = fbm(vec2(u * 170., yf * 64.) + Gl.w * 3., 3);
    // Helligkeit: Licht pro Berg, das Eis wölbt sich quer, dazu Wellen und die Form darunter
    float l2 = clamp(.66 + (ice - .5) * .4 + (ice2 - .5) * .18 - Gl.z * .12 + (lam - .5) * .3 + (flank - 1.) * .95, 0., 1.);
    // aus der Ferne grauweiss; nur im Schatten und in Spalten bläulich
    vec3 ic = mix(vec3(.56, .6, .65), vec3(.92, .94, .955), l2);
    ic *= mix(vec3(1.), vec3(.97, .99, 1.01), smoothstep(.35, .8, Gl.y));   // Zehrzone: Eis kaum merklich kühl
    // Fliesslinien längs der Zunge (Schichten, Schmutzbänder), sehr fein
    ic += (fbm(vec2(Gl.z * 10. + Gl.w * 4., Gl.y * 2.5), 3) - .5) * .07 * smoothstep(.3, .6, Gl.y);
    // Spalten: kurze, unregelmässige Risse quer zur Fliessrichtung, vor allem im Bruch (Mitte)
    float ph = Gl.y * 44. + fbm(vec2(u * 30., yf * 12.), 3) * 10. + Gl.z * Gl.z * 5.;
    float brk = smoothstep(.45, .65, fbm(vec2(u * 110., yf * 12.) + 3., 3));
    float crev = smoothstep(.95, .995, sin(ph)) * brk * smoothstep(.3, .45, Gl.y) * (1. - smoothstep(.75, .95, Gl.y)) * (1. - smoothstep(.45, .8, abs(Gl.z)));
    ic = mix(ic, vec3(.4, .43, .47), crev * .35);   // Spalten: dunkle, feine Schatten, kaum blau
    // Nährgebiet oben: Schnee (mit dem Licht des Bergs)
    float firn = 1. - smoothstep(.12, .5, Gl.y);
    ic = mix(ic, sc, firn * .9);
    // Zunge unten: graues, schmutziges Eis
    ic = mix(ic, vec3(.56, .57, .58) + (R.z - .5) * .1, smoothstep(.72, 1., Gl.y) * .45);
    float mor = smoothstep(.72, .97, abs(Gl.z)) * smoothstep(.2, .45, Gl.y);
    float med = GB.w * (1. - smoothstep(0., .05, abs(abs(Gl.z) - .32))) * smoothstep(.3, .55, Gl.y) * (.6 + ice2 * .5);
    ic = mix(ic, vec3(.4, .39, .38) * mix(.75, 1., flank) + (R.z - .5) * .12, clamp(mor * .7 + med * .6, 0., 1.));
    ic = mix(ic, vec3(.5, .5, .5) + (R.z - .5) * .18, GB.z * .65);
    c = mix(c, ic, Gl.x * mix(.6, 1., smoothstep(.1, .35, Gl.y)));
  }
  // Dunst: hintere Ketten zum Himmel hin, unten heller
  // Luftperspektive: hintere Ketten nur am Grat klar, nach unten verschwinden sie im Dunst
  vec3 sky = mix(uSky0, uSky1, yf);
  c = mix(c, sky, uHaze > 0. ? clamp(uHaze + below * (1. - uHaze) * 3.2, 0., .96) : 0.);
  float m = uMistOn * (pow(clamp((yf - uMistY) / (1. - uMistY), 0., 1.), 1.4) * .9 + clamp(1. - below * 40., 0., 1.) * .1);
  c = mix(c, uMist, m);
  if (uSky > .5) { gl_FragColor = vec4(mix(sky, c, a), 1.); return; }
  gl_FragColor = vec4(c, a);
}`;

function makeCloud(r) {
  const CW = 1024, CH = 392, c = document.createElement('canvas'); c.width = CW; c.height = CH; const x = c.getContext('2d');
  const puff = (px, py, rad, a, hard) => {
    // nie über den Rand der Textur hinaus, sonst entsteht im Bild eine gerade Kante
    rad = Math.min(rad, px - 2, CW - 2 - px, py - 2, CH - 2 - py);
    if (rad < 4) return;
    const g = x.createRadialGradient(px, py, 0, px, py, rad);
    g.addColorStop(0, `rgba(255,255,255,${a})`);
    if (hard) { g.addColorStop(0.4, `rgba(255,255,255,${a * 0.8})`); g.addColorStop(0.72, `rgba(255,255,255,${a * 0.3})`); }
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.beginPath(); x.arc(px, py, rad, 0, 7); x.fill();
  };
  // weicher Körper
  for (let k = 0; k < 70; k++) {
    const dx = (r() + r() + r() - 1.5) / 1.5, edge = 1 - Math.abs(dx);
    puff(CW / 2 + dx * 400, 260 - r() * r() * 190 * edge - 20, 56 + edge * 84 * r(), 0.45, false);
  }
  // Quellränder: kleinere, dichtere Bällchen entlang der Oberkante
  for (let k = 0; k < 110; k++) {
    const dx = (r() + r() - 1) / 1, edge = Math.max(0, 1 - Math.abs(dx));
    const top = 240 - 200 * edge ** 0.8;
    puff(CW / 2 + dx * 380, top + r() * 70 * (0.4 + edge), 14 + 34 * r() * (0.35 + edge), 0.42, true);
  }
  x.globalCompositeOperation = 'source-atop';
  const s = x.createLinearGradient(0, 110, 0, 350); s.addColorStop(0, 'rgba(0,0,0,0)'); s.addColorStop(1, 'rgba(62,72,86,.2)'); x.fillStyle = s; x.fillRect(0, 0, CW, CH);
  const l = x.createLinearGradient(0, 0, CW, 0); l.addColorStop(0, 'rgba(255,255,255,.12)'); l.addColorStop(0.5, 'rgba(255,255,255,0)'); x.fillStyle = l; x.fillRect(0, 0, CW, CH);
  return c;
}

/**
 * glaciers: [{ slug, hMax, button }] in der Reihenfolge West → Ost. button = fertiger Knopf (wird positioniert).
 * Gibt { flyTo(slug) → Promise, ok } zurück. ok = false, wenn WebGL fehlt (dann bleiben die Knöpfe eine Liste).
 */
export function initHero(canvas, layer, glaciers, opts = {}) {
  const reduce = prefersReducedMotion();
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  } catch {
    return { ok: false, flyTo: () => Promise.resolve() };
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);   // Himmel ist durchsichtig: dahinter liegt der Ticker
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 10, 8000);
  camera.position.set(0, 0, CAM_Z);
  const world = new THREE.Group(), zoom = new THREE.Group(); scene.add(world); world.add(zoom);
  const fovT = Math.tan(THREE.MathUtils.degToRad(15));
  const visH = (z) => 2 * (CAM_Z - z) * fovT, visW = (z) => visH(z) * camera.aspect;
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const maxTex = Math.min(4096, renderer.capabilities.maxTextureSize);
  const tex = (c, srgb) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t; };
  const quad = new THREE.PlaneGeometry(1, ASPECT), cloudQuad = new THREE.PlaneGeometry(1, 392 / 1024);

  // ---------- Backen: Hauptkette einmal in Bildschirmauflösung rechnen (Farbe + Maske, Höhenkarte)
  const col3 = (rgb) => new THREE.Vector3(...rgb.map((v) => v / 255));
  const bakeMat = new THREE.ShaderMaterial({
    uniforms: {
      uRidge: { value: null }, uRW: { value: 1 }, uRes: { value: new THREE.Vector2() }, uPk: { value: new THREE.Vector4() }, uPw: { value: new THREE.Vector4(1, 1, 1, 1) }, uMode: { value: 0 },
      uDark: { value: col3(P.dark) }, uLit: { value: col3(P.lit) }, uSnow: { value: col3(P.snowCol) }, uShade: { value: col3([196, 210, 224]) },
      uMist: { value: col3(hex(P.mist)) }, uSky0: { value: col3(hex(P.sky0)) }, uSky1: { value: col3(hex(P.sky1)) },
      uHaze: { value: 0 }, uScale: { value: 1 }, uSeed: { value: 0 }, uSky: { value: 0 }, uSnowLine: { value: 0.5 }, uMistOn: { value: 1 }, uMistY: { value: 0.55 },
      uGa: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, uGb: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, uGN: { value: 0 },
    },
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: BAKE_FS, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
  });
  const bakeScene = new THREE.Scene(), bakeCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  bakeScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bakeMat));
  const makeTarget = (w, h) => {
    const rt = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
    rt.texture.anisotropy = aniso;
    return rt;
  };
  const ridgeTex = (ridge) => { const t = new THREE.DataTexture(ridge, ridge.length, 1, THREE.RedFormat, THREE.FloatType); t.needsUpdate = true; return t; };
  /**
   * Eine Kulisse backen. look = Uniform-Werte (Dunst, Massstab, …). Gerechnet wird in Streifen, höchstens
   * ~1.2 Mio. Pixel pro Bild: Die Seite bleibt bedienbar, und kein einzelner Auftrag läuft lange auf der GPU.
   */
  function bakeJobs(ridge, W, look, modes) {
    const H = Math.round(W * ASPECT), rTex = ridgeTex(ridge);
    return modes.map(([mode, f]) => {
      const w = Math.round(W * f), h = Math.round(H * f), rt = makeTarget(w, h);
      return { rt, w, h, y: 0, set: () => {
        const U = bakeMat.uniforms;
        U.uRidge.value = rTex; U.uRW.value = ridge.length; U.uRes.value.set(w, h); U.uMode.value = mode;
        for (const [k, v] of Object.entries(look)) { if (U[k].value?.set && Array.isArray(v)) U[k].value.set(...v); else U[k].value = v; }
      }, done: () => rTex.dispose() };
    });
  }
  let bakeRun = 0;
  function runBake(jobs, onDone) {
    const run = ++bakeRun;
    const step = () => {
      if (run !== bakeRun) { jobs.forEach((j) => { j.rt.dispose(); j.done(); }); return; }
      let budget = 1.2e6;
      while (budget > 0 && jobs.some((j) => j.y < j.h)) {
        const j = jobs.find((x) => x.y < x.h);
        const rows = Math.max(16, Math.min(j.h - j.y, Math.floor(budget / j.w)));
        j.set();
        j.rt.scissorTest = true; j.rt.scissor.set(0, j.y, j.w, rows); j.rt.viewport.set(0, 0, j.w, j.h);
        renderer.setRenderTarget(j.rt); renderer.render(bakeScene, bakeCam);
        j.y += rows; budget -= rows * j.w;
      }
      renderer.setRenderTarget(null);
      if (jobs.some((j) => j.y < j.h)) { requestAnimationFrame(step); return; }
      jobs.forEach((j) => { j.rt.scissorTest = false; j.done(); });
      onDone();
    };
    step();
  }
  /** So breit (Gerätepixel) erscheint die Hauptkette höchstens: Bildbreite × 1.12 bzw. Höhe × 1.875, Zoom bis 1.4 */
  const needWidth = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const css = Math.max(window.innerWidth * 1.12, window.innerHeight * 0.75 / ASPECT) * 1.4;
    return clamp(Math.ceil(css * dpr / 256) * 256, 1024, maxTex);
  };

  const frontMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTexture: { value: null }, uHeightMap: { value: null }, uMouse: { value: new THREE.Vector2() }, uHover: { value: 0 }, uTexel: { value: new THREE.Vector2(0.001, 0.001) }, uAccent: { value: new THREE.Vector3(...cssRgb('--accent')) } },
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    // Die Höhe bestimmt, wie weit sich ein Pixel mit der Maus verschiebt: nahe Teile stärker. Maske im Alpha.
    // Hover: der gewählte Gletscher wird heller, sein Rand in der Akzentfarbe (V8: aus --accent, Admin-Fenster) (Gletschernummer im G-Kanal der Höhenkarte)
    fragmentShader: `uniform sampler2D uTexture,uHeightMap;uniform vec2 uMouse,uTexel;uniform float uHover;uniform vec3 uAccent;varying vec2 vUv;
      vec2 mirrored(vec2 v){vec2 m=mod(v,2.);return mix(m,2.-m,step(1.,m));}
      float gid(vec2 p){return floor(texelFetch(uHeightMap,ivec2(clamp(p,0.,.9999)/uTexel),0).g*8.+.5);}
      void main(){float h=texture2D(uHeightMap,vUv).r;vec2 uv=vUv+(h-.5)*uMouse/20.;
        vec4 col=texture2D(uTexture,mirrored(uv));
        if(uHover>.5){
          float on=step(abs(gid(uv)-uHover),.1);
          float n=step(.1,abs(gid(uv+vec2(uTexel.x,0.))-uHover))+step(.1,abs(gid(uv-vec2(uTexel.x,0.))-uHover))
                 +step(.1,abs(gid(uv+vec2(0.,uTexel.y))-uHover))+step(.1,abs(gid(uv-vec2(0.,uTexel.y))-uHover));
          col.rgb=mix(col.rgb,min(col.rgb*1.07+vec3(.02,.03,.05),1.),on*.7);
          col.rgb=mix(col.rgb,uAccent,on*step(.5,n));
        }
        gl_FragColor=col;}`,
  });
  // hintere Kulissen: gebackenes Bild unverändert zeigen (gleiche Farbwerte wie die Hauptkette)
  function plainMat(transparent) {
    return new THREE.ShaderMaterial({
      transparent, depthWrite: false, uniforms: { map: { value: null } },
      vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader: 'uniform sampler2D map;varying vec2 vUv;void main(){gl_FragColor=texture2D(map,vUv);}',
    });
  }
  const LY = {
    back: { d: 0.2, mat: plainMat(true), minH: 1.25, drop: 0.02 },
    mid: { d: 0.5, mat: plainMat(true), minH: 0.72, drop: 0.03 },
    front: { d: 0.8, mat: frontMat, minH: 0.75, drop: 0.05 },
  };
  Object.values(LY).forEach((l) => { l.g = new THREE.Group(); l.mesh = new THREE.Mesh(quad, l.mat); l.g.add(l.mesh); zoom.add(l.g); });

  const cloudTex = [1, 2, 3].map((k) => tex(makeCloud(rng(k * 977)), true));
  const CL = [{ d: 1.2, n: 14, row: true }, { d: 1, n: 4 }, { d: 0.9, n: 4 }, { d: 0.65, n: 12 }, { d: 0.35, n: 18 }];
  const mistLin = new THREE.Color(P.mist);
  CL.forEach((l) => {
    l.g = new THREE.Group(); zoom.add(l.g); l.items = [];
    const tint = l.row ? 1 : mix(1, 0.9, l.d);
    for (let i = 0; i < l.n; i++) {
      const m = new THREE.Mesh(cloudQuad, new THREE.MeshBasicMaterial({ map: cloudTex[i % 3], transparent: true, depthWrite: false }));
      m.material.color.copy(mistLin).multiplyScalar(tint);
      l.g.add(m); l.items.push({ m, fade: -9 });
    }
    if (l.row) { l.fill = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ depthWrite: false, transparent: true, color: mistLin })); l.g.add(l.fill); }
  });
  const r0 = rng(SEED + 5);
  CL.forEach((l) => l.items.forEach((c, i) => {
    if (l.row) { c.u = mix(-0.62, 0.62, i / (l.n - 1)); c.v = -0.4 + (r0() - 0.5) * 0.02; c.s = 0.5; }
    else { c.u = (r0() - 0.5) * 1.25; c.v = (l.d >= 0.9 ? -0.42 : mix(0.12, -0.3, l.d)) + (r0() - 0.5) * 0.06; c.s = (0.05 + 0.38 * l.d) * (0.85 + r0() * 0.3); }
    c.vx = 0.004 + 0.012 * l.d + (r0() - 0.5) * 0.003; c.m.rotation.y = r0() < 0.5 ? Math.PI : 0;
  }));

  // ---------- Gipfel: Lage hängt vom Seitenverhältnis ab (Hochformat: enger zusammen)
  const hs = glaciers.map((g) => g.hMax);
  const hLo = Math.min(...hs) - 600, hHi = Math.max(...hs);
  let tops = [], glac = [], portrait = null, baked = null, bakedW = 0;
  const maxArea = Math.max(...glaciers.map((g) => g.area));
  /** Gletscher unter den Gipfeln: Grösse aus der Fläche (log), Mitte für Knopf und Flug bei t = 0.45 */
  function glacierParams(peaks, gap) {
    return glaciers.map((g, i) => {
      const sz = clamp((Math.log10(g.area) + 2) / (Math.log10(maxArea) + 2));
      const t = tops[i];
      const yTop = 1 - t.r + 0.04;      // unter dem Gipfel: oben bleibt Fels
      const w0 = Math.min(peaks[i].w * 0.5, 0.016 + 0.05 * sz);
      const len = Math.min(0.09 + 0.34 * sz, 0.86 - yTop);
      const curv = (0.005 + 0.014 * sz) * (i % 2 ? -1 : 1), seed = i * 1.7 + 0.4;
      const cx = (tc) => t.u + curv * Math.sin(tc * 2.4 + seed) * tc;
      return {
        a: [t.u, yTop, w0, len], b: [curv, seed, g.slug === 'pizol' ? 1 : 0.08, g.slug === 'aletsch' ? 1 : 0],
        cu: cx(0.32), cy: yTop + 0.32 * len, w: w0,
      };
    });
  }
  function paint() {
    const N = noise(rng(SEED));
    portrait = camera.aspect < 1;
    // sichtbarer Anteil der Hauptkette (siehe layout): quer ~1/1.12, hoch W / (H · 0.75 / 0.4)
    // Quer: Gipfel in der rechten Bildhälfte, links bleibt Platz für den Text (unten links)
    const vis = portrait ? camera.aspect * ASPECT / 0.75 : 1 / 1.12;
    const u0 = portrait ? 0.5 - vis * 0.39 : 0.3, u1 = portrait ? 0.5 + vis * 0.39 : 0.84;
    const gap = (u1 - u0) / (glaciers.length - 1);
    const peaks = glaciers.map((g, i) => {
      const hn = clamp((g.hMax - hLo) / (hHi - hLo));
      // Hochformat: nur ein schmaler Streifen der Kette ist zu sehen, darum niedriger und breiter (sonst Nadeln)
      return portrait
        ? { u: lerpU(u0, u1, i / (glaciers.length - 1)), h: 0.34 + 0.3 * hn, w: gap * (1.35 + 0.2 * hn) }
        : { u: lerpU(u0, u1, i / (glaciers.length - 1)), h: 0.38 + 0.34 * hn, w: gap * (0.8 + 0.2 * hn) };
    });
    const W = needWidth();
    // ferne Ketten sind dunstig und feiner: weniger Pixel reichen
    const wFar = clamp(Math.round(W * 0.6 / 256) * 256, 1024, 2560);
    const F = makeFrontRidge(N, peaks, W);
    tops = F.tops;
    // Hochformat: nur ein Teil der Kulisse ist zu sehen, darum feinere Strukturen (gleiche Dichte wie quer)
    const fine = portrait ? clamp(1 / (vis * 1.12), 1, 2.6) : 1;
    glac = glacierParams(peaks, gap);
    const v4 = (arr) => arr.map((q) => new THREE.Vector4(...q));
    const none = { uGN: 0, uGa: v4([[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]), uGb: v4([[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]) };
    const back = bakeJobs(ridgeLine(N, BACK_RIDGE, [], wFar), wFar, { uSky: 0, uHaze: 0.66, uScale: 1.05 * fine, uSeed: 31, uSnowLine: 0.66, uMistOn: 0, uMistY: 0.55, uPk: [0, 0, 0, 0], uPw: [1, 1, 1, 1], ...none }, [[0, 1]]);
    const mid = bakeJobs(ridgeLine(N, MID_RIDGE, [], wFar), wFar, { uSky: 0, uHaze: 0.4, uScale: 1.2 * fine, uSeed: 57, uSnowLine: 0.66, uMistOn: 0.5, uMistY: 0.55, uPk: [0, 0, 0, 0], uPw: [1, 1, 1, 1], ...none }, [[0, 1]]);
    const front = bakeJobs(F.r, W, { uSky: 0, uHaze: 0, uScale: fine, uSeed: 0, uSnowLine: 0.42, uMistOn: 1, uMistY: 0.72, uPk: peaks.map((pk) => pk.u), uPw: peaks.map((pk) => pk.w), uGN: glac.length, uGa: v4(glac.map((q) => q.a)), uGb: v4(glac.map((q) => q.b)) }, [[0, 1], [1, 0.5]]);
    const W0 = W;
    runBake([...front, ...mid, ...back], () => {
      frontMat.uniforms.uTexel.value.set(1 / front[1].w, 1 / front[1].h);
      const old = baked;
      baked = { back: back[0].rt, mid: mid[0].rt, col: front[0].rt, hm: front[1].rt };
      bakedW = W0;
      LY.back.mat.uniforms.map.value = baked.back.texture; LY.mid.mat.uniforms.map.value = baked.mid.texture;
      frontMat.uniforms.uTexture.value = baked.col.texture; frontMat.uniforms.uHeightMap.value = baked.hm.texture;
      Object.values(LY).forEach((l) => { l.g.visible = true; });
      if (old) Object.values(old).forEach((rt) => rt.dispose());
      dirty = true;
      document.documentElement.dataset.hero = 'ready';
    });
    if (!baked) Object.values(LY).forEach((l) => { l.g.visible = false; });
    bakedW = W;
  }
  let rebake = 0;
  function layout() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    // Hoch/quer gewechselt oder viel grösser geworden: neu backen (kurz verzögert, beim Ziehen am Fenster)
    if (portrait !== null && (portrait !== camera.aspect < 1 || needWidth() > bakedW * 1.25)) {
      clearTimeout(rebake);
      rebake = setTimeout(() => { paint(); dirty = true; }, 200);
    }
    Object.values(LY).forEach((l) => {
      const z = l.d * 1000, H = visH(z), W = visW(z);
      let pw = W * 1.12; if (pw * ASPECT < H * l.minH) pw = H * l.minH / ASPECT;
      l.mesh.scale.set(pw, pw, 1); l.mesh.position.y = -H / 2 + pw * ASPECT / 2 - H * l.drop; l.mesh.position.x = 0; l.g.position.z = z;
    });
    CL.forEach((l) => { l.g.position.z = l.d * 1000; if (l.fill) { const H = visH(l.d * 1000), W = visW(l.d * 1000); l.fill.scale.set(W * 1.6, H * 2, 1); l.fill.position.set(0, -0.48 * H - H, 0); } });
    dirty = true;
  }

  // ---------- Eingaben
  const M = { x: 0, y: 0, tx: 0, ty: 0, px: -999, py: -999, last: -1e9 };
  window.addEventListener('pointermove', (e) => { M.tx = e.clientX / window.innerWidth * 2 - 1; M.ty = -(e.clientY / window.innerHeight * 2 - 1); M.px = e.clientX; M.py = e.clientY; M.last = performance.now(); dirty = true; }, { passive: true });
  window.addEventListener('resize', layout);
  window.addEventListener('scroll', () => { dirty = true; }, { passive: true });

  // Wolken wegblasen, wenn die Maus sie berührt: 1 s weg, 1 s warten, 1 s zurück
  const v3 = new THREE.Vector3();
  function blow(px, py, t) {
    CL.forEach((l) => { if (l.row) return; l.items.forEach((c) => {
      if (t - c.fade < 3) return;
      c.m.getWorldPosition(v3).project(camera);
      const sx = (v3.x + 1) / 2 * window.innerWidth, sy = (1 - v3.y) / 2 * window.innerHeight;
      if (Math.hypot(sx - px, sy - py) < Math.min(170, window.innerWidth * 0.12)) c.fade = t;
    }); });
  }

  // ---------- Knöpfe über den Gipfeln
  const local = new THREE.Vector3();
  function placeButtons() {
    const front = LY.front.mesh;
    front.updateWorldMatrix(true, false);
    glaciers.forEach((g, i) => {
      const q = glac[i];
      if (!q) return;
      local.set(q.cu - 0.5, 0.2 - q.cy * ASPECT, 0);
      front.localToWorld(local).project(camera);
      const x = (local.x + 1) / 2 * window.innerWidth, y = (1 - local.y) / 2 * window.innerHeight;
      // Trefferfläche: so breit wie der Gletscher auf dem Bildschirm
      local.set(q.cu - 0.5 + q.w, 0.2 - q.cy * ASPECT, 0);
      front.localToWorld(local).project(camera);
      const r = Math.abs((local.x + 1) / 2 * window.innerWidth - x);
      g.button.classList.toggle('peak--flip', x > window.innerWidth * 0.62);
      g.button.style.setProperty('--x', `${x.toFixed(1)}px`);
      g.button.style.setProperty('--y', `${y.toFixed(1)}px`);
      g.button.style.setProperty('--r', `${Math.max(26, Math.min(r * 1.15, 140)).toFixed(0)}px`);
    });
  }

  // ---------- Flug zum Gipfel (Klick): Kamera fährt in 1.2 s weich auf den Gipfel zu
  const camA = new THREE.Vector3(0, 0, CAM_Z), look = new THREE.Vector3(), lookFrom = new THREE.Vector3(), lookTo = new THREE.Vector3();
  let fly = null;
  function flyTo(slug) {
    const i = glaciers.findIndex((g) => g.slug === slug);
    if (i < 0 || reduce) return Promise.resolve();
    const front = LY.front.mesh;
    const target = front.localToWorld(new THREE.Vector3(glac[i].cu - 0.5, 0.2 - glac[i].cy * ASPECT, 0));
    return new Promise((done) => {
      fly = { t0: performance.now(), dur: 1200, from: camera.position.clone(), to: new THREE.Vector3(target.x * 0.85, target.y * 0.85, target.z + 650), target, done };
      lookFrom.set(0, 0, 0); lookTo.copy(target);
      dirty = true;
    });
  }
  function resetCamera() { camera.position.copy(camA); camera.lookAt(0, 0, 0); dirty = true; }

  // ---------- Schleife: nur rechnen, solange der Hero zu sehen ist
  const clock = new THREE.Clock();
  let dirty = true, started = false, blown = false, lastOp = -1, layerOff = false;
  const easeOut = (t) => 1 - Math.pow(1 - t, 4);
  function tick() {
    requestAnimationFrame(tick);
    const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
    const sc = opts.scroll ? opts.scroll() : { z: 1, leave: clamp(window.scrollY / window.innerHeight, 0, 1.2) };
    const S = sc.leave;
    // Klasse nur bei Wechsel setzen (classList.add setzt sonst in jedem Bild das Attribut neu)
    const off = S >= 1.1 && !fly;
    if (off !== layerOff) { layerOff = off; layer.classList.toggle('is-off', off); }
    if (off) return;
    const zt = sc.z * sc.z * (3 - 2 * sc.z);
    const op = clamp((sc.z - 0.04) / 0.4);
    if (op !== lastOp) { canvas.style.opacity = op.toFixed(3); lastOp = op; dirty = true; }
    if (op <= 0 && !fly) return;
    if (reduce && !dirty) return;
    if (!reduce && performance.now() - M.last > 4000 && !fly) { M.tx = Math.sin(t * 0.25) * 0.35; M.ty = Math.sin(t * 0.17) * 0.15; }
    const k = reduce ? 1 : 0.05; M.x += (M.tx - M.x) * k; M.y += (M.ty - M.y) * k;
    const H0 = visH(0), W0 = visW(0);
    const zs = 2.3 + (1.1 - 2.3) * zt + 0.3 * S;
    zoom.scale.set(zs, zs, 1);
    world.position.y = -0.36 * H0 * (1 - zt) + S * 0.3 * H0;
    const par = (l) => { l.g.position.x = -M.x * 0.02 * W0 * l.d; l.g.position.y = (-M.y * 0.03 * H0 + S * 0.25 * H0) * l.d; };
    Object.values(LY).forEach(par);
    frontMat.uniforms.uMouse.value.set(M.x, M.y);
    CL.forEach((l) => {
      par(l);
      const z = l.d * 1000, W = visW(z), H = visH(z), B = Math.max(W, H * 1.3);
      l.items.forEach((c) => {
        if (!reduce) c.u += c.vx * dt;
        if (c.u > 0.62 + c.s * B / W / 2) c.u = -0.62 - c.s * B / W / 2;
        const f = t - c.fade, fo = f < 1 ? f : f < 2 ? 1 : f < 3 ? 3 - f : 0;
        c.m.material.opacity = 1 - fo; const s = c.s * B * (1 + 0.3 * fo);
        c.m.scale.set(s, s, 1); c.m.position.set(c.u * W, c.v * H, 0);
      });
    });
    if (!reduce) {
      // Beim Laden einmal hinter dem Text weggeblasen, danach dort, wo die Maus ist
      if (t > 1.2 && !blown) { blown = true; for (let i = 0; i < 6; i++) blow(window.innerWidth * (0.04 + i * 0.07), window.innerHeight * 0.8, t); }
      if (M.px > -999 && !fly) blow(M.px, M.py, t);
    }
    if (fly) {
      const p = clamp((performance.now() - fly.t0) / fly.dur);
      const e = easeOut(p);
      camera.position.lerpVectors(fly.from, fly.to, e);
      look.lerpVectors(lookFrom, lookTo, e * 0.6);
      camera.lookAt(look);
      if (p >= 1) { const d = fly.done; fly = null; d(); }
    }
    renderer.render(scene, camera);
    placeButtons();
    dirty = false;
    if (!started) {
      started = true;
      requestAnimationFrame(() => layer.classList.add('in'));
    }
  }

  layout();
  paint();
  layout();
  tick();
  // Admin-Fenster: neue Akzentfarbe sofort im Umriss
  window.addEventListener('theme', () => { frontMat.uniforms.uAccent.value.set(...cssRgb('--accent')); dirty = true; });
  /** Gletscher i hervorheben (Umriss in Akzentfarbe), -1 = keiner */
  function highlight(i) { frontMat.uniforms.uHover.value = i + 1; dirty = true; }
  return { ok: true, flyTo, resetCamera, highlight };
}
