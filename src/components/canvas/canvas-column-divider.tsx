"use client";

import type React from "react";
import type { ColumnDividerLength, ColumnDividerStyle } from "@/types/resume";

interface CanvasColumnDividerProps {
  width: number;
  color: string;
  style: ColumnDividerStyle;
  length: ColumnDividerLength;
  isResizing: boolean;
  onPointerDown: (e: React.PointerEvent) => void;
}

export const CanvasColumnDivider: React.FC<CanvasColumnDividerProps> = ({
  width,
  color,
  style,
  length,
  isResizing,
  onPointerDown,
}) => {
  const isFullPage = length === "full";

  return (
    <div
      onPointerDown={onPointerDown}
      style={width > 0 ? { width: `${width}px` } : undefined}
      className="relative flex items-center justify-center cursor-col-resize group z-30 select-none shrink-0"
      title="拖拽调节侧栏宽度（拉到最左侧吸附为单栏），单击编辑中线样式"
    >
      {/* 1. 纸面真实中线（参与打印，所见即所得） */}
      {width > 0 ? (
        <div
          className={
            isFullPage
              ? "pointer-events-none absolute left-0"
              : "h-full pointer-events-none"
          }
          style={{
            borderLeftWidth: `${width}px`,
            borderLeftStyle: style,
            borderLeftColor: color,
            ...(isFullPage
              ? {
                  top: "calc(var(--cv-page-padding, 16mm) * -1)",
                  bottom: "calc(var(--cv-page-padding, 16mm) * -1)",
                }
              : {}),
          }}
        />
      ) : null}

      {/* 2. 编辑态透明拖拽热区 + 悬停/拖拽引导线与把手（不参与打印） */}
      <div className="no-print absolute inset-y-0 -inset-x-2.5 flex items-center justify-center">
        <div
          className={`h-full transition-all ${
            isResizing
              ? "w-[2px] bg-blue-600 shadow-xs opacity-100"
              : "w-[2px] bg-blue-500/80 opacity-0 group-hover:opacity-100"
          }`}
        />

        <div
          className={`absolute top-1/2 -translate-y-1/2 w-3.5 h-6 bg-white border rounded shadow-xs flex items-center justify-center transition-all ${
            isResizing
              ? "opacity-100 border-blue-500 shadow-md scale-105"
              : "opacity-0 group-hover:opacity-100 group-hover:border-blue-400 group-hover:scale-105 border-slate-300"
          }`}
        >
          <div className="flex gap-0.5">
            <span
              className={`w-0.5 h-2.5 rounded-full ${
                isResizing
                  ? "bg-blue-500"
                  : "bg-slate-400 group-hover:bg-blue-500"
              }`}
            />
            <span
              className={`w-0.5 h-2.5 rounded-full ${
                isResizing
                  ? "bg-blue-500"
                  : "bg-slate-400 group-hover:bg-blue-500"
              }`}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
