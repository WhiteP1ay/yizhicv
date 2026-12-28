import { nanoid } from "nanoid";
import { z } from "zod";
import { getResumeIcon, type SvgElementSpec } from "@/lib/shared/resume-icons";
import {
  normalizeCssColor,
  sanitizeCustomCss,
  sanitizeResumeHtml,
} from "@/lib/shared/sanitize-html";
import {
  columnDividerLengthSchema,
  columnDividerStyleSchema,
  defaultLayout,
  headingStyleSchema,
  MAX_RESUME_PAGES,
  type ResumeDesign,
  type ResumeLayout,
  type ResumePage,
  type ResumeSection,
  SIDEBAR_MAX_WIDTH,
  sectionSurfaceSchema,
  type YizhiResume,
} from "@/types/resume";

export const RESUME_TOOL_NAMES = [
  "update_section",
  "add_section",
  "remove_section",
  "reorder_sections",
  "update_design",
  "update_page_layout",
  "replace_resume",
  "measure_canvas",
  "inspect_canvas_visual",
  "list_user_images",
  "crop_image",
  "ask_user_options",
] as const;

export type ResumeToolName = (typeof RESUME_TOOL_NAMES)[number];

export interface ResumeToolCall {
  id: string;
  name: string;
  arguments: string;
}

export interface ResumeToolExecutionResult {
  id: string;
  name: string;
  ok: boolean;
  summary: string;
  data?: Record<string, unknown>;
}

export interface CanvasSectionMetric {
  id: string;
  slot: "main" | "sidebar";
  heightPx: number;
  ratio: number;
  clipped: boolean;
}

export interface CanvasWidowLine {
  sectionId: string;
  text: string;
  lastLineRatio: number;
}

export interface CanvasPageMetric {
  pageId: string;
  pageIndex: number;
  overflowPx: number;
  remainingPx: number;
  heightRatio: number;
  sectionCount: number;
  columnHeights?: {
    sidebarPx: number;
    mainPx: number;
  };
  sections?: CanvasSectionMetric[];
  widowLines?: CanvasWidowLine[];
}

export interface ResumeAiContext {
  resume: YizhiResume;
  activeSectionId?: string | null;
  canvasMetrics?: CanvasPageMetric[];
}

export type DeepSeekFunctionTool = {
  type: "function";
  function: {
    name: ResumeToolName;
    description: string;
    parameters: Record<string, unknown>;
  };
};

// -------------------- Zod 参数校验 --------------------

const slotSchema = z.enum(["main", "sidebar"]);

const updateSectionArgsSchema = z.object({
  sectionId: z.string().trim().min(1),
  content: z.string().optional(),
  slot: slotSchema.optional(),
  surface: sectionSurfaceSchema.optional(),
  fullBleed: z.boolean().optional(),
  visible: z.boolean().optional(),
});

const addSectionArgsSchema = z.object({
  pageId: z.string().trim().min(1).optional(),
  slot: slotSchema.default("main"),
  index: z.number().int().min(0).optional(),
  content: z.string().min(1),
  surface: sectionSurfaceSchema.default("none"),
  fullBleed: z.boolean().default(false),
});

const removeSectionArgsSchema = z.object({
  sectionId: z.string().trim().min(1),
});

const reorderSectionsArgsSchema = z.object({
  pages: z
    .array(
      z.object({
        pageId: z.string().trim().min(1),
        sections: z.array(
          z.object({
            id: z.string().trim().min(1),
            slot: slotSchema.optional(),
          }),
        ),
      }),
    )
    .min(1)
    .max(MAX_RESUME_PAGES),
});

const updateDesignArgsSchema = z.object({
  title: z.string().trim().min(1).max(80).optional(),
  themeColor: z.string().trim().min(1).optional(),
  headingStyle: headingStyleSchema.optional(),
  fontFamily: z.enum(["sans", "serif", "mono"]).optional(),
  fontSize: z.number().min(6).max(20).optional(),
  lineHeight: z.number().min(0.8).max(3.0).optional(),
  sectionGap: z.number().min(0).max(48).optional(),
  pagePadding: z.number().min(0).max(48).optional(),
  customCss: z.string().optional(),
});

const updatePageLayoutArgsSchema = z.object({
  pageId: z.string().trim().min(1).optional(),
  sidebarWidth: z.number().min(0).max(SIDEBAR_MAX_WIDTH).optional(),
  dividerWidth: z.number().min(0).max(6).optional(),
  dividerColor: z.string().trim().min(1).optional(),
  dividerStyle: columnDividerStyleSchema.optional(),
  dividerLength: columnDividerLengthSchema.optional(),
});

const replaceSectionInputSchema = z.object({
  id: z.string().trim().min(1).optional(),
  slot: slotSchema.default("main"),
  visible: z.boolean().default(true),
  content: z.string().default(""),
  surface: sectionSurfaceSchema.default("none"),
  fullBleed: z.boolean().default(false),
});

