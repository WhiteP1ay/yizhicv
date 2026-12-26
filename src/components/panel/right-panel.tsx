"use client";

import { ChevronRight, FileCode, Sparkles } from "lucide-react";
import type React from "react";
import { useEffect, useRef } from "react";
import { AiPanel } from "@/components/ai/ai-panel";
import { Button } from "@/components/ui/button";
import { useRightPanelResize } from "@/hooks/use-right-panel-resize";
import { useResumeStore } from "@/store/resume";
import type { RightPanelTab } from "@/types/resume";
import { JsonEditorPanel } from "./json-editor-panel";

interface TabItem {
  id: RightPanelTab;
  title: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const RightPanel: React.FC = () => {
  const isJsonEditorEnabled = useResumeStore(
    (state) => state.resume.settings.isJsonEditorEnabled,
  );
  const activeTab = useResumeStore(
    (state) => state.resume.settings.rightPanelTab,
  );
  const setActiveTab = useResumeStore((state) => state.setRightPanelTab);
  const jsonWasEnabled = useRef(isJsonEditorEnabled);

  const {
    width,
    isCollapsed,
    setIsCollapsed,
    isResizing,
    handlePointerDownResize,
    handleDoubleClickResize,
  } = useRightPanelResize();

  // 刚打开 JSON 编辑时切到该标签；关掉后回到 AI
  useEffect(() => {
    if (isJsonEditorEnabled && !jsonWasEnabled.current) {
      setIsCollapsed(false);
      setActiveTab("json");
    } else if (!isJsonEditorEnabled && activeTab === "json") {
      setActiveTab("ai");
    }
    jsonWasEnabled.current = isJsonEditorEnabled;
  }, [isJsonEditorEnabled, setIsCollapsed, activeTab, setActiveTab]);

  useEffect(() => {
    if (activeTab !== "ai" && activeTab !== "json") {
      setActiveTab("ai");
    }
  }, [activeTab, setActiveTab]);

  const availableTabs: TabItem[] = [
    {
      id: "ai",
      title: "AI 助手",
      icon: Sparkles,
    },
    ...(isJsonEditorEnabled
      ? [
          {
            id: "json" as const,
            title: "JSON",
            icon: FileCode,
          },
        ]
      : []),
  ];

  const effectiveTab: RightPanelTab =
    activeTab === "json" && isJsonEditorEnabled ? "json" : "ai";
  const isSingleAiOnly = !isJsonEditorEnabled;

  const handleTabClick = (tabId: RightPanelTab) => {
    if (isCollapsed) {
      setIsCollapsed(false);
      setActiveTab(tabId);
    } else if (effectiveTab === tabId) {
      setIsCollapsed(true);
    } else {
      setActiveTab(tabId);
    }
  };

  const collapseButton = (
    <Button
      type="button"
      variant="ghost"
      size="icon-xs"
      onClick={() => setIsCollapsed((prev) => !prev)}
      className="size-6 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors flex-shrink-0 cursor-pointer"
      title={isCollapsed ? "展开右侧面板" : "收起面板"}
    >
      <ChevronRight
        className={`size-3.5 transition-transform duration-200 ${
          isCollapsed ? "rotate-180" : ""
        }`}
      />
    </Button>
  );

  return (
    <aside
      data-testid="right-panel"
      style={{ width: isCollapsed ? 48 : width }}
      className={`no-print relative h-full border-l border-slate-200 bg-white/95 backdrop-blur-md flex flex-col z-20 flex-shrink-0 select-none shadow-xs ${
        isResizing
          ? "transition-none select-none"
          : "transition-[width] duration-200 ease-in-out"
      }`}
    >
      {/* 拖拽调节宽度的左边缘分割线 */}
      <div
        data-testid="right-panel-resize-handle"
        onPointerDown={handlePointerDownResize}
        onDoubleClick={handleDoubleClickResize}
        className="absolute -left-1.5 top-0 bottom-0 w-3 cursor-col-resize z-30 group flex items-center justify-center select-none"
        title="按住左右拖拽调节面板宽度，双击重置"
      >
        <div
          className={`w-0.5 h-full transition-all duration-150 ${
            isResizing
              ? "bg-blue-500 w-1 shadow-xs"
              : "group-hover:bg-blue-400 group-hover:w-0.5"
          }`}
        />
      </div>

      {/* 顶部栏：仅 AI 且展开时直接复用 AiPanel 单行顶栏；折叠或含 JSON 切换时显示顶栏 */}
      {(isCollapsed || !isSingleAiOnly) && (
        <div
          className={`h-10 px-2.5 border-b border-slate-100 flex items-center gap-1 flex-shrink-0 ${
            isCollapsed ? "justify-center" : "justify-between"
          }`}
        >
          {!isCollapsed && (
            <div className="flex items-center gap-1">
              {availableTabs.map((tab) => {
                const Icon = tab.icon;
                const isActive = effectiveTab === tab.id;
                return (
                  <Button
                    key={tab.id}
                    type="button"
                    variant="ghost"
                    size="xs"
                    data-testid={tab.id === "ai" ? "ai-tab" : undefined}
                    onClick={() => handleTabClick(tab.id)}
                    className={`h-7 gap-1.5 rounded-full px-2.5 text-xs font-medium transition-colors cursor-pointer ${
                      isActive
                        ? "bg-slate-900 text-white hover:bg-slate-800 hover:text-white"
                        : "text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                    }`}
                    title={tab.title}
                  >
                    <Icon className="size-3.5" />
                    <span>{tab.title}</span>
                  </Button>
                );
              })}
            </div>
          )}

          {collapseButton}
        </div>
      )}

      {/* 折叠态：纵向图标快捷展开 */}
      {isCollapsed && (
        <div className="flex flex-col items-center gap-2 py-3">
          {availableTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = effectiveTab === tab.id;
            return (
              <Button
                key={tab.id}
                type="button"
                variant="ghost"
                size="icon"
                data-testid={tab.id === "ai" ? "ai-tab" : undefined}
                onClick={() => handleTabClick(tab.id)}
                className={`size-8 rounded-full transition-all duration-150 cursor-pointer ${
                  isActive
                    ? "bg-slate-900 text-white shadow-xs hover:bg-slate-800 hover:text-white"
                    : "text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                }`}
                title={tab.title}
              >
                <Icon className="size-4" />
              </Button>
            );
          })}
        </div>
      )}

      {/* 主体：始终保持 AI 助手挂载 */}
      {!isCollapsed && (
        <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
          <div
            className={`flex-1 flex-col min-h-0 overflow-hidden ${
              effectiveTab === "ai" ? "flex" : "hidden"
            }`}
          >
            <AiPanel
              trailingAction={isSingleAiOnly ? collapseButton : undefined}
            />
          </div>
          {isJsonEditorEnabled && (
            <div
              className={`flex-1 flex-col min-h-0 overflow-hidden ${
                effectiveTab === "json" ? "flex" : "hidden"
              }`}
            >
              <JsonEditorPanel />
            </div>
          )}
        </div>
      )}
    </aside>
  );
};
