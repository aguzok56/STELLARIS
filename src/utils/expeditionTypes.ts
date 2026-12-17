import type * as THREE from 'three';
import type { CelestialSpec } from '../data/stellarisData';
import type { PlanetTextureBundle } from './planetTextures';

export type QualityTier = 'high' | 'medium' | 'low';

export type SpeedPresetId = 'inspect' | 'cruise' | 'far' | 'kuiper';

export interface SpeedPreset {
  id: SpeedPresetId;
  label: string;
  multiplier: number;
  speedUnitsPerSec: number;
}

export const BASE_EXPEDITION_SPEED = 40; // u/с (1.0× «Крейсер»)
export const SHIFT_BOOST_MULTIPLIER = 2.0;
export const COLLISION_SAFETY_MARGIN_U = 0.45; // собственный геометрический запас безопасности (без camera.near)

export const SPEED_PRESETS: SpeedPreset[] = [
  { id: 'inspect', label: 'Осмотр', multiplier: 0.4, speedUnitsPerSec: BASE_EXPEDITION_SPEED * 0.4 }, // 16 u/с
  { id: 'cruise', label: 'Крейсер', multiplier: 1.0, speedUnitsPerSec: BASE_EXPEDITION_SPEED * 1.0 }, // 40 u/с
  { id: 'far', label: 'Дальний', multiplier: 2.5, speedUnitsPerSec: BASE_EXPEDITION_SPEED * 2.5 }, // 100 u/с
  { id: 'kuiper', label: 'Койпер', multiplier: 5.0, speedUnitsPerSec: BASE_EXPEDITION_SPEED * 5.0 }, // 200 u/с
];

export const SPEED_PRESET_MAP: Record<SpeedPresetId, SpeedPreset> = {
  inspect: SPEED_PRESETS[0],
  cruise: SPEED_PRESETS[1],
  far: SPEED_PRESETS[2],
  kuiper: SPEED_PRESETS[3],
};

export type OrbitalTimeScale = 0.5 | 1 | 3 | 10;

export const ORBITAL_TIME_SCALES: OrbitalTimeScale[] = [0.5, 1, 3, 10];

/**
 * Идентификатор звёздной системы.
 * В Part 2A используется 'solar' и временные тестовые конфигурации; 'trappist-1' подключается в Part 2B.
 */
export type StarSystemId = 'solar' | 'trappist-1' | (string & {});

/**
 * Независимый физический радиус из астрономических каталогов (используется ТОЛЬКО в научных карточках).
 */
export interface PhysicalRadiusSpec {
  valueKm?: number;
  earthRadii?: number;
  solarRadii?: number;
  uncertainty?: string;
  source?: string;
}

/**
 * Геометрические радиусы столкновений, рассчитываемые строго от visualRadius и собственного запаса безопасности
 * (без ссылки на camera.near).
 */
export interface CollisionRadiusSpec {
  hardSafetyFactor: number;
  softSafetyFactor: number;
  safetyMarginU: number;
  hardRadius: number;
  softRadius: number;
  ringInnerRadius?: number;
  ringOuterRadius?: number;
  ringHalfThickness?: number;
}

export function computeCollisionRadii(
  visualRadius: number,
  hardSafetyFactor: number,
  softSafetyFactor: number,
  safetyMarginU: number = COLLISION_SAFETY_MARGIN_U,
  ringInnerMult?: number,
  ringOuterMult?: number,
  ringHalfThickness?: number
): CollisionRadiusSpec {
  const safeHardFactor = Math.max(1.28, Math.min(1.32, hardSafetyFactor));
  const safeSoftFactor = Math.max(1.65, Math.min(1.72, softSafetyFactor));
  const safeMargin = Math.max(0.45, safetyMarginU);

  return {
    hardSafetyFactor: safeHardFactor,
    softSafetyFactor: safeSoftFactor,
    safetyMarginU: safeMargin,
    hardRadius: visualRadius * safeHardFactor + safeMargin,
    softRadius: visualRadius * safeSoftFactor + safeMargin,
    ringInnerRadius: ringInnerMult !== undefined ? visualRadius * ringInnerMult : undefined,
    ringOuterRadius: ringOuterMult !== undefined ? visualRadius * ringOuterMult : undefined,
    ringHalfThickness,
  };
}

export type RotationModelSpec =
  | {
      kind: 'measured-axial';
      axialSpeedRadPerSec: number;
      isHypothesis?: false;
    }
  | {
      kind: 'synchronous-1to1-hypothesis';
      model: 'A' | 'B';
      meanMotionRadPerSec: number;
      meanAnomaly0Rad: number;
      periapsisLongRad: number;
      texOffsetRad: number;
      eccentricity: number;
      isHypothesis: true;
      note: string;
    };

export interface ExpeditionBodySpec {
  id: string;
  order: number;
  isStar: boolean;
  name: string;
  latinName: string;
  bodyType: string;
  shortDesc: string;
  overview: string;
  facts: string[];
  research: string[];
  specs: CelestialSpec[];
  temperatureSummary: string;
  atmosphereSummary: string;
  moonsSummary: string;
  color: string;
  atmosphereColor?: string;
  atmosphereIntensity?: number;
  ringColor?: string;
  ringOpacity?: number;
  physicalRadius: PhysicalRadiusSpec;
  visualRadius: number;
  collisionRadius: CollisionRadiusSpec;
  orbitRadius: number;
  orbitEccentricity?: number;
  orbitTiltDeg: number;
  orbitNodeRad: number;
  orbitPeriapsisRad?: number;
  orbitSpeedRadPerSec: number;
  initialAngleRad: number;
  visualAxialTiltDeg: number;
  rotationModel: RotationModelSpec;
  focusDistanceFactor: number;
  ringInnerMult?: number;
  ringOuterMult?: number;
  ringHalfThickness?: number;
  hasClouds?: boolean;
  cloudOpacity?: number;
  emissiveIntensity?: number;
  bumpScale?: number;
}

