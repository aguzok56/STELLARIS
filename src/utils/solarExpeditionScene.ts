import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type {
  ExpeditionBodyRig,
  ExpeditionBodySpec,
  ExpeditionSceneHandle,
  OrbitalTimeScale,
  QualityTier,
  StarSystemConfig,
} from './expeditionTypes';
import type { PlanetTextureBundle } from './planetTextures';
import { SOLAR_SYSTEM_CONFIG } from './solarExpeditionConfig';

export type SolarExpeditionSceneHandle = ExpeditionSceneHandle;

const ATMOSPHERE_VERTEX_SHADER = `
  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;
  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const ATMOSPHERE_FRAGMENT_SHADER = `
  uniform vec3 uColor;
  uniform float uIntensity;
  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;
  void main() {
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    float fresnel = pow(clamp(1.0 - max(dot(-vNormalWorld, viewDir), 0.0), 0.0, 1.0), 2.8);
    // Центральная звезда в (0,0,0), поэтому направление на звезду = normalize(-vWorldPos)
    vec3 sunDir = normalize(-vWorldPos);
    float dayFactor = smoothstep(-0.35, 0.55, dot(vNormalWorld, sunDir));
    float alpha = fresnel * uIntensity * mix(0.18, 1.0, dayFactor);
    gl_FragColor = vec4(uColor, clamp(alpha, 0.0, 0.72));
  }
`;

const CORONA_FRAGMENT_SHADER = `
  uniform vec3 uColor;
  uniform float uIntensity;
  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;
  void main() {
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    float rim = clamp(dot(-vNormalWorld, viewDir), 0.0, 1.0);
    float glow = pow(rim, 2.2) * uIntensity;
    gl_FragColor = vec4(uColor, clamp(glow, 0.0, 0.78));
  }
`;

const BOUNDARY_VERTEX_SHADER = `
  varying vec3 vWorldPos;
  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const BOUNDARY_FRAGMENT_SHADER = `
  uniform float uCamRadius;
  uniform float uTime;
  uniform float uFadeStart;
  uniform float uFadeFull;
  uniform vec3 uCoolColor;
  uniform vec3 uWarmColor;
  varying vec3 vWorldPos;
  void main() {
    float zoneVisibility = smoothstep(uFadeStart, uFadeFull, uCamRadius);
    if (zoneVisibility <= 0.002) discard;
    vec3 dir = normalize(vWorldPos);
    float wave = 0.5 + 0.5 * sin(dir.x * 7.0 + dir.y * 5.0 + uTime * 0.25)
                     * cos(dir.z * 6.0 - dir.y * 4.0 - uTime * 0.18);
    vec3 col = mix(uCoolColor, uWarmColor, wave * 0.42);
    float alpha = zoneVisibility * (0.06 + wave * 0.09);
    gl_FragColor = vec4(col, alpha);
  }
`;

/**
 * Решает уравнение Кеплера M = E - e * sin(E) (для малых и умеренных e)
 * и возвращает истинную аномалию nu и нормированный радиус r/a = 1 - e * cos(E).
 */
export function solveKeplerAnomaly(
  meanAnomalyRad: number,
  eccentricity: number
): { eccentricAnomaly: number; trueAnomaly: number; radiusScale: number } {
  if (eccentricity <= 1e-6) {
    return {
      eccentricAnomaly: meanAnomalyRad,
      trueAnomaly: meanAnomalyRad,
      radiusScale: 1,
    };
  }
  const e = Math.min(0.95, Math.max(0, eccentricity));
  let E = meanAnomalyRad + e * Math.sin(meanAnomalyRad);
  for (let iter = 0; iter < 4; iter += 1) {
    const f = E - e * Math.sin(E) - meanAnomalyRad;
    const fp = 1 - e * Math.cos(E);
    E -= f / Math.max(1e-6, fp);
  }
  const sinHalf = Math.sin(E * 0.5);
  const cosHalf = Math.cos(E * 0.5);
  const trueAnomaly =
    2 * Math.atan2(Math.sqrt(1 + e) * sinHalf, Math.sqrt(1 - e) * cosHalf);
  const radiusScale = 1 - e * Math.cos(E);
  return { eccentricAnomaly: E, trueAnomaly, radiusScale };
}

