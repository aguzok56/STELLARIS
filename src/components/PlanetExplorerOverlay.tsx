import { useEffect, useState } from 'react';
import { ArrowLeft, Pause, Play, Sparkles, Compass, Info, ListChecks } from 'lucide-react';
import {
  CELESTIAL_BODIES,
  type CelestialBodyData,
  type CelestialBodyId,
} from '../data/stellarisData';
import { Planet3DViewport } from './Planet3DViewport';
import { spotlightHandlers } from '../utils/spotlight';

export type ExplorerTabId = 'overview' | 'specs' | 'facts' | 'research';

interface PlanetExplorerOverlayProps {
  bodyId: CelestialBodyId;
  phase: 'entering' | 'open' | 'exiting';
  paused: boolean;
  onTogglePause: () => void;
  onSelectBody: (id: CelestialBodyId) => void;
  onClose: () => void;
}

const EXPLORER_TABS: { id: ExplorerTabId; label: string; icon: typeof Info }[] = [
  { id: 'overview', label: 'Об объекте', icon: Info },
  { id: 'specs', label: 'Характеристики', icon: ListChecks },
  { id: 'facts', label: 'Интересные факты', icon: Sparkles },
  { id: 'research', label: 'Что мы знаем', icon: Compass },
];

export function PlanetExplorerOverlay({
  bodyId,
  phase,
  paused,
  onTogglePause,
  onSelectBody,
  onClose,
}: PlanetExplorerOverlayProps) {
  const [activeTab, setActiveTab] = useState<ExplorerTabId>('overview');

  const body: CelestialBodyData =
    CELESTIAL_BODIES.find((item) => item.id === bodyId) ?? CELESTIAL_BODIES[3];

  // Блокируем прокрутку фона пока открыт полноэкранный режим исследования и закрываем по Escape
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  const isVisible = phase === 'open';
  const orderBadge =
    body.id === 'sun'
      ? 'ЗВЕЗДА СИСТЕМЫ · ЦЕНТР'
      : `${body.order}-Я ПЛАНЕТА ОТ СОЛНЦА`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Изучение объекта: ${body.name}`}
      className={`fixed inset-0 z-[60] flex flex-col bg-[#050812] text-[#F1F5FC] transition-opacity duration-[420ms] ease-out ${
        isVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
      }`}
    >
      {/* Верхняя навигационная панель без размытия поверх 3D-холста */}
      <header className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-b border-[#24334A] bg-[#090F1E] px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[38px] cursor-pointer items-center gap-2 rounded-lg border border-[#24334A] bg-[#101A2D] px-3.5 py-1.5 text-xs font-semibold text-[#F1F5FC] transition-colors hover:border-[#65C7FF]/70 hover:text-[#65C7FF] focus-visible:outline-2 focus-visible:outline-[#65C7FF] sm:text-sm"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" />
            <span>Вернуться к Солнечной системе</span>
          </button>

          <span className="hidden font-mono text-[11px] tracking-[0.14em] text-[#55E6D0] md:inline">
            ПУТЕШЕСТВИЕ ПО ПЛАНЕТАМ
          </span>
        </div>

        {/* Быстрый переключатель всех 9 объектов без возврата на схему */}
        <nav
          aria-label="Выбор небесного тела"
          className="order-3 flex w-full items-center gap-1 overflow-x-auto pb-1 pt-1 xl:order-2 xl:w-auto xl:pb-0 xl:pt-0"
        >
          {CELESTIAL_BODIES.map((item) => {
            const active = item.id === body.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectBody(item.id)}
                className={`inline-flex min-h-[32px] shrink-0 cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#65C7FF] ${
                  active
                    ? 'bg-[#65C7FF] text-[#050812] font-semibold'
                    : 'bg-[#101A2D]/70 text-[#9BAAC0] hover:bg-[#101A2D] hover:text-[#F1F5FC]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: item.color }}
                />
                <span>{item.name}</span>
              </button>
            );
          })}
        </nav>

        <div className="order-2 flex items-center gap-2 xl:order-3">
          <button
            type="button"
            onClick={onTogglePause}
            aria-pressed={paused}
            className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#24334A] bg-[#101A2D] px-3 py-1.5 text-xs font-medium text-[#9BAAC0] transition-colors hover:border-[#55E6D0]/60 hover:text-[#F1F5FC] focus-visible:outline-2 focus-visible:outline-[#65C7FF]"
          >
            {paused ? (
              <>
                <Play className="h-3.5 w-3.5 text-[#55E6D0]" />
                <span>Возобновить</span>
              </>
            ) : (
              <>
                <Pause className="h-3.5 w-3.5 text-[#65C7FF]" />
                <span>Пауза вращения</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Основная область исследования: 3D-модель слева/в центре и научная панель справа */}
      <div className="relative flex-1 overflow-y-auto lg:overflow-hidden">
        <div className="mx-auto grid h-full max-w-[1440px] grid-cols-1 lg:grid-cols-12">
          {/* Левая/центральная 3D-сцена объекта */}
          <div className="relative flex min-h-[330px] flex-col justify-between bg-[#050812] sm:min-h-[420px] lg:col-span-7 lg:min-h-0">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  body.id === 'sun'
                    ? 'radial-gradient(circle at 48% 50%, rgba(245,199,106,0.14) 0%, rgba(101,199,255,0.03) 45%, transparent 72%)'
                    : 'radial-gradient(circle at 48% 50%, rgba(101,199,255,0.08) 0%, rgba(85,230,208,0.03) 42%, transparent 72%)',
              }}
            />

            <Planet3DViewport body={body} paused={paused} />

            {/* Деликатная нижняя подпись на сцене без перекрытия сферы */}
            <div className="pointer-events-none relative z-10 flex items-center justify-between px-4 pb-3 pt-2 text-[11px] text-[#9BAAC0]/85 sm:px-6">
              <span className="font-mono">
                НАКЛОН ОСИ: <strong className="text-[#F1F5FC] tabular-nums">{body.axialTiltDeg}°</strong>
              </span>
              <span className="hidden font-mono sm:inline">
                Потяните объект, чтобы осмотреть под другим углом
              </span>
            </div>
          </div>

          {/* Правая научная информационная панель */}
          <aside className="relative z-10 border-t border-[#24334A] bg-[#090F1E]/95 p-4 sm:p-6 lg:col-span-5 lg:overflow-y-auto lg:border-l lg:border-t-0 lg:p-7">
            <div
              key={body.id}
              {...spotlightHandlers}
              className="spotlight-card animate-explorer-panel rounded-xl border border-[#24334A] bg-[#101A2D] p-5 sm:p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#24334A] pb-3.5">
                <span className="font-mono text-[11px] font-medium tracking-[0.14em] text-[#55E6D0]">
                  {orderBadge}
                </span>
                <span className="font-mono text-xs text-[#9BAAC0]">{body.latinName}</span>
              </div>

              <div className="mt-4 flex items-start justify-between gap-4">
                <div>
                  <h2 className="font-display text-3xl font-bold tracking-tight text-[#F1F5FC] sm:text-4xl">
                    {body.name}
                  </h2>
                  <p className="mt-1 font-mono text-xs text-[#65C7FF]">{body.bodyType}</p>
                </div>
                <span
                  aria-hidden="true"
                  className="mt-1.5 h-5 w-5 shrink-0 rounded-full border border-[#F1F5FC]/25"
                  style={{
                    backgroundColor: body.color,
                    boxShadow: `0 0 14px ${body.color}66`,
                  }}
                />
              </div>

              <p className="mt-3.5 text-sm leading-relaxed text-[#F1F5FC]/90">
                {body.shortDesc}
              </p>

              {/* Краткая сводка ключевых условий */}
              <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
                <div className="rounded-lg border border-[#24334A] bg-[#050812]/80 px-3 py-2.5">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[#9BAAC0]">
                    Температура
                  </p>
                  <p className="mt-1 text-xs font-medium leading-snug text-[#F1F5FC] tabular-nums">
                    {body.temperatureSummary}
                  </p>
                </div>
                <div className="rounded-lg border border-[#24334A] bg-[#050812]/80 px-3 py-2.5">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[#9BAAC0]">
                    Атмосфера
                  </p>
                  <p className="mt-1 text-xs font-medium leading-snug text-[#F1F5FC]">
                    {body.atmosphereSummary}
                  </p>
                </div>
                <div className="rounded-lg border border-[#24334A] bg-[#050812]/80 px-3 py-2.5">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[#9BAAC0]">
                    Система
                  </p>
                  <p className="mt-1 text-xs font-medium leading-snug text-[#F1F5FC]">
                    {body.moonsSummary}
                  </p>
                </div>
              </div>

              {/* Переключатель 4 вкладок */}
              <div
                role="tablist"
                aria-label="Разделы научной информации"
                className="mt-5 grid grid-cols-2 gap-1.5 rounded-lg border border-[#24334A] bg-[#050812] p-1 sm:grid-cols-4"
              >
                {EXPLORER_TABS.map((tab) => {
                  const Icon = tab.icon;
                  const isTabActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={isTabActive}
                      onClick={() => setActiveTab(tab.id)}
                      className={`inline-flex min-h-[36px] cursor-pointer items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-[11px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#65C7FF] ${
                        isTabActive
                          ? 'bg-[#65C7FF] text-[#050812]'
                          : 'text-[#9BAAC0] hover:bg-[#101A2D] hover:text-[#F1F5FC]'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Контент активной вкладки */}
              <div role="tabpanel" className="mt-5 min-h-[190px]">
                {activeTab === 'overview' && (
                  <div className="space-y-4">
                    <p className="text-sm leading-relaxed text-[#F1F5FC]/90 sm:text-[15px]">
                      {body.overview}
                    </p>
                    <p className="border-t border-[#24334A] pt-3 text-xs leading-relaxed text-[#9BAAC0]">
                      Визуализация поверхности основана на обобщённых астрономических наблюдениях
                      цветовых оттенков, облачных поясов и наклона оси вращения.
                    </p>
                  </div>
                )}

                {activeTab === 'specs' && (
                  <dl className="divide-y divide-[#24334A] rounded-lg border border-[#24334A] bg-[#050812]/70">
                    {body.specs.map((spec) => (
                      <div
                        key={spec.label}
                        className="flex flex-col justify-between gap-1 px-3.5 py-2.5 sm:flex-row sm:items-center sm:gap-4"
                      >
                        <dt className="font-mono text-[11px] uppercase tracking-wide text-[#9BAAC0]">
                          {spec.label}
                        </dt>
                        <dd className="font-mono text-xs font-semibold text-[#F1F5FC] tabular-nums sm:text-right">
                          {spec.value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}

                {activeTab === 'facts' && (
                  <ul className="space-y-3">
                    {body.facts.map((fact, idx) => (
                      <li
                        key={fact}
                        className="flex gap-3 rounded-lg border border-[#24334A] bg-[#050812]/70 p-3.5 text-sm leading-relaxed text-[#F1F5FC]/90"
                      >
                        <span className="font-mono text-xs font-bold text-[#F5C76A] tabular-nums">
                          0{idx + 1}
                        </span>
                        <span>{fact}</span>
                      </li>
                    ))}
                  </ul>
                )}

                {activeTab === 'research' && (
                  <ul className="space-y-3">
                    {body.research.map((item) => (
                      <li
                        key={item}
                        className="rounded-lg border border-[#24334A] bg-[#050812]/70 p-3.5 text-sm leading-relaxed text-[#F1F5FC]/90"
                      >
                        {item}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
