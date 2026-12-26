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
  Globe,
  Grid2x2,
  Heading1,
  Heading2,
  Heading3,
  Highlighter,
  Images,
  Italic,
  Minus,
  Plus,
  Trash2,
  Underline,
} from "lucide-react";
import dynamic from "next/dynamic";
import type React from "react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import type { CellVerticalAlign } from "@/components/editor/extensions/cell-vertical-align";
import type { ResumeIconVariant } from "@/components/editor/extensions/resume-icon";
import type { BlockTextAlign } from "@/components/editor/extensions/text-align";
import { ColorPickerPalette } from "@/components/panel/color-picker-palette";
import { ImageLibraryDialog } from "@/components/panel/image-library-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Separator } from "@/components/ui/separator";
import { Slider } from "@/components/ui/slider";
import { insertAndSelectAtomNode } from "@/lib/client/editor-insert";
import { fileNameFromImageUrl, isRemoteImageUrl } from "@/lib/shared/image-url";
import type { SvgElementSpec } from "@/lib/shared/resume-icons";
import { useResumeStore } from "@/store/resume";
import type { SectionSurface } from "@/types/resume";

const IconLibraryDialog = dynamic(
  () =>
    import("@/components/panel/icon-library-dialog").then(
      (mod) => mod.IconLibraryDialog,
    ),
  { ssr: false },
);

const HEADING_OPTIONS = [
  { value: "p", label: "正文", title: "恢复普通正文段落" },
  { value: "h1", label: "H1", icon: Heading1, title: "一级标题" },
  { value: "h2", label: "H2", icon: Heading2, title: "二级标题" },
  { value: "h3", label: "H3", icon: Heading3, title: "三级标题" },
];

