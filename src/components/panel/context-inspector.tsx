"use client";

import type { Editor } from "@tiptap/react";
import {
  BarChart3,
  Columns2,
  Image as ImageIcon,
  Minus,
  MousePointerClick,
  Shapes,
  Sliders,
  Type,
  X,
} from "lucide-react";
import type React from "react";
import { useEffect, useRef, useState } from "react";
import {
  ColumnDividerFields,
  LayoutSettings,
} from "@/components/panel/context/layout-settings";
import {
  DividerSelectionInspector,
  IconSelectionInspector,
  ImageSelectionInspector,
  SkillBarSelectionInspector,
  TextSelectionInspector,
} from "@/components/panel/context/selection-inspectors";
import { Button } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/segmented-control";
import {
  type FocusedCanvasTarget,
  useActiveEditorStore,
} from "@/store/active-editor";
import { useResumeStore } from "@/store/resume";

type SelectionKind =
  | "columnDivider"
  | "divider"
  | "skillBar"
  | "icon"
  | "image"
  | "text-range"
  | "text-cursor"
  | null;

function resolveSelectionKind(
  focusedTarget: FocusedCanvasTarget,
  editor: Editor | null,
  isSplitMode: boolean,
): SelectionKind {
  if (focusedTarget === "columnDivider" && isSplitMode) {
    return "columnDivider";
  }
  if (focusedTarget !== "editor" || !editor || editor.isDestroyed) {
    return null;
  }
  if (editor.isActive("horizontalRule")) return "divider";
  if (editor.isActive("skillBar")) return "skillBar";
  if (editor.isActive("resumeIcon")) return "icon";
  if (editor.isActive("image") || editor.isActive("inlineImage")) {
    return "image";
  }
  const { selection } = editor.state;
  const nodeSelection = selection as { node?: unknown };
  if (!selection.empty && !nodeSelection.node) {
    return "text-range";
  }
  return "text-cursor";
}

const SELECTION_META: Record<
  Exclude<SelectionKind, null>,
  { label: string; icon: React.ComponentType<{ className?: string }> }
> = {
  "text-range": { label: "选中文字", icon: Type },
  "text-cursor": { label: "当前段落", icon: Type },
  image: { label: "图片", icon: ImageIcon },
  divider: { label: "分割线", icon: Minus },
  skillBar: { label: "技能进度条", icon: BarChart3 },
  icon: { label: "小图标", icon: Shapes },
  columnDivider: { label: "分栏中线", icon: Columns2 },
};

export const ContextInspector: React.FC = () => {
  const showLayoutInspector = useResumeStore(
    (state) => state.resume.settings.showLayoutInspector !== false,
  );
  const isSplitMode = useResumeStore((state) => {
    const page =
      state.resume.pages.find((p) => p.id === state.activePageId) ??
      state.resume.pages[0];
    return (page?.layout.sidebarWidth ?? 0) > 0;
  });
  const setActiveSectionId = useResumeStore(
    (state) => state.setActiveSectionId,
  );

  const editor = useActiveEditorStore((state) => state.editor);
  const focusedTarget = useActiveEditorStore((state) => state.focusedTarget);
  const selectionTick = useActiveEditorStore((state) => state.selectionTick);
  const setActiveEditor = useActiveEditorStore(
    (state) => state.setActiveEditor,
  );

  void selectionTick;

  const selectionKind = resolveSelectionKind(
    focusedTarget,
    editor,
    isSplitMode,
  );
  const hasSelection = selectionKind !== null;

  const [tab, setTab] = useState<"selection" | "layout">(
    hasSelection ? "selection" : "layout",
  );
  const prevKindRef = useRef<SelectionKind>(selectionKind);

  useEffect(() => {
    const prev = prevKindRef.current;
    prevKindRef.current = selectionKind;

    if (selectionKind && selectionKind !== prev) {
      setTab("selection");
    } else if (!selectionKind && prev) {
      setTab("layout");
    }
  }, [selectionKind]);

  const isVisible = showLayoutInspector || hasSelection;

  const handleDismiss = () => {
    setActiveSectionId(null);
    setActiveEditor(null);
    if (
      document.activeElement instanceof HTMLElement &&
      document.activeElement.tagName !== "BODY"
    ) {
      document.activeElement.blur();
    }
  };

  const renderSelectionBody = () => {
    if (!selectionKind) {
      return (
        <div className="flex flex-col items-center justify-center gap-2 py-8 text-center text-slate-400">
          <MousePointerClick className="size-5 text-slate-300" />
          <p className="text-[11px] leading-relaxed">
            在画布中点击或拖选文字、图片、分割线等元素，即可在此调节样式
          </p>
        </div>
      );
    }

    if (selectionKind === "columnDivider") {
      return <ColumnDividerFields />;
    }

    if (!editor || editor.isDestroyed) {
      return null;
    }

    switch (selectionKind) {
      case "divider":
        return <DividerSelectionInspector editor={editor} />;
      case "skillBar":
        return <SkillBarSelectionInspector editor={editor} />;
      case "icon":
        return <IconSelectionInspector editor={editor} />;
      case "image":
        return <ImageSelectionInspector editor={editor} />;
      case "text-range":
        return <TextSelectionInspector editor={editor} hasRangeSelection />;
      case "text-cursor":
        return (
          <TextSelectionInspector editor={editor} hasRangeSelection={false} />
        );
    }
  };

  const activeMeta = selectionKind ? SELECTION_META[selectionKind] : null;
  const ActiveIcon = activeMeta?.icon ?? Sliders;

  return (
    <div className="no-print sticky top-4 w-[236px] shrink-0 self-start">
      {isVisible ? (
        <aside
          data-context-inspector="true"
          data-testid="context-inspector"
          className="flex max-h-[calc(100vh-5.5rem)] flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white/95 text-xs text-slate-700 shadow-lg backdrop-blur-md select-none animate-in fade-in-0 duration-150"
        >
          {/* 顶部栏：勾选「版面」时显示双 Tab；否则显示当前选中项标题 + 关闭 */}
          {showLayoutInspector ? (
            <div className="border-b border-slate-100 p-2.5">
              <SegmentedControl
                columns={2}
                size="xs"
                value={tab}
                options={[
                  {
                    value: "selection",
                    label: activeMeta ? activeMeta.label : "选中",
                  },
                  { value: "layout", label: "版面" },
                ]}
                onValueChange={(next) => setTab(next as "selection" | "layout")}
              />
            </div>
          ) : (
            <div className="flex items-center justify-between border-b border-slate-100 px-3.5 py-2.5">
              <div className="flex items-center gap-1.5 font-medium text-slate-800">
                <ActiveIcon className="size-3.5 text-blue-600" />
                <span>{activeMeta?.label}</span>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                onPointerDown={(e) => e.preventDefault()}
                onClick={handleDismiss}
                className="size-6 rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                title="取消选中 (Esc)"
              >
                <X className="size-3.5" />
              </Button>
            </div>
          )}

          {/* 内容滚动区 */}
          <div className="flex-1 overflow-y-auto p-3.5">
            {showLayoutInspector && tab === "layout" ? (
              <LayoutSettings />
            ) : (
              renderSelectionBody()
            )}
          </div>
        </aside>
      ) : null}
    </div>
  );
};
