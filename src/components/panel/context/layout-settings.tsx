"use client";

import { Minus, Plus, RotateCcw } from "lucide-react";
import type React from "react";
import { ColorPickerPalette } from "@/components/panel/color-picker-palette";
import { Button } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Separator } from "@/components/ui/separator";
import { Slider } from "@/components/ui/slider";
import { useResumeStore } from "@/store/resume";
import { useWorkspaceStore } from "@/store/workspace";
import type {
  ColumnDividerLength,
  ColumnDividerStyle,
  HeadingStyle,
} from "@/types/resume";

const DIVIDER_WIDTH_PRESETS = [0, 1, 2, 3];

const FONT_OPTIONS: Array<{
  value: "sans" | "serif" | "mono";
  label: string;
}> = [
  { value: "sans", label: "无衬线" },
  { value: "serif", label: "衬线体" },
  { value: "mono", label: "等宽体" },
];

export const ColumnDividerFields: React.FC = () => {
  const layout = useResumeStore((state) => {
    const activePage =
      state.resume.pages.find((p) => p.id === state.activePageId) ??
      state.resume.pages[0];
    return activePage.layout;
  });
  const setDividerWidth = useResumeStore((state) => state.setDividerWidth);
  const setDividerColor = useResumeStore((state) => state.setDividerColor);
  const setDividerStyle = useResumeStore((state) => state.setDividerStyle);
  const setDividerLength = useResumeStore((state) => state.setDividerLength);

  return (
    <div id="column-divider-inspector" className="space-y-3">
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-medium text-slate-600">分栏中线</span>
          <span className="font-mono text-slate-400 text-[10px]">
            {layout.dividerWidth === 0 ? "无" : `${layout.dividerWidth} px`}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <SegmentedControl
            columns={4}
            size="xs"
            className="min-w-0 flex-1"
            itemClassName="font-mono px-1"
            value={
              DIVIDER_WIDTH_PRESETS.includes(layout.dividerWidth)
                ? String(layout.dividerWidth)
                : null
            }
            options={DIVIDER_WIDTH_PRESETS.map((preset) => ({
              value: String(preset),
              label: preset === 0 ? "无" : `${preset}px`,
            }))}
            onValueChange={(next) => setDividerWidth(Number(next))}
          />

          <div className="flex items-center gap-0.5">
            <Button
              type="button"
              variant="outline"
              size="icon-xs"
              disabled={layout.dividerWidth <= 0}
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => setDividerWidth(layout.dividerWidth - 1)}
              className="size-6 rounded text-slate-500 hover:text-slate-900 disabled:opacity-30 cursor-pointer"
              title="粗细 -1px"
            >
              <Minus className="size-2.5" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon-xs"
              disabled={layout.dividerWidth >= 6}
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => setDividerWidth(layout.dividerWidth + 1)}
              className="size-6 rounded text-slate-500 hover:text-slate-900 disabled:opacity-30 cursor-pointer"
              title="粗细 +1px"
            >
              <Plus className="size-2.5" />
            </Button>
          </div>
        </div>
      </div>

      {layout.dividerWidth > 0 ? (
        <div className="space-y-2.5">
          <div className="space-y-1">
            <span className="text-[11px] font-medium text-slate-600">
              中线样式
            </span>
            <SegmentedControl
              columns={2}
              size="xs"
              value={layout.dividerStyle}
              options={[
                { value: "solid", label: "实线" },
                { value: "dashed", label: "虚线" },
              ]}
              onValueChange={(next) =>
                setDividerStyle(next as ColumnDividerStyle)
              }
            />
          </div>

          <div className="space-y-1">
            <span className="text-[11px] font-medium text-slate-600">
              中线长度
            </span>
            <SegmentedControl
              columns={2}
              size="xs"
              value={layout.dividerLength}
              options={[
                { value: "content", label: "跟随内容" },
                { value: "full", label: "贯通整页" },
              ]}
              onValueChange={(next) =>
                setDividerLength(next as ColumnDividerLength)
              }
            />
          </div>

          <ColorPickerPalette
            label="中线颜色"
            value={layout.dividerColor}
            onChange={setDividerColor}
            onReset={() => setDividerColor("#e2e8f0")}
            defaultLabel="浅灰"
          />
        </div>
      ) : null}
    </div>
  );
};

