export type BlackHoleBlockId =
  | 'bh-intro'
  | 'bh-structure'
  | 'bh-lensing'
  | 'bh-journey'
  | 'bh-catalog'
  | 'bh-calculator';

export type BlackHole3DMode = 'structure' | 'lensing' | 'journey';

export type BlackHoleElementId =
  | 'event-horizon'
  | 'accretion-disk'
  | 'photon-sphere'
  | 'central-region'
  | 'polar-jets';

export type CameraPresetId =
  | 'overview'
  | 'top'
  | 'angled'
  | 'disk'
  | 'photon-sphere';

export interface BlackHoleNavBlock {
  id: BlackHoleBlockId;
  step: string;
  label: string;
}

export interface BlackHoleElementInfo {
  id: BlackHoleElementId;
  name: string;
  shortTag: string;
  presenceNote: string;
  description: string;
  scientificNote: string;
  requiresJets?: boolean;
  cameraPreset: CameraPresetId;
}

export interface CameraPresetConfig {
  id: CameraPresetId;
  label: string;
  azimuth: number;
  polar: number;
  distance: number;
}

export interface LensingAnglePreset {
  id: string;
  label: string;
  observerOffset: number;
  summary: string;
}

export interface JourneyStageInfo {
  step: number;
  title: string;
  distanceLabel: string;
  cameraDistance: number;
  cameraPolar: number;
  cameraAzimuth: number;
  lensingStrength: number;
  summary: string;
  lightEffect: string;
  spaceEffect: string;
  horizonAndTimeNote: string;
  observerDependency: string;
}

export interface FamousBlackHoleItem {
  id: 'sgr-a' | 'm87' | 'cygnus-x1';
  name: string;
  latinOrCatalog: string;
  type: string;
  galaxyOrSystem: string;
  massLabel: string;
  massSolar: number;
  distanceLabel: string;
  shadowOrAngularScale: string;
  shortDesc: string;
  observationHistory: string;
  projectsAndInstruments: string[];
  sources: string[];
  accentColor: string;
  hasProminentJet: boolean;
  visualCaption: string;
}

export const BLACK_HOLE_NAV_BLOCKS: BlackHoleNavBlock[] = [
  { id: 'bh-intro', step: '01', label: 'Вступление' },
  { id: 'bh-structure', step: '02', label: 'Строение' },
  { id: 'bh-lensing', step: '03', label: 'Линзирование' },
  { id: 'bh-journey', step: '04', label: 'Путешествие' },
  { id: 'bh-catalog', step: '05', label: 'Известные объекты' },
  { id: 'bh-calculator', step: '06', label: 'Лаборатория' },
];

export const CAMERA_PRESETS: CameraPresetConfig[] = [
  { id: 'overview', label: 'Общий вид', azimuth: 0.45, polar: 1.18, distance: 6.2 },
  { id: 'top', label: 'Сверху', azimuth: 0.0, polar: 0.22, distance: 6.4 },
  { id: 'angled', label: 'Под углом', azimuth: 0.92, polar: 0.86, distance: 5.4 },
  { id: 'disk', label: 'Аккреционный диск', azimuth: -0.55, polar: 1.42, distance: 4.9 },
  { id: 'photon-sphere', label: 'Фотонная сфера', azimuth: 0.2, polar: 1.32, distance: 3.4 },
];

