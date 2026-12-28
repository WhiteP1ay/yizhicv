"use client";

import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CreditCard,
  Eye,
  FileText,
  FileUp,
  Globe,
  ListChecks,
  Loader2,
  Maximize2,
  Palette,
  Paperclip,
  Play,
  Send,
  Sparkles,
  Square,
  Undo2,
  UploadCloud,
  Wand2,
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
import { captureCanvasScreenshots } from "@/lib/client/capture-canvas";
import { cropImageToLibrary } from "@/lib/client/crop-image";
import { measureCanvasMetrics } from "@/lib/client/measure-canvas";
import {
  isImageFile,
  uploadImageToLibrary,
} from "@/lib/client/upload-user-image";
import type {
  AiChatTurn,
  AiChoicePrompt,
  AiFileAttachment,
  AiResumeEdit,
} from "@/lib/shared/ai-threads";
import {
  buildResumeContextSnapshot,
  parseAskUserOptionsCall,
  type ResumeToolCall,
} from "@/lib/shared/resume-ops";
import { useActiveEditorStore } from "@/store/active-editor";
import { useResumeStore } from "@/store/resume";
import { useSettingsDialog } from "@/store/settings-dialog";

const MAX_ATTACHMENTS = 5;
const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
const MAX_CHAT_API_TURNS = 40;
const MAX_TOOL_ROUNDS = 10;
const MAX_AUTO_CONTINUES = 2;
const ACCEPTED_FILE_TYPES =
  ".pdf,.doc,.docx,.ppt,.pptx,.html,.htm,.txt,.md,.csv,.json,.xlsx,.epub,.png,.jpg,.jpeg,.webp,.gif";

const ALLOWED_FILE_EXTS = new Set([
  "pdf",
  "doc",
  "docx",
  "ppt",
  "pptx",
  "html",
  "htm",
  "txt",
  "md",
  "csv",
  "json",
  "xlsx",
  "epub",
  "png",
  "jpg",
  "jpeg",
  "webp",
  "gif",
]);

function normalizePastedFile(file: File): File {
  const trimmed = file.name?.trim() ?? "";
  if (trimmed && trimmed.toLowerCase() !== "image.png") return file;
  const now = new Date();
  const stamp = [
    String(now.getHours()).padStart(2, "0"),
    String(now.getMinutes()).padStart(2, "0"),
    String(now.getSeconds()).padStart(2, "0"),
  ].join("");
  const extFromType = file.type.split("/")[1]?.replace("jpeg", "jpg") || "png";
  const filename = trimmed
    ? `截图_${stamp}.${extFromType}`
    : `附件_${stamp}.${extFromType}`;
  return new File([file], filename, {
    type: file.type || "image/png",
    lastModified: file.lastModified || Date.now(),
  });
}

function isAcceptedAttachmentFile(file: File): boolean {
  if (isImageFile(file)) return true;
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  return ALLOWED_FILE_EXTS.has(ext);
}

const IMPORT_RESUME_PROMPT =
  "请完整读取我上传的旧简历文档，提取所有个人与经历信息，保留我当前画布的排版布局与设计风格，按模块重构并润色美化后直接应用到简历中。";

const TOOL_STATUS_LABELS: Record<string, string> = {
  update_section: "正在修改简历模块…",
  add_section: "正在新增简历模块…",
  remove_section: "正在移除简历模块…",
  reorder_sections: "正在调整模块顺序…",
  update_design: "正在调整排版与设计样式…",
  update_page_layout: "正在调整页面分栏布局…",
  replace_resume: "正在重构美化整份简历…",
  measure_canvas: "正在测量 A4 页面高度…",
  inspect_canvas_visual: "正在查看画布视觉排版…",
  list_user_images: "正在查找你的个人图库…",
  crop_image: "正在裁剪证件照并存入图库…",
  ask_user_options: "正在整理可选方案…",
};

type WireChatMessage =
  | {
      role: "user";
      content: string;
      files?: AiFileAttachment[];
      images?: string[];
    }
  | {
      role: "assistant";
      content: string;
      reasoning?: string;
      toolCalls?: ResumeToolCall[];
    }
  | {
      role: "tool";
      toolCallId: string;
      content: string;
      images?: string[];
    };

type PlatformEvent =
  | { type: "reasoning"; text: string }
  | { type: "delta"; text: string }
  | { type: "tool_status"; name: string }
  | {
      type: "done";
      message: string;
      reasoning?: string;
      toolCalls?: ResumeToolCall[];
      finishReason?: string;
      title?: string;
    }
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
  | {
      message: string;
      reasoning: string;
      toolCalls?: ResumeToolCall[];
      finishReason?: string;
      title?: string;
    }
  | { error: string; partial: string; reasoning: string };

async function readPlatformStream(
  body: ReadableStream<Uint8Array>,
  onUpdate: (next: {
    text: string;
    reasoning: string;
    toolStatus: string | null;
  }) => void,
): Promise<StreamOutcome> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let partial = "";
  let reasoning = "";
  let toolStatus: string | null = null;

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
      onUpdate({ text: partial, reasoning, toolStatus });
      return null;
    }
    if (event.type === "delta") {
      partial += event.text;
      onUpdate({ text: partial, reasoning, toolStatus });
      return null;
    }
    if (event.type === "tool_status") {
      toolStatus = TOOL_STATUS_LABELS[event.name] ?? "正在编辑简历…";
      onUpdate({ text: partial, reasoning, toolStatus });
      return null;
    }
    if (event.type === "done") {
      return {
        message: event.message,
        reasoning: event.reasoning ?? reasoning,
        toolCalls: event.toolCalls,
        finishReason: event.finishReason,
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

function waitTwoAnimationFrames(): Promise<void> {
  return new Promise((resolve) => {
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => resolve());
    });
  });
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

