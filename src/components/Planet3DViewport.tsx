import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { CelestialBodyData, CelestialBodyId } from '../data/stellarisData';
import {
  buildPlanetTextureBundle,
  disposeTextureBundle,
  type PlanetTextureBundle,
} from '../utils/planetTextures';

interface Planet3DViewportProps {
  body: CelestialBodyData;
  paused: boolean;
}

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
    const rendererStr = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
    const isSoftwareGl = /SwiftShader|llvmpipe|Software Rasterizer/i.test(rendererStr);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return { supported: true, isSoftwareGl };
  } catch {
    return { supported: false, isSoftwareGl: false };
  }
}

function FallbackCelestialSphere({
  body,
  paused,
}: {
  body: CelestialBodyData;
  paused: boolean;
}) {
  const isSun = body.id === 'sun';
  const hasRings = body.id === 'saturn' || body.id === 'uranus';

  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden select-none">
      {/* Глубокий атмосферный ореол */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute h-[320px] w-[320px] rounded-full sm:h-[400px] sm:w-[400px]"
        style={{
          background: isSun
            ? 'radial-gradient(circle, rgba(245,199,106,0.34) 0%, rgba(245,199,106,0.1) 48%, transparent 72%)'
            : `radial-gradient(circle, ${body.atmosphereColor ?? body.color}2e 0%, transparent 68%)`,
        }}
      />

      <div
        className="relative flex items-center justify-center transition-transform duration-700"
        style={{
          transform: `rotate(${Math.min(Math.max(body.axialTiltDeg, -36), 36)}deg)`,
        }}
      >
        {hasRings && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute h-[112px] w-[340px] rounded-full border-2 sm:h-[136px] sm:w-[430px]"
            style={{
              borderColor: `${body.ringColor ?? '#F5C76A'}88`,
              boxShadow: `0 0 18px ${body.ringColor ?? '#F5C76A'}33, inset 0 0 18px ${body.ringColor ?? '#F5C76A'}22`,
              transform: 'rotateX(72deg)',
            }}
          />
        )}

        <div
          className={`relative h-[210px] w-[210px] overflow-hidden rounded-full sm:h-[268px] sm:w-[268px] ${
            paused ? '' : 'animate-galaxy-spin'
          }`}
          style={{
            background: isSun
              ? 'radial-gradient(circle at 35% 35%, #FFF6D6 0%, #F5C76A 45%, #E07A2E 85%, #9B4316 100%)'
              : `radial-gradient(circle at 32% 30%, #F1F5FC44 0%, ${body.color} 38%, #070C1A 92%)`,
            boxShadow: isSun
              ? '0 0 60px rgba(245, 199, 106, 0.55), inset 0 0 28px rgba(255, 240, 190, 0.45)'
              : `inset -26px -22px 48px rgba(5, 8, 18, 0.84), 0 0 36px ${body.color}30`,
            animationDuration: '46s',
          }}
        >
          {/* Текстурные полосы / детали поверхности в 2D fallback */}
          <div
            aria-hidden="true"
            className="absolute inset-0 opacity-35"
            style={{
              backgroundImage: isSun
                ? 'radial-gradient(circle at 48% 42%, rgba(255,250,220,0.45), transparent 45%)'
                : 'repeating-linear-gradient(174deg, rgba(255,255,255,0.16) 0px, rgba(255,255,255,0.16) 10px, rgba(5,8,18,0.14) 10px, rgba(5,8,18,0.14) 24px)',
            }}
          />
        </div>
      </div>
    </div>
  );
}

