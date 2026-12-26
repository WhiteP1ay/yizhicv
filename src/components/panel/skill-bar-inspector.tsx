"use client";

import { BarChart3, Check, Plus, Trash2 } from "lucide-react";
import type React from "react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { useActiveEditorStore } from "@/store/active-editor";
import { ColorPickerPalette } from "./color-picker-palette";
import { ConfigCard } from "./config-card";

export const SkillBarInspector: React.FC = () => {
  const { getEffectiveEditor, selectionTick } = useActiveEditorStore();
  const [label, setLabel] = useState("产品设计");
  const [level, setLevel] = useState(80);
  const [color, setColor] = useState("");

  void selectionTick;
  const editor = getEffectiveEditor();
  const isSelected = Boolean(editor?.isActive("skillBar"));

  useEffect(() => {
    void selectionTick;
    const currentEditor = getEffectiveEditor();
    if (!currentEditor || !currentEditor.isActive("skillBar")) return;
    const attrs = currentEditor.getAttributes("skillBar");
    if (typeof attrs.label === "string") setLabel(attrs.label);
    if (typeof attrs.level === "number") setLevel(attrs.level);
    setColor(typeof attrs.color === "string" ? attrs.color : "");
  }, [selectionTick, getEffectiveEditor]);

  const syncSelected = (next: {
    label?: string;
    level?: number;
    color?: string;
  }) => {
    const currentEditor = getEffectiveEditor();
    if (!currentEditor?.isActive("skillBar")) return;
    currentEditor.commands.updateAttributes("skillBar", {
      label: next.label ?? label,
      level: next.level ?? level,
      color: next.color ?? color,
    });
  };

  const handleInsert = () => {
    const currentEditor = getEffectiveEditor();
    if (!currentEditor) return;

    if (currentEditor.isActive("skillBar")) {
      const { to } = currentEditor.state.selection;
      currentEditor
        .chain()
        .setTextSelection(to)
        .insertContent({
          type: "skillBar",
          attrs: { label: label.trim() || "专业技能", level, color },
        })
        .run();
      return;
    }

    currentEditor
      .chain()
      .focus()
      .insertContent({
        type: "skillBar",
        attrs: { label: label.trim() || "专业技能", level, color },
      })
      .run();
  };

  const handleDelete = () => {
    const currentEditor = getEffectiveEditor();
    if (currentEditor?.isActive("skillBar")) {
      currentEditor.chain().focus().deleteSelection().run();
    }
  };

  return (
    <ConfigCard
      id="skill-bar"
      title="技能进度条"
      icon={<BarChart3 className="size-3.5 text-blue-600" />}
      active={isSelected}
      badge={
        isSelected ? (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-blue-100 text-blue-700">
            <Check className="size-2.5" />
            <span>已选中</span>
          </span>
        ) : null
      }
      className="space-y-3"
    >
      <div className="space-y-1.5">
        <span className="text-[11px] font-medium text-slate-600">技能名称</span>
        <Input
          value={label}
          maxLength={24}
          placeholder="例如：TypeScript / 产品设计"
          className="h-8 bg-white text-xs"
          onChange={(event) => {
            const next = event.target.value;
            setLabel(next);
            syncSelected({ label: next });
          }}
        />
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-medium text-slate-600">熟练度</span>
          <span className="font-mono text-[10px] text-slate-500">{level}%</span>
        </div>
        <Slider
          min={10}
          max={100}
          step={5}
          value={level}
          onValueChange={(val) => {
            const num = Math.round(Array.isArray(val) ? val[0] : val);
            setLevel(num);
            syncSelected({ level: num });
          }}
        />
      </div>

      <ColorPickerPalette
        label="进度条颜色"
        value={color}
        onChange={(nextColor) => {
          setColor(nextColor);
          syncSelected({ color: nextColor });
        }}
        onReset={() => {
          setColor("");
          syncSelected({ color: "" });
        }}
        defaultLabel="跟随主题色"
      />

      <div className="flex items-center gap-2 pt-1">
        <Button
          type="button"
          variant="outline"
          onPointerDown={(e) => e.preventDefault()}
          onClick={handleInsert}
          className="h-8 flex-1 gap-1 rounded-lg border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
        >
          <Plus className="size-3" />
          <span>{isSelected ? "在下方再插一条" : "插入技能条"}</span>
        </Button>

        {isSelected ? (
          <Button
            type="button"
            variant="destructive"
            size="icon-sm"
            onPointerDown={(e) => e.preventDefault()}
            onClick={handleDelete}
            title="删除选中的技能条"
            className="h-8 w-8 rounded-lg cursor-pointer"
          >
            <Trash2 className="size-3.5" />
          </Button>
        ) : null}
      </div>
    </ConfigCard>
  );
};
