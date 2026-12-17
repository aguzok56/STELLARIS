import { useEffect, useRef, useState } from 'react';

interface MeteorCursorProps {
  enabled: boolean;
}

const INTERACTIVE_SELECTOR =
  'button, a, [role="button"], [role="tab"], input, select, textarea, summary, .spotlight-card';

const ROOT_ACTIVE_CLASS = 'meteor-cursor-active';
const IMPACT_DURATION_MS = 430;
const MAX_ACTIVE_IMPACTS = 6;

interface ParticlePreset {
  angleDeg: number;
  distancePx: number;
  sizePx: number;
  color: string;
}

const IMPACT_PARTICLES: ParticlePreset[] = [
  { angleDeg: 18, distancePx: 25, sizePx: 3.5, color: '#F5C76A' },
  { angleDeg: 74, distancePx: 20, sizePx: 2.8, color: '#65C7FF' },
  { angleDeg: 138, distancePx: 28, sizePx: 3.2, color: '#55E6D0' },
  { angleDeg: 196, distancePx: 22, sizePx: 2.6, color: '#65C7FF' },
  { angleDeg: 258, distancePx: 29, sizePx: 3.4, color: '#55E6D0' },
  { angleDeg: 316, distancePx: 23, sizePx: 3.0, color: '#F5C76A' },
];

function checkEnvironmentSupport(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  const hasFinePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const reducesMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  return hasFinePointer && !reducesMotion;
}

