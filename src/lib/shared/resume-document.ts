import {
  buildResumeFromTemplate,
  type ResumeTemplate,
  type ResumeTemplateId,
} from "@/lib/shared/resume-templates";
import {
  normalizeCssColor,
  sanitizeCustomCss,
  sanitizeResumeHtml,
} from "@/lib/shared/sanitize-html";
import {
  type HeadingStyle,
  type ResumePage,
  type YizhiResume,
  yizhiResumeSchema,
} from "@/types/resume";

export const RESUME_LIMIT = 100;
const MAX_DOCUMENT_CHARS = 1_500_000;
const RESUME_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type ResumePreview = {
  html: string;
  pageCount: number;
  pagePadding: number;
  fontSize: number;
  lineHeight: number;
  fontFamily: "sans" | "serif" | "mono";
  themeColor: string;
  headingStyle: HeadingStyle;
  sectionGap: number;
  customCss: string;
  blur: boolean;
};

export type ResumeSummary = {
  id: string;
  title: string;
  preview: ResumePreview;
  createdAt: string;
  updatedAt: string;
};

export function isResumeId(id: string) {
  return RESUME_ID.test(id);
}

function renderPageHtml(
  page: Pick<ResumePage, "layout" | "sections">,
  options?: { sanitize?: boolean },
) {
  const main = pageSectionHtml(page, "main", options);
  const sidebar = pageSectionHtml(page, "sidebar", options);
  if (page.layout.sidebarWidth <= 0) {
    return `<div class="flex flex-col" style="gap:var(--cv-gap)">${main}${sidebar}</div>`;
  }
  const { dividerWidth, dividerColor, dividerStyle, dividerLength } =
    page.layout;
  const safeColor = normalizeCssColor(dividerColor, "#e2e8f0");
  const dividerBorder =
    dividerWidth > 0
      ? `;border-left:${dividerWidth}px ${dividerStyle === "dashed" ? "dashed" : "solid"} ${safeColor}`
      : "";
  const fullClass = dividerLength === "full" ? " flex-1" : "";
  return `<div class="flex w-full${fullClass}"><aside class="cv-slot-sidebar flex flex-col shrink-0" style="width:${page.layout.sidebarWidth}px;padding-right:16px;gap:var(--cv-gap)">${sidebar}</aside><div class="cv-slot-main min-w-0 flex-1 flex flex-col" style="padding-left:16px;gap:var(--cv-gap)${dividerBorder}">${main}</div></div>`;
}

function pageSectionHtml(
  page: Pick<ResumePage, "sections">,
  slot: "main" | "sidebar",
  options?: { sanitize?: boolean },
) {
  const shouldSanitize = options?.sanitize !== false;
  return page.sections
    .filter((section) => section.visible && section.slot === slot)
    .map((section) => {
      const surface = section.surface ?? "none";
      const bleed = section.fullBleed ? ' data-full-bleed="true"' : "";
      const body = shouldSanitize
        ? sanitizeResumeHtml(section.content)
        : section.content;
      return `<div class="cv-section-surface" data-surface="${surface}"${bleed}>${body}</div>`;
    })
    .join("");
}

/** 列表缩略图用的正文（渲染首页）。按单栏或双栏拼好，样式仍走简历画布。 */
export function resumePreviewHtml(
  resume: YizhiResume,
  options?: { sanitize?: boolean },
) {
  const firstPage = resume.pages?.[0];
  if (!firstPage) return "";
  return renderPageHtml(firstPage, options);
}

/** 生成用于列表页展示并存入 resumes.preview 的轻量缩略图元数据 */
export function buildResumePreview(
  resume: YizhiResume,
  options?: { sanitize?: boolean },
): ResumePreview {
  return {
    html: resumePreviewHtml(resume, options),
    pageCount: resume.pages?.length ?? 1,
    pagePadding: resume.design.pagePadding,
    fontSize: resume.design.fontSize,
    lineHeight: resume.design.lineHeight,
    fontFamily: resume.design.fontFamily,
    themeColor: normalizeCssColor(resume.design.themeColor, "#0f172a"),
    headingStyle: resume.design.headingStyle ?? "plain",
    sectionGap: resume.design.sectionGap,
    customCss: sanitizeCustomCss(resume.design.customCss ?? ""),
    blur: Boolean(resume.settings?.isBlurMode),
  };
}

/** 模板选择弹窗用的纯静态预览 HTML（内置可信模板，不触发 sanitize-html 的 Math.random()，完全兼容 Next.js prerender） */
export function templatePreviewHtml(template: ResumeTemplate) {
  return renderPageHtml(
    {
      layout: template.layout,
      sections: template.sections,
    },
    { sanitize: false },
  );
}

/** 公开分享页单页渲染（快照落库前已完成服务端净化与真脱敏） */
export function sharedPageHtml(page: Pick<ResumePage, "layout" | "sections">) {
  return renderPageHtml(page, { sanitize: false });
}

export function parseResumeDocument(value: unknown): YizhiResume | null {
  if (!value || typeof value !== "object") return null;
  try {
    if (JSON.stringify(value).length > MAX_DOCUMENT_CHARS) return null;
  } catch {
    return null;
  }
  const parsed = yizhiResumeSchema.safeParse(value);
  if (!parsed.success || !isResumeId(parsed.data.metadata.id)) return null;
  const created = Date.parse(parsed.data.metadata.createdAt);
  const updated = Date.parse(parsed.data.metadata.updatedAt);
  if (!Number.isFinite(created) || !Number.isFinite(updated)) return null;
  const title = parsed.data.metadata.title.trim().slice(0, 80) || "未命名";
  return {
    ...parsed.data,
    metadata: {
      ...parsed.data.metadata,
      title,
      createdAt: new Date(created).toISOString(),
      updatedAt: new Date(updated).toISOString(),
    },
    pages: parsed.data.pages.map((page) => ({
      ...page,
      layout: {
        ...page.layout,
        dividerColor: normalizeCssColor(page.layout.dividerColor, "#e2e8f0"),
      },
      sections: page.sections.map((section) => ({
        ...section,
        content: sanitizeResumeHtml(section.content),
      })),
    })),
    design: {
      ...parsed.data.design,
      themeColor: normalizeCssColor(parsed.data.design.themeColor, "#0f172a"),
      customCss: sanitizeCustomCss(parsed.data.design.customCss),
    },
  };
}

export function blankResume(templateId?: ResumeTemplateId): YizhiResume {
  return buildResumeFromTemplate(templateId);
}

/** 清空内容，但保留这份简历的 id、标题和创建时间。 */
export function clearedResume(current: YizhiResume): YizhiResume {
  const next = blankResume();
  next.metadata.id = current.metadata.id;
  next.metadata.title = current.metadata.title;
  next.metadata.createdAt = current.metadata.createdAt;
  next.metadata.updatedAt = new Date().toISOString();
  return next;
}
