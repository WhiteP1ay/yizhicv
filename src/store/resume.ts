import { nanoid } from "nanoid";
import { temporal } from "zundo";
import { create } from "zustand";
import { blankResume, clearedResume } from "@/lib/shared/resume-document";
import {
  type ColumnDividerLength,
  type ColumnDividerStyle,
  defaultResume,
  type HeadingStyle,
  type ResumeSection,
  type RightPanelTab,
  SECTION_PRESETS,
  type SectionSurface,
  SIDEBAR_MAX_WIDTH,
  type YizhiResume,
} from "@/types/resume";

interface ResumeState {
  resume: YizhiResume;
  activeSectionId: string | null;
  isPaddingHighlight: boolean; // 悬停调节边距时的临时高亮，不写入设置

  // 操作
  setActiveSectionId: (id: string | null) => void;
  toggleBlurMode: () => void;
  setShowAiContent: (show: boolean) => void;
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

  // 版式与设计
  setSidebarWidth: (width: number) => void;
  setDividerWidth: (width: number) => void;
  setDividerColor: (color: string) => void;
  setDividerStyle: (style: ColumnDividerStyle) => void;
  setDividerLength: (length: ColumnDividerLength) => void;
  setThemeColor: (color: string) => void;
  setHeadingStyle: (style: HeadingStyle) => void;
  setFontFamily: (font: "sans" | "serif" | "mono") => void;
  setFontSize: (size: number) => void;
  setLineHeight: (lineHeight: number) => void;
  setSectionGap: (gap: number) => void;
  setPagePadding: (padding: number) => void;
  setCustomCss: (css: string) => void;
  resetDesign: () => void;

  // 模块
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
  ) => string;
  addDefaultSection: (slot: "main" | "sidebar") => string;
  reorderSections: (newSections: ResumeSection[]) => void;
  resetResume: () => void;
  clearResume: () => void;
  importResume: (newResume: YizhiResume) => void;
  createNewResume: () => void;
}

let paddingHighlightTimer: ReturnType<typeof setTimeout> | null = null;

