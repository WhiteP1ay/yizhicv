import "server-only";

import type { AiFileAttachment } from "@/lib/shared/ai-threads";
import type {
  DeepSeekFunctionTool,
  ResumeToolCall,
} from "@/lib/shared/resume-ops";
import type { TokenUsage } from "@/server/ai-pricing";
import { objectKeyFromPublicUrl } from "@/server/oss";

const MODEL = "deepseek-flash";
const DEFAULT_BASE_URL = "https://api.deepseek.com";

export type DeepSeekChatInput =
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

export type DeepSeekStreamChunk =
  | { type: "reasoning"; text: string }
  | { type: "delta"; text: string }
  | { type: "tool_status"; name: string }
  | { type: "tool_calls"; calls: ResumeToolCall[] }
  | { type: "finish_reason"; reason: string }
  | { type: "title"; title: string }
  | { type: "usage"; usage: TokenUsage };

export class DeepSeekApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export function readPlatformKey() {
  const key = process.env.DEEPSEEK_API_KEY?.trim() ?? "";
  return key || null;
}

export function readBaseUrl() {
  const raw = process.env.DEEPSEEK_BASE_URL?.trim() || DEFAULT_BASE_URL;
  if (!raw.startsWith("https://")) return DEFAULT_BASE_URL;
  return raw.replace(/\/$/, "");
}

function buildLatestReminder() {
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const year = parts.find((part) => part.type === "year")?.value ?? "2026";
  const month = parts.find((part) => part.type === "month")?.value ?? "01";
  const day = parts.find((part) => part.type === "day")?.value ?? "01";
  const weekday = new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    weekday: "long",
  }).format(now);
  return `${year}-${month}-${day},${weekday},,Web,中文`;
}

type WireToolCall = {
  id: string;
  type: "function";
  function: {
    name: string;
    arguments: string;
  };
};

type WireContentPart =
  | { type: "file"; file_id: string }
  | { type: "image_url"; image_url: { url: string } }
  | { type: "text"; text: string };

type WireMessage =
  | { role: "system"; content: string }
  | { role: "latest_reminder"; content: string }
  | {
      role: "user";
      content: string | WireContentPart[];
    }
  | {
      role: "assistant";
      content: string;
      reasoning_content?: string;
      tool_calls?: WireToolCall[];
    }
  | {
      role: "tool";
      tool_call_id: string;
      content: string | WireContentPart[];
    };

function buildWireMessages(
  messages: DeepSeekChatInput[],
  options: { systemPrompt?: string; resumeContextNote?: string },
): WireMessage[] {
  const lastUserIndex = messages.findLastIndex((m) => m.role === "user");
  const result: WireMessage[] = [];

  if (options.systemPrompt) {
    result.push({ role: "system", content: options.systemPrompt });
  }

  for (let i = 0; i < messages.length; i += 1) {
    const msg = messages[i];
    // DeepSeek 用户元信息标记：必须紧邻放在最后一条 user 消息正上方
    if (i === lastUserIndex) {
      result.push({
        role: "latest_reminder",
        content: buildLatestReminder(),
      });
    }

    if (msg.role === "user") {
      const storedImages = (msg.files ?? []).filter((file) =>
        Boolean(file.publicUrl),
      );
      const storedImagesNote =
        storedImages.length > 0
          ? `\n\n[已自动存入用户图库的附件图片]\n${storedImages
              .map(
                (file) => `- ${file.filename} -> publicUrl: ${file.publicUrl}`,
              )
              .join(
                "\n",
              )}\n（如需设为简历头像或插图，可直接使用上述 publicUrl 并标记 data-stored="true"）`
          : "";

      const textContent =
        i === lastUserIndex && options.resumeContextNote
          ? `${msg.content}${storedImagesNote}\n\n${options.resumeContextNote}`
          : `${msg.content}${storedImagesNote}`;

      const hasFiles = Boolean(msg.files && msg.files.length > 0);
      const hasImages = Boolean(msg.images && msg.images.length > 0);
      if (hasFiles || hasImages) {
        const parts: WireContentPart[] = [];
        for (const file of msg.files ?? []) {
          // 已存入本站 OSS 的图片附件直走原生多模态 image_url，保真度与色彩还原远高于 user_data 文件解析
          const isTrustedOssImage =
            Boolean(file.publicUrl) &&
            file.publicUrl?.startsWith("https://") &&
            Boolean(objectKeyFromPublicUrl(file.publicUrl));
          if (isTrustedOssImage && file.publicUrl) {
            parts.push({
              type: "image_url",
              image_url: { url: file.publicUrl },
            });
          } else {
            parts.push({ type: "file", file_id: file.id });
          }
        }
        for (const url of msg.images ?? []) {
          parts.push({ type: "image_url", image_url: { url } });
        }
        parts.push({ type: "text", text: textContent });
        result.push({ role: "user", content: parts });
      } else {
        result.push({ role: "user", content: textContent });
      }
      continue;
    }

    if (msg.role === "tool") {
      if (msg.images && msg.images.length > 0) {
        const parts: WireContentPart[] = msg.images.map((url) => ({
          type: "image_url",
          image_url: { url },
        }));
        parts.push({ type: "text", text: msg.content });
        result.push({
          role: "tool",
          tool_call_id: msg.toolCallId,
          content: parts,
        });
      } else {
        result.push({
          role: "tool",
          tool_call_id: msg.toolCallId,
          content: msg.content,
        });
      }
      continue;
    }

    const assistantMsg: WireMessage = {
      role: "assistant",
      content: msg.content,
      ...(msg.reasoning ? { reasoning_content: msg.reasoning } : {}),
      ...(msg.toolCalls && msg.toolCalls.length > 0
        ? {
            tool_calls: msg.toolCalls.map((call) => ({
              id: call.id,
              type: "function",
              function: {
                name: call.name,
                arguments: call.arguments,
              },
            })),
          }
        : {}),
    };
    result.push(assistantMsg);
  }

  return result;
}

function finiteNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value)
    ? value
    : undefined;
}

function extractUsage(raw: Record<string, unknown>): TokenUsage | null {
  const promptTokens = finiteNumber(raw.prompt_tokens);
  const completionTokens = finiteNumber(raw.completion_tokens);
  const details =
    raw.prompt_tokens_details && typeof raw.prompt_tokens_details === "object"
      ? (raw.prompt_tokens_details as Record<string, unknown>)
      : null;
  const hit =
    finiteNumber(raw.prompt_cache_hit_tokens) ??
    finiteNumber(details?.cached_tokens);
  const miss = finiteNumber(raw.prompt_cache_miss_tokens);

  if (
    promptTokens == null &&
    completionTokens == null &&
    hit == null &&
    miss == null
  ) {
    return null;
  }

  return {
    prompt_tokens: promptTokens,
    completion_tokens: completionTokens,
    prompt_cache_hit_tokens: hit,
    prompt_cache_miss_tokens: miss,
  };
}

/**
 * 直连 DeepSeek Chat Completions SSE，原生支持：
 * - 思考模式（thinking）
 * - 联网搜索（deepseek_web_search）与阅读链接（deepseek_read_url）
 * - 自定义 Function Calling（简历修改与画布测量工具）
 * - 文件输入（file_id 内容块）
 * - 用户元信息标记（latest_reminder）
 * - 会话标题自动生成（title.enabled）
 * - 模型内容安全（safety_check）
 */
