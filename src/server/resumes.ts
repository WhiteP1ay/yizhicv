import "server-only";

import { and, desc, eq, inArray, notInArray } from "drizzle-orm";
import { db, resumes } from "@/db";
import {
  buildResumePreview,
  isResumeId,
  RESUME_LIMIT,
  type ResumePreview,
  type ResumeSummary,
} from "@/lib/shared/resume-document";
import type { YizhiResume } from "@/types/resume";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const EMPTY_PREVIEW: ResumePreview = {
  html: "",
  pageCount: 1,
  pagePadding: 16,
  fontSize: 10.5,
  lineHeight: 1.45,
  fontFamily: "sans",
  themeColor: "#0f172a",
  headingStyle: "plain",
  sectionGap: 16,
  customCss: "",
  blur: false,
};

export class ResumeError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

/** 限制客户端时间戳不可落到遥远未来（防止绕过淘汰剪枝或锁死后续保存） */
function clampClientTimestamp(rawIso: string): Date {
  const parsed = Date.parse(rawIso);
  const now = Date.now();
  if (!Number.isFinite(parsed)) return new Date(now);
  const min = Date.UTC(2020, 0, 1);
  const max = now + 60_000;
  return new Date(Math.min(max, Math.max(min, parsed)));
}

function isValidPreview(value: unknown): value is ResumePreview {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<ResumePreview>;
  return (
    typeof candidate.html === "string" &&
    typeof candidate.pageCount === "number" &&
    typeof candidate.pagePadding === "number" &&
    typeof candidate.themeColor === "string"
  );
}

async function pruneResumes(tx: Tx, userId: string) {
  const keep = await tx
    .select({ id: resumes.id })
    .from(resumes)
    .where(eq(resumes.userId, userId))
    .orderBy(desc(resumes.updatedAt))
    .limit(RESUME_LIMIT);
  if (keep.length < RESUME_LIMIT) return;
  await tx.delete(resumes).where(
    and(
      eq(resumes.userId, userId),
      notInArray(
        resumes.id,
        keep.map((row) => row.id),
      ),
    ),
  );
}

async function writeResume(tx: Tx, userId: string, resume: YizhiResume) {
  const [existing] = await tx
    .select({
      userId: resumes.userId,
      updatedAt: resumes.updatedAt,
    })
    .from(resumes)
    .where(eq(resumes.id, resume.metadata.id))
    .limit(1);
  if (existing && existing.userId !== userId) {
    throw new ResumeError("找不到这份简历", 404);
  }
  const updatedAt = clampClientTimestamp(resume.metadata.updatedAt);
  if (existing && existing.updatedAt.getTime() > updatedAt.getTime()) return;

  // parseResumeDocument 在入库前已完成 HTML/CSS 净化，此处直接复用并预计算缩略图
  const preview = buildResumePreview(resume, { sanitize: false });
  const createdAt = clampClientTimestamp(resume.metadata.createdAt);

  const written = await tx
    .insert(resumes)
    .values({
      id: resume.metadata.id,
      userId,
      title: resume.metadata.title,
      document: resume,
      preview,
      createdAt,
      updatedAt,
    })
    .onConflictDoUpdate({
      target: resumes.id,
      set: {
        title: resume.metadata.title,
        document: resume,
        preview,
        updatedAt,
      },
      setWhere: eq(resumes.userId, userId),
    })
    .returning({ id: resumes.id });
  if (written.length === 0) {
    throw new ResumeError("找不到这份简历", 404);
  }
}

export async function listResumes(userId: string): Promise<ResumeSummary[]> {
  // 列表查询只读轻量 preview 列，绝不把 100 份最高 1.5MB 的 document JSONB 全拉进内存
  const rows = await db
    .select({
      id: resumes.id,
      title: resumes.title,
      preview: resumes.preview,
      createdAt: resumes.createdAt,
      updatedAt: resumes.updatedAt,
    })
    .from(resumes)
    .where(eq(resumes.userId, userId))
    .orderBy(desc(resumes.updatedAt))
    .limit(RESUME_LIMIT);

  // 兼容存量老记录：仅对 preview 为空的少数行惰性回填一次，之后均为纯轻量查询
  const missingIds = rows
    .filter((row) => !isValidPreview(row.preview))
    .map((row) => row.id);
  const backfilled = new Map<string, ResumePreview>();

  if (missingIds.length > 0) {
    const legacyRows = await db
      .select({ id: resumes.id, document: resumes.document })
      .from(resumes)
      .where(and(eq(resumes.userId, userId), inArray(resumes.id, missingIds)));

    for (const legacy of legacyRows) {
      const doc = legacy.document as YizhiResume | null;
      const computed =
        doc?.design && Array.isArray(doc.pages) && doc.pages.length > 0
          ? buildResumePreview(doc, { sanitize: true })
          : EMPTY_PREVIEW;
      backfilled.set(legacy.id, computed);
      await db
        .update(resumes)
        .set({ preview: computed })
        .where(and(eq(resumes.id, legacy.id), eq(resumes.userId, userId)))
        .catch(() => {
          // 回填失败不影响列表返回
        });
    }
  }

  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    preview: isValidPreview(row.preview)
      ? row.preview
      : (backfilled.get(row.id) ?? EMPTY_PREVIEW),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }));
}

export async function readResume(userId: string, id: string) {
  if (!isResumeId(id)) return null;
  const [row] = await db
    .select({
      id: resumes.id,
      title: resumes.title,
      document: resumes.document,
      createdAt: resumes.createdAt,
      updatedAt: resumes.updatedAt,
    })
    .from(resumes)
    .where(and(eq(resumes.id, id), eq(resumes.userId, userId)))
    .limit(1);
  if (!row) return null;
  const resume = row.document as YizhiResume;
  return {
    ...resume,
    metadata: {
      ...resume.metadata,
      id: row.id,
      title: row.title,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    },
  };
}

export async function saveResume(userId: string, resume: YizhiResume) {
  await db.transaction(async (tx) => {
    await writeResume(tx, userId, resume);
    await pruneResumes(tx, userId);
  });
}

/** 轻量重命名：无需从浏览器往返传输整份简历 JSON */
export async function renameResumeTitle(
  userId: string,
  id: string,
  rawTitle: string,
): Promise<{ id: string; title: string; updatedAt: string }> {
  if (!isResumeId(id)) throw new ResumeError("找不到这份简历", 404);
  const title = rawTitle.trim().slice(0, 80) || "未命名";
  const updatedAt = new Date();

  return db.transaction(async (tx) => {
    const [row] = await tx
      .select({ document: resumes.document })
      .from(resumes)
      .where(and(eq(resumes.id, id), eq(resumes.userId, userId)))
      .for("update")
      .limit(1);
    if (!row) throw new ResumeError("找不到这份简历", 404);

    const doc = row.document as YizhiResume;
    const nextDoc: YizhiResume = {
      ...doc,
      metadata: {
        ...doc.metadata,
        title,
        updatedAt: updatedAt.toISOString(),
      },
    };
    await tx
      .update(resumes)
      .set({ title, document: nextDoc, updatedAt })
      .where(and(eq(resumes.id, id), eq(resumes.userId, userId)));

    return { id, title, updatedAt: updatedAt.toISOString() };
  });
}

export async function removeResume(userId: string, id: string) {
  if (!isResumeId(id)) throw new ResumeError("找不到这份简历", 404);
  const deleted = await db
    .delete(resumes)
    .where(and(eq(resumes.id, id), eq(resumes.userId, userId)))
    .returning({ id: resumes.id });
  if (deleted.length === 0) throw new ResumeError("找不到这份简历", 404);
}
