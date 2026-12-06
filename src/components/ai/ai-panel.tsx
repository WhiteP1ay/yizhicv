"use client";

import { Plus } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { AiChat } from "@/components/ai/ai-chat";
import { AiChatMenu } from "@/components/ai/ai-chat-menu";
import { Button } from "@/components/ui/button";
import { useCurrentUser } from "@/hooks/use-current-user";
import { type AiChatMode, readAiMode, writeAiMode } from "@/lib/client/ai-mode";
import {
  flushThreadPersist,
  markThreadOpened,
  scheduleThreadPersist,
} from "@/lib/client/ai-thread-persist";
import { listRemoteThreads, readRemoteThread } from "@/lib/client/ai-thread-remote";
import {
  AI_THREAD_LIMIT,
  type AiChatTurn,
  type AiThread,
  type AiThreadSummary,
  titleFromMessages,
} from "@/lib/shared/ai-threads";
import { useSettingsDialog } from "@/store/api-key-dialog";

function modeLabel(mode: AiChatMode | null) {
  if (mode === "byok") return "BYOK";
  if (mode === "platform") return "账号额度";
  return "AI";
}

export function AiPanel() {
  const { status, user } = useCurrentUser();
  const openSettings = useSettingsDialog((state) => state.openDialog);
  const [mode, setMode] = useState<AiChatMode | null>(null);
  const [ready, setReady] = useState(false);
  const [threads, setThreads] = useState<AiThreadSummary[]>([]);
  const [threadId, setThreadId] = useState<string | null>(null);
  const [viewKey, setViewKey] = useState("draft");
  const [messages, setMessages] = useState<AiChatTurn[]>([]);
  const [pending, setPending] = useState(false);
  const threadIdRef = useRef<string | null>(null);
  const threadCache = useRef(new Map<string, AiThread>());
  const epoch = useRef(0);
  const pendingWasTrue = useRef(false);

  const persistError = useCallback((error: unknown) => {
    toast.error(error instanceof Error ? error.message : "对话暂时存不下");
  }, []);

  const showThread = useCallback((thread: AiThread) => {
    threadCache.current.set(thread.id, thread);
    markThreadOpened(thread);
    threadIdRef.current = thread.id;
    setThreadId(thread.id);
    setMessages(thread.messages);
    setViewKey(thread.id);
  }, []);

  useEffect(() => {
    const flushActive = () => {
      const id = threadIdRef.current;
      if (!id) return;
      const thread = threadCache.current.get(id);
      if (thread) flushThreadPersist(thread, persistError);
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flushActive();
    };
    window.addEventListener("pagehide", flushActive);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", flushActive);
      document.removeEventListener("visibilitychange", onVisibility);
      flushActive();
    };
  }, [persistError]);

  useEffect(() => {
    if (pendingWasTrue.current && !pending) {
      const id = threadIdRef.current;
      if (id) {
        const thread = threadCache.current.get(id);
        if (thread) flushThreadPersist(thread, persistError);
      }
    }
    pendingWasTrue.current = pending;
  }, [pending, persistError]);

  useEffect(() => {
    if (status !== "ready" || !user) return;
    const ticket = epoch.current;
    let cancelled = false;
    const stale = () => cancelled || epoch.current !== ticket;

    void (async () => {
      try {
        const summaries = await listRemoteThreads();
        if (stale()) return;
        setThreads(summaries);
        setMode(readAiMode());
        setReady(true);
      } catch (error) {
        if (stale()) return;
        toast.error(error instanceof Error ? error.message : "对话列表读不出来");
        setThreads([]);
        setMode(readAiMode());
        setReady(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [status, user]);

  const choose = (next: AiChatMode) => {
    writeAiMode(next);
    setMode(next);
  };

  const commit = (next: AiChatTurn[]) => {
    epoch.current += 1;
    setMessages(next);
    if (next.length === 0) return;
    const id = threadIdRef.current ?? crypto.randomUUID();
    const thread: AiThread = {
      id,
      title: titleFromMessages(next),
      updatedAt: Date.now(),
      messages: next,
    };
    threadCache.current.set(id, thread);
    threadIdRef.current = id;
    setThreadId(id);
    const summary: AiThreadSummary = {
      id,
      title: thread.title,
      updatedAt: thread.updatedAt,
    };
    setThreads((current) =>
      [summary, ...current.filter((item) => item.id !== id)].slice(
        0,
        AI_THREAD_LIMIT,
      ),
    );
    scheduleThreadPersist(thread, persistError);
  };

  const startNew = () => {
    if (pending) return;
    const id = threadIdRef.current;
    if (id) {
      const thread = threadCache.current.get(id);
      if (thread) flushThreadPersist(thread, persistError);
    }
    threadIdRef.current = null;
    setThreadId(null);
    setMessages([]);
    setViewKey(crypto.randomUUID());
  };

  const openThread = (id: string) => {
    if (pending || id === threadIdRef.current) return;
    const cached = threadCache.current.get(id);
    if (cached) {
      epoch.current += 1;
      showThread(cached);
      return;
    }
    epoch.current += 1;
    const ticket = epoch.current;
    void readRemoteThread(id)
      .then((thread) => {
        if (!thread || epoch.current !== ticket) return;
        showThread(thread);
      })
      .catch((error) => {
        toast.error(error instanceof Error ? error.message : "对话读不出来");
      });
  };

  const currentTitle =
    threads.find((thread) => thread.id === threadId)?.title ?? "";

  return (
    <div data-testid="ai-panel" className="flex h-full min-h-0 flex-1 flex-col">
      <div className="flex h-8 shrink-0 items-center gap-1 border-b border-slate-100 px-1.5">
        <span className="min-w-0 flex-1 truncate px-1 text-xs font-medium text-slate-800">
          {currentTitle || "AI"}
        </span>
        {mode ? (
          <span className="shrink-0 text-[11px] text-slate-400">
            {modeLabel(mode)}
          </span>
        ) : null}
        <button
          type="button"
          aria-label="新对话"
          title="新对话"
          data-testid="ai-new-chat"
          disabled={!mode || pending}
          className="inline-flex size-6 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-800 disabled:pointer-events-none disabled:opacity-40"
          onClick={startNew}
        >
          <Plus className="size-3.5" />
        </button>
        <AiChatMenu
          mode={mode}
          pending={pending}
          threads={threads}
          activeId={threadId}
          onMode={choose}
          onOpenThread={openThread}
        />
      </div>

      {mode ? (
        <AiChat
          key={viewKey}
          mode={mode}
          messages={messages}
          pending={pending}
          onMessages={commit}
          onPending={setPending}
        />
      ) : ready ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-8">
          <Button
            type="button"
            variant="outline"
            className="w-full"
            data-testid="ai-byok"
            onClick={() => {
              choose("byok");
              openSettings();
            }}
          >
            BYOK
          </Button>
          <Button
            type="button"
            className="w-full"
            data-testid="ai-direct"
            onClick={() => choose("platform")}
          >
            账号额度
          </Button>
        </div>
      ) : (
        <div className="flex-1" />
      )}
    </div>
  );
}