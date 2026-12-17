import { useState } from 'react';
import { motion } from 'motion/react';
import { GALAXIES_CATALOG, type GalaxyData, type GalaxyId } from '../data/stellarisData';
import { spotlightHandlers } from '../utils/spotlight';

function GalaxySchematic({
  galaxy,
  zoomed,
}: {
  galaxy: GalaxyData;
  zoomed: boolean;
}) {
  if (galaxy.id === 'sombrero') {
    return (
      <svg
        viewBox="0 0 360 240"
        aria-label={`Схематичная иллюстрация: ${galaxy.name}`}
        className={`h-full w-full transition-transform duration-500 ease-out ${
          zoomed ? 'scale-[1.15]' : 'scale-100'
        }`}
      >
        <g transform={`rotate(${galaxy.tiltDeg} 180 120)`}>
          <ellipse cx="180" cy="120" rx="115" ry="52" fill="#F5C76A" fillOpacity="0.12" />
          <ellipse cx="180" cy="120" rx="54" ry="38" fill="#F5C76A" fillOpacity="0.34" />
          <ellipse cx="180" cy="120" rx="140" ry="22" fill="none" stroke="#F1F5FC" strokeOpacity="0.45" strokeWidth="4" />
          <ellipse cx="180" cy="124" rx="142" ry="18" fill="none" stroke="#050812" strokeWidth="6" />
          <circle cx="180" cy="120" r="14" fill="#F1F5FC" fillOpacity="0.9" />
        </g>
      </svg>
    );
  }

  const angles = Array.from({ length: galaxy.armCount }, (_, i) => (360 / galaxy.armCount) * i);

  return (
    <svg
      viewBox="0 0 360 240"
      aria-label={`Схематичная иллюстрация: ${galaxy.name}`}
      className={`h-full w-full transition-transform duration-500 ease-out ${
        zoomed ? 'scale-[1.16]' : 'scale-100'
      }`}
    >
      <g transform={`rotate(${galaxy.tiltDeg} 180 120)`}>
        <ellipse
          cx="180"
          cy="120"
          rx="126"
          ry="74"
          fill={galaxy.accentColor}
          fillOpacity="0.06"
          stroke="#24334A"
          strokeWidth="1"
          strokeDasharray="3 5"
        />
        {angles.map((angle) => (
          <g key={angle} transform={`rotate(${angle} 180 120)`}>
            <path
              d="M 180 120 C 210 92, 255 88, 294 114"
              fill="none"
              stroke={galaxy.accentColor}
              strokeOpacity="0.72"
              strokeWidth="2.2"
            />
            <path
              d="M 180 120 C 202 104, 240 100, 272 122"
              fill="none"
              stroke="#F1F5FC"
              strokeOpacity="0.32"
              strokeWidth="1"
              strokeDasharray="2 4"
            />
            <circle cx="242" cy="98" r="2" fill="#F1F5FC" />
            <circle cx="276" cy="108" r="1.6" fill={galaxy.accentColor} />
          </g>
        ))}

        {galaxy.hasBar ? (
          <rect
            x="154"
            y="112"
            width="52"
            height="16"
            rx="8"
            fill="#F5C76A"
            fillOpacity="0.72"
          />
        ) : (
          <circle cx="180" cy="120" r="18" fill="#F5C76A" fillOpacity="0.45" />
        )}
        <circle cx="180" cy="120" r="7" fill="#F1F5FC" />
      </g>
    </svg>
  );
}

export function GalaxiesSection() {
  const [selectedId, setSelectedId] = useState<GalaxyId>('milky-way');
  const [zoomActive, setZoomActive] = useState(true);

  const activeGalaxy =
    GALAXIES_CATALOG.find((g) => g.id === selectedId) ?? GALAXIES_CATALOG[0];

  const handleSelectGalaxy = (id: GalaxyId) => {
    setSelectedId(id);
    setZoomActive(true);
  };

  return (
    <section
      id="galaxies"
      className="border-b border-[#24334A] bg-[#090F1E]/88 py-20 sm:py-24"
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
              ЗВЁЗДНЫЕ СИСТЕМЫ
            </p>
            <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-[#F1F5FC] sm:text-4xl">
              ОСТРОВА В БЕСКОНЕЧНОСТИ
            </h2>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-[#9BAAC0]">
            Выберите галактику, чтобы рассмотреть её схематичную структуру с плавным визуальным
            приближением.
          </p>
        </motion.div>

        <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Переключатель 4 галактик */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1">
            {GALAXIES_CATALOG.map((galaxy) => {
              const isSelected = galaxy.id === selectedId;
              return (
                <button
                  key={galaxy.id}
                  type="button"
                  onClick={() => handleSelectGalaxy(galaxy.id)}
                  aria-pressed={isSelected}
                  {...spotlightHandlers}
                  className={`spotlight-card flex cursor-pointer flex-col rounded-xl border p-5 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#65C7FF] ${
                    isSelected
                      ? 'border-[#65C7FF] bg-[#101A2D]'
                      : 'border-[#24334A] bg-[#050812]/70 hover:border-[#65C7FF]/50'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-display text-xl font-bold text-[#F1F5FC]">
                      {galaxy.name}
                    </h3>
                    <span className="font-mono text-[11px] text-[#55E6D0]">
                      {isSelected ? 'Выбрано' : 'Схема'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#65C7FF]">{galaxy.type}</p>
                  <p className="mt-2 font-mono text-[11px] text-[#9BAAC0]">
                    {galaxy.distance}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Правая сцена выбранной галактики с увеличением и описанием */}
          <div className="lg:col-span-7">
            <div
              aria-live="polite"
              {...spotlightHandlers}
              className="spotlight-card flex h-full flex-col overflow-hidden rounded-xl border border-[#24334A] bg-[#050812]"
            >
              <div className="relative h-64 overflow-hidden border-b border-[#24334A] bg-[#050812]/65 sm:h-72">
                <GalaxySchematic galaxy={activeGalaxy} zoomed={zoomActive} />
                <div className="absolute bottom-3 right-3 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setZoomActive((z) => !z)}
                    aria-pressed={zoomActive}
                    className="min-h-[34px] cursor-pointer rounded-md border border-[#24334A] bg-[#090F1E]/90 px-3 py-1 font-mono text-xs text-[#65C7FF] transition-colors hover:border-[#65C7FF] focus-visible:outline-2 focus-visible:outline-[#65C7FF]"
                  >
                    {zoomActive ? 'Обычный масштаб' : 'Приблизить схему'}
                  </button>
                </div>
                <span className="absolute left-4 top-3 font-mono text-[11px] text-[#9BAAC0]">
                  Схематичная векторная модель
                </span>
              </div>

              <div className="flex flex-1 flex-col justify-between bg-[#101A2D]/82 p-6 sm:p-8">
                <div>
                  <h3 className="font-display text-2xl font-bold text-[#F1F5FC]">
                    {activeGalaxy.name}
                  </h3>
                  <p className="mt-1 font-mono text-xs text-[#55E6D0]">{activeGalaxy.type}</p>
                  <p className="mt-4 text-sm leading-relaxed text-[#F1F5FC]/90 sm:text-base">
                    {activeGalaxy.description}
                  </p>
                </div>

                <div className="mt-6 rounded-lg border border-[#24334A] bg-[#050812] p-4">
                  <p className="font-mono text-[11px] uppercase tracking-wider text-[#F5C76A]">
                    Научный факт
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#9BAAC0]">
                    {activeGalaxy.fact}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
