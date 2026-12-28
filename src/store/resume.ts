import { nanoid } from "nanoid";
import { temporal } from "zundo";
import { create } from "zustand";
import { clearedResume } from "@/lib/shared/resume-document";
import { guessSectionIconName } from "@/lib/shared/resume-icons";
import {
  applyResumeToolCalls,
  hydrateAndSanitizeSectionHtml,
  type ResumeToolCall,
  type ResumeToolExecutionResult,
} from "@/lib/shared/resume-ops";
import { useActiveEditorStore } from "@/store/active-editor";
import { useWorkspaceStore } from "@/store/workspace";
import {
  type ColumnDividerLength,
  type ColumnDividerStyle,
  defaultLayout,
  defaultResume,
  type HeadingStyle,
  MAX_RESUME_PAGES,
  type ResumeDesign,
  type ResumeLayout,
  type ResumePage,
  type ResumeSection,
  type SectionSurface,
  SIDEBAR_MAX_WIDTH,
  type YizhiResume,
} from "@/types/resume";

interface ResumeState {
  resume: YizhiResume;
  activePageId: string;

  setActivePageId: (id: string) => void;
  setBlurMode: (blur: boolean) => void;
  setTitle: (title: string) => void;

  // 页面管理（最多 2 页）
  addPage: (movedSectionIds?: string[]) => string | null;
  removePage: (pageId: string) => void;

  // 版式（按页独立）与全局设计
  setSidebarWidth: (width: number, pageId?: string) => void;
  setDividerWidth: (width: number, pageId?: string) => void;
  setDividerColor: (color: string, pageId?: string) => void;
  setDividerStyle: (style: ColumnDividerStyle, pageId?: string) => void;
  setDividerLength: (length: ColumnDividerLength, pageId?: string) => void;
  setThemeColor: (color: string) => void;
  setHeadingStyle: (style: HeadingStyle) => void;
  applyHeadingIcons: (mode: "none" | "plain" | "circle") => void;
  setFontFamily: (font: "sans" | "serif" | "mono") => void;
  setFontSize: (size: number) => void;
  setLineHeight: (lineHeight: number) => void;
  setSectionGap: (gap: number) => void;
  setPagePadding: (padding: number) => void;
  setCustomCss: (css: string) => void;
  resetDesign: () => void;

  // 模块操作（跨页自动定位所属页面）
  updateSectionContent: (id: string, content: string) => void;
  setSectionSurface: (id: string, surface: SectionSurface) => void;
  setSectionFullBleed: (id: string, fullBleed: boolean) => void;
  removeSection: (id: string) => void;
  addDefaultSection: (slot: "main" | "sidebar", pageId?: string) => string;
  updatePages: (newPages: ResumePage[]) => void;
  applyResumeOps: (calls: ResumeToolCall[]) => {
    changed: boolean;
    results: ResumeToolExecutionResult[];
  };
  clearResume: () => void;
  importResume: (newResume: YizhiResume) => void;
}

