import "server-only";

type Bucket = {
  timestamps: number[];
};

const buckets = new Map<string, Bucket>();
let lastPruneAt = 0;

function pruneExpired(now: number, maxWindowMs: number) {
  if (now - lastPruneAt < 60_000) return;
  lastPruneAt = now;
  const cutoff = now - maxWindowMs;
  for (const [key, bucket] of buckets) {
    const kept = bucket.timestamps.filter((t) => t > cutoff);
    if (kept.length === 0) buckets.delete(key);
    else bucket.timestamps = kept;
  }
}

/**
 * 进程内滑动窗口限流器：防止单账号高频刷模型/上传/内容审查接口。
 */
export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): { ok: true } | { ok: false; retryAfterSeconds: number } {
  const now = Date.now();
  pruneExpired(now, Math.max(windowMs, 5 * 60_000));

  const cutoff = now - windowMs;
  const existing = buckets.get(key);
  const active = existing ? existing.timestamps.filter((t) => t > cutoff) : [];

  if (active.length >= limit) {
    const oldest = active[0] ?? now;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + windowMs - now) / 1000),
    );
    buckets.set(key, { timestamps: active });
    return { ok: false, retryAfterSeconds };
  }

  active.push(now);
  buckets.set(key, { timestamps: active });
  return { ok: true };
}
