"use client";

import type { Editor } from "@tiptap/react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  AlignVerticalJustifyStart,
  Bold,
  EyeOff,
  Grid2x2,
  Highlighter,
  Italic,
  Minus,
  Plus,
  Trash2,
  Underline,
} from "lucide-react";
import dynamic from "next/dynamic";
import type React from "react";
import { useState } from "react";
import type { CellVerticalAlign } from "@/components/editor/extensions/cell-vertical-align";
import type { ResumeIconVariant } from "@/components/editor/extensions/resume-icon";
import type { BlockTextAlign } from "@/components/editor/extensions/text-align";
import { ColorPickerPalette } from "@/components/panel/color-picker-palette";
import { TimelineSettingsBlock } from "@/components/panel/context/inspectors/timeline-inspector";
import { Button } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Separator } from "@/components/ui/separator";
import type { SvgElementSpec } from "@/lib/shared/resume-icons";
import { useActiveEditorStore } from "@/store/active-editor";
import { useResumeStore } from "@/store/resume";
import type { SectionSurface } from "@/types/resume";

const IconLibraryDialog = dynamic(
  () =>
    import("@/components/panel/icon-library-dialog").then(
      (mod) => mod.IconLibraryDialog,
    ),
  { ssr: false },
);

export const ALIGN_OPTIONS: Array<{
  value: BlockTextAlign;
  label: string;
  icon: typeof AlignLeft;
}> = [
  { value: "left", label: "居左", icon: AlignLeft },
  { value: "center", label: "居中", icon: AlignCenter },
  { value: "right", label: "居右", icon: AlignRight },
];

const HEADING_OPTIONS = [
  { value: "p", label: "正文", title: "恢复普通正文段落" },
  { value: "h1", label: "H1", title: "一级标题" },
  { value: "h2", label: "H2", title: "二级标题" },
  { value: "h3", label: "H3", title: "三级标题" },
];

const VERTICAL_OPTIONS: Array<{
  value: CellVerticalAlign;
  label: string;
  icon: typeof AlignVerticalJustifyStart;
}> = [
  { value: "top", label: "上", icon: AlignVerticalJustifyStart },
  { value: "middle", label: "中", icon: AlignVerticalJustifyCenter },
  { value: "bottom", label: "下", icon: AlignVerticalJustifyEnd },
];

const FONT_SIZE_PRESETS = [
  { label: "默认", value: "default" },
  { label: "12", value: "12px" },
  { label: "14", value: "14px" },
  { label: "16", value: "16px" },
  { label: "18", value: "18px" },
  { label: "22", value: "22px" },
];

function getBlockAlign(editor: Editor): BlockTextAlign {
  const raw = editor.isActive("heading")
    ? editor.getAttributes("heading").textAlign
    : editor.getAttributes("paragraph").textAlign;
  if (raw === "center" || raw === "right") return raw;
  return "left";
}

function getCellVerticalAlign(editor: Editor): CellVerticalAlign | null {
  if (!editor.isActive("tableCell")) return null;
  const raw = editor.getAttributes("tableCell").verticalAlign;
  if (raw === "middle" || raw === "bottom") return raw;
  return "top";
}

