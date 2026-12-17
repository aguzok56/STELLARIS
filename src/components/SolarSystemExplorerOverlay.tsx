import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ArrowLeft } from 'lucide-react';
import type { CelestialBodyId } from '../data/stellarisData';
import type {
  AtomicSystemCommitPayload,
  BodyPositionsXZ,
  OrbitalTimeScale,
  SpeedPresetId,
  StarSystemConfig,
  StarSystemId,
} from '../utils/expeditionTypes';
import {
  getAvailableSystemConfigs,
  getRegisteredSystemConfig,
} from '../utils/solarExpeditionConfig';
import type { FlightMode, MinimapFrameSnapshot } from '../utils/solarFreeCamera';
import {
  SolarExpeditionCanvas,
  type ExpeditionControllerHandle,
  type WebGLErrorKind,
} from './SolarExpeditionCanvas';
import { SolarExpeditionHUD, type TelemetryDomRefs } from './SolarExpeditionHUD';
import { updateMinimapDomNodes, type MinimapDomRefs } from './SolarMinimap2D';

interface SolarSystemExplorerOverlayProps {
  initialBodyId?: CelestialBodyId | string;
  initialSystemId?: StarSystemId;
  onClose: () => void;
}

function detectTouchViewport(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(pointer: coarse)').matches ||
    navigator.maxTouchPoints > 0 ||
    window.innerWidth < 768
  );
}

function detectCompactStartLayout(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerWidth < 1024 || window.innerHeight <= 540;
}

