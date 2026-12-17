import * as THREE from 'three';
import type { PlanetTextureBundle } from './planetTextures';

function mulberry32(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function hash3(ix: number, iy: number, iz: number, seed: number): number {
  let h = (ix * 374761393 + iy * 668265263 + iz * 2147483647 + seed * 1597334677) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function smoothstep(t: number): number {
  const c = t < 0 ? 0 : t > 1 ? 1 : t;
  return c * c * (3 - 2 * c);
}

function smoothRange(edge0: number, edge1: number, x: number): number {
  return smoothstep((x - edge0) / (edge1 - edge0));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function valueNoise3D(x: number, y: number, z: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);

  const fx = smoothstep(x - ix);
  const fy = smoothstep(y - iy);
  const fz = smoothstep(z - iz);

  const n000 = hash3(ix, iy, iz, seed);
  const n100 = hash3(ix + 1, iy, iz, seed);
  const n010 = hash3(ix, iy + 1, iz, seed);
  const n110 = hash3(ix + 1, iy + 1, iz, seed);
  const n001 = hash3(ix, iy, iz + 1, seed);
  const n101 = hash3(ix + 1, iy, iz + 1, seed);
  const n011 = hash3(ix, iy + 1, iz + 1, seed);
  const n111 = hash3(ix + 1, iy + 1, iz + 1, seed);

  const nx00 = lerp(n000, n100, fx);
  const nx10 = lerp(n010, n110, fx);
  const nx01 = lerp(n001, n101, fx);
  const nx11 = lerp(n011, n111, fx);

  return lerp(lerp(nx00, nx10, fy), lerp(nx01, nx11, fy), fz);
}

function fbm3D(x: number, y: number, z: number, seed: number, octaves = 4): number {
  let value = 0;
  let amplitude = 0.5;
  let frequency = 1;
  let norm = 0;

  for (let i = 0; i < octaves; i += 1) {
    value += amplitude * valueNoise3D(x * frequency, y * frequency, z * frequency, seed + i * 37);
    norm += amplitude;
    amplitude *= 0.5;
    frequency *= 2.05;
  }

  return value / norm;
}

function ridged3D(x: number, y: number, z: number, seed: number, octaves = 4): number {
  let value = 0;
  let amplitude = 0.5;
  let frequency = 1;
  let norm = 0;

  for (let i = 0; i < octaves; i += 1) {
    const n = valueNoise3D(x * frequency, y * frequency, z * frequency, seed + i * 53);
    const ridge = 1 - Math.abs(n * 2 - 1);
    value += amplitude * ridge * ridge;
    norm += amplitude;
    amplitude *= 0.5;
    frequency *= 2.1;
  }

  return value / norm;
}

interface SphereCrater {
  x: number;
  y: number;
  z: number;
  radius: number;
  depth: number;
}

function generateCraters(
  seed: number,
  count: number,
  minR: number,
  maxR: number
): SphereCrater[] {
  const rand = mulberry32(seed);
  const craters: SphereCrater[] = [];
  for (let i = 0; i < count; i += 1) {
    const y = rand() * 2 - 1;
    const phi = rand() * Math.PI * 2;
    const rHoriz = Math.sqrt(Math.max(0, 1 - y * y));
    craters.push({
      x: rHoriz * Math.cos(phi),
      y,
      z: rHoriz * Math.sin(phi),
      radius: lerp(minR, maxR, Math.pow(rand(), 1.9)),
      depth: lerp(0.35, 0.95, rand()),
    });
  }
  return craters;
}

function evaluateCraters(
  sx: number,
  sy: number,
  sz: number,
  craters: SphereCrater[]
): { relief: number; rim: number } {
  let relief = 0;
  let rimMax = 0;
  for (let i = 0; i < craters.length; i += 1) {
    const c = craters[i];
    const dist = Math.hypot(sx - c.x, sy - c.y, sz - c.z);
    if (dist < c.radius * 1.45) {
      const q = dist / c.radius;
      if (q < 1) {
        relief -= (1 - q * q) * c.depth * 0.45;
      }
      const rim = Math.exp(-Math.pow((q - 1.0) / 0.16, 2)) * c.depth;
      relief += rim * 0.24;
      if (rim > rimMax) rimMax = rim;
    }
  }
  return { relief, rim: clamp01(rimMax) };
}

function mixRgb(
  c1: [number, number, number],
  c2: [number, number, number],
  t: number
): [number, number, number] {
  const k = clamp01(t);
  return [
    Math.round(lerp(c1[0], c2[0], k)),
    Math.round(lerp(c1[1], c2[1], k)),
    Math.round(lerp(c1[2], c2[2], k)),
  ];
}

function createCanvas(width: number, height: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D | null;
} {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  return { canvas, ctx };
}

function buildDelicateCloudMap(
  bodyId: string,
  width: number,
  height: number,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const { canvas, ctx } = createCanvas(width, height);
  if (ctx) {
    const img = ctx.createImageData(width, height);
    const data = img.data;
    const isPlanetE = bodyId === 'trappist-1e';
    const isPlanetD = bodyId === 'trappist-1d';
    const seed = isPlanetE ? 4103 : isPlanetD ? 3109 : 5119;

    for (let y = 0; y < height; y += 1) {
      const v = 1 - (y + 0.5) / height;
      const theta = v * Math.PI;
      const sinT = Math.sin(theta);
      const sy = Math.cos(theta);

      for (let x = 0; x < width; x += 1) {
        const u = (x + 0.5) / width;
        const phi = u * Math.PI * 2;
        const sx = -sinT * Math.cos(phi);
        const sz = sinT * Math.sin(phi);

        const warp = fbm3D(sx * 2.1, sy * 2.1, sz * 2.1, seed + 17, 3);
        const wisps = fbm3D(
          sx * 3.8 + warp * 1.4,
          sy * 4.4,
          sz * 3.8 - warp * 1.2,
          seed,
          4
        );

        let mask: number;
        if (isPlanetE) {
          // Сгущение дымки/облаков вдоль дневного диска и терминаторного кольца (гипотеза)
          const terminatorBelt = Math.exp(-Math.pow((sx - 0.1) / 0.62, 2));
          mask = smoothRange(0.49, 0.82, wisps) * (0.28 + 0.72 * terminatorBelt);
        } else if (isPlanetD) {
          // Тонкий высотный аэрозоль/дымка с полосами циркуляции
          const band = 0.5 + 0.5 * Math.cos(sy * 6.5 + warp * 1.8);
          mask = smoothRange(0.53, 0.85, wisps * 0.76 + band * 0.24) * 0.78;
        } else {
          // TRAPPIST-1f: редкая холодная перистая дымка
          mask = smoothRange(0.54, 0.86, wisps) * 0.68;
        }

        const idx = (y * width + x) * 4;
        if (isPlanetD) {
          data[idx] = 242;
          data[idx + 1] = 224;
          data[idx + 2] = 208;
        } else {
          data[idx] = 228;
          data[idx + 1] = 238;
          data[idx + 2] = 250;
        }
        data[idx + 3] = Math.round(clamp01(mask) * 255);
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Генерирует процедурный набор текстур для звезды TRAPPIST-1 и всех семи планет (b–h).
 * Вся география синхронных тел согласована с координатным базисом SphereGeometry:
 *   sx = -sin(theta) * cos(phi) -> sx = +1 при u = 0.5 (локальная +X, обращённая к звезде).
 */
export function buildTrappistTextureBundle(
  bodyId: string,
  width: number,
  height: number,
  maxAnisotropy: number
): PlanetTextureBundle {
  const isStar = bodyId === 'trappist-1a';
  const needsBump = !isStar;
  const needsRoughness = !isStar;
  const needsEmissive = bodyId === 'trappist-1b' || bodyId === 'trappist-1c';
  const needsClouds =
    bodyId === 'trappist-1d' || bodyId === 'trappist-1e' || bodyId === 'trappist-1f';

  const { canvas: colorCanvas, ctx: colorCtx } = createCanvas(width, height);
  const bumpPair = needsBump ? createCanvas(width, height) : null;
  const roughPair = needsRoughness ? createCanvas(width, height) : null;
  const emissivePair = needsEmissive ? createCanvas(width, height) : null;

  const cratersB = bodyId === 'trappist-1b' ? generateCraters(202, 54, 0.06, 0.23) : null;
  const cratersC = bodyId === 'trappist-1c' ? generateCraters(307, 46, 0.05, 0.2) : null;
  const cratersF = bodyId === 'trappist-1f' ? generateCraters(601, 28, 0.05, 0.17) : null;
  const cratersH = bodyId === 'trappist-1h' ? generateCraters(809, 64, 0.05, 0.28) : null;

  if (colorCtx) {
    const colorImg = colorCtx.createImageData(width, height);
    const cData = colorImg.data;

    const bumpImg = bumpPair?.ctx ? bumpPair.ctx.createImageData(width, height) : null;
    const bData = bumpImg?.data ?? null;

    const roughImg = roughPair?.ctx ? roughPair.ctx.createImageData(width, height) : null;
    const rData = roughImg?.data ?? null;

    const emissiveImg = emissivePair?.ctx ? emissivePair.ctx.createImageData(width, height) : null;
    const eData = emissiveImg?.data ?? null;

    for (let y = 0; y < height; y += 1) {
      const v = 1 - (y + 0.5) / height;
      const theta = v * Math.PI;
      const sinT = Math.sin(theta);
      const sy = Math.cos(theta);

      for (let x = 0; x < width; x += 1) {
        const u = (x + 0.5) / width;
        const phi = u * Math.PI * 2;
        const sx = -sinT * Math.cos(phi);
        const sz = sinT * Math.sin(phi);

        let rgb: [number, number, number] = [140, 140, 140];
        let bumpVal = 128;
        let roughVal = 200;
        let emRgb: [number, number, number] = [0, 0, 0];

        switch (bodyId) {
          case 'trappist-1a': {
            // Ультрахолодный красный карлик M8V: глубокая конвекция + крупные магнитные пятна
            const warp = fbm3D(sx * 3.1, sy * 3.1, sz * 3.1, 101, 3);
            const granules = fbm3D(
              sx * 7.8 + warp * 1.3,
              sy * 7.8 - warp * 0.9,
              sz * 7.8 + warp * 1.1,
              113,
              4
            );
            const spotField = fbm3D(sx * 2.4, sy * 2.4, sz * 2.4, 137, 3);
            const spotMask = smoothRange(0.28, 0.37, spotField);
            const flareCore = smoothRange(0.67, 0.86, granules);

            let starRgb = mixRgb([122, 22, 14], [232, 76, 36], smoothRange(0.32, 0.72, granules));
            starRgb = mixRgb(starRgb, [255, 168, 96], flareCore * 0.88);
            // Тёмные магнитные пятна (TLSE-активность)
            rgb = mixRgb([36, 7, 6], starRgb, 0.18 + 0.82 * spotMask);
            break;
          }

          case 'trappist-1b': {
            // Обожжённая тёмно-базальтовая кора + кратеры + слабые раскалённые трещины на подзвёздной стороне
            const terrain = fbm3D(sx * 3.6, sy * 3.6, sz * 3.6, 211, 4);
            const cracks = ridged3D(sx * 6.4, sy * 6.4, sz * 6.4, 229, 3);
            const cr = evaluateCraters(sx, sy, sz, cratersB!);
            const heightNorm = clamp01(0.52 + (terrain - 0.5) * 0.45 + cr.relief);

            const substellar = smoothRange(0.15, 0.92, sx);
            let col = mixRgb([34, 27, 26], [86, 59, 49], heightNorm);
            col = mixRgb(col, [122, 82, 66], cr.rim * 0.72);
            // Термически выжженная дневная зона
            col = mixRgb(col, [104, 52, 34], substellar * 0.42);

            // Тонкие раскалённые трещины вблизи подзвёздной точки (без океанов лавы)
            const vein = smoothRange(0.77, 0.93, cracks) * smoothRange(0.34, 0.88, sx);
            if (vein > 0.01) {
              col = mixRgb(col, [238, 108, 44], vein * 0.78);
              emRgb = mixRgb([0, 0, 0], [255, 114, 42], vein * 0.9);
            }

            rgb = col;
            bumpVal = Math.round(heightNorm * 255);
            roughVal = Math.round(clamp01(0.62 + (1 - heightNorm) * 0.25 - vein * 0.25) * 255);
            break;
          }

          case 'trappist-1c': {
            // Высокоальбедная выветренная силикатно-охристая кора с кратерами
            const strata = fbm3D(sx * 3.2, sy * 4.5, sz * 3.2, 311, 4);
            const ridge = ridged3D(sx * 5.2, sy * 5.2, sz * 5.2, 331, 3);
            const cr = evaluateCraters(sx, sy, sz, cratersC!);
            const heightNorm = clamp01(0.48 + (strata - 0.5) * 0.42 + ridge * 0.16 + cr.relief);

            let col = mixRgb([124, 84, 65], [198, 148, 114], heightNorm);
            col = mixRgb(col, [229, 194, 162], cr.rim * 0.65 + smoothRange(0.66, 0.86, ridge) * 0.3);
            const hotCenter = smoothRange(0.58, 0.98, sx) * 0.18;
            emRgb = mixRgb([0, 0, 0], [156, 56, 26], hotCenter * (0.5 + 0.5 * ridge));

            rgb = col;
            bumpVal = Math.round(heightNorm * 255);
            roughVal = Math.round(clamp01(0.72 + (1 - heightNorm) * 0.2) * 255);
            break;
          }

          case 'trappist-1d': {
            // Субземля: терракотовые плато, базальтовые низины и ночные морозные ловушки
            const continent = fbm3D(sx * 2.5, sy * 2.5, sz * 2.5, 401, 4);
            const fault = ridged3D(sx * 5.4, sy * 5.4, sz * 5.4, 419, 3);
            const heightNorm = clamp01(0.48 + (continent - 0.5) * 0.55 + fault * 0.15);

            let col = mixRgb([76, 61, 58], [158, 108, 86], smoothRange(0.32, 0.72, heightNorm));
            col = mixRgb(col, [196, 150, 126], smoothRange(0.68, 0.88, fault) * 0.48);

            // Ночная сторона: конденсация летучих в холодных ловушках (гипотеза)
            const nightFrost = smoothRange(-0.18, -0.78, sx) * smoothRange(0.42, 0.68, continent);
            col = mixRgb(col, [172, 192, 212], nightFrost * 0.78);

            rgb = col;
            bumpVal = Math.round(heightNorm * 255);
            roughVal = Math.round(clamp01(0.78 - nightFrost * 0.28 + (1 - heightNorm) * 0.12) * 255);
            break;
          }

          case 'trappist-1e': {
            // Художественная гипотеза «глазного яблока / терминатора» (без заявления об открытом океане):
            // тёмная сглаженная подзвёздная впадина, скалистые берега терминатора, ледяная ночная полусфера
            const cont = fbm3D(sx * 2.35, sy * 2.35, sz * 2.35, 503, 5);
            const mountain = ridged3D(sx * 5.8, sy * 5.8, sz * 5.8, 521, 3);
            const substellarBasin = smoothRange(0.18, 0.68, sx + (cont - 0.5) * 0.34);
            const nightIce = smoothRange(-0.08, -0.58, sx + (cont - 0.5) * 0.28);

            // Скалистые материки терминаторного пояса
            let landCol = mixRgb([88, 72, 64], [148, 114, 92], smoothRange(0.35, 0.74, cont));
            landCol = mixRgb(landCol, [92, 112, 102], smoothRange(0.42, 0.64, cont) * (1 - nightIce) * 0.38);
            landCol = mixRgb(landCol, [186, 174, 162], smoothRange(0.7, 0.9, mountain) * 0.45);

            // Тёмная гладкая подзвёздная впадина
            const basinDepth = clamp01(substellarBasin * (1 - smoothRange(0.62, 0.85, cont) * 0.55));
            const basinCol = mixRgb([22, 54, 82], [44, 94, 126], clamp01(cont * 0.8));

            let col = mixRgb(landCol, basinCol, basinDepth * 0.92);
            // Переходная кромка и ледяной щит на ночной стороне
            const frostEdge = smoothRange(-0.02, -0.34, sx) * (1 - nightIce);
            col = mixRgb(col, [165, 194, 218], frostEdge * 0.55);
            col = mixRgb(col, [202, 222, 240], nightIce * (0.78 + 0.22 * mountain));

            const elev = clamp01(
              lerp(0.5 + (cont - 0.5) * 0.45 + mountain * 0.22, 0.22, basinDepth * 0.85)
            );
            rgb = col;
            bumpVal = Math.round(elev * 255);
            roughVal = Math.round(
              clamp01(lerp(0.84, 0.26, basinDepth) - nightIce * 0.32) * 255
            );
            break;
          }

          case 'trappist-1f': {
            // Крио-базальтовый гляциальный мир со сдвиговыми трещинами
            const iceSheet = fbm3D(sx * 2.8, sy * 2.8, sz * 2.8, 613, 4);
            const shear = ridged3D(sx * 6.0, sy * 6.0, sz * 6.0, 631, 3);
            const cr = evaluateCraters(sx, sy, sz, cratersF!);
            const heightNorm = clamp01(0.5 + (iceSheet - 0.5) * 0.42 + cr.relief);

            let col = mixRgb([62, 78, 98], [148, 174, 200], smoothRange(0.32, 0.72, iceSheet));
            // Сдвиговые борозды и кратерные ободы
            col = mixRgb(col, [206, 224, 240], smoothRange(0.68, 0.88, shear) * 0.55 + cr.rim * 0.5);
            col = mixRgb(col, [52, 58, 70], smoothRange(0.22, 0.36, iceSheet) * 0.5);

            rgb = col;
            bumpVal = Math.round(heightNorm * 255);
            roughVal = Math.round(
              clamp01(0.4 + smoothRange(0.25, 0.5, 1 - iceSheet) * 0.44) * 255
            );
            break;
          }

          case 'trappist-1g': {
            // Крупнейшая планета системы: сланцево-индиговая кора + коричневатые толиновые разломы
            const plates = fbm3D(sx * 2.6, sy * 2.6, sz * 2.6, 709, 4);
            const trenches = ridged3D(sx * 4.9, sy * 4.9, sz * 4.9, 733, 4);
            const heightNorm = clamp01(0.5 + (plates - 0.5) * 0.48 - trenches * 0.24);

            let col = mixRgb([44, 56, 78], [116, 138, 168], smoothRange(0.3, 0.74, plates));
            // Характерные толиновые разломы
            const tholinVein = smoothRange(0.65, 0.88, trenches);
            col = mixRgb(col, [142, 102, 80], tholinVein * 0.72);
            // Высотные ледяные плато
            col = mixRgb(col, [176, 194, 216], smoothRange(0.66, 0.86, plates) * 0.45);

            rgb = col;
            bumpVal = Math.round(heightNorm * 255);
            roughVal = Math.round(clamp01(0.54 + tholinVein * 0.32) * 255);
            break;
          }

          case 'trappist-1h':
          default: {
            // Внешний холодный мир: бледный азотно-водяной лёд и тёмный углеродистый реголит
            const frost = fbm3D(sx * 2.7, sy * 2.7, sz * 2.7, 821, 4);
            const cr = evaluateCraters(sx, sy, sz, cratersH!);
            const heightNorm = clamp01(0.5 + (frost - 0.5) * 0.45 + cr.relief);

            let col = mixRgb([78, 90, 106], [198, 214, 232], smoothRange(0.28, 0.76, frost));
            // Тёмное дно крупных ударных кратеров + яркие ледяные валы
            col = mixRgb(col, [58, 68, 82], clamp01(-cr.relief * 1.9) * 0.75);
            col = mixRgb(col, [224, 234, 246], cr.rim * 0.78);

            rgb = col;
            bumpVal = Math.round(heightNorm * 255);
            roughVal = Math.round(clamp01(0.45 + clamp01(-cr.relief * 1.4) * 0.42) * 255);
            break;
          }
        }

        const idx = (y * width + x) * 4;
        cData[idx] = rgb[0];
        cData[idx + 1] = rgb[1];
        cData[idx + 2] = rgb[2];
        cData[idx + 3] = 255;

        if (bData) {
          bData[idx] = bumpVal;
          bData[idx + 1] = bumpVal;
          bData[idx + 2] = bumpVal;
          bData[idx + 3] = 255;
        }
        if (rData) {
          rData[idx] = roughVal;
          rData[idx + 1] = roughVal;
          rData[idx + 2] = roughVal;
          rData[idx + 3] = 255;
        }
        if (eData) {
          eData[idx] = emRgb[0];
          eData[idx + 1] = emRgb[1];
          eData[idx + 2] = emRgb[2];
          eData[idx + 3] = 255;
        }
      }
    }

    colorCtx.putImageData(colorImg, 0, 0);
    if (bumpPair?.ctx && bumpImg) bumpPair.ctx.putImageData(bumpImg, 0, 0);
    if (roughPair?.ctx && roughImg) roughPair.ctx.putImageData(roughImg, 0, 0);
    if (emissivePair?.ctx && emissiveImg) emissivePair.ctx.putImageData(emissiveImg, 0, 0);
  }

  const aniso = Math.max(1, maxAnisotropy);
  const surfaceMap = new THREE.CanvasTexture(colorCanvas);
  surfaceMap.colorSpace = THREE.SRGBColorSpace;
  surfaceMap.wrapS = THREE.RepeatWrapping;
  surfaceMap.wrapT = THREE.ClampToEdgeWrapping;
  surfaceMap.anisotropy = aniso;
  surfaceMap.needsUpdate = true;

  let bumpMap: THREE.CanvasTexture | undefined;
  if (bumpPair) {
    bumpMap = new THREE.CanvasTexture(bumpPair.canvas);
    bumpMap.colorSpace = THREE.NoColorSpace;
    bumpMap.wrapS = THREE.RepeatWrapping;
    bumpMap.wrapT = THREE.ClampToEdgeWrapping;
    bumpMap.anisotropy = aniso;
    bumpMap.needsUpdate = true;
  }

  let roughnessMap: THREE.CanvasTexture | undefined;
  if (roughPair) {
    roughnessMap = new THREE.CanvasTexture(roughPair.canvas);
    roughnessMap.colorSpace = THREE.NoColorSpace;
    roughnessMap.wrapS = THREE.RepeatWrapping;
    roughnessMap.wrapT = THREE.ClampToEdgeWrapping;
    roughnessMap.anisotropy = aniso;
    roughnessMap.needsUpdate = true;
  }

  let emissiveMap: THREE.CanvasTexture | undefined;
  if (emissivePair) {
    emissiveMap = new THREE.CanvasTexture(emissivePair.canvas);
    emissiveMap.colorSpace = THREE.SRGBColorSpace;
    emissiveMap.wrapS = THREE.RepeatWrapping;
    emissiveMap.wrapT = THREE.ClampToEdgeWrapping;
    emissiveMap.anisotropy = aniso;
    emissiveMap.needsUpdate = true;
  }

  let cloudMap: THREE.CanvasTexture | undefined;
  if (needsClouds) {
    cloudMap = buildDelicateCloudMap(bodyId, width, height, aniso);
  }

  return {
    surfaceMap,
    bumpMap,
    roughnessMap,
    emissiveMap,
    cloudMap,
  };
}
