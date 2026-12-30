import * as THREE from 'three';
import { createPrng } from './prng';

export interface ProceduralPbrSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

export type FaceArchetype =
  | 'pino'
  | 'guard'
  | 'merchant'
  | 'innkeeper'
  | 'burglar'
  | 'leader'
  | 'clerk'
  | 'matron'
  | 'vendor'
  | 'townsman'
  | 'townswoman'
  | 'laborer'
  | 'shutter';

export interface FaceProfile {
  archetype: FaceArchetype;
  skinHex: string;
  skinShadowHex: string;
  browHex: string;
  coveredLowerFace?: boolean;
}

export interface FaceTextureController {
  texture: THREE.CanvasTexture;
  setExpression: (blink: number, lookX?: number, lookY?: number) => void;
  dispose: () => void;
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Tileable 3x3 Sobel normal map generator from a grayscale height canvas.
 * Ensures matte wool, knit shawls, leather, clay, and walnut catch crisp overcast rim light.
 */
export function heightCanvasToNormalTexture(
  heightCanvas: HTMLCanvasElement,
  strength: number,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const src = heightCanvas.getContext('2d')!.getImageData(0, 0, w, h).data;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const outCtx = outCanvas.getContext('2d')!;
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;

  const sample = (x: number, y: number): number => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz);

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((dy * invLen * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }

  outCtx.putImageData(outImg, 0, 0);
  return finalizeTexture(outCanvas, false, anisotropy, repeatX, repeatY);
}

/**
 * High-resolution 512px weathered highland wool / heavy twill / linen / clay-smudged apron PBR set
 * matching Pino's realistic cloth craft: crisp diagonal weave, dual-ridge tension folds, weathered
 * tonal mottling, stitched seam micro-lines, and strictly overcast-safe matte roughness (Rule #4).
 */
export function createWeatheredFabricSet(opts: {
  baseHex: string;
  midHex: string;
  darkHex: string;
  highlightHex: string;
  seed: number;
  anisotropy?: number;
  weaveScale?: number;
  repeat?: number;
  normalStrength?: number;
  claySmudges?: boolean;
  herringbone?: boolean;
  pinStripe?: boolean;
}): ProceduralPbrSet {
  const size = 512;
  const rand = createPrng(opts.seed);
  const aniso = opts.anisotropy ?? 4;
  const step = opts.weaveScale ?? 4;
  const rep = opts.repeat ?? 1.6;

  const albedo = document.createElement('canvas');
  albedo.width = size;
  albedo.height = size;
  const actx = albedo.getContext('2d')!;

  const rough = document.createElement('canvas');
  rough.width = size;
  rough.height = size;
  const rctx = rough.getContext('2d')!;

  const height = document.createElement('canvas');
  height.width = size;
  height.height = size;
  const hctx = height.getContext('2d')!;

  actx.fillStyle = opts.baseHex;
  actx.fillRect(0, 0, size, size);

  // Bright roughness map (0.86-0.96) so material.roughness * roughnessMap stays strictly matte
  rctx.fillStyle = '#e0e0e0';
  rctx.fillRect(0, 0, size, size);

  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, size, size);

  // Painterly multi-tone weathered wool & sun/damp mottling
  for (let i = 0; i < 115; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 26 + rand() * 88;
    const pick = rand();
    const grad = actx.createRadialGradient(x, y, 2, x, y, rad);
    const col = pick < 0.42 ? opts.midHex : pick < 0.78 ? opts.darkHex : opts.highlightHex;
    grad.addColorStop(0, col);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    actx.globalAlpha = 0.15 + rand() * 0.16;
    actx.fillStyle = grad;
    actx.fillRect(x - rad, y - rad, rad * 2, rad * 2);

    rctx.globalAlpha = 0.18;
    rctx.fillStyle = pick < 0.5 ? '#efefef' : '#cecece';
    rctx.beginPath();
    rctx.arc(x, y, rad * 0.72, 0, Math.PI * 2);
    rctx.fill();
  }
  actx.globalAlpha = 1;
  rctx.globalAlpha = 1;

  // Crisp twill / herringbone / wool yarn basket weave micro-texture
  for (let y = 0; y < size; y += step) {
    const rIdx = y / step;
    const rowParity = rIdx % 2;
    for (let x = 0; x < size; x += step) {
      const cIdx = x / step;
      const colParity = cIdx % 2;
      const twill = opts.herringbone
        ? (((cIdx % 10 < 5 ? cIdx + rIdx : cIdx - rIdx + 10) % 4) < 2)
        : ((cIdx + rIdx) % 4) < 2;
      const jitter = (rand() - 0.5) * 18;
      const hVal = Math.max(
        38,
        Math.min(224, (twill ? 158 : 100) + (rowParity === colParity ? 12 : -12) + jitter),
      );
      hctx.fillStyle = `rgb(${hVal},${hVal},${hVal})`;
      hctx.fillRect(x, y, step, step);

      actx.fillStyle = twill ? 'rgba(255,252,245,0.036)' : 'rgba(10,12,16,0.048)';
      actx.fillRect(x, y, step, step);
    }
  }

  // Optional subtle heritage wool pinstripe (waistcoats / clerk trousers)
  if (opts.pinStripe) {
    for (let x = 0; x < size; x += 24) {
      actx.fillStyle = 'rgba(255,248,236,0.055)';
      actx.fillRect(x, 0, 2, size);
      actx.fillStyle = 'rgba(12,12,14,0.065)';
      actx.fillRect(x + 2, 0, 1, size);
    }
  }

  // Organic cloth tension creases & drape folds with dual valley + highlight ridge normals
  for (let i = 0; i < 24; i++) {
    const x0 = rand() * size;
    const y0 = rand() * size;
    const cx = x0 + (rand() - 0.5) * 118;
    const cy = y0 + 28 + rand() * 58;
    const x1 = x0 + (rand() - 0.5) * 136;
    const y1 = y0 + 68 + rand() * 94;
    const lw = 2.2 + rand() * 4.4;

    actx.strokeStyle = opts.darkHex;
    actx.globalAlpha = 0.16;
    actx.lineWidth = lw;
    actx.beginPath();
    actx.moveTo(x0, y0);
    actx.quadraticCurveTo(cx, cy, x1, y1);
    actx.stroke();

    actx.strokeStyle = opts.highlightHex;
    actx.globalAlpha = 0.08;
    actx.lineWidth = lw * 0.65;
    actx.beginPath();
    actx.moveTo(x0 + 3, y0);
    actx.quadraticCurveTo(cx + 3, cy, x1 + 3, y1);
    actx.stroke();

    hctx.strokeStyle = '#424242';
    hctx.globalAlpha = 0.38;
    hctx.lineWidth = lw * 1.15;
    hctx.beginPath();
    hctx.moveTo(x0, y0);
    hctx.quadraticCurveTo(cx, cy, x1, y1);
    hctx.stroke();

    hctx.strokeStyle = '#c8c8c8';
    hctx.globalAlpha = 0.28;
    hctx.lineWidth = lw * 0.75;
    hctx.beginPath();
    hctx.moveTo(x0 + 3.5, y0);
    hctx.quadraticCurveTo(cx + 3.5, cy, x1 + 3.5, y1);
    hctx.stroke();
  }
  actx.globalAlpha = 1;
  hctx.globalAlpha = 1;

  // Tailored subtle vertical & horizontal weave slubs
  for (let i = 0; i < 42; i++) {
    const horiz = rand() < 0.5;
    const pos = rand() * size;
    const start = rand() * size;
    const len = 32 + rand() * 95;
    actx.fillStyle = rand() < 0.5 ? 'rgba(255,250,242,0.045)' : 'rgba(10,12,16,0.05)';
    if (horiz) {
      actx.fillRect(start, pos, len, 1.5);
    } else {
      actx.fillRect(pos, start, 1.5, len);
    }
  }