function createStarDome(radius: number, count: number): {
  points: THREE.Points;
  geometry: THREE.BufferGeometry;
  material: THREE.PointsMaterial;
} {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const palette = [
    new THREE.Color('#E8F3FF'),
    new THREE.Color('#B5DFFF'),
    new THREE.Color('#FFF5DE'),
    new THREE.Color('#F5C76A'),
    new THREE.Color('#DCE6F5'),
  ];

  let seed = 133791;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < count; i += 1) {
    const u = rand() * 2 - 1;
    const phi = rand() * Math.PI * 2;
    const rHoriz = Math.sqrt(Math.max(0, 1 - u * u));
    const r = radius * (0.92 + rand() * 0.16);
    positions[i * 3] = r * rHoriz * Math.cos(phi);
    positions[i * 3 + 1] = r * u;
    positions[i * 3 + 2] = r * rHoriz * Math.sin(phi);

    const col = palette[Math.floor(rand() * palette.length)];
    const brightness = 0.55 + rand() * 0.45;
    colors[i * 3] = col.r * brightness;
    colors[i * 3 + 1] = col.g * brightness;
    colors[i * 3 + 2] = col.b * brightness;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const material = new THREE.PointsMaterial({
    size: 4.8,
    sizeAttenuation: false,
    vertexColors: true,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });

  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  return { points, geometry, material };
}

function createDeformedAsteroidGeometry(): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1, 1);
  const posAttr = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < posAttr.count; i += 1) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);
    const ripple =
      0.86 +
      0.16 * Math.sin(x * 3.7 + y * 2.3) +
      0.12 * Math.cos(z * 4.1 - x * 1.9);
    posAttr.setXYZ(i, x * ripple, y * ripple * 0.82, z * ripple);
  }
  geo.computeVertexNormals();
  return geo;
}

function applyOrbitPositionAndRotation(
  rig: ExpeditionBodyRig,
  spec: ExpeditionBodySpec,
  dt: number,
  dtOrbit: number,
  reducedMotion: boolean
): void {
  const rotModel = spec.rotationModel;

  if (spec.orbitRadius > 0) {
    if (rotModel.kind === 'synchronous-1to1-hypothesis') {
      // Синхронная модель A/B: meanAnomaly изменяется строго от dtOrbit (замирает при паузе орбит)
      rig.meanAnomalyRad += rotModel.meanMotionRadPerSec * dtOrbit;
      const kepler = solveKeplerAnomaly(rig.meanAnomalyRad, rotModel.eccentricity);
      const thetaTrue = kepler.trueAnomaly + rotModel.periapsisLongRad;
      const r = spec.orbitRadius * kepler.radiusScale;
      rig.orbitPhaseRad = thetaTrue;
      rig.orbitAnchorGroup.position.set(
        Math.cos(thetaTrue) * r,
        0,
        Math.sin(thetaTrue) * r
      );

      // Знак вращения в CW-орбитальном базисе Three.js:
      // локальная ось +X (меридиан текстуры u=0.5) смотрит на звезду при phi = PI - theta + texOffset
      const phaseAngle =
        rotModel.model === 'A'
          ? rig.meanAnomalyRad + rotModel.periapsisLongRad
          : thetaTrue;
      rig.spinGroup.rotation.y = Math.PI - phaseAngle + rotModel.texOffsetRad;
    } else {
      const ecc = spec.orbitEccentricity ?? 0;
      const peri = spec.orbitPeriapsisRad ?? 0;
      if (ecc > 1e-6) {
        rig.meanAnomalyRad += spec.orbitSpeedRadPerSec * dtOrbit;
        const kepler = solveKeplerAnomaly(rig.meanAnomalyRad, ecc);
        const thetaTrue = kepler.trueAnomaly + peri;
        const r = spec.orbitRadius * kepler.radiusScale;
        rig.orbitPhaseRad = thetaTrue;
        rig.orbitAnchorGroup.position.set(
          Math.cos(thetaTrue) * r,
          0,
          Math.sin(thetaTrue) * r
        );
      } else {
        rig.orbitPhaseRad =
          (rig.orbitPhaseRad + spec.orbitSpeedRadPerSec * dtOrbit) % (Math.PI * 2);
        rig.orbitAnchorGroup.position.set(
          Math.cos(rig.orbitPhaseRad) * spec.orbitRadius,
          0,
          Math.sin(rig.orbitPhaseRad) * spec.orbitRadius
        );
      }

      if (!reducedMotion) {
        rig.spinGroup.rotation.y += rotModel.axialSpeedRadPerSec * dt;
        if (rig.cloudMesh) {
          rig.cloudMesh.rotation.y += rotModel.axialSpeedRadPerSec * 0.35 * dt;
        }
      }
    }
  } else if (!reducedMotion && rotModel.kind === 'measured-axial') {
    rig.spinGroup.rotation.y += rotModel.axialSpeedRadPerSec * dt;
  }
}

