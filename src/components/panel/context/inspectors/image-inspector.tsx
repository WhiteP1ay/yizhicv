"use client";

import { NodeSelection } from "@tiptap/pm/state";
import type { Editor } from "@tiptap/react";
import { Crop, Globe, Images, Trash2 } from "lucide-react";
import type React from "react";
import { useRef, useState } from "react";
import type { BlockTextAlign } from "@/components/editor/extensions/text-align";
import { ALIGN_OPTIONS } from "@/components/panel/context/inspectors/text-inspector";
import { ImageCropDialog } from "@/components/panel/image-crop-dialog";
import { ImageLibraryDialog } from "@/components/panel/image-library-dialog";
import { ImageLinkDialog } from "@/components/panel/image-link-dialog";
import { Button } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Separator } from "@/components/ui/separator";
import { Slider } from "@/components/ui/slider";
import { fileNameFromImageUrl, isRemoteImageUrl } from "@/lib/shared/image-url";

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
  const [cropOpen, setCropOpen] = useState(false);
  const [initialLink, setInitialLink] = useState("");
  const targetRef = useRef<{
    pos: number;
    nodeName: "image" | "inlineImage";
  } | null>(null);

  const selection = editor.state.selection;
  if (
    selection instanceof NodeSelection &&
    (selection.node.type.name === "image" ||
      selection.node.type.name === "inlineImage")
  ) {
    targetRef.current = {
      pos: selection.from,
      nodeName: selection.node.type.name,
    };
  }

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

  const updateImageAttrs = (patch: Record<string, unknown>) => {
    if (editor.isDestroyed) return;
    const currentSel = editor.state.selection;
    let targetPos: number | null = null;
    let targetNodeName: "image" | "inlineImage" = nodeName;

    if (
      currentSel instanceof NodeSelection &&
      (currentSel.node.type.name === "image" ||
        currentSel.node.type.name === "inlineImage")
    ) {
      targetPos = currentSel.from;
      targetNodeName = currentSel.node.type.name;
    } else if (targetRef.current) {
      const candidate = editor.state.doc.nodeAt(targetRef.current.pos);
      if (candidate?.type.name === targetRef.current.nodeName) {
        targetPos = targetRef.current.pos;
        targetNodeName = targetRef.current.nodeName;
      }
    }

    if (targetPos !== null) {
      const node = editor.state.doc.nodeAt(targetPos);
      if (!node || node.type.name !== targetNodeName) return;
      const tr = editor.state.tr.setNodeMarkup(targetPos, undefined, {
        ...node.attrs,
        ...patch,
      });
      tr.setSelection(NodeSelection.create(tr.doc, targetPos));
      editor.view.dispatch(tr);
      return;
    }

    editor.commands.updateAttributes(nodeName, patch);
  };

  const replaceImageSource = (next: {
    src: string;
    alt: string;
    stored: boolean;
  }) => {
    updateImageAttrs(next);
  };

  const updateWidth = (next: number | null) => {
    updateImageAttrs({ width: next });
  };

  const updateAlignment = (next: BlockTextAlign) => {
    if (isInline) return;
    updateImageAttrs({ alignment: next });
  };

  const updateBlur = (next: boolean) => {
    updateImageAttrs({ blur: next });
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
                setInitialLink(
                  typeof attrs.src === "string" && isRemoteImageUrl(attrs.src)
                    ? attrs.src
                    : "",
                );
                setLinkOpen(true);
              }}
              className="flex h-7 cursor-pointer items-center justify-center gap-1 text-[11px] font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900"
            >
              <Globe className="size-3 text-slate-500" />
              <span>网络图片</span>
            </button>
          </div>
          {typeof attrs.src === "string" && attrs.src ? (
            <button
              type="button"
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => {
                captureTarget();
                setCropOpen(true);
              }}
              className="flex h-7 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white text-[11px] font-medium text-slate-700 shadow-2xs transition-colors hover:bg-slate-50 hover:text-slate-900"
            >
              <Crop className="size-3 text-slate-500" />
              <span>裁剪证件照 / 图片</span>
            </button>
          ) : null}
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

      <ImageLinkDialog
        open={linkOpen}
        onOpenChange={setLinkOpen}
        title="替换为网络图片"
        confirmLabel="确认替换"
        initialUrl={initialLink}
        onConfirm={(src) => {
          replaceImageSource({
            src,
            alt: fileNameFromImageUrl(src),
            stored: false,
          });
        }}
      />

      {cropOpen && typeof attrs.src === "string" && attrs.src ? (
        <ImageCropDialog
          open={cropOpen}
          onOpenChange={setCropOpen}
          src={attrs.src}
          alt={typeof attrs.alt === "string" ? attrs.alt : undefined}
          onCropped={(next) => {
            replaceImageSource(next);
          }}
        />
      ) : null}
    </>
  );
};
