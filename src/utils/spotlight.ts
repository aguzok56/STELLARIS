import type { PointerEvent } from 'react';

interface Coords {
  clientX: number;
  clientY: number;
}

const pendingCoords = new WeakMap<HTMLElement, Coords>();
const pendingFrames = new WeakMap<HTMLElement, number>();

function isReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  );
}

function applySpotlight(el: HTMLElement, clientX: number, clientY: number, opacity?: string) {
  const rect = el.getBoundingClientRect();
  const x = clientX - rect.left;
  const y = clientY - rect.top;

  el.style.setProperty('--spotlight-x', `${x.toFixed(1)}px`);
  el.style.setProperty('--spotlight-y', `${y.toFixed(1)}px`);
  if (opacity !== undefined) {
    el.style.setProperty('--spotlight-opacity', opacity);
  }
}

function cancelScheduledFrame(el: HTMLElement) {
  const frameId = pendingFrames.get(el);
  if (frameId !== undefined) {
    window.cancelAnimationFrame(frameId);
    pendingFrames.delete(el);
  }
  pendingCoords.delete(el);
}

export const spotlightHandlers = {
  onPointerEnter: (e: PointerEvent<HTMLElement>) => {
    if (e.pointerType !== 'mouse' || isReducedMotion()) return;
    const el = e.currentTarget;
    cancelScheduledFrame(el);
    applySpotlight(el, e.clientX, e.clientY, '1');
  },

  onPointerMove: (e: PointerEvent<HTMLElement>) => {
    if (e.pointerType !== 'mouse' || isReducedMotion()) return;
    const el = e.currentTarget;
    pendingCoords.set(el, { clientX: e.clientX, clientY: e.clientY });

    if (pendingFrames.has(el)) return;

    const frameId = window.requestAnimationFrame(() => {
      pendingFrames.delete(el);
      const latest = pendingCoords.get(el);
      if (!latest) return;
      pendingCoords.delete(el);
      applySpotlight(el, latest.clientX, latest.clientY, '1');
    });

    pendingFrames.set(el, frameId);
  },

  onPointerLeave: (e: PointerEvent<HTMLElement>) => {
    if (e.pointerType !== 'mouse') return;
    const el = e.currentTarget;
    cancelScheduledFrame(el);
    el.style.setProperty('--spotlight-opacity', '0');
  },
};
