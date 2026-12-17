import { useEffect, useRef } from 'react';

export interface LivingUniverseBackgroundProps {
  paused?: boolean;
}

type QualityTier = 'high' | 'medium' | 'low';

type NebulaBuffer = HTMLCanvasElement | OffscreenCanvas;

interface NebulaSpec {
  id: number;
  baseX: number;
  baseY: number;
  widthRatio: number;
  heightRatio: number;
  driftAmpX: number;
  driftAmpY: number;
  driftSpeed: number;
  phase: number;
  scrollFactor: number;
  pointerFactor: number;
  baseAlpha: number;
  rotation: number;
  rotSpeed: number;
  palette: [string, string, string];
}

interface StarParticle {
  xNorm: number;
  yNorm: number;
  radius: number;
  layer: 0 | 1 | 2;
  color: string;
  baseAlpha: number;
  twinkleAmp: number;
  twinkleSpeed: number;
  phase: number;
  driftX: number;
  driftY: number;
  hasGlow: boolean;
  hasGlint: boolean;
}

interface DustParticle {
  xNorm: number;
  yNorm: number;
  radius: number;
  alpha: number;
  vx: number;
  vy: number;
  waveAmp: number;
  waveSpeed: number;
  phase: number;
  scrollFactor: number;
  pointerFactor: number;
  color: string;
}

