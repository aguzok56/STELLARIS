import * as THREE from 'three';
import type { CelestialBodyId } from '../data/stellarisData';

export interface PlanetTextureBundle {
  surfaceMap: THREE.CanvasTexture;
  bumpMap?: THREE.CanvasTexture;
  cloudMap?: THREE.CanvasTexture;
  ringMap?: THREE.CanvasTexture;
  roughnessMap?: THREE.CanvasTexture;
  emissiveMap?: THREE.CanvasTexture;
}

// Детерминированный ГПСЧ и 3D-шум на сфере — гарантирует отсутствие вертикальных швов на стыке UV (u = 0 / 1)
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
  return t * t * (3 - 2 * t);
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

  const nxy0 = lerp(nx00, nx10, fy);
  const nxy1 = lerp(nx01, nx11, fy);

  return lerp(nxy0, nxy1, fz);
}

function fbm3D(
  x: number,
  y: number,
  z: number,
  seed: number,
  octaves = 4
): number {
  let value = 0;
  let amplitude = 0.5;
  let frequency = 1;
  let norm = 0;

  for (let i = 0; i < octaves; i += 1) {
    value += amplitude * valueNoise3D(x * frequency, y * frequency, z * frequency, seed + i * 31);
    norm += amplitude;
    amplitude *= 0.5;
    frequency *= 2.04;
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

function generateSphereCraters(seed: number, count: number, minR: number, maxR: number): SphereCrater[] {
  const rand = mulberry32(seed);
  const craters: SphereCrater[] = [];
  for (let i = 0; i < count; i += 1) {
    const z = rand() * 2 - 1;
    const phi = rand() * Math.PI * 2;
    const rHoriz = Math.sqrt(Math.max(0, 1 - z * z));
    craters.push({
      x: rHoriz * Math.cos(phi),
      y: z,
      z: rHoriz * Math.sin(phi),
      radius: lerp(minR, maxR, Math.pow(rand(), 1.8)),
      depth: lerp(0.35, 0.9, rand()),
    });
  }
  return craters;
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

function createRingTexture(
  kind: 'saturn' | 'uranus',
  size: number,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const img = ctx.createImageData(size, size);
    const data = img.data;
    const half = size * 0.5;
    const innerRatio = kind === 'saturn' ? 0.56 : 0.72;

    for (let py = 0; py < size; py += 1) {
      const dy = (py + 0.5 - half) / half;
      for (let px = 0; px < size; px += 1) {
        const dx = (px + 0.5 - half) / half;
        const r = Math.hypot(dx, dy);
        const idx = (py * size + px) * 4;

        if (r < innerRatio || r > 0.995) {
          data[idx] = 0;
          data[idx + 1] = 0;
          data[idx + 2] = 0;
          data[idx + 3] = 0;
          continue;
        }

        const t = (r - innerRatio) / (0.995 - innerRatio);

        if (kind === 'saturn') {
          // Многослойные кольца C, B, щель Кассини, кольцо A и тонкое кольцо F
          const fineBands =
            0.5 +
            0.25 * Math.sin(t * 95) +
            0.15 * Math.sin(t * 210 + 1.1) +
            0.1 * Math.cos(t * 42);

          let alpha = 0;
          let color: [number, number, number] = [232, 208, 158];

          if (t < 0.16) {
            // Тусклое внутреннее кольцо C
            alpha = 0.22 * smoothstep(t / 0.16) * (0.7 + 0.3 * fineBands);
            color = [180, 162, 132];
          } else if (t < 0.56) {
            // Яркое плотное кольцо B
            alpha = lerp(0.68, 0.92, fineBands);
            color = mixRgb([214, 189, 140], [244, 224, 180], fineBands);
          } else if (t < 0.63) {
            // Щель Кассини
            alpha = 0.08;
            color = [120, 108, 92];
          } else if (t < 0.92) {
            // Внешнее кольцо A с узкой щелью Энке около t = 0.83
            const encke = Math.abs(t - 0.83) < 0.012 ? 0.18 : 1;
            alpha = lerp(0.45, 0.72, fineBands) * encke;
            color = mixRgb([200, 182, 146], [235, 215, 174], fineBands);
          } else if (t > 0.955 && t < 0.985) {
            // Тонкое внешнее кольцо F
            alpha = 0.35 * Math.sin(((t - 0.955) / 0.03) * Math.PI);
            color = [238, 218, 178];
          }

          data[idx] = color[0];
          data[idx + 1] = color[1];
          data[idx + 2] = color[2];
          data[idx + 3] = Math.round(clamp01(alpha) * 255);
        } else {
          // Тонкая, деликатная система колец Урана
          const ringWaves =
            Math.exp(-Math.pow((t - 0.32) / 0.035, 2)) * 0.45 +
            Math.exp(-Math.pow((t - 0.58) / 0.03, 2)) * 0.35 +
            Math.exp(-Math.pow((t - 0.84) / 0.045, 2)) * 0.65;
          const alpha = clamp01(ringWaves * 0.48);
          data[idx] = 148;
          data[idx + 1] = 225;
          data[idx + 2] = 232;
          data[idx + 3] = Math.round(alpha * 255);
        }
      }
    }

    ctx.putImageData(img, 0, 0);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

function createEarthCloudTexture(
  width: number,
  height: number,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const img = ctx.createImageData(width, height);
    const data = img.data;

    for (let y = 0; y < height; y += 1) {
      const v = (y + 0.5) / height;
      const theta = v * Math.PI;
      const sinTheta = Math.sin(theta);
      const ny = Math.cos(theta);

      for (let x = 0; x < width; x += 1) {
        const u = (x + 0.5) / width;
        const phi = u * Math.PI * 2;
        const nx = sinTheta * Math.cos(phi);
        const nz = sinTheta * Math.sin(phi);

        const swirl = fbm3D(nx * 2.1 + 3.2, ny * 2.6, nz * 2.1 - 1.7, 901, 3);
        const cloud = fbm3D(
          nx * 4.4 + swirl * 1.4,
          ny * 5.2,
          nz * 4.4 - swirl * 1.1,
          947,
          4
        );
        const density = clamp01((cloud - 0.5) * 2.7);
        const idx = (y * width + x) * 4;
        data[idx] = 244;
        data[idx + 1] = 249;
        data[idx + 2] = 255;
        data[idx + 3] = Math.round(density * 205);
      }
    }

    ctx.putImageData(img, 0, 0);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function buildPlanetTextureBundle(
  bodyId: CelestialBodyId | string,
  width: number,
  height: number,
  maxAnisotropy: number,
  _systemId: string = 'solar',
  _textureType: string = 'standard'
): PlanetTextureBundle {
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = width;
  colorCanvas.height = height;
  const colorCtx = colorCanvas.getContext('2d');

  const needsBump = bodyId === 'mercury' || bodyId === 'mars' || bodyId === 'earth';
  const bumpCanvas = needsBump ? document.createElement('canvas') : null;
  if (bumpCanvas) {
    bumpCanvas.width = width;
    bumpCanvas.height = height;
  }
  const bumpCtx = bumpCanvas ? bumpCanvas.getContext('2d') : null;

  const mercuryCraters = bodyId === 'mercury' ? generateSphereCraters(203, 56, 0.045, 0.22) : [];
  const marsCraters = bodyId === 'mars' ? generateSphereCraters(407, 26, 0.04, 0.14) : [];

  if (colorCtx) {
    const colorImg = colorCtx.createImageData(width, height);
    const cData = colorImg.data;
    const bumpImg = bumpCtx ? bumpCtx.createImageData(width, height) : null;
    const bData = bumpImg ? bumpImg.data : null;

    for (let y = 0; y < height; y += 1) {
      const v = (y + 0.5) / height;
      const theta = v * Math.PI;
      const sinTheta = Math.sin(theta);
      const ny = Math.cos(theta);

      for (let x = 0; x < width; x += 1) {
        const u = (x + 0.5) / width;
        const phi = u * Math.PI * 2;
        const nx = sinTheta * Math.cos(phi);
        const nz = sinTheta * Math.sin(phi);

        let rgb: [number, number, number] = [200, 200, 200];
        let bumpVal = 128;

        switch (bodyId) {
          case 'sun': {
            const granLarge = fbm3D(nx * 5.2, ny * 5.2, nz * 5.2, 101, 4);
            const granFine = fbm3D(nx * 14.5 + 2.1, ny * 14.5, nz * 14.5 - 1.3, 137, 3);
            const spotNoise = fbm3D(nx * 4.2 - 3.0, ny * 4.2, nz * 4.2 + 1.5, 179, 3);
            const isLowLat = Math.abs(ny) < 0.55 ? 1 : 0;
            const sunspot = isLowLat && spotNoise > 0.72 ? clamp01((spotNoise - 0.72) * 5.5) : 0;

            const cell = clamp01(granLarge * 0.58 + granFine * 0.42);
            rgb = mixRgb([228, 126, 36], [255, 224, 138], Math.pow(cell, 0.88));
            if (cell > 0.68) {
              rgb = mixRgb(rgb, [255, 248, 214], (cell - 0.68) * 2.2);
            }
            if (sunspot > 0) {
              rgb = mixRgb(rgb, [146, 62, 18], sunspot * 0.85);
            }
            break;
          }

          case 'mercury': {
            const base = fbm3D(nx * 4.2, ny * 4.2, nz * 4.2, 211, 4);
            const fine = fbm3D(nx * 13.0, ny * 13.0, nz * 13.0, 229, 3);
            let h = base * 0.72 + fine * 0.28;

            for (let c = 0; c < mercuryCraters.length; c += 1) {
              const cr = mercuryCraters[c];
              const d = Math.hypot(nx - cr.x, ny - cr.y, nz - cr.z);
              if (d < cr.radius * 1.25) {
                const nr = d / cr.radius;
                if (nr < 0.86) {
                  const bowl = Math.cos((nr / 0.86) * (Math.PI * 0.5));
                  h -= bowl * 0.26 * cr.depth;
                } else {
                  const rim = Math.exp(-Math.pow((nr - 0.96) / 0.12, 2));
                  h += rim * 0.18 * cr.depth;
                }
              }
            }

            const hc = clamp01(h);
            rgb = mixRgb([96, 102, 114], [188, 196, 208], hc);
            bumpVal = Math.round(hc * 255);
            break;
          }

          case 'venus': {
            const warp = fbm3D(nx * 2.6, ny * 2.2, nz * 2.6, 307, 4);
            const band = Math.sin(ny * 10.5 + warp * 4.8) * 0.5 + 0.5;
            const streaks = fbm3D(
              nx * 4.8 + Math.abs(ny) * 1.8,
              ny * 9.5 + warp * 1.2,
              nz * 4.8,
              331,
              4
            );
            const t = clamp01(band * 0.45 + streaks * 0.55);
            rgb = mixRgb([192, 144, 72], [248, 224, 166], t);
            break;
          }

          case 'earth': {
            const warp = fbm3D(nx * 2.0, ny * 2.0, nz * 2.0, 401, 3);
            const continent = fbm3D(
              nx * 2.35 + warp * 0.45,
              ny * 2.35 - warp * 0.25,
              nz * 2.35 + warp * 0.35,
              419,
              5
            );
            const detail = fbm3D(nx * 9.0, ny * 9.0, nz * 9.0, 449, 3);
            const polarLat = Math.abs(ny) + (detail - 0.5) * 0.08;

            if (polarLat > 0.84) {
              // Полярные ледяные шапки
              rgb = mixRgb([214, 228, 240], [244, 249, 255], detail);
              bumpVal = 152;
            } else if (continent < 0.52) {
              // Океаны и прибрежные шельфы
              const shelf = smoothstep(clamp01((continent - 0.36) / 0.16));
              rgb = mixRgb([13, 52, 108], [40, 142, 196], shelf);
              bumpVal = 96;
            } else {
              // Суша: равнины, засушливые пояса и горные хребты
              const elev = clamp01((continent - 0.52) / 0.42);
              const aridMask = smoothstep(clamp01(1 - Math.abs(Math.abs(ny) - 0.34) / 0.24)) * detail;
              let land = mixRgb([46, 108, 72], [88, 134, 78], detail);
              land = mixRgb(land, [186, 158, 104], aridMask * 0.72);
              if (elev > 0.42) {
                land = mixRgb(land, [148, 142, 136], clamp01((elev - 0.42) * 2.1));
              }
              rgb = land;
              bumpVal = Math.round(135 + elev * 115);
            }
            break;
          }

          case 'mars': {
            const terrain = fbm3D(nx * 3.1, ny * 3.1, nz * 3.1, 503, 4);
            const fine = fbm3D(nx * 10.5, ny * 10.5, nz * 10.5, 521, 3);
            const darkAlbedo = fbm3D(nx * 2.2 + 1.4, ny * 2.2, nz * 2.2 - 1.2, 547, 3);

            let h = terrain * 0.65 + fine * 0.35;
            for (let c = 0; c < marsCraters.length; c += 1) {
              const cr = marsCraters[c];
              const d = Math.hypot(nx - cr.x, ny - cr.y, nz - cr.z);
              if (d < cr.radius * 1.2) {
                const nr = d / cr.radius;
                if (nr < 0.85) {
                  h -= Math.cos((nr / 0.85) * (Math.PI * 0.5)) * 0.18 * cr.depth;
                } else {
                  h += Math.exp(-Math.pow((nr - 0.96) / 0.12, 2)) * 0.12 * cr.depth;
                }
              }
            }

            const polar = Math.abs(ny) + (fine - 0.5) * 0.05;
            if (polar > 0.89) {
              rgb = mixRgb([224, 218, 214], [248, 245, 242], fine);
              bumpVal = 170;
            } else {
              let rust = mixRgb([166, 74, 46], [224, 126, 86], clamp01(h));
              if (darkAlbedo < 0.46) {
                rust = mixRgb(rust, [104, 48, 36], smoothstep((0.46 - darkAlbedo) / 0.24) * 0.72);
              }
              rgb = rust;
              bumpVal = Math.round(clamp01(h) * 235);
            }
            break;
          }

          case 'jupiter': {
            const turb = fbm3D(nx * 4.5, ny * 6.0, nz * 4.5, 607, 4);
            const fineTurb = fbm3D(nx * 12.0 + turb, ny * 18.0, nz * 12.0 - turb, 619, 3);
            const lat = ny + (turb - 0.5) * 0.12 + (fineTurb - 0.5) * 0.035;
            const zoneWave =
              Math.sin(lat * 20.0) * 0.5 +
              0.28 * Math.sin(lat * 39.0 + 1.4) +
              0.22 * Math.cos(lat * 11.0);
            const bandT = clamp01(0.5 + zoneWave * 0.5);

            rgb = mixRgb([168, 108, 72], [238, 222, 194], bandT);
            // Тёплые охристые прослойки
            const ochre = clamp01(Math.sin(lat * 15.0 + 0.6) * 0.5 + 0.5);
            rgb = mixRgb(rgb, [216, 174, 126], ochre * 0.35);

            // Полярное потемнение
            if (Math.abs(ny) > 0.72) {
              rgb = mixRgb(rgb, [132, 124, 118], smoothstep((Math.abs(ny) - 0.72) / 0.28) * 0.62);
            }

            // Большое Красное Пятно (южное полушарие)
            const spotLon = ((u - 0.38 + 1.5) % 1) - 0.5;
            const spotLat = v - 0.62;
            const ellDist = Math.hypot(spotLon / 0.075, spotLat / 0.042);
            if (ellDist < 1.25) {
              const vortex = smoothstep(clamp01(1 - ellDist / 1.25));
              const ringSwirl = 0.5 + 0.5 * Math.sin(ellDist * 9.0 + fineTurb * 3.0);
              const spotColor = mixRgb([194, 76, 48], [228, 118, 76], ringSwirl);
              rgb = mixRgb(rgb, spotColor, vortex * 0.92);
            }
            break;
          }

          case 'saturn': {
            const turb = fbm3D(nx * 3.4, ny * 6.5, nz * 3.4, 701, 3);
            const lat = ny + (turb - 0.5) * 0.05;
            const band =
              0.5 +
              0.32 * Math.sin(lat * 22.0) +
              0.18 * Math.cos(lat * 44.0 + 0.8);
            rgb = mixRgb([198, 170, 122], [242, 228, 188], clamp01(band));
            if (Math.abs(ny) > 0.78) {
              rgb = mixRgb(rgb, [160, 152, 134], smoothstep((Math.abs(ny) - 0.78) / 0.22) * 0.55);
            }
            break;
          }

          case 'uranus': {
            const haze = fbm3D(nx * 2.4, ny * 4.8, nz * 2.4, 809, 3);
            const band = 0.5 + 0.5 * Math.sin(ny * 12.0 + haze * 1.2);
            rgb = mixRgb([76, 198, 194], [148, 238, 230], clamp01(band * 0.45 + haze * 0.55));
            if (ny > 0.65) {
              rgb = mixRgb(rgb, [186, 245, 242], smoothstep((ny - 0.65) / 0.35) * 0.45);
            }
            break;
          }

          case 'neptune': {
            const swirl = fbm3D(nx * 3.6, ny * 5.8, nz * 3.6, 863, 4);
            const band = 0.5 + 0.5 * Math.sin(ny * 15.0 + swirl * 2.2);
            rgb = mixRgb([34, 78, 182], [86, 158, 248], clamp01(band * 0.55 + swirl * 0.45));

            // Высокие светлые метановые облака-полосы
            const cirrus = fbm3D(nx * 2.5, ny * 16.0, nz * 2.5, 887, 3);
            if (cirrus > 0.71) {
              rgb = mixRgb(rgb, [212, 236, 255], clamp01((cirrus - 0.71) * 3.2) * 0.75);
            }

            // Тёмный атмосферный вихрь
            const dLon = ((u - 0.58 + 1.5) % 1) - 0.5;
            const dLat = v - 0.58;
            const stormDist = Math.hypot(dLon / 0.06, dLat / 0.036);
            if (stormDist < 1.2) {
              rgb = mixRgb(rgb, [22, 46, 124], smoothstep(clamp01(1 - stormDist / 1.2)) * 0.78);
            }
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
      }
    }

    colorCtx.putImageData(colorImg, 0, 0);
    if (bumpCtx && bumpImg) {
      bumpCtx.putImageData(bumpImg, 0, 0);
    }
  }

  const surfaceMap = new THREE.CanvasTexture(colorCanvas);
  surfaceMap.colorSpace = THREE.SRGBColorSpace;
  surfaceMap.wrapS = THREE.RepeatWrapping;
  surfaceMap.anisotropy = maxAnisotropy;
  surfaceMap.needsUpdate = true;

  let bumpMap: THREE.CanvasTexture | undefined;
  if (bumpCanvas) {
    bumpMap = new THREE.CanvasTexture(bumpCanvas);
    bumpMap.colorSpace = THREE.NoColorSpace;
    bumpMap.wrapS = THREE.RepeatWrapping;
    bumpMap.anisotropy = maxAnisotropy;
    bumpMap.needsUpdate = true;
  }

  let cloudMap: THREE.CanvasTexture | undefined;
  if (bodyId === 'earth') {
    cloudMap = createEarthCloudTexture(width, height, maxAnisotropy);
  }

  let ringMap: THREE.CanvasTexture | undefined;
  if (bodyId === 'saturn' || bodyId === 'uranus') {
    ringMap = createRingTexture(bodyId, width >= 768 ? 512 : 256, maxAnisotropy);
  }

  return {
    surfaceMap,
    bumpMap,
    cloudMap,
    ringMap,
  };
}

export function disposeTextureBundle(bundle: PlanetTextureBundle): void {
  bundle.surfaceMap.dispose();
  bundle.bumpMap?.dispose();
  bundle.cloudMap?.dispose();
  bundle.ringMap?.dispose();
  bundle.roughnessMap?.dispose();
  bundle.emissiveMap?.dispose();
}
