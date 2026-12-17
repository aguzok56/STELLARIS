import type { MutableRefObject, RefObject } from 'react';
import {
  ArrowLeft,
  Clock,
  Compass,
  Crosshair,
  Eye,
  EyeOff,
  Gauge,
  Globe,
  MousePointer,
  Orbit,
  Pause,
  Play,
  Sun,
} from 'lucide-react';
import {
  ORBITAL_TIME_SCALES,
  type OrbitalTimeScale,
  type SpeedPresetId,
  type StarSystemConfig,
  type StarSystemId,
} from '../utils/expeditionTypes';
import type { FlightMode } from '../utils/solarFreeCamera';
import { MobileFlightControls } from './MobileFlightControls';
import { SolarBodyInfoCard } from './SolarBodyInfoCard';
import { SolarMinimap2D, type MinimapDomRefs } from './SolarMinimap2D';

export interface TelemetryDomRefs {
  speedEl: HTMLSpanElement | null;
  distanceEl: HTMLSpanElement | null;
  boundaryBannerEl: HTMLDivElement | null;
}

interface SolarExpeditionHUDProps {
  systemConfig: StarSystemConfig;
  availableSystems: StarSystemConfig[];
  onSwitchSystem: (systemId: StarSystemId) => void;
  isSystemSwitching: boolean;
  switchError: string | null;
  selectedBodyId: string;
  hoveredBodyId: string | null;
  onSelectBody: (id: string) => void;
  onReturnToStar: () => void;
  onExit: () => void;
  exitButtonRef: RefObject<HTMLButtonElement | null>;
  hudHidden: boolean;
  onToggleHudHidden: () => void;
  infoCardOpen: boolean;
  onToggleInfoCard: () => void;
  minimapOpen: boolean;
  onToggleMinimap: () => void;
  orbitsVisible: boolean;
  onToggleOrbitsVisible: () => void;
  orbitsPaused: boolean;
  onToggleOrbitsPaused: () => void;
  orbitalTimeScale: OrbitalTimeScale;
  onChangeOrbitalTimeScale: (scale: OrbitalTimeScale) => void;
  speedPreset: SpeedPresetId;
  onChangeSpeedPreset: (preset: SpeedPresetId) => void;
  lockOnEnabled: boolean;
  onToggleLockOn: () => void;
  pointerLocked: boolean;
  onTogglePointerLock: () => void;
  flightMode: FlightMode;
  isTouchDevice: boolean;
  onMobileStick: (x: number, y: number) => void;
  onMobileVertical: (v: number) => void;
  minimapDomRefs: MutableRefObject<MinimapDomRefs>;
  telemetryDomRefs: MutableRefObject<TelemetryDomRefs>;
}

