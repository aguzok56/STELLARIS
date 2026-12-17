import * as THREE from 'three';
import {
  COLLISION_SAFETY_MARGIN_U,
  SPEED_PRESETS,
  computeCollisionRadii,
  type ExpeditionBodySpec,
  type StarSystemConfig,
} from '../utils/expeditionTypes';

/**
 * Научный датасет системы TRAPPIST-1 (актуальность данных: 17 декабря 2026 года).
 *
 * Первичные источники:
 * - Agol et al. (2021, PSJ 2:1, DOI: 10.3847/PSJ/abd022, arXiv:2010.01074)
 * - ESA Gaia DR3 (source_id 2635476908753563008, 13 июня 2022 г.) + протокол проверки Gaia DR4 (2 дек. 2026 г.)
 * - Burgasser & Mamajek (2017, ApJ 845:110)
 * - Greene et al. (2023, Nature 618:39), Zieba et al. (2023, Nature 620:746)
 * - Radica et al. (2025, ApJL 979:L5, 20 янв. 2025 г., DOI: 10.3847/2041-8213/ada381)
 * - Piaulet-Ghorayeb et al. (2025, ApJ, DOI: 10.3847/1538-4357/adf207)
 * - Espinoza et al. (2025, ApJL, DOI: 10.3847/2041-8213/adf42e) & Glidden et al. (2025, ApJL, DOI: 10.3847/2041-8213/adf62e)
 * - Allen et al. (2026, AJ 171:105, DOI: 10.3847/1538-3881/ae28cb) & JWST GO 9256
 * - Gialluca et al. (2026, PSJ, DOI: 10.3847/psj/ae6cef) — теоретическое моделирование (не обнаружение)
 * - Gillon et al. (2026, Nat. Astron., 3 апр. 2026 г., DOI: 10.1038/s41550-026-02806-9)
 * - Lim et al. (2026, AJ 172:200, DOI: 10.3847/1538-3881/ae990a)
 * - JWST Program ID 2589 (Cycle 1, завершённая программа наблюдений TRAPPIST-1 g без опубликованного вывода на 17.12.2026)
 * - Peacock et al. (2026, AJ, 26 нояб. 2026 г., DOI: 10.3847/1538-3881/aeb943)
 */

export const TRAPPIST1_ASTROMETRY_PROTOCOL = {
  baselineCatalog: 'Gaia DR3 (13 июня 2022 г.) + Agol et al. (2021)',
  dr3SourceId: '2635476908753563008',
  distancePc: '12.467 ± 0.011 пк (~40.66 ± 0.04 св. года)',
  parallaxMas: '80.2123 ± 0.0716 mas (нулевая точка Lindegren et al., 2021)',
  dr4ProtocolNote:
    'После релиза ESA Gaia DR4 (2 дек. 2026 г.) переход с DR3 допустим только после перекрёстной сверки через gaiadr4.dr3_neighbourhood, координат (α, δ, μ), полей astrometric_params, ruwe, astrometric_gof_al, astrometry_origin, диагностического флага unreliable_astrometry и оценки применимости tentative_parallax_bias для ультрахолодных карликов M8V. До прямой TAP-верификации базовым источником сохранён Gaia DR3.',
} as const;

export const TRAPPIST1_SCIENTIFIC_SOURCES = [
  'Agol et al. (2021) — PSJ 2:1, DOI: 10.3847/PSJ/abd022 (массы, радиусы, орбиты)',
  'ESA Gaia DR3 (13.06.2022, source_id 2635476908753563008) & ESA Gaia DR4 Docs (02.12.2026)',
  'Burgasser & Mamajek (2017) — ApJ 845:110 (возраст 7.6 ± 2.2 млрд лет)',
  'Greene et al. (2023) — Nature 618:39 (JWST/MIRI 15 µm, TRAPPIST-1b)',
  'Zieba et al. (2023) — Nature 620:746 (JWST/MIRI 15 µm, TRAPPIST-1c)',
  'Radica et al. (2025) — ApJL 979:L5, 20.01.2025, DOI: 10.3847/2041-8213/ada381 (JWST/NIRISS SOSS, 1c)',
  'Piaulet-Ghorayeb et al. (2025) — ApJ, DOI: 10.3847/1538-4357/adf207 (JWST/NIRSpec-PRISM, 1d)',
  'Espinoza et al. (2025) & Glidden et al. (2025) — ApJL, сент. 2025, DREAMS (JWST/NIRSpec-PRISM, 1e)',
  'Allen et al. (2026) — AJ 171:105, DOI: 10.3847/1538-3881/ae28cb & JWST GO 9256 (1e/1b)',
  'Gialluca et al. (2026) — PSJ, DOI: 10.3847/psj/ae6cef (теоретическое моделирование H₂O/CO₂ для 1d/1e)',
  'Gillon et al. (2026) — Nature Astronomy, 03.04.2026, DOI: 10.1038/s41550-026-02806-9 (MIRI фазовые кривые 1b/1c)',
  'Lim et al. (2026) — AJ 172:200, DOI: 10.3847/1538-3881/ae990a (JWST/NIRISS SOSS, 1f)',
  'JWST Program ID 2589 (Cycle 1, NIRSpec/BOTS, завершённая программа наблюдений 1g)',
  'Peacock et al. (2026) — AJ, 26.11.2026, DOI: 10.3847/1538-3881/aeb943 (JWST/NIRSpec-PRISM, 1h)',
] as const;

