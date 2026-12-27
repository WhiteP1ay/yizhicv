"use client";

import {
  ChevronDown,
  ChevronRight,
  FileText,
  Globe,
  Paperclip,
  Send,
  Sparkles,
  Square,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { AssistantMarkdown } from "@/components/ai/assistant-markdown";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from "@/components/ui/input-group";
import { Message, MessageContent } from "@/components/ui/message";
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "@/components/ui/message-scroller";
import type { AiChatTurn, AiFileAttachment } from "@/lib/shared/ai-threads";

const MAX_ATTACHMENTS = 5;
const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
const MAX_CHAT_API_TURNS = 40;
const ACCEPTED_FILE_TYPES =
  ".pdf,.doc,.docx,.ppt,.pptx,.txt,.md,.csv,.json,.xlsx,.epub,.png,.jpg,.jpeg,.webp,.gif";

type PlatformEvent =
  | { type: "reasoning"; text: string }
  | { type: "delta"; text: string }
  | { type: "done"; message: string; reasoning?: string; title?: string }
  | { type: "error"; message: string };

function parsePlatformEvent(block: string): PlatformEvent | null {
  const data = block
    .split("\n")
    .filter((line) => line.startsWith("data:"))
    .map((line) => line.slice(line.startsWith("data: ") ? 6 : 5))
    .join("\n");
  if (!data) return null;
  return JSON.parse(data) as PlatformEvent;
}

type StreamOutcome =
  | { message: string; reasoning: string; title?: string }
  | { error: string; partial: string; reasoning: string };

async function readPlatformStream(
  body: ReadableStream<Uint8Array>,
  onUpdate: (next: { text: string; reasoning: string }) => void,
): Promise<StreamOutcome> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let partial = "";
  let reasoning = "";

  const take = (block: string): StreamOutcome | null => {
    let event: PlatformEvent | null;
    try {
      event = parsePlatformEvent(block);
    } catch {
      return { error: "回复中断", partial, reasoning };
    }
    if (!event) return null;
    if (event.type === "reasoning") {
      reasoning += event.text;
      onUpdate({ text: partial, reasoning });
      return null;
    }
    if (event.type === "delta") {
      partial += event.text;
      onUpdate({ text: partial, reasoning });
      return null;
    }
    if (event.type === "done") {
      return {
        message: event.message,
        reasoning: event.reasoning ?? reasoning,
        title: event.title,
      };
    }
    return { error: event.message, partial, reasoning };
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const blocks = buffer.split("\n\n");
    buffer = blocks.pop() ?? "";
    for (const block of blocks) {
      const outcome = take(block);
      if (outcome) return outcome;
    }
  }
  if (buffer.trim()) {
    const outcome = take(buffer);
    if (outcome) return outcome;
  }
  return { error: "回复中断", partial, reasoning };
}

function ReasoningBlock({
  text,
  streaming,
}: {
  text: string;
  streaming: boolean;
}) {
  const [open, setOpen] = useState(streaming);

  useEffect(() => {
    if (streaming) setOpen(true);
  }, [streaming]);

  return (
    <div className="mb-2 rounded-lg border border-slate-200/80 bg-slate-50/70 text-[11px] text-slate-500">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center gap-1.5 px-2.5 py-1.5 text-left font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
      >
        {open ? (
          <ChevronDown className="size-3 shrink-0 text-slate-400" />
        ) : (
          <ChevronRight className="size-3 shrink-0 text-slate-400" />
        )}
        <Sparkles className="size-3 shrink-0 text-slate-400" />
        <span>{streaming ? "正在深度思考…" : "深度思考过程"}</span>
      </button>
      {open ? (
        <div className="max-h-48 overflow-y-auto border-t border-slate-200/70 px-2.5 py-2 whitespace-pre-wrap leading-relaxed text-slate-500">
          {text}
        </div>
      ) : null}
    </div>
  );
}

