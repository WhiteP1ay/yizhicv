"use client";

import {
  Columns2,
  Eye,
  EyeOff,
  Pencil,
  RectangleVertical,
  Trash2,
} from "lucide-react";
import type React from "react";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

interface CanvasTopBarProps {
  title?: string;
  titleInput?: string;
  isEditingTitle?: boolean;
  onTitleInputChange?: (value: string) => void;
  onStartEditingTitle?: () => void;
  onTitleSubmit?: () => void;
  onTitleKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  pageLabel?: string;
  isBlurMode?: boolean;
  onSetBlurMode?: (blur: boolean) => void;
  isSplitMode: boolean;
  onSetSingleColumn: () => void;
  onSetDoubleColumn: () => void;
  onDeletePage?: () => void;
}

export const CanvasTopBar: React.FC<CanvasTopBarProps> = ({
  title,
  titleInput,
  isEditingTitle,
  onTitleInputChange,
  onStartEditingTitle,
  onTitleSubmit,
  onTitleKeyDown,
  pageLabel,
  isBlurMode,
  onSetBlurMode,
  isSplitMode,
  onSetSingleColumn,
  onSetDoubleColumn,
  onDeletePage,
}) => {
  const showTitleEditor = typeof onStartEditingTitle === "function";

  return (
    <div className="canvas-top-bar no-print flex items-center justify-between pb-2 px-1 select-none">
      {/* 左侧：首页显示文件名编辑，后续页显示页码标签 */}
      <div className="flex items-center gap-2">
        {showTitleEditor ? (
          isEditingTitle ? (
            <input
              type="text"
              value={titleInput ?? ""}
              onChange={(e) => onTitleInputChange?.(e.target.value)}
              onBlur={onTitleSubmit}
              onKeyDown={onTitleKeyDown}
              className="h-7 text-xs font-semibold text-slate-800 bg-white px-2.5 rounded border border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 w-48 shadow-2xs"
              autoFocus
            />
          ) : (
            <Button
              type="button"
              variant="ghost"
              onClick={onStartEditingTitle}
              className="group h-7 flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-200/60 px-2 rounded-md transition-colors cursor-pointer"
              title="点击重命名简历"
            >
              <span>{title}</span>
              <Pencil className="w-3 h-3 text-slate-400 group-hover:text-slate-600 transition-colors" />
            </Button>
          )
        ) : null}

        {pageLabel ? (
          <span className="inline-flex h-5 items-center rounded-md bg-slate-200/70 px-2 text-[11px] font-medium text-slate-500">
            {pageLabel}
          </span>
        ) : null}
      </div>

      {/* 右侧：脱敏开关（首页） + 单双列布局切换器 + 多页时的删页按钮 */}
      <div className="flex items-center gap-1.5">
        {typeof onSetBlurMode === "function" ? (
          <ToggleGroup
            value={[isBlurMode ? "blur" : "visible"]}
            onValueChange={(val) => {
              if (val.includes("blur") && !isBlurMode) {
                onSetBlurMode(true);
              } else if (val.includes("visible") && isBlurMode) {
                onSetBlurMode(false);
              }
            }}
            className="bg-slate-100 p-0.5 rounded-lg border border-slate-200 shadow-2xs gap-0.5"
          >
            <ToggleGroupItem
              value="visible"
              aria-label="显示敏感内容"
              className="size-6 rounded-md p-0 data-pressed:bg-white data-pressed:text-slate-900 data-pressed:shadow-xs text-slate-500 hover:text-slate-800 hover:bg-slate-200/50 cursor-pointer"
              title="显示敏感内容"
            >
              <Eye className="w-3 h-3" />
            </ToggleGroupItem>
            <ToggleGroupItem
              value="blur"
              aria-label="隐藏敏感内容"
              className="size-6 rounded-md p-0 data-pressed:bg-white data-pressed:text-purple-700 data-pressed:shadow-xs text-slate-500 hover:text-slate-800 hover:bg-slate-200/50 cursor-pointer"
              title="隐藏敏感内容（模糊脱敏）"
            >
              <EyeOff className="w-3 h-3" />
            </ToggleGroupItem>
          </ToggleGroup>
        ) : null}

        <ToggleGroup
          value={[isSplitMode ? "double" : "single"]}
          onValueChange={(val) => {
            if (val.includes("single") && isSplitMode) {
              onSetSingleColumn();
            } else if (val.includes("double") && !isSplitMode) {
              onSetDoubleColumn();
            }
          }}
          className="bg-slate-100 p-0.5 rounded-lg border border-slate-200 shadow-2xs gap-0.5"
        >
          <ToggleGroupItem
            value="single"
            aria-label="单列"
            className="size-6 rounded-md p-0 data-pressed:bg-white data-pressed:text-slate-900 data-pressed:shadow-xs text-slate-500 hover:text-slate-800 hover:bg-slate-200/50 cursor-pointer"
            title="单列文档流布局"
          >
            <RectangleVertical className="w-3 h-3" />
          </ToggleGroupItem>
          <ToggleGroupItem
            value="double"
            aria-label="双列"
            className="size-6 rounded-md p-0 data-pressed:bg-white data-pressed:text-slate-900 data-pressed:shadow-xs text-slate-500 hover:text-slate-800 hover:bg-slate-200/50 cursor-pointer"
            title="双栏侧边栏布局"
          >
            <Columns2 className="w-3 h-3" />
          </ToggleGroupItem>
        </ToggleGroup>

        {onDeletePage ? (
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={onDeletePage}
            className="size-7 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors cursor-pointer"
            title="删除此页"
            aria-label="删除此页"
          >
            <Trash2 className="size-3.5" />
          </Button>
        ) : null}
      </div>
    </div>
  );
};
