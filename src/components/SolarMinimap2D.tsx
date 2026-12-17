import type { MutableRefObject } from 'react';
import { ChevronDown, Map as MapIcon } from 'lucide-react';
import type { BodyPositionsXZ, StarSystemConfig } from '../utils/expeditionTypes';
import type { MinimapFrameSnapshot } from '../utils/solarFreeCamera';

const SVG_SIZE = 220;
const SVG_CENTER = 110;
const SVG_MAX_R = 102;

export function mapWorldRadiusToSvg(worldR: number, maxRadius: number = 900): number {
  if (worldR <= 0) return 0;
  const norm = Math.min(1, worldR / Math.max(1, maxRadius));
  return 10 + (SVG_MAX_R - 10) * Math.pow(norm, 0.72);
}

export interface MinimapDomRefs {
  bodyGroups: Partial<Record<string, SVGGElement | null>>;
  cameraGroup: SVGGElement | null;
  cameraCone: SVGPathElement | null;
  lastValidHeadingDeg: number;
}

export function updateMinimapDomNodes(
  refs: MinimapDomRefs,
  snapshot: MinimapFrameSnapshot,
  bodyPositions: BodyPositionsXZ,
  systemConfig: StarSystemConfig
): void {
  const maxRadius = systemConfig.boundaryConfig.maxRadius;

  // 1. Позиции всех тел активной системы в реальном времени (прямая мутация SVG без React setState)
  const bodies = systemConfig.bodies;
  for (let i = 0; i < bodies.length; i += 1) {
    const id = bodies[i].id;
    const node = refs.bodyGroups[id];
    const pos = bodyPositions[id];
    if (!node || !pos) continue;

    const rWorld = Math.hypot(pos.x, pos.z);
    if (rWorld < 1e-4) {
      node.setAttribute('transform', `translate(${SVG_CENTER} ${SVG_CENTER})`);
      continue;
    }
    const rSvg = mapWorldRadiusToSvg(rWorld, maxRadius);
    const sx = SVG_CENTER + (pos.x / rWorld) * rSvg;
    const sz = SVG_CENTER + (pos.z / rWorld) * rSvg;
    node.setAttribute('transform', `translate(${sx.toFixed(1)} ${sz.toFixed(1)})`);
  }

  // 2. Позиция и конус направления взгляда камеры
  if (refs.cameraGroup) {
    const camRWorld = Math.hypot(snapshot.camX, snapshot.camZ);
    let camSx = SVG_CENTER;
    let camSz = SVG_CENTER;
    if (camRWorld >= 1e-4) {
      const camRSvg = mapWorldRadiusToSvg(Math.min(camRWorld, maxRadius), maxRadius);
      camSx = SVG_CENTER + (snapshot.camX / camRWorld) * camRSvg;
      camSz = SVG_CENTER + (snapshot.camZ / camRWorld) * camRSvg;
    }

    let headingDeg = refs.lastValidHeadingDeg;
    if (snapshot.horizLen >= 0.05) {
      const nx = snapshot.dirX / snapshot.horizLen;
      const nz = snapshot.dirZ / snapshot.horizLen;
      headingDeg = (Math.atan2(nx, -nz) * 180) / Math.PI;
      refs.lastValidHeadingDeg = headingDeg;
    } else {
      const fx = -Math.sin(snapshot.fallbackYaw);
      const fz = -Math.cos(snapshot.fallbackYaw);
      if (Number.isFinite(fx) && Number.isFinite(fz)) {
        headingDeg = (Math.atan2(fx, -fz) * 180) / Math.PI;
        refs.lastValidHeadingDeg = headingDeg;
      }
    }

    refs.cameraGroup.setAttribute(
      'transform',
      `translate(${camSx.toFixed(1)} ${camSz.toFixed(1)}) rotate(${headingDeg.toFixed(1)})`
    );

    if (refs.cameraCone) {
      const coneScaleY =
        snapshot.horizLen < 0.25 ? Math.max(0.32, snapshot.horizLen / 0.25) : 1;
      refs.cameraCone.setAttribute('transform', `scale(1 ${coneScaleY.toFixed(2)})`);
    }
  }
}

interface SolarMinimap2DProps {
  systemConfig: StarSystemConfig;
  selectedBodyId: string;
  isOpen: boolean;
  onToggleOpen: () => void;
  onSelectBody: (id: string) => void;
  domRefs: MutableRefObject<MinimapDomRefs>;
}

