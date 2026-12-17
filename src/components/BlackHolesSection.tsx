import { type Dispatch, type SetStateAction, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Compass,
  Eye,
  EyeOff,
  Info,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  Sliders,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  BLACK_HOLE_ELEMENTS,
  BLACK_HOLE_NAV_BLOCKS,
  FAMOUS_BLACK_HOLES,
  JOURNEY_STAGES,
  LAB_MASS_PRESETS,
  LENSING_ANGLE_PRESETS,
  computeSchwarzschildRadiusMeters,
  formatSchwarzschildValue,
  formatSciOrFixedRu,
  type BlackHole3DMode,
  type BlackHoleBlockId,
  type BlackHoleElementId,
  type CameraPresetId,
  type FamousBlackHoleItem,
  type SchwarzschildUnit,
} from '../data/blackHolesData';
import { BlackHoleHeroScene } from './BlackHoleHeroScene';
import { BlackHole3DStage } from './BlackHole3DStage';
import { spotlightHandlers } from '../utils/spotlight';

interface BlackHolesSectionProps {
  isFullscreenLab: boolean;
  onSetFullscreenLab: Dispatch<SetStateAction<boolean>>;
  onReturnToEncyclopedia: () => void;
}

function FamousBlackHoleArtwork({ item }: { item: FamousBlackHoleItem }) {
  if (item.id === 'm87') {
    return (
      <svg
        viewBox="0 0 360 240"
        role="img"
        aria-label={`Схематическая визуализация ${item.name}`}
        className="h-56 w-full"
      >
        <defs>
          <radialGradient id="bh-m87-ring" cx="50%" cy="50%" r="50%">
            <stop offset="36%" stopColor="#02040A" stopOpacity="1" />
            <stop offset="56%" stopColor="#FFF5D6" stopOpacity="0.92" />
            <stop offset="74%" stopColor="#E67E22" stopOpacity="0.62" />
            <stop offset="100%" stopColor="#050812" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="360" height="240" fill="#050812" />
        {/* Релятивистский джет M87* */}
        <polygon points="175,112 46,16 32,34" fill="#65C7FF" fillOpacity="0.28" />
        <line x1="175" y1="112" x2="36" y2="24" stroke="#65C7FF" strokeWidth="2.2" strokeOpacity="0.85" />
        <polygon points="185,128 314,224 328,206" fill="#55E6D0" fillOpacity="0.16" />
        {/* Асимметричное кольцо свечения и тёмная тень */}
        <circle cx="180" cy="120" r="78" fill="url(#bh-m87-ring)" />
        <ellipse cx="180" cy="134" rx="54" ry="20" fill="#F5C76A" fillOpacity="0.26" />
        <circle cx="180" cy="120" r="29" fill="#02040A" stroke="#F5C76A" strokeOpacity="0.55" strokeWidth="1" />
      </svg>
    );
  }

  if (item.id === 'cygnus-x1') {
    return (
      <svg
        viewBox="0 0 360 240"
        role="img"
        aria-label={`Схематическая визуализация двойной системы ${item.name}`}
        className="h-56 w-full"
      >
        <defs>
          <radialGradient id="bh-cyg-companion" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#E6F4FF" />
            <stop offset="52%" stopColor="#65C7FF" />
            <stop offset="100%" stopColor="#65C7FF" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="360" height="240" fill="#050812" />
        {/* Голубой сверхгигант HDE 226868 */}
        <circle cx="96" cy="124" r="54" fill="url(#bh-cyg-companion)" />
        <circle cx="96" cy="124" r="28" fill="#B5E5FF" />
        {/* Поток вещества к чёрной дыре */}
        <path
          d="M122 114 Q182 96, 232 118"
          fill="none"
          stroke="#55E6D0"
          strokeWidth="3.5"
          strokeOpacity="0.72"
        />
        <path
          d="M124 128 Q182 112, 236 124"
          fill="none"
          stroke="#F5C76A"
          strokeWidth="2"
          strokeOpacity="0.65"
        />
        {/* Компактный аккреционный диск и полярные потоки */}
        <line x1="252" y1="54" x2="252" y2="190" stroke="#65C7FF" strokeWidth="1.8" strokeOpacity="0.55" />
        <ellipse
          cx="252"
          cy="122"
          rx="48"
          ry="13"
          transform="rotate(-14 252 122)"
          fill="none"
          stroke="#F5C76A"
          strokeWidth="3"
          strokeOpacity="0.85"
        />
        <circle cx="252" cy="122" r="11" fill="#02040A" stroke="#55E6D0" strokeWidth="1.2" />
      </svg>
    );
  }

  // Sgr A*
  return (
    <svg
      viewBox="0 0 360 240"
      role="img"
      aria-label={`Схематическая визуализация ${item.name}`}
      className="h-56 w-full"
    >
      <defs>
        <radialGradient id="bh-sgra-ring" cx="50%" cy="50%" r="50%">
          <stop offset="32%" stopColor="#02040A" stopOpacity="1" />
          <stop offset="54%" stopColor="#FFF5D6" stopOpacity="0.9" />
          <stop offset="72%" stopColor="#F5C76A" stopOpacity="0.58" />
          <stop offset="86%" stopColor="#65C7FF" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#050812" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="360" height="240" fill="#050812" />
      {/* Характерные сгустки яркости вокруг кольца Sgr A* */}
      <circle cx="180" cy="120" r="82" fill="url(#bh-sgra-ring)" />
      <circle cx="144" cy="96" r="15" fill="#FFF2CA" fillOpacity="0.32" />
      <circle cx="216" cy="112" r="14" fill="#F5C76A" fillOpacity="0.34" />
      <circle cx="174" cy="158" r="16" fill="#E67E22" fillOpacity="0.28" />
      <circle cx="180" cy="120" r="28" fill="#02040A" stroke="#FFF3D2" strokeOpacity="0.5" strokeWidth="1" />
    </svg>
  );
}