  // Optional pottery clay smudges & kiln dust for Merchant apron
  if (opts.claySmudges) {
    for (let i = 0; i < 34; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const rx = 14 + rand() * 44;
      const ry = 8 + rand() * 28;
      const ang = rand() * Math.PI;
      actx.save();
      actx.translate(x, y);
      actx.rotate(ang);
      const grad = actx.createRadialGradient(0, 0, 2, 0, 0, rx);
      grad.addColorStop(0, rand() < 0.58 ? '#9c5c40' : '#be8a68');
      grad.addColorStop(1, 'rgba(156,92,64,0)');
      actx.globalAlpha = 0.28 + rand() * 0.3;
      actx.fillStyle = grad;
      actx.beginPath();
      actx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      actx.fill();
      actx.restore();
    }
    actx.globalAlpha = 1;
  }

  // Fine woolen lint fibers & natural edge abrasion
  for (let i = 0; i < 900; i++) {
    actx.fillStyle = rand() < 0.5 ? 'rgba(255,250,242,0.055)' : 'rgba(10,12,16,0.065)';
    actx.fillRect(rand() * size, rand() * size, 2.2, 1.2);
  }

  return {
    map: finalizeTexture(albedo, true, aniso, rep, rep),
    normalMap: heightCanvasToNormalTexture(height, opts.normalStrength ?? 2.4, aniso, rep, rep),
    roughnessMap: finalizeTexture(rough, false, aniso, rep, rep),
  };
}

/**
 * Tactile 512px chunky fisherman-rib knitted wool texture for shawls, neck scarves, and burglar wrap.
 */
export function createKnitWoolSet(
  baseHex: string,
  darkHex: string,
  seed: number,
  anisotropy = 4,
): ProceduralPbrSet {
  const size = 512;
  const rand = createPrng(seed);

  const albedo = document.createElement('canvas');
  albedo.width = size;
  albedo.height = size;
  const actx = albedo.getContext('2d')!;

  const rough = document.createElement('canvas');
  rough.width = size;
  rough.height = size;
  const rctx = rough.getContext('2d')!;

  const height = document.createElement('canvas');
  height.width = size;
  height.height = size;
  const hctx = height.getContext('2d')!;

  actx.fillStyle = baseHex;
  actx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#efefef';
  rctx.fillRect(0, 0, size, size);
  hctx.fillStyle = '#484848';
  hctx.fillRect(0, 0, size, size);

  const colW = 18;
  const rowH = 14;
  for (let x = 0; x < size; x += colW) {
    // Recessed rib groove between knit columns
    actx.fillStyle = 'rgba(0,0,0,0.16)';
    actx.fillRect(x, 0, 3, size);
    hctx.fillStyle = '#2c2c2c';
    hctx.fillRect(x, 0, 3, size);

    for (let y = 0; y < size; y += rowH) {
      const jitter = (rand() - 0.5) * 18;
      const v = Math.max(100, Math.min(242, 186 + jitter));
      hctx.strokeStyle = `rgb(${v},${v},${v})`;
      hctx.lineWidth = 4.5;
      hctx.lineCap = 'round';
      hctx.beginPath();
      hctx.moveTo(x + 3.5, y + 2);
      hctx.lineTo(x + colW * 0.5, y + rowH - 2);
      hctx.lineTo(x + colW - 3.5, y + 2);
      hctx.stroke();

      actx.strokeStyle = rand() < 0.45 ? 'rgba(255,250,240,0.13)' : darkHex;
      actx.globalAlpha = 0.34;
      actx.lineWidth = 3.2;
      actx.lineCap = 'round';
      actx.beginPath();
      actx.moveTo(x + 3.5, y + 2);
      actx.lineTo(x + colW * 0.5, y + rowH - 2);
      actx.lineTo(x + colW - 3.5, y + 2);
      actx.stroke();
    }
  }
  actx.globalAlpha = 1;

  // Fuzzy wool stray fibers
  for (let i = 0; i < 600; i++) {
    actx.fillStyle = rand() < 0.5 ? 'rgba(255,248,236,0.08)' : 'rgba(18,14,10,0.09)';
    actx.fillRect(rand() * size, rand() * size, 3, 1.5);
  }

  return {
    map: finalizeTexture(albedo, true, anisotropy, 2.2, 2.2),
    normalMap: heightCanvasToNormalTexture(height, 2.8, anisotropy, 2.2, 2.2),
    roughnessMap: finalizeTexture(rough, false, anisotropy, 2.2, 2.2),
  };
}

/**
 * Full-grain 512px distressed highland leather PBR set for boots, duty belts, pouches, and suspenders.
 */
export function createLeatherPbrSet(
  baseHex: string,
  darkHex: string,
  seed: number,
  anisotropy = 4,
): ProceduralPbrSet {
  const size = 512;
  const rand = createPrng(seed);

  const albedo = document.createElement('canvas');
  albedo.width = size;
  albedo.height = size;
  const actx = albedo.getContext('2d')!;

  const rough = document.createElement('canvas');
  rough.width = size;
  rough.height = size;
  const rctx = rough.getContext('2d')!;

  const height = document.createElement('canvas');
  height.width = size;
  height.height = size;
  const hctx = height.getContext('2d')!;

  actx.fillStyle = baseHex;
  actx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#9a9a9a';
  rctx.fillRect(0, 0, size, size);
  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, size, size);

  // Pulled-oil wear patches & dark crease staining
  for (let i = 0; i < 72; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 18 + rand() * 64;
    const grad = actx.createRadialGradient(x, y, 2, x, y, rad);
    grad.addColorStop(0, i % 2 === 0 ? darkHex : 'rgba(218,188,154,0.24)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    actx.globalAlpha = 0.24;
    actx.fillStyle = grad;
    actx.fillRect(x - rad, y - rad, rad * 2, rad * 2);

    rctx.globalAlpha = 0.22;
    rctx.fillStyle = i % 2 === 0 ? '#747474' : '#bebebe';
    rctx.beginPath();
    rctx.arc(x, y, rad * 0.68, 0, Math.PI * 2);
    rctx.fill();
  }
  actx.globalAlpha = 1;
  rctx.globalAlpha = 1;

  // Fine pebble grain pores
  for (let i = 0; i < 2400; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 1.2 + rand() * 2.8;
    const h = 104 + Math.floor(rand() * 56);
    hctx.fillStyle = `rgb(${h},${h},${h})`;
    hctx.fillRect(x, y, r, r);
  }

  // Worn scuff marks & micro-creases
  for (let i = 0; i < 36; i++) {
    const x0 = rand() * size;
    const y0 = rand() * size;
    const len = 18 + rand() * 54;
    const ang = rand() * Math.PI * 2;
    actx.strokeStyle = 'rgba(236,214,186,0.18)';
    actx.lineWidth = 1.4;
    actx.beginPath();
    actx.moveTo(x0, y0);
    actx.lineTo(x0 + Math.cos(ang) * len, y0 + Math.sin(ang) * len);
    actx.stroke();

    hctx.strokeStyle = '#5c5c5c';
    hctx.lineWidth = 1.4;
    hctx.beginPath();
    hctx.moveTo(x0, y0);
    hctx.lineTo(x0 + Math.cos(ang) * len, y0 + Math.sin(ang) * len);
    hctx.stroke();
  }

  return {
    map: finalizeTexture(albedo, true, anisotropy, 1.5, 1.5),
    normalMap: heightCanvasToNormalTexture(height, 2.0, anisotropy, 1.5, 1.5),
    roughnessMap: finalizeTexture(rough, false, anisotropy, 1.5, 1.5),
  };
}

/**
 * Oiled walnut wood grain PBR set for the bolt-action rifle stock.
 */