export const BLACK_HOLE_ELEMENTS: BlackHoleElementInfo[] = [
  {
    id: 'event-horizon',
    name: 'Горизонт событий',
    shortTag: 'Граница невозврата (r_s)',
    presenceNote: 'Фундаментальный признак любой классической чёрной дыры',
    description:
      'Это не твёрдая поверхность и не физическая стенка, а граница в пространстве-времени: любая материя и даже свет, пересекающие её внутрь, уже не могут вернуться наружу.',
    scientificNote:
      'Для невращающейся незаряженной модели радиус горизонта задаётся радиусом Шварцшильда r_s = 2GM / c². При этом видимая наблюдателю «тень» чёрной дыры крупнее самого горизонта (~2,6 r_s) из-за сильного искривления лучей.',
    cameraPreset: 'angled',
  },
  {
    id: 'accretion-disk',
    name: 'Аккреционный диск',
    shortTag: 'Раскалённый поток материи',
    presenceNote: 'Формируется только при наличии окружающего газа или разрушаемой звезды',
    description:
      'Вещество, захватываемое гравитацией чёрной дыры, закручивается в плоский вращающийся диск. Из-за трения и сжатия внутренние слои разогреваются до экстремальных температур и ярко излучают в широком диапазоне спектра.',
    scientificNote:
      'Изолированная чёрная дыра в разрежённом межзвёздном пространстве может не иметь заметного аккреционного диска. Цвета в нашей 3D-модели являются художественно-научной визуализацией градиента энергии от горячего центра к периферии.',
    cameraPreset: 'disk',
  },
  {
    id: 'photon-sphere',
    name: 'Фотонная сфера',
    shortTag: 'Неустойчивая область орбит света (~1,5 r_s)',
    presenceNote: 'Область сильного искривления лучей вокруг горизонта',
    description:
      'Узкая область вне горизонта событий (в модели Шварцшильда на расстоянии 1,5 r_s от центра), где гравитация искривляет траектории фотонов настолько сильно, что свет может огибать чёрную дыру перед тем, как уйти к наблюдателю или упасть внутрь.',
    scientificNote:
      'Орбиты фотонов здесь неустойчивы: малейшее отклонение уводит свет либо в сторону горизонта, либо прочь в космос, формируя яркое тонкое «фотонное кольцо» вокруг тени.',
    cameraPreset: 'photon-sphere',
  },
  {
    id: 'central-region',
    name: 'Центральная область модели',
    shortTag: 'Внутренняя область и теоретическая сингулярность',
    presenceNote: 'Напрямую не наблюдается и не может быть сфотографирована',
    description:
      'В классической общей теории относительности решения уравнений предсказывают в самом центре область сверхвысокой кривизны пространства-времени — гравитационную сингулярность. Чёрная дыра не представляет собой обычный твёрдый шар внутри.',
    scientificNote:
      'Сингулярность является теоретическим следствием классической теории и указывает на область, где для полного описания необходима будущая квантовая теория гравитации.',
    cameraPreset: 'overview',
  },
  {
    id: 'polar-jets',
    name: 'Полярные релятивистские джеты',
    shortTag: 'Коллимированные потоки вдоль оси вращения',
    presenceNote: 'Наблюдаются не у всех чёрных дыр — зависят от аккреции и магнитных полей',
    description:
      'У некоторых вращающихся чёрных дыр с мощными замагниченными аккреционными дисками часть плазмы ускоряется вдоль оси вращения в противоположные стороны, образуя узкие струи, достигающие огромных расстояний.',
    scientificNote:
      'Яркий пример в природе — сверхмассивная чёрная дыра M87*, чей джет простирается на тысячи световых лет. У спокойных объектов без интенсивной аккреции выраженных джетов может не быть.',
    requiresJets: true,
    cameraPreset: 'overview',
  },
];

export const LENSING_ANGLE_PRESETS: LensingAnglePreset[] = [
  {
    id: 'aligned',
    label: 'Почти на одной оси (кольцо)',
    observerOffset: 0.04,
    summary:
      'Когда далёкий источник света расположен почти строго позади массивного объекта на линии зрения, его изображение растягивается в замкнутое или почти замкнутое кольцо.',
  },
  {
    id: 'offset',
    label: 'Смещение в сторону (дуги)',
    observerOffset: 0.42,
    summary:
      'При смещении наблюдателя в сторону симметрия нарушается: свет далёких звёзд расщепляется и вытягивается в изогнутые дуги по разные стороны от тени.',
  },
  {
    id: 'oblique',
    label: 'Широкий обзор',
    observerOffset: 0.85,
    summary:
      'На большем угловом удалении от центральной оси фоновые звёзды смещаются от своих истинных положений к периферии, но заметного кольца не возникает.',
  },
];