export function createExpeditionScene(
  renderer: THREE.WebGLRenderer,
  tier: QualityTier,
  systemConfig: StarSystemConfig
): ExpeditionSceneHandle {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#040711');

  const { starVisual, boundaryConfig, beltConfig } = systemConfig;

  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envTarget = pmrem.fromScene(roomEnv, 0.04);
  scene.environment = envTarget.texture;
  scene.environmentIntensity = starVisual.envIntensity;
  roomEnv.dispose();
  pmrem.dispose();

  // Освещение центральной звезды (decay = 0 для читаемого терминатора) + мягкий фон
  const sunLight = new THREE.PointLight(
    starVisual.pointLightColor,
    starVisual.pointLightIntensity,
    0,
    0
  );
  sunLight.position.set(0, 0, 0);
  scene.add(sunLight);

  const hemiLight = new THREE.HemisphereLight(
    starVisual.hemiSkyColor,
    starVisual.hemiGroundColor,
    starVisual.hemiIntensity
  );
  scene.add(hemiLight);

  const disposables: { dispose: () => void }[] = [envTarget];
  const sphereSegs = tier === 'low' ? 32 : tier === 'medium' ? 44 : 56;
  const sharedUnitSphere = new THREE.SphereGeometry(
    1,
    sphereSegs,
    Math.round(sphereSegs * 0.72)
  );
  const sharedAtmoSphere = new THREE.SphereGeometry(1.075, 36, 26);
  const sharedCloudSphere = new THREE.SphereGeometry(
    1.018,
    sphereSegs,
    Math.round(sphereSegs * 0.72)
  );
  const sharedHitMaterial = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
    colorWrite: false,
  });
  disposables.push(
    sharedUnitSphere,
    sharedAtmoSphere,
    sharedCloudSphere,
    sharedHitMaterial
  );

  // Звёздный купол
  const starCount = tier === 'low' ? 1600 : tier === 'medium' ? 2200 : 2800;
  const starDome = createStarDome(boundaryConfig.starDomeRadius, starCount);
  scene.add(starDome.points);
  disposables.push(starDome.geometry, starDome.material);

  // Визуал внешней границы системы
  const coolArr = boundaryConfig.coolColor ?? [0.32, 0.74, 0.96];
  const warmArr = boundaryConfig.warmColor ?? [0.95, 0.78, 0.44];
  const boundaryGeo = new THREE.SphereGeometry(boundaryConfig.visualShellRadius, 48, 32);
  const boundaryMat = new THREE.ShaderMaterial({
    vertexShader: BOUNDARY_VERTEX_SHADER,
    fragmentShader: BOUNDARY_FRAGMENT_SHADER,
    uniforms: {
      uCamRadius: { value: 240 },
      uTime: { value: 0 },
      uFadeStart: { value: Math.max(10, boundaryConfig.warningRadius - 70) },
      uFadeFull: { value: Math.max(boundaryConfig.warningRadius, boundaryConfig.returnStartRadius + 5) },
      uCoolColor: { value: new THREE.Vector3(coolArr[0], coolArr[1], coolArr[2]) },
      uWarmColor: { value: new THREE.Vector3(warmArr[0], warmArr[1], warmArr[2]) },
    },
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const boundaryMesh = new THREE.Mesh(boundaryGeo, boundaryMat);
  boundaryMesh.frustumCulled = false;
  scene.add(boundaryMesh);
  disposables.push(boundaryGeo, boundaryMat);

  // Сборка небесных тел системы
  const bodyRigs: Record<string, ExpeditionBodyRig> = {};
  const orbitLines: THREE.LineLoop[] = [];
  const hitMeshes: THREE.Object3D[] = [];
  let selectedBodyId: string = systemConfig.primaryStarId;
  let hoveredBodyId: string | null = null;

  for (let idx = 0; idx < systemConfig.bodies.length; idx += 1) {
    const spec = systemConfig.bodies[idx];
    const orbitTiltGroup = new THREE.Group();
    const tiltRad = THREE.MathUtils.degToRad(spec.orbitTiltDeg);
    orbitTiltGroup.rotation.x = Math.sin(spec.orbitNodeRad) * tiltRad;
    orbitTiltGroup.rotation.z = Math.cos(spec.orbitNodeRad) * tiltRad;
    scene.add(orbitTiltGroup);

    const orbitAnchorGroup = new THREE.Group();
    orbitTiltGroup.add(orbitAnchorGroup);

    const tiltGroup = new THREE.Group();
    tiltGroup.rotation.z = THREE.MathUtils.degToRad(spec.visualAxialTiltDeg);
    orbitAnchorGroup.add(tiltGroup);

    const spinGroup = new THREE.Group();
    tiltGroup.add(spinGroup);

    let planetMaterial: THREE.MeshStandardMaterial | THREE.MeshBasicMaterial;
    if (spec.isStar) {
      planetMaterial = new THREE.MeshBasicMaterial({
        color: new THREE.Color(starVisual.surfaceTint),
      });
    } else {
      planetMaterial = new THREE.MeshStandardMaterial({
        color: new THREE.Color(spec.color),
        roughness: 0.8,
        metalness: 0.04,
        envMapIntensity: 0.35,
      });
    }
    disposables.push(planetMaterial);

    const planetMesh = new THREE.Mesh(sharedUnitSphere, planetMaterial);
    planetMesh.scale.setScalar(spec.visualRadius);
    spinGroup.add(planetMesh);

    // Невидимая сфера для надёжного raycasting-прицеливания по мелким/далёким планетам
    const hitMesh = new THREE.Mesh(sharedUnitSphere, sharedHitMaterial);
    const hitScale = Math.max(
      spec.visualRadius * 1.38,
      spec.collisionRadius.hardRadius * 0.95
    );
    hitMesh.scale.setScalar(hitScale);
    hitMesh.userData.bodyId = spec.id;
    orbitAnchorGroup.add(hitMesh);
    hitMeshes.push(hitMesh);

    const initMeanAnomaly =
      spec.rotationModel.kind === 'synchronous-1to1-hypothesis'
        ? spec.rotationModel.meanAnomaly0Rad
        : spec.initialAngleRad;

    const rig: ExpeditionBodyRig = {
      id: spec.id,
      spec,
      orbitTiltGroup,
      orbitAnchorGroup,
      tiltGroup,
      spinGroup,
      planetMesh,
      hitMesh,
      planetMaterial,
      orbitPhaseRad: spec.initialAngleRad,
      meanAnomalyRad: initMeanAnomaly,
      worldPosition: new THREE.Vector3(),
      worldTiltQuaternion: new THREE.Quaternion(),
    };

    // Корональные слои для звезды
    if (spec.isStar) {
      const innerCoronaGeo = new THREE.SphereGeometry(spec.visualRadius * 1.16, 40, 28);
      const innerCoronaMat = new THREE.ShaderMaterial({
        vertexShader: ATMOSPHERE_VERTEX_SHADER,
        fragmentShader: CORONA_FRAGMENT_SHADER,
        uniforms: {
          uColor: { value: new THREE.Color(starVisual.innerCoronaColor) },
          uIntensity: { value: starVisual.innerCoronaIntensity },
        },
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const outerCoronaGeo = new THREE.SphereGeometry(spec.visualRadius * 1.45, 36, 26);
      const outerCoronaMat = new THREE.ShaderMaterial({
        vertexShader: ATMOSPHERE_VERTEX_SHADER,
        fragmentShader: CORONA_FRAGMENT_SHADER,
        uniforms: {
          uColor: { value: new THREE.Color(starVisual.outerCoronaColor) },
          uIntensity: { value: starVisual.outerCoronaIntensity },
        },
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      orbitAnchorGroup.add(new THREE.Mesh(innerCoronaGeo, innerCoronaMat));
      orbitAnchorGroup.add(new THREE.Mesh(outerCoronaGeo, outerCoronaMat));
      disposables.push(innerCoronaGeo, innerCoronaMat, outerCoronaGeo, outerCoronaMat);
    }

    // Облачный слой
    if (spec.hasClouds) {
      const cloudMaterial = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: spec.cloudOpacity ?? 0.9,
        roughness: 0.92,
        metalness: 0,
        depthWrite: false,
      });
      const cloudMesh = new THREE.Mesh(sharedCloudSphere, cloudMaterial);
      cloudMesh.scale.setScalar(spec.visualRadius);
      cloudMesh.visible = false;
      spinGroup.add(cloudMesh);
      rig.cloudMesh = cloudMesh;
      rig.cloudMaterial = cloudMaterial;
      disposables.push(cloudMaterial);
    }

    // Атмосферная френель-оболочка
    if (!spec.isStar && spec.atmosphereColor) {
      const atmoMat = new THREE.ShaderMaterial({
        vertexShader: ATMOSPHERE_VERTEX_SHADER,
        fragmentShader: ATMOSPHERE_FRAGMENT_SHADER,
        uniforms: {
          uColor: { value: new THREE.Color(spec.atmosphereColor) },
          uIntensity: { value: spec.atmosphereIntensity ?? 0.58 },
        },
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const atmoMesh = new THREE.Mesh(sharedAtmoSphere, atmoMat);
      atmoMesh.scale.setScalar(spec.visualRadius);
      orbitAnchorGroup.add(atmoMesh);
      rig.atmosphereMaterial = atmoMat;
      disposables.push(atmoMat);
    }

    // Кольца планеты
    if (
      spec.ringInnerMult !== undefined &&
      spec.ringOuterMult !== undefined
    ) {
      const ringSegs = spec.id === 'saturn' ? 96 : 84;
      const ringGeo = new THREE.RingGeometry(
        spec.visualRadius * spec.ringInnerMult,
        spec.visualRadius * spec.ringOuterMult,
        ringSegs
      );
      const ringMaterial = new THREE.MeshStandardMaterial({
        color: new THREE.Color(spec.ringColor ?? '#E8D09E'),
        transparent: true,
        opacity: spec.ringOpacity ?? 0.8,
        side: THREE.DoubleSide,
        roughness: 0.82,
        metalness: 0.02,
        depthWrite: false,
      });
      const ringMesh = new THREE.Mesh(ringGeo, ringMaterial);
      ringMesh.rotation.x = -Math.PI / 2;
      tiltGroup.add(ringMesh);
      rig.ringMesh = ringMesh;
      rig.ringMaterial = ringMaterial;
      disposables.push(ringGeo, ringMaterial);
    }

    // Орбитальная направляющая (учитывает эксцентриситет при наличии)
    if (!spec.isStar && spec.orbitRadius > 0) {
      const pts: THREE.Vector3[] = [];
      const segments = 160;
      const ecc = spec.orbitEccentricity ?? 0;
      const peri =
        spec.rotationModel.kind === 'synchronous-1to1-hypothesis'
          ? spec.rotationModel.periapsisLongRad
          : spec.orbitPeriapsisRad ?? 0;
      for (let i = 0; i < segments; i += 1) {
        const nu = (i / segments) * Math.PI * 2;
        const rOrbit =
          ecc > 1e-6
            ? (spec.orbitRadius * (1 - ecc * ecc)) / (1 + ecc * Math.cos(nu))
            : spec.orbitRadius;
        const a = nu + peri;
        pts.push(new THREE.Vector3(Math.cos(a) * rOrbit, 0, Math.sin(a) * rOrbit));
      }
      const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
      const lineMat = new THREE.LineBasicMaterial({
        color: 0x3b5377,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      });
      const lineLoop = new THREE.LineLoop(lineGeo, lineMat);
      orbitTiltGroup.add(lineLoop);
      rig.orbitLine = lineLoop;
      rig.orbitLineMaterial = lineMat;
      orbitLines.push(lineLoop);
      disposables.push(lineGeo, lineMat);
    }

    bodyRigs[spec.id] = rig;
  }

  // Опциональный пояс астероидов/Койпера
  let beltGroup: THREE.Group | null = null;
  if (beltConfig) {
    beltGroup = new THREE.Group();
    scene.add(beltGroup);

    const asteroidGeo = createDeformedAsteroidGeometry();
    const asteroidMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.88,
      metalness: 0.08,
      envMapIntensity: 0.25,
    });
    const asteroidCount = beltConfig.instanceCountByTier[tier];
    const asteroidMesh = new THREE.InstancedMesh(
      asteroidGeo,
      asteroidMat,
      asteroidCount
    );
    asteroidMesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);

    const dummy = new THREE.Object3D();
    const tempCol = new THREE.Color();
    const beltColors = beltConfig.colors;
    let kSeed = 90421;
    const kRand = () => {
      kSeed = (kSeed * 1664525 + 1013904223) >>> 0;
      return kSeed / 4294967296;
    };

    for (let i = 0; i < asteroidCount; i += 1) {
      const radialT = Math.pow(kRand(), 0.9);
      const radius =
        beltConfig.innerRadius +
        radialT * (beltConfig.outerRadius - beltConfig.innerRadius);
      const angle = kRand() * Math.PI * 2;
      const bellY = (kRand() + kRand() - 1) * beltConfig.halfThickness;

      dummy.position.set(Math.cos(angle) * radius, bellY, Math.sin(angle) * radius);
      dummy.rotation.set(kRand() * Math.PI, kRand() * Math.PI, kRand() * Math.PI);
      const s = 0.22 + Math.pow(kRand(), 2.2) * 1.35;
      dummy.scale.set(
        s * (0.8 + kRand() * 0.5),
        s * (0.7 + kRand() * 0.45),
        s * (0.8 + kRand() * 0.5)
      );
      dummy.updateMatrix();
      asteroidMesh.setMatrixAt(i, dummy.matrix);

      tempCol.setHex(beltColors[Math.floor(kRand() * beltColors.length)]);
      asteroidMesh.setColorAt(i, tempCol);
    }
    asteroidMesh.instanceMatrix.needsUpdate = true;
    if (asteroidMesh.instanceColor) {
      asteroidMesh.instanceColor.needsUpdate = true;
    }
    asteroidMesh.computeBoundingSphere();
    beltGroup.add(asteroidMesh);
    disposables.push(asteroidGeo, asteroidMat, asteroidMesh);

    if (beltConfig.dwarfPlanetoids.length > 0) {
      const dwarfGeo = new THREE.SphereGeometry(1, 20, 14);
      disposables.push(dwarfGeo);
      beltConfig.dwarfPlanetoids.forEach((dwarf) => {
        const dMat = new THREE.MeshStandardMaterial({
          color: dwarf.color,
          roughness: 0.78,
          metalness: 0.05,
          envMapIntensity: 0.3,
        });
        const dMesh = new THREE.Mesh(dwarfGeo, dMat);
        dMesh.scale.setScalar(dwarf.radius);
        dMesh.position.set(
          Math.cos(dwarf.angleRad) * dwarf.orbitRadius,
          Math.sin(dwarf.tiltRad) * dwarf.orbitRadius * 0.32,
          Math.sin(dwarf.angleRad) * dwarf.orbitRadius
        );
        beltGroup?.add(dMesh);
        disposables.push(dMat);
      });
    }
  }

  const refreshOrbitHighlights = () => {
    for (const key of Object.keys(bodyRigs)) {
      const rig = bodyRigs[key];
      if (!rig.orbitLineMaterial) continue;
      if (rig.id === selectedBodyId) {
        rig.orbitLineMaterial.color.setHex(0x65c7ff);
        rig.orbitLineMaterial.opacity = 0.65;
      } else if (hoveredBodyId && rig.id === hoveredBodyId) {
        rig.orbitLineMaterial.color.setHex(0x55e6d0);
        rig.orbitLineMaterial.opacity = 0.5;
      } else {
        rig.orbitLineMaterial.color.setHex(0x3b5377);
        rig.orbitLineMaterial.opacity = 0.28;
      }
    }
  };
  refreshOrbitHighlights();

  // Первичная расстановка матриц и мировых координат
  const syncBodyTransforms = () => {
    scene.updateMatrixWorld(true);
    for (const key of Object.keys(bodyRigs)) {
      const rig = bodyRigs[key];
      applyOrbitPositionAndRotation(rig, rig.spec, 0, 0, true);
      rig.orbitAnchorGroup.updateWorldMatrix(true, false);
      rig.orbitAnchorGroup.getWorldPosition(rig.worldPosition);
      rig.tiltGroup.updateWorldMatrix(true, false);
      rig.tiltGroup.getWorldQuaternion(rig.worldTiltQuaternion);
    }
  };
  syncBodyTransforms();

  let elapsedShaderTime = 0;

  return {
    systemId: systemConfig.id,
    config: systemConfig,
    scene,
    bodyRigs,
    hitMeshes,

    update(dt, orbitsPaused, orbitalTimeScale, reducedMotion, cameraPos) {
      elapsedShaderTime += dt;
      boundaryMat.uniforms.uCamRadius.value = cameraPos.length();
      boundaryMat.uniforms.uTime.value = elapsedShaderTime;

      const effectiveOrbitScale = orbitsPaused ? 0 : orbitalTimeScale;
      const dtOrbit = reducedMotion ? 0 : dt * effectiveOrbitScale;

      if (!reducedMotion) {
        for (const key of Object.keys(bodyRigs)) {
          const rig = bodyRigs[key];
          applyOrbitPositionAndRotation(rig, rig.spec, dt, dtOrbit, reducedMotion);
          rig.orbitAnchorGroup.updateWorldMatrix(true, false);
          rig.orbitAnchorGroup.getWorldPosition(rig.worldPosition);
          rig.tiltGroup.updateWorldMatrix(true, false);
          rig.tiltGroup.getWorldQuaternion(rig.worldTiltQuaternion);
        }

        if (beltGroup && beltConfig && dtOrbit > 0) {
          beltGroup.rotation.y =
            (beltGroup.rotation.y + beltConfig.rotationSpeedRadPerSec * dtOrbit) %
            (Math.PI * 2);
        }
      }
    },

    applyTextureBundle(bodyId, bundle: PlanetTextureBundle) {
      const rig = bodyRigs[bodyId];
      if (!rig) return;

      if (rig.spec.isStar) {
        const mat = rig.planetMaterial as THREE.MeshBasicMaterial;
        mat.map = bundle.surfaceMap;
        mat.color.set(
          rig.spec.id === 'sun' ? '#FFF6DC' : systemConfig.starVisual.surfaceTint
        );
        mat.needsUpdate = true;
        return;
      }

      const mat = rig.planetMaterial as THREE.MeshStandardMaterial;
      mat.map = bundle.surfaceMap;
      mat.color.setHex(0xffffff);
      if (bundle.bumpMap) {
        mat.bumpMap = bundle.bumpMap;
        mat.bumpScale = rig.spec.bumpScale ?? 0.032;
      }
      if (bundle.roughnessMap) {
        mat.roughnessMap = bundle.roughnessMap;
      }
      if (bundle.emissiveMap) {
        mat.emissiveMap = bundle.emissiveMap;
        mat.emissive = new THREE.Color(0xffffff);
        mat.emissiveIntensity = rig.spec.emissiveIntensity ?? 1.0;
      }
      mat.needsUpdate = true;

      if (rig.cloudMesh && rig.cloudMaterial && bundle.cloudMap) {
        rig.cloudMaterial.map = bundle.cloudMap;
        rig.cloudMaterial.needsUpdate = true;
        rig.cloudMesh.visible = true;
      }

      if (rig.ringMaterial && bundle.ringMap) {
        rig.ringMaterial.map = bundle.ringMap;
        rig.ringMaterial.color.setHex(0xffffff);
        rig.ringMaterial.needsUpdate = true;
      }
    },

    setOrbitsVisible(visible) {
      for (let i = 0; i < orbitLines.length; i += 1) {
        orbitLines[i].visible = visible;
      }
    },

    setSelectedBody(bodyId) {
      if (selectedBodyId === bodyId) return;
      selectedBodyId = bodyId;
      refreshOrbitHighlights();
    },

    setHoveredBody(bodyId) {
      if (hoveredBodyId === bodyId) return;
      hoveredBodyId = bodyId;
      refreshOrbitHighlights();
    },

    getBodyWorldPosition(bodyId, out) {
      const rig = bodyRigs[bodyId];
      if (rig) {
        out.copy(rig.worldPosition);
      } else {
        out.set(0, 0, 0);
      }
      return out;
    },

    getBodyTiltQuaternion(bodyId, out) {
      const rig = bodyRigs[bodyId];
      if (rig) {
        out.copy(rig.worldTiltQuaternion);
      } else {
        out.identity();
      }
      return out;
    },

    dispose() {
      // Освобождаем ТОЛЬКО собственные ресурсы сцены (общие текстуры контролирует solarTextureWarmup)
      for (let i = 0; i < disposables.length; i += 1) {
        disposables[i].dispose();
      }
      scene.environment = null;
      scene.clear();
    },
  };
}

/**
 * Обратно-совместимая обёртка для Солнечной системы по умолчанию.
 */
export function createSolarExpeditionScene(
  renderer: THREE.WebGLRenderer,
  tier: QualityTier
): ExpeditionSceneHandle {
  return createExpeditionScene(renderer, tier, SOLAR_SYSTEM_CONFIG);
}