function touch(resume: YizhiResume, patch: Partial<YizhiResume>): YizhiResume {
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

function resolveTargetPageId(state: ResumeState, pageId?: string): string {
  if (pageId && state.resume.pages.some((p) => p.id === pageId)) {
    return pageId;
  }
  if (state.resume.pages.some((p) => p.id === state.activePageId)) {
    return state.activePageId;
  }
  return state.resume.pages[0]?.id ?? "page_1";
}

function mapPageLayout(
  pages: ResumePage[],
  targetPageId: string,
  patch: Partial<ResumeLayout>,
): ResumePage[] {
  return pages.map((page) =>
    page.id === targetPageId
      ? { ...page, layout: { ...page.layout, ...patch } }
      : page,
  );
}

function mapSection(
  pages: ResumePage[],
  sectionId: string,
  updater: (section: ResumeSection) => ResumeSection,
): ResumePage[] {
  return pages.map((page) => {
    if (!page.sections.some((section) => section.id === sectionId)) {
      return page;
    }
    return {
      ...page,
      sections: page.sections.map((section) =>
        section.id === sectionId ? updater(section) : section,
      ),
    };
  });
}

function createStarterSection(slot: "main" | "sidebar"): ResumeSection {
  return {
    id: `sec_${nanoid(8)}`,
    slot,
    visible: true,
    content: `
<div class="cv-section-block mb-4">
  <h2 class="mb-2">模块标题</h2>
  <p class="text-sm text-slate-700">点击此处输入正文内容...</p>
</div>
`.trim(),
    surface: "none",
    fullBleed: false,
  };
}

export const useResumeStore = create<ResumeState>()(
  temporal(
    (set, get) => {
      const updateDesign = (patch: Partial<ResumeDesign>) =>
        set((state) => ({
          resume: touch(state.resume, {
            design: { ...state.resume.design, ...patch },
          }),
        }));

      const updateLayout = (patch: Partial<ResumeLayout>, pageId?: string) =>
        set((state) => {
          const targetId = resolveTargetPageId(state, pageId);
          return {
            resume: touch(state.resume, {
              pages: mapPageLayout(state.resume.pages, targetId, patch),
            }),
          };
        });

      const updateSection = (
        id: string,
        updater: (section: ResumeSection) => ResumeSection,
      ) =>
        set((state) => ({
          resume: touch(state.resume, {
            pages: mapSection(state.resume.pages, id, updater),
          }),
        }));

      return {
        resume: defaultResume,
        activePageId: defaultResume.pages[0]?.id ?? "page_1",

        setActivePageId: (activePageId) =>
          set((state) =>
            state.activePageId === activePageId ? state : { activePageId },
          ),

        setBlurMode: (isBlurMode) =>
          set((state) => ({
            resume: touch(state.resume, {
              settings: { ...state.resume.settings, isBlurMode },
            }),
          })),

        setTitle: (title) =>
          set((state) => ({
            resume: touch(state.resume, {
              metadata: { ...state.resume.metadata, title },
            }),
          })),

        addPage: (movedSectionIds?: string[]) => {
          const currentPages = get().resume.pages;
          if (currentPages.length >= MAX_RESUME_PAGES) return null;
          const lastPage = currentPages[currentPages.length - 1];
          const newPageId = `page_${nanoid(6)}`;
          const moveSet = new Set(movedSectionIds ?? []);

          const movedSections: ResumeSection[] = [];
          const updatedExistingPages =
            moveSet.size > 0
              ? currentPages.map((page) => {
                  const kept: ResumeSection[] = [];
                  for (const section of page.sections) {
                    if (moveSet.has(section.id)) {
                      movedSections.push(section);
                    } else {
                      kept.push(section);
                    }
                  }
                  return { ...page, sections: kept };
                })
              : currentPages;

          const initialSections =
            movedSections.length > 0
              ? movedSections
              : [createStarterSection("main")];

          const newPage: ResumePage = {
            id: newPageId,
            layout: lastPage ? { ...lastPage.layout } : { ...defaultLayout },
            sections: initialSections,
          };

          set((state) => ({
            resume: touch(state.resume, {
              pages: [...updatedExistingPages, newPage],
            }),
            activePageId: newPageId,
          }));
          useActiveEditorStore
            .getState()
            .setActiveSectionId(initialSections[0]?.id ?? null);

          return newPageId;
        },

        removePage: (pageId) =>
          set((state) => {
            if (state.resume.pages.length <= 1) return state;
            const remaining = state.resume.pages.filter((p) => p.id !== pageId);
            if (remaining.length === state.resume.pages.length) return state;
            const nextActivePageId =
              state.activePageId === pageId
                ? remaining[0].id
                : state.activePageId;
            const removedIds = new Set(
              state.resume.pages
                .find((p) => p.id === pageId)
                ?.sections.map((s) => s.id) ?? [],
            );
            const activeSectionId =
              useActiveEditorStore.getState().activeSectionId;
            if (activeSectionId && removedIds.has(activeSectionId)) {
              useActiveEditorStore.getState().setActiveEditor(null, null);
            }
            return {
              resume: touch(state.resume, { pages: remaining }),
              activePageId: nextActivePageId,
            };
          }),

        setSidebarWidth: (sidebarWidth, pageId) =>
          updateLayout(
            {
              sidebarWidth: Math.max(
                0,
                Math.min(SIDEBAR_MAX_WIDTH, sidebarWidth),
              ),
            },
            pageId,
          ),

        setDividerWidth: (dividerWidth, pageId) =>
          updateLayout(
            { dividerWidth: Math.max(0, Math.min(6, dividerWidth)) },
            pageId,
          ),

        setDividerColor: (dividerColor, pageId) =>
          updateLayout({ dividerColor }, pageId),

        setDividerStyle: (dividerStyle, pageId) =>
          updateLayout({ dividerStyle }, pageId),

        setDividerLength: (dividerLength, pageId) =>
          updateLayout({ dividerLength }, pageId),

        setThemeColor: (themeColor) => updateDesign({ themeColor }),
        setHeadingStyle: (headingStyle) => updateDesign({ headingStyle }),
        applyHeadingIcons: (mode) =>
          set((state) => {
            const LEADING_ICON_RE =
              /^\s*<span\b[^>]*\bdata-type=(?:"resume-icon"|'resume-icon')[^>]*>[\s\S]*?<\/span>\s*/i;
            const nextPages = state.resume.pages.map((page) => ({
              ...page,
              sections: page.sections.map((section) => {
                if (!/<h2\b/i.test(section.content)) return section;
                const nextContent = section.content.replace(
                  /(<h2\b[^>]*>)([\s\S]*?)(<\/h2>)/gi,
                  (_match, open: string, inner: string, close: string) => {
                    const existingNameMatch = inner.match(
                      /^\s*<span\b[^>]*\bdata-type=(?:"resume-icon"|'resume-icon')[^>]*\bdata-name=(?:"([^"]+)"|'([^']+)')/i,
                    );
                    const stripped = inner.replace(LEADING_ICON_RE, "");
                    if (mode === "none") {
                      return `${open}${stripped}${close}`;
                    }
                    const iconName =
                      existingNameMatch?.[1] ||
                      existingNameMatch?.[2] ||
                      guessSectionIconName(stripped);
                    const hydratedIcon = hydrateAndSanitizeSectionHtml(
                      `<span data-type="resume-icon" data-name="${iconName}" data-size="13" data-variant="${mode}"></span>`,
                    );
                    return `${open}${hydratedIcon}${stripped}${close}`;
                  },
                );
                return nextContent === section.content
                  ? section
                  : { ...section, content: nextContent };
              }),
            }));
            return {
              resume: touch(state.resume, { pages: nextPages }),
            };
          }),
        setFontFamily: (fontFamily) => updateDesign({ fontFamily }),
        setFontSize: (fontSize) => updateDesign({ fontSize }),
        setLineHeight: (lineHeight) => updateDesign({ lineHeight }),
        setSectionGap: (sectionGap) =>
          updateDesign({ sectionGap: Math.max(0, sectionGap) }),
        setPagePadding: (pagePadding) => {
          useWorkspaceStore.getState().flashPaddingHighlight();
          updateDesign({ pagePadding: Math.max(0, pagePadding) });
        },
        setCustomCss: (customCss) => updateDesign({ customCss }),

        resetDesign: () =>
          set((state) => ({
            resume: touch(state.resume, {
              pages: state.resume.pages.map((page) => ({
                ...page,
                layout: {
                  ...page.layout,
                  dividerWidth: defaultLayout.dividerWidth,
                  dividerColor: defaultLayout.dividerColor,
                  dividerStyle: defaultLayout.dividerStyle,
                  dividerLength: defaultLayout.dividerLength,
                },
              })),
              design: { ...defaultResume.design },
            }),
          })),

        updateSectionContent: (id, content) =>
          updateSection(id, (section) => ({ ...section, content })),

        setSectionSurface: (id, surface) =>
          updateSection(id, (section) => ({
            ...section,
            surface,
            ...(surface === "none" ? { fullBleed: false } : {}),
          })),

        setSectionFullBleed: (id, fullBleed) =>
          updateSection(id, (section) =>
            (section.surface ?? "none") === "none" && fullBleed
              ? section
              : { ...section, fullBleed },
          ),

        removeSection: (id) =>
          set((state) => {
            if (useActiveEditorStore.getState().activeSectionId === id) {
              useActiveEditorStore.getState().setActiveEditor(null, null);
            }
            return {
              resume: touch(state.resume, {
                pages: state.resume.pages.map((page) => ({
                  ...page,
                  sections: page.sections.filter((s) => s.id !== id),
                })),
              }),
            };
          }),

        addDefaultSection: (slot, pageId) => {
          const newSection = createStarterSection(slot);
          set((state) => {
            const targetPageId = resolveTargetPageId(state, pageId);
            return {
              resume: touch(state.resume, {
                pages: state.resume.pages.map((page) =>
                  page.id === targetPageId
                    ? { ...page, sections: [...page.sections, newSection] }
                    : page,
                ),
              }),
              activePageId: targetPageId,
            };
          });
          useActiveEditorStore.getState().setActiveSectionId(newSection.id);
          return newSection.id;
        },

        updatePages: (pages) =>
          set((state) => ({
            resume: touch(state.resume, { pages }),
          })),

        applyResumeOps: (calls) => {
          const current = get().resume;
          const outcome = applyResumeToolCalls(current, calls);
          if (outcome.changed) {
            const validPageIds = new Set(
              outcome.nextResume.pages.map((p) => p.id),
            );
            const nextActivePageId = validPageIds.has(get().activePageId)
              ? get().activePageId
              : (outcome.nextResume.pages[0]?.id ?? "page_1");

            const activeSectionId =
              useActiveEditorStore.getState().activeSectionId;
            if (
              activeSectionId &&
              !outcome.nextResume.pages.some((p) =>
                p.sections.some((s) => s.id === activeSectionId),
              )
            ) {
              useActiveEditorStore.getState().setActiveEditor(null, null);
            }

            set({
              resume: outcome.nextResume,
              activePageId: nextActivePageId,
            });
          }
          return {
            changed: outcome.changed,
            results: outcome.results,
          };
        },

        clearResume: () =>
          set((state) => {
            const resume = clearedResume(state.resume);
            useActiveEditorStore.getState().setActiveEditor(null, null);
            return {
              resume,
              activePageId: resume.pages[0]?.id ?? "page_1",
            };
          }),

        importResume: (newResume) => {
          useActiveEditorStore.getState().setActiveEditor(null, null);
          set({
            resume: newResume,
            activePageId: newResume.pages[0]?.id ?? "page_1",
          });
        },
      };
    },
    {
      limit: 50,
      partialize: (state) => ({
        resume: state.resume,
      }),
      // 工作台 UI 状态已彻底拆入 useWorkspaceStore，此处 O(1) 引用对比即可替代全量 JSON.stringify
      equality: (pastState, currentState) =>
        pastState?.resume === currentState?.resume,
    },
  ),
);
