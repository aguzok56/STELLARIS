import { useEffect, useRef, type MutableRefObject } from 'react';
import * as THREE from 'three';
import type {
  AtomicSystemCommitPayload,
  BodyPositionsXZ,
  OrbitalTimeScale,
  QualityTier,
  SpeedPresetId,
  StarSystemConfig,
  StarSystemId,
} from '../utils/expeditionTypes';
import {
  SOLAR_SYSTEM_CONFIG,
  detectWebGLAndSoftwareGl,
  getInitialExpeditionQualityTier,
  getMaxDprForTier,
  getRegisteredSystemConfig,
} from '../utils/solarExpeditionConfig';
import { createExpeditionScene } from '../utils/solarExpeditionScene';
import {
  createSolarFreeCameraController,
  type FlightMode,
  type MinimapFrameSnapshot,
  type SolarFreeCameraController,
} from '../utils/solarFreeCamera';
import { buildPlanetTextureBundle } from '../utils/planetTextures';
import { createSceneTextureLease } from '../utils/solarTextureWarmup';
import {
  SystemSwitchManager,
  type SwitchSystemPrepareOptions,
} from '../utils/systemSwitchManager';
import { buildTrappistTextureBundle } from '../utils/trappistTextures';

export type { BodyPositionsXZ };

export interface ExpeditionControllerHandle {
  focusBody: (bodyId: string) => void;
  returnToStarOverview: () => void;
  setLockOn: (enabled: boolean, bodyId?: string | null) => void;
  switchSystem: (
    nextConfig: StarSystemConfig,
    options?: SwitchSystemPrepareOptions
  ) => { ok: boolean; error?: unknown };
  setMobileStick: (x: number, y: number) => void;
  setMobileVertical: (v: number) => void;
  requestPointerLock: () => void;
  exitPointerLock: () => void;
  getRendererMemoryInfo: () => { textures: number; geometries: number } | null;
}

export type WebGLErrorKind = 'unsupported' | 'context-lost' | null;

interface SolarExpeditionCanvasProps {
  initialSystemId?: StarSystemId;
  selectedBodyId: string;
  orbitsPaused: boolean;
  orbitalTimeScale: OrbitalTimeScale;
  orbitsVisible: boolean;
  speedPreset: SpeedPresetId;
  controllerRef: MutableRefObject<ExpeditionControllerHandle | null>;
  onPointerLockChange: (locked: boolean) => void;
  onFlightModeChange: (mode: FlightMode) => void;
  onHoveredBodyChange: (bodyId: string | null) => void;
  onPickBody: (bodyId: string) => void;
  onSystemCommitted: (payload: AtomicSystemCommitPayload) => void;
  onTelemetryFrame: (
    snapshot: MinimapFrameSnapshot,
    bodyPositions: BodyPositionsXZ,
    systemConfig: StarSystemConfig
  ) => void;
  onWebglError: (err: WebGLErrorKind) => void;
}

