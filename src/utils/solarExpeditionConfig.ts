import * as THREE from 'three';
import { CELESTIAL_BODIES, type CelestialBodyId } from '../data/stellarisData';
import { TRAPPIST_1_SYSTEM_CONFIG } from '../data/trappist1Data';
import {
  BASE_EXPEDITION_SPEED,
  COLLISION_SAFETY_MARGIN_U,
  SHIFT_BOOST_MULTIPLIER,
  SPEED_PRESETS,
  SPEED_PRESET_MAP,
  computeCollisionRadii,
  type CollisionRadiusSpec,
  type ExpeditionBodySpec,
  type PhysicalRadiusSpec,
  type QualityTier,
  type SpeedPreset,
  type SpeedPresetId,
  type StarSystemConfig,
  type StarSystemId,
} from './expeditionTypes';

export {
  BASE_EXPEDITION_SPEED,
  COLLISION_SAFETY_MARGIN_U,
  SHIFT_BOOST_MULTIPLIER,
  SPEED_PRESETS,
  SPEED_PRESET_MAP,
  computeCollisionRadii,
};
export type { QualityTier, SpeedPreset, SpeedPresetId };

export interface ExpeditionBodyConfig {
  id: CelestialBodyId;
  radius: number;
  orbitRadius: number;
  orbitTiltDeg: number;
  orbitSpeedRadPerSec: number;
  visualAxialTiltDeg?: number;
  hardSafetyFactor: number;
  softSafetyFactor: number;
  focusDistanceFactor: number;
  ringInnerMult?: number;
  ringOuterMult?: number;
  ringHalfThickness?: number;
}

export const EXPEDITION_BODY_CONFIGS: Record<CelestialBodyId, ExpeditionBodyConfig> = {
  sun: {
    id: 'sun',
    radius: 24.0,
    orbitRadius: 0,
    orbitTiltDeg: 0,
    orbitSpeedRadPerSec: 0,
    hardSafetyFactor: 1.28,
    softSafetyFactor: 1.65,
    focusDistanceFactor: 4.1,
  },
  mercury: {
    id: 'mercury',
    radius: 1.35,
    orbitRadius: 54,
    orbitTiltDeg: 3.2,
    orbitSpeedRadPerSec: 0.068,
    hardSafetyFactor: 1.32,
    softSafetyFactor: 1.72,
    focusDistanceFactor: 4.8,
  },
  venus: {
    id: 'venus',
    radius: 2.35,
    orbitRadius: 82,
    orbitTiltDeg: 1.8,
    orbitSpeedRadPerSec: 0.044,
    visualAxialTiltDeg: 2.6,
    hardSafetyFactor: 1.32,
    softSafetyFactor: 1.66,
    focusDistanceFactor: 4.4,
  },
  earth: {
    id: 'earth',
    radius: 2.5,
    orbitRadius: 116,
    orbitTiltDeg: 0,
    orbitSpeedRadPerSec: 0.031,
    hardSafetyFactor: 1.32,
    softSafetyFactor: 1.66,
    focusDistanceFactor: 4.3,
  },
  mars: {
    id: 'mars',
    radius: 1.8,
    orbitRadius: 154,
    orbitTiltDeg: 1.5,
    orbitSpeedRadPerSec: 0.021,
    hardSafetyFactor: 1.32,
    softSafetyFactor: 1.68,
    focusDistanceFactor: 4.5,
  },
  jupiter: {
    id: 'jupiter',
    radius: 8.8,
    orbitRadius: 238,
    orbitTiltDeg: 1.1,
    orbitSpeedRadPerSec: 0.011,
    hardSafetyFactor: 1.32,
    softSafetyFactor: 1.65,
    focusDistanceFactor: 4.2,
  },
  saturn: {
    id: 'saturn',
    radius: 7.4,
    orbitRadius: 336,
    orbitTiltDeg: 2.1,
    orbitSpeedRadPerSec: 0.0072,
    hardSafetyFactor: 1.32,
    softSafetyFactor: 1.65,
    focusDistanceFactor: 4.6,
    // Совпадает с innerRatio = 0.56 в planetTextures.ts (1.31 / 2.34 = 0.5598)
    ringInnerMult: 1.31,
    ringOuterMult: 2.34,
    ringHalfThickness: 0.42,
  },
  uranus: {
    id: 'uranus',
    radius: 4.4,
    orbitRadius: 434,
    orbitTiltDeg: 0.8,
    orbitSpeedRadPerSec: 0.0044,
    hardSafetyFactor: 1.32,
    softSafetyFactor: 1.65,
    focusDistanceFactor: 4.5,
    // Совпадает с innerRatio = 0.72 в planetTextures.ts (1.36 / 1.89 = 0.7196)
    ringInnerMult: 1.36,
    ringOuterMult: 1.89,
    ringHalfThickness: 0.3,
  },
  neptune: {
    id: 'neptune',
    radius: 4.25,
    orbitRadius: 528,
    orbitTiltDeg: 1.6,
    orbitSpeedRadPerSec: 0.0029,
    hardSafetyFactor: 1.32,
    softSafetyFactor: 1.65,
    focusDistanceFactor: 4.4,
  },
};

