import type { CelestialBodyId } from '../data/stellarisData';
import type { ExpeditionTextureLease, QualityTier, StarSystemId } from './expeditionTypes';
import {
  buildPlanetTextureBundle,
  disposeTextureBundle,
  type PlanetTextureBundle,
} from './planetTextures';

export interface TextureGenerationMetric {
  systemId: StarSystemId;
  bodyId: string;
  textureType: string;
  width: number;
  height: number;
  durationMs: number;
  fromCache: boolean;
}

export interface TextureCacheEntry {
  key: string;
  systemId: StarSystemId;
  bodyId: string;
  textureType: string;
  width: number;
  height: number;
  bundle: PlanetTextureBundle;
  refCount: number;
  disposed: boolean;
  durationMs: number;
  disposeFn: (bundle: PlanetTextureBundle) => void;
}

export type TextureBundleBuilder = (
  bodyId: string,
  width: number,
  height: number,
  maxAnisotropy: number,
  systemId: StarSystemId,
  textureType: string
) => PlanetTextureBundle | Promise<PlanetTextureBundle>;

export interface SceneTextureLeaseOptions {
  systemId?: StarSystemId;
  textureType?: string;
  bodyIds?: string[];
  buildBundle?: TextureBundleBuilder;
  disposeBundle?: (bundle: PlanetTextureBundle) => void;
}

// Единоличный владелец кеша общих текстур 3D-экспедиции
const textureCache = new Map<string, TextureCacheEntry>();
const disposedBundles = new WeakSet<PlanetTextureBundle>();

const DEFAULT_SOLAR_PRIORITY_ORDER: CelestialBodyId[] = [
  'sun',
  'earth',
  'saturn',
  'jupiter',
  'mars',
  'venus',
  'uranus',
  'neptune',
  'mercury',
];

function getResolutionForTier(tier: QualityTier): { width: number; height: number } {
  return tier === 'low' ? { width: 256, height: 128 } : { width: 512, height: 256 };
}

export function makeTextureCacheKey(
  systemId: StarSystemId,
  bodyId: string,
  textureType: string,
  width: number,
  height: number
): string {
  return `${systemId}:${bodyId}:${textureType}:${width}x${height}`;
}

function safeDisposeBundle(
  bundle: PlanetTextureBundle,
  disposeFn: (b: PlanetTextureBundle) => void = disposeTextureBundle
): boolean {
  if (disposedBundles.has(bundle)) {
    return false;
  }
  disposedBundles.add(bundle);
  disposeFn(bundle);
  return true;
}

function findExistingEntry(
  systemId: StarSystemId,
  bodyId: string,
  textureType: string,
  targetWidth: number,
  targetHeight: number
): TextureCacheEntry | undefined {
  const exact = textureCache.get(
    makeTextureCacheKey(systemId, bodyId, textureType, targetWidth, targetHeight)
  );
  if (exact && !exact.disposed) return exact;
  const highRes = textureCache.get(
    makeTextureCacheKey(systemId, bodyId, textureType, 512, 256)
  );
  if (highRes && !highRes.disposed) return highRes;
  return undefined;
}

export function getTextureLeaseCount(cacheKey: string): number {
  const entry = textureCache.get(cacheKey);
  return entry && !entry.disposed ? entry.refCount : 0;
}

export function isTextureEntryDisposed(cacheKey: string): boolean {
  const entry = textureCache.get(cacheKey);
  return entry ? entry.disposed : true;
}

export function getTextureCacheDiagnostics(): Array<{
  key: string;
  systemId: StarSystemId;
  bodyId: string;
  textureType: string;
  refCount: number;
  disposed: boolean;
}> {
  const list: Array<{
    key: string;
    systemId: StarSystemId;
    bodyId: string;
    textureType: string;
    refCount: number;
    disposed: boolean;
  }> = [];
  for (const entry of textureCache.values()) {
    list.push({
      key: entry.key,
      systemId: entry.systemId,
      bodyId: entry.bodyId,
      textureType: entry.textureType,
      refCount: entry.refCount,
      disposed: entry.disposed,
    });
  }
  return list;
}

