import { useRef, useState, type PointerEvent } from 'react';
import { motion } from 'motion/react';
import {
  Compass,
  Eye,
  EyeOff,
  Minus,
  Plus,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  BACKGROUND_DOME_STARS,
  CONSTELLATIONS,
  type ConstellationId,
} from '../data/stellarisData';
import { spotlightHandlers } from '../utils/spotlight';

interface HoveredStarInfo {
  starName: string;
  constellationName: string;
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 2.4;
const ZOOM_STEP = 0.35;

export function SkyMapSection() {
  const [selectedId, setSelectedId] = useState<ConstellationId>('orion');
  const [showLines, setShowLines] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [hoveredStar, setHoveredStar] = useState<HoveredStarInfo | null>(null);

  const dragStartRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);

  const activeConstellation =
    CONSTELLATIONS.find((c) => c.id === selectedId) ?? CONSTELLATIONS[0];

  const clampPan = (x: number, y: number, currentZoom: number) => {
    const maxOffset = currentZoom <= 1.01 ? 36 : 40 + (currentZoom - 1) * 235;
    return {
      x: Math.max(-maxOffset, Math.min(maxOffset, x)),
      y: Math.max(-maxOffset, Math.min(maxOffset, y)),
    };
  };

  const handleZoomChange = (nextZoomRaw: number) => {
    const nextZoom = Number(
      Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, nextZoomRaw)).toFixed(2)
    );
    setZoom(nextZoom);
    setPan((prev) => clampPan(prev.x, prev.y, nextZoom));
  };

  const handleResetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setHoveredStar(null);
  };

  const handleSelectConstellation = (id: ConstellationId) => {
    setSelectedId(id);
    if (zoom > 1.05) {
      const target = CONSTELLATIONS.find((c) => c.id === id);
      if (target && target.stars.length > 0) {
        const avgX =
          target.stars.reduce((acc, s) => acc + s.x, 0) / target.stars.length;
        const avgY =
          target.stars.reduce((acc, s) => acc + s.y, 0) / target.stars.length;
        const desiredPanX = (400 - avgX) * 0.72;
        const desiredPanY = (400 - avgY) * 0.72;
        setPan(clampPan(desiredPanX, desiredPanY, zoom));
      }
    }
  };

  const handlePointerDown = (e: PointerEvent<SVGSVGElement>) => {
    if ((e.target as HTMLElement)?.closest('[data-star-interactive="true"]')) {
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: pan.x,
      originY: pan.y,
      moved: false,
    };
    setIsDragging(true);
  };

  const handlePointerMove = (e: PointerEvent<SVGSVGElement>) => {
    const drag = dragStartRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const scaleFactor = rect.width > 0 ? 800 / rect.width : 1;
    const dx = ((e.clientX - drag.startX) * scaleFactor) / zoom;
    const dy = ((e.clientY - drag.startY) * scaleFactor) / zoom;

    if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
      drag.moved = true;
    }

    setPan(clampPan(drag.originX + dx, drag.originY + dy, zoom));
  };

  const handlePointerUpOrCancel = (e: PointerEvent<SVGSVGElement>) => {
    const drag = dragStartRef.current;
    if (drag && drag.pointerId === e.pointerId) {
      dragStartRef.current = null;
      setIsDragging(false);
    }
  };

  const zoomPercent = Math.round(zoom * 100);

  return (
    <section
      id="sky-map"
      className="border-b border-[#24334A] bg-[#090F1E] py-20 sm:py-24"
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
              ПЛАНЕТАРИЙ · КУПОЛЬНЫЙ АТЛАС
            </p>
            <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-[#F1F5FC] sm:text-4xl">
              ИНТЕРАКТИВНАЯ ЗВЁЗДНАЯ КАРТА
            </h2>
          </div>
          <p className="max-w-lg text-sm leading-relaxed text-[#9BAAC0]">
            Перемещайте купол неба мышью или касанием, приближайте отдельные области и выбирайте
            созвездия, чтобы изучить их главные звёзды.
          </p>
        </motion.div>

        {/* Верхняя панель управления картой */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#24334A] bg-[#050812] p-3 sm:p-4">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Выбор созвездия">
            {CONSTELLATIONS.map((constellation) => {
              const isSelected = constellation.id === selectedId;
              return (
                <button
                  key={constellation.id}
                  type="button"
                  onClick={() => handleSelectConstellation(constellation.id)}
                  aria-pressed={isSelected}
                  className={`min-h-[38px] cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#65C7FF] ${
                    isSelected
                      ? 'bg-[#65C7FF] text-[#050812]'
                      : 'border border-[#24334A] bg-[#090F1E] text-[#9BAAC0] hover:border-[#65C7FF]/60 hover:text-[#F1F5FC]'
                  }`}
                >
                  {constellation.name}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowLines((prev) => !prev)}
              aria-pressed={showLines}
              className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-md border px-3 py-1.5 font-mono text-xs transition-colors focus-visible:outline-2 focus-visible:outline-[#65C7FF] ${
                showLines
                  ? 'border-[#55E6D0] bg-[#55E6D0]/10 text-[#55E6D0]'
                  : 'border-[#24334A] bg-[#090F1E] text-[#9BAAC0] hover:text-[#F1F5FC]'
              }`}
            >
              {showLines ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              <span>Линии</span>
            </button>

            <button
              type="button"
              onClick={() => setShowLabels((prev) => !prev)}
              aria-pressed={showLabels}
              className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-md border px-3 py-1.5 font-mono text-xs transition-colors focus-visible:outline-2 focus-visible:outline-[#65C7FF] ${
                showLabels
                  ? 'border-[#65C7FF] bg-[#65C7FF]/10 text-[#65C7FF]'
                  : 'border-[#24334A] bg-[#090F1E] text-[#9BAAC0] hover:text-[#F1F5FC]'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Подписи</span>
            </button>

            <div className="flex items-center rounded-md border border-[#24334A] bg-[#090F1E]">
              <button
                type="button"
                onClick={() => handleZoomChange(zoom - ZOOM_STEP)}
                disabled={zoom <= MIN_ZOOM}
                aria-label="Отдалить звёздную карту"
                className="flex min-h-[38px] min-w-[38px] cursor-pointer items-center justify-center text-[#F1F5FC] transition-colors hover:bg-[#101A2D] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-[#65C7FF]"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="min-w-[54px] px-2 text-center font-mono text-xs tabular-nums text-[#F1F5FC]">
                {zoomPercent}%
              </span>
              <button
                type="button"
                onClick={() => handleZoomChange(zoom + ZOOM_STEP)}
                disabled={zoom >= MAX_ZOOM}
                aria-label="Приблизить звёздную карту"
                className="flex min-h-[38px] min-w-[38px] cursor-pointer items-center justify-center text-[#F1F5FC] transition-colors hover:bg-[#101A2D] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-[#65C7FF]"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleResetView}
              className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-md border border-[#24334A] bg-[#090F1E] px-3 py-1.5 font-mono text-xs text-[#9BAAC0] transition-colors hover:border-[#65C7FF] hover:text-[#F1F5FC] focus-visible:outline-2 focus-visible:outline-[#65C7FF]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Сбросить</span>
            </button>
          </div>
        </div>

        {/* Основная сетка: Купол + Панель созвездия */}
        <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Круглый купол звёздного неба */}
          <div className="relative overflow-hidden rounded-xl border border-[#24334A] bg-[#050812] p-4 sm:p-6 lg:col-span-7">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#9BAAC0]">
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-[#55E6D0]">
                <Compass className="h-3.5 w-3.5" />
                Купольная проекция неба
              </span>
              <span className="font-mono text-[11px] text-[#9BAAC0]">
                Перетаскивайте карту или выберите звезду
              </span>
            </div>

            <div className="relative mx-auto aspect-square w-full max-w-[560px]">
              <svg
                viewBox="0 0 800 800"
                role="img"
                aria-label={`Интерактивный купол звёздного неба. Активное созвездие: ${activeConstellation.name}`}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUpOrCancel}
                onPointerCancel={handlePointerUpOrCancel}
                className={`h-full w-full touch-none select-none ${
                  isDragging ? 'cursor-grabbing' : 'cursor-grab'
                }`}
              >
                <defs>
                  <clipPath id="sky-dome-clip">
                    <circle cx="400" cy="400" r="370" />
                  </clipPath>
                  <radialGradient id="sky-dome-bg" cx="50%" cy="50%" r="55%">
                    <stop offset="0%" stopColor="#101A2D" />
                    <stop offset="65%" stopColor="#090F1E" />
                    <stop offset="100%" stopColor="#050812" />
                  </radialGradient>
                </defs>

                {/* Внешнее обрамление купола */}
                <circle
                  cx="400"
                  cy="400"
                  r="374"
                  fill="none"
                  stroke="#24334A"
                  strokeWidth="2"
                />
                <circle
                  cx="400"
                  cy="400"
                  r="370"
                  fill="url(#sky-dome-bg)"
                />

                {/* Всё содержимое купола обрезается кругом и трансформируется при панорамировании/масштабировании */}
                <g clipPath="url(#sky-dome-clip)">
                  <g
                    transform={`translate(${400 + pan.x}, ${400 + pan.y}) scale(${zoom}) translate(-400, -400)`}
                  >
                    {/* Координатные круги высоты и перекрестие */}
                    <circle
                      cx="400"
                      cy="400"
                      r="120"
                      fill="none"
                      stroke="#24334A"
                      strokeWidth="1"
                      strokeDasharray="4 6"
                    />
                    <circle
                      cx="400"
                      cy="400"
                      r="240"
                      fill="none"
                      stroke="#24334A"
                      strokeWidth="1"
                      strokeDasharray="4 6"
                    />
                    <circle
                      cx="400"
                      cy="400"
                      r="355"
                      fill="none"
                      stroke="#24334A"
                      strokeWidth="1"
                    />
                    <line
                      x1="400"
                      y1="30"
                      x2="400"
                      y2="770"
                      stroke="#24334A"
                      strokeOpacity="0.6"
                      strokeWidth="1"
                    />
                    <line
                      x1="30"
                      y1="400"
                      x2="770"
                      y2="400"
                      stroke="#24334A"
                      strokeOpacity="0.6"
                      strokeWidth="1"
                    />

                    {/* Слабая полоса Млечного Пути на куполе */}
                    <ellipse
                      cx="400"
                      cy="400"
                      rx="420"
                      ry="95"
                      transform="rotate(-34 400 400)"
                      fill="#65C7FF"
                      fillOpacity="0.04"
                    />

                    {/* Фоновые звёзды купола */}
                    {BACKGROUND_DOME_STARS.map((star, idx) => (
                      <circle
                        key={`bg-star-${idx}`}
                        cx={star.x}
                        cy={star.y}
                        r={star.r / Math.sqrt(zoom)}
                        fill="#F1F5FC"
                        fillOpacity={star.opacity}
                      />
                    ))}

                    {/* Созвездия */}
                    {CONSTELLATIONS.map((constellation) => {
                      const isSelected = constellation.id === selectedId;
                      const starMap = new Map(
                        constellation.stars.map((s) => [s.id, s])
                      );

                      const centroidX =
                        constellation.stars.reduce((acc, s) => acc + s.x, 0) /
                        constellation.stars.length;
                      const minY = Math.min(
                        ...constellation.stars.map((s) => s.y)
                      );

                      return (
                        <g key={constellation.id}>
                          {/* Линии созвездия */}
                          {showLines &&
                            constellation.lines.map(([fromId, toId]) => {
                              const fromStar = starMap.get(fromId);
                              const toStar = starMap.get(toId);
                              if (!fromStar || !toStar) return null;

                              return (
                                <line
                                  key={`${constellation.id}-${fromId}-${toId}`}
                                  x1={fromStar.x}
                                  y1={fromStar.y}
                                  x2={toStar.x}
                                  y2={toStar.y}
                                  stroke={isSelected ? '#65C7FF' : '#9BAAC0'}
                                  strokeOpacity={isSelected ? 0.92 : 0.34}
                                  strokeWidth={
                                    (isSelected ? 2.1 : 1.15) / Math.sqrt(zoom)
                                  }
                                  className="transition-opacity duration-200"
                                />
                              );
                            })}

                          {/* Подпись самого созвездия */}
                          <text
                            x={centroidX}
                            y={Math.max(58, minY - 22)}
                            textAnchor="middle"
                            onClick={() =>
                              handleSelectConstellation(constellation.id)
                            }
                            data-star-interactive="true"
                            className="cursor-pointer select-none font-mono uppercase"
                            fontSize={12 / Math.pow(zoom, 0.4)}
                            letterSpacing="1.6"
                            fill={isSelected ? '#55E6D0' : '#9BAAC0'}
                            fillOpacity={isSelected ? 1 : 0.72}
                          >
                            {constellation.name}
                          </text>

                          {/* Звёзды созвездия */}
                          {constellation.stars.map((star) => {
                            const baseRadius =
                              star.magnitude === 'bright'
                                ? 4.6
                                : star.magnitude === 'medium'
                                ? 3.2
                                : 2.3;
                            const starRadius = baseRadius / Math.pow(zoom, 0.35);
                            const starDisplayName =
                              star.label ?? `Звезда (${constellation.name})`;

                            return (
                              <g
                                key={star.id}
                                data-star-interactive="true"
                                role="button"
                                tabIndex={0}
                                aria-label={`${starDisplayName} — созвездие ${constellation.name}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleSelectConstellation(constellation.id);
                                  setHoveredStar({
                                    starName: starDisplayName,
                                    constellationName: constellation.name,
                                  });
                                }}
                                onMouseEnter={() =>
                                  setHoveredStar({
                                    starName: starDisplayName,
                                    constellationName: constellation.name,
                                  })
                                }
                                onMouseLeave={() => setHoveredStar(null)}
                                onFocus={() =>
                                  setHoveredStar({
                                    starName: starDisplayName,
                                    constellationName: constellation.name,
                                  })
                                }
                                onBlur={() => setHoveredStar(null)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    handleSelectConstellation(constellation.id);
                                  }
                                }}
                                className="cursor-pointer focus:outline-none"
                              >
                                {/* Расширенная область нажатия */}
                                <circle
                                  cx={star.x}
                                  cy={star.y}
                                  r={15 / Math.pow(zoom, 0.35)}
                                  fill="transparent"
                                />

                                {/* Мягкое свечение для ярких звёзд выбранного созвездия */}
                                {isSelected && (
                                  <circle
                                    cx={star.x}
                                    cy={star.y}
                                    r={starRadius * 2.4}
                                    fill={star.color ?? '#65C7FF'}
                                    fillOpacity="0.22"
                                  />
                                )}

                                <circle
                                  cx={star.x}
                                  cy={star.y}
                                  r={starRadius}
                                  fill={
                                    star.color ??
                                    (isSelected ? '#F1F5FC' : '#C8D6EA')
                                  }
                                  stroke={isSelected ? '#050812' : 'none'}
                                  strokeWidth="0.8"
                                />

                                {showLabels && star.label && (
                                  <text
                                    x={star.x + 8 / Math.pow(zoom, 0.4)}
                                    y={star.y + 4 / Math.pow(zoom, 0.4)}
                                    fontSize={10.5 / Math.pow(zoom, 0.45)}
                                    fill={isSelected ? '#F1F5FC' : '#9BAAC0'}
                                    fillOpacity={isSelected ? 0.95 : 0.65}
                                    className="pointer-events-none select-none font-sans"
                                  >
                                    {star.label}
                                  </text>
                                )}
                              </g>
                            );
                          })}
                        </g>
                      );
                    })}
                  </g>
                </g>

                {/* Стороны света по внешнему ободу купола */}
                <g className="pointer-events-none select-none font-mono text-[13px] font-bold">
                  <text x="400" y="20" textAnchor="middle" fill="#65C7FF">
                    С
                  </text>
                  <text x="400" y="792" textAnchor="middle" fill="#9BAAC0">
                    Ю
                  </text>
                  <text x="16" y="405" textAnchor="middle" fill="#9BAAC0">
                    В
                  </text>
                  <text x="784" y="405" textAnchor="middle" fill="#9BAAC0">
                    З
                  </text>
                </g>
              </svg>
            </div>

            {/* Нижняя строка статуса наведения внутри карточки купола */}
            <div className="mt-3 flex min-h-[38px] flex-wrap items-center justify-between gap-2 rounded-lg border border-[#24334A] bg-[#090F1E] px-3.5 py-2 text-xs">
              {hoveredStar ? (
                <p className="text-[#F1F5FC]">
                  <span className="font-mono text-[#55E6D0]">Звезда:</span>{' '}
                  <span className="font-semibold">{hoveredStar.starName}</span>{' '}
                  <span className="text-[#9BAAC0]">
                    · {hoveredStar.constellationName}
                  </span>
                </p>
              ) : (
                <p className="text-[#9BAAC0]">
                  Наведите курсор или выберите звезду для подсказки
                </p>
              )}
              <span className="font-mono text-[11px] text-[#9BAAC0]">
                Активно: {activeConstellation.name}
              </span>
            </div>
          </div>

          {/* Панель информации о выбранном созвездии */}
          <div className="lg:col-span-5">
            <article
              aria-live="polite"
              {...spotlightHandlers}
              className="spotlight-card flex h-full flex-col justify-between rounded-xl border border-[#24334A] bg-[#101A2D] p-6 sm:p-8"
            >
              <div>
                <div className="flex items-center justify-between gap-3 border-b border-[#24334A] pb-4">
                  <span className="font-mono text-xs text-[#55E6D0]">
                    КАРТОЧКА СОЗВЕЗДИЯ
                  </span>
                  <span className="font-mono text-xs text-[#9BAAC0]">
                    {activeConstellation.latinName}
                  </span>
                </div>

                <h3 className="mt-5 font-display text-3xl font-bold text-[#F1F5FC]">
                  {activeConstellation.name}
                </h3>
                <p className="mt-1.5 font-mono text-xs text-[#65C7FF]">
                  {activeConstellation.seasonNote}
                </p>

                <p className="mt-5 text-sm leading-relaxed text-[#F1F5FC]/90 sm:text-base">
                  {activeConstellation.description}
                </p>

                <div className="mt-6 border-t border-[#24334A] pt-5">
                  <p className="font-mono text-[11px] uppercase tracking-wider text-[#F5C76A]">
                    Яркие звёзды созвездия
                  </p>
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {activeConstellation.brightestStars.map((starName) => (
                      <li
                        key={starName}
                        className="rounded-md border border-[#24334A] bg-[#050812] px-3 py-1.5 font-mono text-xs text-[#F1F5FC]"
                      >
                        {starName}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="mt-8 rounded-lg border border-[#24334A] bg-[#050812] p-4">
                <p className="font-mono text-[11px] uppercase tracking-wider text-[#9BAAC0]">
                  Примечание о проекции
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-[#9BAAC0]">
                  Купольная карта является демонстрационной образовательной проекцией для
                  знакомства с очертаниями пяти известных созвездий и не заменяет эфемериды и
                  точные экваториальные координаты для заданной даты и широты.
                </p>
              </div>
            </article>
          </div>
        </div>
      </div>
    </section>
  );
}
