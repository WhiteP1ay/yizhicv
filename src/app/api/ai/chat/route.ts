import { NextResponse } from "next/server";
import { z } from "zod";
import {
  AI_MAX_FILES_PER_MESSAGE,
  AI_MAX_MESSAGE_CHARS,
  aiFileAttachmentSchema,
} from "@/lib/shared/ai-threads";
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
import { withApiAuth } from "@/server/api-auth";
import {
  DeepSeekApiError,
  type DeepSeekChatInput,
  readPlatformKey,
  streamDeepSeekChat,
} from "@/server/deepseek";
import { checkRateLimit } from "@/server/rate-limit";
import { readJsonObject } from "@/server/request-json";

const chatMessageSchema = z
  .object({
    role: z.enum(["user", "assistant"]),
    content: z.string().trim().max(AI_MAX_MESSAGE_CHARS),
    files: z
      .array(aiFileAttachmentSchema)
      .max(AI_MAX_FILES_PER_MESSAGE)
      .optional(),
  })
  .refine((turn) => turn.content.length > 0 || (turn.files?.length ?? 0) > 0)
  .transform(
    (turn): DeepSeekChatInput => ({
      role: turn.role,
      content: turn.content || "请阅读并分析上传的文件。",
      ...(turn.role === "user" && turn.files?.length
        ? { files: turn.files }
        : {}),
    }),
  );

const chatRequestSchema = z.object({
  messages: z
    .array(chatMessageSchema)
    .min(1)
    .max(40)
    .refine((list) => list[list.length - 1]?.role === "user"),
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
  | {
      type: "done";
      message: string;
      reasoning?: string;
      title?: string;
      balancePicoCny: string;
    }
  | { type: "error"; message: string };

function platformStreamResponse(options: {
  userId: string;
  requestId: string;
  apiKey: string;
  messages: DeepSeekChatInput[];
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
  let generatedTitle: string | undefined;
  let reportedUsage: TokenUsage | null = null;

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: PlatformEvent) => {
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify(event)}\n\n`),
        );
      };

      try {
        for await (const chunk of streamDeepSeekChat({
          apiKey: options.apiKey,
          messages: options.messages,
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
          } else if (chunk.type === "title") {
            generatedTitle = chunk.title;
          } else if (chunk.type === "usage") {
            reportedUsage = chunk.usage;
          }
        }

        const totalEmittedChars = emittedText.length + emittedReasoning.length;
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
          ...(generatedTitle ? { title: generatedTitle } : {}),
          balancePicoCny: settled.balancePicoCny.toString(),
        });
        controller.close();
      } catch (error) {
        if (!finished) {
          const totalEmittedChars =
            emittedText.length + emittedReasoning.length;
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
  const rate = checkRateLimit(`ai-chat:${user.id}`, 20, 60_000);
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

  const { messages, thinking, webSearch, readUrl, generateTitle } = parsed.data;

  const apiKey = readPlatformKey();
  if (!apiKey) {
    return NextResponse.json({ message: "模型服务未就绪" }, { status: 503 });
  }

  // 校验所有引用的 file_id 均属于当前用户，杜绝共享 DeepSeek 文件空间下的跨用户 IDOR
  const requestedFileIds: string[] = [];
  for (const m of messages) {
    if (m.files) {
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

  const requestId = crypto.randomUUID();
  const estimatedInputTokens = estimatePromptTokens(
    messages.map((m) => ({
      content: m.content,
      fileBytes: m.files?.map((f) => ownedFileBytes.get(f.id) ?? 0),
    })),
    { webSearch, readUrl, thinking },
  );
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