const ALIGN_OPTIONS: Array<{
  value: BlockTextAlign;
  label: string;
  icon: typeof AlignLeft;
}> = [
  { value: "left", label: "居左", icon: AlignLeft },
  { value: "center", label: "居中", icon: AlignCenter },
  { value: "right", label: "居右", icon: AlignRight },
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

/**
 * 文本选区 / 段落检查器
 * - 选中文字（hasRangeSelection = true）时，字号、颜色与行内样式严格仅作用于选中部分
 * - 仅光标停留在段落中时，提供层级、对齐、模块底色/通栏配置，并提示拖选文字可局部调样式
 */
export const TextSelectionInspector: React.FC<{
  editor: Editor;
  hasRangeSelection: boolean;
}> = ({ editor, hasRangeSelection }) => {
  const activeSectionId = useResumeStore((state) => state.activeSectionId);
  const activeSection = useResumeStore((state) => {
    for (const page of state.resume.pages) {
      const found = page.sections.find((s) => s.id === state.activeSectionId);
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

  const textStyleAttrs = editor.getAttributes("textStyle") || {};
  const currentColor = (textStyleAttrs.color as string) || "";
  const currentFontSize = (textStyleAttrs.fontSize as string) || "";
  const align = getBlockAlign(editor);
  const verticalAlign = getCellVerticalAlign(editor);

  // 严格仅对选中文本应用样式，绝不自动扩展至整段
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
          {/* 行内快速样式（仅作用于选中文本） */}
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

          {/* 选中文字颜色 */}
          <ColorPickerPalette
            label="文字颜色"
            value={currentColor}
            onChange={applyColor}
            onReset={currentColor ? removeColor : undefined}
            defaultLabel="默认"
          />

          {/* 选中文字字号 */}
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
                itemClassName="px-1.5 font-mono"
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

      {/* 文本层级 */}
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

      {/* 对齐 */}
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

      {/* 光标停在段落中时，额外提供模块外观快捷配置 */}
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

            <div className="space-y-1">
              <span className="text-[11px] font-medium text-slate-600">
                边缘模式
              </span>
              <SegmentedControl
                columns={2}
                size="xs"
                value={activeSection.fullBleed ? "bleed" : "normal"}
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

const IMAGE_WIDTH_PRESETS = [
  { label: "自动", value: "auto" },
  { label: "64", value: "64" },
  { label: "88", value: "88" },
  { label: "110", value: "110" },
  { label: "140", value: "140" },
];

export const ImageSelectionInspector: React.FC<{
  editor: Editor;
}> = ({ editor }) => {
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkDraft, setLinkDraft] = useState("");
  const targetRef = useRef<{
    pos: number;
    nodeName: "image" | "inlineImage";
  } | null>(null);

  const isInline = editor.isActive("inlineImage") && !editor.isActive("image");
  const nodeName: "image" | "inlineImage" = isInline ? "inlineImage" : "image";
  const attrs = editor.getAttributes(nodeName);

  const rawWidth = attrs.width;
  const parsedWidth =
    typeof rawWidth === "number"
      ? rawWidth
      : typeof rawWidth === "string"
        ? Number.parseInt(rawWidth, 10)
        : Number.NaN;
  const hasExplicitWidth = Number.isFinite(parsedWidth) && parsedWidth > 0;
  const sliderWidth = hasExplicitWidth
    ? Math.max(32, Math.min(360, parsedWidth))
    : 100;

  const alignment: BlockTextAlign =
    attrs.alignment === "left" || attrs.alignment === "right"
      ? attrs.alignment
      : "center";
  const isBlur = Boolean(attrs.blur);

  const captureTarget = () => {
    targetRef.current = {
      pos: editor.state.selection.from,
      nodeName,
    };
  };

  const replaceImageSource = (next: {
    src: string;
    alt: string;
    stored: boolean;
  }) => {
    if (editor.isDestroyed) return;
    if (editor.isActive(nodeName)) {
      editor.commands.updateAttributes(nodeName, next);
      return;
    }
    const target = targetRef.current;
    if (!target) return;
    const node = editor.state.doc.nodeAt(target.pos);
    if (!node || node.type.name !== target.nodeName) return;
    const tr = editor.state.tr.setNodeMarkup(target.pos, undefined, {
      ...node.attrs,
      ...next,
    });
    editor.view.dispatch(tr);
  };

  const handleConfirmLink = () => {
    const src = linkDraft.trim();
    if (!isRemoteImageUrl(src)) {
      toast.error("请输入 http 或 https 图片地址");
      return;
    }
    replaceImageSource({
      src,
      alt: fileNameFromImageUrl(src),
      stored: false,
    });
    setLinkDraft("");
    setLinkOpen(false);
  };

  const updateWidth = (next: number | null) => {
    editor.commands.updateAttributes(nodeName, { width: next });
  };

  const updateAlignment = (next: BlockTextAlign) => {
    if (isInline) return;
    editor.commands.updateAttributes("image", { alignment: next });
  };

  const updateBlur = (next: boolean) => {
    editor.commands.updateAttributes(nodeName, { blur: next });
  };

  const handleDelete = () => {
    editor.chain().focus().deleteSelection().run();
  };

  return (
    <>
      <div data-testid="image-inspector" className="space-y-3">
        <div className="space-y-1.5">
          <span className="text-[11px] font-medium text-slate-600">
            替换图片
          </span>
          <div className="grid grid-cols-2 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-2xs">
            <button
              type="button"
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => {
                captureTarget();
                setLibraryOpen(true);
              }}
              className="flex h-7 cursor-pointer items-center justify-center gap-1 border-r border-slate-200 text-[11px] font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900"
            >
              <Images className="size-3 text-slate-500" />
              <span>图片库</span>
            </button>
            <button
              type="button"
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => {
                captureTarget();
                const currentSrc =
                  typeof attrs.src === "string" && isRemoteImageUrl(attrs.src)
                    ? attrs.src
                    : "";
                setLinkDraft(currentSrc);
                setLinkOpen(true);
              }}
              className="flex h-7 cursor-pointer items-center justify-center gap-1 text-[11px] font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900"
            >
              <Globe className="size-3 text-slate-500" />
              <span>网络图片</span>
            </button>
          </div>
        </div>

        <Separator className="bg-slate-100" />

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-medium text-slate-600">图片宽度</span>
            <span className="font-mono text-slate-400 text-[10px]">
              {hasExplicitWidth ? `${parsedWidth} px` : "自适应"}
            </span>
          </div>

          <Slider
            min={32}
            max={360}
            step={2}
            value={sliderWidth}
            onValueChange={(val) => {
              const num = Math.round(Array.isArray(val) ? val[0] : val);
              updateWidth(num);
            }}
          />

          <SegmentedControl
            size="xs"
            itemClassName="px-1.5 font-mono"
            value={
              !hasExplicitWidth
                ? "auto"
                : IMAGE_WIDTH_PRESETS.some(
                      (preset) => preset.value === String(parsedWidth),
                    )
                  ? String(parsedWidth)
                  : null
            }
            options={IMAGE_WIDTH_PRESETS}
            onValueChange={(next) =>
              updateWidth(next === "auto" ? null : Number(next))
            }
          />
        </div>

        {!isInline ? (
          <div className="space-y-1.5">
            <span className="text-[11px] font-medium text-slate-600">
              图片对齐
            </span>
            <SegmentedControl
              columns={3}
              size="xs"
              value={alignment}
              options={ALIGN_OPTIONS}
              onValueChange={updateAlignment}
            />
          </div>
        ) : null}

        <div className="space-y-1.5">
          <span className="text-[11px] font-medium text-slate-600">
            隐私脱敏
          </span>
          <SegmentedControl
            columns={2}
            size="xs"
            value={isBlur ? "blur" : "normal"}
            options={[
              { value: "normal", label: "正常显示" },
              { value: "blur", label: "脱敏模糊" },
            ]}
            onValueChange={(next) => updateBlur(next === "blur")}
          />
        </div>

        <Button
          type="button"
          variant="outline"
          onPointerDown={(e) => e.preventDefault()}
          onClick={handleDelete}
          className="w-full h-7 text-[11px] font-medium text-red-600 bg-red-50/50 hover:bg-red-100 border-red-200 rounded-lg cursor-pointer gap-1"
        >
          <Trash2 className="size-3" />
          <span>删除图片</span>
        </Button>
      </div>

      <ImageLibraryDialog
        open={libraryOpen}
        onOpenChange={setLibraryOpen}
        title="从图片库替换图片"
        onSelect={(picked) => {
          replaceImageSource({
            src: picked.src,
            alt: picked.name,
            stored: picked.stored,
          });
        }}
      />

      <Dialog
        open={linkOpen}
        onOpenChange={(open) => {
          setLinkOpen(open);
          if (!open) setLinkDraft("");
        }}
      >
        <DialogContent className="gap-4 p-5 sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-sm font-semibold text-slate-800">
              替换为网络图片
            </DialogTitle>
          </DialogHeader>
          <input
            value={linkDraft}
            onChange={(event) => setLinkDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") handleConfirmLink();
            }}
            placeholder="https://example.com/photo.png"
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
          />
          <Button type="button" onClick={handleConfirmLink}>
            确认替换
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
};

const DIVIDER_HEIGHT_PRESETS = [1, 2, 3, 4];

export const DividerSelectionInspector: React.FC<{
  editor: Editor;
}> = ({ editor }) => {
  const attrs = editor.getAttributes("horizontalRule");
  const height = Number(attrs.height) || 1;
  const color = typeof attrs.color === "string" ? attrs.color : "#e2e8f0";

  const updateHeight = (nextHeight: number) => {
    const clamped = Math.max(1, Math.min(8, nextHeight));
    editor.commands.updateAttributes("horizontalRule", {
      height: clamped,
      color,
    });
  };

  const updateColor = (nextColor: string) => {
    editor.commands.updateAttributes("horizontalRule", {
      height,
      color: nextColor,
    });
  };

  const handleInsertBelow = () => {
    insertAndSelectAtomNode(editor, {
      type: "horizontalRule",
      attrs: { height, color },
    });
  };

  const handleDelete = () => {
    editor.chain().focus().deleteSelection().run();
  };

  return (
    <div data-testid="divider-inspector" className="space-y-3">
      {/* 实时预览 */}
      <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2.5">
        <div
          style={{ borderTop: `${height}px solid ${color}` }}
          className="w-full transition-all duration-150"
        />
      </div>

      {/* 粗细 */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-medium text-slate-600">分割线粗细</span>
          <span className="font-mono text-slate-400 text-[10px]">
            {height} px
          </span>
        </div>

        <div className="flex items-center gap-1">
          <SegmentedControl
            columns={4}
            size="xs"
            className="min-w-0 flex-1"
            itemClassName="font-mono px-1"
            value={
              DIVIDER_HEIGHT_PRESETS.includes(height) ? String(height) : null
            }
            options={DIVIDER_HEIGHT_PRESETS.map((preset) => ({
              value: String(preset),
              label: `${preset}px`,
            }))}
            onValueChange={(next) => updateHeight(Number(next))}
          />

          <div className="flex items-center gap-0.5">
            <Button
              type="button"
              variant="outline"
              size="icon-xs"
              disabled={height <= 1}
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => updateHeight(height - 1)}
              className="size-6 rounded text-slate-500 hover:text-slate-900 disabled:opacity-30 cursor-pointer"
              title="高度 -1px"
            >
              <Minus className="size-2.5" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon-xs"
              disabled={height >= 8}
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => updateHeight(height + 1)}
              className="size-6 rounded text-slate-500 hover:text-slate-900 disabled:opacity-30 cursor-pointer"
              title="高度 +1px"
            >
              <Plus className="size-2.5" />
            </Button>
          </div>
        </div>
      </div>

      {/* 颜色 */}
      <ColorPickerPalette
        label="线条颜色"
        value={color}
        onChange={updateColor}
        onReset={() => updateColor("#e2e8f0")}
        defaultLabel="浅灰"
      />

      <div className="flex items-center gap-1.5 pt-0.5">
        <Button
          type="button"
          variant="outline"
          onPointerDown={(e) => e.preventDefault()}
          onClick={handleInsertBelow}
          className="h-7 flex-1 gap-1 rounded-lg border-slate-200 bg-white text-[11px] font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
        >
          <Plus className="size-3" />
          <span>插入新线</span>
        </Button>
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          onPointerDown={(e) => e.preventDefault()}
          onClick={handleDelete}
          title="删除分割线"
          className="h-7 w-7 rounded-lg border-red-200 bg-red-50/50 text-red-600 hover:bg-red-100 cursor-pointer"
        >
          <Trash2 className="size-3.5" />
        </Button>
      </div>
    </div>
  );
};

export const SkillBarSelectionInspector: React.FC<{
  editor: Editor;
}> = ({ editor }) => {
  const attrs = editor.getAttributes("skillBar");
  const attrLabel = typeof attrs.label === "string" ? attrs.label : "";
  const attrLevel = typeof attrs.level === "number" ? attrs.level : 80;
  const attrColor = typeof attrs.color === "string" ? attrs.color : "";

  const [labelDraft, setLabelDraft] = useState(attrLabel);

  useEffect(() => {
    setLabelDraft(attrLabel);
  }, [attrLabel]);

  const sync = (next: { label?: string; level?: number; color?: string }) => {
    editor.commands.updateAttributes("skillBar", {
      label: next.label ?? labelDraft,
      level: next.level ?? attrLevel,
      color: next.color ?? attrColor,
    });
  };

  const handleInsertBelow = () => {
    insertAndSelectAtomNode(editor, {
      type: "skillBar",
      attrs: {
        label: labelDraft.trim() || "专业技能",
        level: attrLevel,
        color: attrColor,
      },
    });
  };

  const handleDelete = () => {
    editor.chain().focus().deleteSelection().run();
  };

  return (
    <div data-testid="skill-bar-inspector" className="space-y-3">
      <div className="space-y-1">
        <span className="text-[11px] font-medium text-slate-600">技能名称</span>
        <Input
          value={labelDraft}
          maxLength={24}
          placeholder="例如：TypeScript"
          className="h-7 bg-white text-xs"
          onChange={(event) => {
            const next = event.target.value;
            setLabelDraft(next);
            sync({ label: next });
          }}
        />
      </div>

      <div className="space-y-1">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-medium text-slate-600">熟练度</span>
          <span className="font-mono text-[10px] text-slate-500">
            {attrLevel}%
          </span>
        </div>
        <Slider
          min={10}
          max={100}
          step={5}
          value={attrLevel}
          onValueChange={(val) => {
            const num = Math.round(Array.isArray(val) ? val[0] : val);
            sync({ level: num });
          }}
        />
      </div>

      <ColorPickerPalette
        label="进度条颜色"
        value={attrColor}
        onChange={(nextColor) => sync({ color: nextColor })}
        onReset={() => sync({ color: "" })}
        defaultLabel="跟随主题色"
      />

      <div className="flex items-center gap-1.5 pt-0.5">
        <Button
          type="button"
          variant="outline"
          onPointerDown={(e) => e.preventDefault()}
          onClick={handleInsertBelow}
          className="h-7 flex-1 gap-1 rounded-lg border-slate-200 bg-white text-[11px] font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
        >
          <Plus className="size-3" />
          <span>再插一条</span>
        </Button>
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          onPointerDown={(e) => e.preventDefault()}
          onClick={handleDelete}
          title="删除技能条"
          className="h-7 w-7 rounded-lg border-red-200 bg-red-50/50 text-red-600 hover:bg-red-100 cursor-pointer"
        >
          <Trash2 className="size-3.5" />
        </Button>
      </div>
    </div>
  );
};

const ICON_SIZE_PRESETS = [12, 14, 16, 18];

export const IconSelectionInspector: React.FC<{
  editor: Editor;
}> = ({ editor }) => {
  const [libraryOpen, setLibraryOpen] = useState(false);

  const attrs = editor.getAttributes("resumeIcon");
  const name = typeof attrs.name === "string" ? attrs.name : "briefcase";
  const size = typeof attrs.size === "number" ? attrs.size : 14;
  const color = typeof attrs.color === "string" ? attrs.color : "";
  const variant: ResumeIconVariant =
    attrs.variant === "circle" ? "circle" : "plain";

  const sync = (next: {
    name?: string;
    elements?: SvgElementSpec[];
    size?: number;
    color?: string;
    variant?: ResumeIconVariant;
  }) => {
    editor.commands.updateAttributes("resumeIcon", {
      ...(next.name !== undefined ? { name: next.name } : {}),
      ...(next.elements !== undefined ? { elements: next.elements } : {}),
      size: next.size ?? size,
      color: next.color ?? color,
      variant: next.variant ?? variant,
    });
  };

  const handleDelete = () => {
    editor.chain().focus().deleteSelection().run();
  };

  return (
    <>
      <div data-testid="icon-inspector" className="space-y-3">
        <button
          type="button"
          onPointerDown={(e) => e.preventDefault()}
          onClick={() => setLibraryOpen(true)}
          className="flex h-7 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white text-[11px] font-medium text-slate-700 shadow-2xs transition-colors hover:bg-slate-50 hover:text-slate-900"
        >
          <Grid2x2 className="size-3.5 text-slate-500" />
          <span className="truncate">更换图标 ({name})</span>
        </button>

        <div className="space-y-1">
          <span className="text-[11px] font-medium text-slate-600">
            外观形态
          </span>
          <SegmentedControl
            columns={2}
            size="xs"
            value={variant}
            options={[
              { value: "plain", label: "纯图标" },
              { value: "circle", label: "圆形徽标" },
            ]}
            onValueChange={(next) =>
              sync({ variant: next as ResumeIconVariant })
            }
          />
        </div>

        <div className="space-y-1">
          <span className="text-[11px] font-medium text-slate-600">
            图标大小
          </span>
          <SegmentedControl
            columns={4}
            size="xs"
            itemClassName="font-mono px-1"
            value={ICON_SIZE_PRESETS.includes(size) ? String(size) : null}
            options={ICON_SIZE_PRESETS.map((preset) => ({
              value: String(preset),
              label: `${preset}px`,
            }))}
            onValueChange={(next) => sync({ size: Number(next) })}
          />
        </div>

        <ColorPickerPalette
          label="图标颜色"
          value={color}
          onChange={(nextColor) => sync({ color: nextColor })}
          onReset={() => sync({ color: "" })}
          defaultLabel="跟随上下文"
        />

        <Button
          type="button"
          variant="outline"
          onPointerDown={(e) => e.preventDefault()}
          onClick={handleDelete}
          className="w-full h-7 text-[11px] font-medium text-red-600 bg-red-50/50 hover:bg-red-100 border-red-200 rounded-lg cursor-pointer gap-1"
        >
          <Trash2 className="size-3" />
          <span>删除图标</span>
        </Button>
      </div>

      {libraryOpen ? (
        <IconLibraryDialog
          open={libraryOpen}
          onOpenChange={setLibraryOpen}
          selectedName={name}
          variant={variant}
          size={size}
          onVariantChange={(next) => sync({ variant: next })}
          onSizeChange={(next) => sync({ size: next })}
          onSelect={(icon) =>
            sync({ name: icon.name, elements: icon.elements })
          }
        />
      ) : null}
    </>
  );
};