const SOLAR_PHYSICAL_RADII: Record<CelestialBodyId, PhysicalRadiusSpec> = {
  sun: { valueKm: 696_340, solarRadii: 1.0, source: 'IAU 2015 Resolution B3' },
  mercury: { valueKm: 2439.7, earthRadii: 0.3829, source: 'NASA Planetary Fact Sheet' },
  venus: { valueKm: 6051.8, earthRadii: 0.9499, source: 'NASA Planetary Fact Sheet' },
  earth: { valueKm: 6371.0, earthRadii: 1.0, source: 'IAU nominal Earth radius' },
  mars: { valueKm: 3389.5, earthRadii: 0.532, source: 'NASA Planetary Fact Sheet' },
  jupiter: { valueKm: 69_911, earthRadii: 10.973, source: 'NASA Planetary Fact Sheet' },
  saturn: { valueKm: 58_232, earthRadii: 9.14, source: 'NASA Planetary Fact Sheet' },
  uranus: { valueKm: 25_362, earthRadii: 3.981, source: 'NASA Planetary Fact Sheet' },
  neptune: { valueKm: 24_622, earthRadii: 3.865, source: 'NASA Planetary Fact Sheet' },
};

const SOLAR_ORBIT_NODE_ANGLES: Record<CelestialBodyId, number> = {
  sun: 0,
  mercury: 0.4,
  venus: 1.9,
  earth: 0,
  mars: 2.8,
  jupiter: 0.9,
  saturn: 2.1,
  uranus: 4.3,
  neptune: 5.2,
};

export const KUIPER_BELT_CONFIG = {
  innerRadius: 585,
  outerRadius: 760,
  halfThickness: 42,
  rotationSpeedRadPerSec: 0.0012,
  instanceCountByTier: {
    high: 900,
    medium: 600,
    low: 320,
  } as Record<QualityTier, number>,
  dwarfPlanetoids: [
    { name: 'Плутон', radius: 2.35, orbitRadius: 622, angleRad: 0.65, tiltRad: 0.14, color: 0xd8c7b6 },
    { name: 'Эрида', radius: 2.25, orbitRadius: 708, angleRad: 2.45, tiltRad: -0.17, color: 0xdce6f2 },
    { name: 'Хаумеа', radius: 1.75, orbitRadius: 654, angleRad: 4.1, tiltRad: 0.11, color: 0xc9d7e6 },
    { name: 'Макемаке', radius: 1.8, orbitRadius: 678, angleRad: 5.35, tiltRad: -0.09, color: 0xb9856d },
    { name: 'Квавар', radius: 1.6, orbitRadius: 602, angleRad: 1.55, tiltRad: 0.06, color: 0x9fa9b8 },
  ],
};

export const HELIOPAUSE_CONFIG = {
  warningRadius: 780,
  returnStartRadius: 860,
  maxRadius: 900,
  visualShellRadius: 912,
  starDomeRadius: 2200,
};

export const CAMERA_LIMITS = {
  fovDeg: 55,
  near: 0.25,
  far: 3200,
  minPitchRad: -1.48,
  maxPitchRad: 1.48,
  startPosition: [0, 62, 235] as const,
  startTarget: [0, 0, 0] as const,
  minPlanetRadius: EXPEDITION_BODY_CONFIGS.mercury.radius,
};

