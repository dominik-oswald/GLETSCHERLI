// 3D relief for the "3D" button: the grey swisstopo hillshade (swissALTI3D
// Reliefschattierung, WMTS in LV95, so it lines up with the map 1:1) draped over
// a terrain mesh. The heights come from the open Terrain Tiles (Mapzen / AWS,
// Terrarium encoding), because swisstopo publishes no raster height tiles.
// Settings: RELIEF in config.js. Loaded only when the button is first pressed.
import { RELIEF, LV95_EXTENT } from './config.js';
import { bind, unbind } from './tokens.js';

// swisstopo WMTS tile matrix for EPSG:2056 (LV95): top left corner, 256 px tiles
const WMTS = { e: 2420000, n: 1350000, tile: 256 };
const DEM_TILE = 256;

function loadOnce(url) {
  return new Promise(resolve => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}
// At most 12 requests at a time, each tried up to three times; a tile that
// still fails stays empty.
let active = 0;
const queue = [];
function image(url) {
  return new Promise(resolve => { queue.push({ url, resolve }); pump(); });
}
function pump() {
  while (active < 12 && queue.length) {
    const { url, resolve } = queue.shift();
    active++;
    (async () => {
      let img = null;
      for (let i = 0; i < 3 && !img; i++) {
        if (i) await new Promise(r => setTimeout(r, 400 * i));
        img = await loadOnce(url);
      }
      active--; resolve(img); pump();
    })();
  }
}

// LV95 -> WGS84 degrees (swisstopo's approximate formulas, about 1 m accurate)
function lv95ToWgs(e, n) {
  const y = (e - 2600000) / 1e6, x = (n - 1200000) / 1e6;
  const lon = 2.6779094 + 4.728982 * y + 0.791484 * y * x + 0.1306 * y * x * x - 0.0436 * y * y * y;
  const lat = 16.9023892 + 3.238272 * x - 0.270978 * y * y - 0.002528 * x * x - 0.0447 * y * y * x - 0.0140 * x * x * x;
  return [lon * 100 / 36, lat * 100 / 36];
}
// WGS84 -> Web Mercator tile coordinates (fractional) at zoom z
const tileX = (lon, z) => (lon + 180) / 360 * 2 ** z;
const tileY = (lat, z) => { const r = lat * Math.PI / 180; return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * 2 ** z; };

// ---------- Hillshade texture: the LV95 extent, cut to the country outline ----------
async function reliefTexture(model, maxSize) {
  const { e0, e1, n0, n1 } = LV95_EXTENT;
  const res = RELIEF.res, span = WMTS.tile * res;
  const W = (e1 - e0) / res, H = (n1 - n0) / res;
  const s = Math.min(1, maxSize / Math.max(W, H));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(W * s); canvas.height = Math.round(H * s);
  const ctx = canvas.getContext('2d');
  ctx.scale(s, s);

  const c0 = Math.floor((e0 - WMTS.e) / span), c1 = Math.floor((e1 - WMTS.e) / span);
  const r0 = Math.floor((WMTS.n - n1) / span), r1 = Math.floor((WMTS.n - n0) / span);
  const jobs = [];
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
    const url = `https://wmts.geo.admin.ch/1.0.0/${RELIEF.layer}/default/current/2056/${RELIEF.zoom}/${c}/${r}.png`;
    jobs.push(image(url).then(img => {
      if (img) ctx.drawImage(img, (WMTS.e + c * span - e0) / res, (n1 - (WMTS.n - r * span)) / res, WMTS.tile + 0.5, WMTS.tile + 0.5);
    }));
  }
  await Promise.all(jobs);

  // The swisstopo tiles end at the real national border (transparent outside).
  // Optionally also cut to the stylised outline of the 2D map.
  if (!RELIEF.clipToOutline) return canvas;
  ctx.globalCompositeOperation = 'destination-in';
  ctx.beginPath();
  model.outline.forEach(([x, z], i) => {
    const px = (x / model.plate.w + 0.5) * W, py = (z / model.plate.d + 0.5) * H;
    i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
  });
  ctx.closePath(); ctx.fill();
  return canvas;
}

