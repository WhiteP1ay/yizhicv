import { NextResponse } from "next/server";
import { z } from "zod";
import {
  AI_MAX_FILES_PER_MESSAGE,
  AI_MAX_MESSAGE_CHARS,
  aiFileAttachmentSchema,
} from "@/lib/shared/ai-threads";
import { RESUME_AI_TOOLS, type ResumeToolCall } from "@/lib/shared/resume-ops";
import { AiFileAccessError, verifyUserAiFiles } from "@/server/ai-files";
import {
  beginDirectUse,
  releaseDirectUse,
  settleDirectUse,
} from "@/server/ai-ledger";
import {
  estimatePromptTokens,
  type TokenPrices,
  type TokenUsage,
} from "@/server/ai-pricing";
import {
  buildDynamicResumeContextNote,
  RESUME_SYSTEM_PROMPT,
} from "@/server/ai-prompts";
import { withApiAuth } from "@/server/api-auth";
import {
  DeepSeekApiError,
  type DeepSeekChatInput,
  readPlatformKey,
  streamDeepSeekChat,
} from "@/server/deepseek";
import { checkRateLimit } from "@/server/rate-limit";
import { readJsonObject } from "@/server/request-json";

const MAX_RESUME_SNAPSHOT_CHARS = 120_000;
const MAX_TOOL_ARGS_CHARS = 80_000;
const MAX_VISUAL_IMAGE_CHARS = 420_000;
const MAX_VISUAL_IMAGES_PER_REQUEST = 4;

const visualDataUrlSchema = z
  .string()
  .max(MAX_VISUAL_IMAGE_CHARS)
  .refine((url) =>
    /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(url),
  );

const toolCallInputSchema = z.object({
  id: z.string().trim().min(1).max(128),
  name: z.string().trim().min(1).max(64),
  arguments: z.string().max(MAX_TOOL_ARGS_CHARS),
});

const userMessageSchema = z
  .object({
    role: z.literal("user"),
    content: z.string().trim().max(AI_MAX_MESSAGE_CHARS),
    files: z
      .array(aiFileAttachmentSchema)
      .max(AI_MAX_FILES_PER_MESSAGE)
      .optional(),
    images: z.array(visualDataUrlSchema).max(2).optional(),
  })
  .refine(
    (turn) =>
      turn.content.length > 0 ||
      (turn.files?.length ?? 0) > 0 ||
      (turn.images?.length ?? 0) > 0,
  )
  .transform(
    (turn): DeepSeekChatInput => ({
      role: "user",
      content: turn.content || "请阅读并分析上传的文件。",
      ...(turn.files?.length ? { files: turn.files } : {}),
      ...(turn.images?.length ? { images: turn.images } : {}),
    }),
  );

const assistantMessageSchema = z
  .object({
    role: z.literal("assistant"),
    content: z.string().max(AI_MAX_MESSAGE_CHARS).default(""),
    reasoning: z
      .string()
      .max(AI_MAX_MESSAGE_CHARS * 2)
      .optional(),
    toolCalls: z.array(toolCallInputSchema).max(20).optional(),
  })
  .refine(
    (turn) =>
      turn.content.trim().length > 0 || (turn.toolCalls?.length ?? 0) > 0,
  )
  .transform(
    (turn): DeepSeekChatInput => ({
      role: "assistant",
      content: turn.content,
      ...(turn.reasoning ? { reasoning: turn.reasoning } : {}),
      ...(turn.toolCalls?.length ? { toolCalls: turn.toolCalls } : {}),
    }),
  );

const toolResultMessageSchema = z
  .object({
    role: z.literal("tool"),
    toolCallId: z.string().trim().min(1).max(128),
    content: z.string().trim().min(1).max(AI_MAX_MESSAGE_CHARS),
    images: z.array(visualDataUrlSchema).max(2).optional(),
  })
  .transform(
    (turn): DeepSeekChatInput => ({
      role: "tool",
      toolCallId: turn.toolCallId,
      content: turn.content,
      ...(turn.images?.length ? { images: turn.images } : {}),
    }),
  );