export const JOURNEY_STAGES: JourneyStageInfo[] = [
  {
    step: 1,
    title: 'Далёкое наблюдение',
    distanceLabel: 'Условный этап 1/4 · Внешняя область',
    cameraDistance: 7.4,
    cameraPolar: 1.15,
    cameraAzimuth: 0.25,
    lensingStrength: 0.45,
    summary:
      'На большом удалении гравитационное влияние объекта ощущается как притяжение обычного массивного тела такой же массы. Окружающий звёздный фон выглядит почти неискажённым.',
    lightEffect:
      'Большинство фотонов от фоновых звёзд проходит далеко от горизонта событий, испытывая лишь слабое отклонение траектории.',
    spaceEffect:
      'Видимая картина неба знакома: звёзды сохраняют привычные очертания, а в центре выделяется компактная область диска и тёмного центра.',
    horizonAndTimeNote:
      'На таком расстоянии темп хода часов наблюдателя практически совпадает с часами вдали от гравитационных полей.',
    observerDependency:
      'Картина зависит от угла наклона аккреционного диска относительно линии зрения: с ребра диск кажется асимметричным из-за движения плазмы.',
  },
  {
    step: 2,
    title: 'Приближение к аккреционному диску',
    distanceLabel: 'Условный этап 2/4 · Область аккреции',
    cameraDistance: 5.1,
    cameraPolar: 1.24,
    cameraAzimuth: 0.62,
    lensingStrength: 0.72,
    summary:
      'По мере сближения угловой размер аккреционного диска возрастает, а свет от дальнего края диска начинает заметно огибать чёрную дыру сверху и снизу.',
    lightEffect:
      'Потоки излучения со стороны приближающегося к наблюдателю газа кажутся ярче из-за релятивистского доплеровского усиления, чем излучение удаляющейся стороны.',
    spaceEffect:
      'Фоновые звёзды ближе к центру сцены вытягиваются в дуги и начинают визуально «обтекать» область вокруг чёрной дыры.',
    horizonAndTimeNote:
      'Чем глубже в гравитационном потенциале находится излучающий объект, тем сильнее для удалённого наблюдателя сдвигаются в красную область его спектральные линии и замедляется наблюдаемый темп процессов.',
    observerDependency:
      'Движущийся наблюдатель и неподвижный на орбите наблюдатель видят разное смещение яркости и аберрацию света.',
  },
  {
    step: 3,
    title: 'Наблюдение сильного искривления света',
    distanceLabel: 'Условный этап 3/4 · Вблизи области фотонной сферы',
    cameraDistance: 3.45,
    cameraPolar: 1.31,
    cameraAzimuth: 0.95,
    lensingStrength: 1.0,
    summary:
      'Искривление траекторий света становится определяющим: формируется чёткая тёмная тень, окружённая тонким ярким кольцом фотонной сферы.',
    lightEffect:
      'Лучи света, проходящие рядом с фотонной сферой, могут сделать неполный или полный оборот вокруг объекта, создавая вторичные изображения диска.',
    spaceEffect:
      'Тёмная центральная тень занимает заметно большую часть поля зрения, чем геометрический горизонт событий (~2,6 радиуса Шварцшильда при взгляде издалека).',
    horizonAndTimeNote:
      'Гравитационное замедление времени: для далёкого наблюдателя приближающиеся к горизонту часы идут всё медленнее и практически «замирают» у самой границы.',
    observerDependency:
      'Сам наблюдатель, свободно падающий по инерции, не ощущает замедления своего собственного времени — его локальные часы продолжают идти обычно.',
  },
  {
    step: 4,
    title: 'Объяснение горизонта событий',
    distanceLabel: 'Условный этап 4/4 · Граница невозврата (демонстрация)',
    cameraDistance: 2.55,
    cameraPolar: 1.36,
    cameraAzimuth: 1.28,
    lensingStrength: 1.15,
    summary:
      'В этой учебной модели показано положение перед теоретическим горизонтом событий — границей, где вторая космическая скорость достигает скорости света.',
    lightEffect:
      'Все возможные траектории света и частиц внутри горизонта событий направлены исключительно к центру; наружу не выходит ни один сигнал.',
    spaceEffect:
      'Видимая часть Вселенной для наблюдателя у границы сжимается в светлое окно в направлении «назад» (вверх от горизонта), окружённое темнотой тени.',
    horizonAndTimeNote:
      'Горизонт событий — это не материальная оболочка: свободно падающий наблюдатель у сверхмассивной чёрной дыры мог бы пересечь его, не встретив локальной стены, хотя вернуться обратно уже невозможно.',
    observerDependency:
      'Эта визуализация является условной демонстрацией принципов ОТО, а не записью реального полёта или точным измерением расстояний.',
  },
];