// ---------- Heights: Terrarium tiles around the extent, sampled bilinearly ----------
async function heightSampler() {
  const { e0, e1, n0, n1 } = LV95_EXTENT, z = RELIEF.demZoom;
  const lons = [], lats = [];
  for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) {
    const [lon, lat] = lv95ToWgs(e0 + (e1 - e0) * i / 4, n0 + (n1 - n0) * j / 4);
    lons.push(lon); lats.push(lat);
  }
  const tx0 = Math.floor(tileX(Math.min(...lons), z)), tx1 = Math.floor(tileX(Math.max(...lons), z));
  const ty0 = Math.floor(tileY(Math.max(...lats), z)), ty1 = Math.floor(tileY(Math.min(...lats), z));
  const W = (tx1 - tx0 + 1) * DEM_TILE, H = (ty1 - ty0 + 1) * DEM_TILE;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const jobs = [];
  for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
    jobs.push(image(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${tx}/${ty}.png`).then(img => {
      if (img) ctx.drawImage(img, (tx - tx0) * DEM_TILE, (ty - ty0) * DEM_TILE);
    }));
  }
  await Promise.all(jobs);
  const px = ctx.getImageData(0, 0, W, H).data;
  const h = new Float32Array(W * H);
  for (let i = 0; i < h.length; i++) h[i] = Math.max(0, px[i * 4] * 256 + px[i * 4 + 1] + px[i * 4 + 2] / 256 - 32768);

  // metres above sea level at an LV95 point
  return (e, n) => {
    const [lon, lat] = lv95ToWgs(e, n);
    const x = Math.min(W - 1.001, Math.max(0, (tileX(lon, z) - tx0) * DEM_TILE - 0.5));
    const y = Math.min(H - 1.001, Math.max(0, (tileY(lat, z) - ty0) * DEM_TILE - 0.5));
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, i = yi * W + xi;
    return (h[i] * (1 - fx) + h[i + 1] * fx) * (1 - fy) + (h[i + W] * (1 - fx) + h[i + W + 1] * fx) * fy;
  };
}

/**
 * Builds the relief. Returns { setLift(f), heightAt(x, z), dispose() }.
 * setLift(f): 0 = flat (the baseplate under the graphs), 1 = full relief.
 * heightAt: world height of the ground at a map point when the relief is up.
 */
export async function createTerrain(scene, model, renderer) {
  const [canvas, sample] = await Promise.all([
    reliefTexture(model, Math.min(renderer.capabilities.maxTextureSize, 8192)),
    heightSampler(),
  ]);
  const { e0, e1, n0, n1 } = LV95_EXTENT, { w, d } = model.plate;
  const toLv = (x, z) => [e0 + (x / w + 0.5) * (e1 - e0), n1 - (z / d + 0.5) * (n1 - n0)];
  const metresToWorld = model.kmToWorld / 1000;

  const segX = RELIEF.segments, segZ = Math.round(RELIEF.segments * d / w);
  const geo = new THREE.PlaneGeometry(w, d, segX, segZ);
  geo.rotateX(-Math.PI / 2);   // lie on the ground, north (-z) at the top of the texture
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, sample(...toLv(pos.getX(i), pos.getZ(i))) * metresToWorld);
  geo.computeBoundingSphere();

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const mat = new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.5 });
  const colors = [bind(mat.color, 'relief')];
  const mesh = new THREE.Mesh(geo, mat);
  mesh.visible = false;
  scene.add(mesh);

  return {
    setLift(f, show) {
      mesh.visible = !!show;
      mesh.scale.y = Math.max(1e-4, f * RELIEF.exaggeration);
    },
    heightAt(x, z) { return sample(...toLv(x, z)) * metresToWorld * RELIEF.exaggeration; },
    dispose() { scene.remove(mesh); geo.dispose(); mat.dispose(); tex.dispose(); unbind(colors); },
  };
}