export function computeYawPitchToward(
  fromX: number,
  fromY: number,
  fromZ: number,
  toX: number,
  toY: number,
  toZ: number,
  minPitchRad: number = CAMERA_LIMITS.minPitchRad,
  maxPitchRad: number = CAMERA_LIMITS.maxPitchRad
): { yaw: number; pitch: number } {
  const dx = toX - fromX;
  const dy = toY - fromY;
  const dz = toZ - fromZ;
  const horiz = Math.hypot(dx, dz);
  const yaw = horiz > 1e-6 ? Math.atan2(-dx, -dz) : 0;
  const pitch = Math.max(
    minPitchRad,
    Math.min(maxPitchRad, Math.atan2(dy, Math.max(horiz, 1e-6)))
  );
  return { yaw, pitch };
}

export const START_CAMERA_ORIENTATION = computeYawPitchToward(
  CAMERA_LIMITS.startPosition[0],
  CAMERA_LIMITS.startPosition[1],
  CAMERA_LIMITS.startPosition[2],
  CAMERA_LIMITS.startTarget[0],
  CAMERA_LIMITS.startTarget[1],
  CAMERA_LIMITS.startTarget[2]
);

const SOLAR_BODIES_SPECS: ExpeditionBodySpec[] = CELESTIAL_BODIES.map((body) => {
  const cfg = EXPEDITION_BODY_CONFIGS[body.id];
  return {
    id: body.id,
    order: body.order,
    isStar: body.id === 'sun',
    name: body.name,
    latinName: body.latinName,
    bodyType: body.bodyType,
    shortDesc: body.shortDesc,
    overview: body.overview,
    facts: body.facts,
    research: body.research,
    specs: body.specs,
    temperatureSummary: body.temperatureSummary,
    atmosphereSummary: body.atmosphereSummary,
    moonsSummary: body.moonsSummary,
    color: body.color,
    atmosphereColor: body.atmosphereColor,
    atmosphereIntensity: body.id === 'earth' || body.id === 'venus' ? 0.82 : 0.58,
    ringColor: body.ringColor,
    ringOpacity: body.id === 'saturn' ? 0.92 : body.id === 'uranus' ? 0.72 : undefined,
    physicalRadius: SOLAR_PHYSICAL_RADII[body.id],
    visualRadius: cfg.radius,
    collisionRadius: computeCollisionRadii(
      cfg.radius,
      cfg.hardSafetyFactor,
      cfg.softSafetyFactor,
      COLLISION_SAFETY_MARGIN_U,
      cfg.ringInnerMult,
      cfg.ringOuterMult,
      cfg.ringHalfThickness
    ),
    orbitRadius: cfg.orbitRadius,
    orbitEccentricity: 0,
    orbitTiltDeg: cfg.orbitTiltDeg,
    orbitNodeRad: SOLAR_ORBIT_NODE_ANGLES[body.id],
    orbitPeriapsisRad: 0,
    orbitSpeedRadPerSec: cfg.orbitSpeedRadPerSec,
    initialAngleRad: THREE.MathUtils.degToRad(body.initialAngleDeg),
    visualAxialTiltDeg: cfg.visualAxialTiltDeg ?? body.axialTiltDeg,
    rotationModel: {
      kind: 'measured-axial',
      axialSpeedRadPerSec: body.rotationSpeed,
      isHypothesis: false,
    },
    focusDistanceFactor: cfg.focusDistanceFactor,
    ringInnerMult: cfg.ringInnerMult,
    ringOuterMult: cfg.ringOuterMult,
    ringHalfThickness: cfg.ringHalfThickness,
    hasClouds: body.id === 'earth',
    bumpScale: body.id === 'mercury' ? 0.045 : 0.032,
  };
});

