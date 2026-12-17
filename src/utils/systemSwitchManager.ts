import type {
  AtomicSystemCommitPayload,
  BodyPositionsXZ,
  ExpeditionSceneHandle,
  ExpeditionTextureLease,
  QualityTier,
  StarSystemConfig,
  SystemHandle,
} from './expeditionTypes';
import type { PlanetTextureBundle } from './planetTextures';
import { purgeUnusedExpeditionTextures } from './solarTextureWarmup';

export interface SwitchSystemDeps {
  createScene: (config: StarSystemConfig, tier: QualityTier) => ExpeditionSceneHandle;
  createTextureLease: (config: StarSystemConfig) => ExpeditionTextureLease;
  purgeUnusedTextures?: () => number;
}

export interface SwitchSystemPrepareOptions {
  /**
   * Если задано > 0, Commit ожидает завершения асинхронного прогрева (или минимального числа тел)
   * либо принудительного вызова markPendingReady / autoCommitOnReady.
   * По умолчанию (0) pending готов к Commit сразу после успешного Prepare (при этом оставшиеся текстуры
   * продолжают загружаться и принимаются по правилу A после Commit).
   */
  waitForReadyBodyCount?: number;
  initialSelectedBodyId?: string;
}

export function createBodyPositionsXZ(config: StarSystemConfig): BodyPositionsXZ {
  const out: BodyPositionsXZ = {};
  for (let i = 0; i < config.bodies.length; i += 1) {
    out[config.bodies[i].id] = { x: 0, z: 0 };
  }
  return out;
}

/**
 * Транзакционный менеджер переключения звёздных систем.
 * Реализует конечный автомат:
 *   pending ──(Commit)──▶ active ──(замена)──▶ retired ──(Cleanup)──▶ disposed
 *      └──(Ошибка / Отмена / Новое переключение до Commit)──▶ retired (rollback) ──▶ disposed
 * и разделённые правила A/B проверки асинхронных callback прогрева текстур.
 */
export class SystemSwitchManager {
  private activeHandle: SystemHandle | null = null;
  private pendingHandle: SystemHandle | null = null;
  private pendingReadyToCommit = false;
  private pendingSelectedBodyId: string | null = null;
  private currentTransactionToken = 0;
  private nextGenerationToken = 0;
  private readonly deps: SwitchSystemDeps;
  private readonly purgeFn: () => number;

  constructor(deps: SwitchSystemDeps) {
    this.deps = deps;
    this.purgeFn = deps.purgeUnusedTextures ?? purgeUnusedExpeditionTextures;
  }

  getActiveHandle(): SystemHandle | null {
    return this.activeHandle;
  }

  getPendingHandle(): SystemHandle | null {
    return this.pendingHandle;
  }

  getCurrentTransactionToken(): number {
    return this.currentTransactionToken;
  }

  isPendingReadyToCommit(): boolean {
    return this.pendingHandle !== null && this.pendingReadyToCommit;
  }

  /**
   * Правило A (active) и Правило B (pending) проверки принадлежности асинхронного callback.
   * Принципиально: в правиле B generationToken pendingHandle НЕ сравнивается с activeHandle.generationToken.
   */
  isWarmupCallbackValid(
    ownerHandle: SystemHandle,
    expectedTransactionToken: number,
    expectedGenerationToken: number,
    lease: ExpeditionTextureLease
  ): boolean {
    if (lease.isReleased()) {
      return false;
    }

    // A. Callback активной системы
    if (ownerHandle === this.activeHandle) {
      return (
        ownerHandle.state === 'active' &&
        ownerHandle.generationToken === expectedGenerationToken
      );
    }

    // B. Callback подготавливаемой системы
    if (ownerHandle === this.pendingHandle) {
      return (
        ownerHandle.state === 'pending' &&
        this.currentTransactionToken === expectedTransactionToken &&
        ownerHandle.generationToken === expectedGenerationToken
      );
    }

    return false;
  }

