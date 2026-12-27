"use client";

import { Popover } from "@base-ui/react/popover";
import { Check, ChevronDown, Plus, RotateCcw, X } from "lucide-react";
import type React from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/shared/utils";
import { useWorkspaceStore } from "@/store/workspace";

export interface ColorPreset {
  name: string;
  value: string;
}

export const DEFAULT_PRESET_COLORS: ColorPreset[] = [
  { name: "曜石黑", value: "#0f172a" },
  { name: "沉稳深灰", value: "#334155" },
  { name: "冷石灰", value: "#64748b" },
  { name: "浅灰 (默认)", value: "#e2e8f0" },
  { name: "商务蓝", value: "#1d4ed8" },
  { name: "深湖青", value: "#0f766e" },
  { name: "森林绿", value: "#15803d" },
  { name: "勃艮第红", value: "#b91c1c" },
  { name: "罗兰紫", value: "#7e22ce" },
  { name: "暖琥珀", value: "#b45309" },
];

const SLOT_KEYS = [
  "custom_slot_0",
  "custom_slot_1",
  "custom_slot_2",
  "custom_slot_3",
  "custom_slot_4",
] as const;

function isBrightColor(hex: string): boolean {
  if (!hex || !hex.startsWith("#")) return false;
  const raw = hex.slice(1);
  const full =
    raw.length === 3
      ? raw
          .split("")
          .map((c) => c + c)
          .join("")
      : raw;
  const num = Number.parseInt(full, 16);
  if (Number.isNaN(num)) return false;
  const r = (num >> 16) & 0xff;
  const g = (num >> 8) & 0xff;
  const b = num & 0xff;
  return 0.299 * r + 0.587 * g + 0.114 * b > 180;
}

function colorSwatchClass(selected: boolean, size: "sm" | "md") {
  return cn(
    "shrink-0 rounded-full box-border border-2 flex items-center justify-center cursor-pointer shadow-2xs transition-[border-color,background-color] duration-150 focus-visible:outline-none",
    size === "sm" ? "size-5" : "size-6",
    selected ? "border-blue-500" : "border-black/10 hover:border-slate-400/70",
  );
}

export interface ColorPickerPaletteProps {
  /** 面板属性标签，例如 "文字颜色" 或 "分割线颜色" */
  label: string;
  /** 当前选中的颜色 (Hex 格式，如 #0f172a，空串表示默认色) */
  value?: string;
  /** 颜色变更回调 (预设选取、自定义槽位选取、拾色器拾色) */
  onChange: (color: string) => void;
  /** 点击「恢复默认」回调（若不传则不显示恢复默认按钮） */
  onReset?: () => void;
  /** 默认色文字提示，如 "默认正文色" 或 "浅灰默认" */
  defaultLabel?: string;
  /** 自定义预设色板，缺省使用精选 10 款常用商务颜色 */
  presets?: ColorPreset[];
  /** 容器额外样式 */
  className?: string;
}

/**
 * 单行紧凑色块触发器 + 弹出式共享调色板
 * 全站 5 处颜色共用同一套 10 色预设与 5 个自定义槽位，既省空间又无目标歧义。
 */