function ResumeEditsCard({
  edits,
  canUndo,
  undone,
  onUndo,
}: {
  edits: AiResumeEdit[];
  canUndo: boolean;
  undone: boolean;
  onUndo: () => void;
}) {
  const okCount = edits.filter((e) => e.ok).length;
  return (
    <div className="mb-2 rounded-lg border border-emerald-200/80 bg-emerald-50/60 px-2.5 py-2 text-[11px] text-slate-700">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-medium text-emerald-800">
          <CheckCircle2 className="size-3.5 shrink-0 text-emerald-600" />
          <span>
            {undone
              ? "已撤销本次简历修改"
              : okCount > 0
                ? `已应用 ${okCount} 项简历修改`
                : "简历修改未生效"}
          </span>
        </div>
        {canUndo && !undone && okCount > 0 ? (
          <button
            type="button"
            onClick={onUndo}
            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium text-slate-600 transition-colors hover:bg-white hover:text-slate-900 cursor-pointer"
          >
            <Undo2 className="size-3" />
            <span>撤销</span>
          </button>
        ) : null}
      </div>
      <ul className="mt-1.5 space-y-1 border-t border-emerald-200/60 pt-1.5">
        {edits.map((item) => (
          <li key={item.id} className="flex items-start gap-1.5 leading-snug">
            {item.ok ? (
              <span className="mt-1 size-1.5 shrink-0 rounded-full bg-emerald-500" />
            ) : (
              <AlertCircle className="mt-0.5 size-3 shrink-0 text-amber-600" />
            )}
            <span className={item.ok ? "text-slate-700" : "text-amber-700"}>
              {item.summary}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ChoicePromptCard({
  choices,
  disabled,
  onSubmit,
}: {
  choices: AiChoicePrompt;
  disabled: boolean;
  onSubmit: (selectedIds: string[]) => void;
}) {
  const locked = Boolean(choices.selectedIds && choices.selectedIds.length > 0);
  const [picked, setPicked] = useState<string[]>(choices.selectedIds ?? []);

  useEffect(() => {
    if (choices.selectedIds && choices.selectedIds.length > 0) {
      setPicked(choices.selectedIds);
    }
  }, [choices.selectedIds]);

  const toggleOption = (id: string) => {
    if (locked || disabled) return;
    if (!choices.multiSelect) {
      setPicked([id]);
      onSubmit([id]);
      return;
    }
    setPicked((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    );
  };

  return (
    <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 text-xs">
      <div className="mb-2 flex items-center gap-1.5 font-medium text-slate-800">
        <ListChecks className="size-3.5 shrink-0 text-slate-600" />
        <span>{choices.question}</span>
        {choices.multiSelect && !locked ? (
          <span className="ml-auto text-[10px] font-normal text-slate-400">
            可多选
          </span>
        ) : null}
      </div>

      <div className="space-y-1.5">
        {choices.options.map((opt) => {
          const isSelected = picked.includes(opt.id);
          return (
            <button
              key={opt.id}
              type="button"
              disabled={locked || disabled}
              onClick={() => toggleOption(opt.id)}
              className={`group flex w-full items-start gap-2 rounded-md border px-2.5 py-2 text-left transition-all ${
                isSelected
                  ? "border-slate-900 bg-slate-900 text-white"
                  : locked
                    ? "border-slate-200/70 bg-white/60 text-slate-400"
                    : "border-slate-200 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50 cursor-pointer"
              } disabled:cursor-default`}
            >
              <span
                className={`mt-0.5 flex size-4 shrink-0 items-center justify-center rounded ${
                  choices.multiSelect ? "rounded-sm" : "rounded-full"
                } border ${
                  isSelected
                    ? "border-white bg-white text-slate-900"
                    : "border-slate-300 bg-white text-transparent"
                }`}
              >
                <Check className="size-2.5 stroke-[3]" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5 font-medium leading-snug">
                  <span>{opt.label}</span>
                  {opt.recommended ? (
                    <span
                      className={`rounded px-1 py-0.5 text-[9px] font-semibold leading-none ${
                        isSelected
                          ? "bg-white/20 text-white"
                          : "bg-blue-50 text-blue-700"
                      }`}
                    >
                      推荐
                    </span>
                  ) : null}
                </span>
                {opt.description ? (
                  <span
                    className={`mt-0.5 block text-[11px] leading-snug ${
                      isSelected ? "text-slate-200" : "text-slate-500"
                    }`}
                  >
                    {opt.description}
                  </span>
                ) : null}
              </span>
            </button>
          );
        })}
      </div>

      {choices.multiSelect && !locked ? (
        <div className="mt-2 flex justify-end">
          <button
            type="button"
            disabled={disabled || picked.length === 0}
            onClick={() => onSubmit(picked)}
            className="inline-flex h-7 items-center gap-1 rounded-md bg-slate-900 px-3 text-[11px] font-medium text-white transition-colors hover:bg-slate-800 disabled:pointer-events-none disabled:opacity-40 cursor-pointer"
          >
            <Check className="size-3" />
            <span>确认选择并执行（{picked.length}）</span>
          </button>
        </div>
      ) : null}

      {!locked ? (
        <p className="mt-1.5 text-[10px] text-slate-400">
          点选上方方案即可自动执行，也可在下方输入框补充自定义要求
        </p>
      ) : null}
    </div>
  );
}

type StreamState = {
  id: string;
  text: string;
  reasoning: string;
  toolStatus: string | null;
  edits: AiResumeEdit[];
};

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
  const [insufficientBalance, setInsufficientBalance] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [webSearch, setWebSearch] = useState(false);
  const [attachVisual, setAttachVisual] = useState(false);
  const [attachments, setAttachments] = useState<AiFileAttachment[]>([]);
  const [uploading, setUploading] = useState(false);
  const [draggingFiles, setDraggingFiles] = useState(false);
  const [stream, setStream] = useState<StreamState | null>(null);
  const [canContinueMessageId, setCanContinueMessageId] = useState<
    string | null
  >(null);
  const [undoableMessageId, setUndoableMessageId] = useState<string | null>(
    null,
  );
  const [undoStepsCount, setUndoStepsCount] = useState(0);
  const [undoneMessageIds, setUndoneMessageIds] = useState<Set<string>>(
    () => new Set(),
  );

  const streamRef = useRef<StreamState | null>(null);
  const alive = useRef(true);
  const abortRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragDepthRef = useRef(0);

  const updateStream = (next: StreamState | null) => {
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

  const uploadPickedFiles = async (
    filesInput: FileList | File[] | null,
    limit: number,
  ): Promise<AiFileAttachment[]> => {
    if (!filesInput || uploading) return [];
    const list = Array.from(filesInput);
    if (list.length === 0) return [];
    const picked = list.slice(0, limit);
    setUploading(true);
    try {
      const uploaded: AiFileAttachment[] = [];
      for (const rawFile of picked) {
        const file = normalizePastedFile(rawFile);
        if (!isAcceptedAttachmentFile(file)) {
          toast.error(`暂不支持「${file.name}」的文件格式`);
          continue;
        }
        if (file.size > MAX_ATTACHMENT_BYTES) {
          toast.error(`「${file.name}」超过 10MB 限制`);
          continue;
        }

        const aiUploadTask = (async () => {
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
          return { ok: response.ok, payload };
        })();

        const libraryUploadTask = isImageFile(file)
          ? uploadImageToLibrary(file)
          : Promise.resolve(null);

        const [aiRes, libRes] = await Promise.all([
          aiUploadTask,
          libraryUploadTask,
        ]);

        if (!aiRes.ok || !aiRes.payload.id) {
          toast.error(aiRes.payload.message ?? `「${file.name}」上传失败`);
          continue;
        }

        let publicUrl: string | undefined;
        let imageId: string | undefined;
        if (libRes) {
          if (libRes.ok) {
            publicUrl = libRes.image.publicUrl;
            imageId = libRes.image.imageId;
          } else {
            toast.message(
              `「${file.name}」已传给 AI，但未写入图库：${libRes.message}`,
            );
          }
        }

        uploaded.push({
          id: aiRes.payload.id,
          filename: aiRes.payload.filename || file.name,
          ...(publicUrl ? { publicUrl } : {}),
          ...(imageId ? { imageId } : {}),
        });
      }
      return uploaded;
    } catch {
      toast.error("文件上传失败");
      return [];
    } finally {
      if (alive.current) setUploading(false);
    }
  };

  const uploadFiles = async (filesInput: FileList | File[] | null) => {
    const remain = MAX_ATTACHMENTS - attachments.length;
    if (remain <= 0) {
      toast.error(`单条消息最多附加 ${MAX_ATTACHMENTS} 个文件`);
      return;
    }
    const uploaded = await uploadPickedFiles(filesInput, remain);
    if (uploaded.length > 0 && alive.current) {
      setAttachments((current) => [...current, ...uploaded]);
    }
  };

  const handlePaste = (event: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const dt = event.clipboardData;
    if (!dt) return;
    const files: File[] = [];
    if (dt.files && dt.files.length > 0) {
      for (const file of Array.from(dt.files)) {
        files.push(file);
      }
    } else if (dt.items && dt.items.length > 0) {
      for (const item of Array.from(dt.items)) {
        if (item.kind === "file") {
          const file = item.getAsFile();
          if (file) files.push(file);
        }
      }
    }
    if (files.length === 0) return;
    event.preventDefault();
    void uploadFiles(files);
  };

  const hasDraggedFiles = (event: React.DragEvent) =>
    Array.from(event.dataTransfer?.types ?? []).includes("Files");

  const handleDragEnter = (event: React.DragEvent<HTMLDivElement>) => {
    if (!hasDraggedFiles(event)) return;
    event.preventDefault();
    dragDepthRef.current += 1;
    if (!draggingFiles) setDraggingFiles(true);
  };

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    if (!hasDraggedFiles(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
  };

  const handleDragLeave = (event: React.DragEvent<HTMLDivElement>) => {
    if (!hasDraggedFiles(event)) return;
    event.preventDefault();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) setDraggingFiles(false);
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    if (!hasDraggedFiles(event)) return;
    event.preventDefault();
    dragDepthRef.current = 0;
    setDraggingFiles(false);
    const files = event.dataTransfer?.files;
    if (files && files.length > 0) {
      void uploadFiles(files);
    }
  };

  const stop = () => {
    abortRef.current?.abort();
  };

  const handleUndoEdits = (messageId: string) => {
    if (messageId !== undoableMessageId || undoStepsCount <= 0) return;
    const temporal = useResumeStore.temporal.getState();
    for (let i = 0; i < undoStepsCount; i += 1) {
      temporal.undo();
    }
    setUndoableMessageId(null);
    setUndoStepsCount(0);
    setUndoneMessageIds((prev) => new Set(prev).add(messageId));
    toast.success("已撤销本次 AI 修改");
  };

  const buildCurrentResumeContext = () => {
    const resume = useResumeStore.getState().resume;
    const activeSectionId = useActiveEditorStore.getState().activeSectionId;
    const canvasMetrics = measureCanvasMetrics();
    return {
      snapshotJson: buildResumeContextSnapshot({
        resume,
        activeSectionId,
        canvasMetrics,
      }),
      activeSectionId,
      canvasMetrics,
    };
  };

  const handleChoiceSelect = (
    messageId: string,
    choices: AiChoicePrompt,
    selectedIds: string[],
  ) => {
    if (pending || uploading || selectedIds.length === 0) return;
    const pickedOptions = choices.options.filter((opt) =>
      selectedIds.includes(opt.id),
    );
    if (pickedOptions.length === 0) return;

    const updatedMessages = messages.map((msg) =>
      msg.id === messageId && msg.choices
        ? { ...msg, choices: { ...msg.choices, selectedIds } }
        : msg,
    );

    const summary = pickedOptions
      .map((opt) =>
        opt.description
          ? `「${opt.label}」（${opt.description}）`
          : `「${opt.label}」`,
      )
      .join("、");
    const prompt = `我选择 ${summary}，请直接按此方案一次性完成修改并应用到简历。`;

    void send({
      overrideText: prompt,
      baseMessages: updatedMessages,
    });
  };

  const send = async (options?: {
    overrideText?: string;
    overrideFiles?: AiFileAttachment[];
    baseMessages?: AiChatTurn[];
    includeVisual?: boolean;
  }) => {
    const sourceMessages = options?.baseMessages ?? messages;
    const text = (options?.overrideText ?? draft).trim();
    const currentFiles = options?.overrideFiles ?? attachments;
    const shouldAttachInitialVisual = options?.includeVisual ?? attachVisual;
    if ((!text && currentFiles.length === 0) || pending || uploading) return;

    const isFirstTurn = sourceMessages.length === 0;
    const onlyStoredImages =
      currentFiles.length > 0 &&
      currentFiles.every((file) => Boolean(file.publicUrl));
    const defaultAttachmentPrompt = onlyStoredImages
      ? "请查看我上传的图片。"
      : IMPORT_RESUME_PROMPT;
    const userTurn: AiChatTurn = {
      id: crypto.randomUUID(),
      role: "user",
      content: text || defaultAttachmentPrompt,
      ...(currentFiles.length > 0 ? { files: currentFiles } : {}),
    };
    const history = [...sourceMessages, userTurn];
    onMessages(history);
    if (!options?.overrideText) setDraft("");
    if (!options?.overrideFiles) setAttachments([]);
    setError(null);
    setInsufficientBalance(false);
    setCanContinueMessageId(null);
    onPending(true);

    const abort = new AbortController();
    abortRef.current = abort;
    const replyId = crypto.randomUUID();
    const collectedEdits: AiResumeEdit[] = [];
    let appliedStoreSteps = 0;
    let combinedReasoning = "";
    let finalText = "";
    let pendingChoices: AiChoicePrompt | undefined;
    let generatedTitle: string | undefined;
    let unfinishedDueToLimit = false;
    let autoContinueCount = 0;

    // 同一指令内的多轮 Tool Loop 固定首轮快照，确保 DeepSeek Prefix Cache 100% 命中且上下文不混乱
    const initialResumeContext = buildCurrentResumeContext();

    const commit = (
      content: string,
      reasoning?: string,
      edits?: AiResumeEdit[],
      choices?: AiChoicePrompt,
      unfinished?: boolean,
    ) => {
      if (!alive.current) return;
      onMessages([
        ...history,
        {
          id: replyId,
          role: "assistant",
          content,
          ...(reasoning ? { reasoning } : {}),
          ...(edits && edits.length > 0 ? { edits } : {}),
          ...(choices ? { choices } : {}),
        },
      ]);
      if (appliedStoreSteps > 0) {
        setUndoableMessageId(replyId);
        setUndoStepsCount(appliedStoreSteps);
      }
      setCanContinueMessageId(unfinished ? replyId : null);
      updateStream(null);
    };

    try {
      const baseHistory: WireChatMessage[] = history
        .slice(-MAX_CHAT_API_TURNS)
        .map((message) => ({
          role: message.role,
          content: message.content,
          ...(message.role === "user" && message.files
            ? { files: message.files }
            : {}),
        }));

      if (shouldAttachInitialVisual) {
        updateStream({
          id: replyId,
          text: "",
          reasoning: "",
          toolStatus: "正在截取当前画布画面…",
          edits: [],
        });
        const shots = await captureCanvasScreenshots();
        if (!alive.current || abort.signal.aborted) return;
        const lastMsg = baseHistory[baseHistory.length - 1];
        if (shots.length > 0 && lastMsg && lastMsg.role === "user") {
          lastMsg.images = shots.map((shot) => shot.dataUrl);
        }
      }

      const loopMessages: WireChatMessage[] = [...baseHistory];

      const pruneOldVisualImages = (incomingCount: number) => {
        if (incomingCount <= 0) return;
        const maxExisting = Math.max(0, 4 - incomingCount);
        let kept = 0;
        for (let idx = loopMessages.length - 1; idx >= 0; idx -= 1) {
          const msg = loopMessages[idx];
          if (
            (msg.role === "user" || msg.role === "tool") &&
            msg.images &&
            msg.images.length > 0
          ) {
            if (kept + msg.images.length <= maxExisting) {
              kept += msg.images.length;
            } else {
              delete msg.images;
            }
          }
        }
      };

      for (let round = 0; round < MAX_TOOL_ROUNDS; round += 1) {
        const response = await fetch("/api/ai/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: loopMessages,
            resumeContext: initialResumeContext,
            enableResumeTools: true,
            thinking,
            webSearch,
            readUrl: true,
            generateTitle: isFirstTurn && round === 0,
          }),
          signal: abort.signal,
        });

        if (
          !response.headers.get("content-type")?.includes("text/event-stream")
        ) {
          const payload: { message?: string } = await response
            .json()
            .catch(() => ({}));
          if (!response.ok) {
            if (collectedEdits.length > 0 || finalText.trim()) {
              commit(
                finalText.trim() || "已完成部分简历修改。",
                combinedReasoning.trim() || undefined,
                collectedEdits,
                undefined,
                true,
              );
            }
            if (response.status === 402) {
              setInsufficientBalance(true);
            }
            setError(payload.message ?? "发送失败");
          }
          return;
        }

        if (!response.ok || !response.body) {
          setError("发送失败");
          return;
        }

        const reasoningPrefix = combinedReasoning
          ? `${combinedReasoning}\n\n`
          : "";
        const textPrefix = finalText ? `${finalText}` : "";

        const streamed = await readPlatformStream(response.body, (next) => {
          if (!alive.current) return;
          updateStream({
            id: replyId,
            text: next.text ? `${textPrefix}${next.text}` : textPrefix,
            reasoning: next.reasoning
              ? `${reasoningPrefix}${next.reasoning}`
              : combinedReasoning,
            toolStatus: next.toolStatus,
            edits: [...collectedEdits],
          });
        });

        if (!alive.current) return;

        if (!("message" in streamed)) {
          const partial = `${textPrefix}${streamed.partial}`.trim();
          const reasoning =
            `${reasoningPrefix}${streamed.reasoning}`.trim() || undefined;
          if (partial || reasoning || collectedEdits.length > 0) {
            commit(
              partial ||
                (collectedEdits.length > 0
                  ? "已完成部分简历修改。"
                  : "（已中断）"),
              reasoning,
              collectedEdits,
              undefined,
              true,
            );
          } else {
            updateStream(null);
          }
          setError(streamed.error);
          return;
        }

        if (streamed.title) generatedTitle = streamed.title;
        if (streamed.reasoning.trim()) {
          combinedReasoning = `${reasoningPrefix}${streamed.reasoning}`.trim();
        }
        if (streamed.message) {
          finalText = `${textPrefix}${streamed.message}`;
        }

        const toolCalls = streamed.toolCalls;
        const truncatedByLength = streamed.finishReason === "length";

        // 情况 A：本轮没有工具调用
        if (!toolCalls || toolCalls.length === 0) {
          // 若因 max_tokens 长度截断，自动无缝续写，避免用户手动打“继续”
          if (
            truncatedByLength &&
            autoContinueCount < MAX_AUTO_CONTINUES &&
            round < MAX_TOOL_ROUNDS - 1
          ) {
            autoContinueCount += 1;
            loopMessages.push(
              {
                role: "assistant",
                content: streamed.message,
                ...(streamed.reasoning
                  ? { reasoning: streamed.reasoning }
                  : {}),
              },
              {
                role: "user",
                content:
                  "请紧接上文继续完成尚未输出完的内容和工具修改，不要重复前面已经说过或改过的部分。",
              },
            );
            updateStream({
              id: replyId,
              text: finalText,
              reasoning: combinedReasoning,
              toolStatus: "输出较长，正在自动续写…",
              edits: [...collectedEdits],
            });
            continue;
          }
          if (truncatedByLength) {
            unfinishedDueToLimit = true;
          }
          break;
        }

        // 情况 B：本轮包含工具调用（拆分 ask_user_options、inspect_canvas_visual、list_user_images、measure_canvas 与写操作）
        const choiceCall = toolCalls.find(
          (call) => call.name === "ask_user_options",
        );
        const writeCalls = toolCalls.filter(
          (call) =>
            call.name !== "measure_canvas" &&
            call.name !== "inspect_canvas_visual" &&
            call.name !== "list_user_images" &&
            call.name !== "crop_image" &&
            call.name !== "ask_user_options",
        );

        const resultById = new Map<
          string,
          { ok: boolean; summary: string; data?: Record<string, unknown> }
        >();

        if (writeCalls.length > 0) {
          updateStream({
            id: replyId,
            text: finalText,
            reasoning: combinedReasoning,
            toolStatus: "正在将修改应用到画布…",
            edits: [...collectedEdits],
          });

          const applied = useResumeStore.getState().applyResumeOps(writeCalls);
          if (applied.changed) {
            appliedStoreSteps += 1;
          }
          for (const res of applied.results) {
            resultById.set(res.id, {
              ok: res.ok,
              summary: res.summary,
              data: res.data,
            });
            collectedEdits.push({
              id: res.id,
              name: res.name,
              summary: res.summary,
              ok: res.ok,
            });
          }
          await waitTwoAnimationFrames();
        }

        // 若模型调用了 ask_user_options，渲染交互选项卡片并暂停等待用户点选
        if (choiceCall) {
          const parsedChoice = parseAskUserOptionsCall(choiceCall);
          if (parsedChoice) {
            pendingChoices = parsedChoice;
            break;
          }
        }

        const latestMetrics = measureCanvasMetrics();
        const toolResultMessages: WireChatMessage[] = [];

        for (const call of toolCalls) {
          if (call.name === "measure_canvas") {
            toolResultMessages.push({
              role: "tool",
              toolCallId: call.id,
              content: JSON.stringify({
                ok: true,
                canvasMetrics: latestMetrics,
              }),
            });
            continue;
          }
          if (call.name === "inspect_canvas_visual") {
            updateStream({
              id: replyId,
              text: finalText,
              reasoning: combinedReasoning,
              toolStatus: "正在截取画布视觉画面…",
              edits: [...collectedEdits],
            });
            let targetPageIndex: number | undefined;
            try {
              const parsedArgs = JSON.parse(call.arguments || "{}") as {
                pageIndex?: unknown;
              };
              if (
                typeof parsedArgs.pageIndex === "number" &&
                Number.isInteger(parsedArgs.pageIndex)
              ) {
                targetPageIndex = parsedArgs.pageIndex;
              }
            } catch {
              // 忽略非合法 JSON，默认截取全部页
            }
            const shots = await captureCanvasScreenshots({
              pageIndex: targetPageIndex,
            });
            if (!alive.current || abort.signal.aborted) return;
            const imageUrls = shots.map((shot) => shot.dataUrl);
            pruneOldVisualImages(imageUrls.length);
            toolResultMessages.push({
              role: "tool",
              toolCallId: call.id,
              content: JSON.stringify({
                ok: imageUrls.length > 0,
                capturedPages: shots.map((s) => s.pageId),
                note:
                  imageUrls.length > 0
                    ? "已附上最新 A4 画布截图，请结合视觉画面与下方几何体检评估排版。"
                    : "当前画布截图失败，请仅依据下方几何体检数据进行调整。",
                canvasMetrics: latestMetrics,
              }),
              ...(imageUrls.length > 0 ? { images: imageUrls } : {}),
            });
            continue;
          }
          if (call.name === "list_user_images") {
            let query = "";
            try {
              const parsedArgs = JSON.parse(call.arguments || "{}") as {
                query?: unknown;
              };
              if (typeof parsedArgs.query === "string") {
                query = parsedArgs.query.trim();
              }
            } catch {
              // 忽略非合法 JSON
            }
            try {
              const imgRes = await fetch(
                `/api/uploads?q=${encodeURIComponent(query)}`,
                { signal: abort.signal },
              );
              const imgData = (await imgRes.json().catch(() => ({}))) as {
                images?: Array<{
                  id: string;
                  name: string;
                  publicUrl: string;
                }>;
              };
              const list = (imgData.images ?? []).slice(0, 30).map((item) => ({
                id: item.id,
                name: item.name,
                publicUrl: item.publicUrl,
              }));
              toolResultMessages.push({
                role: "tool",
                toolCallId: call.id,
                content: JSON.stringify({
                  ok: imgRes.ok,
                  count: list.length,
                  images: list,
                }),
              });
            } catch {
              toolResultMessages.push({
                role: "tool",
                toolCallId: call.id,
                content: JSON.stringify({
                  ok: false,
                  summary: "查询个人图库失败",
                }),
              });
            }
            continue;
          }
          if (call.name === "crop_image") {
            updateStream({
              id: replyId,
              text: finalText,
              reasoning: combinedReasoning,
              toolStatus: "正在裁剪证件照并存入图库…",
              edits: [...collectedEdits],
            });
            try {
              const parsedArgs = JSON.parse(call.arguments || "{}") as {
                imageUrl?: unknown;
                x?: unknown;
                y?: unknown;
                width?: unknown;
                height?: unknown;
                name?: unknown;
              };
              if (
                typeof parsedArgs.imageUrl !== "string" ||
                typeof parsedArgs.x !== "number" ||
                typeof parsedArgs.y !== "number" ||
                typeof parsedArgs.width !== "number" ||
                typeof parsedArgs.height !== "number"
              ) {
                toolResultMessages.push({
                  role: "tool",
                  toolCallId: call.id,
                  content: JSON.stringify({
                    ok: false,
                    summary:
                      "裁剪参数不完整，请提供 imageUrl 与 x/y/width/height",
                  }),
                });
                continue;
              }
              const cropped = await cropImageToLibrary({
                src: parsedArgs.imageUrl,
                crop: {
                  x: parsedArgs.x,
                  y: parsedArgs.y,
                  width: parsedArgs.width,
                  height: parsedArgs.height,
                },
                name:
                  typeof parsedArgs.name === "string"
                    ? parsedArgs.name
                    : "证件照头像",
              });
              if (!alive.current || abort.signal.aborted) return;
              if (cropped.ok) {
                collectedEdits.push({
                  id: call.id,
                  name: call.name,
                  summary: `已裁剪证件照「${cropped.image.name}」并存入图库`,
                  ok: true,
                });
                toolResultMessages.push({
                  role: "tool",
                  toolCallId: call.id,
                  content: JSON.stringify({
                    ok: true,
                    publicUrl: cropped.image.publicUrl,
                    imageId: cropped.image.imageId,
                    name: cropped.image.name,
                    width: cropped.width,
                    height: cropped.height,
                  }),
                });
              } else {
                toolResultMessages.push({
                  role: "tool",
                  toolCallId: call.id,
                  content: JSON.stringify({
                    ok: false,
                    summary: cropped.message,
                  }),
                });
              }
            } catch {
              toolResultMessages.push({
                role: "tool",
                toolCallId: call.id,
                content: JSON.stringify({
                  ok: false,
                  summary: "裁剪图片参数解析失败",
                }),
              });
            }
            continue;
          }
          if (call.name === "ask_user_options") {
            toolResultMessages.push({
              role: "tool",
              toolCallId: call.id,
              content: JSON.stringify({
                ok: false,
                summary:
                  "ask_user_options 参数格式无效，请检查 options 至少包含 2 项",
              }),
            });
            continue;
          }
          const executed = resultById.get(call.id) ?? {
            ok: false,
            summary: "未执行",
          };
          const truncationHint =
            !executed.ok && truncatedByLength
              ? "（触发输出长度上限导致参数截断，请拆分成更小粒度的单模块 update_section 分步完成）"
              : "";
          toolResultMessages.push({
            role: "tool",
            toolCallId: call.id,
            content: JSON.stringify({
              ...executed,
              summary: `${executed.summary}${truncationHint}`,
              canvasMetrics: latestMetrics,
            }),
          });
        }

        loopMessages.push(
          {
            role: "assistant",
            content: streamed.message,
            ...(streamed.reasoning ? { reasoning: streamed.reasoning } : {}),
            toolCalls,
          },
          ...toolResultMessages,
        );

        // 若已经是最后一轮仍未结束，标记未完成供一键继续
        if (round === MAX_TOOL_ROUNDS - 1) {
          unfinishedDueToLimit = true;
          break;
        }

        // 工具执行完后重置临时文本展示，进入下一轮继续执行或总结
        finalText = "";
        updateStream({
          id: replyId,
          text: "",
          reasoning: combinedReasoning,
          toolStatus: "已应用修改，正在继续执行…",
          edits: [...collectedEdits],
        });
      }

      const fallbackReply = pendingChoices
        ? ""
        : collectedEdits.length > 0
          ? "已将修改应用到你的简历画布。"
          : "（空回复）";
      commit(
        finalText.trim() || fallbackReply,
        combinedReasoning || undefined,
        collectedEdits,
        pendingChoices,
        unfinishedDueToLimit,
      );
      if (generatedTitle) {
        onTitleGenerated?.(generatedTitle);
      }
    } catch {
      if (!alive.current) return;
      if (abort.signal.aborted) {
        const current = streamRef.current;
        updateStream(null);
        if (
          current &&
          (current.text.trim() ||
            current.reasoning.trim() ||
            current.edits.length > 0)
        ) {
          commit(
            current.text.trim() ||
              (current.edits.length > 0
                ? "已停止生成（前面已应用的修改保留在画布中）。"
                : "（已停止生成）"),
            current.reasoning.trim() || undefined,
            current.edits,
            undefined,
            true,
          );
        }
        return;
      }
      setError("发送失败");
    } finally {
      if (abortRef.current === abort) abortRef.current = null;
      if (alive.current) onPending(false);
    }
  };

  const quickActions = [
    {
      key: "import",
      label: "上传旧简历按当前排版美化",
      description: "支持粘贴或拖拽 Word / PDF / PPT / HTML / JSON",
      icon: FileUp,
      onClick: () => fileInputRef.current?.click(),
    },
    {
      key: "fit-one-page",
      label: "一键压进一页 A4",
      description: "自动检测超页并精简文案与间距",
      icon: Maximize2,
      onClick: () =>
        void send({
          overrideText:
            "请检查当前 A4 画布高度与溢出情况，在不丢失核心亮点的前提下精简冗余表达并微调排版参数，使简历刚好完整排入一页 A4 且不溢出。",
        }),
    },
    {
      key: "star-polish",
      label: "STAR 深度润色",
      description: "用结果导向和量化表达重写工作与项目经历",
      icon: Wand2,
      onClick: () =>
        void send({
          overrideText:
            "请用 STAR 法则深度润色我的工作经历与项目经历，突出核心技术方案与成果价值并直接更新到画布；缺少真实数据的位置请提醒我补充，不要编造数字。",
        }),
    },
    {
      key: "redesign",
      label: "视觉诊断并升级排版",
      description: "直接看当前画布画面，保留内容并提升视觉美感与留白",
      icon: Palette,
      onClick: () =>
        void send({
          includeVisual: true,
          overrideText:
            "请结合当前画布截图与几何体检，保持我的简历核心经历内容不变，充分利用一纸简历的排版与设计系统升级整体配色、标题风格、留白或模块层次，改完后可再自检一次视觉效果。",
        }),
    },
  ];

  const rows: (AiChatTurn & { toolStatus?: string | null })[] =
    stream && !messages.some((message) => message.id === stream.id)
      ? [
          ...messages,
          {
            id: stream.id,
            role: "assistant",
            content: stream.text,
            ...(stream.reasoning ? { reasoning: stream.reasoning } : {}),
            ...(stream.edits.length > 0 ? { edits: stream.edits } : {}),
            toolStatus: stream.toolStatus,
          },
        ]
      : messages;

  return (
    <div
      className="relative flex min-h-0 flex-1 flex-col select-text"
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {draggingFiles ? (
        <div className="pointer-events-none absolute inset-2 z-30 flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-900/50 bg-white/90 px-4 text-center backdrop-blur-[2px]">
          <span className="inline-flex size-9 items-center justify-center rounded-full bg-slate-900 text-white">
            <UploadCloud className="size-4" />
          </span>
          <p className="text-xs font-medium text-slate-800">
            松开上传图片或简历文档
          </p>
          <p className="text-[11px] text-slate-500">
            图片将自动同步到你的个人图库，可直接让 AI 设为头像或插图
          </p>
        </div>
      ) : null}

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
                              streaming={
                                isStreaming &&
                                !message.content &&
                                !message.toolStatus
                              }
                            />
                          ) : null}
                          {message.edits && message.edits.length > 0 ? (
                            <ResumeEditsCard
                              edits={message.edits}
                              canUndo={
                                !pending && message.id === undoableMessageId
                              }
                              undone={undoneMessageIds.has(message.id)}
                              onUndo={() => handleUndoEdits(message.id)}
                            />
                          ) : null}
                          {isStreaming && message.toolStatus ? (
                            <div className="mb-1.5 inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-600">
                              <Loader2 className="size-3 animate-spin text-slate-500" />
                              <span>{message.toolStatus}</span>
                            </div>
                          ) : null}
                          {message.content ? (
                            <AssistantMarkdown
                              streaming={isStreaming}
                              text={message.content}
                            />
                          ) : null}
                          {message.choices ? (
                            <ChoicePromptCard
                              choices={message.choices}
                              disabled={pending || uploading}
                              onSubmit={(selectedIds) =>
                                handleChoiceSelect(
                                  message.id,
                                  message.choices as AiChoicePrompt,
                                  selectedIds,
                                )
                              }
                            />
                          ) : null}
                          {!pending &&
                          !isStreaming &&
                          message.id === canContinueMessageId ? (
                            <div className="mt-2">
                              <button
                                type="button"
                                onClick={() =>
                                  void send({
                                    overrideText:
                                      "请继续完成刚才尚未做完的修改步骤，不要重复已完成的部分。",
                                  })
                                }
                                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 cursor-pointer"
                              >
                                <Play className="size-3 fill-current" />
                                <span>继续未完成任务</span>
                              </button>
                            </div>
                          ) : null}
                        </MessageContent>
                      </Message>
                    ) : (
                      <Message align="end">
                        <MessageContent className="items-end">
                          {message.files && message.files.length > 0 ? (
                            <div className="mb-1 flex flex-wrap justify-end gap-1.5">
                              {message.files.map((file) =>
                                file.publicUrl ? (
                                  <span
                                    key={file.id}
                                    title={`${file.filename}（已存入图库）`}
                                    className="inline-flex max-w-[180px] items-center gap-1.5 rounded-md border border-slate-200 bg-white p-1 pr-2 text-[11px] text-slate-600"
                                  >
                                    {/* biome-ignore lint/performance/noImgElement: 用户刚上传的图库缩略图预览 */}
                                    <img
                                      src={file.publicUrl}
                                      alt={file.filename}
                                      className="size-7 shrink-0 rounded object-cover"
                                    />
                                    <span className="truncate">
                                      {file.filename}
                                    </span>
                                  </span>
                                ) : (
                                  <span
                                    key={file.id}
                                    className="inline-flex max-w-[180px] items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] text-slate-600"
                                  >
                                    <FileText className="size-3 shrink-0 text-slate-400" />
                                    <span className="truncate">
                                      {file.filename}
                                    </span>
                                  </span>
                                ),
                              )}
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
            <div className="absolute inset-0 flex flex-col items-center justify-center px-4">
              <div className="w-full max-w-[300px] space-y-2">
                <p className="text-center text-[11px] text-slate-400">
                  AI 可直接编辑左侧画布，支持随时 ⌘Z 撤销
                </p>
                <div className="grid gap-1.5">
                  {quickActions.map((action) => {
                    const Icon = action.icon;
                    return (
                      <button
                        key={action.key}
                        type="button"
                        disabled={pending || uploading}
                        onClick={action.onClick}
                        className="group flex items-start gap-2.5 rounded-lg border border-slate-200/80 bg-white px-2.5 py-2 text-left transition-all hover:border-slate-300 hover:bg-slate-50/80 disabled:pointer-events-none disabled:opacity-40 cursor-pointer"
                      >
                        <span className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-600 group-hover:bg-slate-900 group-hover:text-white transition-colors">
                          <Icon className="size-3.5" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-xs font-medium text-slate-800">
                            {action.label}
                          </span>
                          <span className="block text-[10px] leading-snug text-slate-500">
                            {action.description}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : null}
          <MessageScrollerButton />
        </MessageScroller>
      </MessageScrollerProvider>

      {pending && !stream ? (
        <p className="px-3 pb-1 text-[11px] text-slate-400">正在回复…</p>
      ) : null}
      {error ? (
        insufficientBalance ? (
          <div className="mx-3 mb-1.5 flex items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50/80 px-2.5 py-2 text-[11px]">
            <span className="font-medium text-rose-700">{error}</span>
            <button
              type="button"
              onClick={() => useSettingsDialog.getState().openDialog()}
              className="inline-flex h-6 shrink-0 items-center gap-1 rounded-md bg-slate-900 px-2.5 text-[11px] font-medium text-white transition-colors hover:bg-slate-800 cursor-pointer"
            >
              <CreditCard className="size-3" />
              <span>去充值</span>
            </button>
          </div>
        ) : (
          <p className="px-3 pb-1 text-[11px] text-red-600">{error}</p>
        )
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
                title={
                  file.publicUrl
                    ? `${file.filename}（已同步到个人图库）`
                    : file.filename
                }
                className="inline-flex max-w-[200px] items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-1.5 py-1 text-[11px] text-slate-700"
              >
                {file.publicUrl ? (
                  // biome-ignore lint/performance/noImgElement: 附件图片缩略图
                  <img
                    src={file.publicUrl}
                    alt={file.filename}
                    className="size-6 shrink-0 rounded object-cover"
                  />
                ) : (
                  <FileText className="size-3 shrink-0 text-slate-400" />
                )}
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
            placeholder="输入要求，或直接粘贴 / 拖拽图片与简历文档…"
            className="max-h-28 text-xs"
            onChange={(event) => setDraft(event.target.value)}
            onPaste={handlePaste}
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
                title="上传图片或文档（支持粘贴与拖拽，图片自动存入图库）"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex h-6 items-center gap-1 rounded-md px-1.5 text-[11px] text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 disabled:pointer-events-none disabled:opacity-40 cursor-pointer"
              >
                <Paperclip className="size-3.5" />
                {uploading ? <span>上传中</span> : null}
              </button>

              <button
                type="button"
                disabled={pending || uploading}
                aria-pressed={attachVisual}
                title="开启后，发送时自动把当前 A4 画布截图发给 AI 视觉审阅（未开启时 AI 也可在需要时自动按需查看）"
                onClick={() => setAttachVisual((value) => !value)}
                className={`inline-flex h-6 items-center gap-1 rounded-md px-2 text-[11px] font-medium transition-colors disabled:pointer-events-none disabled:opacity-40 cursor-pointer ${
                  attachVisual
                    ? "bg-slate-900 text-white"
                    : "text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                }`}
              >
                <Eye className="size-3" />
                <span>看画布</span>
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
