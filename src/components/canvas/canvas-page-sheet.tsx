"use client";

import { AlertTriangle, FilePlus2 } from "lucide-react";
import type React from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSidebarResize } from "@/hooks/use-sidebar-resize";
import { confirmDialog } from "@/store/confirm-dialog";
import { useResumeStore } from "@/store/resume";
import type { HeadingStyle, ResumePage } from "@/types/resume";
import { CanvasPaddingHighlight } from "./canvas-padding-highlight";
import { CanvasSingleLayout } from "./canvas-single-layout";
import { CanvasSplitLayout } from "./canvas-split-layout";
import { CanvasTopBar } from "./canvas-top-bar";

const A4_WIDTH_PX = 794;
const A4_HEIGHT_PX = 1123;
const OVERFLOW_TOLERANCE_PX = 3;

interface CanvasPageSheetProps {
  page: ResumePage;
  pageIndex: number;
  totalPages: number;
  canAddPage: boolean;
  previewScale: number;
  pagePadding: number;
  headingStyle: HeadingStyle;
  isBlurMode: boolean;
  onSetBlurMode?: (blur: boolean) => void;
  isPaddingHighlight: boolean;
  paperStyle: React.CSSProperties;
  paperFontClass: string;
  // 首页标题编辑 props
  title?: string;
  titleInput?: string;
  isEditingTitle?: boolean;
  onTitleInputChange?: (value: string) => void;
  onStartEditingTitle?: () => void;
  onTitleSubmit?: () => void;
  onTitleKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  onSetSingleColumn: (pageId: string) => void;
  onSetDoubleColumn: (pageId: string) => void;
  onAddSection: (slot: "main" | "sidebar", pageId: string) => void;
  onFocusColumnDivider: (pageId: string) => void;
  onAddSecondPage: (movedSectionIds?: string[]) => void;
  onRemovePage: (pageId: string) => void;
}

