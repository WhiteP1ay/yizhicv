"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import BubbleMenuExtension from "@tiptap/extension-bubble-menu";
import Color from "@tiptap/extension-color";
import Highlight from "@tiptap/extension-highlight";
import Placeholder from "@tiptap/extension-placeholder";
import { TableHeader, TableRow } from "@tiptap/extension-table";
import { FontSize, TextStyle } from "@tiptap/extension-text-style";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { GripVertical, Maximize2, PaintBucket, Trash2 } from "lucide-react";
import type React from "react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { CanvasBubbleMenu } from "@/components/editor/bubble-menu";
import { BlurMark } from "@/components/editor/extensions/blur-mark";
import { ResumeTableCell } from "@/components/editor/extensions/cell-vertical-align";
import { CustomDivider } from "@/components/editor/extensions/custom-divider";
import { ResumeIcon } from "@/components/editor/extensions/resume-icon";
import {
  ResumeBlockImage,
  ResumeInlineImage,
} from "@/components/editor/extensions/resume-image";
import { ResumeTable } from "@/components/editor/extensions/side-layout";
import { SkillBar } from "@/components/editor/extensions/skill-bar";
import { StyledBox } from "@/components/editor/extensions/styled-box";
import { StyledSpan } from "@/components/editor/extensions/styled-span";
import { TextAlign } from "@/components/editor/extensions/text-align";
import {
  Timeline,
  TimelineItem,
} from "@/components/editor/extensions/timeline";
import { Button } from "@/components/ui/button";
import {
  IMAGE_TRAY_DRAG_TYPE,
  readImageTrayDrag,
} from "@/lib/client/image-tray-drag";
import { useActiveEditorStore } from "@/store/active-editor";
import { confirmDialog } from "@/store/confirm-dialog";
import { useResumeStore } from "@/store/resume";
import { useWorkspaceStore } from "@/store/workspace";
import type { ResumeSection } from "@/types/resume";

interface EditableSectionProps {
  section: ResumeSection;
}