const replacePageInputSchema = z.object({
  id: z.string().trim().min(1).optional(),
  layout: z
    .object({
      sidebarWidth: z.number().min(0).max(SIDEBAR_MAX_WIDTH).optional(),
      dividerWidth: z.number().min(0).max(6).optional(),
      dividerColor: z.string().optional(),
      dividerStyle: columnDividerStyleSchema.optional(),
      dividerLength: columnDividerLengthSchema.optional(),
    })
    .optional(),
  sections: z.array(replaceSectionInputSchema).min(1),
});

const replaceResumeArgsSchema = z.object({
  title: z.string().trim().min(1).max(80).optional(),
  preserveStyle: z.boolean().default(true),
  design: updateDesignArgsSchema.omit({ title: true }).optional(),
  pages: z.array(replacePageInputSchema).min(1).max(MAX_RESUME_PAGES),
});

const askUserOptionsArgsSchema = z.object({
  question: z.string().trim().min(1).max(240),
  multiSelect: z.boolean().default(false),
  options: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(64).optional(),
        label: z.string().trim().min(1).max(120),
        description: z.string().trim().max(240).optional(),
        recommended: z.boolean().optional(),
      }),
    )
    .min(2)
    .max(6),
});

export function parseAskUserOptionsCall(call: ResumeToolCall): {
  question: string;
  multiSelect: boolean;
  options: Array<{
    id: string;
    label: string;
    description?: string;
    recommended?: boolean;
  }>;
} | null {
  const raw = parseArgsJson(call.arguments);
  if (!raw) return null;
  const parsed = askUserOptionsArgsSchema.safeParse(raw);
  if (!parsed.success) return null;
  return {
    question: parsed.data.question,
    multiSelect: parsed.data.multiSelect,
    options: parsed.data.options.map((opt, idx) => ({
      id: opt.id || `opt_${idx + 1}`,
      label: opt.label,
      ...(opt.description ? { description: opt.description } : {}),
      ...(opt.recommended ? { recommended: true } : {}),
    })),
  };
}

// -------------------- HTML 水合与净化 --------------------

