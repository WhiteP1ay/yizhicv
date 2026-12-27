import "server-only";

import { and, desc, eq, notInArray } from "drizzle-orm";
import { aiThreads, db } from "@/db";
import {
  AI_THREAD_LIMIT,
  type AiChatTurn,
  type AiThread,
  type AiThreadSummary,
  aiThreadSchema,
  sanitizeThreadTitle,
  titleFromMessages,
} from "@/lib/shared/ai-threads";

const THREAD_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export class AiThreadError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

function clampThreadTimestamp(value?: number): number {
  const now = Date.now();
  if (typeof value !== "number" || !Number.isFinite(value)) return now;
  const min = Date.UTC(2020, 0, 1);
  const max = now + 60_000;
  return Math.min(max, Math.max(min, Math.floor(value)));
}

export function parseStoredThread(value: unknown): AiThread | null {
  const parsed = aiThreadSchema.safeParse(value);
  if (!parsed.success) return null;
  const { id, title, updatedAt, messages } = parsed.data;
  const customTitle = title ? sanitizeThreadTitle(title) : "";
  return {
    id,
    title: customTitle || titleFromMessages(messages),
    updatedAt: clampThreadTimestamp(updatedAt),
    messages,
  };
}

async function pruneThreads(tx: Tx, userId: string) {
  const keep = await tx
    .select({ id: aiThreads.id })
    .from(aiThreads)
    .where(eq(aiThreads.userId, userId))
    .orderBy(desc(aiThreads.updatedAt))
    .limit(AI_THREAD_LIMIT);
  if (keep.length < AI_THREAD_LIMIT) return;
  await tx.delete(aiThreads).where(
    and(
      eq(aiThreads.userId, userId),
      notInArray(
        aiThreads.id,
        keep.map((row) => row.id),
      ),
    ),
  );
}

async function writeThread(tx: Tx, userId: string, thread: AiThread) {
  const [existing] = await tx
    .select({
      userId: aiThreads.userId,
      updatedAt: aiThreads.updatedAt,
    })
    .from(aiThreads)
    .where(eq(aiThreads.id, thread.id))
    .limit(1);
  if (existing && existing.userId !== userId) {
    throw new AiThreadError("找不到这段对话", 404);
  }
  const safeUpdatedAt = clampThreadTimestamp(thread.updatedAt);
  if (existing && existing.updatedAt.getTime() > safeUpdatedAt) return;

  const updatedAt = new Date(safeUpdatedAt);
  const written = await tx
    .insert(aiThreads)
    .values({
      id: thread.id,
      userId,
      title: thread.title,
      messages: thread.messages,
      updatedAt,
    })
    .onConflictDoUpdate({
      target: aiThreads.id,
      set: {
        title: thread.title,
        messages: thread.messages,
        updatedAt,
      },
      setWhere: eq(aiThreads.userId, userId),
    })
    .returning({ id: aiThreads.id });
  if (written.length === 0) {
    throw new AiThreadError("找不到这段对话", 404);
  }
}

export async function listAiThreads(
  userId: string,
): Promise<AiThreadSummary[]> {
  const rows = await db
    .select({
      id: aiThreads.id,
      title: aiThreads.title,
      updatedAt: aiThreads.updatedAt,
    })
    .from(aiThreads)
    .where(eq(aiThreads.userId, userId))
    .orderBy(desc(aiThreads.updatedAt))
    .limit(AI_THREAD_LIMIT);
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    updatedAt: row.updatedAt.getTime(),
  }));
}

export async function readAiThread(
  userId: string,
  id: string,
): Promise<AiThread | null> {
  if (!THREAD_ID.test(id)) return null;
  const [row] = await db
    .select({
      id: aiThreads.id,
      title: aiThreads.title,
      messages: aiThreads.messages,
      updatedAt: aiThreads.updatedAt,
    })
    .from(aiThreads)
    .where(and(eq(aiThreads.id, id), eq(aiThreads.userId, userId)))
    .limit(1);
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    updatedAt: row.updatedAt.getTime(),
    messages: Array.isArray(row.messages) ? (row.messages as AiChatTurn[]) : [],
  };
}

export async function saveAiThread(userId: string, thread: AiThread) {
  await db.transaction(async (tx) => {
    await writeThread(tx, userId, thread);
    await pruneThreads(tx, userId);
  });
}

export async function renameAiThread(
  userId: string,
  id: string,
  rawTitle: string,
) {
  if (!THREAD_ID.test(id)) {
    throw new AiThreadError("找不到这段对话", 404);
  }
  const title = sanitizeThreadTitle(rawTitle);
  if (!title) {
    throw new AiThreadError("标题不能为空", 400);
  }
  const updated = await db
    .update(aiThreads)
    .set({ title, updatedAt: new Date() })
    .where(and(eq(aiThreads.id, id), eq(aiThreads.userId, userId)))
    .returning({ id: aiThreads.id, title: aiThreads.title });
  if (updated.length === 0) {
    throw new AiThreadError("找不到这段对话", 404);
  }
  return updated[0];
}

export async function deleteAiThread(userId: string, id: string) {
  if (!THREAD_ID.test(id)) {
    throw new AiThreadError("找不到这段对话", 404);
  }
  const deleted = await db
    .delete(aiThreads)
    .where(and(eq(aiThreads.id, id), eq(aiThreads.userId, userId)))
    .returning({ id: aiThreads.id });
  if (deleted.length === 0) {
    throw new AiThreadError("找不到这段对话", 404);
  }
}
