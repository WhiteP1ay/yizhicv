"use client";

import type { Editor } from "@tiptap/react";
import { Minus, Plus, Trash2 } from "lucide-react";
import type React from "react";
import { ColorPickerPalette } from "@/components/panel/color-picker-palette";
import { Button } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { insertAndSelectAtomNode } from "@/lib/client/editor-insert";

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
      <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2.5">
        <div
          style={{ borderTop: `${height}px solid ${color}` }}
          className="w-full transition-all duration-150"
        />
      </div>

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
