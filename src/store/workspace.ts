"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { RightPanelTab } from "@/types/resume";

interface WorkspaceState {
  // 持久化到 localStorage 的工作台偏好（不进入简历文档 JSONB、不污染撤销栈）
  rightPanelWidth: number;
  isRightPanelCollapsed: boolean;
  rightPanelTab: RightPanelTab;
  previewScale: number;
  showLayoutInspector: boolean;
  isJsonEditorEnabled: boolean;
  imageTrayOpen: boolean;
  imageTrayX: number;
  imageTrayY: number;
  customColors: Array<string | null>;

  // 纯内存临时交互态
  isPaddingHighlight: boolean;
  printingRedacted: boolean;

  setRightPanelWidth: (width: number) => void;
  setIsRightPanelCollapsed: (
    collapsed: boolean | ((prev: boolean) => boolean),
  ) => void;
  setRightPanelTab: (tab: RightPanelTab) => void;
  setShowLayoutInspector: (show: boolean) => void;
  toggleJsonEditor: () => void;
  setImageTrayOpen: (open: boolean) => void;
  setImageTrayPosition: (x: number, y: number) => void;
  setCustomColorSlot: (index: number, color: string | null) => void;
  setIsPaddingHighlight: (highlight: boolean) => void;
  flashPaddingHighlight: () => void;
  setPrintingRedacted: (printing: boolean) => void;
}

let paddingHighlightTimer: ReturnType<typeof setTimeout> | null = null;

export const useWorkspaceStore = create<WorkspaceState>()(
  persist(
    (set) => ({
      rightPanelWidth: 336,
      isRightPanelCollapsed: false,
      rightPanelTab: "ai",
      previewScale: 0.88,
      showLayoutInspector: true,
      isJsonEditorEnabled: false,
      imageTrayOpen: false,
      imageTrayX: 24,
      imageTrayY: 88,
      customColors: [null, null, null, null, null],

      isPaddingHighlight: false,
      printingRedacted: false,

      setRightPanelWidth: (width) =>
        set({
          rightPanelWidth: Math.max(200, Math.min(1000, Math.round(width))),
        }),

      setIsRightPanelCollapsed: (collapsed) =>
        set((state) => ({
          isRightPanelCollapsed:
            typeof collapsed === "function"
              ? collapsed(state.isRightPanelCollapsed)
              : collapsed,
        })),

      setRightPanelTab: (tab) =>
        set((state) =>
          state.rightPanelTab === tab ? state : { rightPanelTab: tab },
        ),

      setShowLayoutInspector: (showLayoutInspector) =>
        set({ showLayoutInspector }),

      toggleJsonEditor: () =>
        set((state) => ({ isJsonEditorEnabled: !state.isJsonEditorEnabled })),

      setImageTrayOpen: (imageTrayOpen) => set({ imageTrayOpen }),

      setImageTrayPosition: (imageTrayX, imageTrayY) =>
        set({ imageTrayX, imageTrayY }),

      setCustomColorSlot: (index, color) =>
        set((state) => {
          const slots = [
            state.customColors[0] ?? null,
            state.customColors[1] ?? null,
            state.customColors[2] ?? null,
            state.customColors[3] ?? null,
            state.customColors[4] ?? null,
          ];
          if (index >= 0 && index < 5) {
            slots[index] = color;
          }
          return { customColors: slots };
        }),

      setIsPaddingHighlight: (isPaddingHighlight) =>
        set({ isPaddingHighlight }),

      flashPaddingHighlight: () => {
        if (paddingHighlightTimer) clearTimeout(paddingHighlightTimer);
        paddingHighlightTimer = setTimeout(() => {
          set({ isPaddingHighlight: false });
        }, 1200);
        set({ isPaddingHighlight: true });
      },

      setPrintingRedacted: (printingRedacted) => set({ printingRedacted }),
    }),
    {
      name: "yizhicv.workspace.v1",
      partialize: (state) => ({
        rightPanelWidth: state.rightPanelWidth,
        isRightPanelCollapsed: state.isRightPanelCollapsed,
        rightPanelTab: state.rightPanelTab,
        previewScale: state.previewScale,
        showLayoutInspector: state.showLayoutInspector,
        isJsonEditorEnabled: state.isJsonEditorEnabled,
        imageTrayOpen: state.imageTrayOpen,
        imageTrayX: state.imageTrayX,
        imageTrayY: state.imageTrayY,
        customColors: state.customColors,
      }),
    },
  ),
);
