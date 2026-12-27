import "server-only";

import { and, eq, gte, inArray, sql } from "drizzle-orm";
import { aiFiles, db } from "@/db";
import { ensureAiAccount } from "@/server/ai-ledger";

const DAILY_FILE_COUNT_LIMIT = 20;
const DAILY_FILE_BYTES_LIMIT = 50 * 1024 * 1024;
const WINDOW_MS = 24 * 60 * 60 * 1000;

export class AiFileAccessError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

/** 上传前校验余额与 24 小时滚动配额，阻止零余额用户无限刷 DeepSeek 文件存储与 OCR */
export async function assertCanUploadAiFile(
  userId: string,
  byteSize: number,
): Promise<void> {
  const balance = await ensureAiAccount(userId);
  if (balance <= BigInt(0)) {
    throw new AiFileAccessError("账号可用额度不足，暂无法上传分析文件", 402);
  }

  const since = new Date(Date.now() - WINDOW_MS);
  const [usage] = await db
    .select({
      count: sql<number>`count(*)::int`,
      bytes: sql<string>`coalesce(sum(${aiFiles.byteSize}), 0)`,
    })
    .from(aiFiles)
    .where(and(eq(aiFiles.userId, userId), gte(aiFiles.createdAt, since)));

  const count = usage?.count ?? 0;
  const bytes = Number(usage?.bytes ?? 0);
  if (count >= DAILY_FILE_COUNT_LIMIT) {
    throw new AiFileAccessError(
      `24 小时内最多上传 ${DAILY_FILE_COUNT_LIMIT} 个文件，请稍后再试`,
      429,
    );
  }
  if (!Number.isFinite(bytes) || bytes + byteSize > DAILY_FILE_BYTES_LIMIT) {
    throw new AiFileAccessError(
      "24 小时内累计上传文件不能超过 50MB，请稍后再试",
      429,
    );
  }
}

export async function recordAiFile(
  userId: string,
  file: { id: string; filename: string; bytes: number },
): Promise<void> {
  await db
    .insert(aiFiles)
    .values({
      userId,
      providerFileId: file.id,
      filename: file.filename.slice(0, 160),
      byteSize: Math.max(0, Math.round(file.bytes)),
    })
    .onConflictDoNothing();
}

/**
 * 校验对话中引用的全部 file_id 均归属当前用户，并返回文件字节数映射供计费预估使用。
 */
export async function verifyUserAiFiles(
  userId: string,
  fileIds: string[],
): Promise<Map<string, number>> {
  const uniqueIds = Array.from(new Set(fileIds));
  if (uniqueIds.length === 0) return new Map();

  const rows = await db
    .select({
      providerFileId: aiFiles.providerFileId,
      byteSize: aiFiles.byteSize,
    })
    .from(aiFiles)
    .where(
      and(
        eq(aiFiles.userId, userId),
        inArray(aiFiles.providerFileId, uniqueIds),
      ),
    );

  const owned = new Map(rows.map((r) => [r.providerFileId, r.byteSize]));
  for (const id of uniqueIds) {
    if (!owned.has(id)) {
      throw new AiFileAccessError("包含无权访问或已失效的附件文件", 403);
    }
  }
  return owned;
}
