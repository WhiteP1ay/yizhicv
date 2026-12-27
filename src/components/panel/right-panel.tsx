"use client";

import { ChevronRight, FileCode, Sparkles } from "lucide-react";
import dynamic from "next/dynamic";
import type React from "react";
import { useEffect, useRef } from "react";
import { AiPanel } from "@/components/ai/ai-panel";
import { Button } from "@/components/ui/button";
import { Loading } from "@/components/ui/loading";
import { useRightPanelResize } from "@/hooks/use-right-panel-resize";
import { useWorkspaceStore } from "@/store/workspace";
import type { RightPanelTab } from "@/types/resume";

// 仅在开发者菜单开启 JSON 源码编辑时再加载 CodeMirror 6，减轻编辑页首屏体积
const JsonEditorPanel = dynamic(
  () => import("./json-editor-panel").then((mod) => mod.JsonEditorPanel),
  {
    ssr: false,
    loading: () => (
      <div className="flex flex-1 items-center justify-center">
        <Loading />
      </div>
    ),
  },
);

interface TabItem {
  id: RightPanelTab;
  title: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const RightPanel: React.FC = () => {
  const isJsonEditorEnabled = useWorkspaceStore(
    (state) => state.isJsonEditorEnabled,
  );
  const activeTab = useWorkspaceStore((state) => state.rightPanelTab);
  const setActiveTab = useWorkspaceStore((state) => state.setRightPanelTab);
  const jsonWasEnabled = useRef(isJsonEditorEnabled);

  const {
    width,
    isCollapsed,
    setIsCollapsed,
    isResizing,
    handlePointerDownResize,
    handleDoubleClickResize,
  } = useRightPanelResize();

  useEffect(() => {
    if (isJsonEditorEnabled && !jsonWasEnabled.current) {
      setIsCollapsed(false);
      setActiveTab("json");
    } else if (!isJsonEditorEnabled && activeTab === "json") {
      setActiveTab("ai");
    }
    jsonWasEnabled.current = isJsonEditorEnabled;
  }, [isJsonEditorEnabled, setIsCollapsed, activeTab, setActiveTab]);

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
