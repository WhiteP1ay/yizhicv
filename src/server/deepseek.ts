import "server-only";

import { createDeepSeek } from "@ai-sdk/deepseek";
import { type LanguageModelUsage, streamText } from "ai";
import type { TokenUsage } from "@/server/ai-pricing";

const MODEL = "deepseek-flash";
const DEFAULT_BASE_URL = "https://api.deepseek.com";

export function readPlatformKey() {
  const key = process.env.DEEPSEEK_API_KEY?.trim() ?? "";
  return key || null;
}

function readBaseUrl() {
  const raw = process.env.DEEPSEEK_BASE_URL?.trim() || DEFAULT_BASE_URL;
  if (!raw.startsWith("https://")) return DEFAULT_BASE_URL;
  return raw.replace(/\/$/, "");
}

function finiteCount(value: number | undefined): number | undefined {
  return typeof value === "number" && Number.isFinite(value)
    ? value
    : undefined;
}

function rawCount(
  raw: LanguageModelUsage["raw"],
  key: string,
): number | undefined {
  if (!raw) return undefined;
  const value = raw[key];
  return typeof value === "number" && Number.isFinite(value)
    ? value
    : undefined;
}

/**
 * 命中用 cacheReadTokens，未命中用 noCacheTokens。
 * 标准字段缺失时回退到 DeepSeek 原始 usage。两边都没有则整段输入按未命中计。
 */
export function platformUsage(usage: LanguageModelUsage): TokenUsage {
  const hit =
    finiteCount(usage.inputTokenDetails.cacheReadTokens) ??
    rawCount(usage.raw, "prompt_cache_hit_tokens");
  const miss =
    finiteCount(usage.inputTokenDetails.noCacheTokens) ??
    rawCount(usage.raw, "prompt_cache_miss_tokens");
  const mapped: TokenUsage = {
    prompt_tokens: finiteCount(usage.inputTokens),
    completion_tokens: finiteCount(usage.outputTokens),
    prompt_cache_hit_tokens: hit,
    prompt_cache_miss_tokens: miss,
  };
  if (
    mapped.prompt_tokens == null &&
    mapped.completion_tokens == null &&
    mapped.prompt_cache_hit_tokens == null &&
    mapped.prompt_cache_miss_tokens == null
  ) {
    throw new Error("模型没有返回用量");
  }
  return mapped;
}

export function streamPlatformChat(options: {
  apiKey: string;
  messages: { role: "user" | "assistant"; content: string }[];
  maxTokens: number;
  abortSignal: AbortSignal;
}) {
  const deepseek = createDeepSeek({
    apiKey: options.apiKey,
    baseURL: readBaseUrl(),
  });
  return streamText({
    model: deepseek.chat(MODEL),
    messages: options.messages,
    maxOutputTokens: options.maxTokens,
    abortSignal: options.abortSignal,
    timeout: 60_000,
    maxRetries: 0,
  });
}