export function AiChat({
  messages,
  pending,
  onMessages,
  onPending,
  onTitleGenerated,
}: {
  messages: AiChatTurn[];
  pending: boolean;
  onMessages: (next: AiChatTurn[]) => void;
  onPending: (pending: boolean) => void;
  onTitleGenerated?: (title: string) => void;
}) {
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [thinking, setThinking] = useState(false);
  const [webSearch, setWebSearch] = useState(false);
  const [attachments, setAttachments] = useState<AiFileAttachment[]>([]);
  const [uploading, setUploading] = useState(false);
  const [stream, setStream] = useState<{
    id: string;
    text: string;
    reasoning: string;
  } | null>(null);
  const streamRef = useRef<{
    id: string;
    text: string;
    reasoning: string;
  } | null>(null);
  const alive = useRef(true);
  const abortRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const updateStream = (
    next: { id: string; text: string; reasoning: string } | null,
  ) => {
    streamRef.current = next;
    setStream(next);
  };

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      abortRef.current?.abort();
    };
  }, []);

  const uploadFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0 || uploading) return;
    const remain = MAX_ATTACHMENTS - attachments.length;
    if (remain <= 0) {
      toast.error(`单条消息最多附加 ${MAX_ATTACHMENTS} 个文件`);
      return;
    }

    const picked = Array.from(fileList).slice(0, remain);
    setUploading(true);
    try {
      const uploaded: AiFileAttachment[] = [];
      for (const file of picked) {
        if (file.size > MAX_ATTACHMENT_BYTES) {
          toast.error(`「${file.name}」超过 10MB 限制`);
          continue;
        }
        const form = new FormData();
        form.append("file", file);
        const response = await fetch("/api/ai/files", {
          method: "POST",
          body: form,
        });
        const payload = (await response.json().catch(() => ({}))) as {
          id?: string;
          filename?: string;
          message?: string;
        };
        if (!response.ok || !payload.id) {
          toast.error(payload.message ?? `「${file.name}」上传失败`);
          continue;
        }
        uploaded.push({
          id: payload.id,
          filename: payload.filename || file.name,
        });
      }
      if (uploaded.length > 0 && alive.current) {
        setAttachments((current) => [...current, ...uploaded]);
      }
    } catch {
      toast.error("文件上传失败");
    } finally {
      if (alive.current) setUploading(false);
    }
  };

  const stop = () => {
    abortRef.current?.abort();
  };

  const send = async () => {
    const text = draft.trim();
    if ((!text && attachments.length === 0) || pending || uploading) return;

    const currentFiles = attachments;
    const isFirstTurn = messages.length === 0;
    const userTurn: AiChatTurn = {
      id: crypto.randomUUID(),
      role: "user",
      content: text || "请阅读并分析上传的文件。",
      ...(currentFiles.length > 0 ? { files: currentFiles } : {}),
    };
    const history = [...messages, userTurn];
    onMessages(history);
    setDraft("");
    setAttachments([]);
    setError(null);
    onPending(true);

    const abort = new AbortController();
    abortRef.current = abort;

    const commit = (replyId: string, content: string, reasoning?: string) => {
      if (!alive.current) return;
      onMessages([
        ...history,
        {
          id: replyId,
          role: "assistant",
          content,
          ...(reasoning ? { reasoning } : {}),
        },
      ]);
      updateStream(null);
    };

    try {
      // 后端单次对话接口上限 40 条上下文，截断发送最近窗口（保留完整本地历史）
      const requestHistory = history.slice(-MAX_CHAT_API_TURNS);
      const response = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: requestHistory.map((message) => ({
            role: message.role,
            content: message.content,
            ...(message.files ? { files: message.files } : {}),
          })),
          thinking,
          webSearch,
          readUrl: true,
          generateTitle: isFirstTurn,
        }),
        signal: abort.signal,
      });

      if (response.headers.get("content-type")?.includes("text/event-stream")) {
        if (!response.ok || !response.body) {
          setError("发送失败");
          return;
        }
        const replyId = crypto.randomUUID();
        const streamed = await readPlatformStream(response.body, (next) => {
          if (!alive.current) return;
          updateStream({
            id: replyId,
            text: next.text,
            reasoning: next.reasoning,
          });
        });
        if (!alive.current) return;
        if ("message" in streamed) {
          commit(
            replyId,
            streamed.message.trim() || "（空回复）",
            streamed.reasoning.trim() || undefined,
          );
          if (streamed.title) {
            onTitleGenerated?.(streamed.title);
          }
          return;
        }
        const partial = streamed.partial.trim();
        const reasoning = streamed.reasoning.trim() || undefined;
        if (partial || reasoning) {
          commit(replyId, partial || "（已中断）", reasoning);
        } else {
          updateStream(null);
        }
        setError(streamed.error);
        return;
      }

      const payload: { message?: string } = await response
        .json()
        .catch(() => ({}));
      if (!response.ok) {
        setError(payload.message ?? "发送失败");
      }
    } catch {
      if (!alive.current) return;
      if (abort.signal.aborted) {
        const current = streamRef.current;
        updateStream(null);
        if (current && (current.text.trim() || current.reasoning.trim())) {
          onMessages([
            ...history,
            {
              id: current.id,
              role: "assistant",
              content: current.text.trim() || "（已停止生成）",
              ...(current.reasoning.trim()
                ? { reasoning: current.reasoning.trim() }
                : {}),
            },
          ]);
        }
        return;
      }
      setError("发送失败");
    } finally {
      if (abortRef.current === abort) abortRef.current = null;
      if (alive.current) onPending(false);
    }
  };

  const rows: AiChatTurn[] =
    stream && !messages.some((message) => message.id === stream.id)
      ? [
          ...messages,
          {
            id: stream.id,
            role: "assistant",
            content: stream.text,
            ...(stream.reasoning ? { reasoning: stream.reasoning } : {}),
          },
        ]
      : messages;

  return (
    <div className="flex min-h-0 flex-1 flex-col select-text">
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept={ACCEPTED_FILE_TYPES}
        className="hidden"
        onChange={(event) => {
          void uploadFiles(event.target.files);
          event.target.value = "";
        }}
      />

      <MessageScrollerProvider autoScroll defaultScrollPosition="last-anchor">
        <MessageScroller className="min-h-0 flex-1">
          <MessageScrollerViewport>
            <MessageScrollerContent aria-busy={pending} className="gap-3 p-3">
              {rows.map((message) => {
                const isStreaming = message.id === stream?.id;
                return (
                  <MessageScrollerItem
                    key={message.id}
                    messageId={message.id}
                    scrollAnchor={message.role === "user"}
                    style={
                      isStreaming
                        ? {
                            contentVisibility: "visible",
                            containIntrinsicSize: "none",
                          }
                        : undefined
                    }
                  >
                    {message.role === "assistant" ? (
                      <Message align="start">
                        <MessageContent>
                          {message.reasoning ? (
                            <ReasoningBlock
                              text={message.reasoning}
                              streaming={isStreaming && !message.content}
                            />
                          ) : null}
                          {message.content ? (
                            <AssistantMarkdown
                              streaming={isStreaming}
                              text={message.content}
                            />
                          ) : null}
                        </MessageContent>
                      </Message>
                    ) : (
                      <Message align="end">
                        <MessageContent className="items-end">
                          {message.files && message.files.length > 0 ? (
                            <div className="mb-1 flex flex-wrap justify-end gap-1">
                              {message.files.map((file) => (
                                <span
                                  key={file.id}
                                  className="inline-flex max-w-[180px] items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] text-slate-600"
                                >
                                  <FileText className="size-3 shrink-0 text-slate-400" />
                                  <span className="truncate">
                                    {file.filename}
                                  </span>
                                </span>
                              ))}
                            </div>
                          ) : null}
                          <Bubble align="end" variant="muted">
                            <BubbleContent className="whitespace-pre-wrap text-xs">
                              {message.content}
                            </BubbleContent>
                          </Bubble>
                        </MessageContent>
                      </Message>
                    )}
                  </MessageScrollerItem>
                );
              })}
            </MessageScrollerContent>
          </MessageScrollerViewport>
          {rows.length === 0 ? (
            <p className="pointer-events-none absolute inset-0 flex items-center justify-center px-6 text-center text-[11px] text-slate-400">
              发一条消息、贴个岗位链接，或上传旧简历开始对话
            </p>
          ) : null}
          <MessageScrollerButton />
        </MessageScroller>
      </MessageScrollerProvider>

      {pending && !stream ? (
        <p className="px-3 pb-1 text-[11px] text-slate-400">正在回复…</p>
      ) : null}
      {error ? (
        <p className="px-3 pb-1 text-[11px] text-red-600">{error}</p>
      ) : null}

      <form
        className="shrink-0 p-3 pt-1"
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
      >
        {attachments.length > 0 ? (
          <div className="mb-1.5 flex flex-wrap gap-1.5">
            {attachments.map((file) => (
              <span
                key={file.id}
                className="inline-flex max-w-[180px] items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] text-slate-700"
              >
                <FileText className="size-3 shrink-0 text-slate-400" />
                <span className="truncate">{file.filename}</span>
                <button
                  type="button"
                  aria-label={`移除 ${file.filename}`}
                  className="text-slate-400 hover:text-slate-700 cursor-pointer"
                  onClick={() =>
                    setAttachments((current) =>
                      current.filter((item) => item.id !== file.id),
                    )
                  }
                >
                  <X className="size-3" />
                </button>
              </span>
            ))}
          </div>
        ) : null}

        <InputGroup>
          <InputGroupTextarea
            data-testid="ai-chat-input"
            value={draft}
            rows={2}
            placeholder="输入消息，支持贴链接或上传简历文件…"
            className="max-h-28 text-xs"
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (
                event.key === "Enter" &&
                !event.shiftKey &&
                !event.nativeEvent.isComposing
              ) {
                event.preventDefault();
                void send();
              }
            }}
          />
          <InputGroupAddon
            align="block-end"
            className="justify-between gap-1.5"
          >
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={pending || uploading}
                title="上传 PDF、Word、PPT、图片或文本文件"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex h-6 items-center gap-1 rounded-md px-1.5 text-[11px] text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 disabled:pointer-events-none disabled:opacity-40 cursor-pointer"
              >
                <Paperclip className="size-3.5" />
                {uploading ? <span>上传中</span> : null}
              </button>

              <button
                type="button"
                disabled={pending}
                aria-pressed={thinking}
                title="深度思考模式（搭配联网可自动深度思考搜索）"
                onClick={() => setThinking((value) => !value)}
                className={`inline-flex h-6 items-center gap-1 rounded-md px-2 text-[11px] font-medium transition-colors disabled:pointer-events-none disabled:opacity-40 cursor-pointer ${
                  thinking
                    ? "bg-slate-900 text-white"
                    : "text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                }`}
              >
                <Sparkles className="size-3" />
                <span>思考</span>
              </button>

              <button
                type="button"
                disabled={pending}
                aria-pressed={webSearch}
                title="开启联网搜索"
                onClick={() => setWebSearch((value) => !value)}
                className={`inline-flex h-6 items-center gap-1 rounded-md px-2 text-[11px] font-medium transition-colors disabled:pointer-events-none disabled:opacity-40 cursor-pointer ${
                  webSearch
                    ? "bg-slate-900 text-white"
                    : "text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                }`}
              >
                <Globe className="size-3" />
                <span>联网</span>
              </button>
            </div>

            {pending ? (
              <InputGroupButton
                type="button"
                variant="outline"
                size="sm"
                onClick={stop}
              >
                <Square className="size-3 fill-current" />
                停止
              </InputGroupButton>
            ) : (
              <InputGroupButton
                type="submit"
                variant="default"
                size="sm"
                disabled={
                  uploading ||
                  (draft.trim().length === 0 && attachments.length === 0)
                }
                data-testid="ai-chat-send"
              >
                <Send />
                发送
              </InputGroupButton>
            )}
          </InputGroupAddon>
        </InputGroup>
      </form>
    </div>
  );
}