interface BuiltNebula {
  spec: NebulaSpec;
  buffer: NebulaBuffer;
  drawW: number;
  drawH: number;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function wrapMod(value: number, mod: number): number {
  const m = value % mod;
  return m < 0 ? m + mod : m;
}

function detectQualityTier(): QualityTier {
  if (typeof window === 'undefined') return 'medium';
  const narrow = window.innerWidth < 768;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const lowCores =
    typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency <= 4;
  if (narrow || (coarse && lowCores)) return 'low';
  if (coarse || lowCores || window.innerWidth < 1100) return 'medium';
  return 'high';
}

function createBufferCanvas(
  width: number,
  height: number
): {
  canvas: NebulaBuffer;
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
} {
  if (typeof OffscreenCanvas !== 'undefined') {
    try {
      const offscreen = new OffscreenCanvas(width, height);
      const offCtx = offscreen.getContext('2d');
      if (offCtx) {
        return { canvas: offscreen, ctx: offCtx };
      }
    } catch {
      // Fallback на стандартный HTMLCanvasElement
    }
  }
  const fallback = document.createElement('canvas');
  fallback.width = width;
  fallback.height = height;
  return { canvas: fallback, ctx: fallback.getContext('2d') };
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

const NEBULA_SPECS: NebulaSpec[] = [
  {
    id: 0,
    baseX: 0.72,
    baseY: 0.24,
    widthRatio: 0.78,
    heightRatio: 0.62,
    driftAmpX: 26,
    driftAmpY: 18,
    driftSpeed: 0.055,
    phase: 0.4,
    scrollFactor: 0.08,
    pointerFactor: 22,
    baseAlpha: 0.56,
    rotation: -0.26,
    rotSpeed: 0.008,
    palette: ['#65C7FF', '#2852A6', '#55E6D0'],
  },
  {
    id: 1,
    baseX: 0.2,
    baseY: 0.52,
    widthRatio: 0.74,
    heightRatio: 0.58,
    driftAmpX: 22,
    driftAmpY: 20,
    driftSpeed: 0.044,
    phase: 2.1,
    scrollFactor: 0.06,
    pointerFactor: 16,
    baseAlpha: 0.46,
    rotation: 0.34,
    rotSpeed: -0.006,
    palette: ['#4D46B8', '#55E6D0', '#1E3A8A'],
  },
  {
    id: 2,
    baseX: 0.78,
    baseY: 0.84,
    widthRatio: 0.68,
    heightRatio: 0.52,
    driftAmpX: 18,
    driftAmpY: 16,
    driftSpeed: 0.05,
    phase: 3.9,
    scrollFactor: 0.1,
    pointerFactor: 26,
    baseAlpha: 0.34,
    rotation: -0.45,
    rotSpeed: 0.007,
    palette: ['#F5C76A', '#9D5C9F', '#3358B5'],
  },
  {
    id: 3,
    baseX: 0.36,
    baseY: 0.14,
    widthRatio: 0.6,
    heightRatio: 0.48,
    driftAmpX: 20,
    driftAmpY: 14,
    driftSpeed: 0.038,
    phase: 5.1,
    scrollFactor: 0.05,
    pointerFactor: 14,
    baseAlpha: 0.38,
    rotation: 0.18,
    rotSpeed: -0.005,
    palette: ['#2B4EA8', '#65C7FF', '#7B4FA8'],
  },
];

function renderNebulaSprite(spec: NebulaSpec, texSize: number): NebulaBuffer {
  const { canvas, ctx } = createBufferCanvas(texSize, texSize);
  if (!ctx) return canvas;

  const rng = mulberry32(9107 + spec.id * 7919);
  const cx = texSize * 0.5;
  const cy = texSize * 0.5;
  const [cPrimary, cSecondary, cAccent] = spec.palette;

  // Мягкая базовая дымка туманности (несколько смещённых объёмных долей)
  const lobeCount = 9;
  for (let i = 0; i < lobeCount; i += 1) {
    const angle = (i / lobeCount) * Math.PI * 2 + rng() * 0.5;
    const dist = texSize * (0.04 + rng() * 0.14);
    const lx = cx + Math.cos(angle) * dist;
    const ly = cy + Math.sin(angle) * dist * 0.78;
    const rad = texSize * (0.22 + rng() * 0.16);
    const color = i % 3 === 0 ? cPrimary : i % 3 === 1 ? cSecondary : cAccent;
    const peakAlpha = i % 3 === 2 ? 0.12 : 0.16;

    const grad = ctx.createRadialGradient(lx, ly, rad * 0.04, lx, ly, rad);
    grad.addColorStop(0, hexToRgba(color, peakAlpha));
    grad.addColorStop(0.42, hexToRgba(color, peakAlpha * 0.48));
    grad.addColorStop(1, hexToRgba(color, 0));

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(lx, ly, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // Тонкие светящиеся волокна ионизированного газа
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let w = 0; w < 5; w += 1) {
    const wx = cx + (rng() - 0.5) * texSize * 0.28;
    const wy = cy + (rng() - 0.5) * texSize * 0.22;
    const wr = texSize * (0.14 + rng() * 0.12);
    const filamentColor = w % 2 === 0 ? cPrimary : cAccent;

    ctx.save();
    ctx.translate(wx, wy);
    ctx.rotate((rng() - 0.5) * 1.4);
    ctx.scale(1.65, 0.58);

    const wispGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, wr);
    wispGrad.addColorStop(0, hexToRgba(filamentColor, 0.13));
    wispGrad.addColorStop(0.5, hexToRgba(filamentColor, 0.045));
    wispGrad.addColorStop(1, hexToRgba(filamentColor, 0));

    ctx.fillStyle = wispGrad;
    ctx.beginPath();
    ctx.arc(0, 0, wr, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  return canvas;
}

function buildStars(count: number): StarParticle[] {
  const rng = mulberry32(42193);
  const colors = [
    '#F1F5FC',
    '#F1F5FC',
    '#DCEBFF',
    '#65C7FF',
    '#55E6D0',
    '#F5C76A',
    '#FFE5BA',
  ];

  const stars: StarParticle[] = [];
  for (let i = 0; i < count; i += 1) {
    const roll = rng();
    const layer: 0 | 1 | 2 = roll < 0.56 ? 0 : roll < 0.9 ? 1 : 2;
    const radius =
      layer === 0
        ? 0.55 + rng() * 0.55
        : layer === 1
          ? 0.95 + rng() * 0.75
          : 1.55 + rng() * 0.85;

    const color =
      layer === 0
        ? rng() < 0.75
          ? '#F1F5FC'
          : '#B8D9FF'
        : colors[Math.floor(rng() * colors.length)];

    stars.push({
      xNorm: rng(),
      yNorm: rng(),
      radius,
      layer,
      color,
      baseAlpha: layer === 0 ? 0.25 + rng() * 0.35 : layer === 1 ? 0.42 + rng() * 0.42 : 0.65 + rng() * 0.3,
      twinkleAmp: layer === 0 ? 0.16 : layer === 1 ? 0.26 : 0.24,
      twinkleSpeed: 0.45 + rng() * 1.45,
      phase: rng() * Math.PI * 2,
      driftX: (rng() - 0.5) * (layer === 0 ? 0.0012 : layer === 1 ? 0.0022 : 0.0032),
      driftY: -0.0008 - rng() * 0.0016,
      hasGlow: layer === 2 || (layer === 1 && rng() > 0.78),
      hasGlint: layer === 2 && i % 3 === 0,
    });
  }
  return stars;
}

function buildDust(count: number): DustParticle[] {
  const rng = mulberry32(77311);
  const tints = ['#65C7FF', '#55E6D0', '#F5C76A', '#B8D4F5'];
  const dust: DustParticle[] = [];

  for (let i = 0; i < count; i += 1) {
    dust.push({
      xNorm: rng(),
      yNorm: rng(),
      radius: 0.65 + rng() * 0.95,
      alpha: 0.09 + rng() * 0.16,
      vx: 0.0018 + rng() * 0.0032,
      vy: -0.0014 - rng() * 0.0024,
      waveAmp: 0.003 + rng() * 0.005,
      waveSpeed: 0.25 + rng() * 0.45,
      phase: rng() * Math.PI * 2,
      scrollFactor: 0.11 + rng() * 0.06,
      pointerFactor: 20 + rng() * 12,
      color: tints[i % tints.length],
    });
  }
  return dust;
}

export function LivingUniverseBackground({ paused = false }: LivingUniverseBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const externalPausedRef = useRef(paused);
  const syncLoopStateRef = useRef<(() => void) | null>(null);
  externalPausedRef.current = paused;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const quality = detectQualityTier();
    const starCount = quality === 'high' ? 185 : quality === 'medium' ? 120 : 76;
    const dustCount = quality === 'high' ? 36 : quality === 'medium' ? 22 : 14;
    const nebulaCount = quality === 'high' ? 4 : quality === 'medium' ? 3 : 2;
    const dprMax = quality === 'high' ? 1.5 : 1.25;

    const stars = buildStars(starCount);
    const dust = buildDust(dustCount);

    const texSize = quality === 'high' ? 384 : quality === 'medium' ? 300 : 240;
    const nebulae: BuiltNebula[] = NEBULA_SPECS.slice(0, nebulaCount).map((spec) => ({
      spec,
      buffer: renderNebulaSprite(spec, texSize),
      drawW: 0,
      drawH: 0,
    }));

    let width = Math.max(window.innerWidth, 1);
    let height = Math.max(window.innerHeight, 1);
    let dpr = Math.min(window.devicePixelRatio || 1, dprMax);

    const updateSize = () => {
      width = Math.max(window.innerWidth, 1);
      height = Math.max(window.innerHeight, 1);
      dpr = Math.min(window.devicePixelRatio || 1, dprMax);

      canvas.width = Math.max(Math.round(width * dpr), 1);
      canvas.height = Math.max(Math.round(height * dpr), 1);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const baseSpan = Math.max(width, height * 0.92);
      nebulae.forEach((n) => {
        n.drawW = baseSpan * n.spec.widthRatio;
        n.drawH = baseSpan * n.spec.heightRatio;
      });
    };
    updateSize();

    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let prefersReduced = reducedMotionQuery.matches;

    let planetOverlayOpen = false;
    const checkPlanetOverlayOpen = () => {
      const solarEl = document.getElementById('solar-system');
      if (!solarEl) {
        planetOverlayOpen = false;
        return;
      }
      planetOverlayOpen = Boolean(
        solarEl.querySelector(':scope > [role="dialog"][aria-label^="Изучение объекта"]')
      );
    };
    checkPlanetOverlayOpen();

    const solarSectionEl = document.getElementById('solar-system');
    let planetObserver: MutationObserver | null = null;
    if (solarSectionEl) {
      planetObserver = new MutationObserver(() => {
        const wasPaused = planetOverlayOpen;
        checkPlanetOverlayOpen();
        if (wasPaused && !planetOverlayOpen) {
          syncLoopState();
        }
      });
      planetObserver.observe(solarSectionEl, { childList: true, subtree: false });
    }

    let pointerTargetX = 0;
    let pointerTargetY = 0;
    let pointerCurrentX = 0;
    let pointerCurrentY = 0;

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || prefersReduced) return;
      pointerTargetX = (e.clientX / Math.max(width, 1) - 0.5) * 2;
      pointerTargetY = (e.clientY / Math.max(height, 1) - 0.5) * 2;
    };
    const onPointerLeave = () => {
      pointerTargetX = 0;
      pointerTargetY = 0;
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.documentElement.addEventListener('mouseleave', onPointerLeave);

    const resizeObserver = new ResizeObserver(() => {
      updateSize();
      if (prefersReduced) {
        drawFrame(simTime, 0, true);
      }
    });
    resizeObserver.observe(document.documentElement);

    let rafId = 0;
    let disposed = false;
    let lastNow = performance.now();
    let simTime = 0;

    const drawFrame = (t: number, dt: number, isStatic: boolean) => {
      const scrollY = window.scrollY || 0;

      if (!isStatic) {
        const smooth = 1 - Math.exp(-3.4 * dt);
        pointerCurrentX += (pointerTargetX - pointerCurrentX) * smooth;
        pointerCurrentY += (pointerTargetY - pointerCurrentY) * smooth;
      } else {
        pointerCurrentX = 0;
        pointerCurrentY = 0;
      }

      // 1. Глубокая фоновая основа STELLARIS
      const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
      bgGrad.addColorStop(0, '#040711');
      bgGrad.addColorStop(0.5, '#050812');
      bgGrad.addColorStop(1, '#070D1D');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // 2. Объёмные туманности из предварительно запечённых буферов
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const nebulaSpanY = height + 420;
      for (let i = 0; i < nebulae.length; i += 1) {
        const { spec, buffer, drawW, drawH } = nebulae[i];
        const breathe = isStatic ? 1 : 0.88 + 0.12 * Math.sin(t * 0.18 + spec.phase);
        const driftX = isStatic ? 0 : Math.sin(t * spec.driftSpeed + spec.phase) * spec.driftAmpX;
        const driftY = isStatic ? 0 : Math.cos(t * spec.driftSpeed * 0.82 + spec.phase) * spec.driftAmpY;

        const px =
          spec.baseX * width +
          driftX -
          pointerCurrentX * spec.pointerFactor;
        const rawY =
          spec.baseY * nebulaSpanY +
          driftY -
          scrollY * spec.scrollFactor -
          pointerCurrentY * spec.pointerFactor;
        const py = wrapMod(rawY + 210, nebulaSpanY) - 210;

        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(spec.rotation + (isStatic ? 0 : Math.sin(t * spec.rotSpeed + spec.phase) * 0.06));
        ctx.globalAlpha = spec.baseAlpha * breathe;
        ctx.drawImage(buffer, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
        ctx.restore();
      }
      ctx.restore();

      // 3. Многослойное звёздное поле с параллаксом и мягким мерцанием
      const layerScroll = [0.025, 0.068, 0.13];
      const layerPointer = [4.5, 11, 20];
      const wrapW = width + 48;
      const wrapH = height + 48;

      for (let i = 0; i < stars.length; i += 1) {
        const s = stars[i];
        const autoX = isStatic ? 0 : t * s.driftX * width;
        const autoY = isStatic ? 0 : t * s.driftY * height;

        const sx =
          wrapMod(
            s.xNorm * wrapW + autoX - pointerCurrentX * layerPointer[s.layer],
            wrapW
          ) - 24;
        const sy =
          wrapMod(
            s.yNorm * wrapH +
              autoY -
              scrollY * layerScroll[s.layer] -
              pointerCurrentY * layerPointer[s.layer],
            wrapH
          ) - 24;

        const twinkle = isStatic
          ? 1
          : 1 -
            s.twinkleAmp +
            s.twinkleAmp *
              (0.5 + 0.5 * Math.sin(t * s.twinkleSpeed + s.phase));
        const alpha = Math.min(1, s.baseAlpha * twinkle);

        if (s.hasGlow) {
          ctx.globalAlpha = alpha * 0.22;
          ctx.fillStyle = s.color;
          ctx.beginPath();
          ctx.arc(sx, sy, s.radius * 3.1, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.globalAlpha = alpha;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(sx, sy, s.radius, 0, Math.PI * 2);
        ctx.fill();

        if (s.hasGlint) {
          const glintLen = s.radius * 4.2;
          ctx.globalAlpha = alpha * 0.34;
          ctx.strokeStyle = s.color;
          ctx.lineWidth = 0.7;
          ctx.beginPath();
          ctx.moveTo(sx - glintLen, sy);
          ctx.lineTo(sx + glintLen, sy);
          ctx.moveTo(sx, sy - glintLen);
          ctx.lineTo(sx, sy + glintLen);
          ctx.stroke();
        }
      }

      // 4. Тонкая космическая пыль
      for (let i = 0; i < dust.length; i += 1) {
        const d = dust[i];
        const wave = isStatic ? 0 : Math.sin(t * d.waveSpeed + d.phase) * d.waveAmp * height;
        const dx =
          wrapMod(
            (d.xNorm + (isStatic ? 0 : t * d.vx)) * wrapW -
              pointerCurrentX * d.pointerFactor,
            wrapW
          ) - 24;
        const dy =
          wrapMod(
            (d.yNorm + (isStatic ? 0 : t * d.vy)) * wrapH +
              wave -
              scrollY * d.scrollFactor -
              pointerCurrentY * d.pointerFactor,
            wrapH
          ) - 24;

        ctx.globalAlpha = d.alpha * (isStatic ? 1 : 0.75 + 0.25 * Math.sin(t * 0.9 + d.phase));
        ctx.fillStyle = d.color;
        ctx.beginPath();
        ctx.arc(dx, dy, d.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalAlpha = 1;
    };

    const stopLoop = () => {
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const tick = (now: number) => {
      if (disposed) return;
      if (
        prefersReduced ||
        document.hidden ||
        externalPausedRef.current ||
        planetOverlayOpen
      ) {
        rafId = 0;
        return;
      }

      const dt = Math.min(Math.max((now - lastNow) / 1000, 0.001), 0.05);
      lastNow = now;
      simTime += dt;

      drawFrame(simTime, dt, false);
      rafId = window.requestAnimationFrame(tick);
    };

    function syncLoopState() {
      if (disposed) return;
      checkPlanetOverlayOpen();

      if (prefersReduced) {
        stopLoop();
        drawFrame(simTime, 0, true);
        return;
      }

      if (document.hidden || externalPausedRef.current || planetOverlayOpen) {
        stopLoop();
        return;
      }

      if (rafId === 0) {
        lastNow = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    }

    const onVisibilityChange = () => syncLoopState();
    const onReducedMotionChange = (e: MediaQueryListEvent) => {
      prefersReduced = e.matches;
      syncLoopState();
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    reducedMotionQuery.addEventListener('change', onReducedMotionChange);

    syncLoopStateRef.current = syncLoopState;

    // Отрисовываем первый кадр сразу и запускаем цикл если не на паузе
    drawFrame(simTime, 0, prefersReduced);
    syncLoopState();

    return () => {
      disposed = true;
      syncLoopStateRef.current = null;
      stopLoop();
      resizeObserver.disconnect();
      planetObserver?.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      reducedMotionQuery.removeEventListener('change', onReducedMotionChange);
      window.removeEventListener('pointermove', onPointerMove);
      document.documentElement.removeEventListener('mouseleave', onPointerLeave);

      nebulae.forEach((n) => {
        if ('width' in n.buffer) {
          n.buffer.width = 0;
          n.buffer.height = 0;
        }
      });
    };
  }, []);

  useEffect(() => {
    syncLoopStateRef.current?.();
  }, [paused]);

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 -z-10 pointer-events-none select-none overflow-hidden"
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  );
}
