import "@/lib/client/require-browser";

import { saveRemoteThread } from "@/lib/client/ai-thread-remote";
import type { AiThread } from "@/lib/shared/ai-threads";

const THREAD_PERSIST_IDLE_MS = 3000;

const timers = new Map<string, ReturnType<typeof setTimeout>>();
const lastSavedSnapshot = new Map<string, string>();
const persistInFlight = new Set<string>();
const persistQueued = new Map<string, AiThread>();

function threadSnapshot(thread: AiThread) {
  return JSON.stringify(thread);
}

function isThreadDirty(thread: AiThread) {
  return lastSavedSnapshot.get(thread.id) !== threadSnapshot(thread);
}

export function markThreadOpened(thread: AiThread) {
  lastSavedSnapshot.set(thread.id, threadSnapshot(thread));
}

async function runThreadPersist(
  thread: AiThread,
  onError?: (error: unknown) => void,
) {
  const id = thread.id;
  if (!isThreadDirty(thread)) return;

  if (persistInFlight.has(id)) {
    persistQueued.set(id, thread);
    return;
  }

  persistInFlight.add(id);
  const snapshot = threadSnapshot(thread);
  try {
    await saveRemoteThread(thread);
    lastSavedSnapshot.set(id, snapshot);
  } catch (error) {
    onError?.(error);
  } finally {
    persistInFlight.delete(id);
    const queued = persistQueued.get(id);
    if (queued) {
      persistQueued.delete(id);
      if (isThreadDirty(queued)) void runThreadPersist(queued, onError);
    }
  }
}

export function scheduleThreadPersist(
  thread: AiThread,
  onError?: (error: unknown) => void,
) {
  if (!isThreadDirty(thread)) return;
  const id = thread.id;
  const pending = timers.get(id);
  if (pending) clearTimeout(pending);
  timers.set(
    id,
    setTimeout(() => {
      timers.delete(id);
      void runThreadPersist(thread, onError);
    }, THREAD_PERSIST_IDLE_MS),
  );
}

export function flushThreadPersist(
  thread: AiThread,
  onError?: (error: unknown) => void,
) {
  const id = thread.id;
  const pending = timers.get(id);
  if (pending) clearTimeout(pending);
  timers.delete(id);
  void runThreadPersist(thread, onError);
}