const chatMessageSchema = z.union([
  userMessageSchema,
  assistantMessageSchema,
  toolResultMessageSchema,
]);

const canvasSectionMetricSchema = z.object({
  id: z.string().max(64),
  slot: z.enum(["main", "sidebar"]),
  heightPx: z.number().min(0).max(20_000),
  ratio: z.number().min(0).max(20),
  clipped: z.boolean(),
});

const canvasWidowLineSchema = z.object({
  sectionId: z.string().max(64),
  text: z.string().max(120),
  lastLineRatio: z.number().min(0).max(1),
});

const canvasMetricSchema = z.object({
  pageId: z.string().max(64),
  pageIndex: z.number().int().min(0).max(4),
  overflowPx: z.number().min(0).max(20_000),
  remainingPx: z.number().min(-20_000).max(20_000).default(0),
  heightRatio: z.number().min(0).max(20),
  sectionCount: z.number().int().min(0).max(200),
  columnHeights: z
    .object({
      sidebarPx: z.number().min(0).max(20_000),
      mainPx: z.number().min(0).max(20_000),
    })
    .optional(),
  sections: z.array(canvasSectionMetricSchema).max(60).optional(),
  widowLines: z.array(canvasWidowLineSchema).max(12).optional(),
});

const resumeContextSchema = z.object({
  snapshotJson: z.string().min(2).max(MAX_RESUME_SNAPSHOT_CHARS),
  activeSectionId: z.string().max(64).nullable().optional(),
  canvasMetrics: z.array(canvasMetricSchema).max(4).optional(),
});

const chatRequestSchema = z.object({
  messages: z
    .array(chatMessageSchema)
    .min(1)
    .max(52)
    .refine((list) => {
      const last = list[list.length - 1];
      return last?.role === "user" || last?.role === "tool";
    }),
  resumeContext: resumeContextSchema.optional(),
  enableResumeTools: z.boolean().default(true),
  thinking: z.boolean().default(false),
  webSearch: z.boolean().default(false),
  readUrl: z.boolean().default(true),
  generateTitle: z.boolean().default(false),
});

function failureMessage(error: unknown): { status: number; message: string } {
  if (error instanceof DeepSeekApiError) {
    if (error.status === 401 || error.status === 403) {
      return { status: 503, message: "模型服务鉴权异常" };
    }
    if (error.status === 429) {
      return { status: 429, message: "请求太频繁，稍后再试" };
    }
    if (error.status === 400) {
      return { status: 400, message: error.message || "请求参数不支持" };
    }
    return { status: 502, message: "模型请求失败，请稍后重试" };
  }
  if (error instanceof Error && error.name === "TimeoutError") {
    return { status: 504, message: "请求超时，请稍后重试" };
  }
  return { status: 502, message: "模型请求失败，请稍后重试" };
}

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
      balancePicoCny: string;
    }
  | { type: "error"; message: string };

