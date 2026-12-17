import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Maximize2,
  Minimize2,
  Plus,
  Minus,
  RotateCcw,
} from 'lucide-react';
import {
  CAMERA_PRESETS,
  type BlackHole3DMode,
  type BlackHoleElementId,
  type CameraPresetId,
} from '../data/blackHolesData';

interface BlackHole3DStageProps {
  mode: BlackHole3DMode;
  onChangeMode: (mode: BlackHole3DMode) => void;
  selectedElement: BlackHoleElementId;
  onSelectElement: (id: BlackHoleElementId) => void;
  showJets: boolean;
  lensingEnabled: boolean;
  lensingObserverOffset: number;
  journeyDistance: number;
  journeyPolar: number;
  journeyAzimuth?: number;
  journeyLensingStrength: number;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  activePreset: CameraPresetId;
  onSelectPreset: (id: CameraPresetId) => void;
  fullscreenControls?: React.ReactNode;
}

type QualityTier = 'high' | 'medium' | 'low';

const MIN_DISTANCE = 2.35;
const MAX_DISTANCE = 9.0;
const MIN_POLAR = 0.16;
const MAX_POLAR = Math.PI - 0.16;

// Предварительно выделенные вспомогательные объекты (zero GC в цикле анимации)
const _camDir = new THREE.Vector3();
const _rayHitTargets: THREE.Object3D[] = [];

function detectSoftwareGl(): { supported: boolean; isSoftwareGl: boolean } {
  try {
    const probe = document.createElement('canvas');
    const gl =
      (probe.getContext('webgl2') as WebGL2RenderingContext | null) ||
      (probe.getContext('webgl') as WebGLRenderingContext | null);
    if (!gl) {
      return { supported: false, isSoftwareGl: false };
    }
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const str = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software/i.test(str);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return { supported: true, isSoftwareGl };
  } catch {
    return { supported: false, isSoftwareGl: false };
  }
}

function getInitialQualityTier(isSoftwareGl: boolean): QualityTier {
  if (isSoftwareGl) return 'low';
  const isNarrowOrCoarse =
    window.innerWidth < 768 || window.matchMedia('(pointer: coarse)').matches;
  const lowCores = typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency <= 4;
  if (isNarrowOrCoarse || lowCores) return 'medium';
  return 'high';
}

function BlackHoleFallbackView({
  mode,
  showJets,
  lensingEnabled,
  selectedElement,
}: {
  mode: BlackHole3DMode;
  showJets: boolean;
  lensingEnabled: boolean;
  selectedElement: BlackHoleElementId;
}) {
  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-[#050812] p-6 select-none">
      <div className="relative flex h-64 w-64 items-center justify-center sm:h-80 sm:w-80">
        {showJets && mode !== 'lensing' && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 w-3 rounded-full"
            style={{
              background:
                'linear-gradient(to bottom, transparent, rgba(101,199,255,0.45) 35%, rgba(85,230,208,0.65) 50%, rgba(101,199,255,0.45) 65%, transparent)',
              opacity: selectedElement === 'polar-jets' ? 1 : 0.65,
            }}
          />
        )}

        <div
          aria-hidden="true"
          className="pointer-events-none absolute h-52 w-52 rounded-full border transition-all duration-500"
          style={{
            borderColor: lensingEnabled ? 'rgba(101,199,255,0.48)' : 'rgba(36,51,74,0.5)',
            boxShadow: lensingEnabled ? '0 0 38px rgba(101,199,255,0.22)' : 'none',
          }}
        />

        <div
          aria-hidden="true"
          className="pointer-events-none absolute h-20 w-72 rounded-full"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(255,247,224,0.85) 22%, rgba(245,199,106,0.55) 45%, rgba(101,199,255,0.24) 72%, transparent 92%)',
            transform: 'rotate(-10deg)',
          }}
        />

        <div
          className="relative h-24 w-24 rounded-full bg-[#02040A]"
          style={{
            boxShadow:
              selectedElement === 'photon-sphere'
                ? '0 0 0 2px #F5C76A, 0 0 26px rgba(245,199,106,0.65)'
                : '0 0 0 1.5px rgba(255,243,210,0.75), 0 0 24px rgba(101,199,255,0.3)',
          }}
        />
      </div>

      <p className="pointer-events-none absolute bottom-12 left-4 right-4 text-center font-mono text-[11px] text-[#9BAAC0]">
        Схематическая 2D-визуализация (WebGL недоступен на текущем устройстве)
      </p>
    </div>
  );
}

