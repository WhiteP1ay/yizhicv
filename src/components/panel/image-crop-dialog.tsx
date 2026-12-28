"use client";

import { Crop, Loader2 } from "lucide-react";
import type React from "react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { SegmentedControl } from "@/components/ui/segmented-control";
import {
  cropImageToLibrary,
  type NormalizedCropRect,
} from "@/lib/client/crop-image";

type AspectPreset = "3:4" | "1:1" | "4:3" | "free";

const ASPECT_RATIO_VALUE: Record<AspectPreset, number | null> = {
  "3:4": 3 / 4,
  "1:1": 1,
  "4:3": 4 / 3,
  free: null,
};

type DragMode = "move" | "nw" | "ne" | "sw" | "se";

function buildCenteredCrop(
  imgAspect: number,
  targetAspect: number | null,
): NormalizedCropRect {
  if (!targetAspect) {
    return { x: 0.1, y: 0.08, width: 0.8, height: 0.84 };
  }
  // 归一化坐标系下：cropWidth / cropHeight = targetAspect / imgAspect
  const normAspect = targetAspect / imgAspect;
  let width = 0.78;
  let height = width / normAspect;
  if (height > 0.86) {
    height = 0.86;
    width = height * normAspect;
  }
  if (width > 0.86) {
    width = 0.86;
    height = width / normAspect;
  }
  return {
    x: Number(((1 - width) / 2).toFixed(4)),
    y: Number(Math.max(0.04, (1 - height) * 0.35).toFixed(4)),
    width: Number(width.toFixed(4)),
    height: Number(height.toFixed(4)),
  };
}