export function SolarMinimap2D({
  systemConfig,
  selectedBodyId,
  isOpen,
  onToggleOpen,
  onSelectBody,
  domRefs,
}: SolarMinimap2DProps) {
  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={onToggleOpen}
        onPointerDown={(e) => e.stopPropagation()}
        aria-expanded="false"
        aria-label="Развернуть 2D-карту системы"
        className="pointer-events-auto inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border border-[#24334A] bg-[#090F1E]/92 px-3 py-2 text-xs font-semibold text-[#F1F5FC] transition-colors hover:border-[#65C7FF]/60 focus-visible:outline-2 focus-visible:outline-[#65C7FF]"
      >
        <MapIcon className="h-4 w-4 text-[#55E6D0]" />
        <span>Карта</span>
      </button>
    );
  }

  const maxRadius = systemConfig.boundaryConfig.maxRadius;
  const beltConfig = systemConfig.beltConfig;
  const beltInnerSvg = beltConfig ? mapWorldRadiusToSvg(beltConfig.innerRadius, maxRadius) : 0;
  const beltOuterSvg = beltConfig ? mapWorldRadiusToSvg(beltConfig.outerRadius, maxRadius) : 0;
  const beltMidSvg = (beltInnerSvg + beltOuterSvg) * 0.5;
  const beltWidthSvg = Math.max(4, beltOuterSvg - beltInnerSvg);

  return (
    <section
      aria-label={`Интерактивная 2D-миникарта: ${systemConfig.name}`}
      onPointerDown={(e) => e.stopPropagation()}
      className="pointer-events-auto w-[176px] overflow-hidden rounded-xl border border-[#24334A] bg-[#090F1E]/92 p-2 sm:w-[208px]"
    >
      <div className="mb-1 flex items-center justify-between px-1">
        <span className="truncate font-mono text-[10px] font-semibold uppercase tracking-wider text-[#55E6D0]">
          {systemConfig.minimapTitle}
        </span>
        <button
          type="button"
          onClick={onToggleOpen}
          aria-expanded="true"
          aria-label="Свернуть карту"
          className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-[#9BAAC0] transition-colors hover:bg-[#101A2D] hover:text-[#F1F5FC] focus-visible:outline-2 focus-visible:outline-[#65C7FF]"
        >
          <ChevronDown className="h-4 w-4" />
        </button>
      </div>

      <svg
        viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
        className="block h-auto w-full select-none"
        role="img"
        aria-label={`Схема орбит: ${systemConfig.name}`}
      >
        <circle
          cx={SVG_CENTER}
          cy={SVG_CENTER}
          r={SVG_MAX_R}
          fill="#050812"
          stroke="#1D2D44"
          strokeDasharray="3 4"
          strokeWidth="1"
        />

        {/* Опциональный пояс астероидов/Койпера */}
        {beltConfig && (
          <circle
            cx={SVG_CENTER}
            cy={SVG_CENTER}
            r={beltMidSvg}
            fill="none"
            stroke="#5E7B9C"
            strokeOpacity="0.18"
            strokeWidth={beltWidthSvg}
            strokeDasharray="2 3"
          />
        )}

        {/* Схематичные орбиты планет */}
        {systemConfig.bodies.map((body) => {
          if (body.isStar || body.orbitRadius <= 0) return null;
          const rSvg = mapWorldRadiusToSvg(body.orbitRadius, maxRadius);
          const isSelected = body.id === selectedBodyId;
          return (
            <circle
              key={`mini-orbit-${systemConfig.id}-${body.id}`}
              cx={SVG_CENTER}
              cy={SVG_CENTER}
              r={rSvg}
              fill="none"
              stroke={isSelected ? '#65C7FF' : '#24334A'}
              strokeOpacity={isSelected ? 0.85 : 0.65}
              strokeWidth={isSelected ? 1.2 : 0.8}
            />
          );
        })}

        {/* Небесные тела (кликабельные маркеры, обновляются через ref) */}
        {systemConfig.bodies.map((body) => {
          const isSelected = body.id === selectedBodyId;
          const rMarker = body.isStar ? 6 : body.visualRadius >= 6 ? 4 : 3;
          return (
            <g
              key={`mini-body-${systemConfig.id}-${body.id}`}
              ref={(el) => {
                domRefs.current.bodyGroups[body.id] = el;
              }}
              transform={`translate(${SVG_CENTER} ${SVG_CENTER})`}
              onClick={() => onSelectBody(body.id)}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              aria-label={`Перелететь к ${body.name}`}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectBody(body.id);
                }
              }}
            >
              <circle r={10} fill="transparent" />
              {isSelected && (
                <circle
                  r={rMarker + 3.5}
                  fill="none"
                  stroke="#65C7FF"
                  strokeWidth="1.3"
                />
              )}
              <circle
                r={rMarker}
                fill={body.color}
                stroke="#050812"
                strokeWidth="0.9"
              />
            </g>
          );
        })}

        {/* Маркер камеры + конус направления взгляда */}
        <g
          ref={(el) => {
            domRefs.current.cameraGroup = el;
          }}
          transform={`translate(${SVG_CENTER} ${SVG_CENTER + 46})`}
          className="pointer-events-none"
        >
          <path
            ref={(el) => {
              domRefs.current.cameraCone = el;
            }}
            d="M 0 0 L -11 -26 A 28 28 0 0 1 11 -26 Z"
            fill="#55E6D0"
            fillOpacity="0.28"
          />
          <circle r="3.4" fill="#F1F5FC" stroke="#55E6D0" strokeWidth="1.4" />
        </g>
      </svg>
    </section>
  );
}
