import * as THREE from 'three';
import type {
  ExpeditionBodySpec,
  ExpeditionSceneHandle,
  SpeedPresetId,
  StarSystemConfig,
} from './expeditionTypes';
import {
  SHIFT_BOOST_MULTIPLIER,
  SOLAR_SYSTEM_CONFIG,
  computeYawPitchToward,
} from './solarExpeditionConfig';

export type FlightMode = 'free' | 'gliding' | 'sun-return' | 'lock-on';

export interface MinimapFrameSnapshot {
  camX: number;
  camZ: number;
  dirX: number;
  dirZ: number;
  horizLen: number;
  fallbackYaw: number;
  speedUnitsPerSec: number;
  starDistanceUnits: number;
  inBoundaryWarning: boolean;
  atBoundaryLimit: boolean;
}

export interface SubstepPlan {
  nReq: number;
  nSub: number;
  usedFallback: boolean;
  minHardR: number;
  clampedCamDistance: number;
}

// Предварительно выделенные буферы — ноль GC-аллокаций внутри requestAnimationFrame
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _worldUp = new THREE.Vector3(0, 1, 0);
const _wishDir = new THREE.Vector3();
const _stepDelta = new THREE.Vector3();
const _moveDelta = new THREE.Vector3();
const _subCamStep = new THREE.Vector3();
const _bodyPos = new THREE.Vector3();
const _normal = new THREE.Vector3();
const _d0 = new THREE.Vector3();
const _d1 = new THREE.Vector3();
const _c0Sub = new THREE.Vector3();
const _c1Sub = new THREE.Vector3();
const _p0Sub = new THREE.Vector3();
const _p1Sub = new THREE.Vector3();
const _cHit = new THREE.Vector3();
const _pHit = new THREE.Vector3();
const _nHit = new THREE.Vector3();
const _dvRel = new THREE.Vector3();
const _remMove = new THREE.Vector3();
const _loc0 = new THREE.Vector3();
const _loc1 = new THREE.Vector3();
const _locHit = new THREE.Vector3();
const _localCam = new THREE.Vector3();
const _localNormal = new THREE.Vector3();
const _q0Sub = new THREE.Quaternion();
const _q1Sub = new THREE.Quaternion();
const _tiltQuat = new THREE.Quaternion();
const _invTiltQuat = new THREE.Quaternion();
const _lookDir = new THREE.Vector3();
const _glideOffset = new THREE.Vector3();
const _glideTarget = new THREE.Vector3();
const _segDir = new THREE.Vector3();
const _perp = new THREE.Vector3();
const _toObs = new THREE.Vector3();
const _closestPt = new THREE.Vector3();
const _candA = new THREE.Vector3();
const _candB = new THREE.Vector3();
const _candUp = new THREE.Vector3();
const _candDown = new THREE.Vector3();