// Масштабный коэффициент орбитального среднего движения в сцене:
// n_sim(i) = TRAPPIST1_ORBIT_SIM_K / P_days(i), что строго сохраняет резонансные отношения
// средних орбитальных движений n_i ≈ 24 : 15 : 9 : 6 : 4 : 3 : 2 без интеграции N-body TTV.
const TRAPPIST1_ORBIT_SIM_K = 0.082; // rad * day / s

// Средняя опорная плоскость системы относительно луча зрения Земли (Agol et al., 2021)
const I_REF_DEG = 89.73;

function synchRotation(
  periodDays: number,
  meanAnomaly0Rad: number,
  eccentricity: number
): ExpeditionBodySpec['rotationModel'] {
  return {
    kind: 'synchronous-1to1-hypothesis',
    model: 'A',
    meanMotionRadPerSec: TRAPPIST1_ORBIT_SIM_K / periodDays,
    meanAnomaly0Rad,
    periapsisLongRad: 0,
    texOffsetRad: 0,
    eccentricity,
    isHypothesis: true,
    note: 'Гипотеза 1:1 синхронного приливного захвата (Модель A: постоянное вращение со скоростью среднего движения n_i и малой оптической либрацией при e > 0; при паузе орбит замирает синхронно с орбитой).',
  };
}

