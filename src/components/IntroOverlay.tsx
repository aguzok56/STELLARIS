import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Volume2, VolumeX } from 'lucide-react';
import {
  cleanupIntroAudioImmediate,
  isIntroSoundMuted,
  prepareIntroAudioSession,
  startIntroCosmicDrone,
  stopIntroCosmicDrone,
  toggleIntroSound,
} from '../utils/spaceAudio';

interface IntroOverlayProps {
  onFinish: () => void;
}

type QualityTier = 'high' | 'medium' | 'low';
type NebulaBuffer = HTMLCanvasElement | OffscreenCanvas;

interface GatewayNebulaSpec {
  id: number;
  baseX: number;
  baseY: number;
  widthRatio: number;
  heightRatio: number;
  driftAmpX: number;
  driftAmpY: number;
  driftSpeed: number;
  phase: number;
  pointerFactor: number;
  baseAlpha: number;
  rotation: number;
  rotSpeed: number;
  palette: [string, string, string];
}

interface BuiltGatewayNebula {
  spec: GatewayNebulaSpec;
  buffer: NebulaBuffer;
  drawW: number;
  drawH: number;
}

interface GatewayStar {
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

interface GatewayDust {
  xNorm: number;
  yNorm: number;
  radius: number;
  alpha: number;
  vx: number;
  vy: number;
  waveAmp: number;
  waveSpeed: number;
  phase: number;
  pointerFactor: number;
  trailLen: number;
  color: string;
}

interface GatewayCometSpec {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  cycleSec: number;
  activeSec: number;
  phaseOffsetSec: number;
  tailLength: number;
  headRadius: number;
  coreColor: string;
  tailColorMid: string;
  tailColorEdge: string;
}

const STELLARIS_LETTERS = ['S', 'T', 'E', 'L', 'L', 'A', 'R', 'I', 'S'] as const;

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

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Безопасное определение уровня качества и DPR-лимитов:
 * High: dpr <= 1.5 | Medium: dpr <= 1.25 | Low: dpr <= 1.0
 */
function detectGatewayQualityTier(): { tier: QualityTier; dprMax: number } {
  if (typeof window === 'undefined') {
    return { tier: 'medium', dprMax: 1.25 };
  }

  const narrow = window.innerWidth < 768;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const rawCores =
    typeof navigator !== 'undefined' && typeof navigator.hardwareConcurrency === 'number'
      ? navigator.hardwareConcurrency
      : null;
  const rawMem =
    typeof navigator !== 'undefined' &&
    typeof (navigator as { deviceMemory?: number }).deviceMemory === 'number'
      ? (navigator as { deviceMemory?: number }).deviceMemory!
      : null;

  const lowCores = rawCores !== null && rawCores <= 4;
  const lowMem = rawMem !== null && rawMem <= 2;
  const midMem = rawMem !== null && rawMem <= 4;

  if (narrow || lowMem || (coarse && lowCores)) {
    return { tier: 'low', dprMax: 1.0 };
  }

  if (coarse || lowCores || midMem || window.innerWidth < 1180) {
    return { tier: 'medium', dprMax: 1.25 };
  }

  return { tier: 'high', dprMax: 1.5 };
}

function createGatewayBufferCanvas(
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
      // Безопасный fallback на HTMLCanvasElement
    }
  }
  const fallback = document.createElement('canvas');
  fallback.width = width;
  fallback.height = height;
  return { canvas: fallback, ctx: fallback.getContext('2d') };
}

const GATEWAY_NEBULA_SPECS: GatewayNebulaSpec[] = [
  {
    id: 0,
    baseX: 0.78,
    baseY: 0.24,
    widthRatio: 0.78,
    heightRatio: 0.62,
    driftAmpX: 22,
    driftAmpY: 16,
    driftSpeed: 0.048,
    phase: 0.6,
    pointerFactor: 18,
    baseAlpha: 0.76,
    rotation: -0.28,
    rotSpeed: 0.007,
    palette: ['#65C7FF', '#1D4ED8', '#55E6D0'],
  },
  {
    id: 1,
    baseX: 0.18,
    baseY: 0.44,
    widthRatio: 0.76,
    heightRatio: 0.62,
    driftAmpX: 20,
    driftAmpY: 18,
    driftSpeed: 0.04,
    phase: 2.3,
    pointerFactor: 15,
    baseAlpha: 0.72,
    rotation: 0.36,
    rotSpeed: -0.006,
    palette: ['#7C3AED', '#55E6D0', '#2563EB'],
  },
  {
    id: 2,
    baseX: 0.74,
    baseY: 0.8,
    widthRatio: 0.68,
    heightRatio: 0.54,
    driftAmpX: 16,
    driftAmpY: 14,
    driftSpeed: 0.044,
    phase: 4.1,
    pointerFactor: 22,
    baseAlpha: 0.56,
    rotation: -0.42,
    rotSpeed: 0.006,
    palette: ['#F5C76A', '#9D5C9F', '#3B82F6'],
  },
  {
    id: 3,
    baseX: 0.28,
    baseY: 0.16,
    widthRatio: 0.64,
    heightRatio: 0.5,
    driftAmpX: 18,
    driftAmpY: 12,
    driftSpeed: 0.036,
    phase: 5.2,
    pointerFactor: 12,
    baseAlpha: 0.58,
    rotation: 0.16,
    rotSpeed: -0.005,
    palette: ['#4C1D95', '#65C7FF', '#1E3A8A'],
  },
];

