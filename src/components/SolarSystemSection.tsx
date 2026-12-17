import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Pause, Play, Compass, ArrowUpRight, Rocket } from 'lucide-react';
import {
  CELESTIAL_BODIES,
  type CelestialBodyData,
  type CelestialBodyId,
} from '../data/stellarisData';
import type { StarSystemId } from '../utils/expeditionTypes';
import { spotlightHandlers } from '../utils/spotlight';
import { PlanetExplorerOverlay } from './PlanetExplorerOverlay';
import { SolarSystemExplorerOverlay } from './SolarSystemExplorerOverlay';

interface SolarSystemSectionProps {
  isExpeditionOpen?: boolean;
  expeditionSystemId?: StarSystemId;
  onExpeditionOpenChange?: (open: boolean, systemId?: StarSystemId) => void;
}

type FlightPhase = 'idle' | 'flying-in' | 'open' | 'flying-out';

const SVG_CENTER = 290;
const SVG_SIZE = 580;

const FLIGHT_STARS = Array.from({ length: 44 }, (_, i) => {
  const angle = ((i * 137.5) % 360) * (Math.PI / 180);
  const dist = 16 + ((i * 29) % 36);
  return {
    id: i,
    left: `${50 + Math.cos(angle) * dist}%`,
    top: `${50 + Math.sin(angle) * dist}%`,
    size: i % 5 === 0 ? 2.5 : 1.5,
    opacity: 0.35 + ((i * 17) % 55) / 100,
    color: i % 7 === 0 ? '#65C7FF' : i % 11 === 0 ? '#55E6D0' : '#F1F5FC',
  };
});