const TRAPPIST1_BODIES: ExpeditionBodySpec[] = [
  {
    id: 'trappist-1a',
    order: 0,
    isStar: true,
    name: 'TRAPPIST-1',
    latinName: '2MASS J23062928-0502285',
    bodyType: 'Ультрахолодный красный карлик (M8V)',
    shortDesc:
      'Тусклый ультрахолодный красный карлик в созвездии Водолея на расстоянии 40,66 св. года, окружённый семью каменистыми планетами размером с Землю.',
    overview:
      'TRAPPIST-1 имеет массу около 9% солнечной и радиус чуть больше Юпитера (0,1192 R☉), но остаётся плотной звездой с термоядерным горением водорода. С эффективной температурой 2566 ± 26 K она излучает всего ~0,055% светимости Солнца преимущественно в ближнем инфракрасном диапазоне и проявляет частые магнитные вспышки и пятна (TLSE).',
    facts: [
      'Семь планет TRAPPIST-1 образуют компактную резонансную цепь с приближённым отношением средних орбитальных движений n_i ≈ 24 : 15 : 9 : 6 : 4 : 3 : 2 (именно средних движений n = 2π/P, а не периодов).',
      'Все семь орбит помещаются значительно ближе к звезде, чем орбита Меркурия к Солнцу (от 0,01154 до 0,06189 а. е.).',
      'Расстояние 12,467 ± 0,011 пк принято по Gaia DR3 (source_id 2635476908753563008) / Agol et al. (2021); для релиза Gaia DR4 от 02.12.2026 требуется прямая кросс-идентификация через dr3_neighbourhood и проверка unreliable_astrometry и tentative_parallax_bias.',
    ],
    research: [
      'Открытие 3 планет объявлено Gillon et al. (2016), а расширение до 7 землеподобных планет — Gillon et al. (2017, Nature).',
      'Прецизионные массы, радиусы и TTV-эфемериды определены Agol et al. (2021, PSJ 2:1); возраст оценен в 7,6 ± 2,2 млрд лет (Burgasser & Mamajek, 2017).',
      'Регулярные наблюдения JWST (MIRI, NIRISS SOSS, NIRSpec) показали сильное влияние звёздных пятен и факул (TLSE) и частых вспышек на спектры транзитов (Radica 2025; Allen 2026; Peacock 2026).',
    ],
    specs: [
      { label: 'Спектральный класс', value: 'M8V (ультрахолодный карлик)' },
      { label: 'Расстояние (Gaia DR3)', value: '12,467 ± 0,011 пк (40,66 ± 0,04 св. г.)' },
      { label: 'Эффективная температура', value: '2566 ± 26 K' },
      { label: 'Радиус / Масса', value: '0,1192 ± 0,0013 R☉ · 0,0898 ± 0,0023 M☉' },
      { label: 'Светимость (L_bol)', value: '0,000553 ± 0,000018 L☉' },
      { label: 'Возраст', value: '7,6 ± 2,2 млрд лет' },
      { label: 'Масштаб сцены (3D)', value: '14,5 u (визуальный; физический не в масштабе орбит)' },
    ],
    temperatureSummary: '2566 ± 26 K',
    atmosphereSummary: 'Конвективная фотосфера · частые вспышки',
    moonsSummary: '7 подтверждённых планет (b–h)',
    color: '#FF7043',
    atmosphereColor: '#FF5722',
    physicalRadius: {
      solarRadii: 0.1192,
      uncertainty: '± 0.0013 R☉',
      source: 'Agol et al. (2021, PSJ 2:1)',
    },
    visualRadius: 14.5,
    collisionRadius: computeCollisionRadii(14.5, 1.28, 1.65, COLLISION_SAFETY_MARGIN_U),
    orbitRadius: 0,
    orbitEccentricity: 0,
    orbitTiltDeg: 0,
    orbitNodeRad: 0,
    orbitPeriapsisRad: 0,
    orbitSpeedRadPerSec: 0,
    initialAngleRad: 0,
    visualAxialTiltDeg: 0,
    rotationModel: {
      kind: 'measured-axial',
      axialSpeedRadPerSec: 0.05,
      isHypothesis: false,
    },
    focusDistanceFactor: 4.1,
  },

  {
    id: 'trappist-1b',
    order: 1,
    isStar: false,
    name: 'TRAPPIST-1 b',
    latinName: 'TRAPPIST-1 b',
    bodyType: 'Ближняя каменистая планета · вероятно безвоздушная',
    shortDesc:
      'Самая близкая к красному карлику планета с орбитальным периодом 1,51 сут. Тепловые затмения и фазовая кривая JWST/MIRI указывают на отсутствие плотной атмосферы.',
    overview:
      'TRAPPIST-1 b получает более чем в 4 раза больше потока энергии, чем Земля от Солнца. Фазовая кривая JWST/MIRI на 15 мкм (Gillon et al., 2026) измерила дневную яркостную температуру T_b = 490 ± 17 K при отсутствии значимого ночного теплового излучения (модельная T_eq ≈ 392 K при A_B=0, f_redist=1). Визуализация в 3D — художественная реконструкция раскалённой базальтовой коры; подтверждённой лавы или состава пород не зафиксировано.',
    facts: [
      'Greene et al. (2023, Nature) и Gillon et al. (2026, Nat. Astron., 3 апр. 2026) на JWST/MIRI (15 мкм) сильно исключают плотные атмосферы с P_surf ≳ 1 bar и эффективным переносом тепла.',
      'В работах Allen et al. (2026, AJ) и Peacock et al. (2026, AJ) 1b используется как безвоздушный эталон (прокси) для калибровки вспышек звезды, хотя попутный транзит NIRSpec-PRISM всё равно доминируется звёздной активностью.',
      'Яркостная температура MIRI (T_b = 490 ± 17 K) физически не тождественна модельной равновесной T_eq ≈ 392 K и не является прямым измерением химического состава поверхности.',
    ],
    research: [
      'Greene et al. (2023, Nature): первое измерение теплового излучения затмения на JWST/MIRI (15 мкм).',
      'Gillon et al. (2026, Nat. Astron., 03.04.2026): полная тепловая фазовая кривая MIRI подтверждает резкий контраст день/ночь и отсутствие заметного ночного переноса тепла.',
      'Agol et al. (2021, PSJ): радиус 1,116 (+0,014 / -0,012) R⊕, масса 1,374 ± 0,069 M⊕, эксцентриситет ≈ 0,0062 (< 0,007).',
    ],
    specs: [
      { label: 'Физический радиус', value: '1,116 (+0,014 / −0,012) R⊕' },
      { label: 'Масса (Agol 2021)', value: '1,374 ± 0,069 M⊕' },
      { label: 'Орбитальный период', value: '1,510826 ± 0,000006 сут' },
      { label: 'Большая полуось / e', value: '0,01154 ± 0,00010 а.е. · e < 0,007' },
      { label: 'Наклонение (набл. / лок.)', value: '89,728° ± 0,165° (Δi ≈ −0,002°)' },
      { label: 'Яркостная T_b (MIRI 15 мкм)', value: '490 ± 17 K (мод. T_eq ≈ 392 K)' },
      { label: 'Статус атмосферы (17.12.2026)', value: 'P_surf ≳ 1 bar маловероятна; вероятно безвоздушна' },
    ],
    temperatureSummary: 'T_b 490 ± 17 K (MIRI)',
    atmosphereSummary: 'Плотная маловероятна (Gillon 2026)',
    moonsSummary: 'Синхронный захват 1:1 (гипотеза)',
    color: '#D8633A',
    atmosphereColor: undefined,
    physicalRadius: {
      earthRadii: 1.116,
      uncertainty: '+0.014 / -0.012 R⊕',
      source: 'Agol et al. (2021)',
    },
    visualRadius: 2.1,
    collisionRadius: computeCollisionRadii(2.1, 1.32, 1.68, COLLISION_SAFETY_MARGIN_U),
    orbitRadius: 38,
    orbitEccentricity: 0.0062,
    orbitTiltDeg: 89.728 - I_REF_DEG,
    orbitNodeRad: 0,
    orbitPeriapsisRad: 0,
    orbitSpeedRadPerSec: TRAPPIST1_ORBIT_SIM_K / 1.510826,
    initialAngleRad: 0.45,
    visualAxialTiltDeg: 0,
    rotationModel: synchRotation(1.510826, 0.45, 0.0062),
    focusDistanceFactor: 4.5,
    emissiveIntensity: 0.85,
    bumpScale: 0.04,
  },

  {
    id: 'trappist-1c',
    order: 2,
    isStar: false,
    name: 'TRAPPIST-1 c',
    latinName: 'TRAPPIST-1 c',
    bodyType: 'Каменистая планета · плотная CO₂ не поддержана',
    shortDesc:
      'Вторая планета системы (период 2,42 сут). Наблюдения MIRI и NIRISS SOSS ограничивают плотные оболочки, но допускают голую поверхность с высоким альбедо или тонкий слой O₂.',
    overview:
      'По размерам и массе (1,097 R⊕, 1,308 M⊕) TRAPPIST-1 c близка к Венере, однако данные JWST не подтверждают венерианскую плотную CO₂-атмосферу. Художественная 3D-поверхность иллюстрирует выветренную силикатно-окисленную кору и перепад освещения без вымышленной плотной облачности.',
    facts: [
      'Тепловая фазовая кривая JWST/MIRI 15 мкм (Zieba et al., 2023; Gillon et al., 2026, Nat. Astron.) дала дневную яркостную T_b = 369 ± 23 K, сильно неблагоприятную для моделей с P_surf ≳ 1 bar и перераспределением тепла.',
      'В трансмиссионной спектроскопии JWST/NIRISS SOSS за 2 транзита (Radica et al., 2025, ApJL 979:L5, 20 янв. 2025) выявлено сильное загрязнение звёздными пятнами/факулами (TLSE ~100–500 ppm).',
      'Radica et al. (2025) ограничивают H₂-оболочки (до P_eff ~10 мбар, 3σ), примеси H₂O/CO/NH₃/CH₄ в фоне N₂/O₂ (>10 мбар, 2σ) и чистые одиночные газы (>1 bar, 2σ), однако НЕ исключают все вторичные атмосферы.',
    ],
    research: [
      'Gillon et al. (2026, Nat. Astron., 03.04.2026) и Zieba et al. (2023, Nature): MIRI 15 мкм допускает как голую породу с более высоким альбедо, так и тонкую O₂-доминированную атмосферу.',
      'Radica et al. (2025, ApJL 979:L5): совместное моделирование звезды и атмосферы в NIRISS SOSS (0,6–2,85 мкм) показало вырождение со звёздной контаминацией.',
      'Agol et al. (2021, PSJ): радиус 1,097 (+0,014 / −0,012) R⊕, масса 1,308 ± 0,056 M⊕, e < 0,004.',
    ],
    specs: [
      { label: 'Физический радиус', value: '1,097 (+0,014 / −0,012) R⊕' },
      { label: 'Масса (Agol 2021)', value: '1,308 ± 0,056 M⊕' },
      { label: 'Орбитальный период', value: '2,421937 ± 0,000018 сут' },
      { label: 'Большая полуось / e', value: '0,01580 ± 0,00014 а.е. · e < 0,004' },
      { label: 'Наклонение (набл. / лок.)', value: '89,675° ± 0,14° (Δi ≈ −0,055°)' },
      { label: 'Яркостная T_b (MIRI 15 мкм)', value: '369 ± 23 K (мод. T_eq ≈ 340 K)' },
      { label: 'Статус атмосферы (17.12.2026)', value: 'Толстая CO₂ маловероятна; тонкая O₂ или скала не исключены' },
    ],
    temperatureSummary: 'T_b 369 ± 23 K (MIRI)',
    atmosphereSummary: 'Неоднозначна (MIRI + NIRISS SOSS)',
    moonsSummary: 'Синхронный захват 1:1 (гипотеза)',
    color: '#C89B7B',
    atmosphereColor: undefined,
    physicalRadius: {
      earthRadii: 1.097,
      uncertainty: '+0.014 / -0.012 R⊕',
      source: 'Agol et al. (2021)',
    },
    visualRadius: 2.05,
    collisionRadius: computeCollisionRadii(2.05, 1.32, 1.68, COLLISION_SAFETY_MARGIN_U),
    orbitRadius: 54,
    orbitEccentricity: 0.0034,
    orbitTiltDeg: 89.675 - I_REF_DEG,
    orbitNodeRad: 0,
    orbitPeriapsisRad: 0,
    orbitSpeedRadPerSec: TRAPPIST1_ORBIT_SIM_K / 2.421937,
    initialAngleRad: 1.72,
    visualAxialTiltDeg: 0,
    rotationModel: synchRotation(2.421937, 1.72, 0.0034),
    focusDistanceFactor: 4.5,
    emissiveIntensity: 0.34,
    bumpScale: 0.036,
  },

  {
    id: 'trappist-1d',
    order: 3,
    isStar: false,
    name: 'TRAPPIST-1 d',
    latinName: 'TRAPPIST-1 d',
    bodyType: 'Субземная каменистая планета у внутреннего края ЗО',
    shortDesc:
      'Маломассивная планета (~0,39 M⊕, период 4,05 сут). Спектр JWST/NIRSpec-PRISM плоский после учёта наклонов звезды, но высотные аэрозоли не исключены.',
    overview:
      'TRAPPIST-1 d расположена у внутренней границы расчётной зоны обитаемости (T_eq ≈ 286 K при A_B=0, f_redist=1). Полупрозрачный слой высотной дымки в 3D-визуализации отражает научную гипотезу допустимых высотных аэрозолей/вулканических газов, а не доказанную атмосферу.',
    facts: [
      'Piaulet-Ghorayeb et al. (2025, ApJ, JWST/NIRSpec-PRISM, 2 транзита) зафиксировали межвизитные звёздные наклоны 500–1000 ppm и плоский скорректированный спектр (±100–150 ppm).',
      'Прозрачные H₂-оболочки исключены (>3σ), как и безоблачные модели Земли, раннего Марса, Венеры и Титана (>95%), но высотные аэрозоли/облака НЕ исключены.',
      'В теоретическом моделировании Gialluca et al. (2026, PSJ) разрежённые вулканически поддерживаемые H₂O/CO₂-оболочки 0,05–2 bar совместимы со спектром (<3σ); это модельная гипотеза, а не обнаружение.',
    ],
    research: [
      'Piaulet-Ghorayeb et al. (2025, ApJ): строгие ограничения на безоблачные вторичные атмосферы в диапазоне 0,6–5,2 мкм.',
      'Gialluca et al. (2026, PSJ): фотохимико-климатическое моделирование разрежённых вулканических атмосфер для планет TRAPPIST-1.',
      'Agol et al. (2021, PSJ): радиус 0,788 (+0,011 / −0,010) R⊕, масса 0,388 ± 0,012 M⊕, e < 0,007.',
    ],
    specs: [
      { label: 'Физический радиус', value: '0,788 (+0,011 / −0,010) R⊕' },
      { label: 'Масса (Agol 2021)', value: '0,388 ± 0,012 M⊕' },
      { label: 'Орбитальный период', value: '4,049219 ± 0,000026 сут' },
      { label: 'Большая полуось / e', value: '0,02227 ± 0,00019 а.е. · e < 0,007' },
      { label: 'Наклонение (набл. / лок.)', value: '89,758° ± 0,13° (Δi ≈ +0,028°)' },
      { label: 'Модельная T_eq (A_B=0, f=1)', value: '≈ 286 K' },
      { label: 'Статус атмосферы (17.12.2026)', value: 'Не подтверждена; высотные аэрозоли / разрежённые газы допустимы' },
    ],
    temperatureSummary: 'Мод. T_eq ≈ 286 K',
    atmosphereSummary: 'Безоблачная не выявлена · аэрозоли допустимы',
    moonsSummary: 'Синхронный захват 1:1 (гипотеза)',
    color: '#A67F6E',
    atmosphereColor: '#D6A68D',
    atmosphereIntensity: 0.28,
    physicalRadius: {
      earthRadii: 0.788,
      uncertainty: '+0.011 / -0.010 R⊕',
      source: 'Agol et al. (2021)',
    },
    visualRadius: 1.55,
    collisionRadius: computeCollisionRadii(1.55, 1.32, 1.7, COLLISION_SAFETY_MARGIN_U),
    orbitRadius: 74,
    orbitEccentricity: 0.0053,
    orbitTiltDeg: 89.758 - I_REF_DEG,
    orbitNodeRad: 0,
    orbitPeriapsisRad: 0,
    orbitSpeedRadPerSec: TRAPPIST1_ORBIT_SIM_K / 4.049219,
    initialAngleRad: 3.1,
    visualAxialTiltDeg: 0,
    rotationModel: synchRotation(4.049219, 3.1, 0.0053),
    focusDistanceFactor: 4.7,
    hasClouds: true,
    cloudOpacity: 0.28,
    bumpScale: 0.038,
  },

  {
    id: 'trappist-1e',
    order: 4,
    isStar: false,
    name: 'TRAPPIST-1 e',
    latinName: 'TRAPPIST-1 e',
    bodyType: 'Каменистая планета в консервативной зоне обитаемости',
    shortDesc:
      'Ключевая цель экзопланетной астрономии (0,92 R⊕, период 6,10 сут). Первичные H₂-оболочки исключены, однако N₂-богатые вторичные атмосферы остаются допустимыми.',
    overview:
      'TRAPPIST-1 e (T_eq ≈ 250 K при A_B=0, f_redist=1) получает близкую к земной инсоляцию и обладает плотностью земного типа. Контрастная дневная впадина и ледовый терминатор в 3D-сцене являются художественной научной гипотезой: ни атмосфера, ни жидкий океан на 17.12.2026 не подтверждены.',
    facts: [
      'В программе JWST-TST DREAMS (4 транзита NIRSpec/PRISM: Espinoza et al., 2025; Glidden et al., 2025, ApJL) оболочки с ≥80% H₂ исключены (>3σ) даже с облаками, а CO₂-богатые модели слабо неблагоприятны.',
      'ВАЖНО: N₂-богатые вторичные атмосферы со следами CH₄/CO₂ остаются научно допустимым сценарием (плотная азотная атмосфера НЕ исключена), как и безатмосферная поверхность.',
      'Allen et al. (2026, AJ 171:105) по первым 3 визитам 1e/1b показали, что вспышки нарушают стабильность базовой линии. Программа JWST GO 9256 завершена в STScI, но её итоговый опубликованный научный вывод на 17.12.2026 отсутствует.',
    ],
    research: [
      'Espinoza et al. (2025) & Glidden et al. (2025, ApJL, сент. 2025): разделение первичных и вторичных сценариев на фоне сильного TLSE.',
      'Allen et al. (2026, AJ 171:105) и JWST GO 9256: метод одновременного прокси-калибрования через 1b; завершение наблюдений GO 9256 в архиве без опубликованного итогового результата.',
      'Gialluca et al. (2026, PSJ): теоретическое моделирование (не обнаружение) показывает совместимость разрежённых H₂O/CO₂-атмосфер 0,5–1 bar (<3σ).',
    ],
    specs: [
      { label: 'Физический радиус', value: '0,920 (+0,013 / −0,012) R⊕' },
      { label: 'Масса (Agol 2021)', value: '0,692 ± 0,022 M⊕' },
      { label: 'Орбитальный период', value: '6,101013 ± 0,000035 сут' },
      { label: 'Большая полуось / e', value: '0,02925 ± 0,00025 а.е. · e < 0,005' },
      { label: 'Наклонение (набл. / лок.)', value: '89,733° ± 0,10° (Δi ≈ +0,003°)' },
      { label: 'Модельная T_eq (A_B=0, f=1)', value: '≈ 250 K' },
      { label: 'Статус атмосферы (17.12.2026)', value: 'H₂ исключена; N₂-вторичные сценарии или голая кора допустимы' },
    ],
    temperatureSummary: 'Мод. T_eq ≈ 250 K',
    atmosphereSummary: 'N₂-вторичная допустима · не подтверждена',
    moonsSummary: 'Синхронный захват 1:1 (гипотеза)',
    color: '#6395B8',
    atmosphereColor: '#7DB8E8',
    atmosphereIntensity: 0.42,
    physicalRadius: {
      earthRadii: 0.92,
      uncertainty: '+0.013 / -0.012 R⊕',
      source: 'Agol et al. (2021)',
    },
    visualRadius: 1.8,
    collisionRadius: computeCollisionRadii(1.8, 1.32, 1.68, COLLISION_SAFETY_MARGIN_U),
    orbitRadius: 98,
    orbitEccentricity: 0.0051,
    orbitTiltDeg: 89.733 - I_REF_DEG,
    orbitNodeRad: 0,
    orbitPeriapsisRad: 0,
    orbitSpeedRadPerSec: TRAPPIST1_ORBIT_SIM_K / 6.101013,
    initialAngleRad: 4.55,
    visualAxialTiltDeg: 0,
    rotationModel: synchRotation(6.101013, 4.55, 0.0051),
    focusDistanceFactor: 4.6,
    hasClouds: true,
    cloudOpacity: 0.42,
    bumpScale: 0.032,
  },

  {
    id: 'trappist-1f',
    order: 5,
    isStar: false,
    name: 'TRAPPIST-1 f',
    latinName: 'TRAPPIST-1 f',
    bodyType: 'Крупная планета внешней зоны обитаемости (1,045 R⊕)',
    shortDesc:
      'Пятая планета системы (период 9,21 сут). 5 транзитов JWST/NIRISS SOSS (Lim et al., 2026) ограничивают H₂/He, но вывод по N₂-оболочкам и дымке зависит от модели и конвейера.',
    overview:
      'TRAPPIST-1 f (T_eq ≈ 219 K) может обладать значительной долей летучих льдов по плотности. Визуализация сочетает гляциальную базальтово-ледяную кору и разрежённую модельную дымку; наличие плотной атмосферы не подтверждено.',
    facts: [
      'Lim et al. (2026, AJ 172:200, JWST/NIRISS SOSS): во всех 5 визитах зафиксированы вспышки звезды (наклоны −365…+15 ppm/мкм), однако признаков TLSE в этих 5 транзитах не обнаружено (что не гарантирует отсутствие TLSE в будущем).',
      'Подмодель A (наименее затронутые вспышками визиты): H₂/He-атмосферы с P_surf > ~20 мбар ограничены (95% доверие).',
      'Подмодель B/C (Visits 1–5, конвейер SOSSISSE и 3+5): без дымки верхний предел ~1,62–3 мбар для H₂/He; при включении дымки таблица retrieval даёт верхнюю границу ~12,8 bar (модельно-зависимый предел, НЕ обнаружение), а для N₂-доминированных моделей надёжного ограничения P_surf не получено.',
    ],
    research: [
      'Lim et al. (2026, AJ 172:200, DOI: 10.3847/1538-3881/ae990a): результаты для высокомолекулярных атмосфер чувствительны к конвейеру редукции данных; N₂-богатые атмосферы НЕ исключены.',
      'Agol et al. (2021, PSJ): радиус 1,045 (+0,013 / −0,012) R⊕, масса 1,039 ± 0,031 M⊕, e < 0,004.',
    ],
    specs: [
      { label: 'Физический радиус', value: '1,045 (+0,013 / −0,012) R⊕' },
      { label: 'Масса (Agol 2021)', value: '1,039 ± 0,031 M⊕' },
      { label: 'Орбитальный период', value: '9,207540 ± 0,000032 сут' },
      { label: 'Большая полуось / e', value: '0,03849 ± 0,00033 а.е. · e < 0,004' },
      { label: 'Наклонение (набл. / лок.)', value: '89,716° ± 0,08° (Δi ≈ −0,014°)' },
      { label: 'Модельная T_eq (A_B=0, f=1)', value: '≈ 219 K' },
      { label: 'Статус атмосферы (Lim 2026)', value: 'H₂/He ограничена (~20 мбар, 95%); N₂ не исключена; дымка меняет предел' },
    ],
    temperatureSummary: 'Мод. T_eq ≈ 219 K',
    atmosphereSummary: 'H₂/He ограничена · N₂ не исключена',
    moonsSummary: 'Синхронный захват 1:1 (гипотеза)',
    color: '#7C94AE',
    atmosphereColor: '#8CA8C8',
    atmosphereIntensity: 0.3,
    physicalRadius: {
      earthRadii: 1.045,
      uncertainty: '+0.013 / -0.012 R⊕',
      source: 'Agol et al. (2021)',
    },
    visualRadius: 1.98,
    collisionRadius: computeCollisionRadii(1.98, 1.32, 1.68, COLLISION_SAFETY_MARGIN_U),
    orbitRadius: 126,
    orbitEccentricity: 0.0035,
    orbitTiltDeg: 89.716 - I_REF_DEG,
    orbitNodeRad: 0,
    orbitPeriapsisRad: 0,
    orbitSpeedRadPerSec: TRAPPIST1_ORBIT_SIM_K / 9.20754,
    initialAngleRad: 5.85,
    visualAxialTiltDeg: 0,
    rotationModel: synchRotation(9.20754, 5.85, 0.0035),
    focusDistanceFactor: 4.5,
    hasClouds: true,
    cloudOpacity: 0.3,
    bumpScale: 0.034,
  },

  {
    id: 'trappist-1g',
    order: 6,
    isStar: false,
    name: 'TRAPPIST-1 g',
    latinName: 'TRAPPIST-1 g',
    bodyType: 'Крупнейшая планета системы · ледово-силикатный мир',
    shortDesc:
      'Самая крупная планета в системе TRAPPIST-1 (1,129 R⊕, период 12,35 сут). Наблюдения JWST Program ID 2589 выполнены, однако итоговый атмосферный вывод не опубликован.',
    overview:
      'TRAPPIST-1 g расположена за основной инсоляционной границей жидкой воды на поверхности (T_eq ≈ 197 K) и, вероятно, богата водно-силикатными или ледовыми фазами. В 3D-сцене представлена как художественная гипотеза холодной крио-коры с толиновыми разломами без вымышленных плотных облаков.',
    facts: [
      'В STScI программа JWST Program ID 2589 (Cycle 1, PI O. Lim, NIRSpec/BOTS, 0,6–5,3 мкм) имеет статус завершённой (Completed) с выполненными транзитными визитами.',
      'На 17 декабря 2026 года завершённого рецензируемого атмосферного ограничения для TRAPPIST-1 g не опубликовано — статус атмосферы честно указан как «не определён».',
      'Крупнейший радиус в системе (1,129 R⊕) и масса 1,321 ± 0,038 M⊕ при самом малом эксцентриситете (e ≈ 0,0024, < 0,004).',
    ],
    research: [
      'JWST Program ID 2589 (Cycle 1, NIRSpec/BOTS): наблюдения завершены в архиве STScI, научный вывод по составу атмосферы на 17.12.2026 отсутствует.',
      'Agol et al. (2021, PSJ): радиус 1,129 (+0,015 / −0,013) R⊕, масса 1,321 ± 0,038 M⊕, орбитальный период 12,352446 сут.',
    ],
    specs: [
      { label: 'Физический радиус', value: '1,129 (+0,015 / −0,013) R⊕' },
      { label: 'Масса (Agol 2021)', value: '1,321 ± 0,038 M⊕' },
      { label: 'Орбитальный период', value: '12,352446 ± 0,000054 сут' },
      { label: 'Большая полуось / e', value: '0,04683 ± 0,00040 а.е. · e < 0,004' },
      { label: 'Наклонение (набл. / лок.)', value: '89,714° ± 0,06° (Δi ≈ −0,016°)' },
      { label: 'Модельная T_eq (A_B=0, f=1)', value: '≈ 197 K' },
      { label: 'Статус атмосферы (17.12.2026)', value: 'Не определён (визиты ID 2589 завершены; публикации нет)' },
    ],
    temperatureSummary: 'Мод. T_eq ≈ 197 K',
    atmosphereSummary: 'Не определена (ID 2589 без публикации)',
    moonsSummary: 'Синхронный захват 1:1 (гипотеза)',
    color: '#6C809E',
    atmosphereColor: undefined,
    physicalRadius: {
      earthRadii: 1.129,
      uncertainty: '+0.015 / -0.013 R⊕',
      source: 'Agol et al. (2021)',
    },
    visualRadius: 2.15,
    collisionRadius: computeCollisionRadii(2.15, 1.32, 1.68, COLLISION_SAFETY_MARGIN_U),
    orbitRadius: 158,
    orbitEccentricity: 0.0024,
    orbitTiltDeg: 89.714 - I_REF_DEG,
    orbitNodeRad: 0,
    orbitPeriapsisRad: 0,
    orbitSpeedRadPerSec: TRAPPIST1_ORBIT_SIM_K / 12.352446,
    initialAngleRad: 1.15,
    visualAxialTiltDeg: 0,
    rotationModel: synchRotation(12.352446, 1.15, 0.0024),
    focusDistanceFactor: 4.5,
    bumpScale: 0.036,
  },

  {
    id: 'trappist-1h',
    order: 7,
    isStar: false,
    name: 'TRAPPIST-1 h',
    latinName: 'TRAPPIST-1 h',
    bodyType: 'Внешний холодный мир (0,755 R⊕)',
    shortDesc:
      'Самая удалённая и наименее массивная планета системы (0,326 M⊕, период 18,77 сут). Прозрачные оболочки с низкой молекулярной массой ограничены, но титаноподобные сценарии допустимы.',
    overview:
      'TRAPPIST-1 h (T_eq ≈ 169 K) замыкает резонансную цепь системы. Наблюдения JWST/NIRSpec-PRISM (Peacock et al., 2026) зафиксировали предпочтение плоского спектра и сильную вспышку во втором визите; титаноподобная N₂/CH₄-оболочка или ледяная поверхность без плотной атмосферы остаются возможными.',
    facts: [
      'Peacock et al. (2026, AJ, 26 нояб. 2026, 2 транзита NIRSpec-PRISM с интервалом 150 сут): прозрачные лёгкие атмосферы ограничены вплоть до ~1000× солнечной металличности, но N₂/CH₄-богатые титаноподобные сценарии НЕ исключены.',
      'Во 2-м визите Peacock et al. (2026) наблюдали яркую звёздную вспышку и одновременный транзит 1b; поправка от 1b практически не изменила пределы для 1h (и сама по себе не доказывает состав 1b).',
      'Примечание о радиусе: в сводных таблицах Agol et al. (2021) встречаются значения 0,755 ± 0,014 R⊕ и 0,775 ± 0,014 R⊕.',
    ],
    research: [
      'Peacock et al. (2026, AJ, 26.11.2026, DOI: 10.3847/1538-3881/aeb943): совместное исследование 1h и активности звезды TRAPPIST-1 на JWST/NIRSpec-PRISM.',
      'Agol et al. (2021, PSJ): масса 0,326 ± 0,020 M⊕, радиус 0,755 ± 0,014 R⊕ (альтернативная табличная сводка 0,775 ± 0,014 R⊕), e < 0,008.',
    ],
    specs: [
      { label: 'Физический радиус', value: '0,755 ± 0,014 R⊕ (в табл. также 0,775)' },
      { label: 'Масса (Agol 2021)', value: '0,326 ± 0,020 M⊕' },
      { label: 'Орбитальный период', value: '18,767953 ± 0,000080 сут' },
      { label: 'Большая полуось / e', value: '0,06189 ± 0,00053 а.е. · e < 0,008' },
      { label: 'Наклонение (набл. / лок.)', value: '89,803° ± 0,05° (Δi ≈ +0,073°)' },
      { label: 'Модельная T_eq (A_B=0, f=1)', value: '≈ 169 K' },
      { label: 'Статус атмосферы (Peacock 2026)', value: 'Низкая ММ ограничена (~1000× мет.); N₂/CH₄ допустимы' },
    ],
    temperatureSummary: 'Мод. T_eq ≈ 169 K',
    atmosphereSummary: 'Лёгкая ограничена · N₂/CH₄ допустимы',
    moonsSummary: 'Синхронный захват 1:1 (гипотеза)',
    color: '#A9BDD3',
    atmosphereColor: undefined,
    physicalRadius: {
      earthRadii: 0.755,
      uncertainty: '± 0.014 R⊕ (вариант 0.775 R⊕ в сводке Agol 2021)',
      source: 'Agol et al. (2021)',
    },
    visualRadius: 1.5,
    collisionRadius: computeCollisionRadii(1.5, 1.32, 1.7, COLLISION_SAFETY_MARGIN_U),
    orbitRadius: 204,
    orbitEccentricity: 0.0058,
    orbitTiltDeg: 89.803 - I_REF_DEG,
    orbitNodeRad: 0,
    orbitPeriapsisRad: 0,
    orbitSpeedRadPerSec: TRAPPIST1_ORBIT_SIM_K / 18.767953,
    initialAngleRad: 2.75,
    visualAxialTiltDeg: 0,
    rotationModel: synchRotation(18.767953, 2.75, 0.0058),
    focusDistanceFactor: 4.8,
    bumpScale: 0.036,
  },
];