export function Planet3DViewport({ body, paused }: Planet3DViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const bodyRef = useRef(body);
  const pausedRef = useRef(paused);

  const applyBodyToSceneRef = useRef<((nextBody: CelestialBodyData) => void) | null>(null);

  bodyRef.current = body;
  pausedRef.current = paused;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const { supported, isSoftwareGl } = detectSoftwareGl();
    if (!supported) {
      setWebglFailed(true);
      return;
    }

    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let prefersReducedMotion = reducedMotionQuery.matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: isSoftwareGl ? 'default' : 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const dprCap = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dprCap);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.setClearColor(0x050812, 0);

    const canvas = renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.outline = 'none';
    container.innerHTML = '';
    container.appendChild(canvas);

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
    camera.position.set(0, 0.14, 4.15);
    camera.lookAt(0, 0, 0);

    // Освещение сцены: единый RoomEnvironment + направленный солнечный свет и мягкая космическая подсветка
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const keyLight = new THREE.DirectionalLight(0xfff5e2, 2.9);
    keyLight.position.set(5.2, 2.4, 4.4);
    scene.add(keyLight);

    const hemiLight = new THREE.HemisphereLight(0x65c7ff, 0x070b18, 0.34);
    scene.add(hemiLight);

    const rimLight = new THREE.DirectionalLight(0x65c7ff, 0.62);
    rimLight.position.set(-4.5, -1.6, -4.8);
    scene.add(rimLight);

    const sunFillLight = new THREE.AmbientLight(0xfff1cf, 0);
    scene.add(sunFillLight);

    // Фоновое звёздное поле в 3D
    const starCount = isSoftwareGl ? 200 : 340;
    const starPositions = new Float32Array(starCount * 3);
    const starColors = new Float32Array(starCount * 3);
    const palette = [
      new THREE.Color('#F1F5FC'),
      new THREE.Color('#65C7FF'),
      new THREE.Color('#55E6D0'),
      new THREE.Color('#F5C76A'),
    ];

    for (let i = 0; i < starCount; i += 1) {
      const r = 10 + ((i * 73) % 18);
      const theta = ((i * 137.5) % 360) * (Math.PI / 180);
      const phi = Math.acos(1 - 2 * ((i + 0.5) / starCount));
      starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = r * Math.cos(phi);
      starPositions[i * 3 + 2] = -Math.abs(r * Math.sin(phi) * Math.sin(theta)) - 4;

      const c = palette[i % palette.length];
      starColors[i * 3] = c.r;
      starColors[i * 3 + 1] = c.g;
      starColors[i * 3 + 2] = c.b;
    }

    const starGeometry = new THREE.BufferGeometry();
    starGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    starGeometry.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
    const starMaterial = new THREE.PointsMaterial({
      size: 0.07,
      vertexColors: true,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    const starPoints = new THREE.Points(starGeometry, starMaterial);
    scene.add(starPoints);

    // Корневая группа небесного тела: наклон оси + вращение вокруг своей оси
    const tiltGroup = new THREE.Group();
    scene.add(tiltGroup);

    const spinGroup = new THREE.Group();
    tiltGroup.add(spinGroup);

    const segs = isSoftwareGl ? 40 : 64;
    const sphereGeo = new THREE.SphereGeometry(1, segs, Math.round(segs * 0.75));
    const cloudGeo = new THREE.SphereGeometry(1.018, segs, Math.round(segs * 0.75));
    const atmoGeo = new THREE.SphereGeometry(1.075, 48, 36);
    const coronaGeo = new THREE.SphereGeometry(1.22, 48, 36);
    const saturnRingGeo = new THREE.RingGeometry(1.32, 2.34, 96);
    const uranusRingGeo = new THREE.RingGeometry(1.38, 1.78, 84);

    const planetMaterial = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.78,
      metalness: 0.04,
      envMapIntensity: 0.35,
    });
    const planetMesh = new THREE.Mesh(sphereGeo, planetMaterial);
    spinGroup.add(planetMesh);

    const cloudMaterial = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      roughness: 0.9,
      metalness: 0,
      depthWrite: false,
    });
    const cloudMesh = new THREE.Mesh(cloudGeo, cloudMaterial);
    cloudMesh.visible = false;
    spinGroup.add(cloudMesh);

    const atmoMaterial = new THREE.MeshBasicMaterial({
      color: 0x65c7ff,
      transparent: true,
      opacity: 0.12,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const atmoMesh = new THREE.Mesh(atmoGeo, atmoMaterial);
    tiltGroup.add(atmoMesh);

    const coronaMaterial = new THREE.MeshBasicMaterial({
      color: 0xf5c76a,
      transparent: true,
      opacity: 0.16,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const coronaMesh = new THREE.Mesh(coronaGeo, coronaMaterial);
    coronaMesh.visible = false;
    tiltGroup.add(coronaMesh);

    const ringMaterial = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      roughness: 0.72,
      metalness: 0.02,
      depthWrite: false,
    });
    const saturnRingMesh = new THREE.Mesh(saturnRingGeo, ringMaterial);
    saturnRingMesh.rotation.x = Math.PI * 0.5;
    saturnRingMesh.visible = false;
    tiltGroup.add(saturnRingMesh);

    const uranusRingMesh = new THREE.Mesh(uranusRingGeo, ringMaterial);
    uranusRingMesh.rotation.x = Math.PI * 0.5;
    uranusRingMesh.visible = false;
    tiltGroup.add(uranusRingMesh);

    const texWidth = isSoftwareGl || window.innerWidth < 768 ? 512 : 768;
    const texHeight = texWidth / 2;
    const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
    const textureCache = new Map<CelestialBodyId, PlanetTextureBundle>();

    const getBundle = (id: CelestialBodyId) => {
      let bundle = textureCache.get(id);
      if (!bundle) {
        bundle = buildPlanetTextureBundle(id, texWidth, texHeight, maxAniso);
        textureCache.set(id, bundle);
      }
      return bundle;
    };

    let targetScale = 1;
    let currentScale = 0.86;
    let targetTiltRad = 0;
    let currentTiltRad = 0;
    let dragYawOffset = 0;
    let dragPitchOffset = 0;
    let isDragging = false;
    let lastPointerX = 0;
    let lastPointerY = 0;
    let transitionProgress = 1;

    const applyBodyToScene = (nextBody: CelestialBodyData) => {
      const bundle = getBundle(nextBody.id);
      const isSun = nextBody.id === 'sun';
      const hasSaturnRing = nextBody.id === 'saturn';
      const hasUranusRing = nextBody.id === 'uranus';

      planetMaterial.map = bundle.surfaceMap;
      planetMaterial.bumpMap = bundle.bumpMap ?? null;
      planetMaterial.bumpScale = nextBody.id === 'mercury' ? 0.025 : nextBody.id === 'mars' ? 0.018 : 0.012;
      planetMaterial.emissiveMap = isSun ? bundle.surfaceMap : null;
      planetMaterial.emissive.set(isSun ? '#F5C76A' : '#000000');
      planetMaterial.emissiveIntensity = isSun ? 1.05 : 0;
      planetMaterial.roughness = isSun ? 0.95 : nextBody.id === 'earth' ? 0.58 : 0.82;
      planetMaterial.needsUpdate = true;

      sunFillLight.intensity = isSun ? 1.15 : 0;
      keyLight.intensity = isSun ? 1.35 : 2.9;

      if (bundle.cloudMap && nextBody.id === 'earth') {
        cloudMaterial.map = bundle.cloudMap;
        cloudMaterial.needsUpdate = true;
        cloudMesh.visible = true;
      } else {
        cloudMesh.visible = false;
      }

      if ((hasSaturnRing || hasUranusRing) && bundle.ringMap) {
        ringMaterial.map = bundle.ringMap;
        ringMaterial.opacity = hasSaturnRing ? 0.95 : 0.72;
        ringMaterial.needsUpdate = true;
        saturnRingMesh.visible = hasSaturnRing;
        uranusRingMesh.visible = hasUranusRing;
      } else {
        saturnRingMesh.visible = false;
        uranusRingMesh.visible = false;
      }

      if (nextBody.atmosphereColor) {
        atmoMaterial.color.set(nextBody.atmosphereColor);
        atmoMaterial.opacity = isSun ? 0.22 : nextBody.id === 'earth' ? 0.16 : 0.1;
        atmoMesh.visible = true;
      } else {
        atmoMesh.visible = false;
      }

      coronaMesh.visible = isSun;

      // Масштаб и камера подстраиваются так, чтобы кольца Сатурна или крупный шар полностью помещались в кадре
      targetScale = hasSaturnRing ? 0.86 : isSun ? 1.06 : 1.0;
      currentScale = targetScale * 0.88;
      transitionProgress = 0;

      // Визуальный наклон оси (для Венеры 177° не переворачиваем текстуру вверх ногами, а учитываем ретроградную скорость)
      const clampedTilt =
        nextBody.id === 'venus' ? 2.6 : Math.min(nextBody.axialTiltDeg, 98);
      targetTiltRad = THREE.MathUtils.degToRad(clampedTilt);
      if (Math.abs(currentTiltRad - targetTiltRad) > 1.2) {
        currentTiltRad = targetTiltRad;
      }

      // Лёгкий естественный наклон обзора вниз, чтобы кольца Сатурна и Урана выглядели объёмно
      camera.position.set(0, hasSaturnRing || hasUranusRing ? 0.56 : 0.16, 4.15);
      camera.lookAt(0, 0, 0);
    };

    applyBodyToSceneRef.current = applyBodyToScene;
    applyBodyToScene(bodyRef.current);

    const updateSize = () => {
      if (!container) return;
      const w = Math.max(container.clientWidth, 1);
      const h = Math.max(container.clientHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    updateSize();

    const resizeObserver = new ResizeObserver(() => {
      updateSize();
    });
    resizeObserver.observe(container);

    // Ненавязчивое интерактивное вращение сферы перетаскиванием
    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      isDragging = true;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      const dx = e.clientX - lastPointerX;
      const dy = e.clientY - lastPointerY;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
      dragYawOffset += dx * 0.008;
      dragPitchOffset = THREE.MathUtils.clamp(dragPitchOffset + dy * 0.005, -0.55, 0.55);
    };
    const onPointerUp = () => {
      isDragging = false;
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    let rafId = 0;
    let timeoutId = 0;
    let disposed = false;
    let contextLost = false;
    let lastTime = performance.now();

    const renderFrame = (now: number) => {
      if (disposed || contextLost) return;

      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const active = bodyRef.current;
      const animateActive = !pausedRef.current && !prefersReducedMotion && !document.hidden;

      if (animateActive) {
        spinGroup.rotation.y += active.rotationSpeed * dt;
        if (cloudMesh.visible) {
          cloudMesh.rotation.y += 0.075 * dt;
        }
        starPoints.rotation.y += 0.008 * dt;
      }

      if (!isDragging) {
        dragPitchOffset *= Math.pow(0.92, dt * 60);
      }

      currentTiltRad = THREE.MathUtils.lerp(currentTiltRad, targetTiltRad, 1 - Math.exp(-8 * dt));
      if (transitionProgress < 1) {
        transitionProgress = Math.min(1, transitionProgress + dt * 3.2);
      }
      const easeScale = 1 - Math.pow(1 - transitionProgress, 3);
      currentScale = THREE.MathUtils.lerp(currentScale, targetScale, easeScale * 0.35 + 0.15);

      tiltGroup.rotation.z = -currentTiltRad;
      tiltGroup.rotation.x = 0.12 + dragPitchOffset;
      tiltGroup.rotation.y = dragYawOffset;
      tiltGroup.scale.setScalar(currentScale);

      renderer.render(scene, camera);

      if (!prefersReducedMotion && !document.hidden) {
        if (isSoftwareGl) {
          timeoutId = window.setTimeout(() => {
            rafId = window.requestAnimationFrame(renderFrame);
          }, 16);
        } else {
          rafId = window.requestAnimationFrame(renderFrame);
        }
      }
    };

    const startLoop = () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timeoutId);
      lastTime = performance.now();
      rafId = window.requestAnimationFrame(renderFrame);
    };

    const onVisibilityChange = () => {
      if (!document.hidden && !prefersReducedMotion && !disposed) {
        startLoop();
      }
    };
    const onReducedMotionChange = (e: MediaQueryListEvent) => {
      prefersReducedMotion = e.matches;
      startLoop();
    };
    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
      setWebglFailed(true);
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    reducedMotionQuery.addEventListener('change', onReducedMotionChange);
    canvas.addEventListener('webglcontextlost', onContextLost);

    startLoop();

    return () => {
      disposed = true;
      applyBodyToSceneRef.current = null;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timeoutId);
      resizeObserver.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      reducedMotionQuery.removeEventListener('change', onReducedMotionChange);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);

      textureCache.forEach((bundle) => disposeTextureBundle(bundle));
      textureCache.clear();

      sphereGeo.dispose();
      cloudGeo.dispose();
      atmoGeo.dispose();
      coronaGeo.dispose();
      saturnRingGeo.dispose();
      uranusRingGeo.dispose();
      starGeometry.dispose();

      planetMaterial.dispose();
      cloudMaterial.dispose();
      atmoMaterial.dispose();
      coronaMaterial.dispose();
      ringMaterial.dispose();
      starMaterial.dispose();

      envTarget.dispose();
      renderer.dispose();
      container.innerHTML = '';
    };
  }, []);

  useEffect(() => {
    if (!webglFailed && applyBodyToSceneRef.current) {
      applyBodyToSceneRef.current(body);
    }
  }, [body, webglFailed]);

  if (webglFailed) {
    return <FallbackCelestialSphere body={body} paused={paused} />;
  }

  return (
    <div className="relative h-full w-full select-none">
      <div
        ref={mountRef}
        aria-label={`Трёхмерная модель объекта ${body.name}`}
        className="absolute inset-0 cursor-grab active:cursor-grabbing"
      />
    </div>
  );
}