export const useResumeStore = create<ResumeState>()(
  temporal(
    (set) => ({
      resume: defaultResume,
      activeSectionId: null,
      isPaddingHighlight: false,

      setActiveSectionId: (id) => set({ activeSectionId: id }),
      toggleBlurMode: () =>
        set((state) => {
          const next = !state.resume.settings.isBlurMode;
          return {
            resume: {
              ...state.resume,
              settings: {
                ...state.resume.settings,
                isBlurMode: next,
              },
            },
          };
        }),
      setShowAiContent: (showAiContent) =>
        set((state) => ({
          resume: {
            ...state.resume,
            settings: {
              ...state.resume.settings,
              showAiContent,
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
        set((state) => {
          const next = !state.resume.settings.isJsonEditorEnabled;
          return {
            resume: {
              ...state.resume,
              settings: {
                ...state.resume.settings,
                isJsonEditorEnabled: next,
              },
            },
          };
        }),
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
        set((state) => {
          const clamped = Math.max(0.4, Math.min(1.4, scale));
          return {
            resume: {
              ...state.resume,
              settings: {
                ...state.resume.settings,
                previewScale: clamped,
              },
            },
          };
        }),
      setRightPanelWidth: (width) =>
        set((state) => {
          const clamped = Math.max(200, Math.min(1000, Math.round(width)));
          return {
            resume: {
              ...state.resume,
              settings: {
                ...state.resume.settings,
                rightPanelWidth: clamped,
              },
            },
          };
        }),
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
          const nextSlots = currentSlots.slice(0, 5);

          return {
            resume: {
              ...state.resume,
              settings: {
                ...state.resume.settings,
                customColors: nextSlots,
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

      setSidebarWidth: (sidebarWidth) =>
        set((state) => ({
          resume: {
            ...state.resume,
            layout: {
              ...state.resume.layout,
              sidebarWidth: Math.max(
                0,
                Math.min(SIDEBAR_MAX_WIDTH, sidebarWidth),
              ),
            },
            metadata: {
              ...state.resume.metadata,
              updatedAt: new Date().toISOString(),
            },
          },
        })),

      setDividerWidth: (dividerWidth) =>
        set((state) => ({
          resume: {
            ...state.resume,
            layout: {
              ...state.resume.layout,
              dividerWidth: Math.max(0, Math.min(6, dividerWidth)),
            },
            metadata: {
              ...state.resume.metadata,
              updatedAt: new Date().toISOString(),
            },
          },
        })),

      setDividerColor: (dividerColor) =>
        set((state) => ({
          resume: {
            ...state.resume,
            layout: {
              ...state.resume.layout,
              dividerColor,
            },
            metadata: {
              ...state.resume.metadata,
              updatedAt: new Date().toISOString(),
            },
          },
        })),

      setDividerStyle: (dividerStyle) =>
        set((state) => ({
          resume: {
            ...state.resume,
            layout: {
              ...state.resume.layout,
              dividerStyle,
            },
            metadata: {
              ...state.resume.metadata,
              updatedAt: new Date().toISOString(),
            },
          },
        })),

      setDividerLength: (dividerLength) =>
        set((state) => ({
          resume: {
            ...state.resume,
            layout: {
              ...state.resume.layout,
              dividerLength,
            },
            metadata: {
              ...state.resume.metadata,
              updatedAt: new Date().toISOString(),
            },
          },
        })),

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
            layout: {
              ...state.resume.layout,
              dividerWidth: defaultResume.layout.dividerWidth,
              dividerColor: defaultResume.layout.dividerColor,
              dividerStyle: defaultResume.layout.dividerStyle,
              dividerLength: defaultResume.layout.dividerLength,
            },
            design: { ...defaultResume.design },
          },
        })),

      updateSectionContent: (id, content) =>
        set((state) => ({
          resume: {
            ...state.resume,
            sections: state.resume.sections.map((section) =>
              section.id === id ? { ...section, content } : section,
            ),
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
            sections: state.resume.sections.map((section) =>
              section.id === id ? { ...section, slot } : section,
            ),
          },
        })),

      setSectionSurface: (id, surface) =>
        set((state) => ({
          resume: {
            ...state.resume,
            sections: state.resume.sections.map((section) =>
              section.id === id ? { ...section, surface } : section,
            ),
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
            sections: state.resume.sections.map((section) =>
              section.id === id ? { ...section, fullBleed } : section,
            ),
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
            sections: state.resume.sections.map((section) =>
              section.id === id
                ? { ...section, visible: !section.visible }
                : section,
            ),
          },
        })),

      removeSection: (id) =>
        set((state) => {
          const newSections = state.resume.sections.filter((s) => s.id !== id);
          return {
            resume: {
              ...state.resume,
              sections: newSections,
              metadata: {
                ...state.resume.metadata,
                updatedAt: new Date().toISOString(),
              },
            },
            activeSectionId:
              state.activeSectionId === id
                ? newSections[0]?.id || null
                : state.activeSectionId,
          };
        }),

      moveSectionUp: (id) =>
        set((state) => {
          const idx = state.resume.sections.findIndex((s) => s.id === id);
          if (idx <= 0) return state;
          const currentSlot = state.resume.sections[idx].slot;
          // 找到当前 slot 内的上一个同类元素并交换
          let prevIdx = -1;
          for (let i = idx - 1; i >= 0; i--) {
            if (state.resume.sections[i].slot === currentSlot) {
              prevIdx = i;
              break;
            }
          }
          if (prevIdx === -1) return state;

          const updated = [...state.resume.sections];
          const temp = updated[idx];
          updated[idx] = updated[prevIdx];
          updated[prevIdx] = temp;

          return {
            resume: {
              ...state.resume,
              sections: updated,
            },
          };
        }),

      moveSectionDown: (id) =>
        set((state) => {
          const idx = state.resume.sections.findIndex((s) => s.id === id);
          if (idx === -1 || idx >= state.resume.sections.length - 1)
            return state;
          const currentSlot = state.resume.sections[idx].slot;
          // 找到当前 slot 内的下一个同类元素并交换
          let nextIdx = -1;
          for (let i = idx + 1; i < state.resume.sections.length; i++) {
            if (state.resume.sections[i].slot === currentSlot) {
              nextIdx = i;
              break;
            }
          }
          if (nextIdx === -1) return state;

          const updated = [...state.resume.sections];
          const temp = updated[idx];
          updated[idx] = updated[nextIdx];
          updated[nextIdx] = temp;

          return {
            resume: {
              ...state.resume,
              sections: updated,
            },
          };
        }),

      addSectionFromPreset: (presetKey, slotOverride, insertAfterId) => {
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
          const sections = [...state.resume.sections];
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

          return {
            resume: {
              ...state.resume,
              sections,
              metadata: {
                ...state.resume.metadata,
                updatedAt: new Date().toISOString(),
              },
            },
            activeSectionId: newId,
          };
        });

        return newId;
      },

      addDefaultSection: (slot) => {
        const newId = `sec_${nanoid(8)}`;
        const defaultContent = `
<div class="cv-section-block mb-4">
  <h2 class="mb-2">模块标题</h2>
  <p class="text-sm text-slate-700">点击此处输入正文内容...</p>
</div>
`.trim();
        const newSection: ResumeSection = {
          id: newId,
          slot,
          visible: true,
          content: defaultContent,
          surface: "none",
          fullBleed: false,
        };

        set((state) => ({
          resume: {
            ...state.resume,
            sections: [...state.resume.sections, newSection],
            metadata: {
              ...state.resume.metadata,
              updatedAt: new Date().toISOString(),
            },
          },
          activeSectionId: newId,
        }));

        return newId;
      },

      reorderSections: (newSections) =>
        set((state) => ({
          resume: {
            ...state.resume,
            sections: newSections,
            metadata: {
              ...state.resume.metadata,
              updatedAt: new Date().toISOString(),
            },
          },
        })),

      resetResume: () =>
        set({
          resume: defaultResume,
          activeSectionId: null,
        }),

      clearResume: () =>
        set((state) => {
          const resume = clearedResume(state.resume);
          return {
            resume,
            activeSectionId: null,
          };
        }),

      importResume: (newResume) =>
        set({
          resume: newResume,
          activeSectionId: null,
        }),

      createNewResume: () =>
        set({
          resume: blankResume(),
          activeSectionId: null,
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
