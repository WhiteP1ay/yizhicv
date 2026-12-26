"use client";

import { type NodeViewProps, NodeViewWrapper } from "@tiptap/react";
import type React from "react";
import { getResumeIcon, type SvgElementSpec } from "@/lib/shared/resume-icons";
import { useActiveEditorStore } from "@/store/active-editor";

export const IconNodeView: React.FC<NodeViewProps> = ({
  node,
  selected,
  editor,
  getPos,
}) => {
  const isEditorActive = useActiveEditorStore(
    (state) => state.editor === editor && state.focusedTarget === "editor",
  );
  const isSelected = selected && isEditorActive;

  const name = (node.attrs.name as string) || "sparkles";
  const elements: SvgElementSpec[] =
    Array.isArray(node.attrs.elements) && node.attrs.elements.length > 0
      ? (node.attrs.elements as SvgElementSpec[])
      : getResumeIcon(name).elements;
  const size = Math.max(10, Math.min(32, Number(node.attrs.size ?? 14) || 14));
  const color = (node.attrs.color as string) || "";
  const variant = node.attrs.variant === "circle" ? "circle" : "plain";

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
      as="span"
      data-type="resume-icon"
      data-name={name}
      data-variant={variant}
      onClick={handleSelect}
      onPointerDown={(e: React.PointerEvent) => {
        e.stopPropagation();
        handleSelect(e);
      }}
      style={
        color
          ? ({ "--cv-icon-color": color } as React.CSSProperties)
          : undefined
      }
      className={`cv-resume-icon cursor-pointer select-none ${
        isSelected
          ? "ring-2 ring-blue-500 ring-offset-1 rounded-sm print:ring-0"
          : ""
      }`}
      title={`${name}（点击可在右侧检查器更换图标、样式或颜色）`}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {elements.map(([Tag, attrs]) => (
          <Tag key={`${Tag}-${JSON.stringify(attrs)}`} {...attrs} />
        ))}
      </svg>
    </NodeViewWrapper>
  );
};
