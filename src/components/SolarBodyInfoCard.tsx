import { useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp, Info, ListChecks, Microscope, Sun } from 'lucide-react';
import type { StarSystemConfig } from '../utils/expeditionTypes';

type InfoTabId = 'overview' | 'specs' | 'facts' | 'research';

const INFO_TABS: { id: InfoTabId; label: string; icon: typeof Info }[] = [
  { id: 'overview', label: 'Обзор', icon: BookOpen },
  { id: 'specs', label: 'Данные', icon: ListChecks },
  { id: 'facts', label: 'Факты', icon: Info },
  { id: 'research', label: 'Изучение', icon: Microscope },
];

interface SolarBodyInfoCardProps {
  systemConfig: StarSystemConfig;
  bodyId: string;
  isOpen: boolean;
  onToggleOpen: () => void;
}

export function SolarBodyInfoCard({
  systemConfig,
  bodyId,
  isOpen,
  onToggleOpen,
}: SolarBodyInfoCardProps) {
  const [activeTab, setActiveTab] = useState<InfoTabId>('overview');

  const body =
    systemConfig.bodies.find((b) => b.id === bodyId) ?? systemConfig.bodies[0];
  const isStar = body.isStar;
  const isSolar = systemConfig.id === 'solar';

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={onToggleOpen}
        onPointerDown={(e) => e.stopPropagation()}
        aria-expanded="false"
        aria-label={`Открыть карточку объекта ${body.name}`}
        className="pointer-events-auto inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border border-[#24334A] bg-[#090F1E]/92 px-3.5 py-2 text-xs font-semibold text-[#F1F5FC] transition-colors hover:border-[#65C7FF]/60 focus-visible:outline-2 focus-visible:outline-[#65C7FF]"
      >
        <span
          aria-hidden="true"
          className="h-2.5 w-2.5 shrink-0 rounded-full"
          style={{ backgroundColor: body.color }}
        />
        <span>{body.name}</span>
        <ChevronDown className="h-4 w-4 text-[#65C7FF]" />
      </button>
    );
  }

  return (
    <aside
      aria-label={`Справка об объекте ${body.name}`}
      onPointerDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      className="pointer-events-auto flex w-full max-w-[348px] flex-col overflow-hidden rounded-xl border border-[#24334A] bg-[#090F1E]/92 text-[#F1F5FC] max-h-[calc(100dvh-168px)] sm:w-[340px] [@media(max-height:460px)]:max-h-[calc(100dvh-96px)] [@media(max-height:460px)]:w-[300px]"
    >
      {/* Заголовок карточки с отдельным оформлением для центральной звезды */}
      <div className="flex items-start justify-between gap-2 border-b border-[#24334A] px-4 py-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            {isStar ? (
              <Sun className="h-3.5 w-3.5 shrink-0 text-[#F5C76A]" />
            ) : (
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: body.color }}
              />
            )}
            <span
              className={`font-mono text-[10px] font-semibold uppercase tracking-wider tabular-nums ${
                isStar ? 'text-[#F5C76A]' : 'text-[#55E6D0]'
              }`}
            >
              {isStar
                ? 'ЦЕНТРАЛЬНАЯ ЗВЕЗДА'
                : isSolar
                  ? `${body.order}-Я ПЛАНЕТА ОТ СОЛНЦА`
                  : `${body.order}-Я ПЛАНЕТА СИСТЕМЫ`}
            </span>
          </div>

          <div className="mt-1 flex items-baseline gap-2">
            <h2 className="truncate font-display text-lg font-bold text-[#F1F5FC] sm:text-xl">
              {body.name}
            </h2>
            <span className="shrink-0 font-mono text-[11px] text-[#9BAAC0]">{body.latinName}</span>
          </div>
          <p className="truncate font-mono text-[11px] text-[#65C7FF]">{body.bodyType}</p>
        </div>

        <button
          type="button"
          onClick={onToggleOpen}
          aria-expanded="true"
          aria-label="Свернуть карточку объекта"
          className="inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-lg border border-transparent text-[#9BAAC0] transition-colors hover:border-[#24334A] hover:bg-[#101A2D] hover:text-[#F1F5FC] focus-visible:outline-2 focus-visible:outline-[#65C7FF]"
        >
          <ChevronUp className="h-4 w-4" />
        </button>
      </div>

      {/* Сводные характеристики */}
      <div className="grid grid-cols-3 gap-1.5 border-b border-[#24334A] bg-[#050812]/80 px-3 py-2 text-[11px]">
        <div className="min-w-0">
          <p className="font-mono text-[9px] uppercase tracking-wider text-[#9BAAC0]">Температура</p>
          <p className="mt-0.5 truncate font-mono font-semibold text-[#F1F5FC] tabular-nums" title={body.temperatureSummary}>
            {body.temperatureSummary}
          </p>
        </div>
        <div className="min-w-0">
          <p className="font-mono text-[9px] uppercase tracking-wider text-[#9BAAC0]">
            {isStar ? 'Оболочки' : 'Атмосфера'}
          </p>
          <p className="mt-0.5 truncate font-medium text-[#F1F5FC]" title={body.atmosphereSummary}>
            {body.atmosphereSummary}
          </p>
        </div>
        <div className="min-w-0">
          <p className="font-mono text-[9px] uppercase tracking-wider text-[#9BAAC0]">Система</p>
          <p className="mt-0.5 truncate font-medium text-[#F1F5FC]" title={body.moonsSummary}>
            {body.moonsSummary}
          </p>
        </div>
      </div>

      {/* Вкладки карточки */}
      <div
        role="tablist"
        aria-label="Разделы научной справки"
        className="grid grid-cols-4 gap-1 border-b border-[#24334A] bg-[#050812] p-1"
      >
        {INFO_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1 rounded-md px-1.5 py-1 text-[11px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#65C7FF] ${
                active
                  ? 'bg-[#65C7FF] text-[#050812]'
                  : 'text-[#9BAAC0] hover:bg-[#101A2D] hover:text-[#F1F5FC]'
              }`}
            >
              <Icon className="h-3 w-3 shrink-0" />
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Прокручиваемое содержимое вкладки */}
      <div role="tabpanel" className="min-h-0 flex-1 overflow-y-auto px-4 py-3 text-xs leading-relaxed">
        {activeTab === 'overview' && (
          <div className="space-y-2.5">
            <p className="font-medium text-[#F1F5FC]">{body.shortDesc}</p>
            <p className="text-[#9BAAC0]">{body.overview}</p>
            {body.rotationModel.kind === 'synchronous-1to1-hypothesis' && (
              <p className="border-t border-[#24334A] pt-2 text-[11px] text-[#55E6D0]">
                Вращение: {body.rotationModel.note}
              </p>
            )}
          </div>
        )}

        {activeTab === 'specs' && (
          <dl className="divide-y divide-[#24334A]">
            {body.specs.map((spec) => (
              <div key={spec.label} className="flex items-baseline justify-between gap-3 py-2 first:pt-0 last:pb-0">
                <dt className="font-mono text-[10px] uppercase tracking-wide text-[#9BAAC0]">
                  {spec.label}
                </dt>
                <dd className="text-right font-mono text-[11px] font-semibold text-[#F1F5FC] tabular-nums">
                  {spec.value}
                </dd>
              </div>
            ))}
          </dl>
        )}

        {activeTab === 'facts' && (
          <ul className="space-y-2">
            {body.facts.map((fact, idx) => (
              <li
                key={fact}
                className="flex gap-2.5 rounded-lg border border-[#24334A] bg-[#050812]/80 p-2.5 text-[#F1F5FC]/90"
              >
                <span className="font-mono text-[11px] font-bold text-[#F5C76A] tabular-nums">
                  0{idx + 1}
                </span>
                <span>{fact}</span>
              </li>
            ))}
          </ul>
        )}

        {activeTab === 'research' && (
          <ul className="space-y-2">
            {body.research.map((item) => (
              <li
                key={item}
                className="rounded-lg border border-[#24334A] bg-[#050812]/80 p-2.5 text-[#F1F5FC]/90"
              >
                {item}
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}
