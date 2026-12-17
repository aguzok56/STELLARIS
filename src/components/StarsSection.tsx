import { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowUpRight, Rocket } from 'lucide-react';
import { STARS_CATALOG, type StarId } from '../data/stellarisData';
import { spotlightHandlers } from '../utils/spotlight';

interface StarsSectionProps {
  onOpenTrappistExpedition?: () => void;
}

export function StarsSection({ onOpenTrappistExpedition }: StarsSectionProps) {
  const [selectedStarId, setSelectedStarId] = useState<StarId>('sun');
  const activeStar =
    STARS_CATALOG.find((s) => s.id === selectedStarId) ?? STARS_CATALOG[0];

  return (
    <section
      id="stars"
      className="border-b border-[#24334A] bg-[#050812]/86 py-20 sm:py-24"
    >
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col gap-6 border-b border-[#24334A] pb-8 lg:flex-row lg:items-end lg:justify-between"
        >
          <div>
            <p className="font-mono text-xs font-medium tracking-[0.16em] text-[#F5C76A]">
              АСТРОФИЗИКА СВЕТИЛ
            </p>
            <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-[#F1F5FC] sm:text-4xl">
              СВЕТ ДАЛЁКИХ МИРОВ
            </h2>
          </div>

          {/* Переключатель звёзд */}
          <div
            role="tablist"
            aria-label="Выбор звезды"
            className="flex flex-wrap gap-1.5 rounded-lg border border-[#24334A] bg-[#090F1E] p-1"
          >
            {STARS_CATALOG.map((star) => {
              const isActive = star.id === selectedStarId;
              return (
                <button
                  key={star.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setSelectedStarId(star.id)}
                  className={`min-h-[38px] cursor-pointer whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#65C7FF] ${
                    isActive
                      ? 'bg-[#65C7FF] text-[#050812]'
                      : 'text-[#9BAAC0] hover:bg-[#101A2D] hover:text-[#F1F5FC]'
                  }`}
                >
                  {star.name}
                </button>
              );
            })}
          </div>
        </motion.div>

        <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Левая часть: визуальное сравнение размеров звёзд */}
          <div
            {...spotlightHandlers}
            className="spotlight-card rounded-xl border border-[#24334A] bg-[#090F1E] p-6 sm:p-8 lg:col-span-7"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#24334A] pb-4">
              <h3 className="font-display text-lg font-bold text-[#F1F5FC]">
                Визуальное сравнение относительных размеров
              </h3>
              <span className="font-mono text-[11px] text-[#9BAAC0]">
                Нажмите на звезду для выбора
              </span>
            </div>

            {/* Ряд дисков звёзд (адаптивный горизонтальный обзор) */}
            <div className="mt-6 flex min-h-[220px] flex-wrap items-end justify-around gap-5 py-4">
              {STARS_CATALOG.map((star) => {
                const isSelected = star.id === selectedStarId;
                return (
                  <button
                    key={star.id}
                    type="button"
                    onClick={() => setSelectedStarId(star.id)}
                    aria-pressed={isSelected}
                    aria-label={`Выбрать звезду ${star.name}`}
                    className="group flex cursor-pointer flex-col items-center gap-3 rounded-lg p-2 transition-opacity focus-visible:outline-2 focus-visible:outline-[#65C7FF]"
                  >
                    <div
                      className={`rounded-full transition-transform duration-300 ${
                        isSelected ? 'scale-105' : 'opacity-75 group-hover:opacity-100'
                      }`}
                      style={{
                        width: `${star.visualDiameterPx}px`,
                        height: `${star.visualDiameterPx}px`,
                        backgroundColor: star.color,
                        boxShadow: isSelected
                          ? `0 0 32px ${star.glowColor}, 0 0 0 2px #65C7FF`
                          : `0 0 18px ${star.glowColor}`,
                      }}
                    />
                    <span
                      className={`font-mono text-xs ${
                        isSelected ? 'font-semibold text-[#65C7FF]' : 'text-[#9BAAC0]'
                      }`}
                    >
                      {star.name}
                    </span>
                  </button>
                );
              })}
            </div>

            <p className="mt-4 border-t border-[#24334A] pt-4 text-xs leading-relaxed text-[#9BAAC0]">
              Иллюстративное сопоставление: для сверхгигантов вроде Бетельгейзе (чьи размеры в
              сотни раз больше солнечных) показан сжатый художественный масштаб, чтобы все светила
              помещались на одном экране.
            </p>
          </div>

          {/* Правая часть: карточка характеристик выбранной звезды */}
          <div className="lg:col-span-5">
            <article
              aria-live="polite"
              {...spotlightHandlers}
              className="spotlight-card flex h-full flex-col justify-between rounded-xl border border-[#24334A] bg-[#101A2D] p-6 sm:p-8"
            >
              <div>
                <div className="flex items-center justify-between gap-4 border-b border-[#24334A] pb-4">
                  <span className="font-mono text-xs text-[#55E6D0]">ПАСПОРТ ЗВЕЗДЫ</span>
                  <span
                    aria-hidden="true"
                    className="h-4 w-4 rounded-full"
                    style={{
                      backgroundColor: activeStar.color,
                      boxShadow: `0 0 12px ${activeStar.glowColor}`,
                    }}
                  />
                </div>

                <h3 className="mt-5 font-display text-3xl font-bold text-[#F1F5FC]">
                  {activeStar.name}
                </h3>
                <p className="mt-1 font-mono text-xs text-[#65C7FF]">{activeStar.type}</p>

                <dl className="mt-5 space-y-3 border-y border-[#24334A] py-4 text-sm">
                  <div>
                    <dt className="font-mono text-[11px] uppercase tracking-wider text-[#9BAAC0]">
                      Примерное расстояние от Земли
                    </dt>
                    <dd className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#F1F5FC]">
                      {activeStar.distance}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[11px] uppercase tracking-wider text-[#9BAAC0]">
                      Относительный размер
                    </dt>
                    <dd className="mt-0.5 text-sm text-[#F5C76A]">{activeStar.relativeNote}</dd>
                  </div>
                </dl>

                <p className="mt-5 text-sm leading-relaxed text-[#F1F5FC]/90 sm:text-base">
                  {activeStar.description}
                </p>
              </div>

              <div className="mt-6 rounded-lg border border-[#24334A] bg-[#050812] p-4">
                <p className="font-mono text-[11px] uppercase tracking-wider text-[#F5C76A]">
                  Интересный факт
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-[#9BAAC0]">
                  {activeStar.fact}
                </p>
              </div>
            </article>
          </div>
        </div>

        {/* Точка входа в 3D-экспедицию по планетной системе TRAPPIST-1 */}
        {onOpenTrappistExpedition && (
          <div
            {...spotlightHandlers}
            className="spotlight-card mt-8 flex flex-col gap-6 rounded-xl border border-[#24334A] bg-[#090F1E] p-6 sm:p-8 lg:flex-row lg:items-center lg:justify-between"
          >
            <div className="min-w-0 max-w-2xl">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#9BAAC0]">
                <span className="font-mono font-semibold text-[#FF7043]">
                  Ультрахолодный карлик M8V
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">40,66 ± 0,04 св. года (Gaia DR3)</span>
                <span aria-hidden="true">·</span>
                <span>7 землеподобных планет (b–h)</span>
              </div>

              <div className="mt-2.5 flex items-center gap-3">
                <span
                  aria-hidden="true"
                  className="h-4 w-4 shrink-0 rounded-full bg-[#FF7043]"
                  style={{ boxShadow: '0 0 18px rgba(255, 112, 67, 0.7)' }}
                />
                <h3 className="font-display text-2xl font-bold tracking-tight text-[#F1F5FC]">
                  Система TRAPPIST-1
                </h3>
              </div>

              <p className="mt-2.5 text-sm leading-relaxed text-[#9BAAC0]">
                Компактная резонансная система с приближённым соотношением средних орбитальных
                движений n_i ≈ 24 : 15 : 9 : 6 : 4 : 3 : 2 и актуальными научными данными
                наблюдений JWST (MIRI, NIRISS SOSS, NIRSpec) по состоянию на декабрь 2026 года.
              </p>
            </div>

            <div className="flex shrink-0 flex-col items-start gap-2 lg:items-end">
              <button
                type="button"
                onClick={onOpenTrappistExpedition}
                className="inline-flex min-h-[46px] cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg bg-[#65C7FF] px-5 py-3 font-display text-sm font-bold text-[#050812] transition-colors hover:bg-[#55E6D0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#65C7FF]"
              >
                <Rocket className="h-4 w-4 shrink-0" />
                <span>Исследовать TRAPPIST-1 в 3D</span>
                <ArrowUpRight className="h-4 w-4 shrink-0" />
              </button>
              <span className="font-mono text-[11px] text-[#9BAAC0]">
                Прямой запуск свободной 3D-экспедиции
              </span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