function escapeHtmlAttr(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function escapeHtmlText(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function readAttr(attrs: string, name: string): string | null {
  const re = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i");
  const match = attrs.match(re);
  if (!match) return null;
  return match[1] ?? match[2] ?? null;
}

function renderSvgElements(elements: SvgElementSpec[]): string {
  return elements
    .map(([tag, attrs]) => {
      const attrStr = Object.entries(attrs)
        .map(([key, value]) => `${key}="${escapeHtmlAttr(value)}"`)
        .join(" ");
      return `<${tag} ${attrStr}></${tag}>`;
    })
    .join("");
}

/**
 * 将 AI 输出的极简自定义组件标签（skill-bar / resume-icon）水合为完整的静态渲染 HTML，
 * 保证 Tiptap 画布、列表缩略图与公开分享页渲染完全一致，再经过白名单安全净化。
 */
export function hydrateAndSanitizeSectionHtml(rawHtml: string): string {
  let html = rawHtml.trim();

  // 1. 水合空 skill-bar：<div data-type="skill-bar" data-label="..." data-level="..." ...></div>
  html = html.replace(
    /<div\b([^>]*\bdata-type\s*=\s*(?:"skill-bar"|'skill-bar')[^>]*)>\s*<\/div>/gi,
    (_full, attrs: string) => {
      const label = (readAttr(attrs, "data-label") || "专业技能").trim();
      const rawLevel = Number(readAttr(attrs, "data-level"));
      const level = Number.isFinite(rawLevel)
        ? Math.max(0, Math.min(100, Math.round(rawLevel)))
        : 80;
      const rawColor = (readAttr(attrs, "data-color") || "").trim();
      const color = rawColor ? normalizeCssColor(rawColor, "") : "";
      const styleAttr = color ? ` style="--cv-skill-color:${color}"` : "";

      return `<div data-type="skill-bar" data-label="${escapeHtmlAttr(label)}" data-level="${level}" data-color="${escapeHtmlAttr(color)}" class="cv-skill-bar"${styleAttr}><span class="cv-skill-bar-label">${escapeHtmlText(label)}</span><div class="cv-skill-bar-track"><div class="cv-skill-bar-fill" style="width:${level}%"></div></div><span class="cv-skill-bar-value">${level}%</span></div>`;
    },
  );

  // 2. 水合空 resume-icon：<span data-type="resume-icon" data-name="mail" ...></span>
  html = html.replace(
    /<span\b([^>]*\bdata-type\s*=\s*(?:"resume-icon"|'resume-icon')[^>]*)>\s*<\/span>/gi,
    (_full, attrs: string) => {
      const name = (readAttr(attrs, "data-name") || "sparkles").trim();
      const rawSize = Number(readAttr(attrs, "data-size"));
      const size = Number.isFinite(rawSize)
        ? Math.max(10, Math.min(32, Math.round(rawSize)))
        : 14;
      const rawColor = (readAttr(attrs, "data-color") || "").trim();
      const color = rawColor ? normalizeCssColor(rawColor, "") : "";
      const variant =
        readAttr(attrs, "data-variant") === "circle" ? "circle" : "plain";
      const iconDef = getResumeIcon(name);
      const styleAttr = color ? ` style="--cv-icon-color:${color}"` : "";
      const svgInner = renderSvgElements(iconDef.elements);

      return `<span data-type="resume-icon" data-name="${escapeHtmlAttr(iconDef.name)}" data-size="${size}" data-color="${escapeHtmlAttr(color)}" data-variant="${variant}" class="cv-resume-icon"${styleAttr}><svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${svgInner}</svg></span>`;
    },
  );

  // 3. 避免相邻的胶囊/行内样式 span 被 ProseMirror 合并为单个连续 Mark：强制插入普通空格分隔
  html = html.replace(
    /(<\/span>)(<span\b[^>]*(?:\bdata-badge|\bdata-span|\bclass\s*=\s*["'][^"']*cv-badge)[^>]*>)/gi,
    "$1 $2",
  );

  return sanitizeResumeHtml(html);
}

// -------------------- 辅助工具 --------------------

export function extractSectionLabel(content: string, fallback: string): string {
  const heading = content.match(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/i);
  if (heading?.[1]) {
    const plain = heading[1]
      .replace(/<[^>]+>/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (plain) return plain.slice(0, 20);
  }
  const text = content
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return text ? text.slice(0, 16) : fallback;
}

function touchResume(
  resume: YizhiResume,
  patch: Partial<YizhiResume>,
): YizhiResume {
  return {
    ...resume,
    ...patch,
    metadata: {
      ...resume.metadata,
      ...(patch.metadata ?? {}),
      updatedAt: new Date().toISOString(),
    },
  };
}

function mergeLayout(
  base: ResumeLayout,
  patch?: Partial<ResumeLayout>,
): ResumeLayout {
  if (!patch) return { ...base };
  return {
    sidebarWidth:
      patch.sidebarWidth !== undefined
        ? Math.max(0, Math.min(SIDEBAR_MAX_WIDTH, patch.sidebarWidth))
        : base.sidebarWidth,
    dividerWidth:
      patch.dividerWidth !== undefined
        ? Math.max(0, Math.min(6, patch.dividerWidth))
        : base.dividerWidth,
    dividerColor:
      patch.dividerColor !== undefined
        ? normalizeCssColor(patch.dividerColor, base.dividerColor)
        : base.dividerColor,
    dividerStyle: patch.dividerStyle ?? base.dividerStyle,
    dividerLength: patch.dividerLength ?? base.dividerLength,
  };
}

function mergeDesign(
  base: ResumeDesign,
  patch?: Partial<ResumeDesign>,
): ResumeDesign {
  if (!patch) return { ...base };
  return {
    themeColor:
      patch.themeColor !== undefined
        ? normalizeCssColor(patch.themeColor, base.themeColor)
        : base.themeColor,
    headingStyle: patch.headingStyle ?? base.headingStyle,
    fontFamily: patch.fontFamily ?? base.fontFamily,
    fontSize:
      patch.fontSize !== undefined
        ? Math.max(6, Math.min(20, patch.fontSize))
        : base.fontSize,
    lineHeight:
      patch.lineHeight !== undefined
        ? Math.max(0.8, Math.min(3.0, patch.lineHeight))
        : base.lineHeight,
    sectionGap:
      patch.sectionGap !== undefined
        ? Math.max(0, Math.min(48, patch.sectionGap))
        : base.sectionGap,
    pagePadding:
      patch.pagePadding !== undefined
        ? Math.max(0, Math.min(48, patch.pagePadding))
        : base.pagePadding,
    customCss:
      patch.customCss !== undefined
        ? sanitizeCustomCss(patch.customCss)
        : base.customCss,
  };
}

function parseArgsJson(raw: string): Record<string, unknown> | null {
  try {
    const parsed = JSON.parse(raw || "{}");
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return null;
  } catch {
    return null;
  }
}

// -------------------- 单步与批量执行器 --------------------

export function applyResumeToolCall(
  resume: YizhiResume,
  call: ResumeToolCall,
): {
  nextResume: YizhiResume;
  result: ResumeToolExecutionResult;
  changed: boolean;
} {
  const rawArgs = parseArgsJson(call.arguments);
  if (!rawArgs) {
    return {
      nextResume: resume,
      changed: false,
      result: {
        id: call.id,
        name: call.name,
        ok: false,
        summary: `工具 ${call.name} 参数 JSON 解析失败`,
      },
    };
  }

  switch (call.name) {
    case "update_section": {
      const parsed = updateSectionArgsSchema.safeParse(rawArgs);
      if (!parsed.success) {
        return {
          nextResume: resume,
          changed: false,
          result: {
            id: call.id,
            name: call.name,
            ok: false,
            summary: "更新模块参数无效",
          },
        };
      }
      const { sectionId, content, slot, surface, fullBleed, visible } =
        parsed.data;
      let targetSection: ResumeSection | null = null;
      const nextPages = resume.pages.map((page) => ({
        ...page,
        sections: page.sections.map((section) => {
          if (section.id !== sectionId) return section;
          const nextSurface = surface ?? section.surface ?? "none";
          const nextFullBleed =
            nextSurface === "none"
              ? false
              : (fullBleed ?? section.fullBleed ?? false);
          const updated: ResumeSection = {
            ...section,
            ...(slot !== undefined ? { slot } : {}),
            ...(visible !== undefined ? { visible } : {}),
            ...(content !== undefined
              ? { content: hydrateAndSanitizeSectionHtml(content) }
              : {}),
            surface: nextSurface,
            fullBleed: nextFullBleed,
          };
          targetSection = updated;
          return updated;
        }),
      }));

      if (!targetSection) {
        return {
          nextResume: resume,
          changed: false,
          result: {
            id: call.id,
            name: call.name,
            ok: false,
            summary: `未找到模块 ${sectionId}`,
          },
        };
      }

      const label = extractSectionLabel(
        (targetSection as ResumeSection).content,
        sectionId,
      );
      return {
        nextResume: touchResume(resume, { pages: nextPages }),
        changed: true,
        result: {
          id: call.id,
          name: call.name,
          ok: true,
          summary: `更新模块「${label}」`,
          data: { sectionId },
        },
      };
    }

    case "add_section": {
      const parsed = addSectionArgsSchema.safeParse(rawArgs);
      if (!parsed.success) {
        return {
          nextResume: resume,
          changed: false,
          result: {
            id: call.id,
            name: call.name,
            ok: false,
            summary: "新增模块参数无效",
          },
        };
      }
      const { pageId, slot, index, content, surface, fullBleed } = parsed.data;
      const targetPageId =
        pageId && resume.pages.some((p) => p.id === pageId)
          ? pageId
          : (resume.pages[0]?.id ?? "page_1");
      const newSection: ResumeSection = {
        id: `sec_${nanoid(8)}`,
        slot,
        visible: true,
        content: hydrateAndSanitizeSectionHtml(content),
        surface,
        fullBleed: surface === "none" ? false : fullBleed,
      };

      const nextPages = resume.pages.map((page) => {
        if (page.id !== targetPageId) return page;
        const list = [...page.sections];
        if (index !== undefined && index >= 0 && index <= list.length) {
          list.splice(index, 0, newSection);
        } else {
          list.push(newSection);
        }
        return { ...page, sections: list };
      });

      const label = extractSectionLabel(newSection.content, newSection.id);
      return {
        nextResume: touchResume(resume, { pages: nextPages }),
        changed: true,
        result: {
          id: call.id,
          name: call.name,
          ok: true,
          summary: `新增模块「${label}」`,
          data: { sectionId: newSection.id, pageId: targetPageId },
        },
      };
    }

    case "remove_section": {
      const parsed = removeSectionArgsSchema.safeParse(rawArgs);
      if (!parsed.success) {
        return {
          nextResume: resume,
          changed: false,
          result: {
            id: call.id,
            name: call.name,
            ok: false,
            summary: "删除模块参数无效",
          },
        };
      }
      const totalSections = resume.pages.reduce(
        (sum, p) => sum + p.sections.length,
        0,
      );
      if (totalSections <= 1) {
        return {
          nextResume: resume,
          changed: false,
          result: {
            id: call.id,
            name: call.name,
            ok: false,
            summary: "简历至少需要保留一个模块",
          },
        };
      }

      let removed: ResumeSection | null = null;
      const nextPages = resume.pages.map((page) => ({
        ...page,
        sections: page.sections.filter((section) => {
          if (section.id === parsed.data.sectionId) {
            removed = section;
            return false;
          }
          return true;
        }),
      }));

      if (!removed) {
        return {
          nextResume: resume,
          changed: false,
          result: {
            id: call.id,
            name: call.name,
            ok: false,
            summary: `未找到模块 ${parsed.data.sectionId}`,
          },
        };
      }

      const label = extractSectionLabel(
        (removed as ResumeSection).content,
        parsed.data.sectionId,
      );
      return {
        nextResume: touchResume(resume, { pages: nextPages }),
        changed: true,
        result: {
          id: call.id,
          name: call.name,
          ok: true,
          summary: `删除模块「${label}」`,
          data: { sectionId: parsed.data.sectionId },
        },
      };
    }

    case "reorder_sections": {
      const parsed = reorderSectionsArgsSchema.safeParse(rawArgs);
      if (!parsed.success) {
        return {
          nextResume: resume,
          changed: false,
          result: {
            id: call.id,
            name: call.name,
            ok: false,
            summary: "重排模块参数无效",
          },
        };
      }

      const sectionMap = new Map<string, ResumeSection>();
      for (const page of resume.pages) {
        for (const section of page.sections) {
          sectionMap.set(section.id, section);
        }
      }

      const usedIds = new Set<string>();
      const pageMap = new Map(resume.pages.map((p) => [p.id, p]));
      const fallbackLayout = resume.pages[0]?.layout ?? defaultLayout;

      const nextPages: ResumePage[] = parsed.data.pages.map((pageSpec) => {
        const existing = pageMap.get(pageSpec.pageId);
        const sections: ResumeSection[] = [];
        for (const ref of pageSpec.sections) {
          const found = sectionMap.get(ref.id);
          if (!found || usedIds.has(ref.id)) continue;
          usedIds.add(ref.id);
          sections.push({
            ...found,
            ...(ref.slot ? { slot: ref.slot } : {}),
          });
        }
        return {
          id: pageSpec.pageId,
          layout: existing ? { ...existing.layout } : { ...fallbackLayout },
          sections,
        };
      });

      // 未被显式列出的存量模块安全保留在末尾，避免意外丢失内容
      for (const [id, section] of sectionMap) {
        if (!usedIds.has(id)) {
          nextPages[nextPages.length - 1].sections.push(section);
        }
      }

      const nonEmptyPages = nextPages.filter(
        (page) => page.sections.length > 0,
      );
      const finalPages = nonEmptyPages.length > 0 ? nonEmptyPages : nextPages;

      const summary =
        finalPages.length > resume.pages.length
          ? `已扩展为 ${finalPages.length} 页并调整模块排布`
          : finalPages.length < resume.pages.length
            ? "已合并为单页并调整模块顺序"
            : "调整了模块顺序与排布";

      return {
        nextResume: touchResume(resume, { pages: finalPages }),
        changed: true,
        result: {
          id: call.id,
          name: call.name,
          ok: true,
          summary,
          data: { pageCount: finalPages.length },
        },
      };
    }

    case "update_design": {
      const parsed = updateDesignArgsSchema.safeParse(rawArgs);
      if (!parsed.success) {
        return {
          nextResume: resume,
          changed: false,
          result: {
            id: call.id,
            name: call.name,
            ok: false,
            summary: "设计样式参数无效",
          },
        };
      }
      const { title, ...designPatch } = parsed.data;
      const nextDesign = mergeDesign(resume.design, designPatch);

      const headingLabels: Record<string, string> = {
        plain: "极简",
        underline: "底线",
        "left-bar": "左竖条",
        "pill-line": "胶囊延伸线",
      };
      const fontLabels: Record<string, string> = {
        sans: "无衬线体",
        serif: "衬线体",
        mono: "等宽字体",
      };

      const tags: string[] = [];
      if (title) tags.push(`标题「${title}」`);
      if (designPatch.themeColor) tags.push("主题配色");
      if (designPatch.headingStyle)
        tags.push(
          `标题风格（${headingLabels[nextDesign.headingStyle] ?? nextDesign.headingStyle}）`,
        );
      if (designPatch.fontFamily)
        tags.push(
          `字体（${fontLabels[nextDesign.fontFamily] ?? nextDesign.fontFamily}）`,
        );
      if (designPatch.fontSize !== undefined) tags.push("正文字号");
      if (designPatch.lineHeight !== undefined) tags.push("行距");
      if (designPatch.sectionGap !== undefined) tags.push("模块间距");
      if (designPatch.pagePadding !== undefined) tags.push("页边距");
      if (designPatch.customCss !== undefined) tags.push("整体视觉细节");

      return {
        nextResume: touchResume(resume, {
          ...(title ? { metadata: { ...resume.metadata, title } } : {}),
          design: nextDesign,
        }),
        changed: true,
        result: {
          id: call.id,
          name: call.name,
          ok: true,
          summary:
            tags.length > 0
              ? `调整版面：${tags.slice(0, 4).join("、")}`
              : "更新整体视觉样式",
        },
      };
    }

    case "update_page_layout": {
      const parsed = updatePageLayoutArgsSchema.safeParse(rawArgs);
      if (!parsed.success) {
        return {
          nextResume: resume,
          changed: false,
          result: {
            id: call.id,
            name: call.name,
            ok: false,
            summary: "页面版式参数无效",
          },
        };
      }
      const { pageId, ...layoutPatch } = parsed.data;
      const targetPageId =
        pageId && resume.pages.some((p) => p.id === pageId)
          ? pageId
          : (resume.pages[0]?.id ?? "page_1");

      const nextPages = resume.pages.map((page) =>
        page.id === targetPageId
          ? { ...page, layout: mergeLayout(page.layout, layoutPatch) }
          : page,
      );

      const modeHint =
        layoutPatch.sidebarWidth === 0
          ? "切换为单栏布局"
          : layoutPatch.sidebarWidth && layoutPatch.sidebarWidth > 0
            ? "调整为双栏布局"
            : "调整页面分栏版式";

      return {
        nextResume: touchResume(resume, { pages: nextPages }),
        changed: true,
        result: {
          id: call.id,
          name: call.name,
          ok: true,
          summary: modeHint,
          data: { pageId: targetPageId },
        },
      };
    }

    case "replace_resume": {
      const parsed = replaceResumeArgsSchema.safeParse(rawArgs);
      if (!parsed.success) {
        return {
          nextResume: resume,
          changed: false,
          result: {
            id: call.id,
            name: call.name,
            ok: false,
            summary: "重构简历参数无效",
          },
        };
      }
      const { title, preserveStyle, design, pages } = parsed.data;
      const nextDesign = preserveStyle
        ? mergeDesign(resume.design, design)
        : mergeDesign(
            {
              ...resume.design,
              customCss: "",
            },
            design,
          );

      const nextPages: ResumePage[] = pages.map((pageSpec, idx) => {
        const existingPage = resume.pages[idx] ?? resume.pages[0];
        const baseLayout = existingPage?.layout ?? defaultLayout;
        const pageLayout = preserveStyle
          ? mergeLayout(baseLayout, pageSpec.layout)
          : mergeLayout(defaultLayout, pageSpec.layout);
        const isSingleColumn = pageLayout.sidebarWidth <= 0;

        return {
          id: pageSpec.id || existingPage?.id || `page_${idx + 1}`,
          layout: pageLayout,
          sections: pageSpec.sections.map((section) => {
            const surface = section.surface ?? "none";
            return {
              id: section.id || `sec_${nanoid(8)}`,
              slot: isSingleColumn ? "main" : section.slot,
              visible: section.visible,
              content: hydrateAndSanitizeSectionHtml(section.content),
              surface,
              fullBleed: surface === "none" ? false : section.fullBleed,
            };
          }),
        };
      });

      const sectionTotal = nextPages.reduce(
        (sum, p) => sum + p.sections.length,
        0,
      );

      return {
        nextResume: touchResume(resume, {
          ...(title ? { metadata: { ...resume.metadata, title } } : {}),
          design: nextDesign,
          pages: nextPages,
        }),
        changed: true,
        result: {
          id: call.id,
          name: call.name,
          ok: true,
          summary: preserveStyle
            ? `沿用当前排版重构了 ${sectionTotal} 个模块`
            : `全新生成 ${nextPages.length} 页共 ${sectionTotal} 个模块`,
          data: { pageCount: nextPages.length, sectionCount: sectionTotal },
        },
      };
    }

    default:
      return {
        nextResume: resume,
        changed: false,
        result: {
          id: call.id,
          name: call.name,
          ok: false,
          summary: `未知工具 ${call.name}`,
        },
      };
  }
}

export function applyResumeToolCalls(
  resume: YizhiResume,
  calls: ResumeToolCall[],
): {
  nextResume: YizhiResume;
  results: ResumeToolExecutionResult[];
  changed: boolean;
} {
  let current = resume;
  let changed = false;
  const results: ResumeToolExecutionResult[] = [];

  for (const call of calls) {
    const outcome = applyResumeToolCall(current, call);
    current = outcome.nextResume;
    if (outcome.changed) changed = true;
    results.push(outcome.result);
  }

  return { nextResume: current, results, changed };
}

// -------------------- 简历上下文快照构建 --------------------

/** 清洗超长 data URL，避免简历快照浪费无意义的 prompt tokens */
function stripHeavyDataImages(html: string): string {
  return html.replace(
    /src="data:image\/[^"]{200,}"/gi,
    'src="[inline-image-preserved]"',
  );
}

export function buildResumeContextSnapshot(context: ResumeAiContext): string {
  const { resume, activeSectionId, canvasMetrics } = context;
  const snapshot = {
    title: resume.metadata.title,
    language: resume.metadata.language,
    isBlurMode: resume.settings.isBlurMode,
    activeSectionId: activeSectionId ?? null,
    design: resume.design,
    canvasMetrics: canvasMetrics ?? [],
    pages: resume.pages.map((page) => ({
      id: page.id,
      layout: page.layout,
      sections: page.sections.map((section) => ({
        id: section.id,
        slot: section.slot,
        visible: section.visible,
        surface: section.surface,
        fullBleed: section.fullBleed,
        content: stripHeavyDataImages(section.content),
      })),
    })),
  };
  return JSON.stringify(snapshot);
}

// -------------------- DeepSeek Tool Definitions --------------------

export const RESUME_AI_TOOLS: DeepSeekFunctionTool[] = [
  {
    type: "function",
    function: {
      name: "update_section",
      description:
        "修改指定模块的内容或外观属性（如局部润色、更新项目经历、切换模块底色或通栏）。优先用于局部改动。",
      parameters: {
        type: "object",
        properties: {
          sectionId: {
            type: "string",
            description: "要修改的模块 ID，必须来自当前简历快照",
          },
          content: {
            type: "string",
            description: "新的模块 HTML（遵循 YizhiCV 语义组件规范）",
          },
          slot: {
            type: "string",
            enum: ["main", "sidebar"],
            description: "所属栏位（双栏模式可用 sidebar）",
          },
          surface: {
            type: "string",
            enum: ["none", "tint", "solid"],
            description: "模块底色：none 无底、tint 浅主题卡、solid 深主题反白",
          },
          fullBleed: {
            type: "boolean",
            description: "是否通栏贴边（仅 surface 不为 none 时生效）",
          },
          visible: {
            type: "boolean",
            description: "是否显示该模块",
          },
        },
        required: ["sectionId"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "add_section",
      description: "向指定页面新增一个简历模块（如补充开源项目、荣誉奖项等）。",
      parameters: {
        type: "object",
        properties: {
          pageId: {
            type: "string",
            description: "目标页面 ID，省略则默认第一页",
          },
          slot: {
            type: "string",
            enum: ["main", "sidebar"],
            description: "栏位，单栏填 main，双栏可填 main 或 sidebar",
          },
          index: {
            type: "integer",
            minimum: 0,
            description: "插入位置索引，省略则追加到该页末尾",
          },
          content: {
            type: "string",
            description: "新模块的 HTML 内容",
          },
          surface: {
            type: "string",
            enum: ["none", "tint", "solid"],
          },
          fullBleed: {
            type: "boolean",
          },
        },
        required: ["content"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "remove_section",
      description: "删除简历中的指定模块（至少保留 1 个模块）。",
      parameters: {
        type: "object",
        properties: {
          sectionId: {
            type: "string",
            description: "要删除的模块 ID",
          },
        },
        required: ["sectionId"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "reorder_sections",
      description:
        "调整模块排列顺序、在主栏/侧栏间移动，或通过传入 page_1 与 page_2 将完整模块自然分配到两张 A4 纸（最多 2 页，不拆散单个模块）。",
      parameters: {
        type: "object",
        properties: {
          pages: {
            type: "array",
            minItems: 1,
            maxItems: 2,
            items: {
              type: "object",
              properties: {
                pageId: { type: "string" },
                sections: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      id: { type: "string" },
                      slot: { type: "string", enum: ["main", "sidebar"] },
                    },
                    required: ["id"],
                  },
                },
              },
              required: ["pageId", "sections"],
            },
          },
        },
        required: ["pages"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "update_design",
      description:
        "修改全局设计 Token、文档标题或进阶 customCss。优先调原生 Token（themeColor/headingStyle/fontSize/lineHeight/sectionGap/pagePadding），仅在需要特殊皮肤时才写 customCss。",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string", description: "简历文档标题" },
          themeColor: {
            type: "string",
            description: "主题色 Hex，如 #0f172a、#1d4ed8、#0f766e",
          },
          headingStyle: {
            type: "string",
            enum: ["plain", "underline", "left-bar", "pill-line"],
          },
          fontFamily: {
            type: "string",
            enum: ["sans", "serif", "mono"],
          },
          fontSize: { type: "number", minimum: 6, maximum: 20 },
          lineHeight: { type: "number", minimum: 0.8, maximum: 3.0 },
          sectionGap: { type: "number", minimum: 0, maximum: 48 },
          pagePadding: { type: "number", minimum: 0, maximum: 48 },
          customCss: {
            type: "string",
            description:
              "画布作用域扁平 CSS（禁止嵌套花括号、@规则、url()、:has()），传空字符串可清空。",
          },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "update_page_layout",
      description: "调整指定页的单栏/双栏宽度与分栏中线样式。",
      parameters: {
        type: "object",
        properties: {
          pageId: { type: "string", description: "省略则默认第一页" },
          sidebarWidth: {
            type: "number",
            minimum: 0,
            maximum: SIDEBAR_MAX_WIDTH,
            description: "0 为单栏；大于 0 为双栏侧栏像素宽度（推荐 195-235）",
          },
          dividerWidth: { type: "number", minimum: 0, maximum: 6 },
          dividerColor: { type: "string" },
          dividerStyle: { type: "string", enum: ["solid", "dashed"] },
          dividerLength: { type: "string", enum: ["content", "full"] },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "replace_resume",
      description:
        "整体重构简历模块。用户上传旧简历文档（PDF/Word/PPT/HTML/JSON 等）要求按当前排版美化输出时，务必设置 preserveStyle: true 以保留当前设计风格与分栏布局；用户要求彻底换风格时设为 false。",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string", description: "建议的简历标题" },
          preserveStyle: {
            type: "boolean",
            description:
              "是否沿用当前简历的 design、customCss 和分栏 layout（默认 true）",
          },
          design: {
            type: "object",
            description:
              "可选的设计覆盖项；preserveStyle 为 true 时通常无需传或仅微调字号/间距以适配 A4",
            properties: {
              themeColor: { type: "string" },
              headingStyle: {
                type: "string",
                enum: ["plain", "underline", "left-bar", "pill-line"],
              },
              fontFamily: { type: "string", enum: ["sans", "serif", "mono"] },
              fontSize: { type: "number", minimum: 6, maximum: 20 },
              lineHeight: { type: "number", minimum: 0.8, maximum: 3.0 },
              sectionGap: { type: "number", minimum: 0, maximum: 48 },
              pagePadding: { type: "number", minimum: 0, maximum: 48 },
              customCss: { type: "string" },
            },
          },
          pages: {
            type: "array",
            minItems: 1,
            maxItems: 2,
            items: {
              type: "object",
              properties: {
                id: { type: "string" },
                layout: {
                  type: "object",
                  properties: {
                    sidebarWidth: { type: "number" },
                    dividerWidth: { type: "number" },
                    dividerColor: { type: "string" },
                    dividerStyle: { type: "string", enum: ["solid", "dashed"] },
                    dividerLength: {
                      type: "string",
                      enum: ["content", "full"],
                    },
                  },
                },
                sections: {
                  type: "array",
                  minItems: 1,
                  items: {
                    type: "object",
                    properties: {
                      id: { type: "string" },
                      slot: { type: "string", enum: ["main", "sidebar"] },
                      visible: { type: "boolean" },
                      content: { type: "string" },
                      surface: {
                        type: "string",
                        enum: ["none", "tint", "solid"],
                      },
                      fullBleed: { type: "boolean" },
                    },
                    required: ["content"],
                  },
                },
              },
              required: ["sections"],
            },
          },
        },
        required: ["pages"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "measure_canvas",
      description:
        "实时测量浏览器中每张 A4 画布的精确几何布局（高度占用率、溢出/剩余 px、双栏高度差、各模块精确像素高度、以及多出 2-5 个字的孤尾行 widowLines），用于精准压页与排布调优。",
      parameters: {
        type: "object",
        properties: {},
      },
    },
  },
  {
    type: "function",
    function: {
      name: "inspect_canvas_visual",
      description:
        "实时截取左侧 A4 简历画布的真实渲染画面（同时返回精确几何指标），让你用视觉直接检查整体美观度、留白节奏、配色对比、对齐与换行。适合在做视觉诊断、设计升级或大改版面后的视觉自检时按需调用。",
      parameters: {
        type: "object",
        properties: {
          pageIndex: {
            type: "integer",
            minimum: 0,
            maximum: 1,
            description:
              "可选：仅截取指定页（0 为第一页，1 为第二页）；省略则截取全部页面",
          },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "list_user_images",
      description:
        "查询用户个人图库中已保存的图片（如证件照、项目截图、作品配图），返回图片名称与可直接插入简历的 publicUrl。",
      parameters: {
        type: "object",
        properties: {
          query: {
            type: "string",
            description:
              "可选：按图片名称关键字筛选，省略则返回最近上传的图片列表",
          },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "crop_image",
      description:
        "按归一化比例坐标（0-1）裁剪用户的个人照片（仅用于把生活照/半身照裁成标准 3:4 或 1:1 简历证件照头像并存入个人图库，返回新 publicUrl）。严禁用来从参考简历截图里抠取装饰图案。",
      parameters: {
        type: "object",
        properties: {
          imageUrl: {
            type: "string",
            description:
              "待裁剪图片的公网 URL（来自附件图库 URL 或简历现有图片）",
          },
          x: {
            type: "number",
            minimum: 0,
            maximum: 0.95,
            description: "裁剪框左上角 X 占比（0-1）",
          },
          y: {
            type: "number",
            minimum: 0,
            maximum: 0.95,
            description: "裁剪框左上角 Y 占比（0-1）",
          },
          width: {
            type: "number",
            minimum: 0.05,
            maximum: 1,
            description: "裁剪框宽度占比（0.05-1）",
          },
          height: {
            type: "number",
            minimum: 0.05,
            maximum: 1,
            description: "裁剪框高度占比（0.05-1）",
          },
          name: {
            type: "string",
            description: "可选：裁剪后存入图库的名称，如「证件照头像」",
          },
        },
        required: ["imageUrl", "x", "y", "width", "height"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "ask_user_options",
      description:
        "当存在多个互斥调整方案或需要用户主观拍板（如选压页方式、选目标岗位风格、选要优化的模块）时，向界面弹出可点击的选择卡片，避免用户手动打字。调用后会等待用户点选。注意：question、label、description 必须全部使用普通用户能看懂的自然中文，禁止出现 HTML/CSS 属性、px 数值或内部模块 ID。",
      parameters: {
        type: "object",
        properties: {
          question: {
            type: "string",
            description:
              "简洁明了的问题标题，例如：希望用哪种方式给下面腾出更多空间？",
          },
          multiSelect: {
            type: "boolean",
            description: "是否允许多选，默认 false（单选点完即执行）",
          },
          options: {
            type: "array",
            minItems: 2,
            maxItems: 6,
            items: {
              type: "object",
              properties: {
                id: { type: "string", description: "选项短 ID，如 plan_a" },
                label: {
                  type: "string",
                  description: "简短通俗的选项标题，如：方案 A：稍微调小证件照",
                },
                description: {
                  type: "string",
                  description: "用大白话一句话说明调整效果，不含代码或像素术语",
                },
                recommended: {
                  type: "boolean",
                  description: "是否为推荐方案",
                },
              },
              required: ["label"],
            },
          },
        },
        required: ["question", "options"],
      },
    },
  },
];
