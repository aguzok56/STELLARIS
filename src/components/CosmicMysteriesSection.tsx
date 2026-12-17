import { useState } from 'react';
import { motion } from 'motion/react';
import { ChevronDown, CheckCircle2, HelpCircle } from 'lucide-react';
import { COSMIC_MYSTERIES } from '../data/stellarisData';
import { spotlightHandlers } from '../utils/spotlight';

function MysteryGlyph({ id }: { id: string }) {
  switch (id) {
    case 'black-holes':
      return (
        <svg viewBox="0 0 48 48" aria-hidden="true" className="h-10 w-10 shrink-0">
          <ellipse
            cx="24"
            cy="24"
            rx="19"
            ry="7"
            transform="rotate(-18 24 24)"
            fill="none"
            stroke="#F5C76A"
            strokeWidth="1.5"
            strokeOpacity="0.85"
          />
          <circle cx="24" cy="24" r="8" fill="#050812" stroke="#65C7FF" strokeWidth="1.5" />
        </svg>
      );
    case 'dark-matter':
      return (
        <svg viewBox="0 0 48 48" aria-hidden="true" className="h-10 w-10 shrink-0">
          <circle
            cx="24"
            cy="24"
            r="16"
            fill="none"
            stroke="#65C7FF"
            strokeWidth="1.2"
            strokeDasharray="3 4"
          />
          <circle
            cx="24"
            cy="24"
            r="9"
            fill="none"
            stroke="#55E6D0"
            strokeWidth="1.5"
            strokeOpacity="0.7"
          />
          <circle cx="24" cy="24" r="2.5" fill="#F1F5FC" />
        </svg>
      );
    case 'dark-energy':
      return (
        <svg viewBox="0 0 48 48" aria-hidden="true" className="h-10 w-10 shrink-0">
          <path
            d="M14 14 L8 8 M34 14 L40 8 M14 34 L8 40 M34 34 L40 40"
            stroke="#55E6D0"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <circle cx="24" cy="24" r="6" fill="none" stroke="#65C7FF" strokeWidth="1.5" />
        </svg>
      );
    case 'origin':
      return (
        <svg viewBox="0 0 48 48" aria-hidden="true" className="h-10 w-10 shrink-0">
          <circle cx="24" cy="24" r="3" fill="#F5C76A" />
          <circle cx="24" cy="24" r="10" fill="none" stroke="#F5C76A" strokeOpacity="0.5" strokeWidth="1.2" />
          <circle cx="24" cy="24" r="17" fill="none" stroke="#65C7FF" strokeOpacity="0.35" strokeWidth="1.2" strokeDasharray="2 4" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 48 48" aria-hidden="true" className="h-10 w-10 shrink-0">
          <circle cx="24" cy="24" r="15" fill="none" stroke="#55E6D0" strokeWidth="1.3" strokeDasharray="4 4" />
          <circle cx="24" cy="24" r="4" fill="#F5C76A" />
          <circle cx="37" cy="18" r="2.8" fill="#65C7FF" />
        </svg>
      );
  }
}

export function CosmicMysteriesSection() {
  const [openId, setOpenId] = useState<string | null>(COSMIC_MYSTERIES[0].id);

  const toggleItem = (id: string) => {
    setOpenId((prev) => (prev === id ? null : id));
  };

  return (
    <section
      id="mysteries"
      className="border-b border-[#24334A] bg-[#050812] py-20 sm:py-24"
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
            <p className="font-mono text-xs font-medium tracking-[0.16em] text-[#F5C76A]">
              ПЕРЕДНИЙ КРАЙ АСТРОФИЗИКИ
            </p>
            <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-[#F1F5FC] sm:text-4xl">
              ТАЙНЫ, КОТОРЫЕ МЫ ЕЩЁ НЕ РАСКРЫЛИ
            </h2>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-[#9BAAC0]">
            Раскройте любую тему, чтобы отделить твёрдо установленные наблюдательные факты от
            научных гипотез и открытых вопросов.
          </p>
        </motion.div>

        <div className="mt-10 space-y-4">
          {COSMIC_MYSTERIES.map((item, idx) => {
            const isOpen = openId === item.id;
            const panelId = `mystery-panel-${item.id}`;
            const buttonId = `mystery-btn-${item.id}`;

            return (
              <div
                key={item.id}
                {...spotlightHandlers}
                className={`spotlight-card overflow-hidden rounded-xl border transition-colors duration-200 ${
                  isOpen
                    ? 'border-[#65C7FF]/70 bg-[#101A2D]'
                    : 'border-[#24334A] bg-[#090F1E] hover:border-[#65C7FF]/45'
                }`}
              >
                <h3>
                  <button
                    id={buttonId}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => toggleItem(item.id)}
                    className="flex w-full cursor-pointer items-center justify-between gap-4 p-5 text-left sm:p-6 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#65C7FF]"
                  >
                    <div className="flex items-center gap-4 sm:gap-5">
                      <MysteryGlyph id={item.id} />
                      <div>
                        <div className="flex items-center gap-2.5">
                          <span className="font-mono text-[11px] tabular-nums text-[#65C7FF]">
                            0{idx + 1}
                          </span>
                          <span className="font-display text-xl font-bold text-[#F1F5FC] sm:text-2xl">
                            {item.title}
                          </span>
                        </div>
                        <p className="mt-1 text-sm leading-relaxed text-[#9BAAC0]">
                          {item.summary}
                        </p>
                      </div>
                    </div>

                    <span
                      aria-hidden="true"
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#24334A] bg-[#050812] text-[#F1F5FC] transition-transform duration-200 ${
                        isOpen ? 'rotate-180 border-[#65C7FF] text-[#65C7FF]' : ''
                      }`}
                    >
                      <ChevronDown className="h-4 w-4" />
                    </span>
                  </button>
                </h3>

                {isOpen && (
                  <div
                    id={panelId}
                    role="region"
                    aria-labelledby={buttonId}
                    className="border-t border-[#24334A] bg-[#050812]/65 p-5 sm:p-6"
                  >
                    <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                      {/* Установленные наукой факты */}
                      <div className="rounded-lg border border-[#55E6D0]/30 bg-[#090F1E] p-5">
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#55E6D0]" />
                          <h4 className="font-mono text-xs font-semibold uppercase tracking-wider text-[#55E6D0]">
                            Что установлено наукой
                          </h4>
                        </div>
                        <ul className="mt-3.5 space-y-2.5 text-sm leading-relaxed text-[#F1F5FC]/90">
                          {item.establishedFacts.map((fact) => (
                            <li key={fact} className="flex gap-2.5">
                              <span
                                aria-hidden="true"
                                className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#55E6D0]"
                              />
                              <span>{fact}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      {/* Гипотезы и открытые вопросы */}
                      <div className="rounded-lg border border-[#F5C76A]/30 bg-[#090F1E] p-5">
                        <div className="flex items-center gap-2">
                          <HelpCircle className="h-4 w-4 shrink-0 text-[#F5C76A]" />
                          <h4 className="font-mono text-xs font-semibold uppercase tracking-wider text-[#F5C76A]">
                            Гипотезы и открытые вопросы
                          </h4>
                        </div>
                        <ul className="mt-3.5 space-y-2.5 text-sm leading-relaxed text-[#9BAAC0]">
                          {item.openQuestions.map((question) => (
                            <li key={question} className="flex gap-2.5">
                              <span
                                aria-hidden="true"
                                className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#F5C76A]"
                              />
                              <span>{question}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