export function BlackHolesSection({
  isFullscreenLab,
  onSetFullscreenLab,
  onReturnToEncyclopedia,
}: BlackHolesSectionProps) {
  const [activeBlock, setActiveBlock] = useState<BlackHoleBlockId>('bh-intro');
  const [stageMode, setStageMode] = useState<BlackHole3DMode>('structure');

  // Состояние Блока 2: Строение чёрной дыры
  const [selectedElementId, setSelectedElementId] =
    useState<BlackHoleElementId>('event-horizon');
  const [showJets, setShowJets] = useState(true);
  const [activePreset, setActivePreset] = useState<CameraPresetId>('overview');

  // Состояние Блока 3: Гравитационное линзирование
  const [lensingEnabled, setLensingEnabled] = useState(true);
  const [observerOffset, setObserverOffset] = useState(0.04);

  // Состояние Блока 4: Путешествие к горизонту событий
  const [journeyIndex, setJourneyIndex] = useState(0);
  const [journeyPlaying, setJourneyPlaying] = useState(false);

  // Состояние Блока 5: Знаменитые чёрные дыры
  const [selectedObjectId, setSelectedObjectId] =
    useState<FamousBlackHoleItem['id']>('sgr-a');

  // Состояние 11-шагового появления чёрной дыры в Блоке 1
  const [heroEmergenceDone, setHeroEmergenceDone] = useState(false);
  const [heroReplayNonce, setHeroReplayNonce] = useState(0);
  const [heroForceCompleteNonce, setHeroForceCompleteNonce] = useState(0);

  // Состояние Блока 6: Научная лаборатория Шварцшильда (log10 масс Солнца)
  const [massLog10, setMassLog10] = useState<number>(6.63347); // ~4.3e6 M_sun (Стрелец A*)
  const [unit, setUnit] = useState<SchwarzschildUnit>('km');

  const sectionRootRef = useRef<HTMLElement | null>(null);
  const blockRefs = useRef<Partial<Record<BlackHoleBlockId, HTMLElement | null>>>({});
  const pendingBlockScrollRef = useRef<BlackHoleBlockId | null>(null);

  const registerBlockRef = useCallback(
    (id: BlackHoleBlockId) => (el: HTMLElement | null) => {
      blockRefs.current[id] = el;
    },
    []
  );

  // Отслеживание текущего блока при прокрутке и автоматическая синхронизация режима 3D-лаборатории
  useEffect(() => {
    const entriesMap = new Map<BlackHoleBlockId, number>();
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const id = entry.target.getAttribute('data-bh-block') as BlackHoleBlockId | null;
          if (!id) return;
          entriesMap.set(id, entry.isIntersecting ? entry.intersectionRatio : 0);
        });

        let bestId: BlackHoleBlockId | null = null;
        let bestRatio = 0;
        entriesMap.forEach((ratio, id) => {
          if (ratio > bestRatio) {
            bestRatio = ratio;
            bestId = id;
          }
        });

        if (bestId && bestRatio > 0.14) {
          setActiveBlock(bestId);
          if (!isFullscreenLab) {
            if (bestId === 'bh-structure') setStageMode('structure');
            else if (bestId === 'bh-lensing') setStageMode('lensing');
            else if (bestId === 'bh-journey') setStageMode('journey');
          }
        }
      },
      { threshold: [0.15, 0.35, 0.6], rootMargin: '-12% 0px -28% 0px' }
    );

    BLACK_HOLE_NAV_BLOCKS.forEach(({ id }) => {
      const node = blockRefs.current[id];
      if (node) observer.observe(node);
    });

    return () => observer.disconnect();
  }, [isFullscreenLab]);

  // Автовоспроизведение этапов путешествия к горизонту событий
  useEffect(() => {
    if (!journeyPlaying) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setJourneyPlaying(false);
      return;
    }

    const timer = window.setInterval(() => {
      setJourneyIndex((prev) => {
        if (prev >= JOURNEY_STAGES.length - 1) {
          setJourneyPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 4200);

    return () => window.clearInterval(timer);
  }, [journeyPlaying]);

  useEffect(() => {
    if (isFullscreenLab || !pendingBlockScrollRef.current) return;
    const id = pendingBlockScrollRef.current;
    pendingBlockScrollRef.current = null;
    const target = blockRefs.current[id];
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [isFullscreenLab]);

  const scrollToBlock = useCallback(
    (id: BlackHoleBlockId) => {
      if (isFullscreenLab) {
        pendingBlockScrollRef.current = id;
        onSetFullscreenLab(false);
      } else {
        const target = blockRefs.current[id];
        if (target) {
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }

      setActiveBlock(id);
      if (id === 'bh-structure') setStageMode('structure');
      else if (id === 'bh-lensing') setStageMode('lensing');
      else if (id === 'bh-journey') setStageMode('journey');
    },
    [isFullscreenLab, onSetFullscreenLab]
  );

  const openLabInMode = useCallback(
    (nextMode: BlackHole3DMode, fullscreen = true) => {
      setStageMode(nextMode);
      if (fullscreen) {
        onSetFullscreenLab(true);
      }
    },
    [onSetFullscreenLab]
  );

  const handleToggleJets = () => {
    setShowJets((prev) => {
      const next = !prev;
      if (!next && selectedElementId === 'polar-jets') {
        setSelectedElementId('event-horizon');
      }
      return next;
    });
  };

  const selectedElement =
    BLACK_HOLE_ELEMENTS.find((el) => el.id === selectedElementId) ?? BLACK_HOLE_ELEMENTS[0];
  const activeJourneyStage = JOURNEY_STAGES[journeyIndex] ?? JOURNEY_STAGES[0];
  const activeFamousObject =
    FAMOUS_BLACK_HOLES.find((item) => item.id === selectedObjectId) ?? FAMOUS_BLACK_HOLES[0];

  const massSolar = useMemo(() => Math.pow(10, massLog10), [massLog10]);
  const radiusMeters = useMemo(() => computeSchwarzschildRadiusMeters(massSolar), [massSolar]);
  const formattedRadius = useMemo(
    () => formatSchwarzschildValue(radiusMeters, unit),
    [radiusMeters, unit]
  );
  const shadowRadiusApprox = useMemo(
    () => formatSchwarzschildValue(radiusMeters * 2.598, unit),
    [radiusMeters, unit]
  );

  const visibleScalePct = useMemo(() => {
    // Логарифмическое сравнение радиуса горизонта на шкале лаборатории (от 10^0 до 10^10 M_sun)
    return Math.min(100, Math.max(4, (massLog10 / 10) * 100));
  }, [massLog10]);

  const fullscreenQuickHud = useMemo(() => {
    if (stageMode === 'structure') {
      return (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {BLACK_HOLE_ELEMENTS.filter((el) => !el.requiresJets || showJets).map((el) => (
              <button
                key={el.id}
                type="button"
                onClick={() => {
                  setSelectedElementId(el.id);
                  setActivePreset(el.cameraPreset);
                }}
                className={`min-h-[30px] cursor-pointer rounded px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  selectedElementId === el.id
                    ? 'bg-[#55E6D0] font-semibold text-[#050812]'
                    : 'bg-[#101A2D] text-[#9BAAC0] hover:text-[#F1F5FC]'
                }`}
              >
                {el.name}
              </button>
            ))}
          </div>
          <span className="text-xs text-[#9BAAC0]">{selectedElement.shortTag}</span>
        </div>
      );
    }

    if (stageMode === 'lensing') {
      return (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setLensingEnabled((v) => !v)}
            className="inline-flex min-h-[32px] cursor-pointer items-center gap-1.5 rounded bg-[#101A2D] px-3 py-1 text-xs font-semibold text-[#65C7FF]"
          >
            {lensingEnabled ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            <span>{lensingEnabled ? 'Линзирование: Вкл' : 'Линзирование: Выкл'}</span>
          </button>
          <div className="flex flex-wrap items-center gap-1.5">
            {LENSING_ANGLE_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setObserverOffset(p.observerOffset)}
                className={`min-h-[30px] cursor-pointer rounded px-2.5 py-1 text-[11px] ${
                  Math.abs(observerOffset - p.observerOffset) < 0.08
                    ? 'bg-[#65C7FF] font-semibold text-[#050812]'
                    : 'bg-[#101A2D] text-[#9BAAC0]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      );
    }

    return (
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={journeyIndex >= JOURNEY_STAGES.length - 1}
            onClick={() => {
              setJourneyPlaying(false);
              setJourneyIndex((i) => Math.min(JOURNEY_STAGES.length - 1, i + 1));
            }}
            className="min-h-[32px] cursor-pointer rounded bg-[#65C7FF] px-3 py-1 text-xs font-semibold text-[#050812] disabled:cursor-not-allowed disabled:opacity-45"
          >
            Приблизиться
          </button>
          <button
            type="button"
            disabled={journeyIndex <= 0}
            onClick={() => {
              setJourneyPlaying(false);
              setJourneyIndex((i) => Math.max(0, i - 1));
            }}
            className="min-h-[32px] cursor-pointer rounded bg-[#101A2D] px-3 py-1 text-xs font-medium text-[#F1F5FC] disabled:cursor-not-allowed disabled:opacity-45"
          >
            Отдалиться
          </button>
          <button
            type="button"
            onClick={() => {
              if (journeyIndex >= JOURNEY_STAGES.length - 1 && !journeyPlaying) {
                setJourneyIndex(0);
              }
              setJourneyPlaying((p) => !p);
            }}
            className="min-h-[32px] cursor-pointer rounded bg-[#101A2D] px-3 py-1 text-xs font-medium text-[#55E6D0]"
          >
            {journeyPlaying ? 'Пауза' : 'Продолжить'}
          </button>
          <button
            type="button"
            onClick={() => {
              setJourneyPlaying(false);
              setJourneyIndex(0);
            }}
            className="min-h-[32px] cursor-pointer rounded bg-[#101A2D] px-3 py-1 text-xs font-medium text-[#9BAAC0]"
          >
            Сначала
          </button>
        </div>
        <span className="font-mono text-xs text-[#F5C76A]">
          Этап {activeJourneyStage.step}/4 · {activeJourneyStage.title}
        </span>
      </div>
    );
  }, [
    stageMode,
    showJets,
    selectedElementId,
    selectedElement.shortTag,
    lensingEnabled,
    observerOffset,
    journeyIndex,
    journeyPlaying,
    activeJourneyStage.step,
    activeJourneyStage.title,
  ]);

  return (
    <section
      ref={sectionRootRef}
      id="black-holes"
      className="relative border-b border-[#24334A] bg-[#050812] text-[#F1F5FC]"
    >
      {/* Внутренняя навигационная панель исследовательского центра «Чёрные дыры» */}
      <div className="z-30 border-b border-[#24334A] bg-[#090F1E]/96 lg:sticky lg:top-16 lg:backdrop-blur-md">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 overflow-x-auto pb-0.5 sm:pb-0">
            <span className="hidden font-mono text-[11px] font-semibold tracking-[0.14em] text-[#F5C76A] md:inline">
              ЧЁРНЫЕ ДЫРЫ
            </span>
            <nav aria-label="Навигация по блокам раздела Чёрные дыры" className="flex items-center gap-1">
              {BLACK_HOLE_NAV_BLOCKS.map((item) => {
                const isActive = activeBlock === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => scrollToBlock(item.id)}
                    aria-current={isActive ? 'location' : undefined}
                    className={`inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-[#65C7FF] ${
                      isActive
                        ? 'bg-[#65C7FF] font-semibold text-[#050812]'
                        : 'text-[#9BAAC0] hover:bg-[#101A2D] hover:text-[#F1F5FC]'
                    }`}
                  >
                    <span className="font-mono text-[10px] opacity-80">{item.step}</span>
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => openLabInMode(stageMode, true)}
              className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-md border border-[#65C7FF]/55 bg-[#101A2D] px-3 py-1 text-xs font-semibold text-[#65C7FF] transition-colors hover:bg-[#65C7FF] hover:text-[#050812] focus-visible:outline-2 focus-visible:outline-[#65C7FF]"
            >
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">3D-лаборатория</span>
              <span className="sm:hidden">3D</span>
            </button>
            <button
              type="button"
              onClick={onReturnToEncyclopedia}
              className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-md border border-[#24334A] bg-[#050812] px-3 py-1 text-xs font-medium text-[#9BAAC0] transition-colors hover:border-[#55E6D0]/60 hover:text-[#F1F5FC] focus-visible:outline-2 focus-visible:outline-[#65C7FF]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">К энциклопедии</span>
            </button>
          </div>
        </div>
      </div>

      {/* БЛОК 1. Кинематографическое вступление */}
      <div
        id="bh-intro"
        data-bh-block="bh-intro"
        ref={registerBlockRef('bh-intro')}
        className="relative overflow-hidden border-b border-[#24334A] bg-[#050812] py-16 sm:py-24"
      >
        <div className="mx-auto grid max-w-[1280px] grid-cols-1 items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="lg:col-span-5">
            <p className="font-mono text-xs font-medium tracking-[0.16em] text-[#F5C76A]">
              ИССЛЕДОВАТЕЛЬСКИЙ РАЗДЕЛ STELLARIS
            </p>
            <h2 className="mt-3 text-balance font-display text-4xl font-bold tracking-tight text-[#F1F5FC] sm:text-5xl">
              ЧЁРНЫЕ ДЫРЫ
            </h2>
            <p className="mt-2 font-display text-lg font-medium text-[#65C7FF] sm:text-xl">
              За горизонтом событий
            </p>
            <p className="mt-5 text-sm leading-relaxed text-[#9BAAC0] sm:text-base">
              Области пространства-времени, где гравитация настолько велика, что её не может покинуть
              даже свет. Изучите в этой интерактивной лаборатории строение чёрных дыр, искривление
              световых лучей, реальные наблюдаемые объекты и математику радиуса Шварцшильда.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => {
                  setHeroForceCompleteNonce((n) => n + 1);
                  scrollToBlock('bh-structure');
                }}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg bg-[#65C7FF] px-6 py-2.5 font-display text-sm font-bold text-[#050812] transition-colors hover:bg-[#55E6D0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#65C7FF]"
              >
                <Compass className="h-4 w-4" aria-hidden="true" />
                <span>Начать исследование</span>
              </button>

              <button
                type="button"
                onClick={() => openLabInMode('structure', true)}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border border-[#24334A] bg-[#090F1E] px-5 py-2.5 text-sm font-semibold text-[#F1F5FC] transition-colors hover:border-[#65C7FF] hover:text-[#65C7FF] focus-visible:outline-2 focus-visible:outline-[#65C7FF]"
              >
                <Maximize2 className="h-4 w-4" aria-hidden="true" />
                <span>Открыть 3D-сцену</span>
              </button>
            </div>

            <div className="mt-8 flex items-center gap-2 text-xs text-[#9BAAC0]">
              <span className="animate-scroll-cue font-mono text-[#55E6D0]">↓</span>
              <span>Прокрутите вниз, чтобы последовательно пройти все 6 блоков</span>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div
              {...spotlightHandlers}
              className="spotlight-card relative h-[320px] overflow-hidden rounded-xl border border-[#24334A] bg-[#050812] sm:h-[420px]"
            >
              <BlackHoleHeroScene
                replayNonce={heroReplayNonce}
                forceCompleteNonce={heroForceCompleteNonce}
                onEmergenceComplete={() => setHeroEmergenceDone(true)}
              />
              <div className="pointer-events-none absolute bottom-3 left-4 right-4 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#9BAAC0]/85">
                <span>Визуальная модель аккреционного диска и тени</span>
                <div className="pointer-events-auto flex items-center gap-3">
                  {heroEmergenceDone && (
                    <button
                      type="button"
                      onClick={() => {
                        setHeroEmergenceDone(false);
                        setHeroReplayNonce((n) => n + 1);
                      }}
                      className="inline-flex min-h-[30px] cursor-pointer items-center gap-1.5 rounded-md border border-[#24334A] bg-[#090F1E]/90 px-2.5 py-1 text-[11px] font-medium text-[#65C7FF] transition-colors hover:border-[#65C7FF] hover:text-[#F1F5FC] focus-visible:outline-2 focus-visible:outline-[#65C7FF]"
                    >
                      <RotateCcw className="h-3 w-3" aria-hidden="true" />
                      <span>Повторить появление</span>
                    </button>
                  )}
                  <span className="hidden sm:inline">Схематическая иллюстрация</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ЕДИНАЯ ИНТЕРАКТИВНАЯ 3D-ЛАБОРАТОРИЯ ДЛЯ БЛОКОВ 2, 3 И 4 (СТРОГО ОДИН WebGLRenderer) */}
      <div className="border-b border-[#24334A] bg-[#090F1E] py-16 sm:py-20">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
            {/* Левая липкая 3D-сцена на десктопе / компактная вверху на мобильных (в полном экране снимаем sticky, чтобы не создавать ловушку контекста наложения) */}
            <div className={isFullscreenLab ? 'lg:col-span-7' : 'lg:sticky lg:top-32 lg:col-span-7'}>
              <BlackHole3DStage
                mode={stageMode}
                onChangeMode={setStageMode}
                selectedElement={selectedElementId}
                onSelectElement={(id) => {
                  setSelectedElementId(id);
                  setStageMode('structure');
                }}
                showJets={showJets}
                lensingEnabled={lensingEnabled}
                lensingObserverOffset={observerOffset}
                journeyDistance={activeJourneyStage.cameraDistance}
                journeyPolar={activeJourneyStage.cameraPolar}
                journeyAzimuth={activeJourneyStage.cameraAzimuth}
                journeyLensingStrength={activeJourneyStage.lensingStrength}
                isFullscreen={isFullscreenLab}
                onToggleFullscreen={() => onSetFullscreenLab((v) => !v)}
                activePreset={activePreset}
                onSelectPreset={(preset) => setActivePreset(preset)}
                fullscreenControls={fullscreenQuickHud}
              />

              <p className="mt-3 text-xs leading-relaxed text-[#9BAAC0]">
                Единая трёхмерная модель работает на базе одного WebGL-контекста: переключайте
                блоки справа или открывайте сцену на весь экран без потери позиции на странице.
              </p>
            </div>

            {/* Правая колонка: Блоки 2, 3 и 4 */}
            <div className="space-y-12 lg:col-span-5">
              {/* БЛОК 2. Строение чёрной дыры */}
              <article
                id="bh-structure"
                data-bh-block="bh-structure"
                ref={registerBlockRef('bh-structure')}
                onMouseEnter={() => {
                  if (!isFullscreenLab) setStageMode('structure');
                }}
                {...spotlightHandlers}
                className="spotlight-card scroll-mt-32 rounded-xl border border-[#24334A] bg-[#101A2D] p-5 sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#24334A] pb-3.5">
                  <span className="font-mono text-xs font-medium tracking-[0.14em] text-[#55E6D0]">
                    БЛОК 02 · СТРОЕНИЕ МОДЕЛИ
                  </span>
                  <button
                    type="button"
                    onClick={() => openLabInMode('structure', true)}
                    className="inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded border border-[#24334A] bg-[#050812] px-2.5 py-1 text-[11px] font-medium text-[#65C7FF] hover:border-[#65C7FF] lg:hidden"
                  >
                    <Maximize2 className="h-3 w-3" />
                    <span>Показать в 3D</span>
                  </button>
                </div>

                <h3 className="mt-4 font-display text-2xl font-bold text-[#F1F5FC]">
                  Строение чёрной дыры
                </h3>

                {/* Важное научное пояснение о природе объекта */}
                <div className="mt-4 rounded-lg border border-[#F5C76A]/35 bg-[#050812]/80 p-3.5 text-xs leading-relaxed text-[#F1F5FC]/90">
                  <p className="font-semibold text-[#F5C76A]">
                    Чёрная дыра — не твёрдый шар
                  </p>
                  <p className="mt-1 text-[#9BAAC0]">
                    У неё нет твёрдой поверхности: горизонт событий является границей в
                    пространстве-времени, а наблюдаемая тёмная «тень» примерно в 2,6 раза шире по
                    радиусу, чем сам горизонт Шварцшильда. Кроме того, аккреционный диск и джеты
                    присутствуют не у каждой чёрной дыры.
                  </p>
                </div>

                {/* Переключатель модели с джетами / без джетов */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#24334A] bg-[#090F1E] px-3.5 py-2.5">
                  <span className="text-xs font-medium text-[#F1F5FC]">
                    Полярные джеты в модели:
                  </span>
                  <button
                    type="button"
                    aria-pressed={showJets}
                    onClick={handleToggleJets}
                    className={`min-h-[34px] cursor-pointer rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                      showJets
                        ? 'bg-[#55E6D0] text-[#050812]'
                        : 'bg-[#101A2D] text-[#9BAAC0] hover:text-[#F1F5FC]'
                    }`}
                  >
                    {showJets ? 'Включены (активная модель)' : 'Скрыты (без джетов)'}
                  </button>
                </div>

                {/* Выбор 5 элементов строения */}
                <div className="mt-4 space-y-2">
                  <p className="font-mono text-[11px] uppercase tracking-wider text-[#9BAAC0]">
                    Выберите элемент (или нажмите на 3D-модель):
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {BLACK_HOLE_ELEMENTS.map((el) => {
                      const disabled = Boolean(el.requiresJets && !showJets);
                      const isSel = selectedElementId === el.id;
                      return (
                        <button
                          key={el.id}
                          type="button"
                          disabled={disabled}
                          onClick={() => {
                            setStageMode('structure');
                            setSelectedElementId(el.id);
                            setActivePreset(el.cameraPreset);
                          }}
                          className={`min-h-[36px] cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#65C7FF] disabled:cursor-not-allowed disabled:opacity-40 ${
                            isSel
                              ? 'bg-[#65C7FF] font-semibold text-[#050812]'
                              : 'border border-[#24334A] bg-[#050812] text-[#9BAAC0] hover:border-[#65C7FF]/60 hover:text-[#F1F5FC]'
                          }`}
                        >
                          {el.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Информационная панель выбранного элемента */}
                <div
                  key={selectedElement.id}
                  className="animate-bh-card mt-4 rounded-lg border border-[#24334A] bg-[#050812] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="font-display text-lg font-bold text-[#65C7FF]">
                      {selectedElement.name}
                    </h4>
                    <span className="font-mono text-[11px] text-[#55E6D0]">
                      {selectedElement.shortTag}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#F5C76A]">{selectedElement.presenceNote}</p>
                  <p className="mt-3 text-sm leading-relaxed text-[#F1F5FC]/90">
                    {selectedElement.description}
                  </p>
                  <p className="mt-3 border-t border-[#24334A] pt-3 text-xs leading-relaxed text-[#9BAAC0]">
                    {selectedElement.scientificNote}
                  </p>
                </div>
              </article>

              {/* БЛОК 3. Гравитационное линзирование */}
              <article
                id="bh-lensing"
                data-bh-block="bh-lensing"
                ref={registerBlockRef('bh-lensing')}
                onMouseEnter={() => {
                  if (!isFullscreenLab) setStageMode('lensing');
                }}
                {...spotlightHandlers}
                className="spotlight-card scroll-mt-32 rounded-xl border border-[#24334A] bg-[#101A2D] p-5 sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#24334A] pb-3.5">
                  <span className="font-mono text-xs font-medium tracking-[0.14em] text-[#65C7FF]">
                    БЛОК 03 · ИСКРИВЛЕНИЕ СВЕТА
                  </span>
                  <button
                    type="button"
                    onClick={() => openLabInMode('lensing', true)}
                    className="inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded border border-[#24334A] bg-[#050812] px-2.5 py-1 text-[11px] font-medium text-[#65C7FF] hover:border-[#65C7FF] lg:hidden"
                  >
                    <Maximize2 className="h-3 w-3" />
                    <span>Смотреть в 3D</span>
                  </button>
                </div>

                <h3 className="mt-4 font-display text-2xl font-bold text-[#F1F5FC]">
                  Гравитационное линзирование
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-[#9BAAC0]">
                  Массивный объект искривляет геометрию пространства-времени, поэтому лучи от
                  далёких звёзд огибают чёрную дыру. При удачном расположении наблюдателя далёкий
                  источник растягивается в дуги или даже в световое кольцо.
                </p>

                {/* Переключатель сравнения: с линзированием и без него */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#24334A] bg-[#090F1E] px-3.5 py-2.5">
                  <span className="text-xs font-medium text-[#F1F5FC]">
                    Сравнение звёздного фона:
                  </span>
                  <button
                    type="button"
                    aria-pressed={lensingEnabled}
                    onClick={() => {
                      setStageMode('lensing');
                      setLensingEnabled((v) => !v);
                    }}
                    className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#65C7FF] ${
                      lensingEnabled
                        ? 'bg-[#65C7FF] text-[#050812]'
                        : 'border border-[#24334A] bg-[#101A2D] text-[#9BAAC0] hover:text-[#F1F5FC]'
                    }`}
                  >
                    {lensingEnabled ? (
                      <>
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Линзирование включено</span>
                      </>
                    ) : (
                      <>
                        <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Линзирование отключено</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Ползунок и пресеты положения наблюдателя */}
                <div className="mt-4 rounded-lg border border-[#24334A] bg-[#050812] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="bh-observer-offset"
                      className="font-mono text-xs uppercase text-[#9BAAC0]"
                    >
                      Смещение линии наблюдения
                    </label>
                    <span className="font-mono text-xs font-semibold tabular-nums text-[#55E6D0]">
                      {(observerOffset * 100).toFixed(0)}%
                    </span>
                  </div>
                  <input
                    id="bh-observer-offset"
                    type="range"
                    min={0}
                    max={1}
                    step={0.02}
                    value={observerOffset}
                    onChange={(e) => {
                      setStageMode('lensing');
                      setObserverOffset(Number(e.target.value));
                    }}
                    className="mt-2.5 h-2 w-full cursor-pointer accent-[#65C7FF]"
                  />

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {LENSING_ANGLE_PRESETS.map((preset) => {
                      const active = Math.abs(observerOffset - preset.observerOffset) < 0.06;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            setStageMode('lensing');
                            setLensingEnabled(true);
                            setObserverOffset(preset.observerOffset);
                          }}
                          className={`min-h-[34px] cursor-pointer rounded px-2.5 py-1 text-[11px] font-medium transition-colors ${
                            active
                              ? 'bg-[#55E6D0] font-semibold text-[#050812]'
                              : 'border border-[#24334A] bg-[#090F1E] text-[#9BAAC0] hover:text-[#F1F5FC]'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-4 flex gap-2.5 rounded-lg border border-[#24334A] bg-[#050812]/80 p-3.5 text-xs leading-relaxed text-[#9BAAC0]">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#65C7FF]" aria-hidden="true" />
                  <p>
                    Это визуальная научная модель для понимания принципа отклонения света, а не
                    точная численная трассировка каждого фотона в реальном пространстве-времени.
                  </p>
                </div>
              </article>

              {/* БЛОК 4. Путешествие к горизонту событий */}
              <article
                id="bh-journey"
                data-bh-block="bh-journey"
                ref={registerBlockRef('bh-journey')}
                onMouseEnter={() => {
                  if (!isFullscreenLab) setStageMode('journey');
                }}
                {...spotlightHandlers}
                className="spotlight-card scroll-mt-32 rounded-xl border border-[#24334A] bg-[#101A2D] p-5 sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#24334A] pb-3.5">
                  <span className="font-mono text-xs font-medium tracking-[0.14em] text-[#F5C76A]">
                    БЛОК 04 · ПУТЕШЕСТВИЕ К ГОРИЗОНТУ
                  </span>
                  <button
                    type="button"
                    onClick={() => openLabInMode('journey', true)}
                    className="inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded border border-[#24334A] bg-[#050812] px-2.5 py-1 text-[11px] font-medium text-[#65C7FF] hover:border-[#65C7FF] lg:hidden"
                  >
                    <Maximize2 className="h-3 w-3" />
                    <span>Открыть в 3D</span>
                  </button>
                </div>

                <h3 className="mt-4 font-display text-2xl font-bold text-[#F1F5FC]">
                  Путешествие к горизонту событий
                </h3>

                {/* Панель управления последовательностью приближения */}
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={journeyIndex >= JOURNEY_STAGES.length - 1}
                    onClick={() => {
                      setStageMode('journey');
                      setJourneyPlaying(false);
                      setJourneyIndex((i) => Math.min(JOURNEY_STAGES.length - 1, i + 1));
                    }}
                    className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-lg bg-[#65C7FF] px-3.5 py-2 text-xs font-bold text-[#050812] transition-colors hover:bg-[#55E6D0] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Приблизиться</span>
                  </button>
                  <button
                    type="button"
                    disabled={journeyIndex <= 0}
                    onClick={() => {
                      setStageMode('journey');
                      setJourneyPlaying(false);
                      setJourneyIndex((i) => Math.max(0, i - 1));
                    }}
                    className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#24334A] bg-[#050812] px-3.5 py-2 text-xs font-semibold text-[#F1F5FC] transition-colors hover:border-[#65C7FF] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Отдалиться</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setStageMode('journey');
                      if (journeyIndex >= JOURNEY_STAGES.length - 1 && !journeyPlaying) {
                        setJourneyIndex(0);
                      }
                      setJourneyPlaying((p) => !p);
                    }}
                    className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#55E6D0]/55 bg-[#050812] px-3.5 py-2 text-xs font-semibold text-[#55E6D0] transition-colors hover:bg-[#55E6D0] hover:text-[#050812]"
                  >
                    {journeyPlaying ? (
                      <>
                        <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Пауза</span>
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Продолжить</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setStageMode('journey');
                      setJourneyPlaying(false);
                      setJourneyIndex(0);
                    }}
                    className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#24334A] bg-[#050812] px-3.5 py-2 text-xs font-medium text-[#9BAAC0] transition-colors hover:border-[#65C7FF] hover:text-[#F1F5FC]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Сначала</span>
                  </button>
                </div>

                {/* Индикатор 4 этапов */}
                <div className="mt-4 grid grid-cols-4 gap-1.5">
                  {JOURNEY_STAGES.map((st, idx) => (
                    <button
                      key={st.step}
                      type="button"
                      onClick={() => {
                        setStageMode('journey');
                        setJourneyPlaying(false);
                        setJourneyIndex(idx);
                      }}
                      className={`min-h-[34px] cursor-pointer rounded px-2 py-1 font-mono text-[11px] font-semibold transition-colors ${
                        idx === journeyIndex
                          ? 'bg-[#F5C76A] text-[#050812]'
                          : 'border border-[#24334A] bg-[#050812] text-[#9BAAC0] hover:text-[#F1F5FC]'
                      }`}
                    >
                      Этап {st.step}
                    </button>
                  ))}
                </div>

                {/* Информационная панель активного этапа */}
                <div
                  key={activeJourneyStage.step}
                  className="animate-bh-card mt-4 space-y-3 rounded-lg border border-[#24334A] bg-[#050812] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#24334A] pb-2.5">
                    <h4 className="font-display text-lg font-bold text-[#F1F5FC]">
                      {activeJourneyStage.title}
                    </h4>
                    <span className="font-mono text-[11px] text-[#55E6D0]">
                      {activeJourneyStage.distanceLabel}
                    </span>
                  </div>

                  <p className="text-sm leading-relaxed text-[#F1F5FC]/90">
                    {activeJourneyStage.summary}
                  </p>

                  <dl className="space-y-2.5 border-t border-[#24334A] pt-3 text-xs leading-relaxed">
                    <div>
                      <dt className="font-mono text-[10px] uppercase tracking-wider text-[#65C7FF]">
                        Что происходит со светом
                      </dt>
                      <dd className="mt-0.5 text-[#9BAAC0]">{activeJourneyStage.lightEffect}</dd>
                    </div>
                    <div>
                      <dt className="font-mono text-[10px] uppercase tracking-wider text-[#55E6D0]">
                        Вид окружающего пространства
                      </dt>
                      <dd className="mt-0.5 text-[#9BAAC0]">{activeJourneyStage.spaceEffect}</dd>
                    </div>
                    <div>
                      <dt className="font-mono text-[10px] uppercase tracking-wider text-[#F5C76A]">
                        Горизонт и замедление времени
                      </dt>
                      <dd className="mt-0.5 text-[#9BAAC0]">
                        {activeJourneyStage.horizonAndTimeNote}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-mono text-[10px] uppercase tracking-wider text-[#9BAAC0]">
                        Зависимость от наблюдателя
                      </dt>
                      <dd className="mt-0.5 text-[#9BAAC0]">
                        {activeJourneyStage.observerDependency}
                      </dd>
                    </div>
                  </dl>
                </div>
              </article>
            </div>
          </div>
        </div>
      </div>

      {/* БЛОК 5. Знаменитые чёрные дыры */}
      <div
        id="bh-catalog"
        data-bh-block="bh-catalog"
        ref={registerBlockRef('bh-catalog')}
        className="scroll-mt-32 border-b border-[#24334A] bg-[#050812] py-20"
      >
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 border-b border-[#24334A] pb-8 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="font-mono text-xs font-medium tracking-[0.16em] text-[#65C7FF]">
                БЛОК 05 · ПОДТВЕРЖДЁННЫЕ НАБЛЮДЕНИЯ
              </p>
              <h3 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#F1F5FC] sm:text-4xl">
                Знаменитые чёрные дыры
              </h3>
            </div>
            <p className="max-w-md text-sm leading-relaxed text-[#9BAAC0]">
              Сравнение хорошо изученных объектов разных масштабов — от чёрной дыры звёздной массы до
              сверхмассивных ядер галактик, заснятых коллаборацией EHT.
            </p>
          </div>

          {/* Переключатель известных объектов */}
          <div
            role="tablist"
            aria-label="Известные чёрные дыры"
            className="mt-8 flex flex-wrap gap-2"
          >
            {FAMOUS_BLACK_HOLES.map((item) => {
              const active = item.id === selectedObjectId;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedObjectId(item.id)}
                  className={`min-h-[42px] cursor-pointer rounded-lg px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#65C7FF] ${
                    active
                      ? 'bg-[#65C7FF] text-[#050812]'
                      : 'border border-[#24334A] bg-[#090F1E] text-[#9BAAC0] hover:border-[#65C7FF]/60 hover:text-[#F1F5FC]'
                  }`}
                >
                  {item.name}
                </button>
              );
            })}
          </div>

          {/* Карточка выбранного объекта */}
          <div
            key={activeFamousObject.id}
            {...spotlightHandlers}
            className="animate-bh-card spotlight-card mt-6 grid grid-cols-1 gap-8 rounded-xl border border-[#24334A] bg-[#090F1E] p-6 sm:p-8 lg:grid-cols-12"
          >
            <div className="flex flex-col justify-between gap-4 lg:col-span-5">
              <div className="overflow-hidden rounded-lg border border-[#24334A] bg-[#050812]">
                <FamousBlackHoleArtwork item={activeFamousObject} />
                <p className="border-t border-[#24334A] px-3.5 py-2.5 font-mono text-[11px] leading-snug text-[#F5C76A]">
                  {activeFamousObject.visualCaption}
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setMassLog10(Math.log10(activeFamousObject.massSolar));
                  scrollToBlock('bh-calculator');
                }}
                className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#55E6D0]/55 bg-[#101A2D] px-4 py-2 text-xs font-semibold text-[#55E6D0] transition-colors hover:bg-[#55E6D0] hover:text-[#050812] focus-visible:outline-2 focus-visible:outline-[#65C7FF]"
              >
                <Sliders className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Рассчитать радиус Шварцшильда для этого объекта</span>
              </button>
            </div>

            <div className="lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#24334A] pb-4">
                <div>
                  <p className="font-mono text-xs text-[#55E6D0]">
                    {activeFamousObject.latinOrCatalog}
                  </p>
                  <h4 className="mt-1 font-display text-3xl font-bold text-[#F1F5FC]">
                    {activeFamousObject.name}
                  </h4>
                </div>
                <span className="font-mono text-xs text-[#65C7FF]">{activeFamousObject.type}</span>
              </div>

              <dl className="mt-5 grid grid-cols-1 gap-3 border-b border-[#24334A] pb-5 sm:grid-cols-2">
                <div className="rounded-lg border border-[#24334A] bg-[#050812] p-3">
                  <dt className="font-mono text-[10px] uppercase tracking-wider text-[#9BAAC0]">
                    Оценка массы
                  </dt>
                  <dd className="mt-1 font-mono text-xs font-semibold tabular-nums text-[#F1F5FC]">
                    {activeFamousObject.massLabel}
                  </dd>
                </div>
                <div className="rounded-lg border border-[#24334A] bg-[#050812] p-3">
                  <dt className="font-mono text-[10px] uppercase tracking-wider text-[#9BAAC0]">
                    Расстояние от Земли
                  </dt>
                  <dd className="mt-1 font-mono text-xs font-semibold tabular-nums text-[#F1F5FC]">
                    {activeFamousObject.distanceLabel}
                  </dd>
                </div>
                <div className="rounded-lg border border-[#24334A] bg-[#050812] p-3">
                  <dt className="font-mono text-[10px] uppercase tracking-wider text-[#9BAAC0]">
                    Система / галактика
                  </dt>
                  <dd className="mt-1 text-xs font-medium text-[#F1F5FC]">
                    {activeFamousObject.galaxyOrSystem}
                  </dd>
                </div>
                <div className="rounded-lg border border-[#24334A] bg-[#050812] p-3">
                  <dt className="font-mono text-[10px] uppercase tracking-wider text-[#9BAAC0]">
                    Угловой масштаб наблюдений
                  </dt>
                  <dd className="mt-1 font-mono text-xs font-medium tabular-nums text-[#F1F5FC]">
                    {activeFamousObject.shadowOrAngularScale}
                  </dd>
                </div>
              </dl>

              <p className="mt-5 text-sm leading-relaxed text-[#F1F5FC]/90">
                {activeFamousObject.shortDesc}
              </p>

              <div className="mt-5 space-y-4">
                <div>
                  <h5 className="font-mono text-xs uppercase tracking-wider text-[#F5C76A]">
                    История наблюдений
                  </h5>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#9BAAC0]">
                    {activeFamousObject.observationHistory}
                  </p>
                </div>

                <div>
                  <h5 className="font-mono text-xs uppercase tracking-wider text-[#55E6D0]">
                    Научные проекты и инструменты
                  </h5>
                  <ul className="mt-1.5 space-y-1 text-xs leading-relaxed text-[#F1F5FC]/85">
                    {activeFamousObject.projectsAndInstruments.map((proj) => (
                      <li key={proj}>• {proj}</li>
                    ))}
                  </ul>
                </div>

                <div className="border-t border-[#24334A] pt-3">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[#9BAAC0]">
                    Источники данных
                  </p>
                  <ul className="mt-1 space-y-0.5 text-xs text-[#9BAAC0]">
                    {activeFamousObject.sources.map((src) => (
                      <li key={src}>{src}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* БЛОК 6. Научная лаборатория (калькулятор радиуса Шварцшильда) */}
      <div
        id="bh-calculator"
        data-bh-block="bh-calculator"
        ref={registerBlockRef('bh-calculator')}
        className="scroll-mt-32 bg-[#090F1E] py-20"
      >
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 border-b border-[#24334A] pb-8 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="font-mono text-xs font-medium tracking-[0.16em] text-[#55E6D0]">
                БЛОК 06 · МАТЕМАТИЧЕСКАЯ ЛАБОРАТОРИЯ
              </p>
              <h3 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#F1F5FC] sm:text-4xl">
                Научная лаборатория: радиус Шварцшильда
              </h3>
            </div>
            <p className="max-w-md text-sm leading-relaxed text-[#9BAAC0]">
              Изменяйте массу идеализированной модели и отслеживайте, как линейно возрастает
              теоретический радиус её горизонта событий.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Панель управления массой */}
            <div
              {...spotlightHandlers}
              className="spotlight-card rounded-xl border border-[#24334A] bg-[#101A2D] p-6 sm:p-7 lg:col-span-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="bh-mass-slider"
                  className="font-mono text-xs uppercase tracking-wider text-[#9BAAC0]"
                >
                  Масса модели (логарифмическая шкала)
                </label>
                <span className="font-mono text-lg font-bold tabular-nums text-[#F5C76A]">
                  {formatSciOrFixedRu(massSolar, 1)} M☉
                </span>
              </div>

              <input
                id="bh-mass-slider"
                type="range"
                min={0}
                max={10}
                step={0.01}
                value={massLog10}
                onChange={(e) => setMassLog10(Number(e.target.value))}
                className="mt-4 h-2.5 w-full cursor-pointer accent-[#65C7FF]"
              />
              <div className="mt-1.5 flex justify-between font-mono text-[10px] tabular-nums text-[#9BAAC0]">
                <span>1 M☉</span>
                <span>10³ M☉</span>
                <span>10⁶ M☉</span>
                <span>10¹⁰ M☉</span>
              </div>

              <div className="mt-6">
                <p className="font-mono text-[11px] uppercase tracking-wider text-[#9BAAC0]">
                  Быстрые эталоны массы:
                </p>
                <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {LAB_MASS_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setMassLog10(Math.log10(preset.massSolar))}
                      className="flex min-h-[42px] cursor-pointer flex-col items-start justify-center rounded-lg border border-[#24334A] bg-[#050812] px-3 py-2 text-left transition-colors hover:border-[#65C7FF]"
                    >
                      <span className="font-mono text-xs font-semibold text-[#65C7FF]">
                        {preset.label}
                      </span>
                      <span className="mt-0.5 text-[11px] text-[#9BAAC0]">{preset.note}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#24334A] pt-5">
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-xs text-[#9BAAC0]">Единицы:</span>
                  {(['km', 'm', 'au'] as SchwarzschildUnit[]).map((u) => (
                    <button
                      key={u}
                      type="button"
                      onClick={() => setUnit(u)}
                      className={`min-h-[34px] cursor-pointer rounded px-2.5 py-1 font-mono text-xs font-semibold transition-colors ${
                        unit === u
                          ? 'bg-[#65C7FF] text-[#050812]'
                          : 'border border-[#24334A] bg-[#050812] text-[#9BAAC0] hover:text-[#F1F5FC]'
                      }`}
                    >
                      {u === 'km' ? 'км' : u === 'm' ? 'м' : 'а. е.'}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setMassLog10(6.63347);
                    setUnit('km');
                  }}
                  className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#24334A] bg-[#050812] px-3.5 py-1.5 text-xs font-medium text-[#9BAAC0] transition-colors hover:border-[#65C7FF] hover:text-[#F1F5FC]"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Сбросить параметры</span>
                </button>
              </div>
            </div>

            {/* Панель расчётов и научного объяснения */}
            <div
              {...spotlightHandlers}
              className="spotlight-card rounded-xl border border-[#24334A] bg-[#101A2D] p-6 sm:p-7 lg:col-span-6"
            >
              <div className="rounded-lg border border-[#24334A] bg-[#050812] p-4">
                <p className="font-mono text-[11px] uppercase tracking-wider text-[#65C7FF]">
                  Радиус Шварцшильда (r_s = 2GM / c²)
                </p>
                <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#F1F5FC] sm:text-3xl">
                  {formattedRadius.valueStr}{' '}
                  <span className="text-base font-normal text-[#55E6D0]">
                    {formattedRadius.unitLabel}
                  </span>
                </p>
                <p className="mt-1.5 font-mono text-xs tabular-nums text-[#9BAAC0]">
                  Ориентировочный радиус видимой тени (~2,6 r_s): {shadowRadiusApprox.valueStr}{' '}
                  {shadowRadiusApprox.unitLabel}
                </p>
              </div>

              {/* Схематический индикатор масштаба */}
              <div className="mt-5">
                <div className="flex items-center justify-between text-xs text-[#9BAAC0]">
                  <span>Относительный логарифмический масштаб горизонта</span>
                  <span className="font-mono tabular-nums text-[#65C7FF]">
                    {visibleScalePct.toFixed(0)}% шкалы
                  </span>
                </div>
                <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-[#050812]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#55E6D0] via-[#65C7FF] to-[#F5C76A] transition-all duration-150"
                    style={{ width: `${visibleScalePct}%` }}
                  />
                </div>
              </div>

              <div className="mt-5 space-y-3 text-xs leading-relaxed text-[#9BAAC0]">
                <p className="text-sm text-[#F1F5FC]/90">
                  <strong className="font-semibold text-[#55E6D0]">Линейная зависимость:</strong>{' '}
                  поскольку гравитационная постоянная G и скорость света c неизменны, радиус
                  Шварцшильда прямо пропорционален массе M: увеличение массы в 10 раз увеличивает
                  радиус горизонта событий ровно в 10 раз.
                </p>
                <p className="rounded-lg border border-[#F5C76A]/30 bg-[#050812]/80 p-3.5 text-[#F1F5FC]/85">
                  <strong className="text-[#F5C76A]">Ограничение модели:</strong> формула r_s = 2GM
                  / c² описывает идеализированную невращающуюся и электрически незаряженную чёрную
                  дыру (метрика Шварцшильда). Реальные астрофизические чёрные дыры обычно обладают
                  вращением (метрика Керра), что влияет на форму и положение областей вблизи
                  горизонта.
                </p>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#24334A] pt-4">
                <span className="font-mono text-[11px] text-[#9BAAC0]">
                  G = 6,67430×10⁻¹¹ м³·кг⁻¹·с⁻² · c = 299 792 458 м/с
                </span>
                <button
                  type="button"
                  onClick={onReturnToEncyclopedia}
                  className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-md border border-[#24334A] bg-[#050812] px-3.5 py-1.5 text-xs font-semibold text-[#65C7FF] transition-colors hover:border-[#65C7FF]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Вернуться к STELLARIS</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
