import { useState } from 'react';
import { motion } from 'motion/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { COSMIC_SCALES } from '../data/stellarisData';
import { spotlightHandlers } from '../utils/spotlight';

function ScaleVisualizer({ activeIndex }: { activeIndex: number }) {
  // Каждому уровню соответствует плавное масштабирование и прозрачность слоёв
  return (
    <div
      {...spotlightHandlers}
      className="spotlight-card relative flex h-[320px] items-center justify-center overflow-hidden rounded-xl border border-[#24334A] bg-[#050812] sm:h-[380px]"
    >
      {/* Ненавязчивая радиальная сетка */}
      <svg
        viewBox="0 0 400 400"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-45"
      >
        <circle cx="200" cy="200" r="65" fill="none" stroke="#24334A" strokeWidth="1" />
        <circle cx="200" cy="200" r="125" fill="none" stroke="#24334A" strokeWidth="1" strokeDasharray="3 5" />
        <circle cx="200" cy="200" r="180" fill="none" stroke="#24334A" strokeWidth="1" />
      </svg>

      {/* Уровень 0: Земля */}
      <div
        className="pointer-events-none absolute inset-0 flex items-center justify-center transition-all duration-500 ease-out"
        style={{
          opacity: activeIndex === 0 ? 1 : 0,
          transform: activeIndex === 0 ? 'scale(1)' : 'scale(0.35)',
        }}
      >
        <svg viewBox="0 0 320 320" className="h-64 w-64 sm:h-72 sm:w-72" aria-hidden="true">
          <circle cx="160" cy="160" r="118" fill="none" stroke="#24334A" strokeDasharray="4 4" strokeWidth="1" />
          <circle cx="262" cy="100" r="11" fill="#9BAAC0" />
          <circle cx="160" cy="160" r="64" fill="#1C5D99" stroke="#65C7FF" strokeWidth="2" />
          <path
            d="M126 135 Q150 120 174 142 T196 184 Q165 202 136 185 Z"
            fill="#55E6D0"
            fillOpacity="0.45"
          />
          <circle cx="160" cy="160" r="71" fill="none" stroke="#65C7FF" strokeOpacity="0.3" strokeWidth="5" />
        </svg>
      </div>

      {/* Уровень 1: Солнечная система */}
      <div
        className="pointer-events-none absolute inset-0 flex items-center justify-center transition-all duration-500 ease-out"
        style={{
          opacity: activeIndex === 1 ? 1 : 0,
          transform:
            activeIndex === 1
              ? 'scale(1)'
              : activeIndex < 1
              ? 'scale(1.65)'
              : 'scale(0.35)',
        }}
      >
        <svg viewBox="0 0 320 320" className="h-64 w-64 sm:h-72 sm:w-72" aria-hidden="true">
          {[38, 60, 86, 114, 140].map((r) => (
            <circle key={r} cx="160" cy="160" r={r} fill="none" stroke="#24334A" strokeWidth="1.1" />
          ))}
          <circle cx="160" cy="160" r="14" fill="#F5C76A" />
          <circle cx="198" cy="160" r="4" fill="#9BAAC0" />
          <circle cx="160" cy="100" r="5" fill="#65C7FF" />
          <circle cx="96" cy="218" r="8" fill="#D8B48A" />
          <circle cx="256" cy="100" r="7" fill="#E9D29C" />
          <circle cx="24" cy="182" r="5.5" fill="#4F9DFB" />
        </svg>
      </div>

      {/* Уровень 2: Млечный Путь */}
      <div
        className="pointer-events-none absolute inset-0 flex items-center justify-center transition-all duration-500 ease-out"
        style={{
          opacity: activeIndex === 2 ? 1 : 0,
          transform:
            activeIndex === 2
              ? 'scale(1)'
              : activeIndex < 2
              ? 'scale(1.65)'
              : 'scale(0.35)',
        }}
      >
        <svg viewBox="0 0 320 320" className="h-64 w-64 sm:h-72 sm:w-72" aria-hidden="true">
          <g transform="rotate(-18 160 160)">
            {[0, 90, 180, 270].map((deg) => (
              <path
                key={deg}
                d="M160 160 C190 120, 240 112, 286 146"
                transform={`rotate(${deg} 160 160)`}
                fill="none"
                stroke="#55E6D0"
                strokeOpacity="0.65"
                strokeWidth="2.5"
              />
            ))}
            <rect x="136" y="152" width="48" height="16" rx="8" fill="#F5C76A" fillOpacity="0.78" />
            <circle cx="160" cy="160" r="7" fill="#F1F5FC" />
            <circle cx="218" cy="134" r="4" fill="#65C7FF" />
            <circle cx="218" cy="134" r="9" fill="none" stroke="#65C7FF" strokeOpacity="0.55" strokeWidth="1" />
          </g>
        </svg>
      </div>

      {/* Уровень 3: Местная группа галактик */}
      <div
        className="pointer-events-none absolute inset-0 flex items-center justify-center transition-all duration-500 ease-out"
        style={{
          opacity: activeIndex === 3 ? 1 : 0,
          transform:
            activeIndex === 3
              ? 'scale(1)'
              : activeIndex < 3
              ? 'scale(1.65)'
              : 'scale(0.4)',
        }}
      >
        <svg viewBox="0 0 320 320" className="h-64 w-64 sm:h-72 sm:w-72" aria-hidden="true">
          <line x1="108" y1="194" x2="215" y2="112" stroke="#24334A" strokeDasharray="3 4" strokeWidth="1.2" />
          <line x1="215" y1="112" x2="246" y2="178" stroke="#24334A" strokeDasharray="3 4" strokeWidth="1.2" />

          {/* Млечный Путь */}
          <ellipse cx="108" cy="194" rx="28" ry="12" transform="rotate(-24 108 194)" fill="#65C7FF" fillOpacity="0.35" stroke="#65C7FF" />
          <circle cx="108" cy="194" r="4" fill="#F1F5FC" />

          {/* Андромеда */}
          <ellipse cx="215" cy="112" rx="36" ry="14" transform="rotate(28 215 112)" fill="#55E6D0" fillOpacity="0.35" stroke="#55E6D0" />
          <circle cx="215" cy="112" r="5" fill="#F1F5FC" />

          {/* Треугольник */}
          <ellipse cx="246" cy="178" rx="16" ry="8" transform="rotate(-10 246 178)" fill="#F5C76A" fillOpacity="0.35" stroke="#F5C76A" />

          {/* Карликовые галактики */}
          <circle cx="80" cy="148" r="3" fill="#9BAAC0" />
          <circle cx="152" cy="235" r="2.5" fill="#9BAAC0" />
          <circle cx="176" cy="78" r="2.5" fill="#9BAAC0" />
        </svg>
      </div>

      {/* Уровень 4: Наблюдаемая Вселенная */}
      <div
        className="pointer-events-none absolute inset-0 flex items-center justify-center transition-all duration-500 ease-out"
        style={{
          opacity: activeIndex === 4 ? 1 : 0,
          transform: activeIndex === 4 ? 'scale(1)' : 'scale(1.6)',
        }}
      >
        <svg viewBox="0 0 320 320" className="h-64 w-64 sm:h-72 sm:w-72" aria-hidden="true">
          <circle cx="160" cy="160" r="134" fill="none" stroke="#F5C76A" strokeOpacity="0.45" strokeWidth="1.5" strokeDasharray="5 5" />
          <g stroke="#65C7FF" strokeOpacity="0.42" strokeWidth="1.1" fill="none">
            <path d="M56 130 Q112 95 154 148 T260 120" />
            <path d="M72 215 Q138 175 182 222 T258 195" />
            <path d="M114 68 Q155 128 136 205 T180 264" />
            <path d="M198 62 Q178 138 228 192" />
          </g>
          {[
            [112, 108],
            [154, 148],
            [216, 134],
            [138, 198],
            [184, 220],
            [228, 192],
            [86, 168],
          ].map(([cx, cy], idx) => (
            <circle key={idx} cx={cx} cy={cy} r="3.2" fill="#F5C76A" />
          ))}
          <circle cx="160" cy="160" r="5" fill="#55E6D0" />
        </svg>
      </div>

      <span className="absolute bottom-3 left-4 font-mono text-[11px] text-[#9BAAC0]">
        Концептуальная схема уровня {COSMIC_SCALES[activeIndex].step} / 05
      </span>
    </div>
  );
}