export const FAMOUS_BLACK_HOLES: FamousBlackHoleItem[] = [
  {
    id: 'sgr-a',
    name: 'Стрелец A* (Sgr A*)',
    latinOrCatalog: 'Sagittarius A* · Центр Млечного Пути',
    type: 'Сверхмассивная чёрная дыра',
    galaxyOrSystem: 'Млечный Путь (Галактический центр)',
    massLabel: 'около 4,3 × 10⁶ масс Солнца (~4 млн M☉)',
    massSolar: 4.3e6,
    distanceLabel: 'около 27 000 световых лет (~8,2 кпк)',
    shadowOrAngularScale: 'Диаметр кольца излучения EHT: 51,8 ± 2,3 мкс дуги',
    shortDesc:
      'Сверхмассивный компактный объект в центре нашей галактики. Именно наблюдения за орбитами близких звёзд (в частности, звезды S2) и последующее прямое изображение кольца излучения предоставили надёжные доказательства существования сверхмассивной чёрной дыры в центре Млечного Пути.',
    observationHistory:
      'Многолетнее отслеживание инфракрасных орбит звёзд в центре галактики группами Райнхарда Генцеля (VLT/ESO) и Андреа Гез (обсерватория Кека) позволило точно определить массу центрального объекта (Нобелевская премия по физике 2020 г.). 12 мая 2022 года коллаборация Event Horizon Telescope (EHT) опубликовала первое прямое изображение кольца излучения вокруг тени Sgr A*.',
    projectsAndInstruments: [
      'Event Horizon Telescope (EHT) — глобальная радиоинтерферометрия со сверхдлинной базой',
      'VLT / инструмент GRAVITY (Европейская южная обсерватория, ESO)',
      'Обсерватория Кека (W. M. Keck Observatory)',
    ],
    sources: [
      'Event Horizon Telescope Collaboration, The Astrophysical Journal Letters (12 мая 2022 г.)',
      'ESO / GRAVITY Collaboration & Keck Galactic Center Group (2018–2022)',
    ],
    accentColor: '#F5C76A',
    hasProminentJet: false,
    visualCaption:
      'Художественная научная визуализация окружения Sgr A* на основе опубликованной геометрии кольца EHT (не прямая фотография)',
  },
  {
    id: 'm87',
    name: 'M87*',
    latinOrCatalog: 'Messier 87* (Powehi) · Скопление Девы',
    type: 'Сверхмассивная чёрная дыра с релятивистским джетом',
    galaxyOrSystem: 'Эллиптическая галактика Messier 87 (M87)',
    massLabel: '6,5 ± 0,7 млрд масс Солнца (6,5 × 10⁹ M☉)',
    massSolar: 6.5e9,
    distanceLabel: 'около 55 млн световых лет (~16,8 Мпк)',
    shadowOrAngularScale: 'Диаметр кольца EHT: 42 ± 3 мкс дуги',
    shortDesc:
      'Гигантская чёрная дыра в ядре массивной галактики Messier 87. Стала первой в истории чёрной дырой, чью тень и окружающее яркое кольцо удалось получить методом глобальной радиоинтерферометрии.',
    observationHistory:
      '10 апреля 2019 года коллаборация EHT представила первое в истории прямое изображение тени чёрной дыры M87* по данным наблюдений 2017 года. В 2021 году были опубликованы поляризационные карты, показавшие структуру упорядоченных магнитных полей у края горизонта, связанных с запуском мощного релятивистского джета длиной в тысячи световых лет.',
    projectsAndInstruments: [
      'Event Horizon Telescope (EHT) — первые прямые наблюдения 2017 г. и поляриметрия',
      'Космический телескоп «Хаббл» и рентгеновская обсерватория Chandra (наблюдения джета)',
      'Радиоинтерферометры ALMA и VLA',
    ],
    sources: [
      'Event Horizon Telescope Collaboration, ApJL Vol. 875, L1–L6 (10 апреля 2019 г.)',
      'EHT Collaboration (поляризация магнитного поля M87*, март 2021 г.) · NASA / ESA',
    ],
    accentColor: '#65C7FF',
    hasProminentJet: true,
    visualCaption:
      'Художественная научная визуализация M87* и её полярного джета с асимметричным кольцом (не прямая фотография)',
  },
  {
    id: 'cygnus-x1',
    name: 'Лебедь X-1 (Cygnus X-1)',
    latinOrCatalog: 'Cygnus X-1 / HDE 226868',
    type: 'Чёрная дыра звёздной массы в двойной системе',
    galaxyOrSystem: 'Млечный Путь (созвездие Лебедя)',
    massLabel: 'около 21,2 ± 2,2 масс Солнца (~21 M☉)',
    massSolar: 21.2,
    distanceLabel: 'около 7 200 световых лет (~2,22 кпк)',
    shadowOrAngularScale: 'Угловой размер горизонта недоступен прямому разрешению с Земли',
    shortDesc:
      'Один из первых и наиболее подробно изученных кандидатов в чёрные дыры звёздной массы. Обращается в тесной двойной паре с голубым сверхгигантом и перетягивает часть его звёздного ветра в горячий рентгеновский аккреционный диск.',
    observationHistory:
      'Мощный рентгеновский источник был открыт в 1964 году, а в 1970-х годах стал главным объектом исследований компактных остатков звёзд. В 2021 году уточнённый радиоинтерферометрический параллакс (VLBA) скорректировал расстояние и оценку массы чёрной дыры примерно до 21 массы Солнца.',
    projectsAndInstruments: [
      'Very Long Baseline Array (VLBA) — высокоточные измерения параллакса',
      'Рентгеновские космические обсерватории Uhuru, Chandra, RXTE и NuSTAR',
      'Наземная оптическая спектроскопия звезды-компаньона HDE 226868',
    ],
    sources: [
      'Miller-Jones et al., Science Vol. 371, Issue 6533 (февраль 2021 г.)',
      'NASA / Chandra X-ray Center',
    ],
    accentColor: '#55E6D0',
    hasProminentJet: true,
    visualCaption:
      'Художественная схема двойной системы с перетеканием вещества на чёрную дыру звёздной массы',
  },
];