export const TextSelectionInspector: React.FC<{
  editor: Editor;
  hasRangeSelection: boolean;
}> = ({ editor, hasRangeSelection }) => {
  const activeSectionId = useActiveEditorStore(
    (state) => state.activeSectionId,
  );
  const activeSection = useResumeStore((state) => {
    if (!activeSectionId) return undefined;
    for (const page of state.resume.pages) {
      const found = page.sections.find((s) => s.id === activeSectionId);
      if (found) return found;
    }
    return undefined;
  });
  const setSectionSurface = useResumeStore((state) => state.setSectionSurface);
  const setSectionFullBleed = useResumeStore(
    (state) => state.setSectionFullBleed,
  );

  const isH1 = editor.isActive("heading", { level: 1 });
  const isH2 = editor.isActive("heading", { level: 2 });
  const isH3 = editor.isActive("heading", { level: 3 });
  const [iconPickerOpen, setIconPickerOpen] = useState(false);
  const [headingIconVariant, setHeadingIconVariant] =
    useState<ResumeIconVariant>("circle");
  const [headingIconSize, setHeadingIconSize] = useState(14);

  const headingFirstIcon = (() => {
    if (!isH2) return null;
    const { $from } = editor.state.selection;
    for (let depth = $from.depth; depth >= 0; depth -= 1) {
      const node = $from.node(depth);
      if (node.type.name === "heading" && node.attrs.level === 2) {
        const firstChild = node.firstChild;
        const startPos = $from.start(depth);
        if (firstChild?.type.name === "resumeIcon") {
          return {
            pos: startPos,
            size: firstChild.nodeSize,
            name: String(firstChild.attrs.name || "sparkles"),
            variant:
              firstChild.attrs.variant === "plain"
                ? ("plain" as const)
                : ("circle" as const),
            iconSize:
              typeof firstChild.attrs.size === "number"
                ? firstChild.attrs.size
                : 14,
          };
        }
        return {
          pos: startPos,
          size: 0,
          name: null,
          variant: headingIconVariant,
          iconSize: headingIconSize,
        };
      }
    }
    return null;
  })();

  const handlePickHeadingIcon = (picked: {
    name: string;
    elements: SvgElementSpec[];
  }) => {
    if (editor.isDestroyed || !headingFirstIcon) return;
    const iconNode = editor.schema.nodes.resumeIcon?.create({
      name: picked.name,
      elements: picked.elements,
      size: headingIconSize,
      color: "",
      variant: headingIconVariant,
    });
    if (!iconNode) return;
    const tr =
      headingFirstIcon.size > 0
        ? editor.state.tr.replaceWith(
            headingFirstIcon.pos,
            headingFirstIcon.pos + headingFirstIcon.size,
            iconNode,
          )
        : editor.state.tr.insert(headingFirstIcon.pos, iconNode);
    editor.view.dispatch(tr);
  };

  const handleRemoveHeadingIcon = () => {
    if (editor.isDestroyed || !headingFirstIcon || headingFirstIcon.size <= 0) {
      return;
    }
    const tr = editor.state.tr.delete(
      headingFirstIcon.pos,
      headingFirstIcon.pos + headingFirstIcon.size,
    );
    editor.view.dispatch(tr);
  };

  const textStyleAttrs = editor.getAttributes("textStyle") || {};
  const currentColor = (textStyleAttrs.color as string) || "";
  const currentFontSize = (textStyleAttrs.fontSize as string) || "";
  const align = getBlockAlign(editor);
  const verticalAlign = getCellVerticalAlign(editor);

  const applyColor = (color: string) => {
    editor.chain().focus().setColor(color).run();
  };

  const removeColor = () => {
    editor.chain().focus().unsetColor().run();
  };

  const applyFontSize = (fontSize: string) => {
    if (!fontSize) {
      editor.chain().focus().unsetFontSize().run();
    } else {
      editor.chain().focus().setFontSize(fontSize).run();
    }
  };

  const stepFontSize = (delta: number) => {
    const parsed = Number.parseInt(currentFontSize, 10);
    const base = Number.isNaN(parsed) ? 14 : parsed;
    const next = Math.max(10, Math.min(36, base + delta));
    applyFontSize(`${next}px`);
  };

  return (
    <div data-testid="text-inspector" className="space-y-3">
      {hasRangeSelection ? (
        <>
          <div className="space-y-1.5">
            <span className="text-[11px] font-medium text-slate-600">
              选中样式
            </span>
            <div className="grid grid-cols-5 gap-1 rounded-lg border border-slate-200 bg-white p-1 shadow-2xs">
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => editor.chain().focus().toggleBold().run()}
                className={`h-6 w-full rounded cursor-pointer ${
                  editor.isActive("bold")
                    ? "bg-slate-900 text-white hover:bg-slate-800 hover:text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
                title="加粗"
              >
                <Bold className="size-3.5" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => editor.chain().focus().toggleItalic().run()}
                className={`h-6 w-full rounded cursor-pointer ${
                  editor.isActive("italic")
                    ? "bg-slate-900 text-white hover:bg-slate-800 hover:text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
                title="斜体"
              >
                <Italic className="size-3.5" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => editor.chain().focus().toggleUnderline().run()}
                className={`h-6 w-full rounded cursor-pointer ${
                  editor.isActive("underline")
                    ? "bg-slate-900 text-white hover:bg-slate-800 hover:text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
                title="下划线"
              >
                <Underline className="size-3.5" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => editor.chain().focus().toggleHighlight().run()}
                className={`h-6 w-full rounded cursor-pointer ${
                  editor.isActive("highlight")
                    ? "bg-amber-400 text-slate-900 hover:bg-amber-400"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
                title="高亮"
              >
                <Highlighter className="size-3.5" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => editor.chain().focus().toggleMark("blur").run()}
                className={`h-6 w-full rounded cursor-pointer ${
                  editor.isActive("blur")
                    ? "bg-purple-600 text-white hover:bg-purple-600 hover:text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
                title="脱敏"
              >
                <EyeOff className="size-3.5" />
              </Button>
            </div>
          </div>

          <ColorPickerPalette
            label="文字颜色"
            value={currentColor}
            onChange={applyColor}
            onReset={currentColor ? removeColor : undefined}
            defaultLabel="默认"
          />

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-medium text-slate-600">字号大小</span>
              <span className="font-mono text-slate-400 text-[10px]">
                {currentFontSize || "默认"}
              </span>
            </div>

            <div className="flex items-center gap-1">
              <SegmentedControl
                size="xs"
                className="min-w-0 flex-1"
                itemClassName="px-1 font-mono"
                value={
                  FONT_SIZE_PRESETS.some((p) => p.value === currentFontSize)
                    ? currentFontSize
                    : currentFontSize
                      ? null
                      : "default"
                }
                options={FONT_SIZE_PRESETS}
                onValueChange={(next) =>
                  applyFontSize(next === "default" ? "" : next)
                }
              />

              <div className="flex items-center gap-0.5 shrink-0">
                <Button
                  type="button"
                  variant="outline"
                  size="icon-xs"
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => stepFontSize(-1)}
                  className="size-6 rounded text-slate-500 hover:text-slate-900 cursor-pointer"
                  title="字号 -1px"
                >
                  <Minus className="size-2.5" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon-xs"
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => stepFontSize(1)}
                  className="size-6 rounded text-slate-500 hover:text-slate-900 cursor-pointer"
                  title="字号 +1px"
                >
                  <Plus className="size-2.5" />
                </Button>
              </div>
            </div>
          </div>

          <Separator className="bg-slate-100" />
        </>
      ) : null}

      <div className="space-y-1.5">
        <span className="text-[11px] font-medium text-slate-600">文本层级</span>
        <SegmentedControl
          columns={4}
          size="xs"
          itemClassName="px-1"
          value={isH1 ? "h1" : isH2 ? "h2" : isH3 ? "h3" : "p"}
          options={HEADING_OPTIONS}
          onValueChange={(next) => {
            if (next === "p") editor.chain().focus().setParagraph().run();
            else if (next === "h1")
              editor.chain().focus().toggleHeading({ level: 1 }).run();
            else if (next === "h2")
              editor.chain().focus().toggleHeading({ level: 2 }).run();
            else editor.chain().focus().toggleHeading({ level: 3 }).run();
          }}
        />
      </div>

      {isH2 && headingFirstIcon ? (
        <div className="space-y-1.5">
          <span className="text-[11px] font-medium text-slate-600">
            章节图标
          </span>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="xs"
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => {
                setHeadingIconVariant(headingFirstIcon.variant);
                setHeadingIconSize(headingFirstIcon.iconSize);
                setIconPickerOpen(true);
              }}
              className="h-7 flex-1 gap-1.5 text-[11px] font-medium text-slate-700 hover:text-slate-900 cursor-pointer"
            >
              <Grid2x2 className="size-3.5" />
              <span>{headingFirstIcon.name ? "更换图标" : "添加图标"}</span>
            </Button>
            {headingFirstIcon.name ? (
              <Button
                type="button"
                variant="outline"
                size="icon-xs"
                onPointerDown={(e) => e.preventDefault()}
                onClick={handleRemoveHeadingIcon}
                className="size-7 text-slate-400 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                title="移除章节图标"
              >
                <Trash2 className="size-3.5" />
              </Button>
            ) : null}
          </div>
          <IconLibraryDialog
            open={iconPickerOpen}
            onOpenChange={setIconPickerOpen}
            selectedName={headingFirstIcon.name ?? undefined}
            variant={headingIconVariant}
            size={headingIconSize}
            onVariantChange={setHeadingIconVariant}
            onSizeChange={setHeadingIconSize}
            onSelect={handlePickHeadingIcon}
          />
        </div>
      ) : null}

      <div data-testid="align-inspector" className="space-y-1.5">
        <span className="text-[11px] font-medium text-slate-600">对齐方式</span>
        <SegmentedControl
          columns={3}
          size="xs"
          value={align}
          options={ALIGN_OPTIONS}
          onValueChange={(next) =>
            editor.chain().focus().setTextAlign(next).run()
          }
        />
        {verticalAlign ? (
          <SegmentedControl
            columns={3}
            size="xs"
            value={verticalAlign}
            options={VERTICAL_OPTIONS}
            onValueChange={(next) =>
              editor.chain().focus().setCellVerticalAlign(next).run()
            }
          />
        ) : null}
      </div>

      {!hasRangeSelection && editor.isActive("timeline") ? (
        <TimelineSettingsBlock editor={editor} />
      ) : null}

      {!hasRangeSelection && activeSection && activeSectionId ? (
        <>
          <Separator className="bg-slate-100" />
          <div className="space-y-2.5">
            <div className="space-y-1">
              <span className="text-[11px] font-medium text-slate-600">
                模块背景
              </span>
              <SegmentedControl
                columns={3}
                size="xs"
                value={activeSection.surface ?? "none"}
                options={[
                  { value: "none", label: "无" },
                  { value: "tint", label: "浅底" },
                  { value: "solid", label: "深底" },
                ]}
                onValueChange={(next) =>
                  setSectionSurface(activeSectionId, next as SectionSurface)
                }
              />
            </div>

            <div
              className="space-y-1"
              title={
                (activeSection.surface ?? "none") === "none"
                  ? "选择浅底或深底后才可开启通栏贴边"
                  : undefined
              }
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-slate-600">
                  边缘模式
                </span>
                {(activeSection.surface ?? "none") === "none" ? (
                  <span className="text-[10px] text-slate-400">需先选背景</span>
                ) : null}
              </div>
              <SegmentedControl
                columns={2}
                size="xs"
                disabled={(activeSection.surface ?? "none") === "none"}
                value={
                  (activeSection.surface ?? "none") !== "none" &&
                  activeSection.fullBleed
                    ? "bleed"
                    : "normal"
                }
                options={[
                  { value: "normal", label: "标准边距" },
                  { value: "bleed", label: "通栏贴边" },
                ]}
                onValueChange={(next) =>
                  setSectionFullBleed(activeSectionId, next === "bleed")
                }
              />
            </div>
          </div>

          <p className="rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] leading-relaxed text-slate-500">
            拖选任意文字即可单独调整字号、颜色与加粗。
          </p>
        </>
      ) : null}
    </div>
  );
};