export function CosmicScalesSection() {
  const [activeIndex, setActiveIndex] = useState(0);
  const currentScale = COSMIC_SCALES[activeIndex];

  const handlePrev = () => {
    setActiveIndex((prev) => Math.max(0, prev - 1));
  };

  const handleNext = () => {
    setActiveIndex((prev) => Math.min(COSMIC_SCALES.length - 1, prev + 1));
  };

  return (
    <section
      id="cosmic-scales"
      className="border-b border-[#24334A] bg-[#090F1E] py-20 sm:py-24"
    >
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col gap-4 border-b border-[#24334A] pb-8 md:flex-row md:items-end md:justify-between"
        >
          <div>
            <p className="font-mono text-xs font-medium tracking-[0.16em] text-[#55E6D0]">
              КОСМИЧЕСКИЕ МАСШТАБЫ
            </p>
            <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-[#F1F5FC] sm:text-4xl">
              ОТ ПЛАНЕТЫ ДО НАБЛЮДАЕМОЙ ВСЕЛЕННОЙ
            </h2>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-[#9BAAC0]">
            Переключайте ступени масштаба, чтобы проследить, как наш родной мир вписывается в
            крупнейшие структуры космоса.
          </p>
        </motion.div>

        {/* Ступени масштабов */}
        <div
          role="tablist"
          aria-label="Уровни космического масштаба"
          className="mt-8 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5"
        >
          {COSMIC_SCALES.map((tier, idx) => {
            const isActive = idx === activeIndex;
            return (
              <button
                key={tier.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveIndex(idx)}
                {...spotlightHandlers}
                className={`spotlight-card flex min-h-[58px] cursor-pointer flex-col justify-center rounded-lg border px-4 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-[#65C7FF] ${
                  isActive
                    ? 'border-[#65C7FF] bg-[#101A2D]'
                    : 'border-[#24334A] bg-[#050812]/80 hover:border-[#65C7FF]/50'
                }`}
              >
                <span className="font-mono text-[11px] text-[#65C7FF]">
                  ШАГ {tier.step}
                </span>
                <span className="mt-0.5 font-display text-sm font-bold text-[#F1F5FC]">
                  {tier.name}
                </span>
              </button>
            );
          })}
        </div>

        {/* Основная визуализация + описание уровня */}
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <ScaleVisualizer activeIndex={activeIndex} />
          </div>

          <div className="lg:col-span-5">
            <article
              aria-live="polite"
              {...spotlightHandlers}
              className="spotlight-card flex h-full flex-col justify-between rounded-xl border border-[#24334A] bg-[#101A2D] p-6 sm:p-8"
            >
              <div>
                <div className="flex items-center justify-between gap-2 border-b border-[#24334A] pb-4">
                  <span className="font-mono text-xs text-[#F5C76A]">
                    УРОВЕНЬ {currentScale.step}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handlePrev}
                      disabled={activeIndex === 0}
                      aria-label="Предыдущий масштаб"
                      className="flex min-h-[36px] min-w-[36px] cursor-pointer items-center justify-center rounded-md border border-[#24334A] bg-[#050812] text-[#F1F5FC] transition-colors hover:border-[#65C7FF] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-[#65C7FF]"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={handleNext}
                      disabled={activeIndex === COSMIC_SCALES.length - 1}
                      aria-label="Следующий масштаб"
                      className="flex min-h-[36px] min-w-[36px] cursor-pointer items-center justify-center rounded-md border border-[#24334A] bg-[#050812] text-[#F1F5FC] transition-colors hover:border-[#65C7FF] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-[#65C7FF]"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <h3 className="mt-5 font-display text-3xl font-bold text-[#F1F5FC]">
                  {currentScale.name}
                </h3>
                <p className="mt-2 font-mono text-sm font-semibold tabular-nums text-[#55E6D0]">
                  {currentScale.approxSpan}
                </p>

                <p className="mt-4 text-sm leading-relaxed text-[#F1F5FC]/90 sm:text-base">
                  {currentScale.description}
                </p>
              </div>

              <div className="mt-6 space-y-3">
                <div className="rounded-lg border border-[#24334A] bg-[#050812] p-4">
                  <p className="font-mono text-[11px] uppercase tracking-wider text-[#65C7FF]">
                    Ориентир скорости света
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#9BAAC0]">
                    {currentScale.contextNote}
                  </p>
                </div>

                <p className="text-xs leading-relaxed text-[#9BAAC0]">
                  Визуальные пропорции между уровнями показаны условно, чтобы передать иерархию
                  космических структур на одном экране.
                </p>
              </div>
            </article>
          </div>
        </div>
      </div>
    </section>
  );
}
