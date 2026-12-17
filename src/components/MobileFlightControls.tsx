import { useRef, useState } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';

interface MobileFlightControlsProps {
  onStickChange: (x: number, y: number) => void;
  onVerticalChange: (v: number) => void;
}

export function MobileFlightControls({
  onStickChange,
  onVerticalChange,
}: MobileFlightControlsProps) {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [upActive, setUpActive] = useState(false);
  const [downActive, setDownActive] = useState(false);

  const updateStickFromEvent = (clientX: number, clientY: number) => {
    const baseEl = baseRef.current;
    if (!baseEl) return;
    const rect = baseEl.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const maxRadius = rect.width * 0.36;

    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius && dist > 0) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }

    setKnobOffset({ x: dx, y: dy });
    // +X = вправо, +Y вверх на джойстике = движение вперёд (+1)
    onStickChange(dx / maxRadius, -dy / maxRadius);
  };

  const resetStick = () => {
    pointerIdRef.current = null;
    setKnobOffset({ x: 0, y: 0 });
    onStickChange(0, 0);
  };

  const releaseVertical = (dir: 'up' | 'down') => {
    if (dir === 'up') {
      setUpActive(false);
      onVerticalChange(downActive ? -1 : 0);
    } else {
      setDownActive(false);
      onVerticalChange(upActive ? 1 : 0);
    }
  };

  return (
    <div
      className="pointer-events-none flex items-end justify-between gap-4"
      aria-label="Сенсорное управление полётом"
    >
      {/* Виртуальный джойстик перемещения */}
      <div
        ref={baseRef}
        role="slider"
        aria-label="Джойстик движения"
        aria-valuetext="Управление направлением полёта"
        onPointerDown={(e) => {
          e.stopPropagation();
          pointerIdRef.current = e.pointerId;
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // ignore
          }
          updateStickFromEvent(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (pointerIdRef.current !== e.pointerId) return;
          e.stopPropagation();
          updateStickFromEvent(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (pointerIdRef.current !== e.pointerId) return;
          e.stopPropagation();
          resetStick();
        }}
        onPointerCancel={(e) => {
          if (pointerIdRef.current !== e.pointerId) return;
          e.stopPropagation();
          resetStick();
        }}
        onLostPointerCapture={() => {
          if (pointerIdRef.current !== null) {
            resetStick();
          }
        }}
        className="pointer-events-auto relative flex h-24 w-24 touch-none select-none items-center justify-center rounded-full border border-[#24334A] bg-[#090F1E]/85 sm:h-28 sm:w-28 [@media(max-height:460px)]:h-20 [@media(max-height:460px)]:w-20"
      >
        <div
          aria-hidden="true"
          className="h-10 w-10 rounded-full border border-[#65C7FF]/70 bg-[#101A2D]"
          style={{
            transform: `translate3d(${knobOffset.x.toFixed(1)}px, ${knobOffset.y.toFixed(1)}px, 0)`,
          }}
        />
      </div>

      {/* Кнопки подъёма / спуска */}
      <div className="pointer-events-auto flex flex-col gap-2">
        <button
          type="button"
          aria-label="Подъём вверх"
          onPointerDown={(e) => {
            e.stopPropagation();
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // ignore
            }
            setUpActive(true);
            setDownActive(false);
            onVerticalChange(1);
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
            releaseVertical('up');
          }}
          onPointerCancel={(e) => {
            e.stopPropagation();
            releaseVertical('up');
          }}
          onLostPointerCapture={() => releaseVertical('up')}
          className={`inline-flex min-h-[46px] min-w-[46px] touch-none select-none items-center justify-center rounded-xl border text-xs font-semibold transition-colors [@media(max-height:460px)]:min-h-[44px] [@media(max-height:460px)]:min-w-[44px] ${
            upActive
              ? 'border-[#65C7FF] bg-[#65C7FF] text-[#050812]'
              : 'border-[#24334A] bg-[#090F1E]/90 text-[#F1F5FC]'
          }`}
        >
          <ArrowUp className="h-5 w-5" />
        </button>

        <button
          type="button"
          aria-label="Спуск вниз"
          onPointerDown={(e) => {
            e.stopPropagation();
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // ignore
            }
            setDownActive(true);
            setUpActive(false);
            onVerticalChange(-1);
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
            releaseVertical('down');
          }}
          onPointerCancel={(e) => {
            e.stopPropagation();
            releaseVertical('down');
          }}
          onLostPointerCapture={() => releaseVertical('down')}
          className={`inline-flex min-h-[46px] min-w-[46px] touch-none select-none items-center justify-center rounded-xl border text-xs font-semibold transition-colors [@media(max-height:460px)]:min-h-[44px] [@media(max-height:460px)]:min-w-[44px] ${
            downActive
              ? 'border-[#65C7FF] bg-[#65C7FF] text-[#050812]'
              : 'border-[#24334A] bg-[#090F1E]/90 text-[#F1F5FC]'
          }`}
        >
          <ArrowDown className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}