export function SolarExpeditionHUD({
  systemConfig,
  availableSystems,
  onSwitchSystem,
  isSystemSwitching,
  switchError,
  selectedBodyId,
  hoveredBodyId,
  onSelectBody,
  onReturnToStar,
  onExit,
  exitButtonRef,
  hudHidden,
  onToggleHudHidden,
  infoCardOpen,
  onToggleInfoCard,
  minimapOpen,
  onToggleMinimap,
  orbitsVisible,
  onToggleOrbitsVisible,
  orbitsPaused,
  onToggleOrbitsPaused,
  orbitalTimeScale,
  onChangeOrbitalTimeScale,
  speedPreset,
  onChangeSpeedPreset,
  lockOnEnabled,
  onToggleLockOn,
  pointerLocked,
  onTogglePointerLock,
  flightMode,
  isTouchDevice,
  onMobileStick,
  onMobileVertical,
  minimapDomRefs,
  telemetryDomRefs,
}: SolarExpeditionHUDProps) {
  const stopPointer = (e: React.PointerEvent) => e.stopPropagation();

  const primaryStar =
    systemConfig.bodies.find((b) => b.id === systemConfig.primaryStarId) ??
    systemConfig.bodies[0];
  const hoveredBody = hoveredBodyId
    ? systemConfig.bodies.find((b) => b.id === hoveredBodyId) ?? null
    : null;
  const returnStarLabel =
    systemConfig.primaryStarId === 'sun'
      ? 'Вернуться к Солнцу'
      : `К звезде ${primaryStar.name}`;
  const returnStarShortLabel =
    systemConfig.primaryStarId === 'sun' ? 'К Солнцу' : 'К звезде';

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-2.5 sm:p-4 [@media(max-height:460px)]:p-2">
      {/* Центральный прицел (по центру экрана, без блокировки ввода и без backdrop-filter) */}
      {!hudHidden && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 flex items-center justify-center"
        >
          <div className="relative flex items-center justify-center">
            <div
              className={`h-5 w-5 rounded-full border transition-colors duration-150 ${
                hoveredBody
                  ? 'border-[#55E6D0] scale-110'
                  : 'border-[#65C7FF]/45'
              }`}
            />
            <span
              className={`absolute h-1 w-1 rounded-full ${
                hoveredBody ? 'bg-[#55E6D0]' : 'bg-[#F1F5FC]/70'
              }`}
            />
            {hoveredBody && (
              <span className="absolute top-7 whitespace-nowrap font-mono text-[11px] font-semibold text-[#55E6D0] drop-shadow-[0_1px_2px_rgba(4,7,17,0.95)]">
                {hoveredBody.name}
              </span>
            )}
          </div>
        </div>
      )}

      {/* ВЕРХНЯЯ ПАНЕЛЬ: кнопка выхода доступна ВСЕГДА, даже при скрытом HUD */}
      <header className="flex flex-col gap-1.5 sm:gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              ref={exitButtonRef}
              type="button"
              onClick={onExit}
              onPointerDown={stopPointer}
              className="pointer-events-auto inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border border-[#24334A] bg-[#090F1E]/92 px-3 py-2 text-xs font-semibold text-[#F1F5FC] transition-colors hover:border-[#65C7FF] hover:text-[#65C7FF] focus-visible:outline-2 focus-visible:outline-[#65C7FF] [@media(max-height:460px)]:min-h-[38px] [@media(max-height:460px)]:px-2.5 [@media(max-height:460px)]:py-1.5"
            >
              <ArrowLeft className="h-4 w-4 shrink-0 text-[#65C7FF]" />
              <span className="hidden sm:inline">Выйти из исследования</span>
              <span className="sm:hidden">Выйти</span>
            </button>

            {/* Переключатель звёздных систем */}
            {!hudHidden && (
              <div
                onPointerDown={stopPointer}
                className="pointer-events-auto inline-flex items-center gap-1 rounded-lg border border-[#24334A] bg-[#090F1E]/92 p-1"
              >
                <Globe className="mx-1.5 h-3.5 w-3.5 shrink-0 text-[#65C7FF]" />
                {availableSystems.length > 1 ? (
                  availableSystems.map((sys) => {
                    const active = sys.id === systemConfig.id;
                    return (
                      <button
                        key={`sys-switch-${sys.id}`}
                        type="button"
                        disabled={isSystemSwitching && !active}
                        onClick={() => onSwitchSystem(sys.id)}
                        className={`min-h-[34px] cursor-pointer whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#65C7FF] ${
                          active
                            ? 'bg-[#65C7FF] text-[#050812]'
                            : 'text-[#9BAAC0] hover:bg-[#101A2D] hover:text-[#F1F5FC]'
                        }`}
                      >
                        {sys.name}
                      </button>
                    );
                  })
                ) : (
                  <span className="px-2 py-1 text-xs font-semibold text-[#F1F5FC]">
                    {systemConfig.name}
                  </span>
                )}
              </div>
            )}

            {!hudHidden && (
              <div
                onPointerDown={stopPointer}
                className="pointer-events-auto hidden items-center gap-2 rounded-lg border border-[#24334A] bg-[#090F1E]/90 px-3 py-2 font-mono text-[11px] text-[#9BAAC0] lg:inline-flex"
              >
                <Compass className="h-3.5 w-3.5 text-[#55E6D0]" />
                <span>
                  {flightMode === 'gliding'
                    ? 'ПЕРЕЛЁТ К ОБЪЕКТУ'
                    : flightMode === 'sun-return'
                      ? 'ВОЗВРАТ К ЗВЕЗДЕ'
                      : flightMode === 'lock-on'
                        ? 'СОПРОВОЖДЕНИЕ'
                        : 'СВОБОДНЫЙ ПОЛЁТ'}
                </span>
                <span className="text-[#24334A]">|</span>
                <span
                  ref={(el) => {
                    telemetryDomRefs.current.speedEl = el;
                  }}
                  className="text-[#F1F5FC] tabular-nums"
                >
                  0 u/с
                </span>
                <span className="text-[#24334A]">|</span>
                <span
                  ref={(el) => {
                    telemetryDomRefs.current.distanceEl = el;
                  }}
                  className="text-[#55E6D0] tabular-nums"
                >
                  {Math.round(Math.hypot(...systemConfig.cameraDefaults.startPosition))} u
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            {!hudHidden && (
              <button
                type="button"
                onClick={onReturnToStar}
                onPointerDown={stopPointer}
                className="pointer-events-auto inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#24334A] bg-[#090F1E]/92 px-3 py-2 text-xs font-semibold text-[#F5C76A] transition-colors hover:border-[#F5C76A]/70 hover:bg-[#101A2D] focus-visible:outline-2 focus-visible:outline-[#65C7FF] [@media(max-height:460px)]:min-h-[38px] [@media(max-height:460px)]:px-2.5"
              >
                <Sun className="h-4 w-4 shrink-0" />
                <span className="hidden sm:inline">{returnStarLabel}</span>
                <span className="sm:hidden">{returnStarShortLabel}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleHudHidden}
              onPointerDown={stopPointer}
              aria-pressed={hudHidden}
              aria-label={hudHidden ? 'Показать интерфейс' : 'Скрыть интерфейс'}
              className="pointer-events-auto inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#24334A] bg-[#090F1E]/92 px-3 py-2 text-xs font-semibold text-[#F1F5FC] transition-colors hover:border-[#65C7FF]/70 focus-visible:outline-2 focus-visible:outline-[#65C7FF] [@media(max-height:460px)]:min-h-[38px] [@media(max-height:460px)]:px-2.5"
            >
              {hudHidden ? (
                <>
                  <Eye className="h-4 w-4 text-[#65C7FF]" />
                  <span className="hidden sm:inline">Показать HUD</span>
                </>
              ) : (
                <>
                  <EyeOff className="h-4 w-4 text-[#9BAAC0]" />
                  <span className="hidden sm:inline">Скрыть интерфейс</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Горизонтальный селектор тел активной системы + уведомление внешней границы */}
        {!hudHidden && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <nav
              aria-label="Выбор небесного тела"
              onPointerDown={stopPointer}
              className="pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-lg border border-[#24334A] bg-[#090F1E]/90 p-1"
            >
              {systemConfig.bodies.map((body) => {
                const isSelected = body.id === selectedBodyId;
                return (
                  <button
                    key={`hud-body-${systemConfig.id}-${body.id}`}
                    type="button"
                    onClick={() => onSelectBody(body.id)}
                    className={`inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#65C7FF] [@media(max-height:460px)]:min-h-[34px] [@media(max-height:460px)]:px-2 [@media(max-height:460px)]:text-[11px] ${
                      isSelected
                        ? 'bg-[#65C7FF] text-[#050812]'
                        : 'text-[#9BAAC0] hover:bg-[#101A2D] hover:text-[#F1F5FC]'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: isSelected ? '#050812' : body.color }}
                    />
                    <span>{body.name}</span>
                  </button>
                );
              })}
            </nav>

            <div className="flex items-center gap-2">
              {switchError && (
                <div className="rounded-lg border border-[#F5C76A]/60 bg-[#090F1E]/92 px-3 py-1.5 text-xs text-[#F5C76A]">
                  {switchError}
                </div>
              )}
              <div
                ref={(el) => {
                  telemetryDomRefs.current.boundaryBannerEl = el;
                }}
                data-zone="clear"
                className="hidden rounded-lg border border-[#55E6D0]/50 bg-[#090F1E]/92 px-3 py-1.5 font-mono text-[11px] text-[#55E6D0] data-[zone=limit]:border-[#F5C76A]/70 data-[zone=limit]:text-[#F5C76A] data-[zone=warning]:block data-[zone=limit]:block"
              >
                {systemConfig.boundaryConfig.label}
              </div>
            </div>
          </div>
        )}
      </header>

      {/* СРЕДНЯЯ ЗОНА: миникарта (на тач-устройствах в левом верхнем углу под селектором) + справа инфо-карточка */}
      {!hudHidden && (
        <div className="my-1.5 flex min-h-0 flex-1 items-start justify-between gap-2">
          <div className={isTouchDevice ? 'block' : 'hidden'}>
            {isTouchDevice && (
              <SolarMinimap2D
                systemConfig={systemConfig}
                selectedBodyId={selectedBodyId}
                isOpen={minimapOpen}
                onToggleOpen={onToggleMinimap}
                onSelectBody={onSelectBody}
                domRefs={minimapDomRefs}
              />
            )}
          </div>

          <div className="ml-auto flex min-h-0 max-w-full items-start">
            <SolarBodyInfoCard
              systemConfig={systemConfig}
              bodyId={selectedBodyId}
              isOpen={infoCardOpen}
              onToggleOpen={onToggleInfoCard}
            />
          </div>
        </div>
      )}

      {/* НИЖНЯЯ ЗОНА: сенсорные контролы, миникарта (десктоп), панель режимов, скорости полёта и темпа орбит */}
      {!hudHidden && (
        <footer className="flex flex-col gap-2">
          {isTouchDevice && (
            <MobileFlightControls
              onStickChange={onMobileStick}
              onVerticalChange={onMobileVertical}
            />
          )}

          <div className="flex flex-wrap items-end justify-between gap-2">
            {/* Миникарта слева внизу на десктопе */}
            {!isTouchDevice && (
              <SolarMinimap2D
                systemConfig={systemConfig}
                selectedBodyId={selectedBodyId}
                isOpen={minimapOpen}
                onToggleOpen={onToggleMinimap}
                onSelectBody={onSelectBody}
                domRefs={minimapDomRefs}
              />
            )}

            {/* Панель режимов и скорости */}
            <div
              onPointerDown={stopPointer}
              className="pointer-events-auto mx-auto flex max-w-full flex-wrap items-center justify-center gap-1.5 overflow-x-auto rounded-xl border border-[#24334A] bg-[#090F1E]/92 p-1.5 sm:mx-0 [@media(max-height:460px)]:p-1"
            >
              {/* Скорость полёта */}
              <div
                role="group"
                aria-label="Скорость полёта"
                className="flex items-center gap-1 rounded-lg bg-[#050812] p-0.5"
              >
                <Gauge className="mx-1.5 hidden h-3.5 w-3.5 text-[#65C7FF] sm:block" />
                {systemConfig.speedPresets.map((preset) => {
                  const active = speedPreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => onChangeSpeedPreset(preset.id)}
                      title={`${preset.label} (${preset.speedUnitsPerSec} u/с)`}
                      className={`min-h-[36px] cursor-pointer rounded-md px-2 py-1 font-mono text-[11px] font-semibold tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-[#65C7FF] [@media(max-height:460px)]:min-h-[32px] ${
                        active
                          ? 'bg-[#65C7FF] text-[#050812]'
                          : 'text-[#9BAAC0] hover:bg-[#101A2D] hover:text-[#F1F5FC]'
                      }`}
                    >
                      {preset.multiplier}×
                    </button>
                  );
                })}
              </div>

              {/* Темп орбитального времени (без дубля 0×) */}
              <div
                role="group"
                aria-label="Масштаб орбитального времени"
                className="flex items-center gap-1 rounded-lg bg-[#050812] p-0.5"
              >
                <Clock className="mx-1.5 hidden h-3.5 w-3.5 text-[#55E6D0] sm:block" />
                {ORBITAL_TIME_SCALES.map((scale) => {
                  const active = !orbitsPaused && orbitalTimeScale === scale;
                  return (
                    <button
                      key={`orb-scale-${scale}`}
                      type="button"
                      onClick={() => onChangeOrbitalTimeScale(scale)}
                      title={`Темп орбит ${scale}×`}
                      className={`min-h-[36px] cursor-pointer rounded-md px-2 py-1 font-mono text-[11px] font-semibold tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-[#65C7FF] [@media(max-height:460px)]:min-h-[32px] ${
                        active
                          ? 'bg-[#55E6D0] text-[#050812]'
                          : 'text-[#9BAAC0] hover:bg-[#101A2D] hover:text-[#F1F5FC]'
                      }`}
                    >
                      {scale}×
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={onToggleOrbitsPaused}
                aria-pressed={orbitsPaused}
                className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#24334A] bg-[#101A2D] px-2.5 py-1.5 text-xs font-medium text-[#F1F5FC] transition-colors hover:border-[#55E6D0]/60 focus-visible:outline-2 focus-visible:outline-[#65C7FF] [@media(max-height:460px)]:min-h-[32px]"
              >
                {orbitsPaused ? (
                  <>
                    <Play className="h-3.5 w-3.5 text-[#55E6D0]" />
                    <span className="hidden sm:inline">Пуск орбит</span>
                  </>
                ) : (
                  <>
                    <Pause className="h-3.5 w-3.5 text-[#65C7FF]" />
                    <span className="hidden sm:inline">Пауза орбит</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onToggleOrbitsVisible}
                aria-pressed={orbitsVisible}
                className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#65C7FF] [@media(max-height:460px)]:min-h-[32px] ${
                  orbitsVisible
                    ? 'border-[#65C7FF]/60 bg-[#101A2D] text-[#F1F5FC]'
                    : 'border-[#24334A] bg-[#050812] text-[#9BAAC0]'
                }`}
              >
                <Orbit className="h-3.5 w-3.5 text-[#65C7FF]" />
                <span className="hidden sm:inline">Орбиты</span>
              </button>

              <button
                type="button"
                onClick={onToggleLockOn}
                aria-pressed={lockOnEnabled}
                title="Сопровождать выбранное тело на орбите"
                className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#65C7FF] [@media(max-height:460px)]:min-h-[32px] ${
                  lockOnEnabled
                    ? 'border-[#55E6D0]/70 bg-[#101A2D] text-[#55E6D0]'
                    : 'border-[#24334A] bg-[#101A2D] text-[#9BAAC0] hover:text-[#F1F5FC]'
                }`}
              >
                <Crosshair className="h-3.5 w-3.5" />
                <span className="hidden md:inline">Слежение</span>
              </button>

              {!isTouchDevice && (
                <button
                  type="button"
                  onClick={onTogglePointerLock}
                  aria-pressed={pointerLocked}
                  title="Переключить захват курсора для свободного обзора мышью"
                  className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#65C7FF] ${
                    pointerLocked
                      ? 'border-[#55E6D0]/70 bg-[#101A2D] text-[#55E6D0]'
                      : 'border-[#24334A] bg-[#101A2D] text-[#9BAAC0] hover:text-[#F1F5FC]'
                  }`}
                >
                  <MousePointer className="h-3.5 w-3.5" />
                  <span className="hidden md:inline">
                    {pointerLocked ? 'Курсор захвачен (Esc)' : 'Захват мыши'}
                  </span>
                </button>
              )}
            </div>

            {!isTouchDevice && (
              <div className="hidden rounded-lg border border-[#24334A] bg-[#090F1E]/85 px-3 py-2 font-mono text-[10px] text-[#9BAAC0] xl:block">
                WASD полёт · Space ↑ · C ↓ · Shift ×2 · Мышь/Drag обзор · Клик выбор цели
              </div>
            )}
          </div>
        </footer>
      )}
    </div>
  );
}
