"use client";

import { type NodeViewProps, NodeViewWrapper } from "@tiptap/react";
import type React from "react";
import { useActiveEditorStore } from "@/store/active-editor";

export const SkillBarNodeView: React.FC<NodeViewProps> = ({
  node,
  selected,
  editor,
  getPos,
}) => {
  const isEditorActive = useActiveEditorStore(
    (state) => state.editor === editor && state.focusedTarget === "editor",
  );
  const isSelected = selected && isEditorActive;

  const label = (node.attrs.label as string) || "技能名称";
  const level = Math.max(0, Math.min(100, Number(node.attrs.level ?? 80) || 0));
  const color = (node.attrs.color as string) || "";

  const handleSelect = (e?: React.SyntheticEvent) => {
    if (e) e.stopPropagation();
    if (typeof getPos === "function") {
      const pos = getPos();
      if (typeof pos === "number") {
        editor.chain().setNodeSelection(pos).focus().run();
      }
    }
  };

  return (
    <NodeViewWrapper
      className={`cv-skill-bar-node-view relative select-none my-1 rounded-sm px-1 -mx-1 transition-all cursor-pointer ${
        isSelected
          ? "ring-2 ring-blue-500 bg-blue-50/25 print:ring-0 print:bg-transparent"
          : "hover:bg-slate-200/40 print:hover:bg-transparent"
      }`}
      data-selected={isSelected ? "true" : undefined}
      onClick={handleSelect}
      onPointerDown={(e: React.PointerEvent) => {
        e.stopPropagation();
        handleSelect(e);
      }}
      title="点击选中此技能条，可在右侧检查器编辑名称、进度与颜色"
    >
      <div
        className="cv-skill-bar"
        style={
          color
            ? ({ "--cv-skill-color": color } as React.CSSProperties)
            : undefined
        }
      >
        <span className="cv-skill-bar-label">{label}</span>
        <div className="cv-skill-bar-track">
          <div className="cv-skill-bar-fill" style={{ width: `${level}%` }} />
        </div>
        <span className="cv-skill-bar-value">{level}%</span>
      </div>
    </NodeViewWrapper>
  );
};
