import { nanoid } from "nanoid";
import { temporal } from "zundo";
import { create } from "zustand";
import { blankResume, clearedResume } from "@/lib/shared/resume-document";
import {
  type ColumnDividerLength,
  type ColumnDividerStyle,
  defaultLayout,
  defaultResume,
  type HeadingStyle,
  MAX_RESUME_PAGES,
  type ResumePage,
  type ResumeSection,
  type RightPanelTab,
  SECTION_PRESETS,
  type SectionSurface,
  SIDEBAR_MAX_WIDTH,
  type YizhiResume,
} from "@/types/resume";

interface ResumeState {
  resume: YizhiResume;
  activePageId: string;
  activeSectionId: string | null;
  isPaddingHighlight: boolean; // 悬停调节边距时的临时高亮，不写入设置

  // 基础交互状态
  setActivePageId: (id: string) => void;
  setActiveSectionId: (id: string | null) => void;
  setBlurMode: (blur: boolean) => void;
  toggleBlurMode: () => void;
  setShowLayoutInspector: (show: boolean) => void;
  toggleLayoutInspector: () => void;
  toggleJsonEditor: () => void;
  setJsonEditorEnabled: (enabled: boolean) => void;
  setIsPaddingHighlight: (highlight: boolean) => void;
  setPreviewScale: (scale: number) => void;
  setRightPanelWidth: (width: number) => void;
  setIsRightPanelCollapsed: (
    collapsed: boolean | ((prev: boolean) => boolean),
  ) => void;
  setRightPanelTab: (tab: RightPanelTab) => void;
  setCustomColorSlot: (index: number, color: string | null) => void;
  setConfigCardOpen: (id: string, open: boolean) => void;
  setImageTrayOpen: (open: boolean) => void;
  setImageTrayPosition: (x: number, y: number) => void;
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
  setFontFamily: (font: "sans" | "serif" | "mono") => void;
  setFontSize: (size: number) => void;
  setLineHeight: (lineHeight: number) => void;
  setSectionGap: (gap: number) => void;
  setPagePadding: (padding: number) => void;
  setCustomCss: (css: string) => void;
  resetDesign: () => void;

  // 模块操作（跨页自动定位所属页面）
  updateSectionContent: (id: string, content: string) => void;
  setSectionSlot: (id: string, slot: "main" | "sidebar") => void;
  setSectionSurface: (id: string, surface: SectionSurface) => void;
  setSectionFullBleed: (id: string, fullBleed: boolean) => void;
  toggleSectionVisible: (id: string) => void;
  removeSection: (id: string) => void;
  moveSectionUp: (id: string) => void;
  moveSectionDown: (id: string) => void;
  addSectionFromPreset: (
    presetKey: string,
    slot?: "main" | "sidebar",
    insertAfterId?: string,
    pageId?: string,
  ) => string;
  addDefaultSection: (slot: "main" | "sidebar", pageId?: string) => string;
  updatePages: (newPages: ResumePage[]) => void;
  resetResume: () => void;
  clearResume: () => void;
  importResume: (newResume: YizhiResume) => void;
  createNewResume: () => void;
}

