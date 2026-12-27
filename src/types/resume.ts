import { z } from "zod";

export const sectionSurfaceSchema = z.enum(["none", "tint", "solid"]);
export type SectionSurface = z.infer<typeof sectionSurfaceSchema>;

export const headingStyleSchema = z.enum([
  "plain",
  "underline",
  "left-bar",
  "pill-line",
]);
export type HeadingStyle = z.infer<typeof headingStyleSchema>;

export const resumeSectionSchema = z.object({
  id: z.string(),
  slot: z.enum(["main", "sidebar"]).default("main"),
  visible: z.boolean().default(true),
  content: z.string().default(""),
  surface: sectionSurfaceSchema.default("none"),
  fullBleed: z.boolean().default(false),
});
export type ResumeSection = z.infer<typeof resumeSectionSchema>;

export const SIDEBAR_MIN_WIDTH = 120;
export const SIDEBAR_MAX_WIDTH = 400;
export const MAX_RESUME_PAGES = 2;

export const columnDividerStyleSchema = z.enum(["solid", "dashed"]);
export type ColumnDividerStyle = z.infer<typeof columnDividerStyleSchema>;

export const columnDividerLengthSchema = z.enum(["content", "full"]);
export type ColumnDividerLength = z.infer<typeof columnDividerLengthSchema>;

export const resumeLayoutSchema = z.object({
  sidebarWidth: z.number().min(0).max(SIDEBAR_MAX_WIDTH).default(260),
  dividerWidth: z.number().min(0).max(6).default(1),
  dividerColor: z.string().default("#e2e8f0"),
  dividerStyle: columnDividerStyleSchema.default("solid"),
  dividerLength: columnDividerLengthSchema.default("content"),
});
export type ResumeLayout = z.infer<typeof resumeLayoutSchema>;

export const defaultLayout: ResumeLayout = {
  sidebarWidth: 260,
  dividerWidth: 1,
  dividerColor: "#e2e8f0",
  dividerStyle: "solid",
  dividerLength: "content",
};

export const resumePageSchema = z.object({
  id: z.string(),
  layout: resumeLayoutSchema.default(defaultLayout),
  sections: z.array(resumeSectionSchema).default([]),
});
export type ResumePage = z.infer<typeof resumePageSchema>;

export type RightPanelTab = "ai" | "json";

/**
 * 随文档保存的设置项（仅保留文档语义属性；面板宽度、浮窗位置等工作台偏好已拆至 useWorkspaceStore）。
 * Zod 默认会安全剥离历史版本文档中残留的 UI 字段，保持 100% 向后兼容。
 */
export const resumeSettingsSchema = z.object({
  isBlurMode: z.boolean().default(false),
});
export type ResumeSettings = z.infer<typeof resumeSettingsSchema>;

/**
 * 设计规范与排版弹性 Tokens
 * 页面尺寸锁死为工业级标准 A4 (210mm × 297mm)
 */
export const resumeDesignSchema = z.object({
  themeColor: z.string().default("#0f172a"),
  headingStyle: headingStyleSchema.default("plain"),
  fontFamily: z.enum(["sans", "serif", "mono"]).default("sans"),
  fontSize: z.number().min(6).max(20).default(10.5),
  lineHeight: z.number().min(0.8).max(3.0).default(1.45),
  sectionGap: z.number().min(0).max(48).default(16),
  pagePadding: z.number().min(0).max(48).default(16),
  customCss: z.string().default(""),
});
export type ResumeDesign = z.infer<typeof resumeDesignSchema>;

/**
 * 顶层简历实体（纯扁平积木流模型）
 */
export const yizhiResumeSchema = z.object({
  version: z.literal("2.0.0"),
  metadata: z.object({
    id: z.string(),
    title: z.string().default("未命名"),
    createdAt: z.string(),
    updatedAt: z.string(),
    language: z.enum(["zh", "en"]).default("zh"),
  }),
  settings: resumeSettingsSchema.default({ isBlurMode: false }),
  design: resumeDesignSchema,
  pages: z.array(resumePageSchema).min(1).max(MAX_RESUME_PAGES),
});
export type YizhiResume = z.infer<typeof yizhiResumeSchema>;

/**
 * 提取简历智能导出文件名（优先级：用户自定义标题 > 网页内第一条姓名 > 保底时间戳）
 */
export function getResumeExportName(resume: YizhiResume): string {
  if (resume.metadata.title && resume.metadata.title !== "未命名") {
    return resume.metadata.title;
  }
  const firstContent = resume.pages[0]?.sections[0]?.content || "";
  const match = firstContent.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  if (match?.[1]) {
    const rawName = match[1].replace(/<[^>]+>/g, "").trim();
    if (rawName && rawName !== "求职者") {
      return `${rawName}_简历`;
    }
  }
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  return `简历_${dateStr}`;
}

/**
 * 默认初始简历模板数据
 */
export const defaultResume: YizhiResume = {
  version: "2.0.0",
  metadata: {
    id: "cv_default",
    title: "未命名",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    language: "zh",
  },
  settings: {
    isBlurMode: false,
  },
  design: {
    themeColor: "#0f172a",
    headingStyle: "plain",
    fontFamily: "sans",
    fontSize: 10.5,
    lineHeight: 1.45,
    sectionGap: 16,
    pagePadding: 16,
    customCss: "",
  },
  pages: [
    {
      id: "page_1",
      layout: { ...defaultLayout },
      sections: [
        {
          id: "sec_profile",
          slot: "main",
          visible: true,
          content: `
<div class="cv-profile-card text-center pb-2">
  <h1 class="tracking-tight"><span data-blur="true" class="cv-blur-mark">求职者</span></h1>
  <p class="text-base font-medium text-slate-600 mt-1">资深前端全栈工程师</p>
  <div class="cv-contacts-wrap flex flex-wrap justify-center items-center gap-x-4 gap-y-1 mt-2 text-sm text-slate-600">
    <span>📱 <span data-blur="true" class="cv-blur-mark">138-0000-0000</span></span>
    <span>✉️ <span data-blur="true" class="cv-blur-mark">me@example.com</span></span>
    <span>📍 北京</span>
    <span>🌐 <span data-blur="true" class="cv-blur-mark">github.com</span></span>
  </div>
</div>
`.trim(),
          surface: "none",
          fullBleed: false,
        },
      ],
    },
  ],
};
