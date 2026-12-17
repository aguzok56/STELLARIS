import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, X } from 'lucide-react';
import {
  UNIVERSE_DIRECTIONS,
  type UniverseCategoryId,
  type UniverseDirection,
} from '../data/stellarisData';
import { spotlightHandlers } from '../utils/spotlight';

interface UniverseSectionProps {
  onJumpToSection: (sectionId: string) => void;
}

function DirectionArtwork({ id }: { id: UniverseCategoryId }) {
  if (id === 'stars') {
    return (
      <svg viewBox="0 0 180 120" aria-hidden="true" className="h-28 w-full">
        <circle cx="90" cy="60" r="34" fill="#F5C76A" fillOpacity="0.14" />
        <circle cx="90" cy="60" r="18" fill="#F5C76A" />
        <line x1="36" y1="60" x2="144" y2="60" stroke="#F5C76A" strokeOpacity="0.45" strokeWidth="1" />
        <line x1="90" y1="16" x2="90" y2="104" stroke="#F5C76A" strokeOpacity="0.45" strokeWidth="1" />
        <circle cx="44" cy="30" r="1.5" fill="#F1F5FC" />
        <circle cx="140" cy="88" r="2" fill="#65C7FF" />
      </svg>
    );
  }
  if (id === 'planets') {
    return (
      <svg viewBox="0 0 180 120" aria-hidden="true" className="h-28 w-full">
        <ellipse cx="90" cy="60" rx="58" ry="18" transform="rotate(-18 90 60)" fill="none" stroke="#65C7FF" strokeOpacity="0.55" strokeWidth="1.4" />
        <circle cx="90" cy="60" r="22" fill="#101A2D" stroke="#65C7FF" strokeWidth="1.8" />
        <path d="M90 38 A22 22 0 0 1 90 82" fill="#65C7FF" fillOpacity="0.22" />
        <circle cx="136" cy="38" r="4" fill="#55E6D0" />
      </svg>
    );
  }
  if (id === 'galaxies') {
    return (
      <svg viewBox="0 0 180 120" aria-hidden="true" className="h-28 w-full">
        <g transform="rotate(-18 90 60)">
          <ellipse cx="90" cy="60" rx="54" ry="22" fill="none" stroke="#55E6D0" strokeOpacity="0.45" strokeWidth="1.2" />
          <path d="M90 60 C108 42, 134 45, 146 62" fill="none" stroke="#65C7FF" strokeWidth="1.6" />
          <path d="M90 60 C72 78, 46 75, 34 58" fill="none" stroke="#55E6D0" strokeWidth="1.6" />
          <circle cx="90" cy="60" r="7" fill="#F5C76A" />
        </g>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 180 120" aria-hidden="true" className="h-28 w-full">
      <ellipse cx="78" cy="62" rx="44" ry="24" fill="#65C7FF" fillOpacity="0.12" />
      <ellipse cx="104" cy="54" rx="36" ry="20" fill="#55E6D0" fillOpacity="0.14" />
      <path d="M40 72 Q86 30, 142 56" fill="none" stroke="#65C7FF" strokeOpacity="0.5" strokeWidth="1.4" />
      <circle cx="88" cy="58" r="2.5" fill="#F1F5FC" />
      <circle cx="104" cy="48" r="2" fill="#F5C76A" />
      <circle cx="72" cy="68" r="1.8" fill="#55E6D0" />
    </svg>
  );
}

export function UniverseSection({ onJumpToSection }: UniverseSectionProps) {
  const [modalDirection, setModalDirection] = useState<UniverseDirection | null>(null);

  useEffect(() => {
    if (!modalDirection) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setModalDirection(null);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [modalDirection]);

  return (
    <section
      id="universe"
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
            <p className="font-mono text-xs font-medium tracking-[0.16em] text-[#65C7FF]">
              ЧЕТЫРЕ НАПРАВЛЕНИЯ ИССЛЕДОВАНИЯ
            </p>
            <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-[#F1F5FC] sm:text-4xl">
              Путешествие по Вселенной
            </h2>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-[#9BAAC0]">
            Выберите интересующий класс космических объектов, чтобы открыть подробную карточку и
            перейти к интерактивным моделям.
          </p>
        </motion.div>

        <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {UNIVERSE_DIRECTIONS.map((dir, idx) => (
            <motion.button
              key={dir.id}
              type="button"
              onClick={() => setModalDirection(dir)}
              {...spotlightHandlers}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.4, delay: idx * 0.05, ease: [0.16, 1, 0.3, 1] }}
              className="spotlight-card group flex cursor-pointer flex-col justify-between rounded-xl border border-[#24334A] bg-[#101A2D] p-6 text-left transition-all duration-200 hover:-translate-y-1 hover:border-[#65C7FF]/70 hover:shadow-[0_12px_32px_rgba(101,199,255,0.08)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#65C7FF]"
            >
              <div>
                <div className="rounded-lg border border-[#24334A] bg-[#050812] p-3 transition-transform duration-200 group-hover:scale-[1.03]">
                  <DirectionArtwork id={dir.id} />
                </div>

                <h3 className="mt-5 font-display text-2xl font-bold text-[#F1F5FC]">
                  {dir.title}
                </h3>

                <p className="mt-2.5 text-sm leading-relaxed text-[#9BAAC0] transition-colors duration-200 group-hover:text-[#F1F5FC]">
                  {dir.shortDesc}
                </p>
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-[#24334A] pt-4 text-xs font-semibold text-[#65C7FF]">
                <span>Открыть описание</span>
                <ArrowRight
                  className="h-4 w-4 shrink-0 transition-transform duration-150 group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </div>
            </motion.button>
          ))}
        </div>
      </div>

      {/* Подробная информационная карточка выбранного направления */}
      {modalDirection && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="universe-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#050812]/85 p-4 backdrop-blur-sm sm:p-6"
          onClick={() => setModalDirection(null)}
        >
          <div
            className="w-full max-w-xl rounded-xl border border-[#24334A] bg-[#090F1E] p-6 sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#24334A] pb-4">
              <div>
                <p className="font-mono text-xs text-[#55E6D0]">РАЗДЕЛ КОСМИЧЕСКОЙ ЭНЦИКЛОПЕДИИ</p>
                <h3
                  id="universe-modal-title"
                  className="mt-1.5 font-display text-2xl font-bold text-[#F1F5FC]"
                >
                  {modalDirection.fullTitle}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalDirection(null)}
                aria-label="Закрыть информационную карточку"
                className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-md border border-[#24334A] text-[#9BAAC0] transition-colors hover:border-[#65C7FF] hover:text-[#F1F5FC] focus-visible:outline-2 focus-visible:outline-[#65C7FF]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-5 rounded-lg border border-[#24334A] bg-[#050812] p-4">
              <DirectionArtwork id={modalDirection.id} />
            </div>

            <p className="mt-5 text-sm leading-relaxed text-[#F1F5FC] sm:text-base">
              {modalDirection.overview}
            </p>

            <div className="mt-5 border-t border-[#24334A] pt-4">
              <p className="text-xs text-[#9BAAC0]">Ключевые темы:</p>
              <p className="mt-1 font-mono text-xs text-[#65C7FF]">
                {modalDirection.keyTopics.join(' · ')}
              </p>
            </div>

            <div className="mt-6 flex flex-wrap justify-end gap-3 border-t border-[#24334A] pt-4">
              <button
                type="button"
                onClick={() => setModalDirection(null)}
                className="min-h-[40px] cursor-pointer rounded-md border border-[#24334A] px-4 py-2 text-xs font-medium text-[#9BAAC0] hover:text-[#F1F5FC] focus-visible:outline-2 focus-visible:outline-[#65C7FF]"
              >
                Закрыть
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = modalDirection.targetSectionId;
                  setModalDirection(null);
                  onJumpToSection(target);
                }}
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-md bg-[#65C7FF] px-5 py-2 text-xs font-semibold text-[#050812] transition-colors hover:bg-[#55E6D0] focus-visible:outline-2 focus-visible:outline-[#65C7FF]"
              >
                <span>Перейти к разделу</span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