export function createWoodGrainPbrSet(
  baseHex: string,
  darkHex: string,
  seed: number,
  anisotropy = 4,
): ProceduralPbrSet {
  const size = 256;
  const rand = createPrng(seed);

  const albedo = document.createElement('canvas');
  albedo.width = size;
  albedo.height = size;
  const actx = albedo.getContext('2d')!;

  const rough = document.createElement('canvas');
  rough.width = size;
  rough.height = size;
  const rctx = rough.getContext('2d')!;

  const height = document.createElement('canvas');
  height.width = size;
  height.height = size;
  const hctx = height.getContext('2d')!;

  actx.fillStyle = baseHex;
  actx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#9a9a9a';
  rctx.fillRect(0, 0, size, size);
  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 3) {
    const wave = Math.sin(y * 0.08 + rand() * 0.4) * 8;
    actx.strokeStyle = y % 6 === 0 ? darkHex : 'rgba(210,160,110,0.16)';
    actx.globalAlpha = 0.24 + rand() * 0.16;
    actx.lineWidth = 1.5 + rand() * 1.6;
    actx.beginPath();
    actx.moveTo(0, y);
    actx.bezierCurveTo(size * 0.33, y + wave, size * 0.66, y - wave, size, y);
    actx.stroke();

    const hv = y % 6 === 0 ? 105 : 148;
    hctx.strokeStyle = `rgb(${hv},${hv},${hv})`;
    hctx.lineWidth = 2;
    hctx.beginPath();
    hctx.moveTo(0, y);
    hctx.bezierCurveTo(size * 0.33, y + wave, size * 0.66, y - wave, size, y);
    hctx.stroke();
  }
  actx.globalAlpha = 1;

  return {
    map: finalizeTexture(albedo, true, anisotropy, 1.5, 1.0),
    normalMap: heightCanvasToNormalTexture(height, 1.4, anisotropy, 1.5, 1.0),
    roughnessMap: finalizeTexture(rough, false, anisotropy, 1.5, 1.0),
  };
}

/**
 * Wheel-thrown terracotta earthenware clay PBR set for PROP_AMPHORA.
 */
export function createTerracottaClayPbrSet(seed: number, anisotropy = 4): ProceduralPbrSet {
  const size = 256;
  const rand = createPrng(seed);

  const albedo = document.createElement('canvas');
  albedo.width = size;
  albedo.height = size;
  const actx = albedo.getContext('2d')!;

  const rough = document.createElement('canvas');
  rough.width = size;
  rough.height = size;
  const rctx = rough.getContext('2d')!;

  const height = document.createElement('canvas');
  height.width = size;
  height.height = size;
  const hctx = height.getContext('2d')!;

  actx.fillStyle = '#a46447';
  actx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#dedede';
  rctx.fillRect(0, 0, size, size);
  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 3) {
    const shade = 115 + Math.floor(Math.sin(y * 0.38) * 18 + (rand() - 0.5) * 14);
    hctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    hctx.fillRect(0, y, size, 3);
    actx.fillStyle = y % 6 === 0 ? 'rgba(65,34,20,0.09)' : 'rgba(240,210,185,0.06)';
    actx.fillRect(0, y, size, 2);
  }

  for (let i = 0; i < 42; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 16 + rand() * 44;
    const grad = actx.createRadialGradient(x, y, 2, x, y, rad);
    grad.addColorStop(0, i % 3 === 0 ? '#76432e' : i % 3 === 1 ? '#c49071' : '#b77656');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    actx.globalAlpha = 0.24;
    actx.fillStyle = grad;
    actx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  actx.globalAlpha = 1;

  return {
    map: finalizeTexture(albedo, true, anisotropy, 1.5, 1.2),
    normalMap: heightCanvasToNormalTexture(height, 1.8, anisotropy, 1.5, 1.2),
    roughnessMap: finalizeTexture(rough, false, anisotropy, 1.5, 1.2),
  };
}

/**
 * Hand-woven highland wicker / willow basket PBR set for PROP_BASKET.
 */
export function createWickerPbrSet(seed: number, anisotropy = 4): ProceduralPbrSet {
  const size = 256;
  const rand = createPrng(seed);

  const albedo = document.createElement('canvas');
  albedo.width = size;
  albedo.height = size;
  const actx = albedo.getContext('2d')!;

  const rough = document.createElement('canvas');
  rough.width = size;
  rough.height = size;
  const rctx = rough.getContext('2d')!;

  const height = document.createElement('canvas');
  height.width = size;
  height.height = size;
  const hctx = height.getContext('2d')!;

  actx.fillStyle = '#8b6d49';
  actx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#e6e6e6';
  rctx.fillRect(0, 0, size, size);
  hctx.fillStyle = '#5a5a5a';
  hctx.fillRect(0, 0, size, size);

  const rowH = 14;
  const colW = 22;
  for (let row = 0; row < Math.ceil(size / rowH); row++) {
    const y = row * rowH;
    const offset = (row % 2) * (colW * 0.5);
    for (let x = -colW; x < size + colW; x += colW) {
      const shade = rand();
      actx.fillStyle = shade < 0.35 ? '#9f7f56' : shade < 0.72 ? '#856643' : '#6c5134';
      actx.fillRect(x + offset + 1, y + 1, colW - 2, rowH - 2);
      actx.fillStyle = 'rgba(28, 18, 10, 0.32)';
      actx.fillRect(x + offset, y, 2, rowH);
      actx.fillRect(x + offset, y + rowH - 2, colW, 2);

      const hGrad = hctx.createLinearGradient(x + offset, y, x + offset + colW, y);
      hGrad.addColorStop(0, '#444444');
      hGrad.addColorStop(0.5, '#d8d8d8');
      hGrad.addColorStop(1, '#444444');
      hctx.fillStyle = hGrad;
      hctx.fillRect(x + offset + 1, y + 1, colW - 2, rowH - 2);
    }
  }

  return {
    map: finalizeTexture(albedo, true, anisotropy, 2.4, 2.0),
    normalMap: heightCanvasToNormalTexture(height, 2.4, anisotropy, 2.4, 2.0),
    roughnessMap: finalizeTexture(rough, false, anisotropy, 2.4, 2.0),
  };
}

/**
 * Pino-grade 512px combed flowing hair PBR set (600 curved Bezier strands, deep Sobel strand
 * normal map, and soft anisotropic horizontal sheen band in roughnessMap — overcast-safe!).
 */
export function createHairPbrSet(
  baseHex: string,
  darkHex: string,
  seed: number,
  anisotropy = 4,
  highlightHex?: string,
): ProceduralPbrSet {
  const size = 512;
  const rand = createPrng(seed);
  const hiHex = highlightHex ?? '#7a6c62';

  const albedo = document.createElement('canvas');
  albedo.width = size;
  albedo.height = size;
  const actx = albedo.getContext('2d')!;

  const rough = document.createElement('canvas');
  rough.width = size;
  rough.height = size;
  const rctx = rough.getContext('2d')!;

  const height = document.createElement('canvas');
  height.width = size;
  height.height = size;
  const hctx = height.getContext('2d')!;

  actx.fillStyle = baseHex;
  actx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#c8c8c8';
  rctx.fillRect(0, 0, size, size);
  hctx.fillStyle = '#787878';
  hctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 620; i++) {
    const x = rand() * size;
    const w = 1.2 + rand() * 3.1;
    const pick = rand();
    actx.strokeStyle = pick < 0.38 ? darkHex : pick < 0.78 ? baseHex : hiHex;
    actx.lineWidth = w;
    actx.globalAlpha = pick < 0.78 ? 0.68 + rand() * 0.28 : 0.26 + rand() * 0.22;
    const sway = (rand() - 0.5) * 16;
    actx.beginPath();
    actx.moveTo(x, 0);
    actx.bezierCurveTo(x + sway, size * 0.33, x - sway, size * 0.66, x, size);
    actx.stroke();

    const hLum = Math.round(68 + rand() * 144);
    hctx.strokeStyle = `rgb(${hLum},${hLum},${hLum})`;
    hctx.lineWidth = w;
    hctx.globalAlpha = 0.72;
    hctx.beginPath();
    hctx.moveTo(x, 0);
    hctx.bezierCurveTo(x + sway, size * 0.33, x - sway, size * 0.66, x, size);
    hctx.stroke();

    const rLum = Math.round(145 + rand() * 75);
    rctx.strokeStyle = `rgb(${rLum},${rLum},${rLum})`;
    rctx.lineWidth = w;
    rctx.globalAlpha = 0.52;
    rctx.beginPath();
    rctx.moveTo(x, 0);
    rctx.bezierCurveTo(x + sway, size * 0.33, x - sway, size * 0.66, x, size);
    rctx.stroke();
  }
  actx.globalAlpha = 1;
  hctx.globalAlpha = 1;
  rctx.globalAlpha = 1;

  // Soft horizontal silky sheen band matching Pino's combed hair specular falloff
  const glossBand = rctx.createLinearGradient(0, 0, 0, size);
  glossBand.addColorStop(0, 'rgba(220,220,220,0.3)');
  glossBand.addColorStop(0.36, 'rgba(128,128,128,0.32)');
  glossBand.addColorStop(0.64, 'rgba(195,195,195,0.2)');
  glossBand.addColorStop(1, 'rgba(225,225,225,0.26)');
  rctx.fillStyle = glossBand;
  rctx.fillRect(0, 0, size, size);

  return {
    map: finalizeTexture(albedo, true, anisotropy, 1.5, 1.0),
    normalMap: heightCanvasToNormalTexture(height, 2.7, anisotropy, 1.5, 1.0),
    roughnessMap: finalizeTexture(rough, false, anisotropy, 1.5, 1.0),
  };
}