// Физические константы CODATA / IAU для точного расчёта радиуса Шварцшильда
export const PHYSICS_G = 6.6743e-11; // м³ · кг⁻¹ · с⁻²
export const PHYSICS_C = 299792458; // м / с (точное значение СИ)
export const SOLAR_MASS_KG = 1.98847e30; // кг (номинальная масса Солнца МАС)
export const AU_IN_METERS = 149597870700; // м (точное определение астрономической единицы МАС)

export type SchwarzschildUnit = 'km' | 'm' | 'au';

export interface MassPresetItem {
  id: string;
  label: string;
  massSolar: number;
  note: string;
}

export const LAB_MASS_PRESETS: MassPresetItem[] = [
  { id: 'solar', label: '1 M☉ (Солнце)', massSolar: 1, note: 'Условный ориентир: Солнце не является чёрной дырой' },
  { id: 'stellar', label: '21 M☉ (уровень Лебедь X-1)', massSolar: 21.2, note: 'Типичный масштаб крупной чёрной дыры звёздной массы' },
  { id: 'sgr-a', label: '4,3×10⁶ M☉ (Стрелец A*)', massSolar: 4.3e6, note: 'Масса сверхмассивной чёрной дыры в центре Млечного Пути' },
  { id: 'm87', label: '6,5×10⁹ M☉ (M87*)', massSolar: 6.5e9, note: 'Масса сверхмассивной чёрной дыры в галактике Messier 87' },
];

export function computeSchwarzschildRadiusMeters(massSolar: number): number {
  const massKg = Math.max(massSolar, 0) * SOLAR_MASS_KG;
  return (2 * PHYSICS_G * massKg) / (PHYSICS_C * PHYSICS_C);
}

export function formatSciOrFixedRu(value: number, maxDecimals = 2): string {
  if (!Number.isFinite(value) || value === 0) return '0';
  const abs = Math.abs(value);
  if (abs >= 1e6 || abs < 1e-3) {
    const exp = Math.floor(Math.log10(abs));
    const mantissa = value / Math.pow(10, exp);
    return `${mantissa.toFixed(2).replace('.', ',')} × 10^${exp}`;
  }
  return value.toLocaleString('ru-RU', {
    maximumFractionDigits: abs >= 100 ? 1 : maxDecimals,
  });
}

export function formatSchwarzschildValue(meters: number, unit: SchwarzschildUnit): {
  valueStr: string;
  unitLabel: string;
} {
  if (unit === 'm') {
    return {
      valueStr: formatSciOrFixedRu(meters, 1),
      unitLabel: 'м',
    };
  }
  if (unit === 'au') {
    return {
      valueStr: formatSciOrFixedRu(meters / AU_IN_METERS, 4),
      unitLabel: 'а. е.',
    };
  }
  return {
    valueStr: formatSciOrFixedRu(meters / 1000, 2),
    unitLabel: 'км',
  };
}