let paddingHighlightTimer: ReturnType<typeof setTimeout> | null = null;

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
  updater: (layout: ResumePage["layout"]) => ResumePage["layout"],
): ResumePage[] {
  return pages.map((page) =>
    page.id === targetPageId ? { ...page, layout: updater(page.layout) } : page,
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
    (set, get) => ({
      resume: defaultResume,
      activePageId: defaultResume.pages[0]?.id ?? "page_1",
      activeSectionId: null,
      isPaddingHighlight: false,

      setActivePageId: (activePageId) => set({ activePageId }),
      setActiveSectionId: (id) =>
        set((state) => {
          if (!id) return { activeSectionId: null };
          const ownerPage = state.resume.pages.find((page) =>
            page.sections.some((section) => section.id === id),
          );
          return {
            activeSectionId: id,
            activePageId: ownerPage ? ownerPage.id : state.activePageId,
          };
        }),

      setBlurMode: (isBlurMode) =>
        set((state) => ({
          resume: {
            ...state.resume,
            settings: {
              ...state.resume.settings,
              isBlurMode,
            },
          },
        })),

      toggleBlurMode: () =>
        set((state) => ({
          resume: {
            ...state.resume,
            settings: {
              ...state.resume.settings,
              isBlurMode: !state.resume.settings.isBlurMode,
            },
          },
        })),

      setShowLayoutInspector: (showLayoutInspector) =>
        set((state) => ({
          resume: {
            ...state.resume,
            settings: {
              ...state.resume.settings,
              showLayoutInspector,
            },
          },
        })),

      toggleLayoutInspector: () =>
        set((state) => ({
          resume: {
            ...state.resume,
            settings: {
              ...state.resume.settings,
              showLayoutInspector: !state.resume.settings.showLayoutInspector,
            },
          },
        })),

      toggleJsonEditor: () =>
        set((state) => ({
          resume: {
            ...state.resume,
            settings: {
              ...state.resume.settings,
              isJsonEditorEnabled: !state.resume.settings.isJsonEditorEnabled,
            },
          },
        })),

      setJsonEditorEnabled: (enabled) =>
        set((state) => ({
          resume: {
            ...state.resume,
            settings: {
              ...state.resume.settings,
              isJsonEditorEnabled: enabled,
            },
          },
        })),

      setIsPaddingHighlight: (isPaddingHighlight) =>
        set({ isPaddingHighlight }),

      setPreviewScale: (scale) =>
        set((state) => ({
          resume: {
            ...state.resume,
            settings: {
              ...state.resume.settings,
              previewScale: Math.max(0.4, Math.min(1.4, scale)),
            },
          },
        })),

      setRightPanelWidth: (width) =>
        set((state) => ({
          resume: {
            ...state.resume,
            settings: {
              ...state.resume.settings,
              rightPanelWidth: Math.max(200, Math.min(1000, Math.round(width))),
            },
          },
        })),

      setIsRightPanelCollapsed: (collapsed) =>
        set((state) => {
          const next =
            typeof collapsed === "function"
              ? collapsed(state.resume.settings.isRightPanelCollapsed)
              : collapsed;
          return {
            resume: {
              ...state.resume,
              settings: {
                ...state.resume.settings,
                isRightPanelCollapsed: next,
              },
            },
          };
        }),

      setRightPanelTab: (tab) =>
        set((state) => {
          if (state.resume.settings.rightPanelTab === tab) return state;
          return {
            resume: {
              ...state.resume,
              settings: {
                ...state.resume.settings,
                rightPanelTab: tab,
              },
            },
          };
        }),

      setCustomColorSlot: (index, color) =>
        set((state) => {
          const currentSlots = [
            ...(state.resume.settings.customColors || [
              null,
              null,
              null,
              null,
              null,
            ]),
          ];
          while (currentSlots.length < 5) currentSlots.push(null);
          currentSlots[index] = color;
          return {
            resume: {
              ...state.resume,
              settings: {
                ...state.resume.settings,
                customColors: currentSlots.slice(0, 5),
              },
            },
          };
        }),

      setConfigCardOpen: (id, open) =>
        set((state) => ({
          resume: {
            ...state.resume,
            settings: {
              ...state.resume.settings,
              configCards: {
                ...state.resume.settings.configCards,
                [id]: open,
              },
            },
          },
        })),

      setImageTrayOpen: (open) =>
        set((state) => ({
          resume: {
            ...state.resume,
            settings: {
              ...state.resume.settings,
              imageTrayOpen: open,
            },
          },
        })),

      setImageTrayPosition: (x, y) =>
        set((state) => ({
          resume: {
            ...state.resume,
            settings: {
              ...state.resume.settings,
              imageTrayX: x,
              imageTrayY: y,
            },
          },
        })),

      setTitle: (title) =>
        set((state) => ({
          resume: {
            ...state.resume,
            metadata: {
              ...state.resume.metadata,
              title,
              updatedAt: new Date().toISOString(),
            },
          },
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
          resume: {
            ...state.resume,
            pages: [...updatedExistingPages, newPage],
            metadata: {
              ...state.resume.metadata,
              updatedAt: new Date().toISOString(),
            },
          },
          activePageId: newPageId,
          activeSectionId: initialSections[0]?.id ?? null,
        }));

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
          return {
            resume: {
              ...state.resume,
              pages: remaining,
              metadata: {
                ...state.resume.metadata,
                updatedAt: new Date().toISOString(),
              },
            },
            activePageId: nextActivePageId,
            activeSectionId:
              state.activeSectionId && removedIds.has(state.activeSectionId)
                ? null
                : state.activeSectionId,
          };
        }),

      setSidebarWidth: (sidebarWidth, pageId) =>
        set((state) => {
          const targetId = resolveTargetPageId(state, pageId);
          return {
            resume: {
              ...state.resume,
              pages: mapPageLayout(state.resume.pages, targetId, (layout) => ({
                ...layout,
                sidebarWidth: Math.max(
                  0,
                  Math.min(SIDEBAR_MAX_WIDTH, sidebarWidth),
                ),
              })),
              metadata: {
                ...state.resume.metadata,
                updatedAt: new Date().toISOString(),
              },
            },
          };
        }),

      setDividerWidth: (dividerWidth, pageId) =>
        set((state) => {
          const targetId = resolveTargetPageId(state, pageId);
          return {
            resume: {
              ...state.resume,
              pages: mapPageLayout(state.resume.pages, targetId, (layout) => ({
                ...layout,
                dividerWidth: Math.max(0, Math.min(6, dividerWidth)),
              })),
              metadata: {
                ...state.resume.metadata,
                updatedAt: new Date().toISOString(),
              },
            },
          };
        }),

      setDividerColor: (dividerColor, pageId) =>
        set((state) => {
          const targetId = resolveTargetPageId(state, pageId);
          return {
            resume: {
              ...state.resume,
              pages: mapPageLayout(state.resume.pages, targetId, (layout) => ({
                ...layout,
                dividerColor,
              })),
              metadata: {
                ...state.resume.metadata,
                updatedAt: new Date().toISOString(),
              },
            },
          };
        }),

      setDividerStyle: (dividerStyle, pageId) =>
        set((state) => {
          const targetId = resolveTargetPageId(state, pageId);
          return {
            resume: {
              ...state.resume,
              pages: mapPageLayout(state.resume.pages, targetId, (layout) => ({
                ...layout,
                dividerStyle,
              })),
              metadata: {
                ...state.resume.metadata,
                updatedAt: new Date().toISOString(),
              },
            },
          };
        }),

      setDividerLength: (dividerLength, pageId) =>
        set((state) => {
          const targetId = resolveTargetPageId(state, pageId);
          return {
            resume: {
              ...state.resume,
              pages: mapPageLayout(state.resume.pages, targetId, (layout) => ({
                ...layout,
                dividerLength,
              })),
              metadata: {
                ...state.resume.metadata,
                updatedAt: new Date().toISOString(),
              },
            },
          };
        }),

      setThemeColor: (themeColor) =>
        set((state) => ({
          resume: {
            ...state.resume,
            design: { ...state.resume.design, themeColor },
          },
        })),

      setHeadingStyle: (headingStyle) =>
        set((state) => ({
          resume: {
            ...state.resume,
            design: { ...state.resume.design, headingStyle },
          },
        })),

      setFontFamily: (fontFamily) =>
        set((state) => ({
          resume: {
            ...state.resume,
            design: { ...state.resume.design, fontFamily },
          },
        })),

      setFontSize: (fontSize) =>
        set((state) => ({
          resume: {
            ...state.resume,
            design: { ...state.resume.design, fontSize },
          },
        })),

      setLineHeight: (lineHeight) =>
        set((state) => ({
          resume: {
            ...state.resume,
            design: { ...state.resume.design, lineHeight },
          },
        })),

      setSectionGap: (sectionGap) =>
        set((state) => ({
          resume: {
            ...state.resume,
            design: {
              ...state.resume.design,
              sectionGap: Math.max(0, sectionGap),
            },
          },
        })),

      setPagePadding: (pagePadding) => {
        if (paddingHighlightTimer) {
          clearTimeout(paddingHighlightTimer);
        }
        paddingHighlightTimer = setTimeout(() => {
          set({ isPaddingHighlight: false });
        }, 1200);

        set((state) => ({
          resume: {
            ...state.resume,
            design: {
              ...state.resume.design,
              pagePadding: Math.max(0, pagePadding),
            },
          },
          isPaddingHighlight: true,
        }));
      },

      setCustomCss: (customCss) =>
        set((state) => ({
          resume: {
            ...state.resume,
            design: { ...state.resume.design, customCss },
          },
        })),

      resetDesign: () =>
        set((state) => ({
          resume: {
            ...state.resume,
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
          },
        })),

      updateSectionContent: (id, content) =>
        set((state) => ({
          resume: {
            ...state.resume,
            pages: mapSection(state.resume.pages, id, (section) => ({
              ...section,
              content,
            })),
            metadata: {
              ...state.resume.metadata,
              updatedAt: new Date().toISOString(),
            },
          },
        })),

      setSectionSlot: (id, slot) =>
        set((state) => ({
          resume: {
            ...state.resume,
            pages: mapSection(state.resume.pages, id, (section) => ({
              ...section,
              slot,
            })),
          },
        })),

      setSectionSurface: (id, surface) =>
        set((state) => ({
          resume: {
            ...state.resume,
            pages: mapSection(state.resume.pages, id, (section) => ({
              ...section,
              surface,
            })),
            metadata: {
              ...state.resume.metadata,
              updatedAt: new Date().toISOString(),
            },
          },
        })),

      setSectionFullBleed: (id, fullBleed) =>
        set((state) => ({
          resume: {
            ...state.resume,
            pages: mapSection(state.resume.pages, id, (section) => ({
              ...section,
              fullBleed,
            })),
            metadata: {
              ...state.resume.metadata,
              updatedAt: new Date().toISOString(),
            },
          },
        })),

      toggleSectionVisible: (id) =>
        set((state) => ({
          resume: {
            ...state.resume,
            pages: mapSection(state.resume.pages, id, (section) => ({
              ...section,
              visible: !section.visible,
            })),
          },
        })),

      removeSection: (id) =>
        set((state) => {
          const nextPages = state.resume.pages.map((page) => ({
            ...page,
            sections: page.sections.filter((s) => s.id !== id),
          }));
          return {
            resume: {
              ...state.resume,
              pages: nextPages,
              metadata: {
                ...state.resume.metadata,
                updatedAt: new Date().toISOString(),
              },
            },
            activeSectionId:
              state.activeSectionId === id ? null : state.activeSectionId,
          };
        }),

      moveSectionUp: (id) =>
        set((state) => {
          const pages = state.resume.pages.map((page) => {
            const idx = page.sections.findIndex((s) => s.id === id);
            if (idx <= 0) return page;
            const currentSlot = page.sections[idx].slot;
            let prevIdx = -1;
            for (let i = idx - 1; i >= 0; i--) {
              if (page.sections[i].slot === currentSlot) {
                prevIdx = i;
                break;
              }
            }
            if (prevIdx === -1) return page;
            const updated = [...page.sections];
            const temp = updated[idx];
            updated[idx] = updated[prevIdx];
            updated[prevIdx] = temp;
            return { ...page, sections: updated };
          });
          return { resume: { ...state.resume, pages } };
        }),

      moveSectionDown: (id) =>
        set((state) => {
          const pages = state.resume.pages.map((page) => {
            const idx = page.sections.findIndex((s) => s.id === id);
            if (idx === -1 || idx >= page.sections.length - 1) return page;
            const currentSlot = page.sections[idx].slot;
            let nextIdx = -1;
            for (let i = idx + 1; i < page.sections.length; i++) {
              if (page.sections[i].slot === currentSlot) {
                nextIdx = i;
                break;
              }
            }
            if (nextIdx === -1) return page;
            const updated = [...page.sections];
            const temp = updated[idx];
            updated[idx] = updated[nextIdx];
            updated[nextIdx] = temp;
            return { ...page, sections: updated };
          });
          return { resume: { ...state.resume, pages } };
        }),

      addSectionFromPreset: (
        presetKey,
        slotOverride,
        insertAfterId,
        pageId,
      ) => {
        const preset = SECTION_PRESETS[presetKey] || SECTION_PRESETS.custom;
        const newId = `sec_${nanoid(8)}`;
        const newSection: ResumeSection = {
          id: newId,
          slot: slotOverride || preset.defaultSlot,
          visible: true,
          content: preset.initialContent,
          surface: "none",
          fullBleed: false,
        };

        set((state) => {
          const targetPageId = insertAfterId
            ? (state.resume.pages.find((p) =>
                p.sections.some((s) => s.id === insertAfterId),
              )?.id ?? resolveTargetPageId(state, pageId))
            : resolveTargetPageId(state, pageId);

          const pages = state.resume.pages.map((page) => {
            if (page.id !== targetPageId) return page;
            const sections = [...page.sections];
            if (insertAfterId) {
              const idx = sections.findIndex((s) => s.id === insertAfterId);
              if (idx !== -1) {
                sections.splice(idx + 1, 0, newSection);
              } else {
                sections.push(newSection);
              }
            } else {
              sections.push(newSection);
            }
            return { ...page, sections };
          });

          return {
            resume: {
              ...state.resume,
              pages,
              metadata: {
                ...state.resume.metadata,
                updatedAt: new Date().toISOString(),
              },
            },
            activePageId: targetPageId,
            activeSectionId: newId,
          };
        });

        return newId;
      },

      addDefaultSection: (slot, pageId) => {
        const newSection = createStarterSection(slot);

        set((state) => {
          const targetPageId = resolveTargetPageId(state, pageId);
          return {
            resume: {
              ...state.resume,
              pages: state.resume.pages.map((page) =>
                page.id === targetPageId
                  ? { ...page, sections: [...page.sections, newSection] }
                  : page,
              ),
              metadata: {
                ...state.resume.metadata,
                updatedAt: new Date().toISOString(),
              },
            },
            activePageId: targetPageId,
            activeSectionId: newSection.id,
          };
        });

        return newSection.id;
      },

      updatePages: (newPages) =>
        set((state) => ({
          resume: {
            ...state.resume,
            pages: newPages,
            metadata: {
              ...state.resume.metadata,
              updatedAt: new Date().toISOString(),
            },
          },
        })),

      resetResume: () =>
        set({
          resume: defaultResume,
          activePageId: defaultResume.pages[0]?.id ?? "page_1",
          activeSectionId: null,
        }),

      clearResume: () =>
        set((state) => {
          const resume = clearedResume(state.resume);
          return {
            resume,
            activePageId: resume.pages[0]?.id ?? "page_1",
            activeSectionId: null,
          };
        }),

      importResume: (newResume) =>
        set({
          resume: newResume,
          activePageId: newResume.pages[0]?.id ?? "page_1",
          activeSectionId: null,
        }),

      createNewResume: () =>
        set(() => {
          const resume = blankResume();
          return {
            resume,
            activePageId: resume.pages[0]?.id ?? "page_1",
            activeSectionId: null,
          };
        }),
    }),
    {
      limit: 50,
      partialize: (state) => ({
        resume: state.resume,
      }),
      equality: (pastState, currentState) => {
        const withoutCards = (resume?: YizhiResume) => {
          if (!resume) return resume;
          const {
            configCards: _configCards,
            rightPanelTab: _rightPanelTab,
            showLayoutInspector: _showLayoutInspector,
            imageTrayOpen: _imageTrayOpen,
            imageTrayX: _imageTrayX,
            imageTrayY: _imageTrayY,
            ...settings
          } = resume.settings;
          return { ...resume, settings };
        };
        return (
          JSON.stringify(withoutCards(pastState?.resume)) ===
          JSON.stringify(withoutCards(currentState?.resume))
        );
      },
    },
  ),
);