export const LayoutSettings: React.FC = () => {
  const design = useResumeStore((state) => state.resume.design);
  const isSplitMode = useResumeStore((state) => {
    const activePage =
      state.resume.pages.find((p) => p.id === state.activePageId) ??
      state.resume.pages[0];
    return (activePage?.layout.sidebarWidth ?? 0) > 0;
  });
  const setThemeColor = useResumeStore((state) => state.setThemeColor);
  const setHeadingStyle = useResumeStore((state) => state.setHeadingStyle);
  const applyHeadingIcons = useResumeStore((state) => state.applyHeadingIcons);
  const headingIconMode = useResumeStore((state) => {
    let foundPlain = false;
    let foundCircle = false;
    const re =
      /<h2\b[^>]*>\s*<span\b[^>]*\bdata-type=(?:"resume-icon"|'resume-icon')[^>]*>/gi;
    for (const page of state.resume.pages) {
      for (const section of page.sections) {
        const matches = section.content.match(re);
        if (!matches) continue;
        for (const tag of matches) {
          if (/data-variant=(?:"circle"|'circle')/i.test(tag)) {
            foundCircle = true;
          } else {
            foundPlain = true;
          }
        }
      }
    }
    if (foundCircle && !foundPlain) return "circle" as const;
    if (foundPlain && !foundCircle) return "plain" as const;
    if (!foundCircle && !foundPlain) return "none" as const;
    return null;
  });
  const setFontFamily = useResumeStore((state) => state.setFontFamily);
  const setFontSize = useResumeStore((state) => state.setFontSize);
  const setLineHeight = useResumeStore((state) => state.setLineHeight);
  const setSectionGap = useResumeStore((state) => state.setSectionGap);
  const setPagePadding = useResumeStore((state) => state.setPagePadding);
  const resetDesign = useResumeStore((state) => state.resetDesign);
  const setIsPaddingHighlight = useWorkspaceStore(
    (state) => state.setIsPaddingHighlight,
  );

  return (
    <div data-testid="layout-inspector" className="space-y-3.5">
      {/* 主题色与标题风格 */}
      <section className="space-y-2.5">
        <ColorPickerPalette
          label="主题色"
          value={design.themeColor}
          onChange={setThemeColor}
          onReset={() => setThemeColor("#0f172a")}
          defaultLabel="曜石黑"
        />

        <div className="space-y-1.5">
          <span className="text-[11px] font-medium text-slate-600">
            标题风格
          </span>
          <SegmentedControl
            columns={4}
            size="xs"
            itemClassName="px-1"
            value={design.headingStyle ?? "plain"}
            options={[
              { value: "plain", label: "简约" },
              { value: "underline", label: "下划线" },
              { value: "left-bar", label: "左色条" },
              { value: "pill-line", label: "胶囊线" },
            ]}
            onValueChange={(next) => setHeadingStyle(next as HeadingStyle)}
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-medium text-slate-600">章节图标</span>
            <span className="text-[10px] text-slate-400">按标题自动匹配</span>
          </div>
          <SegmentedControl
            columns={3}
            size="xs"
            itemClassName="px-1"
            value={headingIconMode}
            options={[
              { value: "none", label: "无图标" },
              { value: "plain", label: "纯图标" },
              { value: "circle", label: "圆徽标" },
            ]}
            onValueChange={(next) =>
              applyHeadingIcons(next as "none" | "plain" | "circle")
            }
          />
        </div>
      </section>

      <Separator className="bg-slate-100" />

      {/* 字体族群 */}
      <section className="space-y-1.5">
        <span className="text-[11px] font-medium text-slate-600">字体族群</span>

        <SegmentedControl
          columns={3}
          size="xs"
          value={design.fontFamily}
          options={FONT_OPTIONS}
          onValueChange={(next) =>
            setFontFamily(next as "sans" | "serif" | "mono")
          }
        />
      </section>

      <Separator className="bg-slate-100" />

      {/* 排版间距 Tokens */}
      <section className="space-y-3">
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-slate-600 font-medium">正文字号</span>
            <span className="font-mono text-slate-500 text-[10px]">
              {design.fontSize} pt
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="icon-xs"
              onPointerDown={(e) => e.preventDefault()}
              onClick={() =>
                setFontSize(
                  Math.max(9, Number((design.fontSize - 0.5).toFixed(1))),
                )
              }
              className="size-6 rounded text-slate-500 hover:text-slate-800 cursor-pointer"
              title="减小字号"
            >
              <Minus className="size-2.5" />
            </Button>
            <Slider
              min={9}
              max={13}
              step={0.5}
              value={design.fontSize}
              onValueChange={(val) => {
                const num = Array.isArray(val) ? val[0] : val;
                setFontSize(Number(num.toFixed(1)));
              }}
              className="flex-1"
            />
            <Button
              type="button"
              variant="outline"
              size="icon-xs"
              onPointerDown={(e) => e.preventDefault()}
              onClick={() =>
                setFontSize(
                  Math.min(13, Number((design.fontSize + 0.5).toFixed(1))),
                )
              }
              className="size-6 rounded text-slate-500 hover:text-slate-800 cursor-pointer"
              title="增大字号"
            >
              <Plus className="size-2.5" />
            </Button>
          </div>
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-slate-600 font-medium">行高间距</span>
            <span className="font-mono text-slate-500 text-[10px]">
              {design.lineHeight}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="icon-xs"
              onPointerDown={(e) => e.preventDefault()}
              onClick={() =>
                setLineHeight(
                  Math.max(1.0, Number((design.lineHeight - 0.05).toFixed(2))),
                )
              }
              className="size-6 rounded text-slate-500 hover:text-slate-800 cursor-pointer"
              title="减小行高"
            >
              <Minus className="size-2.5" />
            </Button>
            <Slider
              min={1.0}
              max={2.2}
              step={0.05}
              value={design.lineHeight}
              onValueChange={(val) => {
                const num = Array.isArray(val) ? val[0] : val;
                setLineHeight(Number(num.toFixed(2)));
              }}
              className="flex-1"
            />
            <Button
              type="button"
              variant="outline"
              size="icon-xs"
              onPointerDown={(e) => e.preventDefault()}
              onClick={() =>
                setLineHeight(
                  Math.min(2.2, Number((design.lineHeight + 0.05).toFixed(2))),
                )
              }
              className="size-6 rounded text-slate-500 hover:text-slate-800 cursor-pointer"
              title="增大行高"
            >
              <Plus className="size-2.5" />
            </Button>
          </div>
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-slate-600 font-medium">模块间隙</span>
            <span className="font-mono text-slate-500 text-[10px]">
              {design.sectionGap} px
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="icon-xs"
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => setSectionGap(Math.max(0, design.sectionGap - 2))}
              className="size-6 rounded text-slate-500 hover:text-slate-800 cursor-pointer"
              title="紧凑模块"
            >
              <Minus className="size-2.5" />
            </Button>
            <Slider
              min={0}
              max={32}
              step={2}
              value={design.sectionGap}
              onValueChange={(val) => {
                const num = Array.isArray(val) ? val[0] : val;
                setSectionGap(Math.round(num));
              }}
              className="flex-1"
            />
            <Button
              type="button"
              variant="outline"
              size="icon-xs"
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => setSectionGap(Math.min(32, design.sectionGap + 2))}
              className="size-6 rounded text-slate-500 hover:text-slate-800 cursor-pointer"
              title="宽松模块"
            >
              <Plus className="size-2.5" />
            </Button>
          </div>
        </div>

        <div
          onMouseEnter={() => setIsPaddingHighlight(true)}
          onMouseLeave={() => setIsPaddingHighlight(false)}
          className="space-y-1 rounded-lg p-1.5 -mx-1.5 transition-colors hover:bg-slate-50"
        >
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-slate-600 font-medium">页面外边距</span>
            <span className="font-mono text-slate-500 text-[10px]">
              {design.pagePadding} mm
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="icon-xs"
              onPointerDown={(e) => e.preventDefault()}
              onClick={() =>
                setPagePadding(Math.max(0, design.pagePadding - 1))
              }
              onMouseEnter={() => setIsPaddingHighlight(true)}
              className="size-6 rounded text-slate-500 hover:text-slate-800 cursor-pointer"
              title="减小边距"
            >
              <Minus className="size-2.5" />
            </Button>
            <Slider
              min={0}
              max={24}
              step={1}
              value={design.pagePadding}
              onValueChange={(val) => {
                const num = Array.isArray(val) ? val[0] : val;
                setPagePadding(Math.round(num));
              }}
              onPointerDown={() => setIsPaddingHighlight(true)}
              onPointerUp={() => setIsPaddingHighlight(false)}
              className="flex-1"
            />
            <Button
              type="button"
              variant="outline"
              size="icon-xs"
              onPointerDown={(e) => e.preventDefault()}
              onClick={() =>
                setPagePadding(Math.min(24, design.pagePadding + 1))
              }
              onMouseEnter={() => setIsPaddingHighlight(true)}
              className="size-6 rounded text-slate-500 hover:text-slate-800 cursor-pointer"
              title="增大边距"
            >
              <Plus className="size-2.5" />
            </Button>
          </div>
        </div>
      </section>

      {isSplitMode ? (
        <>
          <Separator className="bg-slate-100" />
          <ColumnDividerFields />
        </>
      ) : null}

      <Separator className="bg-slate-100" />

      <Button
        type="button"
        variant="outline"
        onPointerDown={(e) => e.preventDefault()}
        onClick={resetDesign}
        className="w-full h-7 text-[11px] text-slate-600 hover:text-slate-900 hover:bg-slate-100 gap-1.5 rounded-lg border-slate-200 cursor-pointer"
      >
        <RotateCcw className="size-3 text-slate-400" />
        <span>恢复默认样式</span>
      </Button>
    </div>
  );
};