// Строго не более 2 комет, с разнесёнными циклами и спокойными паузами
const GATEWAY_COMETS: GatewayCometSpec[] = [
  {
    startX: 0.96,
    startY: 0.08,
    endX: 0.56,
    endY: 0.26,
    cycleSec: 13.5,
    activeSec: 5.4,
    phaseOffsetSec: 2.2,
    tailLength: 195,
    headRadius: 2.7,
    coreColor: '#FFFFFF',
    tailColorMid: '#65C7FF',
    tailColorEdge: '#55E6D0',
  },
  {
    startX: 0.04,
    startY: 0.86,
    endX: 0.42,
    endY: 0.7,
    cycleSec: 16.0,
    activeSec: 5.8,
    phaseOffsetSec: 8.8,
    tailLength: 175,
    headRadius: 2.4,
    coreColor: '#FFF6DE',
    tailColorMid: '#F5C76A',
    tailColorEdge: '#9D5C9F',
  },
];

function renderGatewayNebulaSprite(spec: GatewayNebulaSpec, texSize: number): NebulaBuffer {
  const { canvas, ctx } = createGatewayBufferCanvas(texSize, texSize);
  if (!ctx) return canvas;

  const rng = mulberry32(14713 + spec.id * 6827);
  const cx = texSize * 0.5;
  const cy = texSize * 0.5;
  const [cPrimary, cSecondary, cAccent] = spec.palette;

  // Многодолевые облака межзвёздного газа
  const lobeCount = 11;
  for (let i = 0; i < lobeCount; i += 1) {
    const angle = (i / lobeCount) * Math.PI * 2 + rng() * 0.55;
    const dist = texSize * (0.04 + rng() * 0.16);
    const lx = cx + Math.cos(angle) * dist;
    const ly = cy + Math.sin(angle) * dist * 0.8;
    const rad = texSize * (0.21 + rng() * 0.16);
    const color = i % 3 === 0 ? cPrimary : i % 3 === 1 ? cSecondary : cAccent;
    const peakAlpha = i % 3 === 2 ? 0.15 : 0.21;

    const grad = ctx.createRadialGradient(lx, ly, rad * 0.04, lx, ly, rad);
    grad.addColorStop(0, hexToRgba(color, peakAlpha));
    grad.addColorStop(0.42, hexToRgba(color, peakAlpha * 0.5));
    grad.addColorStop(1, hexToRgba(color, 0));

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(lx, ly, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // Тонкие волокна светящегося ионизированного газа
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let w = 0; w < 6; w += 1) {
    const wx = cx + (rng() - 0.5) * texSize * 0.3;
    const wy = cy + (rng() - 0.5) * texSize * 0.24;
    const wr = texSize * (0.14 + rng() * 0.12);
    const filamentColor = w % 2 === 0 ? cPrimary : cAccent;

    ctx.save();
    ctx.translate(wx, wy);
    ctx.rotate((rng() - 0.5) * 1.5);
    ctx.scale(1.7, 0.54);

    const wispGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, wr);
    wispGrad.addColorStop(0, hexToRgba(filamentColor, 0.16));
    wispGrad.addColorStop(0.5, hexToRgba(filamentColor, 0.055));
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

function buildGatewayStars(count: number): GatewayStar[] {
  const rng = mulberry32(83219);
  const colors = ['#F1F5FC', '#F1F5FC', '#DCEBFF', '#65C7FF', '#55E6D0', '#F5C76A', '#FFE4B5'];
  const stars: GatewayStar[] = [];

  for (let i = 0; i < count; i += 1) {
    const roll = rng();
    const layer: 0 | 1 | 2 = roll < 0.55 ? 0 : roll < 0.88 ? 1 : 2;
    const radius =
      layer === 0
        ? 0.55 + rng() * 0.5
        : layer === 1
          ? 1.0 + rng() * 0.72
          : 1.65 + rng() * 0.85;

    const color =
      layer === 0
        ? rng() < 0.72
          ? '#F1F5FC'
          : '#B8D9FF'
        : colors[Math.floor(rng() * colors.length)];

    stars.push({
      xNorm: rng(),
      yNorm: rng(),
      radius,
      layer,
      color,
      baseAlpha: layer === 0 ? 0.34 + rng() * 0.35 : layer === 1 ? 0.52 + rng() * 0.38 : 0.74 + rng() * 0.24,
      twinkleAmp: layer === 0 ? 0.16 : layer === 1 ? 0.24 : 0.22,
      twinkleSpeed: 0.45 + rng() * 1.35,
      phase: rng() * Math.PI * 2,
      driftX: (rng() - 0.5) * (layer === 0 ? 0.001 : layer === 1 ? 0.0018 : 0.0028),
      driftY: -0.0006 - rng() * 0.0014,
      hasGlow: layer === 2 || (layer === 1 && rng() > 0.72),
      hasGlint: layer === 2 && i % 2 === 0,
    });
  }

  return stars;
}

function buildGatewayDust(count: number): GatewayDust[] {
  const rng = mulberry32(55109);
  const tints = ['#65C7FF', '#55E6D0', '#F5C76A', '#DCEBFF'];
  const dust: GatewayDust[] = [];

  for (let i = 0; i < count; i += 1) {
    dust.push({
      xNorm: rng(),
      yNorm: rng(),
      radius: 0.7 + rng() * 0.95,
      alpha: 0.14 + rng() * 0.2,
      vx: 0.0024 + rng() * 0.0036,
      vy: -0.0014 - rng() * 0.0022,
      waveAmp: 0.0035 + rng() * 0.005,
      waveSpeed: 0.26 + rng() * 0.4,
      phase: rng() * Math.PI * 2,
      pointerFactor: 18 + rng() * 12,
      trailLen: 8 + rng() * 10,
      color: tints[i % tints.length],
    });
  }

  return dust;
}

/**
 * Изолированный 2D Canvas космической сцены, объявленный на уровне модуля
 * (изменения состояния IntroOverlay не вызывают его повторного монтирования).
 */
const GatewaySpaceCanvas = memo(function GatewaySpaceCanvas({
  shouldReduceMotion,
}: {
  shouldReduceMotion: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const reducedMotionRef = useRef(shouldReduceMotion);
  reducedMotionRef.current = shouldReduceMotion;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { tier, dprMax } = detectGatewayQualityTier();
    const starCount = tier === 'high' ? 190 : tier === 'medium' ? 125 : 80;
    const dustCount = tier === 'high' ? 46 : tier === 'medium' ? 30 : 18;
    const nebulaCount = tier === 'high' ? 4 : tier === 'medium' ? 3 : 2;
    const texSize = tier === 'high' ? 384 : tier === 'medium' ? 300 : 240;

    const stars = buildGatewayStars(starCount);
    const dust = buildGatewayDust(dustCount);
    const nebulae: BuiltGatewayNebula[] = GATEWAY_NEBULA_SPECS.slice(0, nebulaCount).map((spec) => ({
      spec,
      buffer: renderGatewayNebulaSprite(spec, texSize),
      drawW: 0,
      drawH: 0,
    }));

    let width = Math.max(window.innerWidth, 1);
    let height = Math.max(window.innerHeight, 1);
    let dpr = Math.min(window.devicePixelRatio || 1, dprMax);

    const updateSize = () => {
      width = Math.max(canvas.clientWidth || window.innerWidth, 1);
      height = Math.max(canvas.clientHeight || window.innerHeight, 1);
      dpr = Math.min(window.devicePixelRatio || 1, dprMax);

      canvas.width = Math.max(Math.round(width * dpr), 1);
      canvas.height = Math.max(Math.round(height * dpr), 1);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const baseSpan = Math.max(width * 0.92, height * 0.92);
      nebulae.forEach((n) => {
        n.drawW = baseSpan * n.spec.widthRatio;
        n.drawH = baseSpan * n.spec.heightRatio;
      });
    };
    updateSize();

    const reducedMotionQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let prefersReduced = reducedMotionRef.current || (reducedMotionQuery?.matches ?? false);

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

    let rafId = 0;
    let disposed = false;
    let lastNow = performance.now();
    let simTime = 0;

    const drawComet = (spec: GatewayCometSpec, progress: number, envelopeAlpha: number) => {
      if (envelopeAlpha <= 0.01) return;

      const x = (spec.startX + (spec.endX - spec.startX) * progress) * width;
      const y = (spec.startY + (spec.endY - spec.startY) * progress) * height;
      const dx = (spec.endX - spec.startX) * width;
      const dy = (spec.endY - spec.startY) * height;
      const len = Math.hypot(dx, dy) || 1;
      const dirX = dx / len;
      const dirY = dy / len;

      const tailScale = width < 640 ? 0.65 : 1;
      const tailLen = spec.tailLength * tailScale;
      const tailEndX = x - dirX * tailLen;
      const tailEndY = y - dirY * tailLen;

      // Мягкий длинный хвост кометы с цветовым рассеиванием
      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      const tailGrad = ctx.createLinearGradient(x, y, tailEndX, tailEndY);
      tailGrad.addColorStop(0, hexToRgba(spec.coreColor, 0.72 * envelopeAlpha));
      tailGrad.addColorStop(0.22, hexToRgba(spec.tailColorMid, 0.42 * envelopeAlpha));
      tailGrad.addColorStop(0.65, hexToRgba(spec.tailColorEdge, 0.14 * envelopeAlpha));
      tailGrad.addColorStop(1, hexToRgba(spec.tailColorEdge, 0));

      const perpX = -dirY;
      const perpY = dirX;
      const baseHalf = spec.headRadius * 1.15;
      const endHalf = spec.headRadius * 4.4;

      ctx.fillStyle = tailGrad;
      ctx.beginPath();
      ctx.moveTo(x + perpX * baseHalf, y + perpY * baseHalf);
      ctx.lineTo(tailEndX + perpX * endHalf, tailEndY + perpY * endHalf);
      ctx.lineTo(tailEndX - perpX * endHalf, tailEndY - perpY * endHalf);
      ctx.lineTo(x - perpX * baseHalf, y - perpY * baseHalf);
      ctx.closePath();
      ctx.fill();

      // Внутренний яркий ионный луч хвоста
      ctx.strokeStyle = tailGrad;
      ctx.lineWidth = spec.headRadius * 0.9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - dirX * tailLen * 0.72, y - dirY * tailLen * 0.72);
      ctx.stroke();

      // Ореол комы и ядро кометы
      const glowRad = spec.headRadius * 5.2;
      const comaGrad = ctx.createRadialGradient(x, y, 0, x, y, glowRad);
      comaGrad.addColorStop(0, hexToRgba(spec.coreColor, 0.95 * envelopeAlpha));
      comaGrad.addColorStop(0.35, hexToRgba(spec.tailColorMid, 0.48 * envelopeAlpha));
      comaGrad.addColorStop(1, hexToRgba(spec.tailColorMid, 0));
      ctx.fillStyle = comaGrad;
      ctx.beginPath();
      ctx.arc(x, y, glowRad, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = 0.95 * envelopeAlpha;
      ctx.fillStyle = spec.coreColor;
      ctx.beginPath();
      ctx.arc(x, y, spec.headRadius, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    };

    const drawFrame = (t: number, dt: number, isStatic: boolean) => {
      if (!isStatic) {
        const smooth = 1 - Math.exp(-3.4 * dt);
        pointerCurrentX += (pointerTargetX - pointerCurrentX) * smooth;
        pointerCurrentY += (pointerTargetY - pointerCurrentY) * smooth;
      } else {
        pointerCurrentX = 0;
        pointerCurrentY = 0;
      }

      // 1. Глубокий космический фон с лёгким градиентом глубины
      const bgGrad = ctx.createLinearGradient(0, 0, width * 0.35, height);
      bgGrad.addColorStop(0, '#030612');
      bgGrad.addColorStop(0.52, '#050919');
      bgGrad.addColorStop(1, '#080E24');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // 2. Объёмные цветные туманности (Screen blend, тёмные провалы сохранены)
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (let i = 0; i < nebulae.length; i += 1) {
        const { spec, buffer, drawW, drawH } = nebulae[i];
        const breathe = isStatic ? 0.95 : 0.85 + 0.15 * Math.sin(t * 0.22 + spec.phase);
        const driftX = isStatic ? 0 : Math.sin(t * spec.driftSpeed + spec.phase) * spec.driftAmpX;
        const driftY = isStatic
          ? 0
          : Math.cos(t * spec.driftSpeed * 0.82 + spec.phase) * spec.driftAmpY;

        const px = spec.baseX * width + driftX - pointerCurrentX * spec.pointerFactor;
        const py = spec.baseY * height + driftY - pointerCurrentY * spec.pointerFactor;

        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(
          spec.rotation + (isStatic ? 0 : Math.sin(t * spec.rotSpeed + spec.phase) * 0.08)
        );
        ctx.globalAlpha = spec.baseAlpha * breathe;
        ctx.drawImage(buffer, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
        ctx.restore();
      }
      ctx.restore();

      // 3. Многослойное звёздное поле с глубиной, ореолами и бликами
      const layerPointer = [4, 10, 18];
      const wrapW = width + 48;
      const wrapH = height + 48;

      for (let i = 0; i < stars.length; i += 1) {
        const s = stars[i];
        const autoX = isStatic ? 0 : t * s.driftX * width;
        const autoY = isStatic ? 0 : t * s.driftY * height;

        const sx =
          wrapMod(s.xNorm * wrapW + autoX - pointerCurrentX * layerPointer[s.layer], wrapW) - 24;
        const sy =
          wrapMod(s.yNorm * wrapH + autoY - pointerCurrentY * layerPointer[s.layer], wrapH) - 24;

        const twinkle = isStatic
          ? 0.94
          : 1 - s.twinkleAmp + s.twinkleAmp * (0.5 + 0.5 * Math.sin(t * s.twinkleSpeed + s.phase));
        const alpha = Math.min(1, s.baseAlpha * twinkle);

        if (s.hasGlow) {
          ctx.globalAlpha = alpha * 0.28;
          ctx.fillStyle = s.color;
          ctx.beginPath();
          ctx.arc(sx, sy, s.radius * 3.4, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.globalAlpha = alpha;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(sx, sy, s.radius, 0, Math.PI * 2);
        ctx.fill();

        if (s.hasGlint) {
          const glintLen = s.radius * 4.5;
          ctx.globalAlpha = alpha * 0.38;
          ctx.strokeStyle = s.color;
          ctx.lineWidth = 0.75;
          ctx.beginPath();
          ctx.moveTo(sx - glintLen, sy);
          ctx.lineTo(sx + glintLen, sy);
          ctx.moveTo(sx, sy - glintLen);
          ctx.lineTo(sx, sy + glintLen);
          ctx.stroke();
        }
      }

      // 4. Светящиеся потоки космической пыли (плавные и тонкие, без эффекта шума)
      for (let i = 0; i < dust.length; i += 1) {
        const d = dust[i];
        const wave = isStatic ? 0 : Math.sin(t * d.waveSpeed + d.phase) * d.waveAmp * height;
        const dx =
          wrapMod(
            (d.xNorm + (isStatic ? 0 : t * d.vx)) * wrapW - pointerCurrentX * d.pointerFactor,
            wrapW
          ) - 24;
        const dy =
          wrapMod(
            (d.yNorm + (isStatic ? 0 : t * d.vy)) * wrapH +
              wave -
              pointerCurrentY * d.pointerFactor,
            wrapH
          ) - 24;

        const shimmer = isStatic ? 0.88 : 0.62 + 0.38 * Math.sin(t * 0.85 + d.phase);
        const alpha = d.alpha * shimmer;

        ctx.globalAlpha = alpha * 0.42;
        ctx.strokeStyle = d.color;
        ctx.lineWidth = d.radius * 0.9;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(dx, dy);
        ctx.lineTo(dx - d.trailLen * 0.85, dy + d.trailLen * 0.45);
        ctx.stroke();

        ctx.globalAlpha = alpha;
        ctx.fillStyle = d.color;
        ctx.beginPath();
        ctx.arc(dx, dy, d.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // 5. Кометы: максимум 2 в кадре (в prefers-reduced-motion 1 неподвижная комета)
      if (isStatic) {
        drawComet(GATEWAY_COMETS[0], 0.46, 0.9);
      } else {
        let drawnComets = 0;
        for (let i = 0; i < GATEWAY_COMETS.length && drawnComets < 2; i += 1) {
          const comet = GATEWAY_COMETS[i];
          const localTime = (t + comet.phaseOffsetSec) % comet.cycleSec;
          if (localTime <= comet.activeSec) {
            const p = localTime / comet.activeSec;
            // Плавный колоколообразный вход и выход по краям пролёта
            const envelope = Math.sin(p * Math.PI);
            drawComet(comet, p, Math.pow(envelope, 0.65) * 0.92);
            drawnComets += 1;
          }
        }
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
      if (prefersReduced || document.hidden) {
        rafId = 0;
        return;
      }

      const dt = Math.min(Math.max((now - lastNow) / 1000, 0.001), 0.05);
      lastNow = now;
      simTime += dt;

      drawFrame(simTime, dt, false);
      rafId = window.requestAnimationFrame(tick);
    };

    const syncLoopState = () => {
      if (disposed) return;

      if (prefersReduced) {
        stopLoop();
        drawFrame(simTime, 0, true);
        return;
      }

      if (document.hidden) {
        stopLoop();
        return;
      }

      // Сброс lastNow перед возобновлением исключает скачок анимации и дублирование rAF
      if (rafId === 0) {
        lastNow = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const handleResize = () => {
      if (disposed) return;
      updateSize();
      if (prefersReduced || document.hidden) {
        drawFrame(simTime, 0, prefersReduced);
      }
    };

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(canvas);

    const onVisibilityChange = () => syncLoopState();
    const onReducedMotionChange = (e: MediaQueryListEvent) => {
      prefersReduced = e.matches || reducedMotionRef.current;
      syncLoopState();
    };

    window.addEventListener('resize', handleResize, { passive: true });
    window.addEventListener('orientationchange', handleResize);
    document.addEventListener('visibilitychange', onVisibilityChange);
    reducedMotionQuery?.addEventListener('change', onReducedMotionChange);

    // Первый кадр сразу и единый запуск цикла при отсутствии пауз
    drawFrame(simTime, 0, prefersReduced);
    syncLoopState();

    return () => {
      disposed = true;
      stopLoop();
      resizeObserver.disconnect();
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      reducedMotionQuery?.removeEventListener('change', onReducedMotionChange);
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

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 h-full w-full"
    />
  );
});

export function IntroOverlay({ onFinish }: IntroOverlayProps) {
  const shouldReduceMotion = useReducedMotion();
  const [hasEntered, setHasEntered] = useState(false);
  const [fadingOut, setFadingOut] = useState(false);
  const [soundMuted, setSoundMuted] = useState(isIntroSoundMuted());

  const hasEnteredRef = useRef(false);
  const isFinishingRef = useRef(false);
  const enteringFadeTimerRef = useRef<number | null>(null);
  const enteringEndTimerRef = useRef<number | null>(null);
  const skipTimerRef = useRef<number | null>(null);
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  const finishIntro = useCallback((manualSkip: boolean) => {
    if (isFinishingRef.current) return;
    isFinishingRef.current = true;

    if (enteringFadeTimerRef.current !== null) {
      window.clearTimeout(enteringFadeTimerRef.current);
      enteringFadeTimerRef.current = null;
    }
    if (enteringEndTimerRef.current !== null) {
      window.clearTimeout(enteringEndTimerRef.current);
      enteringEndTimerRef.current = null;
    }

    if (manualSkip) {
      stopIntroCosmicDrone(0.18, 'FINAL_EXIT');
      setFadingOut(true);
      skipTimerRef.current = window.setTimeout(() => {
        onFinishRef.current();
      }, 200);
    } else {
      onFinishRef.current();
    }
  }, []);

  // Единственная точка входа и первоначального запуска аудиосессии
  const handleEnterUniverse = () => {
    // Синхронная защита до обновления React state и запуска звука
    if (hasEnteredRef.current || isFinishingRef.current) {
      return;
    }
    hasEnteredRef.current = true;

    // Синхронный вызов Web Audio API строго внутри обработчика пользовательского клика
    if (!isIntroSoundMuted()) {
      startIntroCosmicDrone();
    }

    setHasEntered(true);
  };

  // Монтирование/размонтирование: подготовка аудиосессии (StrictMode-safe) и очистка
  useEffect(() => {
    prepareIntroAudioSession();

    const handleKey = (e: KeyboardEvent) => {
      // На этапе gateway клавиша Escape строго игнорируется и не обходит экран входа
      if (e.key === 'Escape' && hasEnteredRef.current) {
        finishIntro(true);
      }
    };

    window.addEventListener('keydown', handleKey);

    return () => {
      if (enteringFadeTimerRef.current !== null) {
        window.clearTimeout(enteringFadeTimerRef.current);
      }
      if (enteringEndTimerRef.current !== null) {
        window.clearTimeout(enteringEndTimerRef.current);
      }
      if (skipTimerRef.current !== null) {
        window.clearTimeout(skipTimerRef.current);
      }
      window.removeEventListener('keydown', handleKey);
      cleanupIntroAudioImmediate();
    };
  }, [finishIntro]);

  // Этап B: штатное затухание через 2200 мс (длительность 800 мс) и завершение на 3000 мс
  useEffect(() => {
    if (!hasEntered) return;

    enteringFadeTimerRef.current = window.setTimeout(() => {
      setFadingOut(true);
      stopIntroCosmicDrone(0.8, 'FINAL_EXIT');
    }, 2200);

    enteringEndTimerRef.current = window.setTimeout(() => {
      finishIntro(false);
    }, 3000);
  }, [hasEntered, finishIntro]);

  const fadeOutDuration =
    hasEntered && isFinishingRef.current && fadingOut
      ? 0.18
      : shouldReduceMotion
        ? 0.25
        : 0.8;

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label="Вступительный экран входа во Вселенную STELLARIS"
      initial={{ opacity: 1 }}
      animate={{ opacity: fadingOut ? 0 : 1 }}
      transition={{ duration: fadeOutDuration, ease: [0.16, 1, 0.3, 1] }}
      className="fixed inset-0 z-[100] overflow-hidden bg-[#030612] text-center select-none"
    >
      {/* 1. Изолированная 2D-сцена глубокого космоса: цветные туманности, 3 слоя звёзд, пыль, кометы */}
      <GatewaySpaceCanvas shouldReduceMotion={Boolean(shouldReduceMotion)} />

      {/* 2. Величественное солнечное затмение (адаптивно приподнято над логотипом, без WebGL) */}
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0, scale: shouldReduceMotion ? 1 : 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{
          duration: shouldReduceMotion ? 0.3 : 1.5,
          ease: [0.16, 1, 0.3, 1],
        }}
        className="intro-eclipse-anchor pointer-events-none z-[1] flex items-center justify-center"
      >
        <div className="relative flex items-center justify-center">
          {/* Широкое рассеяние солнечной короны в окружающий космос */}
          <div
            className={
              shouldReduceMotion
                ? 'absolute h-[320%] w-[320%] rounded-full'
                : 'animate-eclipse-breathe absolute h-[320%] w-[320%] rounded-full'
            }
            style={{
              background:
                'radial-gradient(circle, rgba(241,245,252,0.22) 0%, rgba(101,199,255,0.16) 24%, rgba(245,199,106,0.09) 42%, rgba(91,33,182,0.06) 58%, transparent 74%)',
            }}
          />

          {/* Неоднородные конические лучи и экваториальные потоки короны */}
          <div
            className={
              shouldReduceMotion
                ? 'absolute h-[230%] w-[265%] rounded-full mix-blend-screen blur-2xl'
                : 'animate-eclipse-spin absolute h-[230%] w-[265%] rounded-full mix-blend-screen blur-2xl'
            }
            style={{
              background:
                'conic-gradient(from 15deg, rgba(101,199,255,0.22), transparent 55deg, rgba(245,199,106,0.18) 110deg, transparent 175deg, rgba(220,235,255,0.24) 240deg, transparent 310deg, rgba(101,199,255,0.22))',
              maskImage: 'radial-gradient(circle, black 34%, transparent 72%)',
              WebkitMaskImage: 'radial-gradient(circle, black 34%, transparent 72%)',
            }}
          />

          {/* Второй встречный поток солнечной плазмы с мягким золотисто-серебристым оттенком */}
          <div
            className={
              shouldReduceMotion
                ? 'absolute h-[245%] w-[195%] rounded-full mix-blend-screen blur-2xl'
                : 'animate-eclipse-spin-slow absolute h-[245%] w-[195%] rounded-full mix-blend-screen blur-2xl'
            }
            style={{
              background:
                'radial-gradient(ellipse at 50% 50%, rgba(245,199,106,0.20) 20%, rgba(101,199,255,0.14) 44%, transparent 72%)',
            }}
          />

          {/* Тонкие солнечные выбросы (протуберанцы) вдоль края диска */}
          <div
            className={
              shouldReduceMotion
                ? 'absolute h-[126%] w-[126%] rounded-full mix-blend-screen blur-md'
                : 'animate-eclipse-prominence absolute h-[126%] w-[126%] rounded-full mix-blend-screen blur-md'
            }
            style={{
              background:
                'conic-gradient(from 42deg, rgba(245,199,106,0.52) 0deg, transparent 28deg, transparent 140deg, rgba(101,199,255,0.44) 172deg, transparent 210deg, transparent 268deg, rgba(251,146,60,0.42) 294deg, transparent 325deg)',
              maskImage: 'radial-gradient(circle, transparent 58%, black 67%, transparent 82%)',
              WebkitMaskImage:
                'radial-gradient(circle, transparent 58%, black 67%, transparent 82%)',
            }}
          />

          {/* Яркая внутренняя корона (серебро, голубой и тёплое золото у лимба) */}
          <div
            className="absolute h-[116%] w-[116%] rounded-full"
            style={{
              background:
                'radial-gradient(circle, rgba(255,250,240,0.68) 46%, rgba(245,199,106,0.34) 55%, rgba(101,199,255,0.22) 66%, transparent 78%)',
              filter: 'blur(6px)',
            }}
          />

          {/* Объёмный тёмный диск Луны с деликатной хромосферной кромкой */}
          <div
            className="intro-eclipse-disc relative rounded-full"
            style={{
              background:
                'radial-gradient(circle at 46% 44%, #02040A 0%, #030612 72%, #09132B 100%)',
              boxShadow:
                '0 0 22px 2px rgba(241,245,252,0.42), 0 0 58px 8px rgba(101,199,255,0.22), 0 0 84px 12px rgba(245,199,106,0.12), inset 0 0 24px rgba(101,199,255,0.12)',
            }}
          />
        </div>
      </motion.div>

      {/* 3. Локальный мягкий скрам строго под зоной логотипа и кнопки (не затемняет космос вокруг) */}
      <div
        aria-hidden="true"
        className="intro-hero-anchor pointer-events-none z-[2] h-52 sm:h-64"
        style={{
          background:
            'radial-gradient(ellipse at 50% 50%, rgba(3,6,18,0.66) 0%, rgba(3,6,18,0.34) 48%, transparent 76%)',
        }}
      />

      {/* Кнопки управления Этапа B (появляются только после входа) */}
      <AnimatePresence>
        {hasEntered && (
          <>
            <motion.button
              key="intro-sound-toggle"
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                const nextMuted = toggleIntroSound();
                setSoundMuted(nextMuted);
              }}
              onPointerDown={(e) => {
                e.stopPropagation();
              }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.35, delay: 0.15 }}
              aria-label={soundMuted ? 'Включить звук заставки' : 'Выключить звук заставки'}
              className="absolute top-6 left-6 z-20 flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md border border-[#24334A] bg-[#090F1E]/80 px-3.5 py-2 text-xs font-medium text-[#9BAAC0] transition-colors hover:border-[#65C7FF] hover:text-[#F1F5FC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#65C7FF] sm:top-8 sm:left-8 [@media(max-height:520px)]:top-4 [@media(max-height:520px)]:left-4"
            >
              {soundMuted ? (
                <>
                  <VolumeX className="h-4 w-4 text-[#E68A8A]" aria-hidden="true" />
                  <span>Звук: Выкл</span>
                </>
              ) : (
                <>
                  <Volume2 className="h-4 w-4 text-[#65C7FF]" aria-hidden="true" />
                  <span>Звук: Вкл</span>
                </>
              )}
            </motion.button>

            <motion.button
              key="intro-skip-button"
              type="button"
              onClick={() => finishIntro(true)}
              onPointerDown={(e) => {
                e.stopPropagation();
              }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.4, delay: 0.25 }}
              className="absolute right-6 bottom-8 z-20 min-h-[44px] cursor-pointer rounded-md border border-[#24334A] bg-[#090F1E]/80 px-4 py-2 text-xs font-medium text-[#9BAAC0] transition-colors hover:border-[#65C7FF] hover:text-[#F1F5FC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#65C7FF] sm:right-8 [@media(max-height:520px)]:right-4 [@media(max-height:520px)]:bottom-4"
            >
              Пропустить заставку
            </motion.button>
          </>
        )}
      </AnimatePresence>

      {/* 4. Центральный текстовый фокус: последовательный влёт 9 букв STELLARIS + кнопка / слоган */}
      <div className="intro-hero-anchor z-10 flex flex-col items-center">
        <h1
          aria-label="STELLARIS"
          style={{ fontKerning: 'none' }}
          className="intro-hero-title inline-flex items-center justify-center pl-[0.2em] whitespace-nowrap font-display text-[clamp(1.85rem,7.2vw,4.25rem)] font-extrabold tracking-[0.2em] text-[#F1F5FC] drop-shadow-[0_2px_18px_rgba(3,6,18,0.85)] sm:pl-[0.28em] sm:tracking-[0.28em]"
        >
          {STELLARIS_LETTERS.map((letter, idx) => (
            <motion.span
              key={idx}
              aria-hidden="true"
              initial={
                shouldReduceMotion
                  ? { opacity: 0, x: 0, filter: 'none' }
                  : { opacity: 0, x: -18, filter: 'blur(3px)' }
              }
              animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
              transition={
                shouldReduceMotion
                  ? { duration: 0.25, delay: 0.05 }
                  : {
                      duration: 0.7,
                      delay: 0.4 + idx * 0.13,
                      ease: [0.16, 1, 0.3, 1],
                    }
              }
              className="relative inline-block"
            >
              {!shouldReduceMotion && (
                <motion.span
                  aria-hidden="true"
                  initial={{ opacity: 0, scaleX: 0.7 }}
                  animate={{ opacity: [0, 0.42, 0], scaleX: [0.7, 1.15, 0.9] }}
                  transition={{
                    duration: 0.75,
                    delay: 0.4 + idx * 0.13,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className="pointer-events-none absolute inset-y-1 -left-2 right-0 rounded-full bg-[#DCEBFF]/20 blur-md"
                />
              )}
              <span className="relative">{letter}</span>
            </motion.span>
          ))}
        </h1>

        {/* Зафиксированный по высоте слот под логотипом для бесшовного перехода кнопка -> слоган */}
        <div className="intro-hero-slot relative mt-8 flex min-h-[56px] w-full items-center justify-center sm:mt-10">
          <AnimatePresence mode="wait">
            {!hasEntered ? (
              <motion.button
                key="enter-universe-btn"
                type="button"
                disabled={hasEntered}
                onClick={handleEnterUniverse}
                initial={shouldReduceMotion ? { opacity: 0, y: 0 } : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={
                  shouldReduceMotion
                    ? { opacity: 0, transition: { duration: 0.2 } }
                    : { opacity: 0, y: -6, transition: { duration: 0.4, ease: [0.16, 1, 0.3, 1] } }
                }
                transition={
                  shouldReduceMotion
                    ? { duration: 0.25, delay: 0.15 }
                    : { duration: 0.75, delay: 2.05, ease: [0.16, 1, 0.3, 1] }
                }
                className="min-h-[44px] cursor-pointer whitespace-nowrap rounded-md border border-[#65C7FF]/45 bg-[#090F1E]/85 px-6 py-2.5 text-sm font-medium tracking-[0.14em] text-[#F1F5FC] shadow-[0_4px_24px_rgba(3,6,18,0.65)] backdrop-blur-sm transition-colors duration-200 hover:border-[#65C7FF] hover:bg-[#101A2D]/90 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#65C7FF] [@media(max-height:520px)]:min-h-[40px] [@media(max-height:520px)]:py-2"
              >
                Войти во Вселенную
              </motion.button>
            ) : (
              <motion.p
                key="intro-tagline"
                initial={shouldReduceMotion ? { opacity: 0, y: 0 } : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={
                  shouldReduceMotion
                    ? { duration: 0.25, delay: 0.05 }
                    : { duration: 0.85, delay: 0.3, ease: [0.16, 1, 0.3, 1] }
                }
                className="font-mono text-xs tracking-[0.26em] text-[#65C7FF] sm:text-sm"
              >
                ВСЕЛЕННАЯ БЕЗ ГРАНИЦ
              </motion.p>
            )}
          </AnimatePresence>
        </div>
      </div>
    </motion.div>
  );
}
