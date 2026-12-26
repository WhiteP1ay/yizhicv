"use client";

import { Check, History, Trash2 } from "lucide-react";
import { useState } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { AI_THREAD_PAGE, type AiThreadSummary } from "@/lib/shared/ai-threads";

export function AiChatMenu({
  pending,
  threads,
  activeId,
  onOpenThread,
  onDeleteThread,
}: {
  pending: boolean;
  threads: AiThreadSummary[];
  activeId: string | null;
  onOpenThread: (id: string) => void;
  onDeleteThread: (thread: AiThreadSummary) => void;
}) {
  const [visibleCount, setVisibleCount] = useState(AI_THREAD_PAGE);
  const visibleThreads = threads.slice(0, visibleCount);

  return (
    <DropdownMenu
      onOpenChange={(open) => {
        if (open) setVisibleCount(AI_THREAD_PAGE);
      }}
    >
      <DropdownMenuTrigger
        aria-label="历史对话"
        title="历史对话"
        data-testid="ai-chat-menu"
        className="inline-flex size-6 items-center justify-center rounded-md text-slate-500 outline-none hover:bg-slate-100 hover:text-slate-800 data-popup-open:bg-slate-100 cursor-pointer"
      >
        <History className="size-3.5" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60! min-w-60 text-xs">
        <DropdownMenuGroup>
          <DropdownMenuLabel>历史对话</DropdownMenuLabel>
          {visibleThreads.length === 0 ? (
            <DropdownMenuItem disabled className="text-xs text-slate-400">
              暂无对话
            </DropdownMenuItem>
          ) : (
            visibleThreads.map((thread) => (
              <DropdownMenuItem
                key={thread.id}
                className="group/thread flex items-center gap-1.5 text-xs"
                disabled={pending}
                data-testid="ai-thread"
                onClick={() => onOpenThread(thread.id)}
              >
                <span className="min-w-0 flex-1 truncate">{thread.title}</span>
                {thread.id === activeId ? (
                  <Check className="size-3.5 shrink-0 text-slate-500 group-hover/thread:hidden" />
                ) : null}
                <button
                  type="button"
                  aria-label={`删除对话 ${thread.title}`}
                  title="删除对话"
                  className="hidden shrink-0 rounded p-0.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 group-hover/thread:inline-flex cursor-pointer"
                  onClick={(event) => {
                    event.stopPropagation();
                    onDeleteThread(thread);
                  }}
                >
                  <Trash2 className="size-3" />
                </button>
              </DropdownMenuItem>
            ))
          )}
          {threads.length > visibleCount ? (
            <DropdownMenuItem
              className="justify-center text-[11px] text-slate-500"
              closeOnClick={false}
              data-testid="ai-threads-more"
              onClick={() => setVisibleCount((count) => count + AI_THREAD_PAGE)}
            >
              加载更多
            </DropdownMenuItem>
          ) : null}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
