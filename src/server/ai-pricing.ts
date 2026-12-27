/**
 * 价格来源（2026-11-20）：
 * https://api-docs.deepseek.com/quick_start/pricing/
 * 页面已不再单列 deepseek-chat。当天实测该模型名由 deepseek-flash 承接，
 * 因此按页面上 deepseek-flash 的标价计费：
 *   cache hit  每百万 token $0.006
 *   cache miss 每百万 token $0.30
 *   output     每百万 token $1.20
 * 官方有离峰半价。这里不区分时段，一律按高峰标价扣。
 * 汇率用 2026-11-20 人民币兑美元中间价 1 USD = 6.7131 CNY
 * （中国人民银行授权中国外汇交易中心公布，中国新闻网同日报道）。
 * 换算只说明购买力，扣费按当次 usage 的实际 token 构成，不按固定配比。
 * cache miss 与输出 1:1 时，0.5 元够 49,654 输入 token + 49,654 输出 token。
 */
const FX_CNY_NUMERATOR = BigInt(67131);
const FX_CNY_DENOMINATOR = BigInt(10000);

/** 每百万 token 的美元价，单位是微美元（1 美元 = 1_000_000）。一律用高峰标价。 */
const MICRO_USD_PER_MILLION = {
  hit: BigInt(6000),
  miss: BigInt(300000),
  output: BigInt(1200000),
} as const;

export const MIN_OUTPUT_TOKENS = 16;
export const MAX_OUTPUT_TOKENS = 16384;

export type TokenPrices = {
  hit: bigint;
  miss: bigint;
  output: bigint;
};

export type TokenUsage = {
  prompt_tokens?: number;
  completion_tokens?: number;
  prompt_cache_hit_tokens?: number;
  prompt_cache_miss_tokens?: number;
};

function picoPerToken(microUsdPerMillion: bigint): bigint {
  return (
    (microUsdPerMillion * FX_CNY_NUMERATOR + FX_CNY_DENOMINATOR / BigInt(2)) /
    FX_CNY_DENOMINATOR
  );
}

export function tokenPrices(): TokenPrices {
  return {
    hit: picoPerToken(MICRO_USD_PER_MILLION.hit),
    miss: picoPerToken(MICRO_USD_PER_MILLION.miss),
    output: picoPerToken(MICRO_USD_PER_MILLION.output),
  };
}

function wholeTokens(value: number | undefined): bigint {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    return BigInt(0);
  }
  return BigInt(Math.floor(value));
}

/**
 * 缓存命中和未命中分开计费。接口没拆开时，整段输入按未命中计，避免少扣。
 */
export function usageCostPico(usage: TokenUsage, prices: TokenPrices): bigint {
  const completion = wholeTokens(usage.completion_tokens);
  const split =
    usage.prompt_cache_hit_tokens != null ||
    usage.prompt_cache_miss_tokens != null;
  const hit = split ? wholeTokens(usage.prompt_cache_hit_tokens) : BigInt(0);
  let miss = split
    ? wholeTokens(usage.prompt_cache_miss_tokens)
    : wholeTokens(usage.prompt_tokens);
  if (split) {
    const prompt = wholeTokens(usage.prompt_tokens);
    const covered = hit + miss;
    if (prompt > covered) miss += prompt - covered;
  }
  return hit * prices.hit + miss * prices.miss + completion * prices.output;
}

/** 真实用量回来之前，用偏保守的输入长度（含附件、联网与读链附加开销）先算出预扣与 max_tokens。 */
export function estimatePromptTokens(
  messages: { content: string; fileBytes?: number[] }[],
  options?: {
    webSearch?: boolean;
    readUrl?: boolean;
    thinking?: boolean;
  },
): number {
  let tokens = 16;
  let hasUrl = false;
  for (const message of messages) {
    tokens += 8;
    let ascii = 0;
    for (const char of message.content) {
      const code = char.codePointAt(0) ?? 0;
      if (code > 0x7f) tokens += 1;
      else ascii += 1;
    }
    tokens += Math.ceil(ascii / 4);
    if (!hasUrl && /https?:\/\/\S+/i.test(message.content)) {
      hasUrl = true;
    }
    if (message.fileBytes?.length) {
      for (const byteSize of message.fileBytes) {
        // 附件经文档/图片解析后至少产生千级输入 token，按体积保守折算并封顶
        const estimated = Math.min(
          16_000,
          Math.max(1_500, Math.ceil(byteSize / 256)),
        );
        tokens += estimated;
      }
    }
  }
  if (options?.webSearch) tokens += 3_000;
  if (options?.readUrl && hasUrl) tokens += 3_000;
  if (options?.thinking) tokens += 512;
  return Math.ceil(tokens * 1.2);
}

export type TurnPlan =
  | { ok: false }
  | { ok: true; maxTokens: number; reservePicoCny: bigint };

/**
 * 余额不够按未命中价支付这段输入，再加 16 个 token 的回复时，拒绝这次对话。
 * 否则把 max_tokens 限制在剩余余额能覆盖的长度内，并且不超过 1024。
 */
export function planTurn(
  balancePicoCny: bigint,
  estimatedInputTokens: number,
  prices: TokenPrices,
): TurnPlan {
  const inputTokens =
    estimatedInputTokens > 0 ? BigInt(estimatedInputTokens) : BigInt(1);
  const inputCost = inputTokens * prices.miss;
  const minOutputCost = BigInt(MIN_OUTPUT_TOKENS) * prices.output;
  if (balancePicoCny < inputCost + minOutputCost) return { ok: false };

  const room = balancePicoCny - inputCost;
  let maxTokens = room / prices.output;
  const cap = BigInt(MAX_OUTPUT_TOKENS);
  if (maxTokens > cap) maxTokens = cap;
  if (maxTokens < BigInt(MIN_OUTPUT_TOKENS)) return { ok: false };

  return {
    ok: true,
    maxTokens: Number(maxTokens),
    reservePicoCny: inputCost + maxTokens * prices.output,
  };
}