export function SolarSystemExplorerOverlay({
  initialBodyId = 'sun',
  initialSystemId = 'solar',
  onClose,
}: SolarSystemExplorerOverlayProps) {
  // Единый атомарный снимок активной системы + выбранного тела для исключения рассинхронизации UI и 3D-сцены при Commit
  const [committedSystem, setCommittedSystem] = useState<{
    systemConfig: StarSystemConfig;
    selectedBodyId: string;
    generationToken: number;
  }>(() => {
    const initialConfig = getRegisteredSystemConfig(initialSystemId);
    const hasInitialBody = initialConfig.bodies.some((b) => b.id === initialBodyId);
    return {
      systemConfig: initialConfig,
      selectedBodyId: hasInitialBody ? initialBodyId : initialConfig.primaryStarId,
      generationToken: 1,
    };
  });

  const committedSystemRef = useRef(committedSystem);
  committedSystemRef.current = committedSystem;

  const availableSystems = useMemo(
    () => getAvailableSystemConfigs(),
    [committedSystem.generationToken]
  );

  const [hoveredBodyId, setHoveredBodyId] = useState<string | null>(null);
  const [isSystemSwitching, setIsSystemSwitching] = useState(false);
  const [switchError, setSwitchError] = useState<string | null>(null);

  const [hudHidden, setHudHidden] = useState(false);
  const [infoCardOpen, setInfoCardOpen] = useState(() => !detectCompactStartLayout());
  const [minimapOpen, setMinimapOpen] = useState(() => !detectCompactStartLayout());
  const [orbitsVisible, setOrbitsVisible] = useState(true);
  const [orbitsPaused, setOrbitsPaused] = useState(false);
  const [orbitalTimeScale, setOrbitalTimeScale] = useState<OrbitalTimeScale>(1);
  const [speedPreset, setSpeedPreset] = useState<SpeedPresetId>('cruise');
  const [pointerLocked, setPointerLocked] = useState(false);
  const [flightMode, setFlightMode] = useState<FlightMode>('free');
  const [webglError, setWebglError] = useState<WebGLErrorKind>(null);
  const [isTouchDevice, setIsTouchDevice] = useState(detectTouchViewport);

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const exitButtonRef = useRef<HTMLButtonElement | null>(null);
  const controllerRef = useRef<ExpeditionControllerHandle | null>(null);

  const minimapDomRefs = useRef<MinimapDomRefs>({
    bodyGroups: {},
    cameraGroup: null,
    cameraCone: null,
    lastValidHeadingDeg: 0,
  });

  const telemetryDomRefs = useRef<TelemetryDomRefs>({
    speedEl: null,
    distanceEl: null,
    boundaryBannerEl: null,
  });

  // Отслеживание сенсорного / мобильного режима при изменении размеров или ориентации
  useEffect(() => {
    const updateViewportFlags = () => {
      setIsTouchDevice(detectTouchViewport());
      if (window.innerHeight <= 460) {
        setInfoCardOpen(false);
        setMinimapOpen(false);
      }
    };
    window.addEventListener('resize', updateViewportFlags);
    window.addEventListener('orientationchange', updateViewportFlags);
    return () => {
      window.removeEventListener('resize', updateViewportFlags);
      window.removeEventListener('orientationchange', updateViewportFlags);
    };
  }, []);

  // Жизненный цикл полноэкранного диалога: сохранение/восстановление стилей скролла, scrollY и focus trap
  useEffect(() => {
    const savedScrollY = window.scrollY;
    const previousFocused = document.activeElement as HTMLElement | null;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyPaddingRight = document.body.style.paddingRight;

    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    if (scrollbarWidth > 0 && !prevBodyPaddingRight) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
    }
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    const focusTimer = window.setTimeout(() => {
      exitButtonRef.current?.focus({ preventScroll: true });
    }, 0);

    const handleDialogKeyDown = (e: KeyboardEvent) => {
      // Правило Escape: никогда не закрывает экспедицию; если активен Pointer Lock — только снимает его
      if (e.key === 'Escape') {
        if (document.pointerLockElement) {
          controllerRef.current?.exitPointerLock();
        }
        return;
      }

      const tag = (e.target as HTMLElement | null)?.tagName;
      if (e.code === 'KeyH' && tag !== 'INPUT' && tag !== 'TEXTAREA') {
        setHudHidden((prev) => !prev);
        return;
      }

      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
          )
        ).filter((el) => el.offsetParent !== null);

        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement;

        if (e.shiftKey) {
          if (active === first || !dialogRef.current.contains(active)) {
            e.preventDefault();
            last.focus();
          }
        } else if (active === last || !dialogRef.current.contains(active)) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleDialogKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleDialogKeyDown);
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.paddingRight = prevBodyPaddingRight;
      try {
        window.scrollTo({ top: savedScrollY, behavior: 'instant' as ScrollBehavior });
      } catch {
        window.scrollTo(0, savedScrollY);
      }
      if (previousFocused && typeof previousFocused.focus === 'function') {
        previousFocused.focus({ preventScroll: true });
      }
    };
  }, []);

  const handleSystemCommitted = useCallback((payload: AtomicSystemCommitPayload) => {
    minimapDomRefs.current.bodyGroups = {};
    minimapDomRefs.current.lastValidHeadingDeg = 0;

    setCommittedSystem({
      systemConfig: payload.systemConfig,
      selectedBodyId: payload.selectedBodyId,
      generationToken: payload.generationToken,
    });
    setHoveredBodyId(null);
    setFlightMode('free');
    setIsSystemSwitching(false);
    setSwitchError(null);
  }, []);

  const handleTelemetryFrame = useCallback(
    (
      snapshot: MinimapFrameSnapshot,
      bodyPositions: BodyPositionsXZ,
      telemetrySystemConfig: StarSystemConfig
    ) => {
      const currentSys = committedSystemRef.current.systemConfig;
      if (telemetrySystemConfig.id !== currentSys.id) {
        return;
      }

      const tRefs = telemetryDomRefs.current;
      if (tRefs.speedEl) {
        tRefs.speedEl.textContent = `${Math.round(snapshot.speedUnitsPerSec)} u/с`;
      }
      if (tRefs.distanceEl) {
        tRefs.distanceEl.textContent = `${Math.round(snapshot.starDistanceUnits)} u`;
      }
      if (tRefs.boundaryBannerEl) {
        tRefs.boundaryBannerEl.dataset.zone = snapshot.atBoundaryLimit
          ? 'limit'
          : snapshot.inBoundaryWarning
            ? 'warning'
            : 'clear';
      }

      updateMinimapDomNodes(
        minimapDomRefs.current,
        snapshot,
        bodyPositions,
        currentSys
      );
    },
    []
  );

  const handleSelectBody = useCallback((bodyId: string) => {
    setCommittedSystem((prev) => {
      if (!prev.systemConfig.bodies.some((b) => b.id === bodyId)) {
        return prev;
      }
      if (prev.selectedBodyId === bodyId) return prev;
      return { ...prev, selectedBodyId: bodyId };
    });
    controllerRef.current?.focusBody(bodyId);
  }, []);

  const handlePickBodyFromScene = useCallback((bodyId: string) => {
    setCommittedSystem((prev) => {
      if (!prev.systemConfig.bodies.some((b) => b.id === bodyId)) {
        return prev;
      }
      if (prev.selectedBodyId === bodyId) return prev;
      return { ...prev, selectedBodyId: bodyId };
    });
  }, []);

  const handleReturnToStar = useCallback(() => {
    controllerRef.current?.returnToStarOverview();
  }, []);

  const handleSwitchSystem = useCallback((targetSystemId: StarSystemId) => {
    if (targetSystemId === committedSystemRef.current.systemConfig.id) return;
    const nextConfig = getRegisteredSystemConfig(targetSystemId);
    setSwitchError(null);
    setIsSystemSwitching(true);
    const res = controllerRef.current?.switchSystem(nextConfig);
    if (res && !res.ok) {
      setIsSystemSwitching(false);
      setSwitchError('Не удалось подготовить систему. Активная сцена сохранена.');
    }
  }, []);

  const handleToggleLockOn = useCallback(() => {
    if (flightMode === 'lock-on') {
      controllerRef.current?.setLockOn(false);
    } else {
      controllerRef.current?.setLockOn(
        true,
        committedSystemRef.current.selectedBodyId
      );
    }
  }, [flightMode]);

  const handleTogglePointerLock = useCallback(() => {
    if (pointerLocked) {
      controllerRef.current?.exitPointerLock();
    } else {
      controllerRef.current?.requestPointerLock();
    }
  }, [pointerLocked]);

  const handleToggleInfoCard = useCallback(() => {
    setInfoCardOpen((prev) => {
      const next = !prev;
      if (next && (window.innerHeight <= 460 || window.innerWidth < 640)) {
        setMinimapOpen(false);
      }
      return next;
    });
  }, []);

  const handleToggleMinimap = useCallback(() => {
    setMinimapOpen((prev) => {
      const next = !prev;
      if (next && (window.innerHeight <= 460 || window.innerWidth < 640)) {
        setInfoCardOpen(false);
      }
      return next;
    });
  }, []);

  const handleMobileStick = useCallback((x: number, y: number) => {
    controllerRef.current?.setMobileStick(x, y);
  }, []);

  const handleMobileVertical = useCallback((v: number) => {
    controllerRef.current?.setMobileVertical(v);
  }, []);

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={`Свободная 3D-экспедиция: ${committedSystem.systemConfig.name}`}
      className="fixed inset-0 z-[65] overflow-hidden bg-[#040711] text-[#F1F5FC]"
    >
      {webglError ? (
        <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center">
          <div className="max-w-md rounded-2xl border border-[#24334A] bg-[#090F1E] p-6">
            <AlertTriangle className="mx-auto h-10 w-10 text-[#F5C76A]" />
            <h2 className="mt-4 font-display text-xl font-bold text-[#F1F5FC]">
              {webglError === 'context-lost'
                ? 'Графический контекст WebGL прерван'
                : '3D-ускорение WebGL недоступно'}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#9BAAC0]">
              {webglError === 'context-lost'
                ? 'Браузер временно освободил ресурсы видеопамяти. Вы можете выйти на главную страницу системы или перезапустить экспедицию.'
                : 'Текущее окружение не поддерживает WebGL, необходимый для свободного 3D-полёта. Схематическая модель на странице остаётся полностью доступной.'}
            </p>
            <button
              ref={exitButtonRef}
              type="button"
              onClick={onClose}
              className="mt-6 inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg bg-[#65C7FF] px-5 py-2.5 text-sm font-bold text-[#050812] transition-colors hover:bg-[#55E6D0] focus-visible:outline-2 focus-visible:outline-[#65C7FF]"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Выйти из исследования</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          <SolarExpeditionCanvas
            initialSystemId={initialSystemId}
            selectedBodyId={committedSystem.selectedBodyId}
            orbitsPaused={orbitsPaused}
            orbitalTimeScale={orbitalTimeScale}
            orbitsVisible={orbitsVisible}
            speedPreset={speedPreset}
            controllerRef={controllerRef}
            onPointerLockChange={setPointerLocked}
            onFlightModeChange={setFlightMode}
            onHoveredBodyChange={setHoveredBodyId}
            onPickBody={handlePickBodyFromScene}
            onSystemCommitted={handleSystemCommitted}
            onTelemetryFrame={handleTelemetryFrame}
            onWebglError={setWebglError}
          />

          <SolarExpeditionHUD
            systemConfig={committedSystem.systemConfig}
            availableSystems={availableSystems}
            onSwitchSystem={handleSwitchSystem}
            isSystemSwitching={isSystemSwitching}
            switchError={switchError}
            selectedBodyId={committedSystem.selectedBodyId}
            hoveredBodyId={hoveredBodyId}
            onSelectBody={handleSelectBody}
            onReturnToStar={handleReturnToStar}
            onExit={onClose}
            exitButtonRef={exitButtonRef}
            hudHidden={hudHidden}
            onToggleHudHidden={() => setHudHidden((prev) => !prev)}
            infoCardOpen={infoCardOpen}
            onToggleInfoCard={handleToggleInfoCard}
            minimapOpen={minimapOpen}
            onToggleMinimap={handleToggleMinimap}
            orbitsVisible={orbitsVisible}
            onToggleOrbitsVisible={() => setOrbitsVisible((prev) => !prev)}
            orbitsPaused={orbitsPaused}
            onToggleOrbitsPaused={() => setOrbitsPaused((prev) => !prev)}
            orbitalTimeScale={orbitalTimeScale}
            onChangeOrbitalTimeScale={(scale) => {
              setOrbitalTimeScale(scale);
              setOrbitsPaused(false);
            }}
            speedPreset={speedPreset}
            onChangeSpeedPreset={setSpeedPreset}
            lockOnEnabled={flightMode === 'lock-on'}
            onToggleLockOn={handleToggleLockOn}
            pointerLocked={pointerLocked}
            onTogglePointerLock={handleTogglePointerLock}
            flightMode={flightMode}
            isTouchDevice={isTouchDevice}
            onMobileStick={handleMobileStick}
            onMobileVertical={handleMobileVertical}
            minimapDomRefs={minimapDomRefs}
            telemetryDomRefs={telemetryDomRefs}
          />
        </>
      )}
    </div>
  );
}