function platformStreamResponse(options: {
  userId: string;
  requestId: string;
  apiKey: string;
  messages: DeepSeekChatInput[];
  systemPrompt?: string;
  resumeContextNote?: string;
  enableResumeTools: boolean;
  estimatedInputTokens: number;
  hasExpensiveTools: boolean;
  maxTokens: number;
  prices: TokenPrices;
  thinking: boolean;
  webSearch: boolean;
  readUrl: boolean;
  generateTitle: boolean;
  abortSignal: AbortSignal;
  onCancel: () => void;
}) {
  const encoder = new TextEncoder();
  let finished = false;
  let emittedText = "";
  let emittedReasoning = "";
  let emittedToolCalls: ResumeToolCall[] = [];
  let finishReason: string | undefined;
  let generatedTitle: string | undefined;
  let reportedUsage: TokenUsage | null = null;

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: PlatformEvent) => {
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify(event)}\n\n`),
        );
      };

      const totalOutputChars = () =>
        emittedText.length +
        emittedReasoning.length +
        emittedToolCalls.reduce(
          (sum, call) => sum + call.name.length + call.arguments.length,
          0,
        );

      try {
        for await (const chunk of streamDeepSeekChat({
          apiKey: options.apiKey,
          messages: options.messages,
          systemPrompt: options.systemPrompt,
          resumeContextNote: options.resumeContextNote,
          functionTools: options.enableResumeTools
            ? RESUME_AI_TOOLS
            : undefined,
          maxTokens: options.maxTokens,
          thinking: options.thinking,
          webSearch: options.webSearch,
          readUrl: options.readUrl,
          generateTitle: options.generateTitle,
          abortSignal: options.abortSignal,
        })) {
          if (chunk.type === "reasoning") {
            emittedReasoning += chunk.text;
            send({ type: "reasoning", text: chunk.text });
          } else if (chunk.type === "delta") {
            emittedText += chunk.text;
            send({ type: "delta", text: chunk.text });
          } else if (chunk.type === "tool_status") {
            send({ type: "tool_status", name: chunk.name });
          } else if (chunk.type === "tool_calls") {
            emittedToolCalls = chunk.calls;
          } else if (chunk.type === "finish_reason") {
            finishReason = chunk.reason;
          } else if (chunk.type === "title") {
            generatedTitle = chunk.title;
          } else if (chunk.type === "usage") {
            reportedUsage = chunk.usage;
          }
        }

        const totalEmittedChars = totalOutputChars();
        const usage: TokenUsage = reportedUsage ?? {
          prompt_tokens: options.estimatedInputTokens,
          prompt_cache_miss_tokens: options.estimatedInputTokens,
          prompt_cache_hit_tokens: 0,
          completion_tokens: Math.max(1, Math.ceil(totalEmittedChars / 2)),
        };

        const settled = await settleDirectUse({
          userId: options.userId,
          requestId: options.requestId,
          usage,
          prices: options.prices,
        });
        finished = true;
        send({
          type: "done",
          message: emittedText,
          ...(emittedReasoning ? { reasoning: emittedReasoning } : {}),
          ...(emittedToolCalls.length > 0
            ? { toolCalls: emittedToolCalls }
            : {}),
          ...(finishReason ? { finishReason } : {}),
          ...(generatedTitle ? { title: generatedTitle } : {}),
          balancePicoCny: settled.balancePicoCny.toString(),
        });
        controller.close();
      } catch (error) {
        if (!finished) {
          const totalEmittedChars = totalOutputChars();
          // 已输出内容，或附带文件/联网且客户端主动中断时，至少按估算输入扣费防白嫖
          const shouldChargePartial =
            totalEmittedChars > 0 ||
            (options.abortSignal.aborted && options.hasExpensiveTools);
          try {
            if (shouldChargePartial) {
              await settleDirectUse({
                userId: options.userId,
                requestId: options.requestId,
                usage: reportedUsage ?? {
                  prompt_tokens: options.estimatedInputTokens,
                  prompt_cache_miss_tokens: options.estimatedInputTokens,
                  prompt_cache_hit_tokens: 0,
                  completion_tokens:
                    totalEmittedChars > 0
                      ? Math.max(1, Math.ceil(totalEmittedChars / 2))
                      : 0,
                },
                prices: options.prices,
              });
            } else {
              await releaseDirectUse(options.userId, options.requestId);
            }
          } catch {
            // 预扣过期后，由之后的请求退回余额。
          }
        }
        if (options.abortSignal.aborted) {
          try {
            controller.close();
          } catch {
            // 客户端已经断开。
          }
          return;
        }
        const failure = failureMessage(error);
        try {
          send({ type: "error", message: failure.message });
          controller.close();
        } catch {
          // 流已经关闭。
        }
      }
    },
    cancel() {
      options.onCancel();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}

export const POST = withApiAuth(async (request, user) => {
  const rate = checkRateLimit(`ai-chat:${user.id}`, 30, 60_000);
  if (!rate.ok) {
    return NextResponse.json(
      { message: `请求太频繁，请 ${rate.retryAfterSeconds} 秒后再试` },
      { status: 429 },
    );
  }

  const parsed = chatRequestSchema.safeParse(await readJsonObject(request));
  if (!parsed.success) {
    return NextResponse.json({ message: "消息格式不正确" }, { status: 400 });
  }

  const {
    messages,
    resumeContext,
    enableResumeTools,
    thinking,
    webSearch,
    readUrl,
    generateTitle,
  } = parsed.data;

  const apiKey = readPlatformKey();
  if (!apiKey) {
    return NextResponse.json({ message: "模型服务未就绪" }, { status: 503 });
  }

  // 校验所有引用的 file_id 均属于当前用户，杜绝共享 DeepSeek 文件空间下的跨用户 IDOR
  const requestedFileIds: string[] = [];
  for (const m of messages) {
    if (m.role === "user" && m.files) {
      for (const f of m.files) requestedFileIds.push(f.id);
    }
  }
  let ownedFileBytes: Map<string, number>;
  try {
    ownedFileBytes = await verifyUserAiFiles(user.id, requestedFileIds);
  } catch (error) {
    if (error instanceof AiFileAccessError) {
      return NextResponse.json(
        { message: error.message },
        { status: error.status },
      );
    }
    return NextResponse.json({ message: "附件校验失败" }, { status: 503 });
  }

  const systemPrompt = enableResumeTools ? RESUME_SYSTEM_PROMPT : undefined;
  const resumeContextNote = resumeContext
    ? buildDynamicResumeContextNote(resumeContext)
    : undefined;

  const tokenEstimateInputs: { content: string; fileBytes?: number[] }[] = [];
  let totalVisualImages = 0;
  if (systemPrompt) {
    tokenEstimateInputs.push({ content: systemPrompt });
  }
  if (resumeContextNote) {
    tokenEstimateInputs.push({ content: resumeContextNote });
  }
  for (const m of messages) {
    if (m.role === "user") {
      if (m.images?.length) totalVisualImages += m.images.length;
      tokenEstimateInputs.push({
        content: m.content,
        fileBytes: m.files?.map((f) => ownedFileBytes.get(f.id) ?? 0),
      });
    } else if (m.role === "assistant") {
      const toolText =
        m.toolCalls?.map((c) => `${c.name}${c.arguments}`).join("") ?? "";
      tokenEstimateInputs.push({ content: `${m.content}${toolText}` });
    } else {
      if (m.images?.length) totalVisualImages += m.images.length;
      tokenEstimateInputs.push({ content: m.content });
    }
  }

  if (totalVisualImages > MAX_VISUAL_IMAGES_PER_REQUEST) {
    return NextResponse.json(
      { message: "单次请求画布截图过多" },
      { status: 400 },
    );
  }

  const requestId = crypto.randomUUID();
  const estimatedInputTokens =
    estimatePromptTokens(tokenEstimateInputs, {
      webSearch,
      readUrl,
      thinking,
    }) +
    totalVisualImages * 512;
  const started = await beginDirectUse({
    userId: user.id,
    requestId,
    estimatedInputTokens,
  });
  if (!started.ok) {
    return NextResponse.json(
      {
        message: "账号可用额度不足",
        balancePicoCny: started.balancePicoCny.toString(),
      },
      { status: 402 },
    );
  }

  const abort = new AbortController();
  const abortFromRequest = () => abort.abort(request.signal.reason);
  if (request.signal.aborted) abortFromRequest();
  else
    request.signal.addEventListener("abort", abortFromRequest, {
      once: true,
    });

  try {
    return platformStreamResponse({
      userId: user.id,
      requestId,
      apiKey,
      messages,
      systemPrompt,
      resumeContextNote,
      enableResumeTools,
      estimatedInputTokens,
      hasExpensiveTools: requestedFileIds.length > 0 || webSearch,
      maxTokens: started.maxTokens,
      prices: started.prices,
      thinking,
      webSearch,
      readUrl,
      generateTitle,
      abortSignal: abort.signal,
      onCancel: () => abort.abort(),
    });
  } catch (error) {
    try {
      await releaseDirectUse(user.id, requestId);
    } catch {
      // 预扣过期后，由之后的请求退回余额。
    }
    const failure = failureMessage(error);
    return NextResponse.json(
      { message: failure.message },
      { status: failure.status },
    );
  }
});