  private disposeHandleResources(handle: SystemHandle): void {
    if (handle.state === 'disposed') return;
    handle.state = 'retired';
    handle.textureLease.release();
    handle.sceneHandle.dispose();
    handle.state = 'disposed';
  }

  private startLeaseWarmup(
    handle: SystemHandle,
    tier: QualityTier,
    maxAnisotropy: number,
    waitForReadyBodyCount: number
  ): void {
    const expectedTransactionToken = handle.transactionToken;
    const expectedGenerationToken = handle.generationToken;
    const lease = handle.textureLease;
    let deliveredCount = 0;

    lease.startWarmup(
      tier,
      maxAnisotropy,
      (bodyId, bundle) => {
        if (
          !this.isWarmupCallbackValid(
            handle,
            expectedTransactionToken,
            expectedGenerationToken,
            lease
          )
        ) {
          return;
        }
        handle.sceneHandle.applyTextureBundle(bodyId, bundle as PlanetTextureBundle);
        deliveredCount += 1;
        if (
          handle === this.pendingHandle &&
          waitForReadyBodyCount > 0 &&
          deliveredCount >= waitForReadyBodyCount
        ) {
          this.pendingReadyToCommit = true;
        }
      },
      () => {
        if (
          !this.isWarmupCallbackValid(
            handle,
            expectedTransactionToken,
            expectedGenerationToken,
            lease
          )
        ) {
          return;
        }
        if (handle === this.pendingHandle) {
          this.pendingReadyToCommit = true;
        }
      }
    );
  }

  /**
   * Монтирует первичную активную систему (обычно Солнечную) при открытии экспедиции.
   */
  mountInitialSystem(
    config: StarSystemConfig,
    tier: QualityTier,
    maxAnisotropy: number
  ): SystemHandle {
    this.disposeAll();

    const transactionToken = ++this.currentTransactionToken;
    const generationToken = ++this.nextGenerationToken;
    const sceneHandle = this.deps.createScene(config, tier);
    const textureLease = this.deps.createTextureLease(config);

    const handle: SystemHandle = {
      systemId: config.id,
      state: 'active',
      transactionToken,
      generationToken,
      config,
      sceneHandle,
      bodyPositions: createBodyPositionsXZ(config),
      textureLease,
    };

    this.activeHandle = handle;
    this.startLeaseWarmup(handle, tier, maxAnisotropy, 0);
    return handle;
  }

  /**
   * Инициирует транзакционный Prepare новой системы без прерывания активной системы.
   * Если предыдущая pending-транзакция ещё не завершилась, она атомарно откатывается (инвалидируется
   * только pendingHandle, activeHandle и его прогрев не затрагиваются).
   * Если Prepare падает с ошибкой — выполняется Rollback без потери активной системы.
   */
  switchSystem(
    nextConfig: StarSystemConfig,
    tier: QualityTier,
    maxAnisotropy: number,
    options: SwitchSystemPrepareOptions = {}
  ): { ok: true; pendingHandle: SystemHandle } | { ok: false; error: unknown } {
    if (this.pendingHandle) {
      this.rollbackPending();
    }

    const txToken = ++this.currentTransactionToken;
    const genToken = ++this.nextGenerationToken;
    const waitForReadyBodyCount = options.waitForReadyBodyCount ?? 0;

    let sceneHandle: ExpeditionSceneHandle | null = null;
    let textureLease: ExpeditionTextureLease | null = null;

    try {
      sceneHandle = this.deps.createScene(nextConfig, tier);
      textureLease = this.deps.createTextureLease(nextConfig);

      const pending: SystemHandle = {
        systemId: nextConfig.id,
        state: 'pending',
        transactionToken: txToken,
        generationToken: genToken,
        config: nextConfig,
        sceneHandle,
        bodyPositions: createBodyPositionsXZ(nextConfig),
        textureLease,
      };

      this.pendingHandle = pending;
      this.pendingReadyToCommit = waitForReadyBodyCount <= 0;
      const requestedBody = options.initialSelectedBodyId;
      const hasRequested =
        requestedBody !== undefined &&
        nextConfig.bodies.some((b) => b.id === requestedBody);
      this.pendingSelectedBodyId = hasRequested
        ? requestedBody!
        : nextConfig.primaryStarId;

      this.startLeaseWarmup(pending, tier, maxAnisotropy, waitForReadyBodyCount);
      return { ok: true, pendingHandle: pending };
    } catch (error) {
      // Ошибка во время Prepare: очищаем только ресурсы неудачной попытки, activeHandle не тронут
      this.currentTransactionToken += 1;
      try {
        textureLease?.release();
      } catch {
        // ignore
      }
      try {
        sceneHandle?.dispose();
      } catch {
        // ignore
      }
      if (this.pendingHandle && this.pendingHandle.transactionToken === txToken) {
        this.pendingHandle.state = 'disposed';
        this.pendingHandle = null;
      }
      this.pendingReadyToCommit = false;
      this.pendingSelectedBodyId = null;
      this.purgeFn();
      return { ok: false, error };
    }
  }