export const EditableSection: React.FC<EditableSectionProps> = ({
  section,
}) => {
  const updateSectionContent = useResumeStore(
    (state) => state.updateSectionContent,
  );
  const setSectionSurface = useResumeStore((state) => state.setSectionSurface);
  const setSectionFullBleed = useResumeStore(
    (state) => state.setSectionFullBleed,
  );
  const removeSection = useResumeStore((state) => state.removeSection);
  const canDeleteSection = useResumeStore(
    (state) =>
      state.resume.pages.reduce((sum, p) => sum + p.sections.length, 0) > 1,
  );
  const pagePadding = useResumeStore(
    (state) => state.resume.design.pagePadding,
  );
  const sectionGap = useResumeStore((state) => state.resume.design.sectionGap);
  const previewScale = useWorkspaceStore((state) => state.previewScale || 1);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [dockToolbarInside, setDockToolbarInside] = useState(false);

  const isActive = useActiveEditorStore(
    (state) => state.activeSectionId === section.id,
  );
  const setActiveEditor = useActiveEditorStore(
    (state) => state.setActiveEditor,
  );
  const notifySelectionUpdate = useActiveEditorStore(
    (state) => state.notifySelectionUpdate,
  );
  const registerEditor = useActiveEditorStore((state) => state.registerEditor);
  const unregisterEditor = useActiveEditorStore(
    (state) => state.unregisterEditor,
  );

  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: section.id });

  const scaledTransform = transform
    ? {
        ...transform,
        x: transform.x / previewScale,
        y: transform.y / previewScale,
      }
    : null;

  const style: React.CSSProperties = {
    transform: CSS.Translate.toString(scaledTransform),
    transition,
    opacity: isDragging ? 0.35 : 1,
    zIndex: isDragging ? 40 : undefined,
  };

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: {
          levels: [1, 2, 3],
        },
        horizontalRule: false,
        link: false,
        trailingNode: false,
      }),
      CustomDivider,
      SkillBar,
      ResumeIcon,
      StyledBox,
      StyledSpan,
      Timeline,
      TimelineItem,
      ResumeTable,
      TextAlign,
      TableRow,
      TableHeader,
      ResumeTableCell,
      TextStyle,
      Color,
      FontSize,
      Highlight.configure({ multicolor: true }),
      Placeholder.configure({
        placeholder: "点击输入模块标题或正文...",
      }),
      BlurMark,
      ResumeBlockImage,
      ResumeInlineImage,
      BubbleMenuExtension,
    ],
    content: section.content,
    immediatelyRender: false,
    editorProps: {
      handleDrop: (view, event) => {
        const payload = readImageTrayDrag(event.dataTransfer);
        if (!payload) return false;
        const coords = view.posAtCoords({
          left: event.clientX,
          top: event.clientY,
        });
        if (!coords) return true;
        event.preventDefault();
        editor
          ?.chain()
          .focus()
          .insertContentAt(coords.pos, {
            type: "image",
            attrs: {
              src: payload.src,
              alt: payload.name,
              stored: payload.stored,
              alignment: "center",
            },
          })
          .run();
        return true;
      },
      handleDOMEvents: {
        dragover: (_view, event) => {
          const types = event.dataTransfer?.types;
          if (types && Array.from(types).includes(IMAGE_TRAY_DRAG_TYPE)) {
            event.preventDefault();
            if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
          }
          return false;
        },
      },
      attributes: {
        class:
          "cv-inline-editor focus:outline-none min-h-[30px] prose prose-slate max-w-none text-slate-800",
      },
    },
    onFocus: ({ editor: currentEditor }) => {
      setActiveEditor(currentEditor, section.id);
    },
    onSelectionUpdate: ({ editor: currentEditor }) => {
      if (currentEditor.isFocused) {
        setActiveEditor(currentEditor, section.id);
      }
      notifySelectionUpdate();
    },
    onUpdate: ({ editor: currentEditor }) => {
      updateSectionContent(section.id, currentEditor.getHTML());
      notifySelectionUpdate();
    },
  });

  useEffect(() => {
    if (editor && section.content !== editor.getHTML()) {
      editor.commands.setContent(section.content, { emitUpdate: false });
    }
  }, [section.content, editor]);

  useEffect(() => {
    if (editor) {
      registerEditor(section.id, editor);
      return () => {
        unregisterEditor(section.id);
      };
    }
  }, [editor, section.id, registerEditor, unregisterEditor]);

  const surface = section.surface ?? "none";
  const fullBleed = Boolean(section.fullBleed);

  const attachRef = useCallback(
    (node: HTMLDivElement | null) => {
      containerRef.current = node;
      setNodeRef(node);
    },
    [setNodeRef],
  );

  // 检测模块顶部距 A4 纸上边缘的实际留白；不足工具栏高度时自动内嵌停靠，避免被 overflow: clip 裁切
  const syncToolbarPlacement = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const sheet = el.closest(".cv-page-a4");
    if (!sheet) return;
    const topSpace =
      (el.getBoundingClientRect().top - sheet.getBoundingClientRect().top) /
      previewScale;
    setDockToolbarInside(topSpace < 42);
  }, [previewScale]);

  useLayoutEffect(() => {
    void pagePadding;
    void sectionGap;
    void fullBleed;
    void isActive;
    syncToolbarPlacement();
  }, [pagePadding, sectionGap, fullBleed, isActive, syncToolbarPlacement]);

  const useInsideToolbar = fullBleed || dockToolbarInside;

  const cycleSurface = () => {
    const order = ["none", "tint", "solid"] as const;
    const next = order[(order.indexOf(surface) + 1) % order.length];
    setSectionSurface(section.id, next);
  };

  const surfaceTitle =
    surface === "none"
      ? "模块背景：无（点击切换浅色底）"
      : surface === "tint"
        ? "模块背景：浅主题底（点击切换深色底）"
        : "模块背景：深主题底反白（点击恢复透明）";

  return (
    <div
      ref={attachRef}
      style={style}
      data-section-id={section.id}
      data-surface={surface}
      data-full-bleed={fullBleed ? "true" : undefined}
      onPointerEnter={syncToolbarPlacement}
      onPointerDown={() => {
        syncToolbarPlacement();
        if (editor) {
          setActiveEditor(editor, section.id);
        }
      }}
      className={`cv-section-container cv-section-surface relative group rounded transition-[box-shadow,background-color] duration-150 ${
        isActive
          ? "ring-1 ring-blue-500/40"
          : "hover:ring-1 hover:ring-slate-300/60"
      }`}
    >
      {/* 悬停与激活把手控制栏 (外观/通栏/拖拽/删除，打印时隐藏) */}
      <div
        className={`no-print absolute ${
          useInsideToolbar ? "top-1.5 right-1.5" : "-top-9 right-1"
        } z-30 ${
          isActive ? "flex" : "hidden group-hover:flex"
        } items-center gap-0.5 p-1 bg-slate-900/95 backdrop-blur-md text-white rounded-lg shadow-xl border border-slate-700/60 animate-in fade-in zoom-in-95 duration-100`}
      >
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          onClick={cycleSurface}
          className={`h-7 w-7 p-0 rounded transition-colors cursor-pointer ${
            surface !== "none"
              ? "bg-white/20 text-white hover:bg-white/30"
              : "text-slate-300 hover:bg-slate-700/80 hover:text-white"
          }`}
          title={surfaceTitle}
        >
          <PaintBucket className="size-3.5" />
        </Button>

        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          disabled={surface === "none"}
          onClick={() => setSectionFullBleed(section.id, !fullBleed)}
          className={`h-7 w-7 p-0 rounded transition-colors ${
            surface === "none"
              ? "text-slate-500 opacity-40 cursor-not-allowed hover:bg-transparent hover:text-slate-500"
              : fullBleed
                ? "bg-white/20 text-white hover:bg-white/30 cursor-pointer"
                : "text-slate-300 hover:bg-slate-700/80 hover:text-white cursor-pointer"
          }`}
          title={
            surface === "none"
              ? "需先设置模块背景后才可通栏贴边"
              : fullBleed
                ? "取消通栏贴边"
                : "设为通栏贴边（贴满纸张边缘）"
          }
        >
          <Maximize2 className="size-3.5" />
        </Button>

        <Button
          ref={setActivatorNodeRef}
          type="button"
          variant="ghost"
          size="icon-xs"
          {...attributes}
          {...listeners}
          className="h-7 w-7 p-0 hover:bg-slate-700/80 rounded cursor-grab active:cursor-grabbing touch-none text-slate-300 hover:text-white transition-colors"
          title="按住拖拽调整模块顺序或跨栏移动"
        >
          <GripVertical className="size-3.5" />
        </Button>

        {canDeleteSection && (
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={() => {
              void (async () => {
                const ok = await confirmDialog({
                  title: "删除模块",
                  description: "确定要删除当前模块吗？",
                  confirmLabel: "删除",
                  destructive: true,
                });
                if (ok) removeSection(section.id);
              })();
            }}
            className="h-7 w-7 p-0 hover:bg-rose-600/80 text-rose-300 hover:text-white rounded transition-colors"
            title="删除此模块"
          >
            <Trash2 className="size-3.5" />
          </Button>
        )}
      </div>

      {editor && <CanvasBubbleMenu editor={editor} />}
      <EditorContent editor={editor} />
    </div>
  );
};