function shortestAngleDiff(fromRad: number, toRad: number): number {
  let diff = (toRad - fromRad) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function isMoveKeyCode(code: string): boolean {
  return (
    code === 'KeyW' ||
    code === 'KeyS' ||
    code === 'KeyA' ||
    code === 'KeyD' ||
    code === 'ArrowUp' ||
    code === 'ArrowDown' ||
    code === 'ArrowLeft' ||
    code === 'ArrowRight' ||
    code === 'Space' ||
    code === 'KeyC' ||
    code === 'ControlLeft' ||
    code === 'ControlRight'
  );
}

/**
 * Вычисляет число подшагов N_sub = min(96, N_req) с учётом шага камеры, сдвига планет,
 * орбитальной дуги (delta_arc) и поворота наклонных колец (delta_ring).
 */
export function computeSubstepPlan(
  camMoveDistance: number,
  maxPlanetShift: number,
  minHardR: number,
  bodies: ExpeditionBodySpec[],
  dThetaPerBody: Float64Array,
  dAlphaTiltPerBody: Float64Array
): SubstepPlan {
  const safeMinHardR = Math.max(0.5, minHardR);
  const nDist = Math.ceil(Math.max(camMoveDistance, maxPlanetShift) / (0.4 * safeMinHardR));

  let nArcMax = 1;
  let nRingMax = 1;

  for (let i = 0; i < bodies.length; i += 1) {
    const spec = bodies[i];
    if (spec.orbitRadius > 0) {
      const denom = Math.sqrt(Math.max(1e-9, (0.4 * safeMinHardR) / spec.orbitRadius));
      const nArc = Math.ceil(dThetaPerBody[i] / denom);
      if (nArc > nArcMax) nArcMax = nArc;
    }
    if (
      spec.collisionRadius.ringOuterRadius !== undefined &&
      spec.collisionRadius.ringHalfThickness !== undefined &&
      spec.collisionRadius.ringHalfThickness > 0
    ) {
      const rOut = spec.collisionRadius.ringOuterRadius;
      const hRing = spec.collisionRadius.ringHalfThickness;
      const nRing = Math.ceil((rOut * dAlphaTiltPerBody[i]) / (0.3 * hRing));
      if (nRing > nRingMax) nRingMax = nRing;
    }
  }

  const nReq = Math.max(1, nDist, nArcMax, nRingMax);
  const usedFallback = nReq > 96;
  const nSub = Math.min(96, nReq);
  const maxSafeBudget = 96 * 0.4 * safeMinHardR;
  const clampedCamDistance = usedFallback
    ? Math.min(camMoveDistance, maxSafeBudget)
    : camMoveDistance;

  return {
    nReq,
    nSub,
    usedFallback,
    minHardR: safeMinHardR,
    clampedCamDistance,
  };
}

/**
 * Relative swept-проверка камеры [p0 -> p1] против движущейся сферы [c0 -> c1] радиуса R_eff.
 * Изменяет p1 (и обнуляет входящую компоненту velocity при контакте).
 */
export function resolveSphereSweptSubstep(
  p0: THREE.Vector3,
  p1: THREE.Vector3,
  c0: THREE.Vector3,
  c1: THREE.Vector3,
  hardR: number,
  softR: number,
  velocity: THREE.Vector3
): boolean {
  let hit = false;

  // 1. Уже внутри твёрдой сферы в начале подшага — немедленное выталкивание
  _d0.subVectors(p0, c0);
  const dist0Sq = _d0.lengthSq();
  if (dist0Sq < hardR * hardR) {
    const dist0 = Math.sqrt(dist0Sq);
    if (dist0 > 1e-6) {
      _normal.copy(_d0).divideScalar(dist0);
    } else {
      _normal.set(0, 1, 0);
    }
    p0.copy(c0).addScaledVector(_normal, hardR);
    p1.copy(c1).addScaledVector(_normal, hardR);
    const vDotN = velocity.dot(_normal);
    if (vDotN < 0) velocity.addScaledVector(_normal, -vDotN);
    hit = true;
  } else {
    // 2. Квадратное уравнение относительного пересечения ||d0 + tau * dvRel||^2 = hardR^2
    _dvRel.subVectors(p1, p0).sub(_d1.subVectors(c1, c0));
    const a = _dvRel.lengthSq();
    const b = 2 * _d0.dot(_dvRel);
    const c = dist0Sq - hardR * hardR;

    if (a > 1e-10) {
      const disc = b * b - 4 * a * c;
      if (disc >= 0) {
        const tauHit = (-b - Math.sqrt(disc)) / (2 * a);
        if (tauHit >= 0 && tauHit <= 1) {
          _cHit.copy(c0).lerp(c1, tauHit);
          _pHit.copy(p0).lerp(p1, tauHit);
          _nHit.subVectors(_pHit, _cHit);
          const nLen = _nHit.length();
          if (nLen > 1e-6) {
            _nHit.divideScalar(nLen);
          } else {
            _nHit.set(0, 1, 0);
          }

          // Остаток относительного шага проецируется строго по касательной плоскости
          _remMove.copy(_dvRel).multiplyScalar(1 - tauHit);
          const remDotN = _remMove.dot(_nHit);
          if (remDotN < 0) {
            _remMove.addScaledVector(_nHit, -remDotN);
          }
          p1.copy(c1).addScaledVector(_nHit, hardR).add(_remMove);

          const vDotN = velocity.dot(_nHit);
          if (vDotN < 0) {
            velocity.addScaledVector(_nHit, -vDotN);
          }
          hit = true;
        }
      }
    }
  }

  // 3. Финальный clamp в конце подшага + мягкая зона демпфирования
  _normal.subVectors(p1, c1);
  const distEnd = _normal.length();
  if (distEnd < softR) {
    if (distEnd > 1e-6) {
      _normal.divideScalar(distEnd);
    } else {
      _normal.set(0, 1, 0);
    }
    const vDotN = velocity.dot(_normal);
    if (vDotN < 0) {
      const t = clamp((softR - distEnd) / Math.max(1e-3, softR - hardR), 0, 1);
      velocity.addScaledVector(_normal, -vDotN * t);
    }
    if (distEnd < hardR) {
      p1.copy(c1).addScaledVector(_normal, hardR);
      const remDot = velocity.dot(_normal);
      if (remDot < 0) velocity.addScaledVector(_normal, -remDot);
      hit = true;
    }
  }

  return hit;
}

/**
 * Relative swept-проверка камеры [p0 -> p1] против поворачивающегося диска кольца.
 */
export function resolveRingSweptSubstep(
  p0: THREE.Vector3,
  p1: THREE.Vector3,
  c0: THREE.Vector3,
  c1: THREE.Vector3,
  q0: THREE.Quaternion,
  q1: THREE.Quaternion,
  rIn: number,
  rOut: number,
  hEff: number,
  velocity: THREE.Vector3
): boolean {
  let hit = false;
  _tiltQuat.copy(q0).slerp(q1, 0.5);
  _invTiltQuat.copy(_tiltQuat).invert();

  _loc0.subVectors(p0, c0).applyQuaternion(_invTiltQuat);
  _loc1.subVectors(p1, c1).applyQuaternion(_invTiltQuat);

  const dyRel = _loc1.y - _loc0.y;
  const dxRel = _loc1.x - _loc0.x;
  const dzRel = _loc1.z - _loc0.z;

  // 1. Вход через верхнюю / нижнюю плоскость кольца (±hEff) при rXZ ∈ [rIn, rOut]
  let bestTau = 2;
  let hitSignY = 1;
  if (Math.abs(dyRel) > 1e-8) {
    for (let s = 0; s < 2; s += 1) {
      const signY = s === 0 ? 1 : -1;
      const targetY = signY * hEff;
      const tau = (targetY - _loc0.y) / dyRel;
      if (tau >= 0 && tau <= 1 && tau < bestTau) {
        const hx = _loc0.x + tau * dxRel;
        const hz = _loc0.z + tau * dzRel;
        const rHit = Math.hypot(hx, hz);
        if (rHit >= rIn && rHit <= rOut) {
          bestTau = tau;
          hitSignY = signY;
        }
      }
    }
  }

  if (bestTau <= 1) {
    _locHit.set(
      _loc0.x + bestTau * dxRel,
      hitSignY * hEff,
      _loc0.z + bestTau * dzRel
    );
    const rem = 1 - bestTau;
    _loc1.x = _locHit.x + rem * dxRel;
    _loc1.z = _locHit.z + rem * dzRel;
    _loc1.y = hitSignY * hEff;

    _localNormal.set(0, hitSignY, 0).applyQuaternion(_tiltQuat);
    const vDotN = velocity.dot(_localNormal);
    if (vDotN < 0) velocity.addScaledVector(_localNormal, -vDotN);
    hit = true;
  } else {
    // 2. Вход через внешнюю или внутреннюю цилиндрическую кромку (rIn / rOut) при |y| <= hEff
    const aRad = dxRel * dxRel + dzRel * dzRel;
    if (aRad > 1e-10) {
      const bRad = 2 * (_loc0.x * dxRel + _loc0.z * dzRel);
      for (let edgeIdx = 0; edgeIdx < 2; edgeIdx += 1) {
        const edgeR = edgeIdx === 0 ? rOut : rIn;
        const isOuter = edgeIdx === 0;
        const cRad = _loc0.x * _loc0.x + _loc0.z * _loc0.z - edgeR * edgeR;
        const disc = bRad * bRad - 4 * aRad * cRad;
        if (disc >= 0) {
          const sqrtD = Math.sqrt(disc);
          for (let rootIdx = 0; rootIdx < 2; rootIdx += 1) {
            const tau = rootIdx === 0 ? (-bRad - sqrtD) / (2 * aRad) : (-bRad + sqrtD) / (2 * aRad);
            if (tau >= 0 && tau <= 1) {
              const hy = _loc0.y + tau * dyRel;
              if (Math.abs(hy) <= hEff) {
                const hx = _loc0.x + tau * dxRel;
                const hz = _loc0.z + tau * dzRel;
                const lenXZ = Math.max(1e-6, Math.hypot(hx, hz));
                const dirSign = isOuter ? 1 : -1;
                const nx = (hx / lenXZ) * dirSign;
                const nz = (hz / lenXZ) * dirSign;
                _loc1.x = (hx / lenXZ) * edgeR;
                _loc1.z = (hz / lenXZ) * edgeR;
                _localNormal.set(nx, 0, nz).applyQuaternion(_tiltQuat);
                const vDotEdge = velocity.dot(_localNormal);
                if (vDotEdge < 0) velocity.addScaledVector(_localNormal, -vDotEdge);
                hit = true;
              }
            }
          }
        }
      }
    }
  }

  // 3. Финальная мягкая и жёсткая проекция в конце подшага
  const rXZ = Math.hypot(_loc1.x, _loc1.z);
  const softHalfY = hEff * 2.4;
  if (rXZ >= rIn && rXZ <= rOut && Math.abs(_loc1.y) < softHalfY) {
    const signY = _loc1.y >= 0 ? 1 : -1;
    _localNormal.set(0, signY, 0).applyQuaternion(_tiltQuat);
    const vDotRing = velocity.dot(_localNormal);
    if (vDotRing < 0) {
      const tRing = clamp(
        (softHalfY - Math.abs(_loc1.y)) / Math.max(1e-3, softHalfY - hEff),
        0,
        1
      );
      velocity.addScaledVector(_localNormal, -vDotRing * tRing);
    }
    if (Math.abs(_loc1.y) < hEff) {
      _loc1.y = signY * hEff;
      const remRing = velocity.dot(_localNormal);
      if (remRing < 0) velocity.addScaledVector(_localNormal, -remRing);
      hit = true;
    }
  }

  p1.copy(_loc1).applyQuaternion(_tiltQuat).add(c1);
  return hit;
}

function segmentIntersectsAvoidSphere(
  a: THREE.Vector3,
  b: THREE.Vector3,
  center: THREE.Vector3,
  avoidR: number
): number {
  _segDir.subVectors(b, a);
  const segLenSq = _segDir.lengthSq();
  if (segLenSq < 1e-8) return -1;
  _toObs.subVectors(center, a);
  const t = clamp(_toObs.dot(_segDir) / segLenSq, 0.02, 0.98);
  _closestPt.copy(a).addScaledVector(_segDir, t);
  const distSq = _closestPt.distanceToSquared(center);
  return distSq < avoidR * avoidR ? t : -1;
}

function segmentClearOfObstacles(
  a: THREE.Vector3,
  b: THREE.Vector3,
  bodies: ExpeditionBodySpec[],
  bodyPositions: THREE.Vector3[],
  ignoreBodyId: string | null
): boolean {
  for (let i = 0; i < bodies.length; i += 1) {
    const spec = bodies[i];
    if (spec.id === ignoreBodyId) continue;
    const avoidR = spec.collisionRadius.hardRadius * 1.25;
    if (segmentIntersectsAvoidSphere(a, b, bodyPositions[i], avoidR) >= 0) {
      return false;
    }
    if (
      spec.collisionRadius.ringOuterRadius !== undefined &&
      spec.collisionRadius.ringHalfThickness !== undefined
    ) {
      const ringAvoidR = spec.collisionRadius.ringOuterRadius * 1.05;
      const ringAvoidHalfH = spec.collisionRadius.ringHalfThickness * 2.2;
      _segDir.subVectors(b, a);
      const lenSq = _segDir.lengthSq();
      if (lenSq > 1e-8) {
        const t = clamp(_toObs.subVectors(bodyPositions[i], a).dot(_segDir) / lenSq, 0.02, 0.98);
        _closestPt.copy(a).addScaledVector(_segDir, t).sub(bodyPositions[i]);
        if (
          Math.hypot(_closestPt.x, _closestPt.z) < ringAvoidR &&
          Math.abs(_closestPt.y) < ringAvoidHalfH + 1.5
        ) {
          return false;
        }
      }
    }
  }
  return true;
}

export interface SolarFreeCameraController {
  camera: THREE.PerspectiveCamera;
  resetForSystem: (config: StarSystemConfig) => void;
  capturePreStepState: (sceneHandle: ExpeditionSceneHandle) => void;
  handleKeyDown: (e: KeyboardEvent) => void;
  handleKeyUp: (e: KeyboardEvent) => void;
  clearInputs: () => void;
  addLookDelta: (deltaX: number, deltaY: number, isTouch?: boolean) => void;
  setMobileStick: (x: number, y: number) => void;
  setMobileVertical: (v: number) => void;
  focusBody: (bodyId: string) => void;
  returnToSunOverview: () => void;
  setLockOn: (enabled: boolean, bodyId?: string | null) => void;
  isLockOn: () => boolean;
  getLockOnBodyId: () => string | null;
  getFlightMode: () => FlightMode;
  update: (
    dt: number,
    sceneHandle: ExpeditionSceneHandle,
    speedPreset: SpeedPresetId,
    onFlightModeChange?: (mode: FlightMode) => void,
    effectiveOrbitScale?: number
  ) => void;
  fillMinimapSnapshot: (out: MinimapFrameSnapshot, systemConfig?: StarSystemConfig) => void;
  getLastSubstepPlan: () => SubstepPlan;
}

export function createSolarFreeCameraController(
  aspect: number,
  initialSystem: StarSystemConfig = SOLAR_SYSTEM_CONFIG
): SolarFreeCameraController {
  let systemConfig = initialSystem;

  const camera = new THREE.PerspectiveCamera(
    systemConfig.cameraDefaults.fovDeg,
    aspect,
    systemConfig.cameraDefaults.near,
    systemConfig.cameraDefaults.far
  );
  camera.rotation.order = 'YXZ';

  let yaw = 0;
  let pitch = 0;
  let targetYaw = 0;
  let targetPitch = 0;
  let lastLookIsTouch = false;

  const velocity = new THREE.Vector3(0, 0, 0);
  const pressedCodes = new Set<string>();
  let mobileStickX = 0;
  let mobileStickY = 0;
  let mobileVertical = 0;

  let flightMode: FlightMode = 'free';
  let glideTargetBodyId: string | null = null;
  let glideNeedsApproachInit = false;
  const glideApproachDir = new THREE.Vector3(0, 0.25, 1).normalize();
  let sunReturnSettling = false;
  let pendingFlightCancelNotice = false;

  // Lock-on state
  let lockOnBodyId: string | null = null;
  let lockNeedsInit = false;
  let lockDist = 18;
  let lockYaw = 0;
  let lockTargetYaw = 0;
  let lockPitch = 0.25;
  let lockTargetPitch = 0.25;

  // Предвыделенные массивы состояний тел для relative swept-коллизий (до 32 тел в системе)
  const MAX_BODIES = 32;
  const prePositions: THREE.Vector3[] = Array.from({ length: MAX_BODIES }, () => new THREE.Vector3());
  const postPositions: THREE.Vector3[] = Array.from({ length: MAX_BODIES }, () => new THREE.Vector3());
  const preQuats: THREE.Quaternion[] = Array.from({ length: MAX_BODIES }, () => new THREE.Quaternion());
  const postQuats: THREE.Quaternion[] = Array.from({ length: MAX_BODIES }, () => new THREE.Quaternion());
  const prePhases = new Float64Array(MAX_BODIES);
  const dThetaArray = new Float64Array(MAX_BODIES);
  const dAlphaTiltArray = new Float64Array(MAX_BODIES);
  let hasPreStepSnapshot = false;
  let lastSubstepPlan: SubstepPlan = {
    nReq: 1,
    nSub: 1,
    usedFallback: false,
    minHardR: 1.5,
    clampedCamDistance: 0,
  };

  // Предвыделенные waypoints (K <= 3 разбиений -> до 4 сегментов)
  const WAYPOINT_CAP = 6;
  const waypoints: THREE.Vector3[] = Array.from({ length: WAYPOINT_CAP }, () => new THREE.Vector3());
  let waypointCount = 0;
  let waypointIndex = 0;
  let lastReplanTimeMs = 0;
  let lastBypassSideSign = 1;

  const applyOrientation = () => {
    const camDef = systemConfig.cameraDefaults;
    pitch = clamp(pitch, camDef.minPitchRad, camDef.maxPitchRad);
    targetPitch = clamp(targetPitch, camDef.minPitchRad, camDef.maxPitchRad);
    camera.rotation.set(pitch, yaw, 0, 'YXZ');
  };

  const resetForSystem = (nextConfig: StarSystemConfig) => {
    systemConfig = nextConfig;
    const camDef = nextConfig.cameraDefaults;
    camera.fov = camDef.fovDeg;
    camera.near = camDef.near;
    camera.far = camDef.far;
    camera.updateProjectionMatrix();

    camera.position.set(
      camDef.startPosition[0],
      camDef.startPosition[1],
      camDef.startPosition[2]
    );
    const startOri = computeYawPitchToward(
      camDef.startPosition[0],
      camDef.startPosition[1],
      camDef.startPosition[2],
      camDef.startTarget[0],
      camDef.startTarget[1],
      camDef.startTarget[2],
      camDef.minPitchRad,
      camDef.maxPitchRad
    );
    yaw = startOri.yaw;
    pitch = startOri.pitch;
    targetYaw = yaw;
    targetPitch = pitch;
    applyOrientation();

    velocity.set(0, 0, 0);
    flightMode = 'free';
    glideTargetBodyId = null;
    glideNeedsApproachInit = false;
    sunReturnSettling = false;
    lockOnBodyId = null;
    pendingFlightCancelNotice = false;
    hasPreStepSnapshot = false;
    waypointCount = 0;
    waypointIndex = 0;
  };

  resetForSystem(initialSystem);

  const cancelAutoFlight = (onFlightModeChange?: (mode: FlightMode) => void) => {
    if (flightMode !== 'free') {
      flightMode = 'free';
      glideTargetBodyId = null;
      glideNeedsApproachInit = false;
      sunReturnSettling = false;
      lockOnBodyId = null;
      waypointCount = 0;
      waypointIndex = 0;
      targetYaw = yaw;
      targetPitch = pitch;
      onFlightModeChange?.('free');
    }
  };

  const applyBoundaryConstraints = (subDt: number) => {
    const boundary = systemConfig.boundaryConfig;
    const r = camera.position.length();
    if (r > boundary.warningRadius) {
      _normal.copy(camera.position).divideScalar(Math.max(1e-5, r));
      const zoneT = clamp(
        (r - boundary.warningRadius) /
          Math.max(1, boundary.maxRadius - boundary.warningRadius),
        0,
        1
      );

      const vOutward = velocity.dot(_normal);
      if (vOutward > 0) {
        const dampingRate = 1.4 + zoneT * 6.5;
        const dampedOutward = vOutward * Math.exp(-dampingRate * subDt);
        velocity.addScaledVector(_normal, dampedOutward - vOutward);
      }

      if (r > boundary.returnStartRadius) {
        const returnT =
          (r - boundary.returnStartRadius) /
          Math.max(1, boundary.maxRadius - boundary.returnStartRadius);
        velocity.addScaledVector(_normal, -returnT * 38 * subDt);
      }

      if (r >= boundary.maxRadius) {
        camera.position.copy(_normal).multiplyScalar(boundary.maxRadius);
        const remOut = velocity.dot(_normal);
        if (remOut > 0) {
          velocity.addScaledVector(_normal, -remOut);
        }
      }
    }
  };

  const executeRelativeSweptMove = (
    desiredDelta: THREE.Vector3,
    dt: number,
    sceneHandle: ExpeditionSceneHandle
  ) => {
    const bodies = systemConfig.bodies;
    const count = Math.min(MAX_BODIES, bodies.length);

    let minHardR = Infinity;
    let maxPlanetShift = 0;

    for (let i = 0; i < count; i += 1) {
      const spec = bodies[i];
      const rig = sceneHandle.bodyRigs[spec.id];
      if (rig) {
        postPositions[i].copy(rig.worldPosition);
        postQuats[i].copy(rig.worldTiltQuaternion);
        const postPhase = rig.orbitPhaseRad;
        dThetaArray[i] = hasPreStepSnapshot
          ? Math.abs(shortestAngleDiff(prePhases[i], postPhase))
          : 0;
        dAlphaTiltArray[i] = hasPreStepSnapshot
          ? preQuats[i].angleTo(postQuats[i])
          : 0;
      } else {
        postPositions[i].set(0, 0, 0);
        postQuats[i].identity();
        dThetaArray[i] = 0;
        dAlphaTiltArray[i] = 0;
      }
      if (!hasPreStepSnapshot) {
        prePositions[i].copy(postPositions[i]);
        preQuats[i].copy(postQuats[i]);
      }

      const shift = prePositions[i].distanceTo(postPositions[i]);
      if (shift > maxPlanetShift) maxPlanetShift = shift;
      if (spec.collisionRadius.hardRadius < minHardR) {
        minHardR = spec.collisionRadius.hardRadius;
      }
    }

    const rawCamDist = desiredDelta.length();
    const plan = computeSubstepPlan(
      rawCamDist,
      maxPlanetShift,
      minHardR,
      bodies,
      dThetaArray,
      dAlphaTiltArray
    );
    lastSubstepPlan = plan;

    if (rawCamDist > 1e-6 && plan.clampedCamDistance < rawCamDist) {
      desiredDelta.multiplyScalar(plan.clampedCamDistance / rawCamDist);
    }

    const nSub = plan.nSub;
    const subDt = dt / nSub;
    _subCamStep.copy(desiredDelta).divideScalar(nSub);

    for (let s = 0; s < nSub; s += 1) {
      const t0 = s / nSub;
      const t1 = (s + 1) / nSub;

      _p0Sub.copy(camera.position);
      _p1Sub.copy(camera.position).add(_subCamStep);

      // 2 итерации проекции (сферы -> кольца -> внешняя граница) на каждый подшаг
      for (let iter = 0; iter < 2; iter += 1) {
        for (let i = 0; i < count; i += 1) {
          const spec = bodies[i];
          const col = spec.collisionRadius;

          _c0Sub.copy(prePositions[i]).lerp(postPositions[i], t0);
          _c1Sub.copy(prePositions[i]).lerp(postPositions[i], t1);

          // Консервативная коррекция радиуса по стреле прогиба хорды при N_req > 96
          let arcMargin = 0;
          if (plan.usedFallback && spec.orbitRadius > 0) {
            const dThetaSub = dThetaArray[i] / nSub;
            arcMargin = spec.orbitRadius * (1 - Math.cos(dThetaSub * 0.5)) + 1e-3;
          }
          const rEff = col.hardRadius + arcMargin;
          const softEff = Math.max(col.softRadius, rEff + 0.35);

          resolveSphereSweptSubstep(
            _p0Sub,
            _p1Sub,
            _c0Sub,
            _c1Sub,
            rEff,
            softEff,
            velocity
          );

          if (
            col.ringInnerRadius !== undefined &&
            col.ringOuterRadius !== undefined &&
            col.ringHalfThickness !== undefined
          ) {
            _q0Sub.copy(preQuats[i]).slerp(postQuats[i], t0);
            _q1Sub.copy(preQuats[i]).slerp(postQuats[i], t1);

            let ringMargin = 0;
            if (plan.usedFallback) {
              const dAlphaSub = dAlphaTiltArray[i] / nSub;
              ringMargin = col.ringOuterRadius * Math.sin(dAlphaSub * 0.5) + 1e-3;
            }

            resolveRingSweptSubstep(
              _p0Sub,
              _p1Sub,
              _c0Sub,
              _c1Sub,
              _q0Sub,
              _q1Sub,
              col.ringInnerRadius - 0.5,
              col.ringOuterRadius + 0.5,
              col.ringHalfThickness + ringMargin,
              velocity
            );
          }
        }

        camera.position.copy(_p1Sub);
        applyBoundaryConstraints(subDt);
        _p1Sub.copy(camera.position);
      }
    }

    hasPreStepSnapshot = false;
  };

  /**
   * Двусторонний планировщик обходных точек с проверкой обоих направлений (+n_perp / -n_perp, ±Δy),
   * гистерезисом смены стороны (>15%) и ограничением глубины K <= 3.
   */
  const rebuildWaypoints = (
    targetPos: THREE.Vector3,
    ignoreBodyId: string | null
  ): boolean => {
    const bodies = systemConfig.bodies;
    const count = Math.min(MAX_BODIES, bodies.length);
    const maxR = systemConfig.boundaryConfig.maxRadius * 0.96;

    // Быстрая проверка: свободен ли прямой отрезок
    if (segmentClearOfObstacles(camera.position, targetPos, bodies, postPositions, ignoreBodyId)) {
      waypoints[0].copy(targetPos);
      waypointCount = 1;
      waypointIndex = 0;
      return true;
    }

    // Ищем ближайшее блокирующее тело вдоль сегмента
    let blockingIdx = -1;
    let blockingT = 2;
    for (let i = 0; i < count; i += 1) {
      const spec = bodies[i];
      if (spec.id === ignoreBodyId) continue;
      const avoidR = spec.collisionRadius.hardRadius * 1.25;
      const tHit = segmentIntersectsAvoidSphere(
        camera.position,
        targetPos,
        postPositions[i],
        avoidR
      );
      if (tHit >= 0 && tHit < blockingT) {
        blockingT = tHit;
        blockingIdx = i;
      }
    }

    if (blockingIdx < 0) {
      waypoints[0].copy(targetPos);
      waypointCount = 1;
      waypointIndex = 0;
      return true;
    }

    const obsSpec = bodies[blockingIdx];
    const obsCenter = postPositions[blockingIdx];
    const clearDist =
      obsSpec.collisionRadius.ringOuterRadius !== undefined
        ? obsSpec.collisionRadius.ringOuterRadius * 1.25
        : obsSpec.collisionRadius.hardRadius * 1.38;

    _segDir.subVectors(targetPos, camera.position).normalize();
    _perp.set(-_segDir.z, 0, _segDir.x);
    if (_perp.lengthSq() < 1e-6) {
      _perp.set(1, 0, 0);
    } else {
      _perp.normalize();
    }

    _candA.copy(obsCenter).addScaledVector(_perp, clearDist);
    _candB.copy(obsCenter).addScaledVector(_perp, -clearDist);
    _candUp.copy(obsCenter).setY(obsCenter.y + clearDist);
    _candDown.copy(obsCenter).setY(obsCenter.y - clearDist);

    const scoreCandidate = (cand: THREE.Vector3, sideSign: number): number => {
      if (cand.length() > maxR) return Infinity;
      const leg1Clear = segmentClearOfObstacles(
        camera.position,
        cand,
        bodies,
        postPositions,
        ignoreBodyId
      );
      const leg2Clear = segmentClearOfObstacles(
        cand,
        targetPos,
        bodies,
        postPositions,
        ignoreBodyId
      );
      const pathLen = camera.position.distanceTo(cand) + cand.distanceTo(targetPos);
      const penalty = (!leg1Clear ? 400 : 0) + (!leg2Clear ? 400 : 0);
      // Гистерезис > 15% против переключения стороны обхода между кадрами
      const hysteresisBonus = sideSign === lastBypassSideSign ? 0.85 : 1.0;
      return (pathLen + penalty) * hysteresisBonus;
    };

    const sA = scoreCandidate(_candA, 1);
    const sB = scoreCandidate(_candB, -1);
    const sUp = scoreCandidate(_candUp, 2);
    const sDown = scoreCandidate(_candDown, -2);

    let bestCand = _candA;
    let bestScore = sA;
    let bestSign = 1;
    if (sB < bestScore) {
      bestScore = sB;
      bestCand = _candB;
      bestSign = -1;
    }
    if (sUp < bestScore) {
      bestScore = sUp;
      bestCand = _candUp;
      bestSign = 2;
    }
    if (sDown < bestScore) {
      bestScore = sDown;
      bestCand = _candDown;
      bestSign = -2;
    }

    if (!Number.isFinite(bestScore) || bestScore >= 1e6) {
      // Граничный / вертикальный fallback: маршрут заблокирован -> выход в free
      return false;
    }

    lastBypassSideSign = bestSign;

    // Ограничение глубины K <= 3: при необходимости доп. сегмент обхода у центрального тела
    if (
      !segmentClearOfObstacles(
        camera.position,
        bestCand,
        bodies,
        postPositions,
        ignoreBodyId
      )
    ) {
      waypoints[0].copy(bestCand).addScaledVector(_worldUp, clearDist * 0.45);
      if (waypoints[0].length() > maxR) return false;
      waypoints[1].copy(bestCand);
      waypoints[2].copy(targetPos);
      waypointCount = 3;
    } else {
      waypoints[0].copy(bestCand);
      waypoints[1].copy(targetPos);
      waypointCount = 2;
    }
    waypointIndex = 0;
    return true;
  };

  return {
    camera,
    resetForSystem,

    capturePreStepState(sceneHandle) {
      const bodies = systemConfig.bodies;
      const count = Math.min(MAX_BODIES, bodies.length);
      for (let i = 0; i < count; i += 1) {
        const rig = sceneHandle.bodyRigs[bodies[i].id];
        if (rig) {
          prePositions[i].copy(rig.worldPosition);
          preQuats[i].copy(rig.worldTiltQuaternion);
          prePhases[i] = rig.orbitPhaseRad;
        } else {
          prePositions[i].set(0, 0, 0);
          preQuats[i].identity();
          prePhases[i] = 0;
        }
      }
      hasPreStepSnapshot = true;
    },

    handleKeyDown(e) {
      if (isMoveKeyCode(e.code)) {
        pressedCodes.add(e.code);
        if (flightMode !== 'free') {
          cancelAutoFlight();
          pendingFlightCancelNotice = true;
        }
      } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        pressedCodes.add(e.code);
      }
    },

    handleKeyUp(e) {
      pressedCodes.delete(e.code);
    },

    clearInputs() {
      pressedCodes.clear();
      mobileStickX = 0;
      mobileStickY = 0;
      mobileVertical = 0;
    },

    addLookDelta(deltaX, deltaY, isTouch = false) {
      const dx = clamp(deltaX, -180, 180);
      const dy = clamp(deltaY, -180, 180);
      const sensitivity = isTouch ? 0.0038 : 0.0022;
      lastLookIsTouch = isTouch;

      if (flightMode === 'lock-on') {
        lockTargetYaw -= dx * sensitivity;
        lockTargetPitch = clamp(
          lockTargetPitch + dy * sensitivity,
          -1.25,
          1.25
        );
        return;
      }

      targetYaw -= dx * sensitivity;
      targetPitch = clamp(
        targetPitch - dy * sensitivity,
        systemConfig.cameraDefaults.minPitchRad,
        systemConfig.cameraDefaults.maxPitchRad
      );

      if (flightMode !== 'free') {
        cancelAutoFlight();
        pendingFlightCancelNotice = true;
      }
    },

    setMobileStick(x, y) {
      mobileStickX = clamp(x, -1, 1);
      mobileStickY = clamp(y, -1, 1);
      if ((Math.abs(mobileStickX) > 0.04 || Math.abs(mobileStickY) > 0.04) && flightMode !== 'free') {
        cancelAutoFlight();
        pendingFlightCancelNotice = true;
      }
    },

    setMobileVertical(v) {
      mobileVertical = clamp(v, -1, 1);
      if (Math.abs(mobileVertical) > 0.01 && flightMode !== 'free') {
        cancelAutoFlight();
        pendingFlightCancelNotice = true;
      }
    },

    focusBody(bodyId) {
      flightMode = 'gliding';
      glideTargetBodyId = bodyId;
      glideNeedsApproachInit = true;
      sunReturnSettling = false;
      lockOnBodyId = null;
      waypointCount = 0;
      waypointIndex = 0;
      lastReplanTimeMs = 0;
      pendingFlightCancelNotice = false;
    },

    returnToSunOverview() {
      flightMode = 'sun-return';
      glideTargetBodyId = null;
      glideNeedsApproachInit = false;
      sunReturnSettling = true;
      lockOnBodyId = null;
      waypointCount = 0;
      waypointIndex = 0;
      lastReplanTimeMs = 0;
      pendingFlightCancelNotice = false;
    },

    setLockOn(enabled, bodyId = null) {
      if (!enabled || !bodyId) {
        if (flightMode === 'lock-on') {
          cancelAutoFlight();
          pendingFlightCancelNotice = true;
        } else {
          lockOnBodyId = null;
          lockNeedsInit = false;
        }
        return;
      }

      const spec = systemConfig.bodies.find((b) => b.id === bodyId);
      if (!spec) return;

      flightMode = 'lock-on';
      lockOnBodyId = bodyId;
      lockNeedsInit = true;
      glideTargetBodyId = null;
      sunReturnSettling = false;
      pendingFlightCancelNotice = false;
    },

    isLockOn() {
      return flightMode === 'lock-on' && lockOnBodyId !== null;
    },

    getLockOnBodyId() {
      return lockOnBodyId;
    },

    getFlightMode() {
      return flightMode;
    },

    update(dt, sceneHandle, speedPreset, onFlightModeChange, effectiveOrbitScale = 1) {
      if (pendingFlightCancelNotice) {
        pendingFlightCancelNotice = false;
        onFlightModeChange?.(flightMode);
      }

      const bodies = systemConfig.bodies;
      const camDef = systemConfig.cameraDefaults;

      // 1. Режим сопровождения цели (lock-on)
      if (flightMode === 'lock-on' && lockOnBodyId) {
        const spec = bodies.find((b) => b.id === lockOnBodyId);
        if (!spec) {
          cancelAutoFlight(onFlightModeChange);
          return;
        }
        sceneHandle.getBodyWorldPosition(lockOnBodyId, _bodyPos);

        if (lockNeedsInit) {
          lockNeedsInit = false;
          _glideOffset.subVectors(camera.position, _bodyPos);
          const curDist = _glideOffset.length();
          const minLockDist = spec.collisionRadius.softRadius * 1.15;
          const defaultFocusDist = spec.visualRadius * spec.focusDistanceFactor;
          lockDist = clamp(
            curDist > 1e-3 ? curDist : defaultFocusDist,
            minLockDist,
            Math.max(defaultFocusDist * 2.5, spec.visualRadius * 10)
          );
          if (curDist > 1e-3) {
            const horiz = Math.hypot(_glideOffset.x, _glideOffset.z);
            lockYaw = Math.atan2(_glideOffset.x, _glideOffset.z);
            lockPitch = clamp(Math.atan2(_glideOffset.y, Math.max(horiz, 1e-4)), -1.1, 1.1);
          } else {
            lockYaw = yaw + Math.PI;
            lockPitch = clamp(-pitch, -1.1, 1.1);
          }
          lockTargetYaw = lockYaw;
          lockTargetPitch = lockPitch;
        }

        const lambdaLook = lastLookIsTouch ? 42 : 30;
        const alphaLook = 1 - Math.exp(-lambdaLook * dt);
        lockYaw += shortestAngleDiff(lockYaw, lockTargetYaw) * alphaLook;
        lockPitch += (lockTargetPitch - lockPitch) * alphaLook;

        const cosP = Math.cos(lockPitch);
        _glideOffset.set(
          Math.sin(lockYaw) * cosP * lockDist,
          Math.sin(lockPitch) * lockDist,
          Math.cos(lockYaw) * cosP * lockDist
        );
        _glideTarget.copy(_bodyPos).add(_glideOffset);
        _moveDelta.subVectors(_glideTarget, camera.position);
        velocity.copy(_moveDelta).divideScalar(Math.max(1e-4, dt));
        executeRelativeSweptMove(_moveDelta, dt, sceneHandle);
        velocity.set(0, 0, 0);

        const targetOri = computeYawPitchToward(
          camera.position.x,
          camera.position.y,
          camera.position.z,
          _bodyPos.x,
          _bodyPos.y,
          _bodyPos.z,
          camDef.minPitchRad,
          camDef.maxPitchRad
        );
        const aimAlpha = 1 - Math.exp(-10.0 * dt);
        yaw += shortestAngleDiff(yaw, targetOri.yaw) * aimAlpha;
        pitch += (targetOri.pitch - pitch) * aimAlpha;
        targetYaw = yaw;
        targetPitch = pitch;
        applyOrientation();
        return;
      }

      // 2. Автоперелёт к телу (gliding) с планировщиком обходных waypoints
      if (flightMode === 'gliding' && glideTargetBodyId) {
        const spec = bodies.find((b) => b.id === glideTargetBodyId);
        if (!spec) {
          cancelAutoFlight(onFlightModeChange);
          return;
        }
        sceneHandle.getBodyWorldPosition(glideTargetBodyId, _bodyPos);

        // Обновим postPositions для планировщика препятствий
        for (let i = 0; i < Math.min(MAX_BODIES, bodies.length); i += 1) {
          sceneHandle.getBodyWorldPosition(bodies[i].id, postPositions[i]);
        }

        if (glideNeedsApproachInit) {
          glideNeedsApproachInit = false;
          glideApproachDir.subVectors(camera.position, _bodyPos);
          if (glideApproachDir.lengthSq() < 1e-4) {
            glideApproachDir.set(0.35, 0.28, 0.9);
          }
          glideApproachDir.normalize();

          if (spec.ringInnerMult !== undefined) {
            if (Math.abs(glideApproachDir.y) < 0.42) {
              glideApproachDir.y = glideApproachDir.y >= 0 ? 0.46 : -0.46;
              glideApproachDir.normalize();
            }
          } else if (Math.abs(glideApproachDir.y) < 0.16) {
            glideApproachDir.y = 0.2;
            glideApproachDir.normalize();
          }
        }

        const safeDistance = spec.visualRadius * spec.focusDistanceFactor;
        _glideOffset.copy(glideApproachDir).multiplyScalar(safeDistance);
        _glideTarget.copy(_bodyPos).add(_glideOffset);

        // Немедленное перепланирование при сближении с препятствием ближе 1.15 * R_avoid или по интервалу 130 мс при движущихся орбитах
        const nowMs = performance.now();
        let encroaching = false;
        for (let i = 0; i < Math.min(MAX_BODIES, bodies.length); i += 1) {
          const obs = bodies[i];
          if (obs.id === glideTargetBodyId) continue;
          const avoidR = obs.collisionRadius.hardRadius * 1.25;
          if (camera.position.distanceTo(postPositions[i]) < avoidR * 1.15) {
            encroaching = true;
            break;
          }
        }

        const shouldReplan =
          waypointCount === 0 ||
          encroaching ||
          (effectiveOrbitScale > 0 && nowMs - lastReplanTimeMs >= 130);

        if (shouldReplan) {
          lastReplanTimeMs = nowMs;
          const validRoute = rebuildWaypoints(_glideTarget, glideTargetBodyId);
          if (!validRoute) {
            cancelAutoFlight(onFlightModeChange);
            return;
          }
        } else if (waypointCount > 0) {
          // Обновляем конечную точку движущейся планеты
          waypoints[waypointCount - 1].copy(_glideTarget);
        }

        while (
          waypointIndex < waypointCount - 1 &&
          camera.position.distanceTo(waypoints[waypointIndex]) < 12
        ) {
          waypointIndex += 1;
        }
        const activeWp = waypoints[Math.min(waypointIndex, Math.max(0, waypointCount - 1))];

        _moveDelta.subVectors(activeWp, camera.position);
        const distLeft = camera.position.distanceTo(_glideTarget);
        const moveAlpha = 1 - Math.exp(-3.4 * dt);
        _moveDelta.multiplyScalar(moveAlpha);

        velocity.copy(_moveDelta).divideScalar(Math.max(1e-4, dt));
        executeRelativeSweptMove(_moveDelta, dt, sceneHandle);
        velocity.set(0, 0, 0);

        const targetOri = computeYawPitchToward(
          camera.position.x,
          camera.position.y,
          camera.position.z,
          _bodyPos.x,
          _bodyPos.y,
          _bodyPos.z,
          camDef.minPitchRad,
          camDef.maxPitchRad
        );
        const lookAlpha = 1 - Math.exp(-5.0 * dt);
        yaw += shortestAngleDiff(yaw, targetOri.yaw) * lookAlpha;
        pitch += (targetOri.pitch - pitch) * lookAlpha;
        targetYaw = yaw;
        targetPitch = pitch;
        applyOrientation();

        const yawErr = Math.abs(shortestAngleDiff(yaw, targetOri.yaw));
        const pitchErr = Math.abs(targetOri.pitch - pitch);
        if (
          distLeft < Math.max(0.35, spec.visualRadius * 0.14) &&
          yawErr < 0.025 &&
          pitchErr < 0.025
        ) {
          flightMode = 'free';
          glideTargetBodyId = null;
          waypointCount = 0;
          waypointIndex = 0;
          onFlightModeChange?.('free');
        }
        return;
      }

      // 3. Возврат к обзорной точке звезды (sun-return) с обходом препятствий
      if (flightMode === 'sun-return' && sunReturnSettling) {
        for (let i = 0; i < Math.min(MAX_BODIES, bodies.length); i += 1) {
          sceneHandle.getBodyWorldPosition(bodies[i].id, postPositions[i]);
        }

        _glideTarget.set(
          camDef.startPosition[0],
          camDef.startPosition[1],
          camDef.startPosition[2]
        );

        const nowMs = performance.now();
        if (
          waypointCount === 0 ||
          (effectiveOrbitScale > 0 && nowMs - lastReplanTimeMs >= 130)
        ) {
          lastReplanTimeMs = nowMs;
          const validRoute = rebuildWaypoints(_glideTarget, null);
          if (!validRoute) {
            cancelAutoFlight(onFlightModeChange);
            return;
          }
        }

        while (
          waypointIndex < waypointCount - 1 &&
          camera.position.distanceTo(waypoints[waypointIndex]) < 12
        ) {
          waypointIndex += 1;
        }
        const activeWp = waypoints[Math.min(waypointIndex, Math.max(0, waypointCount - 1))];

        _moveDelta.subVectors(activeWp, camera.position);
        const distLeft = camera.position.distanceTo(_glideTarget);
        const moveAlpha = 1 - Math.exp(-3.6 * dt);
        _moveDelta.multiplyScalar(moveAlpha);

        velocity.copy(_moveDelta).divideScalar(Math.max(1e-4, dt));
        executeRelativeSweptMove(_moveDelta, dt, sceneHandle);
        velocity.set(0, 0, 0);

        const startOri = computeYawPitchToward(
          camDef.startPosition[0],
          camDef.startPosition[1],
          camDef.startPosition[2],
          camDef.startTarget[0],
          camDef.startTarget[1],
          camDef.startTarget[2],
          camDef.minPitchRad,
          camDef.maxPitchRad
        );

        const lookAlpha = 1 - Math.exp(-5.2 * dt);
        yaw += shortestAngleDiff(yaw, startOri.yaw) * lookAlpha;
        pitch += (startOri.pitch - pitch) * lookAlpha;
        targetYaw = yaw;
        targetPitch = pitch;
        applyOrientation();

        const yawErr = Math.abs(shortestAngleDiff(yaw, startOri.yaw));
        const pitchErr = Math.abs(startOri.pitch - pitch);
        if (distLeft < 0.8 && yawErr < 0.02 && pitchErr < 0.02) {
          camera.position.copy(_glideTarget);
          yaw = startOri.yaw;
          pitch = startOri.pitch;
          targetYaw = yaw;
          targetPitch = pitch;
          applyOrientation();
          flightMode = 'free';
          sunReturnSettling = false;
          waypointCount = 0;
          waypointIndex = 0;
          onFlightModeChange?.('free');
        }
        return;
      }

      // 4. Свободный полёт: dt-независимое сглаживание обзора (Look Smoothing)
      const lambdaLook = lastLookIsTouch ? 42 : 30;
      const alphaLook = 1 - Math.exp(-lambdaLook * dt);
      yaw += shortestAngleDiff(yaw, targetYaw) * alphaLook;
      pitch += (targetPitch - pitch) * alphaLook;
      applyOrientation();

      camera.getWorldDirection(_forward);
      _right.crossVectors(_forward, _worldUp);
      if (_right.lengthSq() > 1e-6) {
        _right.normalize();
      } else {
        _right.set(Math.cos(yaw), 0, -Math.sin(yaw)).normalize();
      }

      const fwdAxis =
        (pressedCodes.has('KeyW') || pressedCodes.has('ArrowUp') ? 1 : 0) -
        (pressedCodes.has('KeyS') || pressedCodes.has('ArrowDown') ? 1 : 0) +
        mobileStickY;
      const strafeAxis =
        (pressedCodes.has('KeyD') || pressedCodes.has('ArrowRight') ? 1 : 0) -
        (pressedCodes.has('KeyA') || pressedCodes.has('ArrowLeft') ? 1 : 0) +
        mobileStickX;
      const upAxis =
        (pressedCodes.has('Space') ? 1 : 0) -
        (pressedCodes.has('KeyC') ||
        pressedCodes.has('ControlLeft') ||
        pressedCodes.has('ControlRight')
          ? 1
          : 0) +
        mobileVertical;

      _wishDir.set(0, 0, 0);
      _wishDir.addScaledVector(_forward, clamp(fwdAxis, -1, 1));
      _wishDir.addScaledVector(_right, clamp(strafeAxis, -1, 1));
      _wishDir.addScaledVector(_worldUp, clamp(upAxis, -1, 1));

      const hasInput = _wishDir.lengthSq() > 1e-4;
      const presetObj =
        systemConfig.speedPresets.find((p) => p.id === speedPreset) ??
        systemConfig.speedPresets[1] ??
        systemConfig.speedPresets[0];
      const baseSpeed = presetObj ? presetObj.speedUnitsPerSec : 40;
      const boost =
        pressedCodes.has('ShiftLeft') || pressedCodes.has('ShiftRight')
          ? SHIFT_BOOST_MULTIPLIER
          : 1.0;

      if (hasInput) {
        _wishDir.normalize().multiplyScalar(baseSpeed * boost);
        const accelAlpha = 1 - Math.exp(-8.5 * dt);
        velocity.lerp(_wishDir, accelAlpha);
      } else {
        velocity.multiplyScalar(Math.exp(-5.4 * dt));
        if (velocity.lengthSq() < 1e-4) {
          velocity.set(0, 0, 0);
        }
      }

      _moveDelta.copy(velocity).multiplyScalar(dt);
      executeRelativeSweptMove(_moveDelta, dt, sceneHandle);
    },

    fillMinimapSnapshot(out, activeSys = systemConfig) {
      camera.getWorldDirection(_lookDir);
      const dx = _lookDir.x;
      const dz = _lookDir.z;
      const horizLen = Math.hypot(dx, dz);
      const camDist = camera.position.length();

      out.camX = camera.position.x;
      out.camZ = camera.position.z;
      out.dirX = dx;
      out.dirZ = dz;
      out.horizLen = horizLen;
      out.fallbackYaw = yaw;
      out.speedUnitsPerSec = velocity.length();
      out.starDistanceUnits = camDist;
      out.inBoundaryWarning = camDist >= activeSys.boundaryConfig.warningRadius;
      out.atBoundaryLimit = camDist >= activeSys.boundaryConfig.maxRadius - 1.5;
    },

    getLastSubstepPlan() {
      return lastSubstepPlan;
    },
  };
}
