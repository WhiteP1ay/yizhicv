import "server-only";

import { eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { db, resumeShares } from "@/db";
import {
  redactResumeHtml,
  stripBlurMarkersHtml,
} from "@/lib/shared/redact-html";
import { parseResumeDocument } from "@/lib/shared/resume-document";
import {
  sanitizeCustomCss,
  sanitizeResumeHtml,
} from "@/lib/shared/sanitize-html";
import { ResumeError, readResume } from "@/server/resumes";
import { checkShareContentSafe } from "@/server/share-moderation";
import type { ResumeDesign, ResumePage } from "@/types/resume";

const SHARE_ID_RE = /^[A-Za-z0-9_-]{6,32}$/;

export interface SharedResumeSnapshot {
  title: string;
  redacted: boolean;
  design: ResumeDesign;
  pages: ResumePage[];
}

export interface ResumeShareRecord {
  id: string;
  title: string;
  redacted: boolean;
  snapshot: SharedResumeSnapshot;
  createdAt: string;
}

export async function createResumeShare(
  userId: string,
  resumeId: string,
  redacted: boolean,
): Promise<{ id: string; url: string; redacted: boolean }> {
  const raw = await readResume(userId, resumeId);
  if (!raw) {
    throw new ResumeError("找不到这份简历", 404);
  }
  const resume = parseResumeDocument(raw);
  if (!resume) {
    throw new ResumeError("简历格式不正确", 400);
  }

  const publicTitle =
    resume.metadata.title && resume.metadata.title !== "未命名"
      ? resume.metadata.title
      : redacted
        ? "脱敏简历"
        : "个人简历";

  const pages: ResumePage[] = resume.pages.map((page) => ({
    id: page.id,
    layout: { ...page.layout },
    sections: page.sections
      .filter((section) => section.visible)
      .map((section) => {
        const sanitized = sanitizeResumeHtml(section.content);
        const content = redacted
          ? redactResumeHtml(sanitized)
          : stripBlurMarkersHtml(sanitized);
        return {
          ...section,
          content,
        };
      }),
  }));

  const snapshot: SharedResumeSnapshot = {
    title: publicTitle,
    redacted,
    design: {
      ...resume.design,
      customCss: sanitizeCustomCss(resume.design.customCss ?? ""),
    },
    pages,
  };

  // 对外公开前先过 DeepSeek 快速内容安全审查，未通过则拒绝落库与生成外链
  const safe = await checkShareContentSafe(snapshot);
  if (!safe) {
    throw new ResumeError(
      "分享内容未通过安全审查，请检查是否包含敏感内容或与求职简历无关的信息",
      422,
    );
  }

  const shareId = nanoid(10);
  await db.insert(resumeShares).values({
    id: shareId,
    resumeId: resume.metadata.id,
    userId,
    title: publicTitle,
    redacted,
    snapshot,
  });

  return {
    id: shareId,
    url: `/s/${shareId}`,
    redacted,
  };
}

export async function readResumeShare(
  id: string,
): Promise<ResumeShareRecord | null> {
  if (!SHARE_ID_RE.test(id)) return null;
  const [row] = await db
    .select({
      id: resumeShares.id,
      title: resumeShares.title,
      redacted: resumeShares.redacted,
      snapshot: resumeShares.snapshot,
      createdAt: resumeShares.createdAt,
    })
    .from(resumeShares)
    .where(eq(resumeShares.id, id))
    .limit(1);
  if (!row) return null;
  const snapshot = row.snapshot as SharedResumeSnapshot | null;
  if (!snapshot || !Array.isArray(snapshot.pages) || !snapshot.design) {
    return null;
  }
  return {
    id: row.id,
    title: row.title,
    redacted: row.redacted,
    snapshot,
    createdAt: row.createdAt.toISOString(),
  };
}