/**
 * Brushed / oxidized metal PBR set for brass buttons/keys/buckles, blued rifle steel, and forged iron.
 */
export function createMetalPbrSet(
  baseHex: string,
  darkHex: string,
  seed: number,
  anisotropy = 4,
): ProceduralPbrSet {
  const size = 256;
  const rand = createPrng(seed);

  const albedo = document.createElement('canvas');
  albedo.width = size;
  albedo.height = size;
  const actx = albedo.getContext('2d')!;

  const rough = document.createElement('canvas');
  rough.width = size;
  rough.height = size;
  const rctx = rough.getContext('2d')!;

  const height = document.createElement('canvas');
  height.width = size;
  height.height = size;
  const hctx = height.getContext('2d')!;

  actx.fillStyle = baseHex;
  actx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#c8c8c8';
  rctx.fillRect(0, 0, size, size);
  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 40; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 12 + rand() * 34;
    const grad = actx.createRadialGradient(x, y, 1, x, y, rad);
    grad.addColorStop(0, darkHex);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    actx.globalAlpha = 0.16;
    actx.fillStyle = grad;
    actx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  actx.globalAlpha = 1;

  for (let y = 0; y < size; y += 2) {
    actx.fillStyle = rand() < 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.05)';
    actx.fillRect(0, y, size, 1);
    const hv = 118 + Math.floor(rand() * 20);
    hctx.fillStyle = `rgb(${hv},${hv},${hv})`;
    hctx.fillRect(0, y, size, 1);
  }

  return {
    map: finalizeTexture(albedo, true, anisotropy, 1, 1),
    normalMap: heightCanvasToNormalTexture(height, 1.0, anisotropy, 1, 1),
    roughnessMap: finalizeTexture(rough, false, anisotropy, 1, 1),
  };
}

/**
 * Helper to build a Blender-Principled-BSDF-safe MeshStandardMaterial from a procedural PBR set.
 */
export function makeStandardMaterial(
  pbr: ProceduralPbrSet,
  opts: {
    roughness: number;
    metalness: number;
    normalScale?: number;
    side?: THREE.Side;
    name?: string;
  },
): THREE.MeshStandardMaterial {
  const ns = opts.normalScale ?? 0.85;
  return new THREE.MeshStandardMaterial({
    map: pbr.map,
    normalMap: pbr.normalMap,
    normalScale: new THREE.Vector2(ns, ns),
    roughnessMap: pbr.roughnessMap,
    roughness: opts.roughness,
    metalness: opts.metalness,
    side: opts.side ?? THREE.FrontSide,
    name: opts.name,
  });
}

/**
 * High-resolution 1024x1024 Pino-grade minimalist anime face painter with 7 genuinely UNIQUE
 * eye shapes, iris hues, brow geometries, noses, mouths, age lines, and facial hair (Rule #15).
 */