export const CanvasPageSheet: React.FC<CanvasPageSheetProps> = ({
  page,
  pageIndex,
  totalPages,
  canAddPage,
  previewScale,
  pagePadding,
  headingStyle,
  isBlurMode,
  onSetBlurMode,
  isPaddingHighlight,
  paperStyle,
  paperFontClass,
  title,
  titleInput,
  isEditingTitle,
  onTitleInputChange,
  onStartEditingTitle,
  onTitleSubmit,
  onTitleKeyDown,
  onSetSingleColumn,
  onSetDoubleColumn,
  onAddSection,
  onFocusColumnDivider,
  onAddSecondPage,
  onRemovePage,
}) => {
  const setActivePageId = useResumeStore((state) => state.setActivePageId);
  const sheetRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  const [overflowPx, setOverflowPx] = useState(0);
  const overflowHiddenIdsRef = useRef<string[]>([]);
  const mountedRef = useRef(false);
  const wasOverflowingRef = useRef(false);
  const promptOpenRef = useRef(false);
  const promptDismissedRef = useRef(false);

  const { layout, sections } = page;
  const isSplitMode = layout.sidebarWidth > 0;

  const { isResizing, handlePointerDownResize } = useSidebarResize({
    pageId: page.id,
    onClick: () => onFocusColumnDivider(page.id),
  });

  const measureOverflow = useCallback(() => {
    const sheet = sheetRef.current;
    if (!sheet) return;
    const sheetRect = sheet.getBoundingClientRect();
    if (sheetRect.height <= 0) return;

    const scale = sheetRect.height / A4_HEIGHT_PX || previewScale || 1;
    const paddingBottomPx =
      (Number.parseFloat(window.getComputedStyle(sheet).paddingBottom) || 0) *
      scale;
    const contentBottomLimit = sheetRect.bottom - paddingBottomPx;

    const sectionEls = sheet.querySelectorAll<HTMLElement>(
      ".cv-section-container",
    );
    let maxBottom = sheetRect.top;
    const completelyClippedIds: string[] = [];

    for (const el of sectionEls) {
      const rect = el.getBoundingClientRect();
      if (rect.bottom > maxBottom) {
        maxBottom = rect.bottom;
      }
      // 整个模块起点都已经落到 A4 底边距之外时，加第二页时自动帮用户顺延到第二页
      if (rect.top >= contentBottomLimit - 2) {
        const secId = el.dataset.sectionId;
        if (secId) completelyClippedIds.push(secId);
      }
    }

    overflowHiddenIdsRef.current = completelyClippedIds;
    const rawOverflow = Math.round((maxBottom - contentBottomLimit) / scale);
    const nextOverflow = rawOverflow > OVERFLOW_TOLERANCE_PX ? rawOverflow : 0;
    setOverflowPx(nextOverflow);
  }, [previewScale]);

  useEffect(() => {
    const content = contentRef.current;
    if (!content) return;

    const rafId = window.requestAnimationFrame(() => {
      measureOverflow();
      mountedRef.current = true;
    });

    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => measureOverflow())
        : null;
    resizeObserver?.observe(content);

    const mutationObserver =
      typeof MutationObserver !== "undefined"
        ? new MutationObserver(() => measureOverflow())
        : null;
    mutationObserver?.observe(content, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
    });

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      mutationObserver?.disconnect();
    };
  }, [measureOverflow]);

  // 版面参数或模块列表变化时同步复测
  useEffect(() => {
    void sections;
    void pagePadding;
    void paperStyle;
    const rafId = window.requestAnimationFrame(measureOverflow);
    return () => window.cancelAnimationFrame(rafId);
  }, [sections, pagePadding, paperStyle, measureOverflow]);

  // 当编辑过程中内容从「未溢出」变为「超出 A4 高度」且尚未加第二页时，弹出确认加纸提示
  useEffect(() => {
    const isOverflowing = overflowPx > 0;
    const prevOverflowing = wasOverflowingRef.current;
    wasOverflowingRef.current = isOverflowing;

    if (!isOverflowing) {
      promptDismissedRef.current = false;
      return;
    }

    if (
      !mountedRef.current ||
      prevOverflowing ||
      !canAddPage ||
      promptOpenRef.current ||
      promptDismissedRef.current
    ) {
      return;
    }

    promptOpenRef.current = true;
    void (async () => {
      const ok = await confirmDialog({
        title: "当前页内容已超出 A4 高度",
        description:
          "单张 A4 纸已放不下当前内容，是否新增第二页？你也可以暂不添加，手动精简内容或调小字号、行距与页边距。",
        confirmLabel: "添加第二页",
        cancelLabel: "暂不添加",
      });
      promptOpenRef.current = false;
      if (ok) {
        onAddSecondPage(overflowHiddenIdsRef.current);
      } else {
        promptDismissedRef.current = true;
      }
    })();
  }, [overflowPx, canAddPage, onAddSecondPage]);

  const sidebarSections = useMemo(
    () => sections.filter((s) => s.visible && s.slot === "sidebar"),
    [sections],
  );
  const mainSections = useMemo(
    () => sections.filter((s) => s.visible && s.slot === "main"),
    [sections],
  );
  const singleSections = useMemo(
    () => sections.filter((s) => s.visible),
    [sections],
  );

  const handleRequestDeletePage = () => {
    void (async () => {
      const ok = await confirmDialog({
        title: `删除第 ${pageIndex + 1} 页`,
        description: "确定要删除这一页及其中的所有模块吗？",
        confirmLabel: "删除",
        destructive: true,
      });
      if (ok) onRemovePage(page.id);
    })();
  };

  return (
    <div
      data-page-wrapper={page.id}
      className="cv-page-wrapper flex flex-col"
      onPointerDownCapture={() => setActivePageId(page.id)}
    >
      <CanvasTopBar
        title={pageIndex === 0 ? title : undefined}
        titleInput={pageIndex === 0 ? titleInput : undefined}
        isEditingTitle={pageIndex === 0 ? isEditingTitle : undefined}
        onTitleInputChange={pageIndex === 0 ? onTitleInputChange : undefined}
        onStartEditingTitle={pageIndex === 0 ? onStartEditingTitle : undefined}
        onTitleSubmit={pageIndex === 0 ? onTitleSubmit : undefined}
        onTitleKeyDown={pageIndex === 0 ? onTitleKeyDown : undefined}
        pageLabel={totalPages > 1 ? `第 ${pageIndex + 1} 页` : undefined}
        isBlurMode={pageIndex === 0 ? isBlurMode : undefined}
        onSetBlurMode={pageIndex === 0 ? onSetBlurMode : undefined}
        isSplitMode={isSplitMode}
        onSetSingleColumn={() => onSetSingleColumn(page.id)}
        onSetDoubleColumn={() => onSetDoubleColumn(page.id)}
        onDeletePage={totalPages > 1 ? handleRequestDeletePage : undefined}
      />

      {/* 严格按标准 A4 缩放尺寸占位，纸张高度固定为 1123px */}
      <div
        className="cv-paper-scale-box relative"
        style={{
          width: `${A4_WIDTH_PX * previewScale}px`,
          height: `${A4_HEIGHT_PX * previewScale}px`,
        }}
      >
        <div
          ref={sheetRef}
          data-resume-page={page.id}
          data-heading-style={headingStyle}
          className={`cv-page-a4 cv-sheet bg-white shadow-2xl transition-shadow duration-300 relative flex flex-col ${
            isBlurMode ? "cv-preview-blur" : ""
          } ${paperFontClass}`}
          style={paperStyle}
        >
          <CanvasPaddingHighlight
            isVisible={isPaddingHighlight}
            paddingMm={pagePadding}
          />

          <div ref={contentRef} className="flex min-h-full shrink-0 flex-col">
            {isSplitMode ? (
              <CanvasSplitLayout
                sidebarWidth={layout.sidebarWidth}
                dividerWidth={layout.dividerWidth}
                dividerColor={layout.dividerColor}
                dividerStyle={layout.dividerStyle}
                dividerLength={layout.dividerLength}
                sidebarSections={sidebarSections}
                mainSections={mainSections}
                isResizing={isResizing}
                onResizePointerDown={handlePointerDownResize}
                onAddSection={(slot) => onAddSection(slot, page.id)}
              />
            ) : (
              <CanvasSingleLayout
                sections={singleSections}
                onAddSection={(slot) => onAddSection(slot, page.id)}
              />
            )}
          </div>
        </div>

        {/* 纸张溢出底边轻提示条（位于缩放容器外层，保证文字清晰且不随纸张被裁切） */}
        {overflowPx > 0 ? (
          <div className="no-print absolute inset-x-0 bottom-0 z-20 flex items-center justify-between gap-2 border-t border-amber-300/90 bg-amber-50/95 px-3 py-1.5 text-[11px] text-amber-900 backdrop-blur-xs">
            <div className="flex items-center gap-1.5 min-w-0">
              <AlertTriangle className="size-3.5 shrink-0 text-amber-600" />
              <span className="truncate">
                {canAddPage
                  ? `内容已超出 A4 纸张（约 ${overflowPx}px），超出部分将不会打印`
                  : totalPages > 1 && pageIndex === 0
                    ? `第 1 页内容已超出（约 ${overflowPx}px），可拖下方模块到第 2 页`
                    : `内容已超出 A4 纸张（约 ${overflowPx}px），建议精简或调小字号/行距`}
              </span>
            </div>
            {canAddPage ? (
              <button
                type="button"
                onClick={() => onAddSecondPage(overflowHiddenIdsRef.current)}
                className="inline-flex shrink-0 items-center gap-1 rounded-md bg-slate-900 px-2 py-0.5 text-[11px] font-medium text-white hover:bg-slate-800 cursor-pointer"
              >
                <FilePlus2 className="size-3" />
                <span>添加第二页</span>
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
};