export function BlackHole3DStage({
  mode,
  onChangeMode,
  selectedElement,
  onSelectElement,
  showJets,
  lensingEnabled,
  lensingObserverOffset,
  journeyDistance,
  journeyPolar,
  journeyAzimuth,
  journeyLensingStrength,
  isFullscreen,
  onToggleFullscreen,
  activePreset,
  onSelectPreset,
  fullscreenControls,
}: BlackHole3DStageProps) {
  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const canvasDomRef = useRef<HTMLCanvasElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const scheduleTickRef = useRef<(() => void) | null>(null);

  // Реактивные ссылки для чтения внутри одного цикла rAF без пересоздания WebGLRenderer
  const modeRef = useRef(mode);
  const selectedElementRef = useRef(selectedElement);
  const showJetsRef = useRef(showJets);
  const lensingEnabledRef = useRef(lensingEnabled);
  const lensingObserverOffsetRef = useRef(lensingObserverOffset);
  const journeyTargetRef = useRef({
    distance: journeyDistance,
    polar: journeyPolar,
    azimuth: journeyAzimuth ?? 0.35,
    lensing: journeyLensingStrength,
  });
  const isFullscreenRef = useRef(isFullscreen);
  const onSelectElementRef = useRef(onSelectElement);

  modeRef.current = mode;
  selectedElementRef.current = selectedElement;
  showJetsRef.current = showJets;
  lensingEnabledRef.current = lensingEnabled;
  lensingObserverOffsetRef.current = lensingObserverOffset;
  journeyTargetRef.current = {
    distance: journeyDistance,
    polar: journeyPolar,
    azimuth: journeyAzimuth ?? 0.35,
    lensing: journeyLensingStrength,
  };
  isFullscreenRef.current = isFullscreen;
  onSelectElementRef.current = onSelectElement;

  // Сферические координаты камеры, инерция и флаг кинематографического перелёта
  const camStateRef = useRef({
    azimuth: 0.45,
    polar: 1.18,
    distance: 6.2,
    targetAzimuth: 0.45,
    targetPolar: 1.18,
    targetDistance: 6.2,
    velAzimuth: 0,
    velPolar: 0,
    autoGlideActive: false,
  });

  const applyCameraPreset = useCallback(
    (presetId: CameraPresetId) => {
      const cfg = CAMERA_PRESETS.find((p) => p.id === presetId) ?? CAMERA_PRESETS[0];
      camStateRef.current.targetAzimuth = cfg.azimuth;
      camStateRef.current.targetPolar = cfg.polar;
      camStateRef.current.targetDistance = cfg.distance;
      camStateRef.current.velAzimuth = 0;
      camStateRef.current.velPolar = 0;
      camStateRef.current.autoGlideActive = true;
      onSelectPreset(presetId);
      scheduleTickRef.current?.();
    },
    [onSelectPreset]
  );

  const adjustZoom = useCallback((delta: number) => {
    camStateRef.current.autoGlideActive = false;
    const next = THREE.MathUtils.clamp(
      camStateRef.current.targetDistance + delta,
      MIN_DISTANCE,
      MAX_DISTANCE
    );
    camStateRef.current.targetDistance = next;
    scheduleTickRef.current?.();
  }, []);

  const resetCamera = useCallback(() => {
    if (modeRef.current === 'journey') {
      camStateRef.current.targetAzimuth = journeyTargetRef.current.azimuth;
      camStateRef.current.targetPolar = journeyTargetRef.current.polar;
      camStateRef.current.targetDistance = journeyTargetRef.current.distance;
      camStateRef.current.autoGlideActive = true;
    } else if (modeRef.current === 'lensing') {
      camStateRef.current.targetAzimuth = 0.0;
      camStateRef.current.targetPolar = 1.46;
      camStateRef.current.targetDistance = 6.4;
      camStateRef.current.autoGlideActive = true;
    } else {
      applyCameraPreset('overview');
      return;
    }
    camStateRef.current.velAzimuth = 0;
    camStateRef.current.velPolar = 0;
    scheduleTickRef.current?.();
  }, [applyCameraPreset]);

  // Синхронизация целевого ракурса при смене режима или этапа путешествия
  useEffect(() => {
    if (mode === 'journey') {
      camStateRef.current.targetDistance = THREE.MathUtils.clamp(
        journeyDistance,
        MIN_DISTANCE,
        MAX_DISTANCE
      );
      camStateRef.current.targetPolar = THREE.MathUtils.clamp(
        journeyPolar,
        MIN_POLAR,
        MAX_POLAR
      );
      if (typeof journeyAzimuth === 'number') {
        camStateRef.current.targetAzimuth = journeyAzimuth;
      }
      camStateRef.current.autoGlideActive = true;
    } else if (mode === 'lensing') {
      camStateRef.current.targetPolar = 1.44;
      camStateRef.current.targetDistance = 6.3;
      camStateRef.current.autoGlideActive = true;
    }
  }, [mode, journeyDistance, journeyPolar, journeyAzimuth]);

  // Динамическое разделение touch-action: inline разрешает нативную вертикальную прокрутку (pan-y), fullscreen отключает прокрутку (none)
  useEffect(() => {
    const canvas = canvasDomRef.current;
    if (!canvas) return;
    canvas.style.touchAction = isFullscreen ? 'none' : 'pan-y';
  }, [isFullscreen]);

  // Инициализация строго одного WebGLRenderer на всю 3D-лабораторию
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const { supported, isSoftwareGl } = detectSoftwareGl();
    if (!supported) {
      setWebglFailed(true);
      return;
    }

    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let prefersReduced = reducedMotionQuery.matches;

    let currentQualityTier: QualityTier = getInitialQualityTier(isSoftwareGl);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: false,
        powerPreference: isSoftwareGl ? 'default' : 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const applyPixelRatioForTier = (tier: QualityTier) => {
      const baseDpr = window.devicePixelRatio || 1;
      const cap = tier === 'high' ? 2 : tier === 'medium' ? 1.5 : 1;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(baseDpr, cap));
    };

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    applyPixelRatioForTier(currentQualityTier);
    renderer.setClearColor(0x050812, 1);

    const canvas = renderer.domElement;
    canvasDomRef.current = canvas;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.touchAction = isFullscreenRef.current ? 'none' : 'pan-y';
    canvas.style.outline = 'none';
    container.innerHTML = '';
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 120);

    // 1. Фоновый звёздный купол с процедурным гравитационным линзированием (GLSL)
    const skyUniforms = {
      uTime: { value: 0 },
      uLensStrength: { value: 0.72 },
      uObserverOffset: { value: 0.04 },
      uLensingMode: { value: 0.0 },
      uCamDirToCenter: { value: new THREE.Vector3(0, 0, -1) },
    };

    const skyGeo = new THREE.SphereGeometry(42, 48, 32);
    const skyMat = new THREE.ShaderMaterial({
      uniforms: skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uLensStrength;
        uniform float uObserverOffset;
        uniform float uLensingMode;
        uniform vec3 uCamDirToCenter;
        varying vec3 vWorldPos;

        float hash31(vec3 p) {
          p = fract(p * vec3(443.897, 441.423, 437.195));
          p += dot(p, p.yzx + 19.19);
          return fract((p.x + p.y) * p.z);
        }

        float starLayer(vec3 dir, float scale, float threshold) {
          vec3 grid = floor(dir * scale);
          vec3 f = fract(dir * scale) - 0.5;
          float h = hash31(grid);
          float starActive = step(threshold, h);
          vec3 jitter = (vec3(hash31(grid + 1.1), hash31(grid + 2.3), hash31(grid + 3.7)) - 0.5) * 0.55;
          float d = length(f - jitter);
          float bright = smoothstep(0.18, 0.02, d) * starActive;
          return bright * (0.55 + 0.45 * fract(h * 73.1));
        }

        void main() {
          vec3 rayDir = normalize(vWorldPos - cameraPosition);
          vec3 axis = normalize(uCamDirToCenter);
          float cosTheta = clamp(dot(rayDir, axis), -1.0, 1.0);
          float theta = acos(cosTheta);

          // Угловой радиус Эйнштейна и плавное гравитационное отклонение лучей (0 -> 1 без скачка)
          float lensActive = smoothstep(0.0, 0.06, uLensStrength);
          float thetaE = mix(0.19, 0.34, uLensingMode) * uLensStrength;
          vec3 perp = rayDir - axis * cosTheta;
          float perpLen = length(perp);
          vec3 perpDir = perpLen > 0.0001 ? perp / perpLen : vec3(0.0, 1.0, 0.0);

          float safeTheta = max(theta, 0.045);
          float bend = (thetaE * thetaE) / safeTheta;
          float beta = max(theta - bend, 0.0);
          vec3 sourceDir = normalize(axis * cos(beta) + perpDir * sin(beta));
          vec3 finalDir = mix(rayDir, sourceDir, lensActive);

          // Многослойное звёздное пространство
          float s1 = starLayer(finalDir, 44.0, 0.968);
          float s2 = starLayer(finalDir + 0.37, 76.0, 0.982);
          float s3 = starLayer(finalDir - 0.21, 118.0, 0.988);

          vec3 baseBg = vec3(0.019, 0.031, 0.071);
          float band = exp(-pow(finalDir.y * 2.8 + finalDir.x * 0.65, 2.0));
          baseBg += vec3(0.018, 0.042, 0.088) * band * 0.55;

          vec3 starCol = vec3(0.94, 0.96, 0.99) * s1
                       + vec3(0.40, 0.78, 1.00) * s2 * 0.95
                       + vec3(0.96, 0.78, 0.42) * s3 * 0.85;

          // Выделенный далёкий источник в режиме демонстрации линзирования (образует дуги и кольцо Эйнштейна)
          vec3 refUp = abs(axis.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
          vec3 sideRef = normalize(cross(axis, refUp));
          vec3 targetStarDir = normalize(axis + sideRef * (uObserverOffset * 0.26));
          float beaconAng = acos(clamp(dot(finalDir, targetStarDir), -1.0, 1.0));
          float beaconGlow = exp(-pow(beaconAng / 0.038, 2.0)) * 1.45 * uLensingMode;
          float beaconHalo = exp(-pow(beaconAng / 0.088, 2.0)) * 0.48 * uLensingMode;
          vec3 beaconColor = vec3(0.45, 0.86, 1.0) * beaconGlow + vec3(0.33, 0.90, 0.82) * beaconHalo;

          // Тонкая подсветка кольца критической фокусировки при активном линзировании
          float einsteinRing = exp(-pow((theta - thetaE) / 0.022, 2.0)) * 0.22 * uLensStrength * (0.35 + 0.65 * uLensingMode);
          vec3 col = baseBg + starCol + beaconColor + vec3(0.40, 0.78, 1.0) * einsteinRing;

          // Тёмная область тени внутри критического прицельного параметра
          float shadowMask = smoothstep(0.11, 0.165, theta);
          col = mix(vec3(0.008, 0.012, 0.024), col, mix(1.0, shadowMask, lensActive));

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const skyMesh = new THREE.Mesh(skyGeo, skyMat);
    scene.add(skyMesh);

    // 2. Многокомпонентная модель чёрной дыры
    const bhGroup = new THREE.Group();
    scene.add(bhGroup);

    // 2A. Максимально тёмная внутренняя тень (видимая тень больше самого горизонта)
    const shadowGeo = new THREE.SphereGeometry(0.94, 48, 36);
    const shadowMat = new THREE.MeshBasicMaterial({ color: 0x020308 });
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    bhGroup.add(shadowMesh);

    // 2B. Горизонт событий (граница r_s в пространстве-времени, не твёрдый шар)
    const horizonGeo = new THREE.SphereGeometry(1.01, 40, 28);
    const horizonMat = new THREE.ShaderMaterial({
      uniforms: {
        uHighlight: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        varying vec3 vNormalDir;
        varying vec3 vViewDir;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vNormalDir = normalize(normalMatrix * normal);
          vViewDir = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform float uHighlight;
        varying vec3 vNormalDir;
        varying vec3 vViewDir;
        void main() {
          float rim = pow(1.0 - max(0.0, dot(vNormalDir, vViewDir)), 3.2);
          vec3 col = mix(vec3(0.39, 0.78, 1.0), vec3(0.33, 0.90, 0.82), 0.35);
          float alpha = rim * (0.14 + uHighlight * 0.62);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    const horizonMesh = new THREE.Mesh(horizonGeo, horizonMat);
    bhGroup.add(horizonMesh);

    // 2C. Внутренний концептуальный маркер центральной области (теоретическая сингулярность)
    const centralGeo = new THREE.SphereGeometry(0.24, 24, 18);
    const centralMat = new THREE.MeshBasicMaterial({
      color: 0x65c7ff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const centralMesh = new THREE.Mesh(centralGeo, centralMat);
    bhGroup.add(centralMesh);

    const centralRingGeo = new THREE.TorusGeometry(0.42, 0.012, 12, 48);
    const centralRingMat = new THREE.MeshBasicMaterial({
      color: 0xf5c76a,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const centralRingMesh = new THREE.Mesh(centralRingGeo, centralRingMat);
    bhGroup.add(centralRingMesh);

    // 2D. Фотонная сфера — чёткое тонкое световое кольцо (~1,5 r_s)
    const photonGeo = new THREE.SphereGeometry(1.13, 56, 40);
    const photonMat = new THREE.ShaderMaterial({
      uniforms: {
        uHighlight: { value: 0 },
        uTime: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        varying vec3 vNormalDir;
        varying vec3 vViewDir;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vNormalDir = normalize(normalMatrix * normal);
          vViewDir = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform float uHighlight;
        uniform float uTime;
        varying vec3 vNormalDir;
        varying vec3 vViewDir;
        void main() {
          float fresnel = 1.0 - max(0.0, dot(vNormalDir, vViewDir));
          float thinRing = pow(fresnel, 6.4) * (1.0 - smoothstep(0.955, 1.0, fresnel) * 0.25);
          float shimmer = 0.93 + 0.07 * sin(uTime * 1.4);
          vec3 warmInner = vec3(1.0, 0.95, 0.80);
          vec3 coolOuter = vec3(0.40, 0.78, 1.0);
          vec3 col = mix(coolOuter, warmInner, smoothstep(0.45, 0.92, fresnel));
          float alpha = thinRing * (0.62 + uHighlight * 0.72) * shimmer;
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    const photonMesh = new THREE.Mesh(photonGeo, photonMat);
    bhGroup.add(photonMesh);

    // 2E. Геометрически согласованное гравитационное линзирование дальнего края диска (ray-plane 3D projection)
    // Сфера BackSide гарантирует отсутствие клиппинга даже при максимальном приближении камеры
    const diskUniforms = {
      uTime: { value: 0 },
      uHighlight: { value: 0 },
      uCamPos: { value: new THREE.Vector3(0, 2, 6) },
      uOpacityMul: { value: 1.0 },
      uQualityDetail: { value: 1.0 },
    };

    const lensedDiskUniforms = {
      uTime: diskUniforms.uTime,
      uCamPos: diskUniforms.uCamPos,
      uLensStrength: { value: 0.72 },
      uOpacityMul: diskUniforms.uOpacityMul,
      uHighlight: diskUniforms.uHighlight,
      uQualityDetail: diskUniforms.uQualityDetail,
    };

    const lensedDiskGeo = new THREE.SphereGeometry(2.85, 64, 44);
    const lensedDiskMat = new THREE.ShaderMaterial({
      uniforms: lensedDiskUniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uCamPos;
        uniform float uLensStrength;
        uniform float uOpacityMul;
        uniform float uHighlight;
        uniform float uQualityDetail;
        varying vec3 vWorldPos;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float noise2(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        vec3 evalDiskColor(vec3 hitPos, float rHit, float normR) {
          float angle = atan(hitPos.z, hitPos.x);
          float shear = angle + uTime * (1.45 / pow(max(rHit, 1.1), 1.05)) + rHit * 2.3;
          float nA = noise2(vec2(normR * 9.0, shear * 2.0));
          float nB = uQualityDetail > 0.55 ? noise2(vec2(normR * 18.0 - uTime * 0.22, shear * 3.8)) : nA;
          float filaments = 0.55 + 0.45 * sin(normR * 28.0 - uTime * 0.95 + nA * 3.2);
          float plasma = mix(nA, nB, 0.45) * filaments;

          vec3 cInner = vec3(1.0, 0.96, 0.85);
          vec3 cMidGold = vec3(0.96, 0.78, 0.42);
          vec3 cMidAmber = vec3(0.88, 0.46, 0.22);
          vec3 cOuterBlue = vec3(0.40, 0.78, 1.0);
          vec3 cOuterTeal = vec3(0.33, 0.90, 0.82);

          vec3 col = mix(cInner, cMidGold, smoothstep(0.0, 0.28, normR));
          col = mix(col, cMidAmber, smoothstep(0.24, 0.60, normR));
          col = mix(col, cOuterBlue, smoothstep(0.56, 0.85, normR));
          col = mix(col, cOuterTeal, smoothstep(0.78, 1.0, normR) * 0.65);

          vec3 tangent = normalize(vec3(-hitPos.z, 0.0, hitPos.x));
          vec3 viewVec = normalize(uCamPos - hitPos);
          float doppler = 0.82 + 0.34 * clamp(dot(tangent, viewVec), -1.0, 1.0);

          return col * (0.95 + plasma * 0.55) * doppler;
        }

        void main() {
          if (uLensStrength <= 0.01) discard;

          vec3 rd = normalize(vWorldPos - uCamPos);
          vec3 oc = uCamPos;
          float tca = dot(-oc, rd);
          if (tca <= 0.0) discard;

          vec3 closestPt = oc + rd * tca;
          float b = length(closestPt);

          // Внутри видимой тени чёрной дыры свет захвачен; вне ~2.65 отклонение незначительно
          if (b < 0.95 || b > 2.65) discard;

          vec3 radDir = closestPt / max(b, 0.0001);
          float lensScale = clamp(uLensStrength, 0.0, 1.25);

          // Физически согласованный угол отклонения светового луча вокруг массы M (alpha ~ 1 / b)
          float bend = lensScale * clamp(1.38 / pow(max(b - 0.68, 0.14), 1.12), 0.0, 2.25);
          vec3 bentDir = normalize(rd - radDir * bend);

          // Пересечение искривлённого луча с экваториальной плоскостью диска (y = 0)
          float denom = abs(bentDir.y) > 0.006 ? bentDir.y : (bentDir.y >= 0.0 ? 0.006 : -0.006);
          float tHit = -closestPt.y / denom;

          vec3 totalCol = vec3(0.0);
          float totalAlpha = 0.0;

          if (tHit > 0.05 && tHit < 14.0) {
            vec3 hitPt = closestPt + bentDir * tHit;
            // Искривлённое изображение возникает исключительно от лучей, обогнувших чёрную дыру на дальнюю сторону плоскости
            vec3 camFwdXZ = normalize(vec3(-uCamPos.x, 0.0, -uCamPos.z) + vec3(0.0001, 0.0, 0.0));
            float farSide = dot(vec2(hitPt.x, hitPt.z), vec2(camFwdXZ.x, camFwdXZ.z));
            float rHit = length(hitPt.xz);

            if (farSide > 0.0 && rHit >= 1.12 && rHit <= 3.65) {
              float normR = clamp((rHit - 1.15) / (3.65 - 1.15), 0.0, 1.0);
              float diskFade = smoothstep(0.0, 0.10, normR) * (1.0 - smoothstep(0.55, 1.0, normR));

              // Геометрическое затухание при приближении к краю видимой области отклонения
              float arcBand = smoothstep(0.95, 1.05, b) * (1.0 - smoothstep(1.42, 2.45, b));
              // Лучи, почти не покидающие плоскость диска при взгляде сверху, естественно совпадают с основным диском
              float overhangGeom = smoothstep(0.04, 0.36, abs(closestPt.y) / max(b, 0.001));
              // Но ближе к фотонной сфере сохраняется узкое вторичное кольцо Эйнштейна при любом угле
              float einsteinRim = exp(-pow((b - 1.07) / 0.11, 2.0)) * 0.52;

              float geomWeight = max(arcBand * overhangGeom, einsteinRim * smoothstep(0.2, 0.9, farSide));
              float intensity = diskFade * geomWeight * clamp(uLensStrength, 0.0, 1.15) * (0.48 + uHighlight * 0.28);

              totalCol += evalDiskColor(hitPt, rHit, normR) * intensity;
              totalAlpha += intensity;
            }
          }

          if (totalAlpha <= 0.003) discard;
          gl_FragColor = vec4(totalCol, clamp(totalAlpha * uOpacityMul, 0.0, 0.88));
        }
      `,
    });
    const lensedDiskMesh = new THREE.Mesh(lensedDiskGeo, lensedDiskMat);
    lensedDiskMesh.renderOrder = 1;
    bhGroup.add(lensedDiskMesh);

    // 2F. Объёмный многослойный аккреционный диск (бело-золотой центр -> янтарь -> голубой/бирюзовый край)
    const makeDiskShader = (opacityScale: number, radialShift: number, speedScale: number) =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: diskUniforms.uTime,
          uHighlight: diskUniforms.uHighlight,
          uCamPos: diskUniforms.uCamPos,
          uOpacityMul: diskUniforms.uOpacityMul,
          uQualityDetail: diskUniforms.uQualityDetail,
          uLayerScale: { value: opacityScale },
          uRadialShift: { value: radialShift },
          uSpeedScale: { value: speedScale },
        },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        vertexShader: `
          varying vec3 vLocalPos;
          varying vec3 vWorldPos;
          void main() {
            vLocalPos = position;
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform float uHighlight;
          uniform vec3 uCamPos;
          uniform float uOpacityMul;
          uniform float uQualityDetail;
          uniform float uLayerScale;
          uniform float uRadialShift;
          uniform float uSpeedScale;
          varying vec3 vLocalPos;
          varying vec3 vWorldPos;

          float hash21(vec2 p) {
            p = fract(p * vec2(123.34, 456.21));
            p += dot(p, p + 45.32);
            return fract(p.x * p.y);
          }

          float noise2(vec2 p) {
            vec2 i = floor(p);
            vec2 f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            float a = hash21(i);
            float b = hash21(i + vec2(1.0, 0.0));
            float c = hash21(i + vec2(0.0, 1.0));
            float d = hash21(i + vec2(1.0, 1.0));
            return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
          }

          void main() {
            float r = length(vLocalPos.xy);
            float normR = clamp((r - 1.18) / (3.72 - 1.18), 0.0, 1.0);
            float angle = atan(vLocalPos.y, vLocalPos.x);

            // Дифференциальное вращение Кеплеровского типа и спиральная турбулентность
            float tFlow = uTime * uSpeedScale;
            float shear = angle + tFlow * (1.58 / pow(max(r, 1.1), 1.05)) + r * 2.45;
            float spiralA = noise2(vec2(normR * 10.5 + uRadialShift, shear * 2.1));
            float spiralB = uQualityDetail > 0.55
              ? noise2(vec2(normR * 23.0 - tFlow * 0.25, shear * 4.2))
              : spiralA;
            float filaments = uQualityDetail > 0.75
              ? noise2(vec2(normR * 36.0 + uRadialShift * 1.4, shear * 6.5))
              : 0.5;
            float rings = 0.56 + 0.44 * sin(normR * 32.0 - tFlow * 1.05 + spiralA * 3.6);
            float plasma = clamp(spiralA * 0.48 + spiralB * 0.34 + filaments * 0.18, 0.0, 1.0) * rings;

            // Гибридная палитра: бело-золотая -> золото/янтарь -> голубой/бирюзовый край STELLARIS
            vec3 cInner = vec3(1.0, 0.96, 0.85);
            vec3 cMidGold = vec3(0.96, 0.78, 0.42);
            vec3 cMidAmber = vec3(0.88, 0.46, 0.22);
            vec3 cOuterBlue = vec3(0.40, 0.78, 1.0);
            vec3 cOuterTeal = vec3(0.33, 0.90, 0.82);

            vec3 col = mix(cInner, cMidGold, smoothstep(0.0, 0.26, normR));
            col = mix(col, cMidAmber, smoothstep(0.24, 0.56, normR));
            col = mix(col, cOuterBlue, smoothstep(0.52, 0.82, normR));
            col = mix(col, cOuterTeal, smoothstep(0.75, 1.0, normR) * 0.68);

            // Мягкое релятивистское доплеровское усиление приближающейся стороны
            vec3 tangent = normalize(vec3(-vWorldPos.z, 0.0, vWorldPos.x));
            vec3 viewVec = normalize(uCamPos - vWorldPos);
            float doppler = 0.80 + 0.36 * clamp(dot(tangent, viewVec), -1.0, 1.0);

            float fadeInner = smoothstep(0.0, 0.085, normR);
            float fadeOuter = 1.0 - smoothstep(0.66, 1.0, normR);
            float pulse = 0.92 + 0.08 * sin(tFlow * 1.5 + normR * 5.0);

            float alpha = fadeInner * fadeOuter * (0.42 + plasma * 0.68) * doppler * pulse * uLayerScale;
            alpha *= (1.0 + uHighlight * 0.35) * uOpacityMul;

            gl_FragColor = vec4(col * (1.06 + plasma * 0.52), clamp(alpha, 0.0, 1.0));
          }
        `,
      });

    const diskGroup = new THREE.Group();
    bhGroup.add(diskGroup);

    const diskMainGeo = new THREE.RingGeometry(1.18, 3.72, 128, 6);
    const diskUpperGeo = new THREE.RingGeometry(1.24, 3.35, 96, 3);
    const diskLowerGeo = new THREE.RingGeometry(1.24, 3.35, 96, 3);
    const diskCoronaGeo = new THREE.RingGeometry(1.18, 3.78, 84, 2);

    const diskMainMat = makeDiskShader(0.95, 0.0, 1.0);
    const diskUpperMat = makeDiskShader(0.36, 1.7, 1.08);
    const diskLowerMat = makeDiskShader(0.36, 3.4, 0.92);
    const diskCoronaMat = makeDiskShader(0.24, 5.1, 0.78);

    const diskMainMesh = new THREE.Mesh(diskMainGeo, diskMainMat);
    diskMainMesh.rotation.x = -Math.PI * 0.5;
    diskMainMesh.renderOrder = 2;
    diskGroup.add(diskMainMesh);

    const diskUpperMesh = new THREE.Mesh(diskUpperGeo, diskUpperMat);
    diskUpperMesh.rotation.x = -Math.PI * 0.5;
    diskUpperMesh.position.y = 0.048;
    diskUpperMesh.renderOrder = 2;
    diskGroup.add(diskUpperMesh);

    const diskLowerMesh = new THREE.Mesh(diskLowerGeo, diskLowerMat);
    diskLowerMesh.rotation.x = -Math.PI * 0.5;
    diskLowerMesh.position.y = -0.048;
    diskLowerMesh.renderOrder = 2;
    diskGroup.add(diskLowerMesh);

    const diskCoronaMesh = new THREE.Mesh(diskCoronaGeo, diskCoronaMat);
    diskCoronaMesh.rotation.x = -Math.PI * 0.5;
    diskCoronaMesh.position.y = 0.015;
    diskCoronaMesh.renderOrder = 2;
    diskGroup.add(diskCoronaMesh);

    // 2G. Поток частиц плазмы в объёме диска (с поддержкой адаптивного setDrawRange)
    const particleCount = isSoftwareGl ? 320 : 660;
    const pPositions = new Float32Array(particleCount * 3);
    const pColors = new Float32Array(particleCount * 3);
    const pRadii = new Float32Array(particleCount);
    const pAngles = new Float32Array(particleCount);
    const pHeights = new Float32Array(particleCount);

    const colGold = new THREE.Color('#F5C76A');
    const colWhiteGold = new THREE.Color('#FFF6DC');
    const colBlue = new THREE.Color('#65C7FF');
    const colTeal = new THREE.Color('#55E6D0');
    const tempCol = new THREE.Color();

    for (let i = 0; i < particleCount; i += 1) {
      const t = ((i * 37) % 1000) / 1000;
      const r = 1.26 + Math.pow(t, 1.15) * 2.32;
      const ang = ((i * 137.5) % 360) * (Math.PI / 180);
      const ySpread = ((((i * 53) % 100) / 100) - 0.5) * (0.09 + t * 0.16);

      pRadii[i] = r;
      pAngles[i] = ang;
      pHeights[i] = ySpread;

      pPositions[i * 3] = Math.cos(ang) * r;
      pPositions[i * 3 + 1] = ySpread;
      pPositions[i * 3 + 2] = Math.sin(ang) * r;

      if (t < 0.28) {
        tempCol.copy(colWhiteGold).lerp(colGold, t / 0.28);
      } else if (t < 0.72) {
        tempCol.copy(colGold).lerp(colBlue, (t - 0.28) / 0.44);
      } else {
        tempCol.copy(colBlue).lerp(colTeal, (t - 0.72) / 0.28);
      }

      pColors[i * 3] = tempCol.r;
      pColors[i * 3 + 1] = tempCol.g;
      pColors[i * 3 + 2] = tempCol.b;
    }

    const particleGeo = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(pPositions, 3);
    particleGeo.setAttribute('position', posAttr);
    particleGeo.setAttribute('color', new THREE.BufferAttribute(pColors, 3));

    const particleMat = new THREE.PointsMaterial({
      size: 0.044,
      vertexColors: true,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const particlePoints = new THREE.Points(particleGeo, particleMat);
    diskGroup.add(particlePoints);

    // 2H. Полярные релятивистские джеты (опционально)
    const jetsGroup = new THREE.Group();
    bhGroup.add(jetsGroup);

    const makeJetShader = (dirSign: number) =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: diskUniforms.uTime,
          uHighlight: { value: 0 },
          uDirSign: { value: dirSign },
        },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform float uHighlight;
          uniform float uDirSign;
          varying vec2 vUv;
          void main() {
            float along = uDirSign > 0.0 ? vUv.y : (1.0 - vUv.y);
            float pulse = 0.78 + 0.22 * sin(along * 18.0 - uTime * 3.4);
            float fadeStart = smoothstep(0.0, 0.12, along);
            float fadeEnd = 1.0 - smoothstep(0.45, 1.0, along);
            vec3 col = mix(vec3(0.33, 0.90, 0.82), vec3(0.40, 0.78, 1.0), along);
            float alpha = fadeStart * fadeEnd * pulse * (0.28 + uHighlight * 0.48);
            gl_FragColor = vec4(col, alpha);
          }
        `,
      });

    const jetTopGeo = new THREE.CylinderGeometry(0.28, 0.045, 4.2, 28, 1, true);
    const jetTopMat = makeJetShader(1.0);
    const jetTopMesh = new THREE.Mesh(jetTopGeo, jetTopMat);
    jetTopMesh.position.y = 3.05;
    jetsGroup.add(jetTopMesh);

    const jetBottomGeo = new THREE.CylinderGeometry(0.045, 0.28, 4.2, 28, 1, true);
    const jetBottomMat = makeJetShader(-1.0);
    const jetBottomMesh = new THREE.Mesh(jetBottomGeo, jetBottomMat);
    jetBottomMesh.position.y = -3.05;
    jetsGroup.add(jetBottomMesh);

    let activeParticleDrawCount = particleCount;

    const applyQualityTier = (tier: QualityTier) => {
      currentQualityTier = tier;
      applyPixelRatioForTier(tier);
      if (tier === 'high') {
        activeParticleDrawCount = particleCount;
        diskUpperMesh.visible = true;
        diskLowerMesh.visible = true;
        diskCoronaMesh.visible = true;
        diskUniforms.uQualityDetail.value = 1.0;
      } else if (tier === 'medium') {
        activeParticleDrawCount = Math.floor(particleCount * 0.6);
        diskUpperMesh.visible = true;
        diskLowerMesh.visible = false;
        diskCoronaMesh.visible = true;
        diskUniforms.uQualityDetail.value = 0.7;
      } else {
        activeParticleDrawCount = Math.floor(particleCount * 0.35);
        diskUpperMesh.visible = false;
        diskLowerMesh.visible = false;
        diskCoronaMesh.visible = false;
        diskUniforms.uQualityDetail.value = 0.45;
      }
      particleGeo.setDrawRange(0, activeParticleDrawCount);
    };
    applyQualityTier(currentQualityTier);

    // 3. Невидимые упрощённые прокси-коллайдеры (Layer 1) для кликабельного выбора частей модели
    const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
    const centralProxy = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 10), proxyMat);
    centralProxy.userData.elementId = 'central-region' as BlackHoleElementId;
    centralProxy.layers.set(1);

    const horizonProxy = new THREE.Mesh(new THREE.SphereGeometry(1.02, 16, 12), proxyMat);
    horizonProxy.userData.elementId = 'event-horizon' as BlackHoleElementId;
    horizonProxy.layers.set(1);

    const photonProxy = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.14, 10, 32), proxyMat);
    photonProxy.rotation.x = Math.PI * 0.5;
    photonProxy.userData.elementId = 'photon-sphere' as BlackHoleElementId;
    photonProxy.layers.set(1);

    const diskProxy = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, 0.26, 24), proxyMat);
    diskProxy.userData.elementId = 'accretion-disk' as BlackHoleElementId;
    diskProxy.layers.set(1);

    const jetsProxy = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 9.6, 12), proxyMat);
    jetsProxy.userData.elementId = 'polar-jets' as BlackHoleElementId;
    jetsProxy.layers.set(1);

    bhGroup.add(centralProxy, horizonProxy, photonProxy, diskProxy, jetsProxy);
    _rayHitTargets.length = 0;
    _rayHitTargets.push(photonProxy, diskProxy, horizonProxy, centralProxy, jetsProxy);

    // Raycaster и мобильное / десктопное управление указателем без блокировки скролла
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointerNdc = new THREE.Vector2();
    const activePointers = new Map<number, { x: number; y: number }>();

    let dragStartX = 0;
    let dragStartY = 0;
    let dragMoved = 0;
    let prevPinchDist = 0;
    let isPointerActive = false;

    const getPinchDistance = () => {
      const pts = Array.from(activePointers.values());
      if (pts.length < 2) return 0;
      return Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      // Захват указателя применяем сразу на десктопе или в полноэкранном режиме,
      // а во встроенном режиме на сенсорном экране позволяем браузеру перехватывать вертикальный скролл
      if (e.pointerType === 'mouse' || isFullscreenRef.current || activePointers.size >= 2) {
        try {
          canvas.setPointerCapture(e.pointerId);
        } catch {
          // Игнорируем если захват недоступен
        }
      }

      // Любое ручное взаимодействие немедленно прерывает автоперелёт пресета
      camStateRef.current.autoGlideActive = false;

      if (activePointers.size === 1) {
        isPointerActive = true;
        dragStartX = e.clientX;
        dragStartY = e.clientY;
        dragMoved = 0;
        camStateRef.current.velAzimuth = 0;
        camStateRef.current.velPolar = 0;
      } else if (activePointers.size === 2) {
        prevPinchDist = getPinchDistance();
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const prev = activePointers.get(e.pointerId);
      if (!prev) return;

      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (activePointers.size === 1) {
        dragMoved = Math.max(dragMoved, Math.hypot(e.clientX - dragStartX, e.clientY - dragStartY));
        const rotScale = 0.0065;
        camStateRef.current.targetAzimuth -= dx * rotScale;
        camStateRef.current.velAzimuth = -dx * rotScale * 0.45;

        // Во встроенном touch-режиме при pan-y приоритетно вращаем по азимуту; полный наклон доступен всегда в fullscreen и мышью
        if (e.pointerType !== 'touch' || isFullscreenRef.current) {
          camStateRef.current.targetPolar = THREE.MathUtils.clamp(
            camStateRef.current.targetPolar - dy * rotScale,
            MIN_POLAR,
            MAX_POLAR
          );
          camStateRef.current.velPolar = -dy * rotScale * 0.45;
        }
      } else if (activePointers.size === 2) {
        const nextDist = getPinchDistance();
        if (prevPinchDist > 0 && nextDist > 0) {
          const delta = (prevPinchDist - nextDist) * 0.018;
          camStateRef.current.targetDistance = THREE.MathUtils.clamp(
            camStateRef.current.targetDistance + delta,
            MIN_DISTANCE,
            MAX_DISTANCE
          );
        }
        prevPinchDist = nextDist;
      }
    };

    const handleTapSelect = (clientX: number, clientY: number) => {
      if (modeRef.current !== 'structure') return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);

      const hits = raycaster.intersectObjects(_rayHitTargets, false);
      for (let i = 0; i < hits.length; i += 1) {
        const elId = hits[i].object.userData.elementId as BlackHoleElementId | undefined;
        if (!elId) continue;
        if (elId === 'polar-jets' && !showJetsRef.current) continue;
        onSelectElementRef.current(elId);
        break;
      }
    };

    const onPointerUpOrCancel = (e: PointerEvent) => {
      const hadSingleTap =
        activePointers.size === 1 && dragMoved < 6 && e.type === 'pointerup';
      activePointers.delete(e.pointerId);

      if (hadSingleTap) {
        handleTapSelect(e.clientX, e.clientY);
      }

      if (activePointers.size < 2) {
        prevPinchDist = 0;
      }
      if (activePointers.size === 0) {
        isPointerActive = false;
      }
    };

    // Блокируем зум страницы щипком (2 пальца) над canvas, НО оставляем 1-пальцевую вертикальную прокрутку полностью свободной!
    const onTouchMovePinchGuard = (e: TouchEvent) => {
      if (e.touches.length >= 2) {
        e.preventDefault();
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUpOrCancel);
    canvas.addEventListener('pointercancel', onPointerUpOrCancel);
    canvas.addEventListener('touchmove', onTouchMovePinchGuard, { passive: false });

    // ResizeObserver: обновляет пропорции и размер холста при ресайзе окна или переключении в полный экран
    const updateSize = () => {
      const w = Math.max(container.clientWidth, 1);
      const h = Math.max(container.clientHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    updateSize();

    const resizeObserver = new ResizeObserver(updateSize);
    resizeObserver.observe(container);

    // IntersectionObserver отслеживает видимость исходного контейнера, НО НЕ останавливает полноэкранный режим
    let inlineInView = true;
    const stageEl = stageContainerRef.current;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]) {
          inlineInView = entries[0].isIntersecting;
        }
      },
      { threshold: 0.04 }
    );
    if (stageEl) {
      io.observe(stageEl);
    }

    let rafId = 0;
    let timeoutId = 0;
    let disposed = false;
    let contextLost = false;
    let elapsed = 0;
    let lastTime = performance.now();

    // Мониторинг производительности внутри renderTick (без вызова setState!)
    let frameSamplesCount = 0;
    let frameSamplesSumMs = 0;
    let lastDowngradeCheckTime = performance.now();

    const renderTick = (now: number) => {
      if (disposed || contextLost) return;

      const rawMs = now - lastTime;
      const dt = Math.min(rawMs / 1000, 0.05);
      lastTime = now;

      const canRender =
        !document.hidden && (isFullscreenRef.current || inlineInView);

      if (canRender) {
        // Адаптивное снижение качества при реальном падении FPS (только на GPU, чтобы не задеть software-GL 32мс лимит)
        if (!isSoftwareGl && !prefersReduced && rawMs > 0 && rawMs < 250) {
          frameSamplesCount += 1;
          frameSamplesSumMs += rawMs;
          if (frameSamplesCount >= 45) {
            const avgMs = frameSamplesSumMs / frameSamplesCount;
            frameSamplesCount = 0;
            frameSamplesSumMs = 0;
            if (avgMs > 36 && now - lastDowngradeCheckTime > 3000) {
              lastDowngradeCheckTime = now;
              if (currentQualityTier === 'high') {
                applyQualityTier('medium');
              } else if (currentQualityTier === 'medium') {
                applyQualityTier('low');
              }
            }
          }
        }

        const st = camStateRef.current;

        // Инерция после отпускания мыши/пальца
        if (!isPointerActive) {
          st.targetAzimuth += st.velAzimuth;
          st.targetPolar = THREE.MathUtils.clamp(
            st.targetPolar + st.velPolar,
            MIN_POLAR,
            MAX_POLAR
          );
          st.velAzimuth *= Math.exp(-5.8 * dt);
          st.velPolar *= Math.exp(-5.8 * dt);

          // Лёгкий медленный автоповорот в спокойном состоянии (отключён при автоперелёте пресета и reduced-motion)
          if (
            !prefersReduced &&
            !st.autoGlideActive &&
            modeRef.current === 'structure' &&
            Math.abs(st.velAzimuth) < 0.001
          ) {
            st.targetAzimuth += 0.042 * dt;
          }
        }

        // Кинематографическое замедление при автоперелёте к ракурсу/этапу vs точный отклик при ручном управлении
        const dampRate = st.autoGlideActive ? 4.8 : 9.8;
        const dampFactor = prefersReduced ? 1 : 1 - Math.exp(-dampRate * dt);
        st.azimuth = THREE.MathUtils.lerp(st.azimuth, st.targetAzimuth, dampFactor);
        st.polar = THREE.MathUtils.lerp(st.polar, st.targetPolar, dampFactor);
        st.distance = THREE.MathUtils.lerp(st.distance, st.targetDistance, dampFactor);

        if (
          st.autoGlideActive &&
          Math.abs(st.azimuth - st.targetAzimuth) < 0.004 &&
          Math.abs(st.polar - st.targetPolar) < 0.004 &&
          Math.abs(st.distance - st.targetDistance) < 0.015
        ) {
          st.autoGlideActive = false;
        }

        const sinP = Math.sin(st.polar);
        camera.position.set(
          st.distance * sinP * Math.cos(st.azimuth),
          st.distance * Math.cos(st.polar),
          st.distance * sinP * Math.sin(st.azimuth)
        );
        camera.lookAt(0, 0, 0);

        // Ориентируем вектор взгляда для фона (геометрия линзирования вычисляется напрямую из 3D-положения камеры)
        _camDir.copy(camera.position).negate().normalize();
        skyUniforms.uCamDirToCenter.value.copy(_camDir);

        const activeMode = modeRef.current;
        if (!prefersReduced) {
          elapsed += dt;
          // Плавное кеплеровское вращение активного пула частиц диска
          const pArr = posAttr.array as Float32Array;
          for (let i = 0; i < activeParticleDrawCount; i += 1) {
            const rad = pRadii[i];
            const ang = (pAngles[i] += (0.85 / Math.pow(rad, 1.1)) * dt);
            pArr[i * 3] = Math.cos(ang) * rad;
            pArr[i * 3 + 2] = Math.sin(ang) * rad;
          }
          posAttr.needsUpdate = true;
        }

        // Обновляем шейдерные параметры по выбранному режиму и элементу
        diskUniforms.uTime.value = elapsed;
        diskUniforms.uCamPos.value.copy(camera.position);
        photonMat.uniforms.uTime.value = elapsed;
        skyUniforms.uTime.value = elapsed;

        const targetDiskOpacity = activeMode === 'lensing' ? 0.36 : 1.0;
        const opacityDamp = prefersReduced ? 1 : 1 - Math.exp(-7.5 * dt);
        diskUniforms.uOpacityMul.value = THREE.MathUtils.lerp(
          diskUniforms.uOpacityMul.value,
          targetDiskOpacity,
          opacityDamp
        );
        particleMat.opacity = 0.75 * diskUniforms.uOpacityMul.value;

        const targetLensStrength =
          activeMode === 'lensing'
            ? lensingEnabledRef.current
              ? 1.05
              : 0.0
            : activeMode === 'journey'
              ? journeyTargetRef.current.lensing
              : 0.74;

        const lensDamp = prefersReduced ? 1 : 1 - Math.exp(-5.4 * dt);
        skyUniforms.uLensStrength.value = THREE.MathUtils.lerp(
          skyUniforms.uLensStrength.value,
          targetLensStrength,
          lensDamp
        );
        lensedDiskUniforms.uLensStrength.value = skyUniforms.uLensStrength.value;

        skyUniforms.uLensingMode.value = THREE.MathUtils.lerp(
          skyUniforms.uLensingMode.value,
          activeMode === 'lensing' ? 1.0 : 0.0,
          opacityDamp
        );
        skyUniforms.uObserverOffset.value = THREE.MathUtils.lerp(
          skyUniforms.uObserverOffset.value,
          lensingObserverOffsetRef.current,
          opacityDamp
        );

        const sel = selectedElementRef.current;
        const isStruct = activeMode === 'structure';
        horizonMat.uniforms.uHighlight.value = isStruct && sel === 'event-horizon' ? 1.0 : 0.0;
        photonMat.uniforms.uHighlight.value = isStruct && sel === 'photon-sphere' ? 1.0 : 0.0;
        diskUniforms.uHighlight.value = isStruct && sel === 'accretion-disk' ? 1.0 : 0.0;
        jetTopMat.uniforms.uHighlight.value = isStruct && sel === 'polar-jets' ? 1.0 : 0.0;
        jetBottomMat.uniforms.uHighlight.value = isStruct && sel === 'polar-jets' ? 1.0 : 0.0;

        const showCentralMarker = isStruct && sel === 'central-region';
        centralMat.opacity = THREE.MathUtils.lerp(centralMat.opacity, showCentralMarker ? 0.72 : 0, 0.16);
        centralRingMat.opacity = THREE.MathUtils.lerp(
          centralRingMat.opacity,
          showCentralMarker ? 0.75 : 0,
          0.16
        );
        centralRingMesh.rotation.y = elapsed * 0.8;
        centralRingMesh.rotation.x = 0.65;

        jetsGroup.visible = showJetsRef.current && activeMode !== 'lensing';
        jetsProxy.visible = jetsGroup.visible;

        renderer.render(scene, camera);
      }

      if (!prefersReduced && !document.hidden) {
        if (isSoftwareGl) {
          timeoutId = window.setTimeout(() => {
            rafId = window.requestAnimationFrame(renderTick);
          }, 32);
        } else {
          rafId = window.requestAnimationFrame(renderTick);
        }
      }
    };

    const scheduleTick = () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timeoutId);
      lastTime = performance.now();
      rafId = window.requestAnimationFrame(renderTick);
    };
    scheduleTickRef.current = scheduleTick;

    const onVisibility = () => {
      if (!document.hidden && !disposed) {
        scheduleTick();
      }
    };
    const onReducedMotion = (e: MediaQueryListEvent) => {
      prefersReduced = e.matches;
      scheduleTick();
    };
    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
      setWebglFailed(true);
    };

    document.addEventListener('visibilitychange', onVisibility);
    reducedMotionQuery.addEventListener('change', onReducedMotion);
    canvas.addEventListener('webglcontextlost', onContextLost);

    scheduleTick();

    return () => {
      disposed = true;
      canvasDomRef.current = null;
      scheduleTickRef.current = null;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timeoutId);
      resizeObserver.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      reducedMotionQuery.removeEventListener('change', onReducedMotion);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUpOrCancel);
      canvas.removeEventListener('pointercancel', onPointerUpOrCancel);
      canvas.removeEventListener('touchmove', onTouchMovePinchGuard);

      skyGeo.dispose();
      skyMat.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      horizonGeo.dispose();
      horizonMat.dispose();
      centralGeo.dispose();
      centralMat.dispose();
      centralRingGeo.dispose();
      centralRingMat.dispose();
      photonGeo.dispose();
      photonMat.dispose();
      lensedDiskGeo.dispose();
      lensedDiskMat.dispose();
      diskMainGeo.dispose();
      diskMainMat.dispose();
      diskUpperGeo.dispose();
      diskUpperMat.dispose();
      diskLowerGeo.dispose();
      diskLowerMat.dispose();
      diskCoronaGeo.dispose();
      diskCoronaMat.dispose();
      particleGeo.dispose();
      particleMat.dispose();
      jetTopGeo.dispose();
      jetTopMat.dispose();
      jetBottomGeo.dispose();
      jetBottomMat.dispose();
      proxyMat.dispose();
      centralProxy.geometry.dispose();
      horizonProxy.geometry.dispose();
      photonProxy.geometry.dispose();
      diskProxy.geometry.dispose();
      jetsProxy.geometry.dispose();

      renderer.dispose();
      container.innerHTML = '';
    };
  }, []);

  // Гарантируем перерисовку при смене режима, ракурса или полноэкранного режима даже при reduced-motion
  useEffect(() => {
    scheduleTickRef.current?.();
  }, [
    isFullscreen,
    mode,
    selectedElement,
    activePreset,
    lensingEnabled,
    lensingObserverOffset,
    showJets,
    journeyDistance,
    journeyPolar,
    journeyAzimuth,
  ]);

  // Клавиатурное управление сценой и выход по Escape из полноэкранного режима
  useEffect(() => {
    if (!isFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onToggleFullscreen();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isFullscreen, onToggleFullscreen]);

  const handleStageKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      camStateRef.current.autoGlideActive = false;
      camStateRef.current.targetAzimuth -= 0.18;
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      camStateRef.current.autoGlideActive = false;
      camStateRef.current.targetAzimuth += 0.18;
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      camStateRef.current.autoGlideActive = false;
      camStateRef.current.targetPolar = THREE.MathUtils.clamp(
        camStateRef.current.targetPolar - 0.14,
        MIN_POLAR,
        MAX_POLAR
      );
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      camStateRef.current.autoGlideActive = false;
      camStateRef.current.targetPolar = THREE.MathUtils.clamp(
        camStateRef.current.targetPolar + 0.14,
        MIN_POLAR,
        MAX_POLAR
      );
    } else if (e.key === '+' || e.key === '=') {
      e.preventDefault();
      adjustZoom(-0.55);
    } else if (e.key === '-' || e.key === '_') {
      e.preventDefault();
      adjustZoom(0.55);
    } else if (e.key === '0') {
      e.preventDefault();
      resetCamera();
    }
  };

  const modeTitle =
    mode === 'structure'
      ? '3D-модель: Строение чёрной дыры'
      : mode === 'lensing'
        ? 'Демонстрация: Гравитационное линзирование'
        : 'Симуляция: Путешествие к горизонту событий';

  return (
    <div ref={stageContainerRef} className="relative">
      {/* Резервируем точную высоту в потоке документа при полноэкранном режиме, чтобы скролл не прыгал */}
      {isFullscreen && <div aria-hidden="true" className="h-[340px] sm:h-[440px] lg:h-[520px]" />}

      <div
        role={isFullscreen ? 'dialog' : 'region'}
        aria-modal={isFullscreen ? 'true' : undefined}
        aria-label={modeTitle}
        tabIndex={0}
        onKeyDown={handleStageKeyDown}
        className={
          isFullscreen
            ? 'animate-bh-fullscreen fixed inset-0 z-[60] flex flex-col bg-[#050812]'
            : 'relative flex h-[340px] flex-col overflow-hidden rounded-xl border border-[#24334A] bg-[#050812] focus-visible:outline-2 focus-visible:outline-[#65C7FF] sm:h-[440px] lg:h-[520px]'
        }
      >
        {/* Верхняя панель управления сценой (сплошной фон без backdrop-blur поверх WebGL) */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-b border-[#24334A] bg-[#090F1E] px-3 py-2.5 sm:px-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'structure', label: 'Строение' },
                { id: 'lensing', label: 'Линзирование' },
                { id: 'journey', label: 'Путешествие' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onChangeMode(m.id)}
                className={`min-h-[30px] cursor-pointer rounded px-2.5 py-1 text-[11px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#65C7FF] ${
                  mode === m.id
                    ? 'bg-[#65C7FF] text-[#050812]'
                    : 'bg-[#101A2D] text-[#9BAAC0] hover:text-[#F1F5FC]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => adjustZoom(-0.55)}
              aria-label="Приблизить камеру"
              title="Приблизить (+)"
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-[#24334A] bg-[#101A2D] text-[#F1F5FC] transition-colors hover:border-[#65C7FF] hover:text-[#65C7FF] focus-visible:outline-2 focus-visible:outline-[#65C7FF]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => adjustZoom(0.55)}
              aria-label="Отдалить камеру"
              title="Отдалить (−)"
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-[#24334A] bg-[#101A2D] text-[#F1F5FC] transition-colors hover:border-[#65C7FF] hover:text-[#65C7FF] focus-visible:outline-2 focus-visible:outline-[#65C7FF]"
            >
              <Minus className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={resetCamera}
              aria-label="Сбросить положение камеры"
              title="Сброс камеры (0)"
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md border border-[#24334A] bg-[#101A2D] px-2.5 text-xs font-medium text-[#9BAAC0] transition-colors hover:border-[#65C7FF] hover:text-[#F1F5FC] focus-visible:outline-2 focus-visible:outline-[#65C7FF]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Сброс</span>
            </button>
            <button
              type="button"
              onClick={onToggleFullscreen}
              aria-label={isFullscreen ? 'Выйти из полноэкранного режима' : 'Открыть 3D-лабораторию на весь экран'}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md border border-[#65C7FF]/55 bg-[#101A2D] px-3 text-xs font-semibold text-[#65C7FF] transition-colors hover:bg-[#65C7FF] hover:text-[#050812] focus-visible:outline-2 focus-visible:outline-[#65C7FF]"
            >
              {isFullscreen ? (
                <>
                  <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Закрыть</span>
                </>
              ) : (
                <>
                  <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>На весь экран</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Область WebGL-рендеринга или CSS/SVG fallback */}
        <div className="relative flex-1 overflow-hidden bg-[#050812]">
          {webglFailed ? (
            <BlackHoleFallbackView
              mode={mode}
              showJets={showJets}
              lensingEnabled={lensingEnabled}
              selectedElement={selectedElement}
            />
          ) : (
            <div
              ref={mountRef}
              className="absolute inset-0 cursor-grab active:cursor-grabbing"
            />
          )}

          {/* Ненавязчивая подсказка в углу 3D-окна */}
          <div className="pointer-events-none absolute bottom-2.5 left-3 right-3 flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-[#9BAAC0]/85">
            <span>
              {mode === 'structure'
                ? 'Тяните в сторону для вращения · Нажмите на область модели для выбора'
                : 'Тяните для вращения · Два пальца или +/− для масштаба'}
            </span>
            <span className="hidden sm:inline">Колесо прокрутки свободно для страницы</span>
          </div>
        </div>

        {/* Нижняя панель: специфичные для режима контролы в полном экране + готовые научные ракурсы */}
        {isFullscreen && fullscreenControls && (
          <div className="relative z-10 border-t border-[#24334A] bg-[#090F1E] px-3 py-2 sm:px-4">
            {fullscreenControls}
          </div>
        )}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-t border-[#24334A] bg-[#090F1E] px-3 py-2 sm:px-4">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 font-mono text-[10px] uppercase tracking-wider text-[#9BAAC0]">
              Ракурсы:
            </span>
            {CAMERA_PRESETS.map((preset) => {
              const active = preset.id === activePreset && mode === 'structure';
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyCameraPreset(preset.id)}
                  className={`min-h-[30px] cursor-pointer whitespace-nowrap rounded px-2.5 py-1 text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#65C7FF] ${
                    active
                      ? 'bg-[#65C7FF] font-semibold text-[#050812]'
                      : 'bg-[#101A2D] text-[#9BAAC0] hover:text-[#F1F5FC]'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