/**
 * Освобождает ТОЛЬКО неиспользуемые текстуры (leaseCount === 0 && !disposed).
 * Никогда не удаляет и не вызывает dispose() для текстур с refCount > 0 или уже освобождённых.
 */
export function purgeUnusedExpeditionTextures(): number {
  let disposedCount = 0;
  for (const [key, entry] of textureCache.entries()) {
    if (entry.refCount <= 0) {
      if (!entry.disposed) {
        entry.disposed = true;
        if (safeDisposeBundle(entry.bundle, entry.disposeFn)) {
          disposedCount += 1;
        }
      }
      textureCache.delete(key);
    }
  }
  return disposedCount;
}

export type SceneTextureLease = ExpeditionTextureLease;

function defaultBuildBundle(
  bodyId: string,
  width: number,
  height: number,
  maxAnisotropy: number,
  systemId: StarSystemId,
  textureType: string
): PlanetTextureBundle {
  return buildPlanetTextureBundle(bodyId, width, height, maxAnisotropy, systemId, textureType);
}

export function createSceneTextureLease(
  options: SceneTextureLeaseOptions = {}
): ExpeditionTextureLease {
  const systemId: StarSystemId = options.systemId ?? 'solar';
  const textureType: string = options.textureType ?? 'standard';
  const priorityOrder: string[] = options.bodyIds ?? DEFAULT_SOLAR_PRIORITY_ORDER;
  const buildBundleFn: TextureBundleBuilder = options.buildBundle ?? defaultBuildBundle;
  const disposeBundleFn = options.disposeBundle ?? disposeTextureBundle;

  const heldEntries = new Set<TextureCacheEntry>();
  let released = false;
  let pendingIdleId: number | null = null;
  let pendingTimeoutId: ReturnType<typeof setTimeout> | null = null;

  const cancelScheduled = () => {
    const win =
      typeof window !== 'undefined'
        ? (window as Window & { cancelIdleCallback?: (id: number) => void })
        : null;
    if (win && pendingIdleId !== null && typeof win.cancelIdleCallback === 'function') {
      win.cancelIdleCallback(pendingIdleId);
      pendingIdleId = null;
    }
    if (pendingTimeoutId !== null) {
      clearTimeout(pendingTimeoutId);
      pendingTimeoutId = null;
    }
  };

  const holdEntry = (entry: TextureCacheEntry) => {
    if (released || entry.disposed) return;
    if (!heldEntries.has(entry)) {
      entry.refCount += 1;
      heldEntries.add(entry);
    }
  };

  const commitBuiltBundle = (
    bodyId: string,
    width: number,
    height: number,
    durationMs: number,
    bundle: PlanetTextureBundle,
    metrics: TextureGenerationMetric[],
    onBodyReady: (bodyId: string, b: PlanetTextureBundle, metric: TextureGenerationMetric) => void
  ) => {
    // Сцена/транзакция была отменена или lease уже освобождён до завершения генерации
    if (released) {
      const existingWhileReleased = findExistingEntry(
        systemId,
        bodyId,
        textureType,
        width,
        height
      );
      if (!existingWhileReleased || existingWhileReleased.bundle !== bundle) {
        safeDisposeBundle(bundle, disposeBundleFn);
      }
      return;
    }

    const key = makeTextureCacheKey(systemId, bodyId, textureType, width, height);
    const raced = textureCache.get(key);
    let entry: TextureCacheEntry;
    if (raced && !raced.disposed) {
      // Другой активный путь уже положил этот ключ в кеш
      if (raced.bundle !== bundle) {
        safeDisposeBundle(bundle, disposeBundleFn);
      }
      entry = raced;
    } else {
      entry = {
        key,
        systemId,
        bodyId,
        textureType,
        width,
        height,
        bundle,
        refCount: 0,
        disposed: false,
        durationMs,
        disposeFn: disposeBundleFn,
      };
      textureCache.set(key, entry);
    }

    holdEntry(entry);

    const metric: TextureGenerationMetric = {
      systemId,
      bodyId,
      textureType,
      width: entry.width,
      height: entry.height,
      durationMs,
      fromCache: false,
    };
    metrics.push(metric);
    onBodyReady(bodyId, entry.bundle, metric);
  };

  return {
    systemId,

    isReleased() {
      return released;
    },

    getHeldKeys() {
      return Array.from(heldEntries).map((e) => e.key);
    },

    startWarmup(tier, maxAnisotropy, onBodyReady, onAllReady) {
      cancelScheduled();
      if (released) return;

      const { width, height } = getResolutionForTier(tier);
      const metrics: TextureGenerationMetric[] = [];
      const queue: string[] = [];

      // 1. Немедленно отдаём уже закешированные текстуры с увеличением refCount
      for (let i = 0; i < priorityOrder.length; i += 1) {
        const bodyId = priorityOrder[i];
        const cached = findExistingEntry(systemId, bodyId, textureType, width, height);
        if (cached) {
          holdEntry(cached);
          const metric: TextureGenerationMetric = {
            systemId,
            bodyId,
            textureType,
            width: cached.width,
            height: cached.height,
            durationMs: 0,
            fromCache: true,
          };
          metrics.push(metric);
          onBodyReady(bodyId, cached.bundle, metric);
        } else {
          queue.push(bodyId);
        }
      }

      if (queue.length === 0) {
        onAllReady?.(metrics);
        return;
      }

      let index = 0;

      const scheduleNext = () => {
        if (released) return;
        const win =
          typeof window !== 'undefined'
            ? (window as Window & {
                requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
              })
            : null;
        if (win && typeof win.requestIdleCallback === 'function') {
          pendingIdleId = win.requestIdleCallback(processNext, { timeout: 120 });
        } else {
          pendingTimeoutId = setTimeout(processNext, 16);
        }
      };

      const finishOrAdvance = () => {
        if (released) return;
        if (index < queue.length) {
          scheduleNext();
        } else {
          onAllReady?.(metrics);
        }
      };

      const processNext = () => {
        pendingIdleId = null;
        pendingTimeoutId = null;
        if (released || index >= queue.length) {
          if (!released && index >= queue.length) {
            onAllReady?.(metrics);
          }
          return;
        }

        const bodyId = queue[index];
        index += 1;

        const existingNow = findExistingEntry(systemId, bodyId, textureType, width, height);
        if (existingNow) {
          holdEntry(existingNow);
          const metric: TextureGenerationMetric = {
            systemId,
            bodyId,
            textureType,
            width: existingNow.width,
            height: existingNow.height,
            durationMs: 0,
            fromCache: true,
          };
          metrics.push(metric);
          onBodyReady(bodyId, existingNow.bundle, metric);
          finishOrAdvance();
          return;
        }

        const t0 = performance.now();
        let result: PlanetTextureBundle | Promise<PlanetTextureBundle>;
        try {
          result = buildBundleFn(bodyId, width, height, maxAnisotropy, systemId, textureType);
        } catch {
          finishOrAdvance();
          return;
        }

        if (result && typeof (result as Promise<PlanetTextureBundle>).then === 'function') {
          (result as Promise<PlanetTextureBundle>).then(
            (resolvedBundle) => {
              const durationMs = performance.now() - t0;
              commitBuiltBundle(
                bodyId,
                width,
                height,
                durationMs,
                resolvedBundle,
                metrics,
                onBodyReady
              );
              finishOrAdvance();
            },
            () => {
              finishOrAdvance();
            }
          );
          return;
        }

        const durationMs = performance.now() - t0;
        commitBuiltBundle(
          bodyId,
          width,
          height,
          durationMs,
          result as PlanetTextureBundle,
          metrics,
          onBodyReady
        );
        finishOrAdvance();
      };

      // Первый шаг запускаем асинхронно, чтобы первый кадр WebGL показался мгновенно
      pendingTimeoutId = setTimeout(processNext, 16);
    },

    release() {
      if (released) return;
      released = true;
      cancelScheduled();
      for (const entry of heldEntries) {
        entry.refCount = Math.max(0, entry.refCount - 1);
      }
      heldEntries.clear();
    },
  };
}