export function MeteorCursor({ enabled }: MeteorCursorProps) {
  const moverRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const tailRef = useRef<HTMLDivElement>(null);
  const impactsRef = useRef<HTMLDivElement>(null);
  const [supported, setSupported] = useState<boolean>(checkEnvironmentSupport);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;

    const pointerQuery = window.matchMedia('(hover: hover) and (pointer: fine)');
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

    const syncSupport = () => {
      setSupported(pointerQuery.matches && !motionQuery.matches);
    };

    syncSupport();
    pointerQuery.addEventListener('change', syncSupport);
    motionQuery.addEventListener('change', syncSupport);

    return () => {
      pointerQuery.removeEventListener('change', syncSupport);
      motionQuery.removeEventListener('change', syncSupport);
    };
  }, []);

  useEffect(() => {
    if (!enabled || !supported) {
      document.documentElement.classList.remove(ROOT_ACTIVE_CLASS);
      return;
    }

    const mover = moverRef.current;
    const body = bodyRef.current;
    const tail = tailRef.current;
    const impactsContainer = impactsRef.current;
    if (!mover || !body || !tail || !impactsContainer) return;

    let rafId: number | null = null;
    let hasPosition = false;
    let isInteractive = false;
    let lastTime = performance.now();

    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;
    let tailIntensity = 0;
    let lastSpeed = 0;
    // Нейтральный начальный угол до первого векторного движения (летит по диагонали вниз-вправо, хвост вверх-влево)
    let angle = Math.PI / 4;

    const activeTimeouts = new Set<number>();

    const setInteractiveState = (next: boolean) => {
      if (isInteractive === next) return;
      isInteractive = next;
      mover.dataset.interactive = next ? 'true' : 'false';
    };

    const stopLoop = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const clearAllImpacts = () => {
      activeTimeouts.forEach((timerId) => {
        window.clearTimeout(timerId);
      });
      activeTimeouts.clear();
      impactsContainer.replaceChildren();
    };

    const resetAndHide = () => {
      stopLoop();
      clearAllImpacts();
      hasPosition = false;
      tailIntensity = 0;
      lastSpeed = 0;
      mover.style.opacity = '0';
      tail.style.opacity = '0';
      tail.style.transform = 'scaleX(0.2)';
      setInteractiveState(false);
      document.documentElement.classList.remove(ROOT_ACTIVE_CLASS);
    };

    const renderMeteor = (x: number, y: number, rot: number, tailVal: number) => {
      mover.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
      body.style.transform = `rotate(${rot.toFixed(3)}rad)`;

      const tailScaleX = 0.22 + tailVal * 1.18;
      const tailOpacity = Math.min(tailVal * 1.15, 0.95);
      tail.style.transform = `scaleX(${tailScaleX.toFixed(3)})`;
      tail.style.opacity = tailOpacity.toFixed(3);
    };

    const tick = (now: number) => {
      const dt = Math.min(Math.max((now - lastTime) / 1000, 0.001), 0.05);
      lastTime = now;

      // Плавное физическое следование с независимым от частоты кадров шагом
      const followFactor = 1 - Math.exp(-22 * dt);
      const nextX = currentX + (targetX - currentX) * followFactor;
      const nextY = currentY + (targetY - currentY) * followFactor;

      const dx = nextX - currentX;
      const dy = nextY - currentY;
      const frameDist = Math.hypot(dx, dy);

      currentX = nextX;
      currentY = nextY;

      if (frameDist > 0.2) {
        angle = Math.atan2(dy, dx);
      }

      const speed = frameDist / dt;
      lastSpeed = speed;
      const targetTail = Math.min(speed / 1250, 1);
      const tailSmoothing = 1 - Math.exp((targetTail > tailIntensity ? -18 : -9) * dt);
      tailIntensity += (targetTail - tailIntensity) * tailSmoothing;

      const remainingDist = Math.hypot(targetX - currentX, targetY - currentY);

      if (remainingDist < 0.08 && tailIntensity < 0.01) {
        currentX = targetX;
        currentY = targetY;
        tailIntensity = 0;
        lastSpeed = 0;
        // Сохраняем последний угол полёта и полностью гасим хвост
        renderMeteor(currentX, currentY, angle, 0);
        rafId = null;
        return;
      }

      renderMeteor(currentX, currentY, angle, tailIntensity);
      rafId = window.requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (rafId !== null) return;
      lastTime = performance.now();
      rafId = window.requestAnimationFrame(tick);
    };

    const spawnImpact = (x: number, y: number) => {
      while (impactsContainer.childElementCount >= MAX_ACTIVE_IMPACTS) {
        impactsContainer.firstElementChild?.remove();
      }

      const isBoosted = isInteractive || lastSpeed > 320;
      const waveDiameter = isBoosted ? 54 : 44;
      const rotationOffset = Math.random() * 32 - 16;

      const impactEl = document.createElement('div');
      impactEl.className = 'meteor-impact';
      impactEl.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      impactEl.style.setProperty('--impact-size', `${waveDiameter}px`);

      const flashEl = document.createElement('span');
      flashEl.className = 'meteor-impact__flash';

      const waveEl = document.createElement('span');
      waveEl.className = 'meteor-impact__wave';

      impactEl.append(flashEl, waveEl);

      IMPACT_PARTICLES.forEach((preset, idx) => {
        const sparkEl = document.createElement('span');
        sparkEl.className = 'meteor-impact__spark';
        const rad = ((preset.angleDeg + rotationOffset) * Math.PI) / 180;
        const distJitter = preset.distancePx + (idx % 2 === 0 ? 3 : -2);
        const tx = Math.cos(rad) * distJitter;
        const ty = Math.sin(rad) * distJitter;

        sparkEl.style.width = `${preset.sizePx}px`;
        sparkEl.style.height = `${preset.sizePx}px`;
        sparkEl.style.backgroundColor = preset.color;
        sparkEl.style.boxShadow = `0 0 6px ${preset.color}`;
        sparkEl.style.setProperty('--spark-x', `${tx.toFixed(1)}px`);
        sparkEl.style.setProperty('--spark-y', `${ty.toFixed(1)}px`);
        impactEl.appendChild(sparkEl);
      });

      impactsContainer.appendChild(impactEl);

      const timerId = window.setTimeout(() => {
        activeTimeouts.delete(timerId);
        impactEl.remove();
      }, IMPACT_DURATION_MS);

      activeTimeouts.add(timerId);
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') {
        resetAndHide();
        return;
      }

      targetX = e.clientX;
      targetY = e.clientY;

      if (!hasPosition) {
        hasPosition = true;
        currentX = targetX;
        currentY = targetY;
        tailIntensity = 0;
        document.documentElement.classList.add(ROOT_ACTIVE_CLASS);
        renderMeteor(currentX, currentY, angle, 0);
        mover.style.opacity = '1';
      } else {
        document.documentElement.classList.add(ROOT_ACTIVE_CLASS);
        mover.style.opacity = '1';
        startLoop();
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || e.button !== 0 || !hasPosition) return;
      spawnImpact(e.clientX, e.clientY);
    };

    const handlePointerOver = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const target = e.target as Element | null;
      const interactive = Boolean(target?.closest(INTERACTIVE_SELECTOR));
      setInteractiveState(interactive);
    };

    const handlePointerOut = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      if (!e.relatedTarget) {
        resetAndHide();
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        resetAndHide();
      }
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    document.addEventListener('pointerover', handlePointerOver, { passive: true });
    document.addEventListener('pointerout', handlePointerOut, { passive: true });
    document.documentElement.addEventListener('mouseleave', resetAndHide);
    window.addEventListener('blur', resetAndHide);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      resetAndHide();
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('pointerover', handlePointerOver);
      document.removeEventListener('pointerout', handlePointerOut);
      document.documentElement.removeEventListener('mouseleave', resetAndHide);
      window.removeEventListener('blur', resetAndHide);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [enabled, supported]);

  if (!enabled || !supported) {
    return null;
  }

  return (
    <>
      <div
        ref={impactsRef}
        aria-hidden="true"
        className="meteor-impacts-layer"
      />
      <div
        ref={moverRef}
        aria-hidden="true"
        data-interactive="false"
        className="meteor-cursor"
      >
        <div ref={bodyRef} className="meteor-cursor__body">
          <div ref={tailRef} className="meteor-cursor__tail">
            <svg viewBox="0 0 64 18" className="h-full w-full overflow-visible">
              <defs>
                <linearGradient id="meteor-tail-grad" x1="0%" y1="50%" x2="100%" y2="50%">
                  <stop offset="0%" stopColor="#55E6D0" stopOpacity="0" />
                  <stop offset="48%" stopColor="#55E6D0" stopOpacity="0.28" />
                  <stop offset="85%" stopColor="#65C7FF" stopOpacity="0.62" />
                  <stop offset="100%" stopColor="#F1F5FC" stopOpacity="0.82" />
                </linearGradient>
              </defs>
              <path
                d="M 2 9 Q 34 6.5 64 4.2 L 64 13.8 Q 34 11.5 2 9 Z"
                fill="url(#meteor-tail-grad)"
              />
              <line
                x1="16"
                y1="9"
                x2="64"
                y2="9"
                stroke="#65C7FF"
                strokeOpacity="0.55"
                strokeWidth="1.2"
                strokeLinecap="round"
              />
            </svg>
          </div>

          <span className="meteor-cursor__aura" />
          <span className="meteor-cursor__core" />
        </div>
      </div>
    </>
  );
}