export const TRAPPIST_1_SYSTEM_CONFIG: StarSystemConfig = {
  id: 'trappist-1',
  name: 'TRAPPIST-1',
  latinName: 'TRAPPIST-1',
  subtitle: 'Ультрахолодный красный карлик M8V · 7 землеподобных планет (40,66 св. года)',
  primaryStarId: 'trappist-1a',
  minimapTitle: 'Резонансная система',
  starVisual: {
    spectralClass: 'M8V',
    effectiveTempK: 2566,
    surfaceTint: '#FFFFFF',
    innerCoronaColor: '#FF6A3D',
    innerCoronaIntensity: 0.92,
    outerCoronaColor: '#D6381C',
    outerCoronaIntensity: 0.42,
    pointLightColor: 0xff7f52,
    pointLightIntensity: 3.7,
    hemiSkyColor: 0x3f517d,
    hemiGroundColor: 0x090b17,
    hemiIntensity: 0.34,
    envIntensity: 0.24,
  },
  boundaryConfig: {
    label: 'Внешняя граница сектора TRAPPIST-1 (340 u)',
    warningRadius: 270,
    returnStartRadius: 315,
    maxRadius: 340,
    visualShellRadius: 348,
    starDomeRadius: 1400,
    coolColor: [0.34, 0.62, 0.88],
    warmColor: [0.92, 0.42, 0.24],
  },
  // Пояс Койпера в TRAPPIST-1 строго отсутствует
  beltConfig: undefined,
  cameraDefaults: {
    fovDeg: 55,
    near: 0.25,
    far: 2400,
    minPitchRad: -1.48,
    maxPitchRad: 1.48,
    startPosition: [0, 48, 162] as const,
    startTarget: [0, 0, 0] as const,
  },
  speedPresets: SPEED_PRESETS,
  bodies: TRAPPIST1_BODIES,
  priorityWarmupOrder: [
    'trappist-1a',
    'trappist-1e',
    'trappist-1b',
    'trappist-1d',
    'trappist-1c',
    'trappist-1f',
    'trappist-1g',
    'trappist-1h',
  ],
  textureVariant: 'trappist-m8v',
};

export function getTrappist1OrbitReferenceRatioSummary(): string {
  return '24 : 15 : 9 : 6 : 4 : 3 : 2 (средние орбитальные движения n_i = 2π / P_i)';
}

export function getTrappist1PlanetByOrder(order: number): ExpeditionBodySpec | undefined {
  return TRAPPIST1_BODIES.find((b) => b.order === order);
}

// Используем THREE в модуле для явной валидации углов, чтобы сохранить единый векторный стандарт
export const TRAPPIST1_REF_INCLINATION_RAD = THREE.MathUtils.degToRad(I_REF_DEG);
