import { motion } from 'motion/react';
import { Compass, Sparkles } from 'lucide-react';
import { spotlightHandlers } from '../utils/spotlight';

interface AboutSectionProps {
  onOpenSkyMap: () => void;
  onExploreTop: () => void;
}

export function AboutSection({ onOpenSkyMap, onExploreTop }: AboutSectionProps) {
  return (
    <section
      id="about"
      className="border-b border-[#24334A] bg-[#050812]/86 py-20 sm:py-24"
    >
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center"
        >
          <div className="lg:col-span-7">
            <p className="font-mono text-xs font-medium tracking-[0.16em] text-[#65C7FF]">
              О ПРОЕКТЕ STELLARIS
            </p>
            <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-[#F1F5FC] sm:text-4xl">
              ЛЮБОПЫТСТВО НЕ ЗНАЕТ ГРАНИЦ
            </h2>

            <div className="mt-6 space-y-4 text-base leading-relaxed text-[#9BAAC0]">
              <p>
                <span className="font-semibold text-[#F1F5FC]">STELLARIS</span> — самостоятельный
                демонстрационный образовательный веб-проект, созданный для спокойного и наглядного
                знакомства с устройством Вселенной: от звёзд и планет Солнечной системы до
                спиральных галактик, созвездий и открытых вопросов современной астрофизики.
              </p>
              <p>
                Проект задуман как интерактивный путеводитель: вместо длинных сухих таблиц каждая
                схема здесь позволяет переключать объекты, сравнивать их характерные особенности и
                держать в фокусе главное — границу между подтверждёнными наблюдениями и научными
                гипотезами.
              </p>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={onOpenSkyMap}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md bg-[#65C7FF] px-5 py-2.5 text-sm font-semibold text-[#050812] transition-colors hover:bg-[#55E6D0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#65C7FF]"
              >
                <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Открыть звёздную карту</span>
              </button>

              <button
                type="button"
                onClick={onExploreTop}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md border border-[#24334A] bg-[#090F1E] px-5 py-2.5 text-sm font-medium text-[#F1F5FC] transition-colors hover:border-[#65C7FF] hover:text-[#65C7FF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#65C7FF]"
              >
                <Sparkles className="h-4 w-4 shrink-0 text-[#F5C76A]" aria-hidden="true" />
                <span>К началу путешествия</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div
              {...spotlightHandlers}
              className="spotlight-card rounded-xl border border-[#24334A] bg-[#090F1E] p-6 sm:p-8"
            >
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#55E6D0]">
                ПРИНЦИПЫ ПОДАЧИ МАТЕРИАЛА
              </p>

              <ul className="mt-5 space-y-4 text-sm leading-relaxed text-[#9BAAC0]">
                <li className="border-b border-[#24334A] pb-4">
                  <span className="block font-display text-base font-bold text-[#F1F5FC]">
                    Наглядная векторная графика
                  </span>
                  Все орбиты, галактики, звёздные диски и купольная проекция неба построены как
                  интерактивные схемы, а не подмена реальных телескопных снимков.
                </li>
                <li className="border-b border-[#24334A] pb-4">
                  <span className="block font-display text-base font-bold text-[#F1F5FC]">
                    Ясные границы масштабов
                  </span>
                  Там, где реальные астрономические дистанции и размеры не умещаются линейно на
                  одном экране, прямо указан условный характер иллюстрации.
                </li>
                <li>
                  <span className="block font-display text-base font-bold text-[#F1F5FC]">
                    Честный статус проекта
                  </span>
                  STELLARIS не является научным институтом или коммерческим сервисом — это
                  творческая цифровая энциклопедия о космосе.
                </li>
              </ul>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