export interface StarVisualSpec {
  spectralClass: string;
  effectiveTempK?: number;
  surfaceTint: string;
  innerCoronaColor: string;
  innerCoronaIntensity: number;
  outerCoronaColor: string;
  outerCoronaIntensity: number;
  pointLightColor: number;
  pointLightIntensity: number;
  hemiSkyColor: number;
  hemiGroundColor: number;
  hemiIntensity: number;
  envIntensity: number;
}

export interface BoundaryConfig {
  label: string;
  warningRadius: number;
  returnStartRadius: number;
  maxRadius: number;
  visualShellRadius: number;
  starDomeRadius: number;
  coolColor?: [number, number, number];
  warmColor?: [number, number, number];
}

export interface DwarfPlanetoidSpec {
  name: string;
  radius: number;
  orbitRadius: number;
  angleRad: number;
  tiltRad: number;
  color: number;
}

export interface BeltConfig {
  label: string;
  innerRadius: number;
  outerRadius: number;
  halfThickness: number;
  rotationSpeedRadPerSec: number;
  instanceCountByTier: Record<QualityTier, number>;
  colors: number[];
  dwarfPlanetoids: DwarfPlanetoidSpec[];
}

export interface CameraDefaultsConfig {
  fovDeg: number;
  near: number;
  far: number;
  minPitchRad: number;
  maxPitchRad: number;
  startPosition: readonly [number, number, number];
  startTarget: readonly [number, number, number];
}

export interface StarSystemConfig {
  id: StarSystemId;
  name: string;
  latinName: string;
  subtitle: string;
  primaryStarId: string;
  minimapTitle: string;
  starVisual: StarVisualSpec;
  boundaryConfig: BoundaryConfig;
  beltConfig?: BeltConfig;
  cameraDefaults: CameraDefaultsConfig;
  speedPresets: SpeedPreset[];
  bodies: ExpeditionBodySpec[];
  priorityWarmupOrder: string[];
  textureVariant?: string;
}

export type BodyPositionsXZ = Record<string, { x: number; z: number }>;

export type SystemHandleState = 'pending' | 'active' | 'retired' | 'disposed';

export interface ExpeditionBodyRig {
  id: string;
  spec: ExpeditionBodySpec;
  orbitTiltGroup: THREE.Group;
  orbitAnchorGroup: THREE.Group;
  tiltGroup: THREE.Group;
  spinGroup: THREE.Group;
  planetMesh: THREE.Mesh;
  hitMesh: THREE.Mesh;
  planetMaterial: THREE.MeshStandardMaterial | THREE.MeshBasicMaterial;
  cloudMesh?: THREE.Mesh;
  cloudMaterial?: THREE.MeshStandardMaterial;
  ringMesh?: THREE.Mesh;
  ringMaterial?: THREE.MeshStandardMaterial;
  atmosphereMaterial?: THREE.ShaderMaterial;
  orbitLine?: THREE.LineLoop;
  orbitLineMaterial?: THREE.LineBasicMaterial;
  orbitPhaseRad: number;
  meanAnomalyRad: number;
  worldPosition: THREE.Vector3;
  worldTiltQuaternion: THREE.Quaternion;
}

export interface ExpeditionTextureLease {
  readonly systemId: StarSystemId;
  startWarmup: (
    tier: QualityTier,
    maxAnisotropy: number,
    onBodyReady: (bodyId: string, bundle: PlanetTextureBundle, metric: unknown) => void,
    onAllReady?: (metrics: unknown[]) => void
  ) => void;
  release: () => void;
  isReleased: () => boolean;
  getHeldKeys: () => string[];
}

export interface ExpeditionSceneHandle {
  systemId: StarSystemId;
  config: StarSystemConfig;
  scene: THREE.Scene;
  bodyRigs: Record<string, ExpeditionBodyRig>;
  hitMeshes: THREE.Object3D[];
  update: (
    dt: number,
    orbitsPaused: boolean,
    orbitalTimeScale: OrbitalTimeScale,
    reducedMotion: boolean,
    cameraPos: THREE.Vector3
  ) => void;
  applyTextureBundle: (bodyId: string, bundle: PlanetTextureBundle) => void;
  setOrbitsVisible: (visible: boolean) => void;
  setSelectedBody: (bodyId: string) => void;
  setHoveredBody: (bodyId: string | null) => void;
  getBodyWorldPosition: (bodyId: string, out: THREE.Vector3) => THREE.Vector3;
  getBodyTiltQuaternion: (bodyId: string, out: THREE.Quaternion) => THREE.Quaternion;
  dispose: () => void;
}

export interface SystemHandle {
  systemId: StarSystemId;
  state: SystemHandleState;
  transactionToken: number;
  generationToken: number;
  config: StarSystemConfig;
  sceneHandle: ExpeditionSceneHandle;
  bodyPositions: BodyPositionsXZ;
  textureLease: ExpeditionTextureLease;
}

export interface AtomicSystemCommitPayload {
  systemConfig: StarSystemConfig;
  selectedBodyId: string;
  generationToken: number;
  transactionToken: number;
}