export const ImageCropDialog: React.FC<{
  open: boolean;
  onOpenChange: (open: boolean) => void;
  src: string;
  alt?: string;
  onCropped: (next: { src: string; alt: string; stored: boolean }) => void;
}> = ({ open, onOpenChange, src, alt, onCropped }) => {
  const [aspect, setAspect] = useState<AspectPreset>("3:4");
  const [naturalSize, setNaturalSize] = useState<{
    w: number;
    h: number;
  } | null>(null);
  const [crop, setCrop] = useState<NormalizedCropRect>({
    x: 0.15,
    y: 0.08,
    width: 0.7,
    height: 0.8,
  });
  const [submitting, setSubmitting] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    mode: DragMode;
    startX: number;
    startY: number;
    startCrop: NormalizedCropRect;
    stageW: number;
    stageH: number;
  } | null>(null);

  useEffect(() => {
    if (!open) return;
    setAspect("3:4");
    setNaturalSize(null);
  }, [open]);

  const imgAspect =
    naturalSize && naturalSize.h > 0 ? naturalSize.w / naturalSize.h : 1;

  const handleAspectChange = (next: AspectPreset) => {
    setAspect(next);
    setCrop(buildCenteredCrop(imgAspect, ASPECT_RATIO_VALUE[next]));
  };

  const handleImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const w = e.currentTarget.naturalWidth;
    const h = e.currentTarget.naturalHeight;
    if (w > 0 && h > 0) {
      setNaturalSize({ w, h });
      setCrop(buildCenteredCrop(w / h, ASPECT_RATIO_VALUE[aspect]));
    }
  };

  const startDrag = (mode: DragMode, e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    dragRef.current = {
      mode,
      startX: e.clientX,
      startY: e.clientY,
      startCrop: crop,
      stageW: rect.width,
      stageH: rect.height,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag) return;

    const dx = (e.clientX - drag.startX) / drag.stageW;
    const dy = (e.clientY - drag.startY) / drag.stageH;
    const s = drag.startCrop;
    const lockedRatio = ASPECT_RATIO_VALUE[aspect];
    const normRatio = lockedRatio ? lockedRatio / imgAspect : null;
    const minSize = 0.12;

    if (drag.mode === "move") {
      const nextX = Math.max(0, Math.min(1 - s.width, s.x + dx));
      const nextY = Math.max(0, Math.min(1 - s.height, s.y + dy));
      setCrop({ ...s, x: nextX, y: nextY });
      return;
    }

    let left = s.x;
    let right = s.x + s.width;
    let top = s.y;
    let bottom = s.y + s.height;

    if (drag.mode === "nw" || drag.mode === "sw") {
      left = Math.max(0, Math.min(right - minSize, s.x + dx));
    } else {
      right = Math.min(1, Math.max(left + minSize, s.x + s.width + dx));
    }

    if (drag.mode === "nw" || drag.mode === "ne") {
      top = Math.max(0, Math.min(bottom - minSize, s.y + dy));
    } else {
      bottom = Math.min(1, Math.max(top + minSize, s.y + s.height + dy));
    }

    let width = right - left;
    let height = bottom - top;

    if (normRatio) {
      height = width / normRatio;
      if (drag.mode === "nw" || drag.mode === "ne") {
        top = bottom - height;
        if (top < 0) {
          top = 0;
          height = bottom;
          width = height * normRatio;
          if (drag.mode === "nw") left = right - width;
          else right = left + width;
        }
      } else {
        bottom = top + height;
        if (bottom > 1) {
          bottom = 1;
          height = 1 - top;
          width = height * normRatio;
          if (drag.mode === "sw") left = right - width;
          else right = left + width;
        }
      }
      if (left < 0) {
        left = 0;
        width = right;
        height = width / normRatio;
        if (drag.mode === "nw" || drag.mode === "ne") top = bottom - height;
      }
      if (right > 1) {
        right = 1;
        width = 1 - left;
        height = width / normRatio;
        if (drag.mode === "nw" || drag.mode === "ne") top = bottom - height;
      }
    }

    if (width >= minSize && height >= minSize) {
      setCrop({
        x: Math.max(0, Math.min(1 - width, left)),
        y: Math.max(0, Math.min(1 - height, top)),
        width: Math.min(1, width),
        height: Math.min(1, height),
      });
    }
  };

  const endDrag = () => {
    dragRef.current = null;
  };

  const handleConfirm = async () => {
    if (submitting || !src) return;
    setSubmitting(true);
    try {
      const result = await cropImageToLibrary({
        src,
        crop,
        name: alt ? `${alt}_裁剪` : "证件照_裁剪",
      });
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      onCropped({
        src: result.image.publicUrl,
        alt: alt || result.image.name,
        stored: true,
      });
      toast.success("已裁剪并存入图库");
      onOpenChange(false);
    } finally {
      setSubmitting(false);
    }
  };

  const previewPixelText = naturalSize
    ? `${Math.round(crop.width * naturalSize.w)} × ${Math.round(crop.height * naturalSize.h)} px`
    : "";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton
        className="sm:max-w-md gap-3.5 rounded-xl border border-slate-200/80 bg-white p-4 shadow-xl"
      >
        <div className="space-y-0.5">
          <DialogTitle className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
            <Crop className="size-4 text-slate-700" />
            <span>裁剪证件照 / 图片</span>
          </DialogTitle>
          <DialogDescription className="text-[11px] text-slate-500">
            拖动选框调整构图，裁剪后自动存入个人图库并替换当前图片。
          </DialogDescription>
        </div>

        <div className="flex items-center justify-between gap-2">
          <SegmentedControl
            columns={4}
            size="xs"
            className="flex-1"
            value={aspect}
            options={[
              { value: "3:4", label: "3:4 证件照" },
              { value: "1:1", label: "1:1 头像" },
              { value: "4:3", label: "4:3" },
              { value: "free", label: "自由" },
            ]}
            onValueChange={(next) => handleAspectChange(next as AspectPreset)}
          />
        </div>

        <div className="flex items-center justify-center rounded-lg border border-slate-200 bg-slate-900/95 p-3 min-h-[260px] max-h-[360px] overflow-hidden select-none">
          <div
            ref={stageRef}
            className="relative inline-block max-h-[330px] max-w-full leading-none touch-none"
          >
            {/* biome-ignore lint/performance/noImgElement: 原图裁剪交互画布 */}
            <img
              src={src}
              alt={alt || "待裁剪图片"}
              crossOrigin="anonymous"
              draggable={false}
              onLoad={handleImageLoad}
              className="block max-h-[330px] max-w-full w-auto h-auto pointer-events-none"
            />

            {/* 裁剪框 + 四周暗角遮罩 */}
            <div
              onPointerDown={(e) => startDrag("move", e)}
              onPointerMove={handlePointerMove}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              style={{
                left: `${crop.x * 100}%`,
                top: `${crop.y * 100}%`,
                width: `${crop.width * 100}%`,
                height: `${crop.height * 100}%`,
                boxShadow: "0 0 0 9999px rgba(15, 23, 42, 0.56)",
              }}
              className="absolute border-2 border-white cursor-move"
            >
              {/* 三分辅助线 */}
              <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
                <div className="border-r border-b border-white/30" />
                <div className="border-r border-b border-white/30" />
                <div className="border-b border-white/30" />
                <div className="border-r border-b border-white/30" />
                <div className="border-r border-b border-white/30" />
                <div className="border-b border-white/30" />
                <div className="border-r border-white/30" />
                <div className="border-r border-white/30" />
                <div />
              </div>

              {(["nw", "ne", "sw", "se"] as const).map((corner) => {
                const posClass =
                  corner === "nw"
                    ? "-top-1.5 -left-1.5 cursor-nwse-resize"
                    : corner === "ne"
                      ? "-top-1.5 -right-1.5 cursor-nesw-resize"
                      : corner === "sw"
                        ? "-bottom-1.5 -left-1.5 cursor-nesw-resize"
                        : "-bottom-1.5 -right-1.5 cursor-nwse-resize";
                return (
                  <span
                    key={corner}
                    onPointerDown={(e) => startDrag(corner, e)}
                    onPointerMove={handlePointerMove}
                    onPointerUp={endDrag}
                    onPointerCancel={endDrag}
                    className={`absolute size-3 rounded-full border-2 border-slate-900 bg-white shadow-xs ${posClass}`}
                  />
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[11px] text-slate-400">
            {previewPixelText || "加载原图中…"}
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={submitting}
              onClick={() => onOpenChange(false)}
              className="h-7 text-xs cursor-pointer"
            >
              取消
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={submitting || !naturalSize}
              onClick={() => void handleConfirm()}
              className="h-7 gap-1.5 bg-slate-900 text-xs text-white hover:bg-slate-800 cursor-pointer"
            >
              {submitting ? <Loader2 className="size-3 animate-spin" /> : null}
              <span>{submitting ? "裁剪上传中…" : "裁剪并应用"}</span>
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
