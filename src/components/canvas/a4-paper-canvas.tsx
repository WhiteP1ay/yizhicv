"use client";

import { closestCenter, DndContext } from "@dnd-kit/core";
import { Plus } from "lucide-react";
import type React from "react";
import { useMemo } from "react";
import { useA4Canvas } from "@/hooks/use-a4-canvas";
import { redactResumeHtml } from "@/lib/shared/redact-html";
import { sharedPageHtml } from "@/lib/shared/resume-document";
import {
  sanitizeCustomCss,
  sanitizeResumeHtml,
} from "@/lib/shared/sanitize-html";
import { useShareDialog } from "@/store/share-dialog";
import { CanvasPageSheet } from "./canvas-page-sheet";

export const A4PaperCanvas: React.FC = () => {
  const openShare = useShareDialog((state) => state.openDialog);
  const {
    title,
    titleInput,
    isEditingTitle,
    onTitleInputChange,
    onStartEditingTitle,
    onTitleSubmit,
    onTitleKeyDown,
    pages,
    canAddPage,
    isBlurMode,
    setBlurMode,
    isPaddingHighlight,
    printingRedacted,
    previewScale,
    design,
    sensors,
    handleDragEnd,
    handleFocusColumnDivider,
    handleAddSection,
    addPage,
    removePage,
    paperStyle,
    paperFontClass,
  } = useA4Canvas();

  const safeCss = useMemo(
    () => sanitizeCustomCss(design.customCss),
    [design.customCss],
  );

  // 脱敏模式导出 PDF 时生成真脱敏静态页（与公开分享同源），确保导出 PDF 底层文字流不含明文隐私
  const redactedPrintPages = useMemo(() => {
    if (!printingRedacted) return null;
    return pages.map((page) => ({
      id: page.id,
      html: sharedPageHtml({
        layout: page.layout,
        sections: page.sections.map((section) => ({
          ...section,
          content: redactResumeHtml(sanitizeResumeHtml(section.content)),
        })),
      }),
    }));
  }, [printingRedacted, pages]);

  const handleAddSecondPage = (movedSectionIds?: string[]) => {
    const newPageId = addPage(movedSectionIds);
    if (!newPageId) return;
    window.requestAnimationFrame(() => {
      const el = document.querySelector(`[data-page-wrapper="${newPageId}"]`);
      el?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  return (
    <>
      <div
        id="cv-print-target"
        style={{ width: `${794 * previewScale}px` }}
        className={`cv-paper-frame flex flex-col gap-7 transition-all duration-150 ease-out flex-shrink-0 ${
          printingRedacted ? "cv-hide-on-redacted-print" : ""
        }`}
      >
        {/* 用户/AI 自定义 CSS 钩子（经结构化解析净化并严格限定在 .cv-page-a4 作用域内） */}
        {safeCss ? (
          <style>{`#cv-print-target .cv-page-a4, #cv-redacted-print-target .cv-page-a4 { ${safeCss} }`}</style>
        ) : null}

        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          {pages.map((page, index) => (
            <CanvasPageSheet
              key={page.id}
              page={page}
              pageIndex={index}
              totalPages={pages.length}
              canAddPage={canAddPage}
              previewScale={previewScale}
              pagePadding={design.pagePadding}
              headingStyle={design.headingStyle}
              isBlurMode={isBlurMode}
              onSetBlurMode={index === 0 ? setBlurMode : undefined}
              onShare={index === 0 ? openShare : undefined}
              isPaddingHighlight={isPaddingHighlight}
              paperStyle={paperStyle}
              paperFontClass={paperFontClass}
              title={index === 0 ? title : undefined}
              titleInput={index === 0 ? titleInput : undefined}
              isEditingTitle={index === 0 ? isEditingTitle : undefined}
              onTitleInputChange={index === 0 ? onTitleInputChange : undefined}
              onStartEditingTitle={
                index === 0 ? onStartEditingTitle : undefined
              }
              onTitleSubmit={index === 0 ? onTitleSubmit : undefined}
              onTitleKeyDown={index === 0 ? onTitleKeyDown : undefined}
              onAddSection={handleAddSection}
              onFocusColumnDivider={handleFocusColumnDivider}
              onAddSecondPage={handleAddSecondPage}
              onRemovePage={removePage}
            />
          ))}
        </DndContext>

        {canAddPage ? (
          <div className="no-print flex justify-center pt-1 pb-4">
            <button
              type="button"
              data-testid="add-page-button"
              onClick={() => handleAddSecondPage()}
              title="添加第二页"
              aria-label="添加第二页"
              className="flex h-10 w-16 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white/80 text-slate-500 shadow-2xs transition-all hover:border-slate-400 hover:bg-white hover:text-slate-900 hover:shadow-sm cursor-pointer"
            >
              <Plus className="size-4" />
            </button>
          </div>
        ) : null}
      </div>

      {/* 打印专用真脱敏静态层：仅在脱敏导出 PDF 期间挂入 DOM，屏幕态完全隐藏 */}
      {redactedPrintPages ? (
        <div
          id="cv-redacted-print-target"
          className="hidden print:block cv-paper-frame"
        >
          {redactedPrintPages.map((page) => (
            <div key={page.id} className="cv-page-wrapper">
              <div
                data-heading-style={design.headingStyle ?? "plain"}
                className={`cv-page-a4 cv-sheet bg-white relative flex flex-col ${paperFontClass}`}
                style={{ ...paperStyle, transform: "none" }}
                dangerouslySetInnerHTML={{ __html: page.html }}
              />
            </div>
          ))}
        </div>
      ) : null}
    </>
  );
};
