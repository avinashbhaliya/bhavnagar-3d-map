import * as THREE from 'three';

const isMobileTex =
  typeof window !== 'undefined' &&
  (window.innerWidth < 768 || /Mobi|Android/i.test(navigator.userAgent || ''));
const TEX_ANISO = isMobileTex ? 1 : 2;

const cache = {};

function makePRNG(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function heightToNormalTexture(heights, size, strength = 2.0, repeat = 1) {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;

      const dX = (heights[y * size + xp] - heights[y * size + xm]) * strength;
      const dY = (heights[yp * size + x] - heights[ym * size + x]) * strength;

      const nx = -dX;
      const ny = -dY;
      const nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);

      const idx = (y * size + x) * 4;
      data[idx] = Math.round((nx * invLen * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * invLen * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = TEX_ANISO;
  tex.needsUpdate = true;
  return tex;
}

function heightToGrayTexture(heights, size, minVal, maxVal, repeat = 1) {
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const v = Math.round((minVal + heights[i] * (maxVal - minVal)) * 255);
    const idx = i * 4;
    data[idx] = v;
    data[idx + 1] = v;
    data[idx + 2] = v;
    data[idx + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = TEX_ANISO;
  tex.needsUpdate = true;
  return tex;
}

export function getAsphaltPBR() {
  if (cache.asphalt) return cache.asphalt;
  const size = 128;
  const rand = makePRNG(101);
  const heights = new Float32Array(size * size);

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      // Subtle dual tire wear tracks along road width
      const trackL = Math.exp(-Math.pow((u - 0.28) / 0.11, 2));
      const trackR = Math.exp(-Math.pow((u - 0.72) / 0.11, 2));
      const wear = Math.max(trackL, trackR);

      const grain = rand();
      const pebble = grain > 0.94 ? 0.85 : grain < 0.06 ? 0.15 : 0.42 + grain * 0.26;
      const h = pebble * (1 - wear * 0.28);
      heights[y * size + x] = h;

      const base = 175 + h * 58 - wear * 18;
      const idx = (y * size + x) * 4;
      img.data[idx] = Math.min(255, Math.max(0, Math.round(base * 0.96)));
      img.data[idx + 1] = Math.min(255, Math.max(0, Math.round(base * 0.98)));
      img.data[idx + 2] = Math.min(255, Math.max(0, Math.round(base * 1.02)));
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = TEX_ANISO;

  const normalMap = heightToNormalTexture(heights, size, 2.2, 1);
  const roughnessMap = heightToGrayTexture(heights, size, 0.58, 0.92, 1);

  cache.asphalt = { map, normalMap, roughnessMap };
  return cache.asphalt;
}

export function getTerrainPBR() {
  if (cache.terrain) return cache.terrain;
  const size = 128;
  const rand = makePRNG(202);
  const heights = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (x / size) * Math.PI * 2;
      const ny = (y / size) * Math.PI * 2;
      const wave =
        Math.sin(nx * 3 + ny * 2) * 0.18 +
        Math.cos(nx * 7 - ny * 5) * 0.12 +
        rand() * 0.45;
      heights[y * size + x] = Math.min(1, Math.max(0, 0.35 + wave * 0.65));
    }
  }

  const normalMap = heightToNormalTexture(heights, size, 1.5, 48);
  const roughnessMap = heightToGrayTexture(heights, size, 0.78, 0.98, 48);

  cache.terrain = { normalMap, roughnessMap };
  return cache.terrain;
}

export function getConcretePBR() {
  if (cache.concrete) return cache.concrete;
  const size = 128;
  const rand = makePRNG(303);
  const heights = new Float32Array(size * size);

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = rand();
      const seam = y % 32 === 0 || x % 64 === 0 ? 0.2 : 0.55 + n * 0.35;
      heights[y * size + x] = seam;
      const v = Math.round(190 + seam * 50);
      const idx = (y * size + x) * 4;
      img.data[idx] = v;
      img.data[idx + 1] = v;
      img.data[idx + 2] = Math.min(255, v + 4);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = TEX_ANISO;

  const normalMap = heightToNormalTexture(heights, size, 1.8, 2);
  const roughnessMap = heightToGrayTexture(heights, size, 0.65, 0.92, 2);

  cache.concrete = { map, normalMap, roughnessMap };
  return cache.concrete;
}

export function getCarbonPBR() {
  if (cache.carbon) return cache.carbon;
  const size = 64;
  const heights = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const cellX = (x >> 2) & 1;
      const cellY = (y >> 2) & 1;
      const weave = (cellX ^ cellY) === 0 ? 0.78 : 0.28;
      heights[y * size + x] = weave;
    }
  }
  const normalMap = heightToNormalTexture(heights, size, 1.6, 6);
  const roughnessMap = heightToGrayTexture(heights, size, 0.24, 0.52, 6);
  cache.carbon = { normalMap, roughnessMap };
  return cache.carbon;
}

export function getMetalPBR() {
  if (cache.metal) return cache.metal;
  const size = 64;
  const rand = makePRNG(404);
  const heights = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const streak = rand() * 0.65;
    for (let x = 0; x < size; x++) {
      heights[y * size + x] = 0.25 + streak + rand() * 0.12;
    }
  }
  const normalMap = heightToNormalTexture(heights, size, 1.1, 3);
  const roughnessMap = heightToGrayTexture(heights, size, 0.18, 0.42, 3);
  cache.metal = { normalMap, roughnessMap };
  return cache.metal;
}

export function getSilkPBR() {
  if (cache.silk) return cache.silk;
  const size = 64;
  const heights = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Fine diagonal satin/silk weave
      const warp = Math.sin((x + y * 0.5) * (Math.PI * 0.5)) * 0.28;
      const weft = Math.cos((y - x * 0.5) * (Math.PI * 0.5)) * 0.22;
      heights[y * size + x] = 0.5 + warp + weft;
    }
  }
  const normalMap = heightToNormalTexture(heights, size, 0.9, 6);
  const roughnessMap = heightToGrayTexture(heights, size, 0.22, 0.42, 6);
  cache.silk = { normalMap, roughnessMap };
  return cache.silk;
}

export function getSandstonePBR() {
  if (cache.sandstone) return cache.sandstone;
  const size = 128;
  const rand = makePRNG(505);
  const heights = new Float32Array(size * size);

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Ashlar stone blocks + carved horizontal temple frieze/lattice relief
      const course = y % 32 < 2 || ((x + (Math.floor(y / 32) % 2) * 32) % 64 < 2);
      const band = y % 32;
      const carvedMotif =
        band > 8 && band < 24
          ? Math.sin((x / size) * Math.PI * 16) * Math.sin(((band - 8) / 16) * Math.PI) * 0.28
          : 0;
      const grain = (rand() - 0.5) * 0.16;
      const h = Math.min(1, Math.max(0, (course ? 0.18 : 0.62) + carvedMotif + grain));
      heights[y * size + x] = h;

      const warm = 195 + h * 55;
      const idx = (y * size + x) * 4;
      img.data[idx] = Math.min(255, Math.round(warm * 1.03));
      img.data[idx + 1] = Math.min(255, Math.round(warm * 0.92));
      img.data[idx + 2] = Math.min(255, Math.round(warm * 0.76));
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = TEX_ANISO;

  const normalMap = heightToNormalTexture(heights, size, 2.4, 2);
  const roughnessMap = heightToGrayTexture(heights, size, 0.62, 0.92, 2);
  cache.sandstone = { map, normalMap, roughnessMap };
  return cache.sandstone;
}