export function SolarSystemSection({
  isExpeditionOpen = false,
  expeditionSystemId = 'solar',
  onExpeditionOpenChange,
}: SolarSystemSectionProps) {
  const [previewBodyId, setPreviewBodyId] = useState<CelestialBodyId>('earth');
  const [hoveredBodyId, setHoveredBodyId] = useState<CelestialBodyId | null>(null);
  const [orbitsPaused, setOrbitsPaused] = useState(false);

  const [flightPhase, setFlightPhase] = useState<FlightPhase>('idle');
  const [explorerBodyId, setExplorerBodyId] = useState<CelestialBodyId>('earth');
  const [explorerPaused, setExplorerPaused] = useState(false);
  const [cameraTransform, setCameraTransform] = useState('scale(1) translate3d(0%, 0%, 0)');
  const [localExpeditionOpen, setLocalExpeditionOpen] = useState(false);

  const expeditionOpen = onExpeditionOpenChange ? isExpeditionOpen : localExpeditionOpen;
  const setExpeditionOpen = useCallback(
    (next: boolean, systemId?: StarSystemId) => {
      if (onExpeditionOpenChange) {
        onExpeditionOpenChange(next, systemId);
      } else {
        setLocalExpeditionOpen(next);
      }
    },
    [onExpeditionOpenChange]
  );

  const sectionRef = useRef<HTMLElement | null>(null);
  const planetGroupRefs = useRef<Partial<Record<CelestialBodyId, SVGGElement | null>>>({});
  const anglesRef = useRef<Record<CelestialBodyId, number>>({
    sun: 0,
    mercury: 35,
    venus: 132,
    earth: 225,
    mars: 310,
    jupiter: 20,
    saturn: 158,
    uranus: 252,
    neptune: 342,
  });
  const speedFactorsRef = useRef<Record<CelestialBodyId, number>>({
    sun: 1,
    mercury: 1,
    venus: 1,
    earth: 1,
    mars: 1,
    jupiter: 1,
    saturn: 1,
    uranus: 1,
    neptune: 1,
  });
  const coordsRef = useRef<Record<CelestialBodyId, { x: number; y: number }>>({
    sun: { x: SVG_CENTER, y: SVG_CENTER },
    mercury: { x: SVG_CENTER, y: SVG_CENTER },
    venus: { x: SVG_CENTER, y: SVG_CENTER },
    earth: { x: SVG_CENTER, y: SVG_CENTER },
    mars: { x: SVG_CENTER, y: SVG_CENTER },
    jupiter: { x: SVG_CENTER, y: SVG_CENTER },
    saturn: { x: SVG_CENTER, y: SVG_CENTER },
    uranus: { x: SVG_CENTER, y: SVG_CENTER },
    neptune: { x: SVG_CENTER, y: SVG_CENTER },
  });

  const hoveredRef = useRef<CelestialBodyId | null>(null);
  const orbitsPausedRef = useRef(orbitsPaused);
  const flightPhaseRef = useRef<FlightPhase>(flightPhase);
  const expeditionOpenRef = useRef(expeditionOpen);
  const inViewportRef = useRef(true);
  const timersRef = useRef<number[]>([]);
  const flightRafRef = useRef<number>(0);

  hoveredRef.current = hoveredBodyId;
  orbitsPausedRef.current = orbitsPaused;
  flightPhaseRef.current = flightPhase;
  expeditionOpenRef.current = expeditionOpen;

  const clearFlightTimers = useCallback(() => {
    window.cancelAnimationFrame(flightRafRef.current);
    flightRafRef.current = 0;
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => clearFlightTimers, [clearFlightTimers]);

  // Начальная расстановка координат планет
  useEffect(() => {
    CELESTIAL_BODIES.forEach((body) => {
      if (body.id === 'sun') {
        coordsRef.current.sun = { x: SVG_CENTER, y: SVG_CENTER };
        return;
      }
      const rad = (anglesRef.current[body.id] * Math.PI) / 180;
      const px = SVG_CENTER + body.orbitRadiusSvg * Math.cos(rad);
      const py = SVG_CENTER + body.orbitRadiusSvg * Math.sin(rad);
      coordsRef.current[body.id] = { x: px, y: py };
      const node = planetGroupRefs.current[body.id];
      if (node) {
        node.setAttribute('transform', `translate(${px.toFixed(2)} ${py.toFixed(2)})`);
      }
    });
  }, []);

  // Живое вращение планет по орбитам через rAF + deltaTime (без React re-renders в цикле)
  useEffect(() => {
    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let prefersReduced = reducedMotionQuery.matches;

    const sectionEl = sectionRef.current;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]) {
          inViewportRef.current = entries[0].isIntersecting;
        }
      },
      { threshold: 0.05 }
    );
    if (sectionEl) {
      observer.observe(sectionEl);
    }

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const shouldAnimate =
        !prefersReduced &&
        !orbitsPausedRef.current &&
        flightPhaseRef.current === 'idle' &&
        !expeditionOpenRef.current &&
        inViewportRef.current &&
        !document.hidden;

      if (shouldAnimate) {
        for (let i = 0; i < CELESTIAL_BODIES.length; i += 1) {
          const body = CELESTIAL_BODIES[i];
          if (body.id === 'sun') continue;

          const targetFactor = hoveredRef.current === body.id ? 0.06 : 1;
          const prevFactor = speedFactorsRef.current[body.id];
          const nextFactor = prevFactor + (targetFactor - prevFactor) * Math.min(1, dt * 8);
          speedFactorsRef.current[body.id] = nextFactor;

          const nextAngle =
            (anglesRef.current[body.id] + body.orbitSpeedDegPerSec * nextFactor * dt) % 360;
          anglesRef.current[body.id] = nextAngle;

          const rad = (nextAngle * Math.PI) / 180;
          const px = SVG_CENTER + body.orbitRadiusSvg * Math.cos(rad);
          const py = SVG_CENTER + body.orbitRadiusSvg * Math.sin(rad);
          coordsRef.current[body.id] = { x: px, y: py };

          const node = planetGroupRefs.current[body.id];
          if (node) {
            node.setAttribute('transform', `translate(${px.toFixed(2)} ${py.toFixed(2)})`);
          }
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    const onReducedMotionChange = (e: MediaQueryListEvent) => {
      prefersReduced = e.matches;
    };

    reducedMotionQuery.addEventListener('change', onReducedMotionChange);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
      reducedMotionQuery.removeEventListener('change', onReducedMotionChange);
    };
  }, []);

  const openFreeExpedition = useCallback(() => {
    clearFlightTimers();
    setFlightPhase('idle');
    setHoveredBodyId(null);
    setExpeditionOpen(true, 'solar');
  }, [clearFlightTimers, setExpeditionOpen]);

  const startFlightToBody = useCallback(
    (targetId: CelestialBodyId) => {
      if (expeditionOpenRef.current) return;
      clearFlightTimers();
      setPreviewBodyId(targetId);
      setExplorerBodyId(targetId);
      setExplorerPaused(false);
      setHoveredBodyId(null);

      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reducedMotion) {
        setFlightPhase('open');
        return;
      }

      const pos = coordsRef.current[targetId] ?? { x: SVG_CENTER, y: SVG_CENTER };
      const dxPct = ((SVG_CENTER - pos.x) / SVG_SIZE) * 100;
      const dyPct = ((SVG_CENTER - pos.y) / SVG_SIZE) * 100;
      const zoomScale =
        targetId === 'sun' ? 4.2 : targetId === 'jupiter' || targetId === 'saturn' ? 4.4 : 5.1;

      setFlightPhase('flying-in');
      setCameraTransform('scale(1) translate3d(0%, 0%, 0)');

      flightRafRef.current = window.requestAnimationFrame(() => {
        setCameraTransform(
          `scale(${zoomScale}) translate3d(${dxPct.toFixed(3)}%, ${dyPct.toFixed(3)}%, 0)`
        );
      });

      const tOpen = window.setTimeout(() => {
        setFlightPhase('open');
      }, 620);

      timersRef.current.push(tOpen);
    },
    [clearFlightTimers]
  );

  const handleCloseExplorer = useCallback(() => {
    clearFlightTimers();

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      setCameraTransform('scale(1) translate3d(0%, 0%, 0)');
      setFlightPhase('idle');
      return;
    }

    // Синхронизируем возврат камеры от текущего выбранного объекта (если пользователь переключал планеты внутри 3D-режима)
    const pos = coordsRef.current[explorerBodyId] ?? { x: SVG_CENTER, y: SVG_CENTER };
    const dxPct = ((SVG_CENTER - pos.x) / SVG_SIZE) * 100;
    const dyPct = ((SVG_CENTER - pos.y) / SVG_SIZE) * 100;
    const zoomScale = explorerBodyId === 'sun' ? 4.0 : 4.6;
    setCameraTransform(`scale(${zoomScale}) translate3d(${dxPct.toFixed(3)}%, ${dyPct.toFixed(3)}%, 0)`);
    setFlightPhase('flying-out');

    const tZoomOut = window.setTimeout(() => {
      setCameraTransform('scale(1) translate3d(0%, 0%, 0)');
    }, 80);

    const tDone = window.setTimeout(() => {
      setFlightPhase('idle');
    }, 760);

    timersRef.current.push(tZoomOut, tDone);
  }, [clearFlightTimers, explorerBodyId]);

  const handleSelectInsideExplorer = useCallback((nextId: CelestialBodyId) => {
    setExplorerBodyId(nextId);
    setPreviewBodyId(nextId);
  }, []);

  const activeFocusId = hoveredBodyId ?? previewBodyId;
  const activeBody: CelestialBodyData =
    CELESTIAL_BODIES.find((b) => b.id === activeFocusId) ?? CELESTIAL_BODIES[3];

  const isInFlightOrOpen = flightPhase !== 'idle';
  const showOverlay = flightPhase === 'flying-in' || flightPhase === 'open' || flightPhase === 'flying-out';
  const overlayPhase: 'entering' | 'open' | 'exiting' =
    flightPhase === 'open' ? 'open' : flightPhase === 'flying-out' ? 'exiting' : 'entering';

  return (
    <section
      ref={sectionRef}
      id="solar-system"
      className="relative border-b border-[#24334A] bg-[#050812] py-20 sm:py-24"
    >
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col gap-4 border-b border-[#24334A] pb-8 lg:flex-row lg:items-end lg:justify-between"
        >
          <div>
            <p className="font-mono text-xs font-medium tracking-[0.16em] text-[#65C7FF]">
              ПУТЕШЕСТВИЕ ПО ПЛАНЕТАМ
            </p>
            <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-[#F1F5FC] sm:text-4xl">
              Солнечная система
            </h2>
          </div>

          <p className="max-w-md text-xs leading-relaxed text-[#9BAAC0] sm:text-sm">
            Схематическая модель с видом сверху: размеры объектов, расстояния до Солнца и
            относительные орбитальные скорости показаны условно для наглядности.
          </p>
        </motion.div>

        {/* Панель быстрого перелёта к Солнцу и любой из 8 планет */}
        <div
          role="navigation"
          aria-label="Быстрый выбор объекта для перелёта"
          className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#24334A] bg-[#090F1E] p-1.5"
        >
          <div className="flex flex-wrap gap-1.5">
            {CELESTIAL_BODIES.map((body) => {
              const isFocused = body.id === activeFocusId;
              return (
                <button
                  key={body.id}
                  type="button"
                  onMouseEnter={() => setPreviewBodyId(body.id)}
                  onFocus={() => setPreviewBodyId(body.id)}
                  onClick={() => startFlightToBody(body.id)}
                  className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#65C7FF] ${
                    isFocused
                      ? 'bg-[#65C7FF] text-[#050812]'
                      : 'text-[#9BAAC0] hover:bg-[#101A2D] hover:text-[#F1F5FC]'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 rounded-full"
                    style={{
                      backgroundColor: isFocused ? '#050812' : body.color,
                    }}
                  />
                  <span>
                    {body.id === 'sun' ? body.name : `${body.order}. ${body.name}`}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openFreeExpedition}
              className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-md border border-[#55E6D0]/50 bg-[#101A2D] px-3 py-1.5 text-xs font-semibold text-[#55E6D0] transition-colors hover:border-[#55E6D0] hover:bg-[#55E6D0] hover:text-[#050812] focus-visible:outline-2 focus-visible:outline-[#65C7FF]"
            >
              <Rocket className="h-3.5 w-3.5 shrink-0" />
              <span>Свободная 3D-экспедиция</span>
            </button>

            <button
              type="button"
              onClick={() => setOrbitsPaused((prev) => !prev)}
              aria-pressed={orbitsPaused}
              className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-md border border-[#24334A] bg-[#101A2D] px-3 py-1.5 text-xs font-medium text-[#9BAAC0] transition-colors hover:border-[#55E6D0]/60 hover:text-[#F1F5FC] focus-visible:outline-2 focus-visible:outline-[#65C7FF]"
            >
              {orbitsPaused ? (
                <>
                  <Play className="h-3.5 w-3.5 text-[#55E6D0]" />
                  <span>Запустить орбиты</span>
                </>
              ) : (
                <>
                  <Pause className="h-3.5 w-3.5 text-[#65C7FF]" />
                  <span>Пауза орбит</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          {/* Интерактивная живая модель Солнечной системы (вид сверху) */}
          <div
            {...spotlightHandlers}
            className="spotlight-card relative overflow-hidden rounded-xl border border-[#24334A] bg-[#090F1E] p-4 sm:p-6 lg:col-span-7"
          >
            <div className="mb-2 flex items-center justify-between text-[11px] text-[#9BAAC0]">
              <span className="font-mono uppercase tracking-wider text-[#55E6D0]">
                Вид сверху · орбитальное движение
              </span>
              <span className="hidden font-mono sm:inline">
                Нажмите на Солнце или планету для перелёта
              </span>
            </div>

            <div
              className="relative mx-auto w-full max-w-[560px]"
              style={{
                transformOrigin: '50% 50%',
                transform: cameraTransform,
                transition:
                  flightPhase === 'flying-in'
                    ? 'transform 880ms cubic-bezier(0.22, 1, 0.36, 1)'
                    : flightPhase === 'flying-out'
                      ? 'transform 640ms cubic-bezier(0.22, 1, 0.36, 1)'
                      : 'none',
                willChange: isInFlightOrOpen ? 'transform' : 'auto',
              }}
            >
              <svg
                viewBox="0 0 580 580"
                role="group"
                aria-label="Интерактивная модель Солнечной системы: нажмите на Солнце или любую из восьми планет"
                className="mx-auto block h-auto w-full overflow-visible"
              >
                <defs>
                  <radialGradient id="stellaris-sun-glow" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#FFF5D6" stopOpacity="1" />
                    <stop offset="45%" stopColor="#F5C76A" stopOpacity="0.95" />
                    <stop offset="78%" stopColor="#F5C76A" stopOpacity="0.24" />
                    <stop offset="100%" stopColor="#F5C76A" stopOpacity="0" />
                  </radialGradient>
                </defs>

                {/* Орбитальные линии */}
                {CELESTIAL_BODIES.map((body) => {
                  if (body.id === 'sun') return null;
                  const isActiveOrbit = body.id === activeFocusId;
                  const fadeOthers = flightPhase === 'flying-in' && explorerBodyId !== body.id;

                  return (
                    <circle
                      key={`orbit-${body.id}`}
                      cx={SVG_CENTER}
                      cy={SVG_CENTER}
                      r={body.orbitRadiusSvg}
                      fill="none"
                      stroke={isActiveOrbit ? '#65C7FF' : '#24334A'}
                      strokeWidth={isActiveOrbit ? '1.6' : '1'}
                      strokeDasharray={isActiveOrbit ? undefined : '3 5'}
                      style={{
                        opacity: fadeOthers ? 0.14 : isActiveOrbit ? 0.95 : 0.72,
                        transition: 'opacity 380ms ease, stroke 200ms ease',
                      }}
                    />
                  );
                })}

                {/* Кликабельное Солнце в центре */}
                <g
                  role="button"
                  tabIndex={0}
                  aria-label="Солнце — открыть режим изучения"
                  onMouseEnter={() => {
                    setHoveredBodyId('sun');
                    setPreviewBodyId('sun');
                  }}
                  onMouseLeave={() => setHoveredBodyId(null)}
                  onFocus={() => setPreviewBodyId('sun')}
                  onClick={() => startFlightToBody('sun')}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      startFlightToBody('sun');
                    }
                  }}
                  style={{
                    opacity: flightPhase === 'flying-in' && explorerBodyId !== 'sun' ? 0.2 : 1,
                    transition: 'opacity 380ms ease',
                  }}
                  className="group cursor-pointer focus:outline-none"
                >
                  <circle cx={SVG_CENTER} cy={SVG_CENTER} r="32" fill="transparent" />
                  <circle
                    cx={SVG_CENTER}
                    cy={SVG_CENTER}
                    r={activeFocusId === 'sun' ? 35 : 30}
                    fill="url(#stellaris-sun-glow)"
                    className="transition-all duration-300"
                  />
                  <circle
                    cx={SVG_CENTER}
                    cy={SVG_CENTER}
                    r={hoveredBodyId === 'sun' ? 19.5 : 17.5}
                    fill="#F5C76A"
                    stroke={activeFocusId === 'sun' ? '#FFF6D6' : '#F5C76A'}
                    strokeWidth={activeFocusId === 'sun' ? '2' : '1'}
                    className="transition-all duration-200"
                  />
                  <text
                    x={SVG_CENTER}
                    y={SVG_CENTER + 31}
                    textAnchor="middle"
                    fill="#F5C76A"
                    stroke="#050812"
                    strokeWidth="3"
                    paintOrder="stroke"
                    fontSize="11"
                    fontWeight="700"
                    fontFamily="JetBrains Mono, monospace"
                    className={`pointer-events-none transition-opacity duration-200 ${
                      hoveredBodyId === 'sun' || previewBodyId === 'sun'
                        ? 'opacity-100'
                        : 'opacity-0'
                    }`}
                  >
                    Солнце
                  </text>
                </g>

                {/* Восемь планет на живых орбитах */}
                {CELESTIAL_BODIES.map((body) => {
                  if (body.id === 'sun') return null;

                  const isHovered = hoveredBodyId === body.id;
                  const isFocused = activeFocusId === body.id;
                  const fadeOthers = flightPhase === 'flying-in' && explorerBodyId !== body.id;

                  return (
                    <g
                      key={body.id}
                      ref={(el) => {
                        planetGroupRefs.current[body.id] = el;
                      }}
                      role="button"
                      tabIndex={0}
                      aria-label={`Планета ${body.name} — нажать для перелёта и изучения`}
                      onMouseEnter={() => {
                        setHoveredBodyId(body.id);
                        setPreviewBodyId(body.id);
                      }}
                      onMouseLeave={() => setHoveredBodyId(null)}
                      onFocus={() => {
                        setHoveredBodyId(body.id);
                        setPreviewBodyId(body.id);
                      }}
                      onBlur={() => setHoveredBodyId(null)}
                      onClick={() => startFlightToBody(body.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          startFlightToBody(body.id);
                        }
                      }}
                      style={{
                        opacity: fadeOthers ? 0.14 : 1,
                        transition: 'opacity 380ms ease',
                      }}
                      className="cursor-pointer focus:outline-none"
                    >
                      {/* Удобная зона наведения и клика */}
                      <circle cx={0} cy={0} r="24" fill="transparent" />

                      <g
                        style={{
                          transform: isHovered ? 'scale(1.24)' : isFocused ? 'scale(1.12)' : 'scale(1)',
                          transition: 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1)',
                        }}
                      >
                        {(isHovered || isFocused) && (
                          <circle
                            cx={0}
                            cy={0}
                            r={body.radiusPx + 7}
                            fill="none"
                            stroke="#65C7FF"
                            strokeWidth="1.4"
                            strokeDasharray="3 3"
                          />
                        )}

                        {isHovered && (
                          <circle
                            cx={0}
                            cy={0}
                            r={body.radiusPx + 11}
                            fill={body.color}
                            fillOpacity="0.2"
                          />
                        )}

                        {body.ringColor && (
                          <ellipse
                            cx={0}
                            cy={0}
                            rx={body.radiusPx + 9}
                            ry={body.id === 'saturn' ? 4.8 : 3.4}
                            transform={body.id === 'uranus' ? 'rotate(78)' : 'rotate(-22)'}
                            fill="none"
                            stroke={body.ringColor}
                            strokeWidth={body.id === 'saturn' ? '1.8' : '1.1'}
                            strokeOpacity={body.id === 'saturn' ? 0.9 : 0.65}
                          />
                        )}

                        <circle
                          cx={0}
                          cy={0}
                          r={body.radiusPx}
                          fill={body.color}
                          stroke={isFocused ? '#F1F5FC' : '#050812'}
                          strokeWidth={isFocused ? '1.6' : '1'}
                        />
                      </g>

                      {/* Название объекта: чётко появляется при наведении или фокусе */}
                      <text
                        x={0}
                        y={body.radiusPx + 17}
                        textAnchor="middle"
                        fill={isHovered || isFocused ? '#65C7FF' : '#9BAAC0'}
                        stroke="#050812"
                        strokeWidth="3.5"
                        paintOrder="stroke"
                        fontSize="11.5"
                        fontWeight="700"
                        fontFamily="JetBrains Mono, monospace"
                        className="pointer-events-none"
                        style={{
                          opacity: isHovered || isFocused ? 1 : 0,
                          transition: 'opacity 180ms ease',
                        }}
                      >
                        {body.name}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          {/* Боковая карточка быстрого обзора и запуска перелёта */}
          <div className="lg:col-span-5">
            <article
              aria-live="polite"
              {...spotlightHandlers}
              className="spotlight-card rounded-xl border border-[#24334A] bg-[#101A2D] p-6 sm:p-8"
            >
              <div className="flex items-center justify-between border-b border-[#24334A] pb-4">
                <span className="font-mono text-xs tabular-nums text-[#55E6D0]">
                  {activeBody.id === 'sun'
                    ? 'ЦЕНТРАЛЬНАЯ ЗВЕЗДА'
                    : `${activeBody.order}-Я ПЛАНЕТА ОТ СОЛНЦА`}
                </span>
                <span
                  aria-hidden="true"
                  className="h-4 w-4 rounded-full"
                  style={{
                    backgroundColor: activeBody.color,
                    boxShadow: `0 0 12px ${activeBody.color}66`,
                  }}
                />
              </div>

              <div className="mt-5 flex items-baseline justify-between gap-2">
                <h3 className="font-display text-3xl font-bold text-[#F1F5FC]">
                  {activeBody.name}
                </h3>
                <span className="font-mono text-xs text-[#9BAAC0]">{activeBody.latinName}</span>
              </div>
              <p className="mt-1 font-mono text-xs text-[#65C7FF]">{activeBody.bodyType}</p>

              <p className="mt-4 text-sm leading-relaxed text-[#F1F5FC]/90 sm:text-base">
                {activeBody.shortDesc}
              </p>

              <dl className="mt-6 space-y-3 border-y border-[#24334A] py-4 text-sm">
                <div>
                  <dt className="font-mono text-[11px] uppercase text-[#9BAAC0]">Температура</dt>
                  <dd className="mt-0.5 font-mono font-semibold tabular-nums text-[#F1F5FC]">
                    {activeBody.temperatureSummary}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-[11px] uppercase text-[#9BAAC0]">
                    Атмосфера и система
                  </dt>
                  <dd className="mt-0.5 text-[#F1F5FC]">
                    {activeBody.atmosphereSummary} · {activeBody.moonsSummary}
                  </dd>
                </div>
              </dl>

              <div className="mt-5 rounded-lg border border-[#24334A] bg-[#050812] p-4">
                <p className="font-mono text-[11px] uppercase tracking-wider text-[#F5C76A]">
                  Факт
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-[#9BAAC0]">
                  {activeBody.facts[0]}
                </p>
              </div>

              <div className="mt-6 flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => startFlightToBody(activeBody.id)}
                  className="inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#65C7FF] px-5 py-3 font-display text-sm font-bold text-[#050812] transition-colors hover:bg-[#55E6D0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#65C7FF]"
                >
                  <Compass className="h-4 w-4 shrink-0" />
                  <span>Начать перелёт и изучить в 3D</span>
                  <ArrowUpRight className="h-4 w-4 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={openFreeExpedition}
                  className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#55E6D0]/50 bg-[#050812] px-5 py-2.5 font-display text-xs font-bold text-[#55E6D0] transition-colors hover:border-[#55E6D0] hover:bg-[#101A2D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#65C7FF]"
                >
                  <Rocket className="h-4 w-4 shrink-0" />
                  <span>Свободный 3D-полёт по всей системе</span>
                </button>
              </div>
            </article>
          </div>
        </div>
      </div>

      {/* Слой кинематографичного космического перелёта (радиальное звёздное пространство при приближении) */}
      {(flightPhase === 'flying-in' || flightPhase === 'flying-out') && (
        <div
          aria-hidden="true"
          className={`pointer-events-none fixed inset-0 z-[58] overflow-hidden transition-opacity duration-500 ${
            flightPhase === 'flying-in' ? 'bg-[#050812]/80 opacity-100' : 'bg-[#050812]/0 opacity-0'
          }`}
        >
          <div className={flightPhase === 'flying-in' ? 'animate-flight-rush absolute inset-0' : 'hidden'}>
            {FLIGHT_STARS.map((star) => (
              <span
                key={star.id}
                className="absolute rounded-full"
                style={{
                  left: star.left,
                  top: star.top,
                  width: `${star.size}px`,
                  height: `${star.size}px`,
                  backgroundColor: star.color,
                  opacity: star.opacity,
                }}
              />
            ))}
          </div>
        </div>
      )}

      {/* Полноэкранный режим изучения выбранного объекта */}
      {showOverlay && !expeditionOpen && (
        <PlanetExplorerOverlay
          bodyId={explorerBodyId}
          phase={overlayPhase}
          paused={explorerPaused}
          onTogglePause={() => setExplorerPaused((prev) => !prev)}
          onSelectBody={handleSelectInsideExplorer}
          onClose={handleCloseExplorer}
        />
      )}

      {/* Полноэкранная свободная 3D-экспедиция по выбранной звёздной системе */}
      {expeditionOpen && (
        <SolarSystemExplorerOverlay
          initialSystemId={expeditionSystemId}
          initialBodyId={expeditionSystemId === 'trappist-1' ? 'trappist-1a' : activeFocusId}
          onClose={() => setExpeditionOpen(false)}
        />
      )}
    </section>
  );
}
