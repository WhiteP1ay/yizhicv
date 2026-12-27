"use client";

import { NodeSelection } from "@tiptap/pm/state";
import type { Editor } from "@tiptap/react";
import { Grid2x2, Trash2 } from "lucide-react";
import dynamic from "next/dynamic";
import type React from "react";
import { useRef, useState } from "react";
import type { ResumeIconVariant } from "@/components/editor/extensions/resume-icon";
import { ColorPickerPalette } from "@/components/panel/color-picker-palette";
import { Button } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/segmented-control";
import type { SvgElementSpec } from "@/lib/shared/resume-icons";

const IconLibraryDialog = dynamic(
  () =>
    import("@/components/panel/icon-library-dialog").then(
      (mod) => mod.IconLibraryDialog,
    ),
  { ssr: false },
);

const ICON_SIZE_PRESETS = [12, 14, 16, 18];

export const IconSelectionInspector: React.FC<{
  editor: Editor;
}> = ({ editor }) => {
  const [libraryOpen, setLibraryOpen] = useState(false);
  const targetPosRef = useRef<number | null>(null);

  const selection = editor.state.selection;
  if (
    selection instanceof NodeSelection &&
    selection.node.type.name === "resumeIcon"
  ) {
    targetPosRef.current = selection.from;
  }

  const resolveTargetPos = (): number | null => {
    const currentSel = editor.state.selection;
    if (
      currentSel instanceof NodeSelection &&
      currentSel.node.type.name === "resumeIcon"
    ) {
      return currentSel.from;
    }
    const cached = targetPosRef.current;
    if (cached !== null) {
      const node = editor.state.doc.nodeAt(cached);
      if (node?.type.name === "resumeIcon") return cached;
    }
    return null;
  };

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
    if (editor.isDestroyed) return;
    const pos = resolveTargetPos();
    if (pos === null) {
      editor.commands.updateAttributes("resumeIcon", {
        ...(next.name !== undefined ? { name: next.name } : {}),
        ...(next.elements !== undefined ? { elements: next.elements } : {}),
        size: next.size ?? size,
        color: next.color ?? color,
        variant: next.variant ?? variant,
      });
      return;
    }
    const node = editor.state.doc.nodeAt(pos);
    if (!node || node.type.name !== "resumeIcon") return;
    const tr = editor.state.tr.setNodeMarkup(pos, undefined, {
      ...node.attrs,
      ...(next.name !== undefined ? { name: next.name } : {}),
      ...(next.elements !== undefined ? { elements: next.elements } : {}),
      size: next.size ?? size,
      color: next.color ?? color,
      variant: next.variant ?? variant,
    });
    // 行内原子节点 setNodeMarkup 后可能退化为 TextSelection，显式保持 NodeSelection
    tr.setSelection(NodeSelection.create(tr.doc, pos));
    editor.view.dispatch(tr);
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
