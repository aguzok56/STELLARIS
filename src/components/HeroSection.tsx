import { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, ChevronDown, Compass } from 'lucide-react';
import { HERO_NEBULA_IMAGE } from '../data/stellarisData';

interface HeroSectionProps {
  introDone: boolean;
  onExploreUniverse: () => void;
  onOpenSkyMap: () => void;
}

const HERO_STARS = [
  { x: 8, y: 18, r: 1.3, delay: '0s', color: '#F1F5FC' },
  { x: 18, y: 42, r: 1.8, delay: '1.1s', color: '#65C7FF' },
  { x: 26, y: 14, r: 1.1, delay: '2.4s', color: '#F1F5FC' },
  { x: 35, y: 78, r: 1.6, delay: '0.7s', color: '#55E6D0' },
  { x: 46, y: 24, r: 1.2, delay: '1.8s', color: '#F5C76A' },
  { x: 54, y: 84, r: 1.4, delay: '2.9s', color: '#F1F5FC' },
  { x: 64, y: 16, r: 1.7, delay: '0.4s', color: '#65C7FF' },
  { x: 76, y: 72, r: 1.2, delay: '1.5s', color: '#F1F5FC' },
  { x: 88, y: 28, r: 1.9, delay: '2.1s', color: '#F5C76A' },
  { x: 92, y: 60, r: 1.3, delay: '0.9s', color: '#55E6D0' },
  { x: 14, y: 74, r: 1.5, delay: '2.2s', color: '#F1F5FC' },
  { x: 70, y: 42, r: 1.1, delay: '1.4s', color: '#F1F5FC' },
];

