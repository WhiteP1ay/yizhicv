import "client-only";

import { saveRemoteThread } from "@/lib/client/ai-thread-remote";
import { createDebouncedPersister } from "@/lib/client/debounced-persister";
import type { AiThread } from "@/lib/shared/ai-threads";

const persister = createDebouncedPersister<AiThread>({
  idleMs: 3000,
  getId: (thread) => thread.id,
  snapshot: (thread) => JSON.stringify(thread),
  save: (thread, options) => saveRemoteThread(thread, options),
});

export function markThreadOpened(thread: AiThread) {
  persister.markSaved(thread);
}

export function scheduleThreadPersist(
  thread: AiThread,
  onError?: (error: unknown) => void,
) {
  persister.schedule(thread, onError);
}

export function flushThreadPersist(
  thread: AiThread,
  onError?: (error: unknown) => void,
  options?: { keepalive?: boolean },
) {
  void persister.flush(thread, {
    keepalive: options?.keepalive,
    onError,
  });
}