export function SolarExpeditionCanvas({
  initialSystemId = 'solar',
  selectedBodyId,
  orbitsPaused,
  orbitalTimeScale,
  orbitsVisible,
  speedPreset,
  controllerRef,
  onPointerLockChange,
  onFlightModeChange,
  onHoveredBodyChange,
  onPickBody,
  onSystemCommitted,
  onTelemetryFrame,
  onWebglError,
}: SolarExpeditionCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const switchManagerRef = useRef<SystemSwitchManager | null>(null);
  const cameraCtrlRef = useRef<SolarFreeCameraController | null>(null);
  const initialSystemIdRef = useRef<StarSystemId>(initialSystemId);

  // Стабильные refs против устаревших замыканий внутри единого useEffect(..., [])
  const settingsRef = useRef({
    selectedBodyId,
    orbitsPaused,
    orbitalTimeScale,
    orbitsVisible,
    speedPreset,
  });
  settingsRef.current = {
    selectedBodyId,
    orbitsPaused,
    orbitalTimeScale,
    orbitsVisible,
    speedPreset,
  };

  const callbacksRef = useRef({
    onPointerLockChange,
    onFlightModeChange,
    onHoveredBodyChange,
    onPickBody,
    onSystemCommitted,
    onTelemetryFrame,
    onWebglError,
  });
  callbacksRef.current = {
    onPointerLockChange,
    onFlightModeChange,
    onHoveredBodyChange,
    onPickBody,
    onSystemCommitted,
    onTelemetryFrame,
    onWebglError,
  };

  // Синхронизация дискретных визуальных флагов без пересоздания WebGLRenderer
  useEffect(() => {
    switchManagerRef.current
      ?.getActiveHandle()
      ?.sceneHandle.setOrbitsVisible(orbitsVisible);
  }, [orbitsVisible]);

  useEffect(() => {
    switchManagerRef.current
      ?.getActiveHandle()
      ?.sceneHandle.setSelectedBody(selectedBodyId);
  }, [selectedBodyId]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const probe = detectWebGLAndSoftwareGl();
    if (!probe.supported) {
      callbacksRef.current.onWebglError('unsupported');
      return;
    }

    let tier: QualityTier = getInitialExpeditionQualityTier(probe.isSoftwareGl);
    let disposed = false;

    const width = Math.max(1, container.clientWidth || window.innerWidth);
    const height = Math.max(1, container.clientHeight || window.innerHeight);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: tier !== 'low',
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      callbacksRef.current.onWebglError('unsupported');
      return;
    }

    const applyRendererResolution = (w: number, h: number, currentTier: QualityTier) => {
      const maxDpr = getMaxDprForTier(currentTier);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
      renderer.setSize(w, h, false);
    };

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    applyRendererResolution(width, height, tier);
    container.appendChild(renderer.domElement);

    const initialConfig =
      getRegisteredSystemConfig(initialSystemIdRef.current) ?? SOLAR_SYSTEM_CONFIG;

    const switchManager = new SystemSwitchManager({
      createScene: (config, activeTier) => createExpeditionScene(renderer, activeTier, config),
      createTextureLease: (config) =>
        createSceneTextureLease({
          systemId: config.id,
          textureType: config.textureVariant ?? 'standard',
          bodyIds: config.priorityWarmupOrder,
          buildBundle: (bodyId, widthPx, heightPx, aniso, sysId, textureType) =>
            sysId === 'trappist-1'
              ? buildTrappistTextureBundle(bodyId, widthPx, heightPx, aniso)
              : buildPlanetTextureBundle(
                  bodyId,
                  widthPx,
                  heightPx,
                  aniso,
                  sysId,
                  textureType
                ),
        }),
    });
    switchManagerRef.current = switchManager;

    const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    const initialHandle = switchManager.mountInitialSystem(
      initialConfig,
      tier,
      maxAniso
    );
    initialHandle.sceneHandle.setOrbitsVisible(settingsRef.current.orbitsVisible);
    initialHandle.sceneHandle.setSelectedBody(settingsRef.current.selectedBodyId);

    const cameraCtrl = createSolarFreeCameraController(width / height, initialConfig);
    cameraCtrlRef.current = cameraCtrl;

    // Предвыделенные объекты для raycasting (прицел и клик по сцене) без GC-аллокаций
    const raycaster = new THREE.Raycaster();
    const centerNdc = new THREE.Vector2(0, 0);
    const pointerNdc = new THREE.Vector2(0, 0);
    const raycastHits: THREE.Intersection[] = [];
    let lastHoveredBodyId: string | null = null;

    const performRaycast = (ndc: THREE.Vector2): string | null => {
      const active = switchManager.getActiveHandle();
      if (!active || active.sceneHandle.hitMeshes.length === 0) return null;
      raycastHits.length = 0;
      raycaster.setFromCamera(ndc, cameraCtrl.camera);
      raycaster.intersectObjects(active.sceneHandle.hitMeshes, false, raycastHits);
      if (raycastHits.length > 0) {
        const picked = raycastHits[0].object.userData?.bodyId;
        if (typeof picked === 'string') {
          return picked;
        }
      }
      return null;
    };

    // Внешний контроллер для HUD без пересоздания WebGLRenderer
    controllerRef.current = {
      focusBody(bodyId) {
        const active = switchManager.getActiveHandle();
        active?.sceneHandle.setSelectedBody(bodyId);
        cameraCtrl.focusBody(bodyId);
        callbacksRef.current.onFlightModeChange('gliding');
      },
      returnToStarOverview() {
        cameraCtrl.returnToSunOverview();
        callbacksRef.current.onFlightModeChange('sun-return');
      },
      setLockOn(enabled, bodyId) {
        cameraCtrl.setLockOn(enabled, bodyId ?? settingsRef.current.selectedBodyId);
        callbacksRef.current.onFlightModeChange(cameraCtrl.getFlightMode());
      },
      switchSystem(nextConfig, options) {
        const currentAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
        const res = switchManager.switchSystem(nextConfig, tier, currentAniso, options);
        return res.ok ? { ok: true } : { ok: false, error: res.error };
      },
      setMobileStick(x, y) {
        cameraCtrl.setMobileStick(x, y);
      },
      setMobileVertical(v) {
        cameraCtrl.setMobileVertical(v);
      },
      requestPointerLock() {
        try {
          renderer.domElement.requestPointerLock?.();
        } catch {
          // В некоторых iframe Pointer Lock ограничен — работает drag-обзор
        }
      },
      exitPointerLock() {
        if (document.pointerLockElement === renderer.domElement) {
          document.exitPointerLock?.();
        }
      },
      getRendererMemoryInfo() {
        return {
          textures: renderer.info.memory.textures,
          geometries: renderer.info.memory.geometries,
        };
      },
    };

    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let prefersReducedMotion = reducedMotionQuery.matches;

    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (
        e.code === 'Space' ||
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight'
      ) {
        e.preventDefault();
      }
      cameraCtrl.handleKeyDown(e);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      cameraCtrl.handleKeyUp(e);
    };

    const onWindowBlur = () => {
      cameraCtrl.clearInputs();
    };

    const onPointerLockChangeEvent = () => {
      const locked = document.pointerLockElement === renderer.domElement;
      if (!locked) {
        cameraCtrl.clearInputs();
      }
      callbacksRef.current.onPointerLockChange(locked);
    };

    const onPointerLockError = () => {
      callbacksRef.current.onPointerLockChange(false);
    };

    // Мышь + резервный drag-обзор + raycast клик для выбора тела
    let activeDragPointerId: number | null = null;
    let downClientX = 0;
    let downClientY = 0;
    let lastPointerX = 0;
    let lastPointerY = 0;
    let dragPointerType = 'mouse';

    const onCanvasPointerDown = (e: PointerEvent) => {
      downClientX = e.clientX;
      downClientY = e.clientY;
      if (document.pointerLockElement === renderer.domElement) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      activeDragPointerId = e.pointerId;
      dragPointerType = e.pointerType;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
      try {
        renderer.domElement.setPointerCapture(e.pointerId);
      } catch {
        // Игнорируем если pointer capture недоступен
      }
    };

    const onCanvasPointerMove = (e: PointerEvent) => {
      if (document.pointerLockElement === renderer.domElement) {
        cameraCtrl.addLookDelta(e.movementX, e.movementY, false);
        return;
      }
      if (activeDragPointerId !== e.pointerId) return;
      const dx = e.clientX - lastPointerX;
      const dy = e.clientY - lastPointerY;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
      cameraCtrl.addLookDelta(dx, dy, dragPointerType !== 'mouse');
    };

    const onCanvasPointerUp = (e: PointerEvent) => {
      const isPointerLocked = document.pointerLockElement === renderer.domElement;
      const movedPx = Math.hypot(e.clientX - downClientX, e.clientY - downClientY);

      if (isPointerLocked && e.button === 0) {
        const picked = performRaycast(centerNdc);
        if (picked) {
          switchManager.getActiveHandle()?.sceneHandle.setSelectedBody(picked);
          callbacksRef.current.onPickBody(picked);
        }
      } else if (activeDragPointerId === e.pointerId) {
        if (movedPx < 5) {
          const rect = renderer.domElement.getBoundingClientRect();
          if (rect.width > 0 && rect.height > 0) {
            pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
            pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
            const picked = performRaycast(pointerNdc);
            if (picked) {
              switchManager.getActiveHandle()?.sceneHandle.setSelectedBody(picked);
              callbacksRef.current.onPickBody(picked);
            }
          }
        }
      }

      if (activeDragPointerId === e.pointerId) {
        activeDragPointerId = null;
        try {
          if (renderer.domElement.hasPointerCapture(e.pointerId)) {
            renderer.domElement.releasePointerCapture(e.pointerId);
          }
        } catch {
          // ignore
        }
      }
    };

    const stopCanvasDrag = (e: PointerEvent) => {
      if (activeDragPointerId === e.pointerId) {
        activeDragPointerId = null;
        try {
          if (renderer.domElement.hasPointerCapture(e.pointerId)) {
            renderer.domElement.releasePointerCapture(e.pointerId);
          }
        } catch {
          // ignore
        }
      }
    };

    const handleResize = () => {
      if (disposed || !container) return;
      const nextW = Math.max(1, container.clientWidth || window.innerWidth);
      const nextH = Math.max(1, container.clientHeight || window.innerHeight);
      cameraCtrl.camera.aspect = nextW / nextH;
      cameraCtrl.camera.updateProjectionMatrix();
      applyRendererResolution(nextW, nextH, tier);
    };

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    const onReducedMotionChange = (e: MediaQueryListEvent) => {
      prefersReducedMotion = e.matches;
    };

    let rafId = 0;
    let lastNow = performance.now();
    let lastTelemetrySent = 0;
    let slowFramesStreak = 0;

    const telemetrySnapshot: MinimapFrameSnapshot = {
      camX: 0,
      camZ: 0,
      dirX: 0,
      dirZ: -1,
      horizLen: 1,
      fallbackYaw: 0,
      speedUnitsPerSec: 0,
      starDistanceUnits: 0,
      inBoundaryWarning: false,
      atBoundaryLimit: false,
    };
    const tmpWorldPos = new THREE.Vector3();

    const frameLoop = (now: number) => {
      if (disposed) return;

      if (document.hidden) {
        rafId = 0;
        return;
      }

      const rawDtMs = now - lastNow;
      lastNow = now;
      const dt = Math.min(Math.max(rawDtMs / 1000, 0.0001), 0.05);

      if (rawDtMs > 34 && tier !== 'low') {
        slowFramesStreak += 1;
        if (slowFramesStreak >= 45) {
          slowFramesStreak = 0;
          tier = tier === 'high' ? 'medium' : 'low';
          handleResize();
        }
      } else {
        slowFramesStreak = Math.max(0, slowFramesStreak - 1);
      }

      // Атомарный Commit на границе кадра до рендера новой сцены
      if (switchManager.isPendingReadyToCommit()) {
        const commitPayload = switchManager.commitPendingOnFrameBoundary();
        if (commitPayload) {
          const committedActive = switchManager.getActiveHandle();
          cameraCtrl.resetForSystem(commitPayload.systemConfig);
          if (committedActive) {
            committedActive.sceneHandle.setOrbitsVisible(settingsRef.current.orbitsVisible);
            committedActive.sceneHandle.setSelectedBody(commitPayload.selectedBodyId);
          }
          lastHoveredBodyId = null;
          callbacksRef.current.onHoveredBodyChange(null);
          callbacksRef.current.onFlightModeChange('free');
          callbacksRef.current.onSystemCommitted(commitPayload);
          lastTelemetrySent = 0;
        }
      }

      const activeHandle = switchManager.getActiveHandle();
      if (!activeHandle) {
        rafId = window.requestAnimationFrame(frameLoop);
        return;
      }

      const currentSettings = settingsRef.current;
      const effectiveOrbitScale = currentSettings.orbitsPaused
        ? 0
        : currentSettings.orbitalTimeScale;

      cameraCtrl.capturePreStepState(activeHandle.sceneHandle);
      activeHandle.sceneHandle.update(
        dt,
        currentSettings.orbitsPaused,
        currentSettings.orbitalTimeScale,
        prefersReducedMotion,
        cameraCtrl.camera.position
      );

      cameraCtrl.update(
        dt,
        activeHandle.sceneHandle,
        currentSettings.speedPreset,
        (mode) => callbacksRef.current.onFlightModeChange(mode),
        effectiveOrbitScale
      );

      renderer.render(activeHandle.sceneHandle.scene, cameraCtrl.camera);

      // Троттлинг телеметрии, прицела-raycasting и координат миникарты (~18 Гц)
      if (now - lastTelemetrySent >= 55) {
        lastTelemetrySent = now;

        const nextHovered = performRaycast(centerNdc);
        if (nextHovered !== lastHoveredBodyId) {
          lastHoveredBodyId = nextHovered;
          activeHandle.sceneHandle.setHoveredBody(nextHovered);
          callbacksRef.current.onHoveredBodyChange(nextHovered);
        }

        cameraCtrl.fillMinimapSnapshot(telemetrySnapshot, activeHandle.config);
        const bodies = activeHandle.config.bodies;
        for (let i = 0; i < bodies.length; i += 1) {
          const bId = bodies[i].id;
          activeHandle.sceneHandle.getBodyWorldPosition(bId, tmpWorldPos);
          if (!activeHandle.bodyPositions[bId]) {
            activeHandle.bodyPositions[bId] = { x: tmpWorldPos.x, z: tmpWorldPos.z };
          } else {
            activeHandle.bodyPositions[bId].x = tmpWorldPos.x;
            activeHandle.bodyPositions[bId].z = tmpWorldPos.z;
          }
        }
        callbacksRef.current.onTelemetryFrame(
          telemetrySnapshot,
          activeHandle.bodyPositions,
          activeHandle.config
        );
      }

      rafId = window.requestAnimationFrame(frameLoop);
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        cameraCtrl.clearInputs();
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (!disposed && !rafId) {
        lastNow = performance.now();
        rafId = window.requestAnimationFrame(frameLoop);
      }
    };

    const onWebglContextLost = (e: Event) => {
      e.preventDefault();
      cameraCtrl.clearInputs();
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      callbacksRef.current.onWebglError('context-lost');
    };

    const onWebglContextRestored = () => {
      if (disposed) return;
      callbacksRef.current.onWebglError(null);
      lastNow = performance.now();
      if (!rafId && !document.hidden) {
        rafId = window.requestAnimationFrame(frameLoop);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);
    window.addEventListener('orientationchange', handleResize);
    document.addEventListener('visibilitychange', onVisibilityChange);
    document.addEventListener('pointerlockchange', onPointerLockChangeEvent);
    document.addEventListener('pointerlockerror', onPointerLockError);
    reducedMotionQuery.addEventListener('change', onReducedMotionChange);

    const domEl = renderer.domElement;
    domEl.addEventListener('pointerdown', onCanvasPointerDown);
    domEl.addEventListener('pointermove', onCanvasPointerMove);
    domEl.addEventListener('pointerup', onCanvasPointerUp);
    domEl.addEventListener('pointercancel', stopCanvasDrag);
    domEl.addEventListener('lostpointercapture', stopCanvasDrag);
    domEl.addEventListener('webglcontextlost', onWebglContextLost);
    domEl.addEventListener('webglcontextrestored', onWebglContextRestored);

    if (!document.hidden) {
      lastNow = performance.now();
      rafId = window.requestAnimationFrame(frameLoop);
    }

    return () => {
      disposed = true;
      controllerRef.current = null;
      switchManagerRef.current = null;
      cameraCtrlRef.current = null;

      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
      resizeObserver.disconnect();

      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
      window.removeEventListener('orientationchange', handleResize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      document.removeEventListener('pointerlockchange', onPointerLockChangeEvent);
      document.removeEventListener('pointerlockerror', onPointerLockError);
      reducedMotionQuery.removeEventListener('change', onReducedMotionChange);

      domEl.removeEventListener('pointerdown', onCanvasPointerDown);
      domEl.removeEventListener('pointermove', onCanvasPointerMove);
      domEl.removeEventListener('pointerup', onCanvasPointerUp);
      domEl.removeEventListener('pointercancel', stopCanvasDrag);
      domEl.removeEventListener('lostpointercapture', stopCanvasDrag);
      domEl.removeEventListener('webglcontextlost', onWebglContextLost);
      domEl.removeEventListener('webglcontextrestored', onWebglContextRestored);

      if (document.pointerLockElement === domEl) {
        document.exitPointerLock?.();
      }

      switchManager.disposeAll();
      renderer.dispose();
      if (domEl.parentNode === container) {
        container.removeChild(domEl);
      }
    };
  }, [controllerRef]);

  return (
    <div
      ref={mountRef}
      className="absolute inset-0 cursor-crosshair touch-none select-none bg-[#040711]"
    />
  );
}