export const SOLAR_SYSTEM_CONFIG: StarSystemConfig = {
  id: 'solar',
  name: 'Солнечная система',
  latinName: 'Systema Solare',
  subtitle: 'Жёлтый карлик G2V · 8 планет и пояс Койпера',
  primaryStarId: 'sun',
  minimapTitle: 'Радар эклиптики',
  starVisual: {
    spectralClass: 'G2V',
    effectiveTempK: 5772,
    surfaceTint: '#FFF2CE',
    innerCoronaColor: '#FFBE55',
    innerCoronaIntensity: 0.85,
    outerCoronaColor: '#F59E3D',
    outerCoronaIntensity: 0.36,
    pointLightColor: 0xfff4dc,
    pointLightIntensity: 3.2,
    hemiSkyColor: 0x4a78b8,
    hemiGroundColor: 0x060914,
    hemiIntensity: 0.24,
    envIntensity: 0.22,
  },
  boundaryConfig: {
    label: 'Внешняя граница · Гелиопауза (900 u)',
    warningRadius: HELIOPAUSE_CONFIG.warningRadius,
    returnStartRadius: HELIOPAUSE_CONFIG.returnStartRadius,
    maxRadius: HELIOPAUSE_CONFIG.maxRadius,
    visualShellRadius: HELIOPAUSE_CONFIG.visualShellRadius,
    starDomeRadius: HELIOPAUSE_CONFIG.starDomeRadius,
    coolColor: [0.32, 0.74, 0.96],
    warmColor: [0.95, 0.78, 0.44],
  },
  beltConfig: {
    label: 'Пояс Койпера',
    innerRadius: KUIPER_BELT_CONFIG.innerRadius,
    outerRadius: KUIPER_BELT_CONFIG.outerRadius,
    halfThickness: KUIPER_BELT_CONFIG.halfThickness,
    rotationSpeedRadPerSec: KUIPER_BELT_CONFIG.rotationSpeedRadPerSec,
    instanceCountByTier: KUIPER_BELT_CONFIG.instanceCountByTier,
    colors: [0xdcebff, 0xa8b8ce, 0x6d7a8c, 0xb88b7a, 0xc7d6e8],
    dwarfPlanetoids: KUIPER_BELT_CONFIG.dwarfPlanetoids,
  },
  cameraDefaults: {
    fovDeg: CAMERA_LIMITS.fovDeg,
    near: CAMERA_LIMITS.near,
    far: CAMERA_LIMITS.far,
    minPitchRad: CAMERA_LIMITS.minPitchRad,
    maxPitchRad: CAMERA_LIMITS.maxPitchRad,
    startPosition: CAMERA_LIMITS.startPosition,
    startTarget: CAMERA_LIMITS.startTarget,
  },
  speedPresets: SPEED_PRESETS,
  bodies: SOLAR_BODIES_SPECS,
  priorityWarmupOrder: [
    'sun',
    'earth',
    'saturn',
    'jupiter',
    'mars',
    'venus',
    'uranus',
    'neptune',
    'mercury',
  ],
  textureVariant: 'standard',
};

const SYSTEM_REGISTRY = new Map<StarSystemId, StarSystemConfig>([
  ['solar', SOLAR_SYSTEM_CONFIG],
  ['trappist-1', TRAPPIST_1_SYSTEM_CONFIG],
]);

export function getRegisteredSystemConfig(systemId: StarSystemId): StarSystemConfig {
  return SYSTEM_REGISTRY.get(systemId) ?? SOLAR_SYSTEM_CONFIG;
}

export function getAvailableSystemConfigs(): StarSystemConfig[] {
  return Array.from(SYSTEM_REGISTRY.values());
}

export function registerSystemConfig(config: StarSystemConfig): void {
  SYSTEM_REGISTRY.set(config.id, config);
}

export function unregisterSystemConfig(systemId: StarSystemId): void {
  if (systemId !== 'solar') {
    SYSTEM_REGISTRY.delete(systemId);
  }
}

export function detectWebGLAndSoftwareGl(): { supported: boolean; isSoftwareGl: boolean } {
  try {
    const probe = document.createElement('canvas');
    const gl =
      (probe.getContext('webgl2') as WebGL2RenderingContext | null) ||
      (probe.getContext('webgl') as WebGLRenderingContext | null);
    if (!gl) {
      return { supported: false, isSoftwareGl: false };
    }
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software/i.test(rendererStr);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return { supported: true, isSoftwareGl };
  } catch {
    return { supported: false, isSoftwareGl: false };
  }
}

export function getInitialExpeditionQualityTier(isSoftwareGl: boolean): QualityTier {
  if (isSoftwareGl) return 'low';
  if (typeof window === 'undefined') return 'medium';
  const isNarrowOrCoarse =
    window.innerWidth < 768 || window.matchMedia('(pointer: coarse)').matches;
  const cores = typeof navigator.hardwareConcurrency === 'number' ? navigator.hardwareConcurrency : 6;
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  const lowMemory = typeof memory === 'number' && memory <= 4;
  if (isNarrowOrCoarse || cores <= 4 || lowMemory) return 'medium';
  return 'high';
}

export function getMaxDprForTier(tier: QualityTier): number {
  switch (tier) {
    case 'high':
      return 1.5;
    case 'medium':
      return 1.25;
    case 'low':
      return 1.0;
  }
}