export async function* streamDeepSeekChat(options: {
  apiKey: string;
  messages: DeepSeekChatInput[];
  systemPrompt?: string;
  resumeContextNote?: string;
  functionTools?: DeepSeekFunctionTool[];
  maxTokens: number;
  thinking: boolean;
  webSearch: boolean;
  readUrl: boolean;
  generateTitle: boolean;
  abortSignal: AbortSignal;
}): AsyncGenerator<DeepSeekStreamChunk> {
  const tools: Array<{ type: string } | DeepSeekFunctionTool> = [];
  if (options.webSearch) tools.push({ type: "deepseek_web_search" });
  if (options.readUrl) tools.push({ type: "deepseek_read_url" });
  if (options.functionTools && options.functionTools.length > 0) {
    tools.push(...options.functionTools);
  }

  const body: Record<string, unknown> = {
    model: MODEL,
    messages: buildWireMessages(options.messages, {
      systemPrompt: options.systemPrompt,
      resumeContextNote: options.resumeContextNote,
    }),
    max_tokens: options.maxTokens,
    stream: true,
    stream_options: { include_usage: true },
    thinking: { type: options.thinking ? "enabled" : "disabled" },
    safety_check: { level: "high" },
  };
  if (tools.length > 0) {
    body.tools = tools;
  }
  if (options.generateTitle) {
    body.title = { enabled: true };
  }

  const response = await fetch(`${readBaseUrl()}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${options.apiKey}`,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.any([
      options.abortSignal,
      AbortSignal.timeout(120_000),
    ]),
  });

  if (!response.ok || !response.body) {
    const text = await response.text().catch(() => "");
    let message = "模型请求失败";
    try {
      const parsed = JSON.parse(text) as { error?: { message?: string } };
      if (parsed.error?.message) message = parsed.error.message;
    } catch {
      // 忽略非 JSON 错误体
    }
    throw new DeepSeekApiError(message, response.status || 502);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  const toolCallAccumulator = new Map<
    number,
    { id: string; name: string; arguments: string; notified: boolean }
  >();

  const processLine = (line: string): DeepSeekStreamChunk[] => {
    const trimmed = line.trim();
    if (!trimmed.startsWith("data:")) return [];
    const payload = trimmed.slice(5).trim();
    if (!payload || payload === "[DONE]") return [];

    let json: Record<string, unknown>;
    try {
      json = JSON.parse(payload) as Record<string, unknown>;
    } catch {
      return [];
    }

    const events: DeepSeekStreamChunk[] = [];
    const choices = Array.isArray(json.choices) ? json.choices : [];
    const first =
      choices[0] && typeof choices[0] === "object"
        ? (choices[0] as Record<string, unknown>)
        : null;
    const delta =
      first?.delta && typeof first.delta === "object"
        ? (first.delta as Record<string, unknown>)
        : null;

    if (
      typeof delta?.reasoning_content === "string" &&
      delta.reasoning_content
    ) {
      events.push({ type: "reasoning", text: delta.reasoning_content });
    }
    if (typeof delta?.content === "string" && delta.content) {
      events.push({ type: "delta", text: delta.content });
    }

    if (Array.isArray(delta?.tool_calls)) {
      for (const rawItem of delta.tool_calls) {
        if (!rawItem || typeof rawItem !== "object") continue;
        const item = rawItem as {
          index?: unknown;
          id?: unknown;
          function?: { name?: unknown; arguments?: unknown };
        };
        const index =
          typeof item.index === "number" && Number.isInteger(item.index)
            ? item.index
            : toolCallAccumulator.size;
        const entry = toolCallAccumulator.get(index) ?? {
          id: "",
          name: "",
          arguments: "",
          notified: false,
        };
        if (typeof item.id === "string" && item.id) {
          entry.id += item.id;
        }
        if (typeof item.function?.name === "string" && item.function.name) {
          entry.name += item.function.name;
          if (!entry.notified) {
            entry.notified = true;
            events.push({ type: "tool_status", name: entry.name });
          }
        }
        if (
          typeof item.function?.arguments === "string" &&
          item.function.arguments
        ) {
          entry.arguments += item.function.arguments;
        }
        toolCallAccumulator.set(index, entry);
      }
    }

    if (typeof first?.finish_reason === "string" && first.finish_reason) {
      events.push({ type: "finish_reason", reason: first.finish_reason });
    }

    const titleCandidate =
      typeof json.title === "string"
        ? json.title
        : typeof delta?.title === "string"
          ? delta.title
          : null;
    if (titleCandidate?.trim()) {
      events.push({ type: "title", title: titleCandidate.trim() });
    }

    if (json.usage && typeof json.usage === "object") {
      const usage = extractUsage(json.usage as Record<string, unknown>);
      if (usage) events.push({ type: "usage", usage });
    }

    return events;
  };

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        for (const event of processLine(line)) {
          yield event;
        }
      }
    }
    if (buffer.trim()) {
      for (const event of processLine(buffer)) {
        yield event;
      }
    }

    if (toolCallAccumulator.size > 0) {
      const calls: ResumeToolCall[] = Array.from(toolCallAccumulator.entries())
        .sort(([a], [b]) => a - b)
        .map(([index, entry]) => ({
          id: entry.id || `call_${index}_${crypto.randomUUID().slice(0, 8)}`,
          name: entry.name,
          arguments: entry.arguments || "{}",
        }))
        .filter((call) => call.name.length > 0);
      if (calls.length > 0) {
        yield { type: "tool_calls", calls };
      }
    }
  } finally {
    reader.releaseLock();
  }
}

const RICH_LAYOUT_EXTS = new Set(["pdf", "doc", "docx", "ppt", "pptx"]);

function resolveFilePurpose(
  filename: string,
): "rich_layout_recognition" | "user_data" {
  const ext = filename.split(".").pop()?.toLowerCase() ?? "";
  return RICH_LAYOUT_EXTS.has(ext) ? "rich_layout_recognition" : "user_data";
}

/**
 * 上传文件至 DeepSeek Files API（purpose 严格置于 file 之前）。
 */
export async function uploadDeepSeekFile(options: {
  apiKey: string;
  file: File;
}): Promise<{ id: string; filename: string; bytes: number }> {
  const form = new FormData();
  form.append("purpose", resolveFilePurpose(options.file.name));
  form.append("file", options.file, options.file.name);

  const response = await fetch(`${readBaseUrl()}/files`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${options.apiKey}`,
    },
    body: form,
    signal: AbortSignal.timeout(60_000),
  });

  const payload = (await response.json().catch(() => null)) as {
    id?: string;
    filename?: string;
    bytes?: number;
    error?: { message?: string };
  } | null;

  if (!response.ok || !payload?.id) {
    throw new DeepSeekApiError(
      payload?.error?.message ?? "文件解析上传失败",
      response.status || 502,
    );
  }

  return {
    id: payload.id,
    filename: payload.filename || options.file.name,
    bytes: payload.bytes ?? options.file.size,
  };
}
