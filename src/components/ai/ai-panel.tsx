"use client";

import { Gauge, Pencil, Plus, Sparkles, Trash2 } from "lucide-react";
import type React from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { AiChat } from "@/components/ai/ai-chat";
import { AiChatMenu } from "@/components/ai/ai-chat-menu";
import { useCurrentUser } from "@/hooks/use-current-user";
import {
  flushThreadPersist,
  markThreadOpened,
  scheduleThreadPersist,
} from "@/lib/client/ai-thread-persist";
import {
  deleteRemoteThread,
  listRemoteThreads,
  readRemoteThread,
  renameRemoteThread,
} from "@/lib/client/ai-thread-remote";
import {
  AI_THREAD_LIMIT,
  AI_THREAD_TITLE_MAX,
  type AiChatTurn,
  type AiThread,
  type AiThreadSummary,
  sanitizeThreadTitle,
  titleFromMessages,
} from "@/lib/shared/ai-threads";
import { confirmDialog } from "@/store/confirm-dialog";
import { useSettingsDialog } from "@/store/settings-dialog";

export function AiPanel({
  trailingAction,
}: {
  trailingAction?: React.ReactNode;
} = {}) {
  const { status, user } = useCurrentUser();
  const [threads, setThreads] = useState<AiThreadSummary[]>([]);
  const [threadId, setThreadId] = useState<string | null>(null);
  const [viewKey, setViewKey] = useState("draft");
  const [messages, setMessages] = useState<AiChatTurn[]>([]);
  const [pending, setPending] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState("");
  const skipTitleSaveRef = useRef(false);
  const threadIdRef = useRef<string | null>(null);
  const threadCache = useRef(new Map<string, AiThread>());
  const manualTitled = useRef(new Set<string>());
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
    setEditingTitle(false);
  }, []);

  useEffect(() => {
    const flushActive = (keepalive: boolean) => {
      const id = threadIdRef.current;
      if (!id) return;
      const thread = threadCache.current.get(id);
      if (thread) flushThreadPersist(thread, persistError, { keepalive });
    };
    const onPageHide = () => flushActive(true);
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flushActive(true);
    };
    window.addEventListener("pagehide", onPageHide);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      document.removeEventListener("visibilitychange", onVisibility);
      flushActive(true);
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
      } catch (error) {
        if (stale()) return;
        toast.error(
          error instanceof Error ? error.message : "对话列表读不出来",
        );
        setThreads([]);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [status, user]);

  const commit = (next: AiChatTurn[]) => {
    epoch.current += 1;
    setMessages(next);
    if (next.length === 0) return;
    const id = threadIdRef.current ?? crypto.randomUUID();
    const existing = threadCache.current.get(id);
    const title = existing?.title || titleFromMessages(next);
    const thread: AiThread = {
      id,
      title,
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

  const handleTitleGenerated = useCallback(
    (rawTitle: string) => {
      const id = threadIdRef.current;
      if (!id || manualTitled.current.has(id)) return;
      const nextTitle = sanitizeThreadTitle(rawTitle);
      if (!nextTitle) return;
      const cached = threadCache.current.get(id);
      if (cached) {
        const updated: AiThread = {
          ...cached,
          title: nextTitle,
          updatedAt: Date.now(),
        };
        threadCache.current.set(id, updated);
        flushThreadPersist(updated, persistError);
      }
      setThreads((current) =>
        current.map((item) =>
          item.id === id ? { ...item, title: nextTitle } : item,
        ),
      );
    },
    [persistError],
  );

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
    setEditingTitle(false);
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

  const currentSummary = threads.find((thread) => thread.id === threadId);
  const currentTitle = currentSummary?.title ?? "";

  const startRename = () => {
    if (!threadId || pending) return;
    setTitleDraft(currentTitle);
    setEditingTitle(true);
  };

  const commitRename = async () => {
    if (skipTitleSaveRef.current) {
      skipTitleSaveRef.current = false;
      return;
    }
    setEditingTitle(false);
    const id = threadIdRef.current;
    if (!id) return;
    const nextTitle = sanitizeThreadTitle(titleDraft);
    if (!nextTitle || nextTitle === currentTitle) return;

    manualTitled.current.add(id);
    const cached = threadCache.current.get(id);
    if (cached) {
      const updated = { ...cached, title: nextTitle };
      threadCache.current.set(id, updated);
    }
    setThreads((current) =>
      current.map((item) =>
        item.id === id ? { ...item, title: nextTitle } : item,
      ),
    );
    try {
      await renameRemoteThread(id, nextTitle);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "标题暂时改不了");
    }
  };

  const removeThread = async (target: AiThreadSummary) => {
    if (pending) return;
    const ok = await confirmDialog({
      title: "删除对话",
      description: `「${target.title}」会被删除，此操作不可撤销。`,
      confirmLabel: "删除",
      destructive: true,
    });
    if (!ok) return;

    try {
      await deleteRemoteThread(target.id);
      threadCache.current.delete(target.id);
      manualTitled.current.delete(target.id);
      setThreads((current) => current.filter((item) => item.id !== target.id));
      if (threadIdRef.current === target.id) {
        threadIdRef.current = null;
        setThreadId(null);
        setMessages([]);
        setEditingTitle(false);
        setViewKey(crypto.randomUUID());
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "对话暂时删不掉");
    }
  };

  return (
    <div data-testid="ai-panel" className="flex h-full min-h-0 flex-1 flex-col">
      <div className="flex h-10 shrink-0 items-center gap-1 border-b border-slate-100 px-2.5">
        <Sparkles className="size-3.5 shrink-0 text-slate-700" />
        {editingTitle ? (
          <input
            value={titleDraft}
            maxLength={AI_THREAD_TITLE_MAX}
            autoFocus
            onChange={(event) => setTitleDraft(event.target.value)}
            onBlur={() => void commitRename()}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                event.currentTarget.blur();
              }
              if (event.key === "Escape") {
                skipTitleSaveRef.current = true;
                setEditingTitle(false);
              }
            }}
            className="h-6 min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-2 text-xs font-medium text-slate-900 outline-none focus:border-slate-500"
          />
        ) : threadId ? (
          <button
            type="button"
            disabled={pending}
            onClick={startRename}
            title="点击重命名对话"
            className="group/title flex min-w-0 flex-1 items-center gap-1 rounded-md px-1.5 py-1 text-left transition-colors hover:bg-slate-100 disabled:pointer-events-none cursor-pointer"
          >
            <span className="min-w-0 truncate text-xs font-medium text-slate-800">
              {currentTitle || "新对话"}
            </span>
            <Pencil className="size-3 shrink-0 text-slate-400 opacity-0 transition-opacity group-hover/title:opacity-100" />
          </button>
        ) : (
          <span className="min-w-0 flex-1 truncate px-1.5 text-xs font-medium text-slate-800">
            AI 助手
          </span>
        )}

        {currentSummary && !editingTitle ? (
          <button
            type="button"
            aria-label="删除当前对话"
            title="删除当前对话"
            disabled={pending}
            className="inline-flex size-6 items-center justify-center rounded-md text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:pointer-events-none disabled:opacity-40 cursor-pointer"
            onClick={() => void removeThread(currentSummary)}
          >
            <Trash2 className="size-3.5" />
          </button>
        ) : null}

        <button
          type="button"
          aria-label="余额"
          title="查看 AI 余额与充值"
          data-testid="ai-balance-button"
          className="inline-flex h-6 items-center gap-1 rounded-md px-1.5 text-[11px] font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          onClick={() => useSettingsDialog.getState().openDialog()}
        >
          <Gauge className="size-3.5 shrink-0 text-amber-600" />
          <span>余额</span>
        </button>

        <button
          type="button"
          aria-label="新对话"
          title="新对话"
          data-testid="ai-new-chat"
          disabled={pending}
          className="inline-flex size-6 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-800 disabled:pointer-events-none disabled:opacity-40 cursor-pointer"
          onClick={startNew}
        >
          <Plus className="size-3.5" />
        </button>

        <AiChatMenu
          pending={pending}
          threads={threads}
          activeId={threadId}
          onOpenThread={openThread}
          onDeleteThread={(thread) => void removeThread(thread)}
        />

        {trailingAction}
      </div>

      <AiChat
        key={viewKey}
        messages={messages}
        pending={pending}
        onMessages={commit}
        onPending={setPending}
        onTitleGenerated={handleTitleGenerated}
      />
    </div>
  );
}
