import { useEffect, useRef } from 'react';

interface HeroStar {
  x: number;
  y: number;
  size: number;
  alpha: number;
  tint: string;
  appearAt: number;
}

export interface BlackHoleHeroSceneProps {
  replayNonce?: number;
  forceCompleteNonce?: number;
  onEmergenceComplete?: () => void;
}

const EMERGENCE_DURATION = 5.6;

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / Math.max(edge1 - edge0, 0.0001));
  return t * t * (3 - 2 * t);
}

const HERO_STARS: HeroStar[] = Array.from({ length: 144 }, (_, i) => {
  const sx = ((i * 97 + 19) % 1000) / 1000;
  const sy = ((i * 151 + 43) % 1000) / 1000;
  return {
    x: sx,
    y: sy,
    size: i % 7 === 0 ? 1.85 : 1.0 + (i % 3) * 0.32,
    alpha: 0.25 + ((i * 29) % 65) / 100,
    tint: i % 9 === 0 ? '#65C7FF' : i % 13 === 0 ? '#55E6D0' : i % 17 === 0 ? '#F5C76A' : '#F1F5FC',
    appearAt: 0.04 + ((i * 17) % 100) * 0.0018,
  };
});

export function BlackHoleHeroScene({
  replayNonce = 0,
  forceCompleteNonce = 0,
  onEmergenceComplete,
}: BlackHoleHeroSceneProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onEmergenceCompleteRef = useRef(onEmergenceComplete);
  onEmergenceCompleteRef.current = onEmergenceComplete;

  // Императивные контроллеры для повтора или досрочного завершения последовательности
  const replayTriggerRef = useRef<(() => void) | null>(null);
  const completeTriggerRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (replayNonce > 0) {
      replayTriggerRef.current?.();
    }
  }, [replayNonce]);

  useEffect(() => {
    if (forceCompleteNonce > 0) {
      completeTriggerRef.current?.();
    }
  }, [forceCompleteNonce]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let prefersReduced = reducedMotionQuery.matches;
    let inViewport = false;
    let hasStarted = prefersReduced;
    let emergenceElapsed = prefersReduced ? EMERGENCE_DURATION : 0;
    let completionNotified = prefersReduced;

    if (prefersReduced) {
      onEmergenceCompleteRef.current?.();
    }

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(Math.round(rect.width * dpr), 1);
      canvas.height = Math.max(Math.round(rect.height * dpr), 1);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);

    let rafId = 0;
    let lastTime = performance.now();
    let phase = 0;

    const drawFrame = (now: number) => {
      const rawDt = Math.max(0, (now - lastTime) / 1000);
      const dt = Math.min(rawDt, 0.05);
      const emergenceDt = Math.min(rawDt, 0.5);
      lastTime = now;

      const animateActive = !prefersReduced && inViewport && !document.hidden;
      if (animateActive) {
        phase += dt * 0.48;
        if (hasStarted && emergenceElapsed < EMERGENCE_DURATION) {
          emergenceElapsed = Math.min(EMERGENCE_DURATION, emergenceElapsed + emergenceDt);
        }
      }

      if (hasStarted && emergenceElapsed >= EMERGENCE_DURATION && !completionNotified) {
        completionNotified = true;
        onEmergenceCompleteRef.current?.();
      }

      // Нормализованный прогресс 11-этапного кинематографического появления [0..1]
      const u = prefersReduced ? 1 : clamp01(emergenceElapsed / EMERGENCE_DURATION);

      // Шаги 1..11 плавного появления:
      // 1) 0.00..0.06 — глубокая космическая темнота
      // 2) 0.04..0.24 — поочерёдное проявление звёзд
      // 3) 0.14..0.35 — слабое далёкое голубоватое свечение
      // 4) 0.24..0.44 — формирование тёмной центральной тени
      // 5) 0.32..0.55 — искривление окружающего пространства
      // 6) 0.42..0.64 — закручивание основы аккреционного диска
      // 7) 0.54..0.75 — вспышка бело-золотого внутреннего края
      // 8) 0.64..0.85 — золотисто-янтарная глубина средних слоёв
      // 9) 0.72..0.92 — голубые и бирюзовые внешние края STELLARIS
      // 10) 0.80..0.95 — чёткое тонкое кольцо фотонной сферы
      // 11) 0.86..1.00 — полная яркость, линзированные дуги и объёмная глубина
      const pCosmosBg = smoothstep(0.0, 0.22, u);
      const pDistantGlow = smoothstep(0.14, 0.36, u);
      const pShadowCore = smoothstep(0.24, 0.44, u);
      const pSpaceWarp = smoothstep(0.32, 0.56, u);
      const pDiskForm = smoothstep(0.42, 0.65, u);
      const pInnerGold = smoothstep(0.54, 0.76, u);
      const pMidDepth = smoothstep(0.64, 0.86, u);
      const pOuterCool = smoothstep(0.72, 0.92, u);
      const pPhotonRing = smoothstep(0.8, 0.95, u);
      const pFinalDepth = smoothstep(0.86, 1.0, u);

      const w = canvas.clientWidth || container.clientWidth || 800;
      const h = canvas.clientHeight || container.clientHeight || 520;
      const cx = w * 0.5;
      const cy = h * 0.5;
      const minDim = Math.min(w, h);
      const bhRadius = Math.max(46, Math.min(minDim * 0.16, 94));

      // Шаг 1: Почти абсолютная космическая тьма, мягко переходящая в глубокий фон #050812
      ctx.fillStyle = pCosmosBg > 0.05 ? '#050812' : '#020409';
      ctx.fillRect(0, 0, w, h);

      // Шаг 3: Едва заметное далёкое голубоватое свечение глубины космоса
      if (pDistantGlow > 0.005) {
        const distantNebula = ctx.createRadialGradient(cx, cy, bhRadius * 0.4, cx, cy, bhRadius * 4.5);
        distantNebula.addColorStop(0, `rgba(101, 199, 255, ${(0.11 * pDistantGlow).toFixed(3)})`);
        distantNebula.addColorStop(0.45, `rgba(85, 230, 208, ${(0.06 * pDistantGlow).toFixed(3)})`);
        distantNebula.addColorStop(1, 'rgba(5, 8, 18, 0)');
        ctx.fillStyle = distantNebula;
        ctx.beginPath();
        ctx.arc(cx, cy, bhRadius * 4.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Шаги 2 и 5: Плавное появление звёзд и их постепенное гравитационное смещение
      const lensR = bhRadius * 2.55;
      for (let i = 0; i < HERO_STARS.length; i += 1) {
        const s = HERO_STARS[i];
        const starVis = smoothstep(s.appearAt, s.appearAt + 0.09, u);
        if (starVis <= 0.005) continue;

        let x = s.x * w;
        let y = s.y * h;
        const dx = x - cx;
        const dy = y - cy;
        const dist = Math.hypot(dx, dy);

        // Теневое перекрытие усиливается по мере формирования центральной тени (Шаг 4)
        const shadowCut = bhRadius * (0.2 + 0.68 * pShadowCore);
        if (dist > shadowCut) {
          const deflection = (lensR * lensR) / (dist * dist + lensR * lensR * 0.45);
          const push = deflection * bhRadius * 0.58 * pSpaceWarp;
          const inv = 1 / Math.max(dist, 1);
          x += dx * inv * push;
          y += dy * inv * push;

          const edgeDim = dist < bhRadius * 1.05 ? 1 - pShadowCore * 0.85 : 1;
          ctx.globalAlpha = s.alpha * starVis * edgeDim * (dist < lensR ? 0.95 : 0.82);
          ctx.fillStyle = s.tint;
          ctx.beginPath();
          ctx.arc(x, y, s.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;

      // Шаг 11: Объёмный внешний ореол полной сцены
      if (pDiskForm > 0.01) {
        const haloPower = 0.25 * pDiskForm + 0.35 * pMidDepth + 0.4 * pFinalDepth;
        const outerHalo = ctx.createRadialGradient(cx, cy, bhRadius * 0.88, cx, cy, bhRadius * 4.0);
        outerHalo.addColorStop(0, `rgba(245, 199, 106, ${(0.24 * haloPower).toFixed(3)})`);
        outerHalo.addColorStop(0.32, `rgba(224, 132, 58, ${(0.14 * haloPower).toFixed(3)})`);
        outerHalo.addColorStop(0.62, `rgba(101, 199, 255, ${(0.11 * pOuterCool).toFixed(3)})`);
        outerHalo.addColorStop(0.84, `rgba(85, 230, 208, ${(0.055 * pOuterCool).toFixed(3)})`);
        outerHalo.addColorStop(1, 'rgba(5, 8, 18, 0)');
        ctx.fillStyle = outerHalo;
        ctx.beginPath();
        ctx.arc(cx, cy, bhRadius * 4.0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Основная система чёрной дыры
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.14);

      // Линзированные дуги дальнего края диска (формируются в шагах 5–11)
      const arcIntensity = 0.35 * pSpaceWarp + 0.65 * pFinalDepth;
      if (arcIntensity > 0.01) {
        const drawLensedHaloArc = (yScale: number) => {
          ctx.save();
          ctx.scale(1, yScale);
          const arcGrad = ctx.createRadialGradient(0, 0, bhRadius * 0.96, 0, 0, bhRadius * 1.94);
          arcGrad.addColorStop(0, `rgba(255, 245, 214, ${(0.42 * arcIntensity).toFixed(3)})`);
          arcGrad.addColorStop(0.28, `rgba(245, 199, 106, ${(0.28 * pMidDepth * arcIntensity).toFixed(3)})`);
          arcGrad.addColorStop(0.65, `rgba(101, 199, 255, ${(0.14 * pOuterCool * arcIntensity).toFixed(3)})`);
          arcGrad.addColorStop(1, 'rgba(5, 8, 18, 0)');
          ctx.fillStyle = arcGrad;
          ctx.beginPath();
          ctx.arc(0, 0, bhRadius * 1.94, Math.PI, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        };

        drawLensedHaloArc(0.86);
        drawLensedHaloArc(-0.76);
      }

      // Задняя часть объёмного аккреционного диска (Шаги 6..11)
      if (pDiskForm > 0.01) {
        for (let layer = 0; layer < 4; layer += 1) {
          const innerR = bhRadius * (1.22 + layer * 0.34);
          const outerR = innerR + bhRadius * 0.72;
          const tiltY = 0.25 + layer * 0.015;
          ctx.save();
          ctx.scale(1, tiltY);
          const grad = ctx.createRadialGradient(0, 0, innerR, 0, 0, outerR);
          if (layer === 0) {
            const a0 = 0.28 * pDiskForm + 0.64 * pInnerGold;
            grad.addColorStop(0, `rgba(255, 247, 224, ${a0.toFixed(3)})`);
            grad.addColorStop(0.55, `rgba(245, 199, 106, ${(0.62 * pMidDepth).toFixed(3)})`);
            grad.addColorStop(1, 'rgba(218, 118, 48, 0)');
          } else if (layer === 1) {
            const a1 = 0.22 * pDiskForm + 0.38 * pMidDepth;
            grad.addColorStop(0, `rgba(245, 199, 106, ${a1.toFixed(3)})`);
            grad.addColorStop(0.6, `rgba(220, 118, 52, ${(0.28 * pMidDepth).toFixed(3)})`);
            grad.addColorStop(1, 'rgba(101, 199, 255, 0)');
          } else {
            const aCool = 0.24 * pOuterCool;
            grad.addColorStop(0, `rgba(101, 199, 255, ${aCool.toFixed(3)})`);
            grad.addColorStop(0.55, `rgba(85, 230, 208, ${(0.14 * pOuterCool).toFixed(3)})`);
            grad.addColorStop(1, 'rgba(5, 8, 18, 0)');
          }
          ctx.strokeStyle = grad;
          ctx.lineWidth = bhRadius * (0.42 - layer * 0.05);
          ctx.beginPath();
          ctx.arc(0, 0, (innerR + outerR) * 0.5, Math.PI, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Шаг 4: Тёмная центральная тень чёрной дыры
      if (pShadowCore > 0.01) {
        const shadowScale = 0.45 + 0.57 * pShadowCore;
        ctx.fillStyle = `rgba(2, 4, 10, ${(0.98 * pShadowCore).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(0, 0, bhRadius * shadowScale, 0, Math.PI * 2);
        ctx.fill();
      }

      // Шаг 10: Чёткое тонкое кольцо фотонной сферы
      if (pPhotonRing > 0.01) {
        ctx.strokeStyle = `rgba(255, 243, 210, ${(0.82 * pPhotonRing).toFixed(3)})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, bhRadius * 1.05, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(101, 199, 255, ${(0.28 * pPhotonRing * (0.4 + 0.6 * pFinalDepth)).toFixed(3)})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, bhRadius * 1.09, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Передняя часть многослойного аккреционного диска + волокна вращающейся плазмы (Шаги 6..11)
      if (pDiskForm > 0.01) {
        for (let layer = 0; layer < 4; layer += 1) {
          const innerR = bhRadius * (1.22 + layer * 0.34);
          const outerR = innerR + bhRadius * 0.74;
          const tiltY = 0.25 + layer * 0.015;
          ctx.save();
          ctx.scale(1, tiltY);

          const grad = ctx.createRadialGradient(0, 0, innerR, 0, 0, outerR);
          if (layer === 0) {
            const a0 = 0.3 * pDiskForm + 0.65 * pInnerGold;
            grad.addColorStop(0, `rgba(255, 249, 232, ${a0.toFixed(3)})`);
            grad.addColorStop(0.55, `rgba(245, 199, 106, ${(0.72 * pMidDepth).toFixed(3)})`);
            grad.addColorStop(1, 'rgba(220, 122, 54, 0)');
          } else if (layer === 1) {
            const a1 = 0.22 * pDiskForm + 0.45 * pMidDepth;
            grad.addColorStop(0, `rgba(245, 199, 106, ${a1.toFixed(3)})`);
            grad.addColorStop(0.55, `rgba(226, 128, 56, ${(0.36 * pMidDepth).toFixed(3)})`);
            grad.addColorStop(1, 'rgba(101, 199, 255, 0)');
          } else {
            const aCool = 0.28 * pOuterCool;
            grad.addColorStop(0, `rgba(101, 199, 255, ${aCool.toFixed(3)})`);
            grad.addColorStop(0.55, `rgba(85, 230, 208, ${(0.16 * pOuterCool).toFixed(3)})`);
            grad.addColorStop(1, 'rgba(5, 8, 18, 0)');
          }

          ctx.strokeStyle = grad;
          ctx.lineWidth = bhRadius * (0.44 - layer * 0.05);
          ctx.beginPath();
          ctx.arc(0, 0, (innerR + outerR) * 0.5, 0, Math.PI);
          ctx.stroke();

          // Плавное кеплеровское движение волокон вдоль орбит
          const wispFade = layer < 2 ? pInnerGold : pOuterCool;
          if (wispFade > 0.02) {
            const arcCount = 5;
            for (let a = 0; a < arcCount; a += 1) {
              const speed = (1.35 - layer * 0.24) * (a % 2 === 0 ? 1 : 0.85);
              const startAng = (phase * speed + a * 1.25 + layer * 0.9) % (Math.PI * 2);
              if (startAng >= 0 && startAng <= Math.PI) {
                const radiusMid = (innerR + outerR) * 0.5;
                ctx.strokeStyle =
                  layer < 2
                    ? `rgba(255, 244, 214, ${(0.34 * wispFade).toFixed(3)})`
                    : `rgba(85, 230, 208, ${(0.24 * wispFade).toFixed(3)})`;
                ctx.lineWidth = Math.max(1.5, bhRadius * 0.045);
                ctx.beginPath();
                ctx.arc(0, 0, radiusMid, startAng, Math.min(Math.PI, startAng + 0.42));
                ctx.stroke();
              }
            }
          }

          ctx.restore();
        }
      }

      ctx.restore();

      if (!prefersReduced && inViewport && !document.hidden) {
        rafId = window.requestAnimationFrame(drawFrame);
      } else {
        rafId = 0;
      }
    };

    const scheduleFrame = () => {
      window.cancelAnimationFrame(rafId);
      lastTime = performance.now();
      rafId = window.requestAnimationFrame(drawFrame);
    };

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        if (entries[0]) {
          inViewport = entries[0].isIntersecting;
          if (inViewport) {
            if (!hasStarted) {
              hasStarted = true;
              emergenceElapsed = prefersReduced ? EMERGENCE_DURATION : 0;
            }
            scheduleFrame();
          }
        }
      },
      { threshold: 0.08 }
    );
    intersectionObserver.observe(container);

    replayTriggerRef.current = () => {
      hasStarted = true;
      emergenceElapsed = prefersReduced ? EMERGENCE_DURATION : 0;
      completionNotified = prefersReduced;
      if (prefersReduced) {
        onEmergenceCompleteRef.current?.();
      }
      scheduleFrame();
    };

    completeTriggerRef.current = () => {
      hasStarted = true;
      emergenceElapsed = EMERGENCE_DURATION;
      if (!completionNotified) {
        completionNotified = true;
        onEmergenceCompleteRef.current?.();
      }
      scheduleFrame();
    };

    const onReducedMotionChange = (e: MediaQueryListEvent) => {
      prefersReduced = e.matches;
      if (prefersReduced) {
        hasStarted = true;
        emergenceElapsed = EMERGENCE_DURATION;
        if (!completionNotified) {
          completionNotified = true;
          onEmergenceCompleteRef.current?.();
        }
      }
      scheduleFrame();
    };

    const onVisibility = () => {
      if (!document.hidden && inViewport) {
        scheduleFrame();
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    reducedMotionQuery.addEventListener('change', onReducedMotionChange);
    scheduleFrame();

    return () => {
      replayTriggerRef.current = null;
      completeTriggerRef.current = null;
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      reducedMotionQuery.removeEventListener('change', onReducedMotionChange);
    };
  }, []);

  return (
    <div ref={containerRef} className="relative h-full w-full overflow-hidden">
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="block h-full w-full"
      />
    </div>
  );
}
