import "server-only";

import type { AiFileAttachment } from "@/lib/shared/ai-threads";
import type { TokenUsage } from "@/server/ai-pricing";

const MODEL = "deepseek-flash";
const DEFAULT_BASE_URL = "https://api.deepseek.com";

export type DeepSeekChatInput = {
  role: "user" | "assistant";
  content: string;
  files?: AiFileAttachment[];
};

export type DeepSeekStreamChunk =
  | { type: "reasoning"; text: string }
  | { type: "delta"; text: string }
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

type WireMessage =
  | { role: "latest_reminder"; content: string }
  | {
      role: "user" | "assistant";
      content:
        | string
        | Array<
            { type: "file"; file_id: string } | { type: "text"; text: string }
          >;
    };

function buildWireMessages(messages: DeepSeekChatInput[]): WireMessage[] {
  const lastUserIndex = messages.findLastIndex((m) => m.role === "user");
  const result: WireMessage[] = [];

  for (let i = 0; i < messages.length; i += 1) {
    const msg = messages[i];
    // DeepSeek 用户元信息标记：必须紧邻放在最后一条 user 消息正上方
    if (i === lastUserIndex) {
      result.push({
        role: "latest_reminder",
        content: buildLatestReminder(),
      });
    }

    if (msg.role === "user" && msg.files && msg.files.length > 0) {
      const parts: Array<
        { type: "file"; file_id: string } | { type: "text"; text: string }
      > = msg.files.map((file) => ({
        type: "file",
        file_id: file.id,
      }));
      parts.push({ type: "text", text: msg.content });
      result.push({ role: "user", content: parts });
    } else {
      result.push({ role: msg.role, content: msg.content });
    }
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
 * - 联网搜索（deepseek_web_search）与深度思考搜索
 * - 阅读链接（deepseek_read_url）
 * - 文件输入（file_id 内容块）
 * - 用户元信息标记（latest_reminder）
 * - 会话标题自动生成（title.enabled）
 * - 模型内容安全（safety_check）
 */
export async function* streamDeepSeekChat(options: {
  apiKey: string;
  messages: DeepSeekChatInput[];
  maxTokens: number;
  thinking: boolean;
  webSearch: boolean;
  readUrl: boolean;
  generateTitle: boolean;
  abortSignal: AbortSignal;
}): AsyncGenerator<DeepSeekStreamChunk> {
  const tools: Array<{ type: string }> = [];
  if (options.webSearch) tools.push({ type: "deepseek_web_search" });
  if (options.readUrl) tools.push({ type: "deepseek_read_url" });

  const body: Record<string, unknown> = {
    model: MODEL,
    messages: buildWireMessages(options.messages),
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