export const ColorPickerPalette: React.FC<ColorPickerPaletteProps> = ({
  label,
  value = "",
  onChange,
  onReset,
  defaultLabel = "默认",
  presets = DEFAULT_PRESET_COLORS,
  className,
}) => {
  const rawCustomColors = useWorkspaceStore((state) => state.customColors);
  const setCustomColorSlot = useWorkspaceStore(
    (state) => state.setCustomColorSlot,
  );
  const customColors = useMemo(
    () => [
      rawCustomColors?.[0] ?? null,
      rawCustomColors?.[1] ?? null,
      rawCustomColors?.[2] ?? null,
      rawCustomColors?.[3] ?? null,
      rawCustomColors?.[4] ?? null,
    ],
    [rawCustomColors],
  );

  const activeSlotIndexRef = useRef<number>(0);
  const slotPickerInputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [pickerTempColor, setPickerTempColor] = useState<string>("#1d4ed8");

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [open]);

  const handleOpenSlotPicker = (index: number) => {
    activeSlotIndexRef.current = index;
    const initialColor = customColors[index] || value || "#1d4ed8";
    setPickerTempColor(initialColor);

    setTimeout(() => {
      const input = slotPickerInputRef.current;
      if (input) {
        if (typeof input.showPicker === "function") {
          try {
            input.showPicker();
            return;
          } catch {
            // 退回点击
          }
        }
        input.click();
      }
    }, 10);
  };

  const handleSlotColorChange = (newColor: string) => {
    setPickerTempColor(newColor);
    const index = activeSlotIndexRef.current;
    setCustomColorSlot(index, newColor);
    onChange(newColor);
  };

  const handleClearSlot = (index: number) => {
    setCustomColorSlot(index, null);
  };

  const hasCustomValue = Boolean(value);

  return (
    <div className={cn("flex items-center justify-between gap-2", className)}>
      <span className="text-[11px] font-medium text-slate-600">{label}</span>

      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger
          type="button"
          onPointerDown={(e) => e.preventDefault()}
          className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 text-[11px] text-slate-700 shadow-2xs transition-colors hover:border-slate-300 hover:bg-slate-50 data-popup-open:border-slate-400 cursor-pointer"
          title={`修改${label}`}
        >
          <span
            className="size-3.5 shrink-0 rounded-full border border-black/15"
            style={
              hasCustomValue
                ? { backgroundColor: value }
                : {
                    backgroundImage:
                      "linear-gradient(135deg, #f8fafc 45%, #cbd5e1 45%, #cbd5e1 55%, #f8fafc 55%)",
                  }
            }
          />
          <span className="max-w-[5.5rem] truncate font-mono text-[10px] uppercase text-slate-600">
            {hasCustomValue ? value : defaultLabel}
          </span>
          <ChevronDown className="size-3 text-slate-400" />
        </Popover.Trigger>

        <Popover.Portal>
          <Popover.Positioner
            side="left"
            align="start"
            sideOffset={8}
            className="z-50"
          >
            <Popover.Popup
              onPointerDown={(e) => e.preventDefault()}
              className="w-56 rounded-xl border border-slate-200/90 bg-white p-3 text-xs text-slate-700 shadow-xl outline-none select-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95"
            >
              {/* 顶部标题 + 恢复默认 */}
              <div className="mb-2.5 flex items-center justify-between">
                <span className="text-[11px] font-medium text-slate-700">
                  {label}
                </span>
                {onReset && hasCustomValue ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onPointerDown={(e) => e.preventDefault()}
                    onClick={onReset}
                    className="h-5 gap-1 rounded px-1.5 text-[10px] text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <RotateCcw className="size-2.5" />
                    <span>恢复默认</span>
                  </Button>
                ) : (
                  <span className="font-mono text-[10px] uppercase text-slate-400">
                    {value || defaultLabel}
                  </span>
                )}
              </div>

              {/* 10 款商务预设色 */}
              <div className="grid grid-cols-5 justify-items-center gap-2 rounded-lg border border-slate-100 bg-slate-50/70 p-2">
                {presets.map((c) => {
                  const isSelected =
                    Boolean(value) &&
                    value.toLowerCase() === c.value.toLowerCase();
                  return (
                    <button
                      key={c.value}
                      type="button"
                      onPointerDown={(e) => e.preventDefault()}
                      onClick={() => onChange(c.value)}
                      style={{ backgroundColor: c.value }}
                      className={colorSwatchClass(isSelected, "md")}
                      title={`${c.name} (${c.value})`}
                    >
                      {isSelected ? (
                        <Check
                          className={`size-2.5 stroke-[3] ${
                            isBrightColor(c.value)
                              ? "text-slate-900"
                              : "text-white"
                          }`}
                        />
                      ) : null}
                    </button>
                  );
                })}
              </div>

              {/* 5 个全局自定义槽位 */}
              <Separator className="my-2.5 bg-slate-100" />
              <div className="space-y-1.5">
                <span className="text-[11px] font-medium text-slate-500">
                  自定义颜色
                </span>
                <div className="flex items-center justify-between gap-1.5 rounded-lg border border-slate-100 bg-slate-50/70 p-2">
                  {SLOT_KEYS.map((slotKey, index) => {
                    const slotColor = customColors[index];
                    const isSelected =
                      Boolean(slotColor) &&
                      Boolean(value) &&
                      value.toLowerCase() === slotColor?.toLowerCase();

                    if (!slotColor) {
                      return (
                        <button
                          key={slotKey}
                          type="button"
                          onPointerDown={(e) => e.preventDefault()}
                          onClick={() => handleOpenSlotPicker(index)}
                          className="flex size-6 shrink-0 items-center justify-center rounded-full border border-dashed border-slate-300 text-slate-400 transition-colors hover:border-blue-500 hover:bg-blue-50/50 hover:text-blue-600 cursor-pointer"
                          title={`自定义颜色 ${index + 1}：点击打开拾色器`}
                        >
                          <Plus className="size-3 stroke-[2.5]" />
                        </button>
                      );
                    }

                    return (
                      <div key={slotKey} className="relative group/slot">
                        <button
                          type="button"
                          onPointerDown={(e) => e.preventDefault()}
                          onClick={() => onChange(slotColor)}
                          onDoubleClick={() => handleOpenSlotPicker(index)}
                          style={{ backgroundColor: slotColor }}
                          className={colorSwatchClass(isSelected, "md")}
                          title={`自定义颜色 ${index + 1}：${slotColor}（单击应用 / 双击重选）`}
                        >
                          {isSelected ? (
                            <Check
                              className={`size-2.5 stroke-[3] ${
                                isBrightColor(slotColor)
                                  ? "text-slate-900"
                                  : "text-white"
                              }`}
                            />
                          ) : null}
                        </button>

                        <button
                          type="button"
                          onPointerDown={(e) => e.preventDefault()}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleClearSlot(index);
                          }}
                          className="absolute -top-1 -right-1 z-10 flex size-3.5 items-center justify-center rounded-full bg-slate-700 text-white opacity-0 shadow-xs transition-opacity hover:bg-red-600 group-hover/slot:opacity-100 cursor-pointer"
                          title="清空此颜色"
                        >
                          <X className="size-2 stroke-[3]" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>

      {/* 隐藏的原生拾色器 input */}
      <input
        ref={slotPickerInputRef}
        type="color"
        data-slot-picker="true"
        value={pickerTempColor}
        onChange={(e) => handleSlotColorChange(e.target.value)}
        className="sr-only"
      />
    </div>
  );
};