export function createCharacterFaceController(
  profile: FaceProfile,
  anisotropy = 4,
): FaceTextureController {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;

  const arch = profile.archetype;

  const drawFace = (blink: number, lookX: number, lookY: number) => {
    const b = THREE.MathUtils.clamp(blink, 0, 1);
    const openFrac = Math.max(0.05, 1 - b);
    const lx = THREE.MathUtils.clamp(lookX, -1, 1);
    const ly = THREE.MathUtils.clamp(lookY, -1, 1);

    // 1. Clean warm matte skin matching skinMat seamlessly at UV borders (zero edge seam)
    ctx.fillStyle = profile.skinHex;
    ctx.fillRect(0, 0, size, size);

    // Soft centered 3D facial glow (fades completely to 0 before UV edge)
    const faceGlow = ctx.createRadialGradient(
      size * 0.5,
      size * 0.52,
      size * 0.06,
      size * 0.5,
      size * 0.52,
      size * 0.44,
    );
    faceGlow.addColorStop(0, 'rgba(255, 232, 206, 0.28)');
    faceGlow.addColorStop(0.65, 'rgba(246, 218, 190, 0.10)');
    faceGlow.addColorStop(1, 'rgba(240, 210, 180, 0)');
    ctx.fillStyle = faceGlow;
    ctx.fillRect(0, 0, size, size);

    // Top hat/hair brow shadow
    const topShadow = ctx.createLinearGradient(0, size * 0.03, 0, size * 0.34);
    const topStrength = arch === 'burglar' ? 0.34 : arch === 'guard' || arch === 'leader' ? 0.24 : 0.16;
    topShadow.addColorStop(0, `rgba(56, 36, 24, ${topStrength})`);
    topShadow.addColorStop(0.6, `rgba(74, 48, 32, ${topStrength * 0.32})`);
    topShadow.addColorStop(1, 'rgba(74, 48, 32, 0)');
    ctx.fillStyle = topShadow;
    ctx.fillRect(size * 0.05, size * 0.03, size * 0.9, size * 0.31);

    // Subtle chin contour shadow
    const chinShadow = ctx.createLinearGradient(0, size * 0.84, 0, size * 0.98);
    chinShadow.addColorStop(0, 'rgba(116, 74, 48, 0)');
    chinShadow.addColorStop(0.7, 'rgba(116, 74, 48, 0.16)');
    chinShadow.addColorStop(1, 'rgba(116, 74, 48, 0.04)');
    ctx.fillStyle = chinShadow;
    ctx.fillRect(size * 0.12, size * 0.84, size * 0.76, size * 0.14);

    // Archetype-specific cheek warmth / hollow fatigue / clay speck
    const blushMap: Record<FaceArchetype, number> = {
      pino: 0.14,
      guard: 0.06,
      merchant: 0.22,
      innkeeper: 0.2,
      burglar: 0.02,
      leader: 0.09,
      clerk: 0.04,
      matron: 0.12,
      vendor: 0.2,
      townsman: 0.1,
      townswoman: 0.22,
      laborer: 0.16,
      shutter: 0.06,
    };
    const blushAlpha = blushMap[arch];
    for (const cx of [224, 800]) {
      const g = ctx.createRadialGradient(cx, 650, 14, cx, 650, 118);
      g.addColorStop(0, `rgba(212, 112, 88, ${blushAlpha})`);
      g.addColorStop(1, 'rgba(212, 112, 88, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(cx - 120, 530, 240, 240);
    }

    // Merchant's charming smudge of terracotta clay on left cheekbone
    if (arch === 'merchant') {
      ctx.save();
      ctx.translate(778, 636);
      ctx.rotate(-0.32);
      ctx.fillStyle = 'rgba(156, 92, 64, 0.36)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 38, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2. Sculpted Facial Hair (Merchant's rich layered rustic beard, Leader's gritty jaw stubble)
    if (arch === 'merchant') {
      const beardGrad = ctx.createLinearGradient(0, 620, 0, size);
      beardGrad.addColorStop(0, 'rgba(84, 58, 38, 0)');
      beardGrad.addColorStop(0.22, 'rgba(78, 52, 34, 0.62)');
      beardGrad.addColorStop(0.65, 'rgba(64, 42, 26, 0.86)');
      beardGrad.addColorStop(1, 'rgba(48, 31, 19, 0.94)');
      ctx.fillStyle = beardGrad;
      ctx.beginPath();
      ctx.moveTo(78, 608);
      ctx.quadraticCurveTo(220, 694, 512, 704);
      ctx.quadraticCurveTo(804, 694, 946, 608);
      ctx.lineTo(970, size);
      ctx.lineTo(54, size);
      ctx.closePath();
      ctx.fill();

      // Textured beard hair strokes
      const rand = createPrng(9201);
      for (let i = 0; i < 420; i++) {
        const bx = 96 + rand() * 832;
        const by = 660 + rand() * 340;
        const dMouth = Math.hypot((bx - 512) * 0.65, by - 790);
        if (dMouth < 88) continue;
        ctx.strokeStyle = rand() < 0.5 ? 'rgba(46, 30, 18, 0.55)' : 'rgba(116, 84, 56, 0.35)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + (rand() - 0.5) * 10, by + 22 + rand() * 18);
        ctx.stroke();
      }

      // Warm full curled craftsman mustache framing his smile
      ctx.fillStyle = '#4c3422';
      ctx.beginPath();
      ctx.moveTo(512, 728);
      ctx.quadraticCurveTo(420, 718, 368, 774);
      ctx.quadraticCurveTo(436, 770, 512, 754);
      ctx.quadraticCurveTo(588, 770, 656, 774);
      ctx.quadraticCurveTo(604, 718, 512, 728);
      ctx.closePath();
      ctx.fill();
    } else if (arch === 'leader') {
      // Rugged dark jaw stubble shadow & coarse dots
      const stubGrad = ctx.createLinearGradient(0, 668, 0, size);
      stubGrad.addColorStop(0, 'rgba(54, 40, 30, 0)');
      stubGrad.addColorStop(0.35, 'rgba(58, 42, 32, 0.28)');
      stubGrad.addColorStop(1, 'rgba(48, 34, 24, 0.44)');
      ctx.fillStyle = stubGrad;
      ctx.beginPath();
      ctx.moveTo(100, 666);
      ctx.quadraticCurveTo(280, 730, 512, 736);
      ctx.quadraticCurveTo(744, 730, 924, 666);
      ctx.lineTo(950, size);
      ctx.lineTo(74, size);
      ctx.closePath();
      ctx.fill();

      const rand = createPrng(9205);
      ctx.fillStyle = 'rgba(44, 30, 22, 0.42)';
      for (let i = 0; i < 300; i++) {
        const sx = 120 + rand() * 784;
        const sy = 700 + rand() * 290;
        if (Math.hypot((sx - 512) * 0.65, sy - 806) < 76) continue;
        ctx.fillRect(sx, sy, 5, 5);
      }
    } else if (arch === 'townsman') {
      // Signature neatly-trimmed highland gentleman's handlebar mustache (Sheet LD-105)
      ctx.fillStyle = '#30251e';
      ctx.beginPath();
      ctx.moveTo(512, 724);
      ctx.quadraticCurveTo(436, 706, 378, 756);
      ctx.quadraticCurveTo(438, 760, 512, 746);
      ctx.quadraticCurveTo(586, 760, 646, 756);
      ctx.quadraticCurveTo(588, 706, 512, 724);
      ctx.closePath();
      ctx.fill();
    } else if (arch === 'laborer') {
      // Light honest working-day jaw stubble
      const rand = createPrng(9209);
      ctx.fillStyle = 'rgba(58, 44, 34, 0.25)';
      for (let i = 0; i < 190; i++) {
        const sx = 160 + rand() * 704;
        const sy = 735 + rand() * 245;
        if (Math.hypot((sx - 512) * 0.65, sy - 804) < 78) continue;
        ctx.fillRect(sx, sy, 4, 4);
      }
    }

    // 3. SEVEN COMPLETELY DISTINCT EYE SHAPES, IRIS COLORS, LASHES & BROWS
    const drawDistinctEyeAndBrow = (cx: number, isViewerLeft: boolean) => {
      // outerSign = -1 for viewer's left eye (outer corner is left), +1 for viewer's right eye
      const outer = isViewerLeft ? -1 : 1;
      const inner = -outer;

      const eyeY =
        arch === 'burglar'
          ? 500
          : arch === 'leader'
            ? 514
            : arch === 'innkeeper'
              ? 534
              : 522;
      const pdx = lx * 32;
      const pdy = ly * 16;

      // Per-archetype eye geometry & iris styling
      const cfg = {
        pino: {
          halfW: 118,
          openH: 128, // calm, large expressive protagonist anime eyes (slate-teal depth)
          irisW: 116,
          irisTop: '#161f26',
          irisMid: '#2d4552',
          irisBot: '#5b8291',
          pupilR: 28,
          lashThick: 22,
          tiltOuter: -4,
          tiltInner: 4,
          upperFlatness: 0.36,
          lowerRound: 0.92,
          catchMain: 18,
        },
        guard: {
          halfW: 108,
          openH: 106,
          irisW: 102,
          irisTop: '#161d24',
          irisMid: '#24323f',
          irisBot: '#465d70',
          pupilR: 26,
          lashThick: 22,
          tiltOuter: -4,
          tiltInner: 4,
          upperFlatness: 0.75,
          lowerRound: 0.85,
          catchMain: 12,
        },
        merchant: {
          halfW: 112,
          openH: 114,
          irisW: 110,
          irisTop: '#24160e',
          irisMid: '#4c301c',
          irisBot: '#8b5c34',
          pupilR: 28,
          lashThick: 18,
          tiltOuter: 10,
          tiltInner: 4,
          upperFlatness: 0.3,
          lowerRound: 0.45,
          catchMain: 17,
        },
        innkeeper: {
          halfW: 104,
          openH: 132,
          irisW: 96,
          irisTop: '#1e1c1a',
          irisMid: '#443f38',
          irisBot: '#736a5e',
          pupilR: 24,
          lashThick: 15,
          tiltOuter: 18,
          tiltInner: -6,
          upperFlatness: 0.25,
          lowerRound: 1.05,
          catchMain: 15,
        },
        burglar: {
          halfW: 122,
          openH: 74,
          irisW: 84,
          irisTop: '#0d0f12',
          irisMid: '#1f252c',
          irisBot: '#4a5562',
          pupilR: 18,
          lashThick: 28,
          tiltOuter: -24,
          tiltInner: 22,
          upperFlatness: 0.9,
          lowerRound: 0.5,
          catchMain: 8,
        },
        leader: {
          halfW: 116,
          openH: 88,
          irisW: 98,
          irisTop: '#140f0b',
          irisMid: '#302218',
          irisBot: '#5b4230',
          pupilR: 24,
          lashThick: 26,
          tiltOuter: -8,
          tiltInner: 12,
          upperFlatness: 0.95,
          lowerRound: 0.62,
          catchMain: 9,
        },
        clerk: {
          halfW: 98,
          openH: 118,
          irisW: 76,
          irisTop: '#1a2018',
          irisMid: '#333e2f',
          irisBot: '#5c6c54',
          pupilR: 17,
          lashThick: 14,
          tiltOuter: 4,
          tiltInner: -4,
          upperFlatness: 0.35,
          lowerRound: 1.0,
          catchMain: 11,
        },
        matron: {
          halfW: 110,
          openH: 102,
          irisW: 96,
          irisTop: '#1b1316',
          irisMid: '#3d2930',
          irisBot: '#6f4e58',
          pupilR: 24,
          lashThick: 20,
          tiltOuter: -12,
          tiltInner: 6,
          upperFlatness: 0.45,
          lowerRound: 0.78,
          catchMain: 14,
        },
        vendor: {
          halfW: 110,
          openH: 116,
          irisW: 104,
          irisTop: '#24180f',
          irisMid: '#4e3522',
          irisBot: '#8c6542',
          pupilR: 26,
          lashThick: 18,
          tiltOuter: 8,
          tiltInner: 4,
          upperFlatness: 0.3,
          lowerRound: 0.55,
          catchMain: 16,
        },
        townsman: {
          halfW: 106,
          openH: 104,
          irisW: 98,
          irisTop: '#161a1f',
          irisMid: '#303b46',
          irisBot: '#596b7c',
          pupilR: 24,
          lashThick: 20,
          tiltOuter: -2,
          tiltInner: 4,
          upperFlatness: 0.6,
          lowerRound: 0.8,
          catchMain: 13,
        },
        townswoman: {
          halfW: 112,
          openH: 124,
          irisW: 108,
          irisTop: '#1e1612',
          irisMid: '#453227',
          irisBot: '#7d5c48',
          pupilR: 26,
          lashThick: 19,
          tiltOuter: 4,
          tiltInner: 2,
          upperFlatness: 0.28,
          lowerRound: 0.96,
          catchMain: 17,
        },
        laborer: {
          halfW: 110,
          openH: 108,
          irisW: 102,
          irisTop: '#1a1510',
          irisMid: '#3a2d21',
          irisBot: '#67523c',
          pupilR: 25,
          lashThick: 22,
          tiltOuter: 6,
          tiltInner: 2,
          upperFlatness: 0.55,
          lowerRound: 0.82,
          catchMain: 13,
        },
        shutter: {
          halfW: 104,
          openH: 118,
          irisW: 84, // cautious alert sclera around iris
          irisTop: '#161b20',
          irisMid: '#2e3a44',
          irisBot: '#576b7a',
          pupilR: 19,
          lashThick: 17,
          tiltOuter: -6,
          tiltInner: 6,
          upperFlatness: 0.42,
          lowerRound: 0.94,
          catchMain: 12,
        },
      }[arch];

      const curH = cfg.openH * openFrac;
      const topY = eyeY - curH * 0.56;
      const botY = eyeY + curH * 0.56;
      const outerX = cx + outer * cfg.halfW;
      const innerX = cx + inner * cfg.halfW;
      const outerY = eyeY + cfg.tiltOuter;
      const innerY = eyeY + cfg.tiltInner;

      // Under-eye character shading (Burglar hollow sleepless shadow, Innkeeper soft bags, Clerk tired line)
      if (arch === 'burglar') {
        const darkBag = ctx.createRadialGradient(cx, botY + 14, 10, cx, botY + 14, cfg.halfW * 1.15);
        darkBag.addColorStop(0, 'rgba(38, 30, 34, 0.44)');
        darkBag.addColorStop(1, 'rgba(38, 30, 34, 0)');
        ctx.fillStyle = darkBag;
        ctx.fillRect(cx - 140, botY - 40, 280, 120);
      } else if (arch === 'innkeeper' || arch === 'matron') {
        ctx.strokeStyle = 'rgba(118, 76, 54, 0.34)';
        ctx.lineWidth = arch === 'innkeeper' ? 6.5 : 4.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - cfg.halfW * 0.65, botY + 26);
        ctx.quadraticCurveTo(cx, botY + 46, cx + cfg.halfW * 0.72, botY + 22);
        ctx.stroke();
      } else if (arch === 'clerk') {
        ctx.strokeStyle = 'rgba(92, 74, 86, 0.28)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(cx - cfg.halfW * 0.55, botY + 22);
        ctx.quadraticCurveTo(cx, botY + 34, cx + cfg.halfW * 0.55, botY + 22);
        ctx.stroke();
      }

      // Upper eyelid crease (height & curve unique per character)
      ctx.strokeStyle = arch === 'burglar' || arch === 'leader' ? 'rgba(84, 52, 36, 0.46)' : 'rgba(118, 76, 52, 0.34)';
      ctx.lineWidth = arch === 'matron' ? 5.5 : 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(innerX - inner * 14, topY - 22 + cfg.tiltInner * 0.4);
      ctx.quadraticCurveTo(cx, topY - (arch === 'innkeeper' ? 42 : 30), outerX - outer * 10, topY - 18 + cfg.tiltOuter * 0.4);
      ctx.stroke();

      if (openFrac <= 0.14) {
        // Distinct closed blink curve (Merchant happy upward arch, others gentle calm downward blink)
        ctx.strokeStyle = '#181412';
        ctx.lineWidth = 17;
        ctx.lineCap = 'round';
        ctx.beginPath();
        if (arch === 'merchant') {
          ctx.moveTo(outerX, eyeY + 8);
          ctx.quadraticCurveTo(cx, eyeY - 26, innerX, eyeY + 8);
        } else {
          ctx.moveTo(outerX, eyeY + 6);
          ctx.quadraticCurveTo(cx, eyeY + 28, innerX, eyeY + 6);
        }
        ctx.stroke();
      } else {
        // Clipped sclera pocket with bespoke archetype eye contour
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(innerX, innerY);
        ctx.quadraticCurveTo(cx, topY - (1 - cfg.upperFlatness) * 26, outerX, outerY);
        if (arch === 'merchant') {
          // Warm smiling upturned lower cheek push
          ctx.quadraticCurveTo(cx, botY - 12, innerX, innerY);
        } else {
          ctx.quadraticCurveTo(cx, botY + cfg.lowerRound * 26, innerX, innerY);
        }
        ctx.closePath();

        const scleraGrad = ctx.createLinearGradient(cx, topY, cx, botY);
        scleraGrad.addColorStop(0, arch === 'burglar' ? '#cec4ba' : '#dfd7cc');
        scleraGrad.addColorStop(0.26, '#f8f3ec');
        scleraGrad.addColorStop(1, '#eee6dc');
        ctx.fillStyle = scleraGrad;
        ctx.fill();
        ctx.clip();

        // Colored multi-layered iris + distinct pupil
        const irisCx = cx + inner * (arch === 'clerk' ? 6 : 12) + pdx;
        const irisCy = eyeY + (arch === 'leader' || arch === 'burglar' ? -4 : 2) + pdy;
        const irisH = Math.max(24, curH * (arch === 'clerk' ? 0.88 : 1.08));
        const irisGrad = ctx.createLinearGradient(irisCx, topY, irisCx, botY);
        irisGrad.addColorStop(0, cfg.irisTop);
        irisGrad.addColorStop(0.55, cfg.irisMid);
        irisGrad.addColorStop(1, cfg.irisBot);

        ctx.fillStyle = irisGrad;
        ctx.beginPath();
        if (arch === 'clerk' || arch === 'innkeeper') {
          ctx.ellipse(irisCx, irisCy, cfg.irisW * 0.5, irisH * 0.54, 0, 0, Math.PI * 2);
        } else {
          ctx.roundRect(
            irisCx - cfg.irisW * 0.5,
            topY - 10 + pdy,
            cfg.irisW,
            irisH + 14,
            [20, 20, 44, 44],
          );
        }
        ctx.fill();

        // Deep central pupil
        ctx.fillStyle = '#0d0b0a';
        ctx.beginPath();
        ctx.ellipse(
          irisCx,
          irisCy + 2,
          cfg.pupilR,
          Math.min(cfg.pupilR * 1.15, curH * 0.36),
          0,
          0,
          Math.PI * 2,
        );
        ctx.fill();

        // Warm lower-iris crescent luminescence
        ctx.fillStyle = 'rgba(255, 232, 202, 0.24)';
        ctx.beginPath();
        ctx.ellipse(
          irisCx,
          botY - curH * 0.2,
          cfg.irisW * 0.32,
          Math.max(6, curH * 0.12),
          0,
          0,
          Math.PI * 2,
        );
        ctx.fill();

        // Crisp specular catchlights (sized by archetype personality!)
        ctx.fillStyle = 'rgba(255, 253, 248, 0.88)';
        ctx.beginPath();
        ctx.ellipse(
          irisCx - 20,
          irisCy - curH * 0.2,
          cfg.catchMain,
          Math.max(5, cfg.catchMain * 0.85),
          -0.25,
          0,
          Math.PI * 2,
        );
        ctx.fill();

        if (arch === 'pino' || arch === 'merchant' || arch === 'innkeeper' || arch === 'matron' || arch === 'townswoman' || arch === 'vendor') {
          ctx.fillStyle = 'rgba(255, 250, 244, 0.52)';
          ctx.beginPath();
          ctx.arc(irisCx + 18, irisCy + curH * 0.18, cfg.catchMain * 0.45, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        // Bold bespoke upper lash bar (with winged outer flick for Matron, flat heavy bar for Guard/Leader)
        ctx.fillStyle = '#161210';
        ctx.beginPath();
        ctx.moveTo(innerX - inner * 6, innerY + 2);
        ctx.quadraticCurveTo(cx, topY - (1 - cfg.upperFlatness) * 28 - cfg.lashThick * 0.65, outerX + outer * (arch === 'matron' ? 24 : 10), outerY - (arch === 'matron' ? 12 : 2));
        ctx.lineTo(outerX + outer * 4, outerY + cfg.lashThick * 0.55);
        ctx.quadraticCurveTo(cx, topY - (1 - cfg.upperFlatness) * 22 + cfg.lashThick * 0.45, innerX, innerY + cfg.lashThick * 0.45);
        ctx.closePath();
        ctx.fill();

        // Lower lid contour line
        ctx.strokeStyle = arch === 'matron' ? 'rgba(56, 36, 32, 0.52)' : 'rgba(104, 68, 48, 0.36)';
        ctx.lineWidth = arch === 'matron' ? 5.5 : 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(innerX + outer * 20, botY - 2);
        ctx.quadraticCurveTo(cx, botY + (arch === 'merchant' ? -8 : 16), outerX - outer * 14, outerY + 12);
        ctx.stroke();

        // Merchant joyful crow's-feet crinkles at outer eye corners
        if (arch === 'merchant') {
          ctx.strokeStyle = 'rgba(116, 74, 52, 0.36)';
          ctx.lineWidth = 4.5;
          ctx.beginPath();
          ctx.moveTo(outerX + outer * 8, outerY - 2);
          ctx.lineTo(outerX + outer * 32, outerY - 12);
          ctx.moveTo(outerX + outer * 8, outerY + 14);
          ctx.lineTo(outerX + outer * 30, outerY + 16);
          ctx.stroke();
        }
      }

      // BESPOKE EYEBROWS (dramatically different shape, height, thickness & angle per character)
      ctx.strokeStyle = profile.browHex;
      ctx.lineCap = 'round';
      ctx.beginPath();
      if (arch === 'pino') {
        // Calm, clean, gently arched protagonist brows
        ctx.lineWidth = 17;
        ctx.moveTo(outerX + outer * 10, eyeY - 108);
        ctx.quadraticCurveTo(cx, eyeY - 126, innerX + inner * 6, eyeY - 108);
      } else if (arch === 'guard' || arch === 'townsman') {
        // Thick, flat, stoic disciplined brows
        ctx.lineWidth = 22;
        ctx.moveTo(outerX + outer * 8, eyeY - 104);
        ctx.quadraticCurveTo(cx, eyeY - 110, innerX + inner * 6, eyeY - 96);
      } else if (arch === 'merchant' || arch === 'vendor') {
        // Warm friendly raised curved brows
        ctx.lineWidth = 21;
        ctx.moveTo(outerX + outer * 6, eyeY - 98);
        ctx.quadraticCurveTo(cx, eyeY - 144, innerX + inner * 4, eyeY - 114);
      } else if (arch === 'innkeeper' || arch === 'shutter') {
        // Soft, worried-polite lifted brows
        ctx.lineWidth = 16;
        ctx.moveTo(outerX + outer * 8, eyeY - 94);
        ctx.quadraticCurveTo(cx, eyeY - 126, innerX + inner * 6, eyeY - 134);
      } else if (arch === 'burglar') {
        // Fiercely slashed, jagged predatory V-brows pressed right onto the eyelids
        ctx.lineWidth = 26;
        ctx.moveTo(outerX + outer * 14, eyeY - 112);
        ctx.quadraticCurveTo(cx, eyeY - 84, innerX + inner * 12, eyeY - 46);
      } else if (arch === 'leader') {
        // Heavy, bushy, low-set stern furrowed brows
        ctx.lineWidth = 28;
        ctx.moveTo(outerX + outer * 10, eyeY - 104);
        ctx.quadraticCurveTo(cx, eyeY - 98, innerX + inner * 10, eyeY - 72);
      } else if (arch === 'clerk') {
        // Thin, tense, slightly ASYMMETRIC worried brows
        ctx.lineWidth = 13;
        const asymLift = isViewerLeft ? -14 : 6;
        ctx.moveTo(outerX + outer * 4, eyeY - 100 + asymLift * 0.4);
        ctx.quadraticCurveTo(cx, eyeY - 118 + asymLift, innerX + inner * 8, eyeY - 124 + asymLift * 0.5);
      } else if (arch === 'laborer') {
        // Honest broad working-man brows slightly relaxed at outer corners
        ctx.lineWidth = 22;
        ctx.moveTo(outerX + outer * 6, eyeY - 96);
        ctx.quadraticCurveTo(cx, eyeY - 116, innerX + inner * 6, eyeY - 104);
      } else {
        // Matron & Townswoman: refined, sculpted arched brows
        ctx.lineWidth = 14;
        ctx.moveTo(outerX + outer * 12, eyeY - 98);
        ctx.quadraticCurveTo(cx + outer * 8, eyeY - 134, innerX + inner * 6, eyeY - 104);
      }
      ctx.stroke();
    };

    drawDistinctEyeAndBrow(328, true);
    drawDistinctEyeAndBrow(696, false);

    // Glabella frown furrow between brows for Burglar & Leader
    if (arch === 'burglar' || arch === 'leader') {
      ctx.strokeStyle = 'rgba(92, 56, 38, 0.48)';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(492, 412);
      ctx.lineTo(488, 466);
      ctx.moveTo(532, 412);
      ctx.lineTo(536, 466);
      ctx.stroke();
    }

    // Age & character lines (Innkeeper & Matron)
    if (arch === 'innkeeper' || arch === 'matron') {
      ctx.strokeStyle = 'rgba(116, 74, 52, 0.34)';
      ctx.lineWidth = arch === 'innkeeper' ? 6 : 4.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(356, 294);
      ctx.quadraticCurveTo(512, 276, 668, 294);
      ctx.moveTo(392, 326);
      ctx.quadraticCurveTo(512, 312, 632, 326);
      ctx.stroke();

      // Nasolabial smile/character creases
      ctx.beginPath();
      ctx.moveTo(340, 704);
      ctx.quadraticCurveTo(318, 766, 344, 822);
      ctx.moveTo(684, 704);
      ctx.quadraticCurveTo(706, 766, 680, 822);
      ctx.stroke();
    }

    // Distinct minimalist anime nose shading (varies cleanly by character build)
    ctx.strokeStyle = 'rgba(112, 72, 48, 0.38)';
    ctx.lineWidth = arch === 'leader' || arch === 'merchant' ? 8 : 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (arch === 'merchant' || arch === 'innkeeper') {
      // Soft rounded friendly nose tip shadow
      ctx.moveTo(506, 620);
      ctx.quadraticCurveTo(494, 666, 512, 672);
      ctx.quadraticCurveTo(530, 672, 524, 662);
    } else if (arch === 'matron' || arch === 'clerk') {
      // Delicate slender nose wedge
      ctx.moveTo(510, 616);
      ctx.lineTo(504, 664);
      ctx.lineTo(520, 668);
    } else {
      // Strong angled bridge shadow
      ctx.moveTo(506, 608);
      ctx.lineTo(496, 664);
      ctx.lineTo(524, 670);
    }
    ctx.stroke();

    // 4. COMPLETELY DISTINCT MOUTH EXPRESSIONS (omitted when covered by Burglar wrap)
    if (!profile.coveredLowerFace) {
      ctx.lineCap = 'round';
      if (arch === 'merchant') {
        // Big warm jovial open smile with subtle teeth gleam inside beard
        ctx.fillStyle = '#5c2c24';
        ctx.beginPath();
        ctx.moveTo(418, 782);
        ctx.quadraticCurveTo(512, 858, 606, 782);
        ctx.quadraticCurveTo(512, 796, 418, 782);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#f2eae0';
        ctx.beginPath();
        ctx.moveTo(434, 786);
        ctx.quadraticCurveTo(512, 814, 590, 786);
        ctx.quadraticCurveTo(512, 798, 434, 786);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = '#241814';
        ctx.lineWidth = 11;
        ctx.beginPath();
        ctx.moveTo(414, 780);
        ctx.quadraticCurveTo(512, 856, 610, 780);
        ctx.stroke();
      } else if (arch === 'innkeeper') {
        // Warm polite welcoming closed smile with upturned corners
        ctx.strokeStyle = '#2a1d17';
        ctx.lineWidth = 12;
        ctx.beginPath();
        ctx.moveTo(416, 792);
        ctx.quadraticCurveTo(512, 842, 608, 792);
        ctx.stroke();

        // Corner dimples
        ctx.lineWidth = 6;
        ctx.strokeStyle = 'rgba(118, 76, 54, 0.4)';
        ctx.beginPath();
        ctx.moveTo(404, 784);
        ctx.lineTo(418, 798);
        ctx.moveTo(620, 784);
        ctx.lineTo(606, 798);
        ctx.stroke();
      } else if (arch === 'leader') {
        // Hard-bitten grim downturned scowl
        ctx.strokeStyle = '#231814';
        ctx.lineWidth = 15;
        ctx.beginPath();
        ctx.moveTo(406, 824);
        ctx.quadraticCurveTo(512, 780, 618, 824);
        ctx.stroke();
      } else if (arch === 'clerk') {
        // Tight, uneasy, slightly crooked nervous mouth
        ctx.strokeStyle = '#281d18';
        ctx.lineWidth = 11;
        ctx.beginPath();
        ctx.moveTo(436, 804);
        ctx.bezierCurveTo(476, 796, 534, 814, 588, 794);
        ctx.stroke();
      } else if (arch === 'matron') {
        // Dignified, resolute shaped lips with subtle muted rose-umber tint
        ctx.fillStyle = 'rgba(164, 96, 94, 0.56)';
        ctx.beginPath();
        ctx.moveTo(434, 802);
        ctx.quadraticCurveTo(476, 784, 512, 794);
        ctx.quadraticCurveTo(548, 784, 590, 802);
        ctx.quadraticCurveTo(512, 834, 434, 802);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = '#341e1d';
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.moveTo(432, 802);
        ctx.quadraticCurveTo(512, 798, 592, 802);
        ctx.stroke();
      } else if (arch === 'pino') {
        // Calm, quiet, observant traveler gentle smile
        ctx.strokeStyle = '#281c16';
        ctx.lineWidth = 11;
        ctx.beginPath();
        ctx.moveTo(438, 798);
        ctx.quadraticCurveTo(512, 822, 586, 796);
        ctx.stroke();
      } else if (arch === 'vendor' || arch === 'townswoman') {
        // Warm friendly market smile
        ctx.strokeStyle = '#2a1c17';
        ctx.lineWidth = 11;
        ctx.beginPath();
        ctx.moveTo(426, 792);
        ctx.quadraticCurveTo(512, 838, 598, 792);
        ctx.stroke();
      } else if (arch === 'shutter') {
        // Cautious hushed slightly parted worry line
        ctx.strokeStyle = '#281d18';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(448, 808);
        ctx.quadraticCurveTo(512, 794, 576, 808);
        ctx.stroke();
      } else {
        // Guard, Townsman, Laborer: steady, composed, firm straight mouth
        ctx.strokeStyle = '#241a16';
        ctx.lineWidth = 13;
        ctx.beginPath();
        ctx.moveTo(426, 804);
        ctx.quadraticCurveTo(512, 798, 598, 804);
        ctx.stroke();
      }

      // Soft lower lip shadow accent
      ctx.strokeStyle = 'rgba(128, 82, 58, 0.24)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(468, 840);
      ctx.quadraticCurveTo(512, 850, 556, 840);
      ctx.stroke();
    }

    texture.needsUpdate = true;
  };

  drawFace(0, 0, 0);

  let lastKey = '';
  return {
    texture,
    setExpression: (blink: number, lookX = 0, lookY = 0) => {
      const qb = Math.round(blink * 12) / 12;
      const qx = Math.round(lookX * 10) / 10;
      const qy = Math.round(lookY * 10) / 10;
      const key = `${qb}|${qx}|${qy}`;
      if (key === lastKey) return;
      lastKey = key;
      drawFace(qb, qx, qy);
    },
    dispose: () => texture.dispose(),
  };
}

/**
 * Soft radial contact shadow plane placed beneath each grounded subject (excluded from GLB export).
 */
export function createContactShadowPlane(radiusX: number, radiusZ: number, opacity = 0.42): THREE.Mesh {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(8, 12, 18, 0.88)');
  grad.addColorStop(0.55, 'rgba(10, 14, 22, 0.44)');
  grad.addColorStop(1, 'rgba(10, 14, 22, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity,
    depthWrite: false,
  });
  const geo = new THREE.PlaneGeometry(radiusX * 2, radiusZ * 2);
  geo.rotateX(-Math.PI / 2);

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.002;
  mesh.renderOrder = 1;
  mesh.name = 'ContactShadowHelper';
  mesh.userData.excludeFromGlbExport = true;
  return mesh;
}

/**
 * Subtle studio look-dev turntable grid texture (1.0m major, 0.2m minor subdivisions).
 */
export function createTurntableGridTexture(anisotropy = 4): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#252e38';
  ctx.fillRect(0, 0, size, size);

  const rand = createPrng(8801);
  for (let i = 0; i < 450; i++) {
    ctx.fillStyle = rand() < 0.5 ? 'rgba(255,255,255,0.014)' : 'rgba(0,0,0,0.02)';
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }

  // 5 subdivisions per 1.0m tile = 0.2m grid cells
  const sub = size / 5;
  ctx.strokeStyle = 'rgba(162, 188, 212, 0.12)';
  ctx.lineWidth = 1.5;
  for (let i = 1; i < 5; i++) {
    const p = Math.round(i * sub) + 0.5;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  // 1.0m major border lines
  ctx.strokeStyle = 'rgba(196, 218, 238, 0.28)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(1, 1, size - 2, size - 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Calibrated metric height ruler backdrop texture (0.0m to 2.2m, 0.2m minor / 1.0m major ticks).
 */
export function createHeightRulerTexture(
  widthM: number,
  heightM: number,
  anisotropy = 4,
): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
  bgGrad.addColorStop(0, 'rgba(34, 44, 56, 0.72)');
  bgGrad.addColorStop(1, 'rgba(28, 36, 46, 0.88)');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle vertical 1.0m guide lines centered
  const pxPerMeterX = w / widthM;
  const halfCols = Math.floor(widthM / 2);
  ctx.strokeStyle = 'rgba(175, 202, 224, 0.08)';
  ctx.lineWidth = 1;
  for (let m = -halfCols; m <= halfCols; m++) {
    const x = w * 0.5 + m * pxPerMeterX;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }

  // Horizontal 0.2m minor & 1.0m / 2.0m major lines
  const stepM = 0.2;
  const count = Math.floor(heightM / stepM);
  for (let i = 0; i <= count; i++) {
    const meters = +(i * stepM).toFixed(1);
    const y = h - (meters / heightM) * h;
    const isMajor = Math.abs(meters % 1.0) < 0.001;
    const isHalf = Math.abs((meters % 1.0) - 0.5) < 0.001;

    ctx.strokeStyle = isMajor
      ? 'rgba(217, 164, 91, 0.55)'
      : isHalf
        ? 'rgba(182, 208, 232, 0.24)'
        : 'rgba(165, 192, 216, 0.14)';
    ctx.lineWidth = isMajor ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(46, y);
    ctx.lineTo(w - 46, y);
    ctx.stroke();

    // Metric labels on left and right margins
    ctx.fillStyle = isMajor ? 'rgba(236, 198, 134, 0.92)' : 'rgba(168, 192, 214, 0.62)';
    ctx.font = isMajor ? '600 15px monospace' : '400 12px monospace';
    ctx.textBaseline = 'middle';
    const label = `${meters.toFixed(1)}m`;
    if (meters > 0.05 && meters < heightM - 0.05) {
      ctx.textAlign = 'left';
      ctx.fillText(label, 8, y);
      ctx.textAlign = 'right';
      ctx.fillText(label, w - 8, y);
    }
  }

  // Top sheet title strip
  ctx.fillStyle = 'rgba(195, 216, 234, 0.55)';
  ctx.font = '500 13px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('SHEET LD-105  ·  METRIC HEIGHT SCALE (0.2m / 1.0m)  ·  1 UNIT = 1.0m', w * 0.5, 10);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}