  /**
   * Позволяет явно отметить готовность pendingHandle к Commit (полезно при кастомных асинхронных тестах).
   */
  markPendingReady(): void {
    if (this.pendingHandle && this.pendingHandle.state === 'pending') {
      this.pendingReadyToCommit = true;
    }
  }

  /**
   * Откатывает текущую pending-транзакцию (или конкретный transactionToken), не затрагивая activeHandle.
   */
  rollbackPending(expectedTransactionToken?: number): boolean {
    if (!this.pendingHandle) return false;
    if (
      expectedTransactionToken !== undefined &&
      this.pendingHandle.transactionToken !== expectedTransactionToken
    ) {
      return false;
    }

    this.currentTransactionToken += 1;
    const victim = this.pendingHandle;
    this.pendingHandle = null;
    this.pendingReadyToCommit = false;
    this.pendingSelectedBodyId = null;

    this.disposeHandleResources(victim);
    this.purgeFn();
    return true;
  }

  /**
   * Атомарный Commit на границе кадра:
   * 1) prevActive -> retired, pending -> active, activeHandle = pending
   * 2) Возвращает синхронный AtomicSystemCommitPayload для единовременного обновления камеры и UI
   * 3) Выполняет Cleanup старого activeHandle (release lease, dispose scene, purge unused cache)
   */
  commitPendingOnFrameBoundary(): AtomicSystemCommitPayload | null {
    if (!this.pendingHandle || !this.pendingReadyToCommit) {
      return null;
    }

    const prevActive = this.activeHandle;
    const nextActive = this.pendingHandle;
    const selectedBodyId =
      this.pendingSelectedBodyId ?? nextActive.config.primaryStarId;

    this.pendingHandle = null;
    this.pendingReadyToCommit = false;
    this.pendingSelectedBodyId = null;

    if (prevActive && prevActive.state === 'active') {
      prevActive.state = 'retired';
    }
    nextActive.state = 'active';
    this.activeHandle = nextActive;

    const payload: AtomicSystemCommitPayload = {
      systemConfig: nextActive.config,
      selectedBodyId,
      generationToken: nextActive.generationToken,
      transactionToken: nextActive.transactionToken,
    };

    if (prevActive) {
      this.disposeHandleResources(prevActive);
      this.purgeFn();
    }

    return payload;
  }

  disposeAll(): void {
    this.currentTransactionToken += 1;
    if (this.pendingHandle) {
      const p = this.pendingHandle;
      this.pendingHandle = null;
      this.pendingReadyToCommit = false;
      this.pendingSelectedBodyId = null;
      this.disposeHandleResources(p);
    }
    if (this.activeHandle) {
      const a = this.activeHandle;
      this.activeHandle = null;
      this.disposeHandleResources(a);
    }
    this.purgeFn();
  }
}