export function HeroSection({
  introDone,
  onExploreUniverse,
  onOpenSkyMap,
}: HeroSectionProps) {
  const [nebulaError, setNebulaError] = useState(false);

  return (
    <section
      id="hero"
      className="relative flex min-h-screen items-center overflow-hidden border-b border-[#24334A] bg-[#050812]/50 pt-16"
    >
      {/* Одна сдержанная фоновая иллюстрация туманности под векторной сценой */}
      {!nebulaError && (
        <img
          src={HERO_NEBULA_IMAGE}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          onError={() => setNebulaError(true)}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-30"
        />
      )}

      {/* Собственное движущееся звёздное поле SVG */}
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="animate-star-drift pointer-events-none absolute inset-0 h-full w-full"
      >
        {HERO_STARS.map((star, idx) => (
          <circle
            key={idx}
            cx={star.x}
            cy={star.y}
            r={star.r * 0.16}
            fill={star.color}
            className="animate-twinkle"
            style={{ animationDelay: star.delay }}
          />
        ))}
      </svg>

      {/* Мягкий затемняющий слой по краям */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#050812]/45 via-transparent to-[#050812]/78"
      />

      <div className="relative z-10 mx-auto w-full max-w-[1280px] px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
          {/* Текстовый фокус слева */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={introDone ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 }}
            transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6"
          >
            <p className="font-mono text-xs font-medium tracking-[0.2em] text-[#55E6D0]">
              STELLARIS · ЦИФРОВОЕ ПУТЕШЕСТВИЕ ПО КОСМОСУ
            </p>

            <h1 className="mt-4 font-display text-[clamp(2.5rem,5.4vw,4.5rem)] font-extrabold leading-[1.0] tracking-[-0.025em] text-[#F1F5FC]">
              ВСЕЛЕННАЯ
              <br />
              БЕЗ ГРАНИЦ
            </h1>

            <p className="mt-6 max-w-xl text-base leading-relaxed text-[#9BAAC0] sm:text-lg">
              Миллиарды галактик. Неисчислимое количество звёзд. Бесконечность открытий. Начни
              исследование космоса прямо сейчас.
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={onExploreUniverse}
                className="inline-flex min-h-[46px] cursor-pointer items-center gap-2 whitespace-nowrap shrink-0 rounded-md bg-[#65C7FF] px-6 py-3 text-sm font-semibold text-[#050812] transition-colors duration-150 hover:bg-[#55E6D0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#65C7FF]"
              >
                <span>Исследовать Вселенную</span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onOpenSkyMap}
                className="inline-flex min-h-[46px] cursor-pointer items-center gap-2 whitespace-nowrap shrink-0 rounded-md border border-[#24334A] bg-[#090F1E]/80 px-6 py-3 text-sm font-medium text-[#F1F5FC] transition-colors duration-150 hover:border-[#65C7FF] hover:text-[#65C7FF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#65C7FF]"
              >
                <Compass className="h-4 w-4 shrink-0 text-[#55E6D0]" aria-hidden="true" />
                <span>Открыть карту космоса</span>
              </button>
            </div>
          </motion.div>

          {/* Правая космическая сцена: стилизованная спиральная галактика и разноглубинные планеты (SVG/CSS) */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={introDone ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.8, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6"
          >
            <div className="relative mx-auto flex aspect-square max-w-[490px] items-center justify-center">
              {/* Далёкая малая планета (верхний левый план) */}
              <div
                aria-hidden="true"
                className="absolute left-6 top-10 h-9 w-9 rounded-full border border-[#55E6D0]/50 bg-[#090F1E] shadow-[inset_-6px_-6px_12px_rgba(5,8,18,0.95),inset_4px_4px_10px_rgba(85,230,208,0.28)] sm:left-10 sm:top-12"
              />

              {/* Ближняя планета с тонким кольцом (нижний правый план) */}
              <div
                aria-hidden="true"
                className="absolute bottom-8 right-4 z-20 flex h-16 w-16 items-center justify-center sm:bottom-12 sm:right-8"
              >
                <div className="h-12 w-12 rounded-full border border-[#F5C76A]/55 bg-[#101A2D] shadow-[inset_-9px_-8px_16px_rgba(5,8,18,0.95),inset_5px_5px_12px_rgba(245,199,106,0.3)]" />
                <div className="pointer-events-none absolute h-5 w-20 -rotate-12 rounded-full border border-[#F5C76A]/45" />
              </div>

              {/* Стилизованная спиральная галактика (SVG + вращение) */}
              <div className="relative flex h-[86%] w-[86%] items-center justify-center rounded-full border border-[#24334A]/60">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute h-56 w-56 rounded-full blur-2xl"
                  style={{
                    background:
                      'radial-gradient(circle, rgba(101,199,255,0.22) 0%, rgba(85,230,208,0.08) 55%, transparent 75%)',
                  }}
                />

                <svg
                  viewBox="0 0 360 360"
                  aria-label="Стилизованная векторная схема спиральной галактики и орбит"
                  className="animate-galaxy-spin h-full w-full"
                >
                  <circle cx="180" cy="180" r="158" fill="none" stroke="#24334A" strokeWidth="1" strokeDasharray="3 6" />
                  <circle cx="180" cy="180" r="118" fill="none" stroke="#24334A" strokeOpacity="0.8" strokeWidth="1" />

                  {/* Четыре спиральных рукава */}
                  {[0, 90, 180, 270].map((angle) => (
                    <g key={angle} transform={`rotate(${angle} 180 180)`}>
                      <path
                        d="M 180 180 C 205 145, 255 125, 315 150"
                        fill="none"
                        stroke="#65C7FF"
                        strokeOpacity="0.65"
                        strokeWidth="1.6"
                      />
                      <path
                        d="M 180 180 C 198 158, 240 142, 290 164"
                        fill="none"
                        stroke="#55E6D0"
                        strokeOpacity="0.4"
                        strokeWidth="1"
                        strokeDasharray="2 5"
                      />
                      <circle cx="245" cy="138" r="2.2" fill="#F1F5FC" />
                      <circle cx="288" cy="144" r="1.8" fill="#65C7FF" />
                    </g>
                  ))}

                  {/* Галактическое ядро */}
                  <circle cx="180" cy="180" r="24" fill="#F5C76A" fillOpacity="0.2" />
                  <circle cx="180" cy="180" r="12" fill="#F5C76A" fillOpacity="0.85" />
                  <circle cx="180" cy="180" r="5" fill="#F1F5FC" />
                </svg>

                {/* Спутник на средней орбите */}
                <div
                  aria-hidden="true"
                  className="animate-galaxy-spin-medium pointer-events-none absolute h-[74%] w-[74%]"
                >
                  <span className="absolute -top-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rounded-full border border-[#65C7FF] bg-[#050812]" />
                </div>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Индикатор прокрутки вниз */}
        <div className="mt-10 flex justify-center">
          <button
            type="button"
            onClick={onExploreUniverse}
            aria-label="Прокрутить вниз к разделу Вселенная"
            className="inline-flex cursor-pointer flex-col items-center gap-1.5 rounded-md px-3 py-2 text-xs text-[#9BAAC0] transition-colors hover:text-[#65C7FF] focus-visible:outline-2 focus-visible:outline-[#65C7FF]"
          >
            <span className="font-mono text-[11px] tracking-widest uppercase">
              Начать погружение
            </span>
            <ChevronDown className="animate-scroll-cue h-4 w-4 text-[#65C7FF]" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
}
