import "client-only";

export type PersistSource = "auto" | "manual";

export type PersistPhaseEvent = {
  id: string;
  phase: "saving" | "saved" | "failed";
  source: PersistSource;
};

interface DebouncedPersisterOptions<T> {
  idleMs: number;
  getId: (item: T) => string;
  snapshot: (item: T) => string;
  save: (item: T, options?: { keepalive?: boolean }) => Promise<void>;
  onBeforeSave?: (item: T) => void;
  onEvent?: (event: PersistPhaseEvent) => void;
  onError?: (error: unknown) => void;
}

/**
 * 通用防抖 + 串行队列持久化器（供简历与 AI 对话共用）：
 * - 用 Promise Map 替代轮询等待；
 * - keepalive 卸载冲刷做同快照去重，避免 pagehide + visibilitychange 并发连发多份 PUT。
 */
export function createDebouncedPersister<T>(
  options: DebouncedPersisterOptions<T>,
) {
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  const lastSavedSnapshot = new Map<string, string>();
  const lastKeepaliveSnapshot = new Map<string, string>();
  const inFlight = new Map<string, Promise<boolean>>();
  const queued = new Map<string, T>();

  const isDirty = (item: T) =>
    lastSavedSnapshot.get(options.getId(item)) !== options.snapshot(item);

  const markSaved = (item: T) => {
    const id = options.getId(item);
    const snap = options.snapshot(item);
    lastSavedSnapshot.set(id, snap);
    lastKeepaliveSnapshot.delete(id);
  };

  const markDirty = (id: string) => {
    lastSavedSnapshot.delete(id);
    lastKeepaliveSnapshot.delete(id);
  };

  const forget = (id: string) => {
    const pending = timers.get(id);
    if (pending) clearTimeout(pending);
    timers.delete(id);
    lastSavedSnapshot.delete(id);
    lastKeepaliveSnapshot.delete(id);
    queued.delete(id);
  };

  const waitIdle = async (id: string) => {
    let active = inFlight.get(id);
    while (active) {
      await active;
      active = inFlight.get(id);
    }
  };

  const runPersist = (
    item: T,
    source: PersistSource = "auto",
    onError?: (error: unknown) => void,
  ): Promise<boolean> => {
    const id = options.getId(item);
    const snap = options.snapshot(item);
    options.onBeforeSave?.(item);

    if (lastSavedSnapshot.get(id) === snap) {
      return Promise.resolve(true);
    }

    const active = inFlight.get(id);
    if (active) {
      queued.set(id, item);
      return active;
    }

    const task = (async () => {
      options.onEvent?.({ id, phase: "saving", source });
      try {
        await options.save(item);
        lastSavedSnapshot.set(id, snap);
        lastKeepaliveSnapshot.delete(id);
        options.onEvent?.({ id, phase: "saved", source });
        return true;
      } catch (error) {
        options.onEvent?.({ id, phase: "failed", source });
        onError?.(error);
        options.onError?.(error);
        return false;
      } finally {
        inFlight.delete(id);
        const next = queued.get(id);
        if (next) {
          queued.delete(id);
          if (isDirty(next)) {
            void runPersist(next, "auto", onError);
          }
        }
      }
    })();

    inFlight.set(id, task);
    return task;
  };

  const schedule = (item: T, onError?: (error: unknown) => void) => {
    if (!isDirty(item)) return;
    const id = options.getId(item);
    const pending = timers.get(id);
    if (pending) clearTimeout(pending);
    timers.set(
      id,
      setTimeout(() => {
        timers.delete(id);
        void runPersist(item, "auto", onError);
      }, options.idleMs),
    );
  };

  const flush = async (
    item: T,
    flushOptions?: {
      keepalive?: boolean;
      source?: PersistSource;
      onError?: (error: unknown) => void;
    },
  ): Promise<boolean> => {
    const id = options.getId(item);
    const pending = timers.get(id);
    if (pending) clearTimeout(pending);
    timers.delete(id);

    const snap = options.snapshot(item);
    if (lastSavedSnapshot.get(id) === snap) {
      if (!flushOptions?.keepalive) {
        await waitIdle(id);
      }
      return true;
    }

    if (flushOptions?.keepalive) {
      // 同一快照在页面隐藏/卸载连续事件中只发一次 keepalive 请求
      if (lastKeepaliveSnapshot.get(id) === snap) return true;
      lastKeepaliveSnapshot.set(id, snap);
      options.onBeforeSave?.(item);
      try {
        await options.save(item, { keepalive: true });
        lastSavedSnapshot.set(id, snap);
        lastKeepaliveSnapshot.delete(id);
        return true;
      } catch (error) {
        lastKeepaliveSnapshot.delete(id);
        flushOptions.onError?.(error);
        return false;
      }
    }

    await waitIdle(id);
    if (!isDirty(item)) return true;
    return runPersist(
      item,
      flushOptions?.source ?? "auto",
      flushOptions?.onError,
    );
  };

  return {
    isDirty,
    markSaved,
    markDirty,
    forget,
    schedule,
    flush,
  };
}
