"use client";

import type { Editor } from "@tiptap/react";
import { Plus, Trash2 } from "lucide-react";
import type React from "react";
import { useEffect, useState } from "react";
import { ColorPickerPalette } from "@/components/panel/color-picker-palette";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { insertAndSelectAtomNode } from "@/lib/client/editor-insert";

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
