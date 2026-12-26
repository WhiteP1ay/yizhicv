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
import { useEffect } from "react";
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
import { Button } from "@/components/ui/button";
import {
  IMAGE_TRAY_DRAG_TYPE,
  readImageTrayDrag,
} from "@/lib/client/image-tray-drag";
import { useActiveEditorStore } from "@/store/active-editor";
import { confirmDialog } from "@/store/confirm-dialog";
import { useResumeStore } from "@/store/resume";
import type { ResumeSection } from "@/types/resume";

interface EditableSectionProps {
  section: ResumeSection;
}

export const EditableSection: React.FC<EditableSectionProps> = ({
  section,
}) => {
  const {
    updateSectionContent,
    setSectionSurface,
    setSectionFullBleed,
    removeSection,
    setActiveSectionId,
    activeSectionId,
    resume,
  } = useResumeStore();
  const {
    setActiveEditor,
    notifySelectionUpdate,
    registerEditor,
    unregisterEditor,
  } = useActiveEditorStore();

  // dnd-kit 拖拽排序集成
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: section.id });

  const previewScale = resume.settings.previewScale || 1;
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
        horizontalRule: false, // 禁用默认 hr，使用支持高度与颜色的 CustomDivider
        link: false, // 纸质简历排版不需要超链接扩展，消除重名警告与非预期样式
        trailingNode: false, // 禁用强制末尾追加空白段落，防止列表后产生无法删除的空白行
      }),
      CustomDivider,
      SkillBar,
      ResumeIcon,
      StyledBox,
      StyledSpan,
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
    onFocus: () => {
      setActiveSectionId(section.id);
      setActiveEditor(editor, section.id);
    },
    onSelectionUpdate: ({ editor: currentEditor }) => {
      if (currentEditor.isFocused) {
        setActiveSectionId(section.id);
        setActiveEditor(currentEditor, section.id);
      }
      notifySelectionUpdate();
    },
    onUpdate: ({ editor }) => {
      updateSectionContent(section.id, editor.getHTML());
    },
  });

  // 外部 content 变化时同步内容
  useEffect(() => {
    if (editor && section.content !== editor.getHTML()) {
      editor.commands.setContent(section.content, { emitUpdate: false });
    }
  }, [section.content, editor]);

  // 注册全局编辑器映射，便于面板跨模块触发插入
  useEffect(() => {
    if (editor) {
      registerEditor(section.id, editor);
      return () => {
        unregisterEditor(section.id);
      };
    }
  }, [editor, section.id, registerEditor, unregisterEditor]);

  // 当当前模块被置为活跃模块时，更新全局 activeEditor
  useEffect(() => {
    if (editor && activeSectionId === section.id) {
      setActiveEditor(editor, section.id);
    }
  }, [activeSectionId, editor, section.id, setActiveEditor]);

  // 激活态：当前模块被置为活跃模块
  const isActive = activeSectionId === section.id;

  const surface = section.surface ?? "none";
  const fullBleed = Boolean(section.fullBleed);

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
      ref={setNodeRef}
      style={style}
      data-section-id={section.id}
      data-surface={surface}
      data-full-bleed={fullBleed ? "true" : undefined}
      onPointerDown={() => {
        if (activeSectionId !== section.id) {
          setActiveSectionId(section.id);
        }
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
          fullBleed ? "top-2 right-2" : "-top-9 right-1"
        } z-30 ${
          isActive ? "flex" : "hidden group-hover:flex"
        } items-center gap-0.5 p-1 bg-slate-900/95 backdrop-blur-md text-white rounded-lg shadow-xl border border-slate-700/60 animate-in fade-in zoom-in-95 duration-100`}
      >
        {/* 模块背景循环切换：无 / 浅主题底 / 深主题底反白 */}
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

        {/* 通栏贴边开关（跨越页面外边距，适合顶部个人通栏头） */}
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          onClick={() => setSectionFullBleed(section.id, !fullBleed)}
          className={`h-7 w-7 p-0 rounded transition-colors cursor-pointer ${
            fullBleed
              ? "bg-white/20 text-white hover:bg-white/30"
              : "text-slate-300 hover:bg-slate-700/80 hover:text-white"
          }`}
          title={fullBleed ? "取消通栏贴边" : "设为通栏贴边（贴满纸张边缘）"}
        >
          <Maximize2 className="size-3.5" />
        </Button>

        {/* 拖拽把手 */}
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

        {/* 删除模块 */}
        {resume.pages.reduce((sum, p) => sum + p.sections.length, 0) > 1 && (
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

      {/* 选中文本时的悬浮气泡菜单 */}
      {editor && <CanvasBubbleMenu editor={editor} />}

      {/* Tiptap 渲染的正文编辑器 */}
      <EditorContent editor={editor} />
    </div>
  );
};
